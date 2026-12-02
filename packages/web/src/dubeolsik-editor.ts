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
  /** 輸入框是空的時候按 Tab 或 Enter，把 data-placeholder（鍵位序列）打進去（두벌식頁用） */
  fillPlaceholderOnEmpty?: boolean;
  /** 按 Enter：有設定就先把正在組的字定案，再呼叫它（影片頁用來送出這一句） */
  onSubmit?: () => void;
  /** 每次內容改變之後呼叫 */
  onChange?: () => void;
}

export interface DubeolsikEditor {
  /** 目前輸入框裡的文字（正在組的字也算） */
  text(): string;
  clear(): void;
  /** 把正在組的字定案 */
  finalize(): void;
  /** 清空後照順序按這些鍵（大寫＝按住 Shift），最後定案 */
  typeFresh(keys: string): void;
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

export function createDubeolsikEditor(root: HTMLElement, options: DubeolsikEditorOptions): DubeolsikEditor {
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
    focus: (opts) => root.focus(opts),
  };
}
