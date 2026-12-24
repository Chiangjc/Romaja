import { carryText } from "./carry-text.js";
import { createEditor } from "./editor.js";
import { currentLocale } from "./i18n.js";
import { loadKoreanFrequency } from "./ko-frequency.js";

const locale = currentLocale();

const editorEl = document.querySelector<HTMLDivElement>("#editor")!;
const imeWarning = document.querySelector<HTMLParagraphElement>("#ime-warning")!;
const copyBtn = document.querySelector<HTMLButtonElement>("#copy")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear")!;
const copyLabel = copyBtn.textContent ?? locale.copy;

const editor = createEditor(editorEl, {
  candidateMenu: document.querySelector<HTMLElement>("#candidates")!,
  keepVisible: copyBtn,
  imeWarning,
  imeWarningText: locale.imeWarning,
  fillPlaceholderOnEmpty: true,
});

carryText(editor);

copyBtn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(editor.text());
  copyBtn.textContent = locale.copied;
  setTimeout(() => (copyBtn.textContent = copyLabel), 1000);
});

clearBtn.addEventListener("click", () => {
  editor.clear();
  editor.focus();
});

document.querySelectorAll<HTMLButtonElement>("[data-example]").forEach((btn) => {
  btn.addEventListener("click", () => {
    editor.typeFresh(btn.dataset.example ?? "");
    editor.focus();
  });
});

// 載入時不捲動：視窗很矮時捲下去會讓 ⇄ 跟另一頁的位置對不上，沒辦法原地連續切換
editor.focus({ preventScroll: true });
void loadKoreanFrequency();
