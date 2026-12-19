// 泰文標準鍵位輸入頁（/th/）。一個鍵固定打一個字，不用組字，所以輸入框是一般的 textarea：
// 游標、選取、復原都是瀏覽器原本的行為，這裡只把英文鍵換成同一個位置的泰文。
import { insertThai, isCombining, keyToThai, latinToThai } from "@romanization/engine-th";
import { thaiToRoman } from "@romanization/romanize-th";
import { currentLocale } from "./i18n.js";

const locale = currentLocale();

const input = document.querySelector<HTMLTextAreaElement>("#editor")!;
const reading = document.querySelector<HTMLDivElement>("#reading")!;
const warning = document.querySelector<HTMLParagraphElement>("#ime-warning")!;
const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-mode]"));
const copyBtn = document.querySelector<HTMLButtonElement>("#copy")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear")!;
const copyLabel = copyBtn.textContent ?? locale.copy;

// 手機、平板用自己的泰文鍵盤打，不轉換英文字母（跟두벌식頁一樣）
const touchOnly = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
let thaiMode = !touchOnly;

function render() {
  const roman = (text: string) => text.split("\n").map((line) => thaiToRoman(line)).join("\n");
  const empty = input.value.trim() === "";
  reading.classList.toggle("empty", empty);
  reading.dataset.placeholder = roman(input.placeholder);
  reading.textContent = empty ? "" : roman(input.value);
}

let inserting = false;

/** 在游標處插入文字，remove 是先往前刪幾個字。用 execCommand 才能保留 Ctrl+Z */
function insertAtCaret(text: string, remove = 0) {
  if (remove > 0) {
    // 瀏覽器不讓選取範圍停在一個泰文字（子音＋上下方符號）中間，所以往前選到子音，整個字一起換
    const end = input.selectionStart - remove;
    let start = end;
    while (start > 0 && (isCombining(input.value[start]) || input.value[start] === "\u0e33")) start--;
    text = input.value.slice(start, end) + text;
    input.setSelectionRange(start, input.selectionEnd);
  }
  inserting = true;
  const done = document.execCommand("insertText", false, text);
  inserting = false;
  if (!done) {
    input.setRangeText(text, input.selectionStart, input.selectionEnd, "end");
    render();
  }
}

function typeThai(ch: string) {
  const collapsed = input.selectionStart === input.selectionEnd;
  const { remove, insert } = collapsed
    ? insertThai(input.value.slice(0, input.selectionStart), ch)
    : { remove: 0, insert: ch };
  insertAtCaret(insert, remove);
}

function setText(text: string) {
  input.value = text;
  render();
}

input.addEventListener("input", render);

input.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // 複製、貼上、復原走原生行為
  // 229：系統的中日韓輸入法正在處理這個鍵（有些瀏覽器第一個鍵 isComposing 還是 false）
  if (e.isComposing || e.keyCode === 229) {
    if (thaiMode) warning.textContent = locale.imeWarning;
    return;
  }
  warning.textContent = "";

  if ((e.key === "Tab" || e.key === "Enter") && !e.shiftKey && input.value === "") {
    e.preventDefault();
    insertAtCaret(input.placeholder);
    return;
  }
  if (!thaiMode) return;
  // 系統已經切到泰文鍵盤（Kedmanee 或 Pattachote）的話，字已經是泰文，照原樣輸入
  if (/[\u0e00-\u0e7f]/.test(e.key) || (e.key.length !== 1 && e.key !== "Dead")) return;
  const ch = keyToThai(e.code, e.shiftKey);
  if (ch === null) return;
  e.preventDefault();
  typeThai(ch);
});

// 沒有按鍵位置的輸入（螢幕小鍵盤、遠端桌面、語音控制軟體）改用字元查
input.addEventListener("beforeinput", (e) => {
  if (!thaiMode || inserting || e.isComposing || e.inputType !== "insertText" || e.data?.length !== 1) return;
  const ch = latinToThai(e.data);
  if (ch === null) return;
  e.preventDefault();
  typeThai(ch);
});

for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    thaiMode = btn.dataset.mode === "th";
    for (const b of modeButtons) {
      b.classList.toggle("active", b === btn);
      b.setAttribute("aria-pressed", String(b === btn));
    }
    input.focus();
  });
}

copyBtn.addEventListener("click", async () => {
  if (input.value === "") return;
  await navigator.clipboard.writeText(input.value);
  copyBtn.textContent = locale.copied;
  setTimeout(() => (copyBtn.textContent = copyLabel), 1000);
});

clearBtn.addEventListener("click", () => {
  setText("");
  input.focus();
});

document.querySelectorAll<HTMLButtonElement>("[data-example]").forEach((btn) => {
  btn.addEventListener("click", () => setText(btn.dataset.example!));
});

render();
if (!touchOnly) input.focus();
