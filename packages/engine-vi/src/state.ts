import { telexWord } from "./telex.js";

/** committed：已經確定的文字；pending：目前這個詞的按鍵（還會隨著後面的鍵重算） */
export interface ViState {
  committed: string;
  pending: string;
}

export function initialViState(): ViState {
  return { committed: "", pending: "" };
}

/** 目前這個詞轉出來的越南文 */
export function pendingText(state: ViState): string {
  return telexWord(state.pending);
}

/** 把目前這個詞定案。按空白、標點、Enter、複製之前都要呼叫 */
export function finalizeState(state: ViState): ViState {
  if (!state.pending) return state;
  return { committed: state.committed + telexWord(state.pending), pending: "" };
}

export function feedLetter(state: ViState, ch: string): ViState {
  return { committed: state.committed, pending: state.pending + ch };
}

/** 空白、標點、數字：先把詞定案再接上去 */
export function feedLiteral(state: ViState, ch: string): ViState {
  const f = finalizeState(state);
  return { committed: f.committed + ch, pending: "" };
}

/** 組字中刪一個按鍵（當下重算）；沒有在組字就刪一個字 */
export function feedBackspace(state: ViState): ViState {
  if (state.pending) return { committed: state.committed, pending: state.pending.slice(0, -1) };
  const chars = Array.from(state.committed);
  chars.pop();
  return { committed: chars.join(""), pending: "" };
}

export function toPlainText(state: ViState): string {
  return state.committed + telexWord(state.pending);
}
