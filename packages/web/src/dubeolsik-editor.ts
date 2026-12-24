// 두벌식輸入框：把 @romanization/engine-dubeolsik 接到一個 contenteditable 元素上。
// 두벌식頁（main-dubeolsik.ts）和影片練習頁共用這一份，頁面只處理自己的按鈕和流程。

import {
  feedBackspace,
  feedKey,
  feedLiteral,
  finalizeState,
  initialDubeolsikState,
  toPlainText,
  type DubeolsikState,
} from "@romanization/engine-dubeolsik";

export interface DubeolsikEditorOptions {
  /** 系統輸入法（中日韓模式）開著時，提示文字放在這裡 */
  imeWarning?: HTMLElement;
  imeWarningText: string;
  /** 手機用系統鍵盤打、卻打出英文字母時的提示（這裡不轉換，要切到韓文鍵盤） */
  latinHint?: string;
  /** 輸入框是空的時候按 Tab 或 Enter，把 data-placeholder（鍵位序列）打進去（두벌식頁用） */
  fillPlaceholderOnEmpty?: boolean;
  /** 按 Enter：有設定就先把正在組的字定案，再呼叫它（影片頁用來送出這一句） */
  onSubmit?: () => void;
  /** 每次內容改變之後呼叫 */
  onChange?: () => void;
  /** 用系統的韓文鍵盤直接打（不轉換英文字母）。沒指定時，手機、平板（觸控、沒有滑鼠）自動開啟 */
  native?: boolean;
}

export interface DubeolsikEditor {
  /** 目前輸入框裡的文字（正在組的字也算） */
  text(): string;
  clear(): void;
  /** 把正在組的字定案 */
  finalize(): void;
  /** 清空後照順序按這些鍵（大寫＝按住 Shift），最後定案 */
  typeFresh(keys: string): void;
  /** 換成這段已經確定的文字（從另一種輸入法切過來時用） */
  setText(text: string): void;
  focus(options?: FocusOptions): void;
}

const PASSTHROUGH_INPUT_TYPES = new Set([
  "insertText",
  "insertCompositionText",
  "insertLineBreak",
  "insertParagraph",
  "deleteContentBackward",
  "deleteContentForward",
  "deleteWordBackward",
]);

function feedChar(state: DubeolsikState, ch: string): DubeolsikState {
  if (/[a-zA-Z]/.test(ch)) return feedKey(state, ch.toLowerCase(), ch >= "A" && ch <= "Z");
  return feedLiteral(state, ch);
}

/** 照鍵位序列打出來的韓文（data-placeholder、例句按鈕用） */
function keysToHangul(keys: string): string {
  let next = initialDubeolsikState();
  for (const ch of keys) next = feedChar(next, ch);
  return toPlainText(finalizeState(next));
}

export const isTouchOnly = () => window.matchMedia("(hover: none) and (pointer: coarse)").matches;

/**
 * 手機、平板：使用者裝了韓文鍵盤就直接用它打，這個框只是一般的文字框。
 * 手機的韓文輸入法會用 composition 事件一邊組字一邊改 DOM，跟上面「每個鍵都整個重畫」的做法
 * 互相衝突，所以這裡完全交給瀏覽器，不攔按鍵，要用的時候再讀文字。
 */
function createNativeEditor(root: HTMLElement, options: DubeolsikEditorOptions): DubeolsikEditor {
  root.classList.add("native-input");
  root.setAttribute("lang", "ko");
  if (root.dataset.placeholder) root.dataset.placeholder = keysToHangul(root.dataset.placeholder);

  const read = () => root.innerText.replace(/\n$/, "").normalize("NFC");
  const changed = () => {
    const text = read();
    root.classList.toggle("empty", text === "");
    if (options.imeWarning && options.latinHint) {
      options.imeWarning.textContent = /[a-zA-Z]{3,}$/.test(text) ? options.latinHint : "";
    }
    options.onChange?.();
  };
  const setText = (text: string) => {
    root.textContent = text;
    changed();
  };

  root.addEventListener("beforeinput", (e) => {
    // 貼上、拖放的格式一律丟掉，只收純文字（-webkit-user-modify 管不到所有瀏覽器）
    if (e.inputType === "insertFromPaste" || e.inputType === "insertFromDrop") {
      e.preventDefault();
      const text = e.dataTransfer?.getData("text/plain") ?? "";
      if (text) document.execCommand("insertText", false, text);
      return;
    }
    // 有 onSubmit（影片練習頁）時，Enter 是送出這一句，不換行
    if ((e.inputType === "insertParagraph" || e.inputType === "insertLineBreak") && options.onSubmit) {
      e.preventDefault();
      options.onSubmit();
    }
  });
  root.addEventListener("input", changed);
  changed();

  return {
    text: read,
    clear: () => setText(""),
    finalize() {},
    typeFresh: (keys) => setText(keysToHangul(keys)),
    setText,
    focus: (opts) => root.focus(opts),
  };
}

