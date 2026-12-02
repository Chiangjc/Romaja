// 韓文羅馬拼音輸入框：把 @romanization/input-state 接到一個 contenteditable 元素上，
// 負責畫面（已確定的字、組字中的字、候選列）和鍵盤、滑鼠、手機軟鍵盤的事件。
// 首頁（main.ts）和影片練習頁共用這一份，頁面只處理自己的按鈕和流程。

import { initialState, reduce, toPlainText, type Action, type ComposingState, type InputState, type Segment } from "@romanization/input-state";

export interface EditorOptions {
  /** 系統輸入法（中日韓模式）開著時，提示文字放在這裡 */
  imeWarning?: HTMLElement;
  imeWarningText: string;
  /** 輸入框是空的時候按 Tab 或 Enter，把 data-placeholder 的範例打進去（首頁用） */
  fillPlaceholderOnEmpty?: boolean;
  /**
   * 沒有在組字時按 Enter：有設定就呼叫它（影片頁用來送出這一句），不插入換行。
   * 組字中按 Enter 仍然是確定目前的候選。
   */
  onSubmit?: () => void;
  /** 每次內容或組字狀態改變之後呼叫 */
  onChange?: (state: InputState) => void;
}

export interface Editor {
  readonly state: InputState;
  /** 目前輸入框裡的文字（組字中的字照目前選的候選算） */
  text(): string;
  /** 清空 */
  clear(): void;
  /** 清空後照順序打進這些字母（範例按鈕用） */
  typeFresh(letters: string): void;
  focus(options?: FocusOptions): void;
}

// 手機軟鍵盤打字、刪字是靠 beforeinput/input，不是可靠的 keydown（實體鍵盤才吃得到 keydown）。
// 放行 insertText/刪除這幾種，交給下面的 input 事件轉成 action；其餘（貼上、格式化…）一律擋掉，
// 因為 render() 每次都會整個重畫，DOM 不該被瀏覽器原生行為直接改動。
const PASSTHROUGH_INPUT_TYPES = new Set([
  "insertText",
  "insertCompositionText",
  "insertLineBreak",
  "insertParagraph",
  "deleteContentBackward",
  "deleteContentForward",
  "deleteWordBackward",
]);

function renderSegment(seg: Segment, index: number): HTMLSpanElement {
  const span = document.createElement("span");
  span.dataset.segmentIndex = String(index);
  if (seg.kind === "word") {
    span.className = "segment-word";
    span.dataset.kind = "word";
    span.textContent = seg.hangul;
  } else {
    span.className = "segment-literal";
    span.dataset.kind = "literal";
    span.textContent = seg.text;
  }
  return span;
}

function renderComposing(composing: ComposingState): HTMLSpanElement {
  const wrap = document.createElement("span");
  wrap.className = "composing-wrap";

  const hasCandidate = composing.converting && composing.candidates.length > 0;
  const text = document.createElement("span");
  text.className = "composing" + (composing.converting ? "" : " frozen");
  text.textContent = hasCandidate
    ? composing.candidates[Math.min(composing.selectedIndex, composing.candidates.length - 1)].hangul
    : composing.spelling;
  wrap.appendChild(text);

  if (hasCandidate) {
    const popup = document.createElement("div");
    popup.className = "candidates";
    composing.candidates.forEach((c, i) => {
      const item = document.createElement("div");
      item.className = "candidate" + (i === composing.selectedIndex ? " selected" : "");
      item.dataset.candidateIndex = String(i);

      const hangul = document.createElement("span");
      hangul.className = "candidate-hangul";
      hangul.textContent = `${i + 1}. ${c.hangul}`;

      const spelling = document.createElement("span");
      spelling.className = "candidate-spelling";
      spelling.textContent = c.spelling;

      item.append(hangul, spelling);
      popup.appendChild(item);
    });
    wrap.appendChild(popup);
  }

  return wrap;
}

