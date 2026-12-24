// 韓文羅馬拼音輸入框：把 @romanization/input-state 接到一個 contenteditable 元素上，
// 負責畫面（已確定的字、組字中的字、候選列）和鍵盤、滑鼠、手機軟鍵盤的事件。
// 首頁（main.ts）和影片練習頁共用這一份，頁面只處理自己的按鈕和流程。

import { computeCandidates, initialState, reduce, toPlainText, type Action, type ComposingState, type InputState, type Segment } from "@romanization/input-state";

export interface EditorOptions {
  /** 候選下拉選單的元素，要跟輸入框放在同一個 .editor-wrap 裡；提示文字寫在它的 data-* 上（index.html） */
  candidateMenu: HTMLElement;
  /** 手機鍵盤彈出時，頁面捲到這個元素也看得到（預設是輸入框，包含留給候選選單的位置） */
  keepVisible?: HTMLElement;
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
  /** 換成這段已經確定的文字（從另一種輸入法切過來時用） */
  setText(text: string): void;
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

  return wrap;
}

/**
 * 組不出字、而且再打下去也不會變成字（xyz），才需要提示。
 * 詞打到一半停在子音（annyeongh）也沒有候選，接個母音就有了，不算錯。
 */
export function isUnreadable(spelling: string): boolean {
  if (!spelling) return false;
  return ["", "a", "ha"].every((rest) => computeCandidates(spelling + rest).length === 0);
}

/**
 * 候選下拉選單：跟著正在打的詞，浮在輸入框裡面。輸入框下半部留了它的高度（style.css 的
 * .with-candidates），所以不會蓋住下面的「複製」，出現時按鈕也不會跳動。
 */
function renderCandidates(menu: HTMLElement, composing: ComposingState | null) {
  menu.innerHTML = "";
  const candidates = composing?.converting ? composing.candidates : [];
  if (composing && candidates.length > 0) {
    const list = document.createElement("div");
    list.className = "candidate-list";
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", menu.dataset.label ?? "");
    candidates.forEach((c, i) => {
      const item = document.createElement("div");
      const selected = i === composing.selectedIndex;
      item.className = "candidate" + (selected ? " selected" : "");
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(selected));
      item.dataset.candidateIndex = String(i);

      const hangul = document.createElement("span");
      hangul.className = "candidate-hangul";
      hangul.lang = "ko";
      const number = document.createElement("span");
      number.className = "candidate-number";
      number.textContent = `${i + 1}. `;
      hangul.append(number, c.hangul);

      const spelling = document.createElement("span");
      spelling.className = "candidate-spelling";
      spelling.textContent = c.spelling;

      item.append(hangul, spelling);
      list.appendChild(item);
    });
    menu.appendChild(list);
  } else if (composing?.converting && isUnreadable(composing.spelling)) {
    const message = document.createElement("p");
    message.className = "candidate-note";
    message.textContent = menu.dataset.unreadable ?? "";
    menu.appendChild(message);
  } else {
    menu.hidden = true;
    return;
  }
  menu.hidden = false;
}

/** 選單放在正在打的詞下面，靠右邊放不下時往左移 */
function placeCandidates(menu: HTMLElement, root: HTMLElement) {
  const rects = root.querySelector(".composing")?.getClientRects();
  const wrap = menu.offsetParent?.getBoundingClientRect();
  if (menu.hidden || !rects?.length || !wrap) return;
  const word = rects[rects.length - 1]; // 詞太長折行時，跟著最後一行
  menu.style.top = `${word.bottom - wrap.top + 6}px`;
  menu.style.left = `${Math.max(0, Math.min(word.left - wrap.left, wrap.width - menu.offsetWidth))}px`;
}

/**
 * 手機鍵盤彈出時瀏覽器只保證輸入框看得到，下面的候選選單會被鍵盤擋住：
 * 往下捲到 target 露出來為止，但輸入框本身不能捲到頁首後面。
 */
function scrollAboveKeyboard(root: HTMLElement, target: HTMLElement) {
  const viewport = window.visualViewport;
  if (!viewport || viewport.scale > 1.05) return; // 使用者自己放大畫面時不干涉
  const margin = 8;
  const top = viewport.offsetTop + (document.querySelector(".site-header")?.clientHeight ?? 0) + margin;
  const hidden = target.getBoundingClientRect().bottom + margin - (viewport.offsetTop + viewport.height);
  const room = root.getBoundingClientRect().top - top;
  const distance = Math.min(hidden, room);
  if (distance > 0) window.scrollBy({ top: distance });
}

export function createEditor(root: HTMLElement, options: EditorOptions): Editor {
  let state: InputState = initialState();
  root.classList.add("with-candidates");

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
    renderCandidates(options.candidateMenu, state.composing);
    placeCandidates(options.candidateMenu, root);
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

  // 按候選時不讓輸入框失焦，手機鍵盤才不會收起來。
  // 用 onclick 而不是 addEventListener：練習頁切換輸入法會重建輸入框，選單還是同一個元素
  options.candidateMenu.onmousedown = (e) => e.preventDefault();
  options.candidateMenu.onclick = (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-candidate-index]");
    if (!el) return;
    dispatch({ type: "digit", n: (Number(el.dataset.candidateIndex) + 1) as 1 | 2 | 3 });
    root.focus({ preventScroll: true });
  };

  window.addEventListener("resize", () => {
    if (root.isConnected) placeCandidates(options.candidateMenu, root);
  });

  window.visualViewport?.addEventListener("resize", () => {
    if (!root.isConnected || document.activeElement !== root) return;
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    scrollAboveKeyboard(root, options.keepVisible ?? root);
  });

  root.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;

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
    setText(text: string) {
      // 照空白切開，使用者才點得到詞和詞之間的位置
      const segments: Segment[] = (text.match(/\s+|\S+/g) ?? []).map((t) => ({ kind: "literal", text: t }));
      state = { segments, cursor: segments.length, composing: null };
      render();
    },
    focus: (opts) => root.focus(opts),
  };
}