export function createDubeolsikEditor(root: HTMLElement, options: DubeolsikEditorOptions): DubeolsikEditor {
  if (options.native ?? isTouchOnly()) return createNativeEditor(root, options);
  let state: DubeolsikState = initialDubeolsikState();

  function render() {
    root.innerHTML = "";
    const frag = document.createDocumentFragment();
    if (state.committed) frag.appendChild(document.createTextNode(state.committed));
    if (state.cho !== null) {
      const span = document.createElement("span");
      span.className = "composing";
      span.textContent = toPlainText(state).slice(state.committed.length);
      frag.appendChild(span);
    }
    const caret = document.createElement("span");
    caret.className = "caret";
    frag.appendChild(caret);
    root.appendChild(frag);
    root.classList.toggle("empty", state.committed.length === 0 && state.cho === null);
    options.onChange?.();
  }

  function dispatch(next: DubeolsikState) {
    state = next;
    render();
  }

  function enter() {
    dispatch(finalizeState(state));
    options.onSubmit?.();
  }

  // 手機軟鍵盤打字、刪字是靠 beforeinput/input，不是可靠的 keydown（實體鍵盤才吃得到 keydown）。
  // 放行 insertText/刪除這幾種，交給下面的 input 事件；其餘（貼上、格式化…）一律擋掉，
  // 因為 render() 每次都會整個重畫，DOM 不該被瀏覽器原生行為直接改動。
  root.addEventListener("beforeinput", (e) => {
    if (PASSTHROUGH_INPUT_TYPES.has(e.inputType)) return;
    e.preventDefault();
  });

  root.addEventListener("input", (e) => {
    const inputEvent = e as InputEvent;
    if (inputEvent.inputType === "deleteContentBackward" || inputEvent.inputType === "deleteWordBackward") {
      dispatch(feedBackspace(state));
      return;
    }
    if (inputEvent.inputType === "insertLineBreak" || inputEvent.inputType === "insertParagraph") {
      enter();
      return;
    }
    if (inputEvent.inputType !== "insertText" || !inputEvent.data) return;
    let next = state;
    for (const ch of inputEvent.data) next = feedChar(next, ch);
    dispatch(next);
  });

  root.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey) return; // 讓 Ctrl/Cmd 組合鍵（複製、全選…）走原生行為

    if (e.isComposing) {
      if (options.imeWarning) options.imeWarning.textContent = options.imeWarningText;
      return;
    }
    if (options.imeWarning) options.imeWarning.textContent = "";

    if (
      options.fillPlaceholderOnEmpty &&
      (e.key === "Tab" || e.key === "Enter") &&
      state.committed.length === 0 &&
      state.cho === null
    ) {
      e.preventDefault();
      let next = state;
      for (const ch of root.dataset.placeholder ?? "") next = feedChar(next, ch);
      dispatch(finalizeState(next));
      return;
    }

    if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
      e.preventDefault();
      dispatch(feedKey(state, e.key.toLowerCase(), e.shiftKey));
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      dispatch(feedBackspace(state));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      enter();
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      dispatch(feedLiteral(state, e.key));
    }
  });

  render();

  return {
    text: () => toPlainText(state),
    clear() {
      state = initialDubeolsikState();
      render();
    },
    finalize: () => dispatch(finalizeState(state)),
    typeFresh(keys: string) {
      let next = initialDubeolsikState();
      for (const ch of keys) next = feedChar(next, ch);
      dispatch(finalizeState(next));
    },
    setText: (text) => dispatch({ ...initialDubeolsikState(), committed: text }),
    focus: (opts) => root.focus(opts),
  };
}