export function createEditor(root: HTMLElement, options: EditorOptions): Editor {
  let state: InputState = initialState();

  function render() {
    root.innerHTML = "";
    const frag = document.createDocumentFragment();

    state.segments.slice(0, state.cursor).forEach((seg, i) => frag.appendChild(renderSegment(seg, i)));

    if (state.composing) {
      frag.appendChild(renderComposing(state.composing));
    } else {
      const caret = document.createElement("span");
      caret.className = "caret";
      frag.appendChild(caret);
    }

    state.segments.slice(state.cursor).forEach((seg, i) => frag.appendChild(renderSegment(seg, state.cursor + i)));

    root.appendChild(frag);
    root.classList.toggle("empty", state.segments.length === 0 && !state.composing);
    options.onChange?.(state);
  }

  function dispatch(action: Action) {
    state = reduce(state, action);
    render();
  }

  // Enter：組字中照舊確定；沒有在組字、頁面又要攔 Enter 時交給 onSubmit
  function enter() {
    const composingSomething = state.composing !== null && state.composing.spelling.length > 0;
    if (!composingSomething && options.onSubmit) {
      options.onSubmit();
      return;
    }
    dispatch({ type: "enter" });
  }

  root.addEventListener("beforeinput", (e) => {
    if (PASSTHROUGH_INPUT_TYPES.has(e.inputType)) return;
    e.preventDefault();
  });

  root.addEventListener("input", (e) => {
    const inputEvent = e as InputEvent;

    if (inputEvent.inputType === "deleteContentBackward" || inputEvent.inputType === "deleteWordBackward") {
      dispatch({ type: "backspace" });
      return;
    }

    if (inputEvent.inputType === "insertLineBreak" || inputEvent.inputType === "insertParagraph") {
      enter();
      return;
    }

    if (inputEvent.inputType !== "insertText" || !inputEvent.data) return;
    for (const ch of inputEvent.data) {
      if (/[a-zA-Z]/.test(ch)) {
        dispatch({ type: "char", char: ch });
      } else if (ch === " ") {
        dispatch({ type: "space" });
      } else if (ch === "-") {
        dispatch({ type: "char", char: "-" });
      } else {
        dispatch({ type: "punct", char: ch });
      }
    }
  });

  root.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey) return; // 讓 Ctrl/Cmd 組合鍵（複製、全選…）走原生行為

    if (e.isComposing) {
      if (options.imeWarning) options.imeWarning.textContent = options.imeWarningText;
      return;
    }
    if (options.imeWarning) options.imeWarning.textContent = "";

    const composing = state.composing !== null;

    if (options.fillPlaceholderOnEmpty && (e.key === "Tab" || e.key === "Enter") && state.segments.length === 0 && !composing) {
      e.preventDefault();
      const example = root.dataset.placeholder ?? "";
      for (const ch of example) {
        dispatch(ch === " " ? { type: "space" } : { type: "char", char: ch });
      }
      return;
    }

    if (e.key.length === 1 && /[a-zA-Z]/.test(e.key)) {
      e.preventDefault();
      dispatch({ type: "char", char: e.key });
      return;
    }
    if (e.key === "-") {
      e.preventDefault();
      dispatch({ type: "char", char: "-" });
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      dispatch({ type: "backspace" });
      return;
    }
    if (e.key === " ") {
      e.preventDefault();
      dispatch({ type: "space" });
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      enter();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (composing) e.preventDefault();
      dispatch({ type: "arrow", dir: e.key === "ArrowDown" ? "down" : "up" });
      return;
    }
    if (e.key === "Escape") {
      if (composing) e.preventDefault();
      dispatch({ type: "escape" });
      return;
    }
    if (/^[1-3]$/.test(e.key)) {
      e.preventDefault();
      if (composing) {
        dispatch({ type: "digit", n: Number(e.key) as 1 | 2 | 3 });
      } else {
        dispatch({ type: "punct", char: e.key });
      }
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      dispatch({ type: "punct", char: e.key });
    }
  });

  root.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;

    const candidateEl = target.closest<HTMLElement>("[data-candidate-index]");
    if (candidateEl) {
      const n = (Number(candidateEl.dataset.candidateIndex) + 1) as 1 | 2 | 3;
      dispatch({ type: "digit", n });
      root.focus();
      return;
    }

    const segEl = target.closest<HTMLElement>("[data-segment-index]");
    if (segEl) {
      const index = Number(segEl.dataset.segmentIndex);
      if (segEl.dataset.kind === "word") {
        dispatch({ type: "clickWord", index });
      } else {
        const rect = segEl.getBoundingClientRect();
        const before = e.clientX - rect.left < rect.width / 2;
        dispatch({ type: "clickGap", index: before ? index : index + 1 });
      }
      root.focus();
      return;
    }

    dispatch({ type: "clickGap", index: state.segments.length });
    root.focus();
  });

  render();

  return {
    get state() {
      return state;
    },
    text: () => toPlainText(state),
    clear() {
      state = initialState();
      render();
    },
    typeFresh(letters: string) {
      state = initialState();
      for (const ch of letters) {
        state = reduce(state, { type: "char", char: ch });
      }
      render();
    },
    focus: (opts) => root.focus(opts),
  };
}
