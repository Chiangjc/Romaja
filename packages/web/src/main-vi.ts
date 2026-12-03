// 越南文 Telex 輸入頁（/vi/）。一個詞還沒打完之前保留按鍵（底線），每打一鍵整個詞重算，
// 空白、標點、Enter 才定案。
import {
  feedBackspace,
  feedLetter,
  feedLiteral,
  finalizeState,
  initialViState,
  pendingText,
  toPlainText,
  type ViState,
} from "@romanization/engine-vi";
import { currentLocale } from "./i18n.js";

const locale = currentLocale();

const editor = document.querySelector<HTMLDivElement>("#editor")!;
const imeWarning = document.querySelector<HTMLParagraphElement>("#ime-warning")!;
const copyBtn = document.querySelector<HTMLButtonElement>("#copy")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear")!;
const copyLabel = copyBtn.textContent ?? "";

let state: ViState = initialViState();

function dispatch(next: ViState) {
  state = next;
  render();
}

function render() {
  editor.innerHTML = "";
  const frag = document.createDocumentFragment();
  if (state.committed) frag.appendChild(document.createTextNode(state.committed));
  if (state.pending) {
    const span = document.createElement("span");
    span.className = "composing";
    span.textContent = pendingText(state);
    frag.appendChild(span);
  }
  const caret = document.createElement("span");
  caret.className = "caret";
  frag.appendChild(caret);
  editor.appendChild(frag);
  editor.classList.toggle("empty", !state.committed && !state.pending);
}

function typeText(text: string, from: ViState): ViState {
  let next = from;
  for (const ch of text) next = /[a-zA-Z]/.test(ch) ? feedLetter(next, ch) : feedLiteral(next, ch);
  return next;
}

// 手機軟鍵盤打字、刪字是靠 beforeinput/input，不是可靠的 keydown（實體鍵盤才吃得到 keydown）。
// 放行 insertText/刪除這幾種，交給下面的 input 事件；其餘（貼上、格式化…）擋掉，因為 render() 會整個重畫。
const PASSTHROUGH_INPUT_TYPES = new Set([
  "insertText",
  "insertCompositionText",
  "insertLineBreak",
  "insertParagraph",
  "deleteContentBackward",
  "deleteContentForward",
  "deleteWordBackward",
]);

editor.addEventListener("beforeinput", (e) => {
  if (PASSTHROUGH_INPUT_TYPES.has(e.inputType)) return;
  e.preventDefault();
});

editor.addEventListener("input", (e) => {
  const ev = e as InputEvent;
  if (ev.inputType === "deleteContentBackward" || ev.inputType === "deleteWordBackward") {
    dispatch(feedBackspace(state));
    return;
  }
  if (ev.inputType === "insertLineBreak" || ev.inputType === "insertParagraph") {
    dispatch(finalizeState(state));
    return;
  }
  // 有些手機鍵盤一次送一整串（insertText 帶多個字）；組字型鍵盤的 insertCompositionText 不處理，
  // 下一次重畫會把它清掉，並由 keydown 的 isComposing 提示切回英文
  if (ev.inputType !== "insertText" || !ev.data) {
    render();
    return;
  }
  dispatch(typeText(ev.data, state));
});

editor.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.isComposing || e.key === "Process") {
    imeWarning.textContent = locale.imeWarning;
    return;
  }
  imeWarning.textContent = "";

  if ((e.key === "Tab" || e.key === "Enter") && !state.committed && !state.pending) {
    e.preventDefault();
    dispatch(finalizeState(typeText(editor.dataset.placeholder ?? "", state)));
    return;
  }
  if (e.key === "Backspace") {
    e.preventDefault();
    dispatch(feedBackspace(state));
    return;
  }
  if (e.key === "Enter") {
    e.preventDefault();
    dispatch(finalizeState(state));
    return;
  }
  if (e.key.length === 1) {
    e.preventDefault();
    dispatch(typeText(e.key, state));
  }
});

copyBtn.addEventListener("click", async () => {
  dispatch(finalizeState(state));
  await navigator.clipboard.writeText(toPlainText(state));
  copyBtn.textContent = locale.copied;
  setTimeout(() => (copyBtn.textContent = copyLabel), 1000);
});

clearBtn.addEventListener("click", () => {
  dispatch(initialViState());
  editor.focus();
});

document.querySelectorAll<HTMLButtonElement>("[data-example]").forEach((btn) => {
  btn.addEventListener("click", () => {
    dispatch(finalizeState(typeText(btn.dataset.example ?? "", initialViState())));
    editor.focus();
  });
});

render();
editor.focus();
