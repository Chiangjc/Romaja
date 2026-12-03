export { telexWord } from "./telex.js";
export {
  initialViState,
  pendingText,
  finalizeState,
  feedLetter,
  feedLiteral,
  feedBackspace,
  toPlainText,
  type ViState,
} from "./state.js";
export { wordToTelex, toTelex, stripDiacritics, roundTrips } from "./reverse.js";
