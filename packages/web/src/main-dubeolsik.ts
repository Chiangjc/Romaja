import { carryText } from "./carry-text.js";
import { createDubeolsikEditor } from "./dubeolsik-editor.js";
import { currentLocale } from "./i18n.js";

const locale = currentLocale();

const copyBtn = document.querySelector<HTMLButtonElement>("#copy")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear")!;
const copyLabel = copyBtn.textContent ?? locale.copy;

const editor = createDubeolsikEditor(document.querySelector<HTMLDivElement>("#editor")!, {
  imeWarning: document.querySelector<HTMLParagraphElement>("#ime-warning")!,
  imeWarningText: locale.imeWarning,
  native: false, // 手機預設只看鍵位圖；會打開輸入框的是外接鍵盤，照實體鍵位轉換
  fillPlaceholderOnEmpty: true,
});

carryText(editor);

copyBtn.addEventListener("click", async () => {
  editor.finalize();
  await navigator.clipboard.writeText(editor.text());
  copyBtn.textContent = locale.copied;
  setTimeout(() => (copyBtn.textContent = copyLabel), 1000);
});

clearBtn.addEventListener("click", () => {
  editor.clear();
  editor.focus();
});

// 例句按鈕顯示的是韓文結果（方便使用者知道打出來會是什麼），實際要模擬的物理鍵位
// 放在 data-keys；跟 placeholder／Tab 自動填字用的 data-placeholder（本身就是鍵位序列）分開。
document.querySelectorAll<HTMLButtonElement>("[data-keys]").forEach((btn) => {
  btn.addEventListener("click", () => {
    editor.typeFresh(btn.dataset.keys ?? "");
    editor.focus();
  });
});

// 手機、平板接了外接鍵盤：打開輸入框（樣式在 style.css 的 .ext-kbd）
document.querySelector("#external-keyboard")?.addEventListener("click", () => {
  document.documentElement.classList.add("ext-kbd");
  editor.focus();
});

// 手機上一進頁面就 focus 會直接跳出鍵盤蓋住半個畫面，只在桌機自動 focus
if (!window.matchMedia("(hover: none) and (pointer: coarse)").matches) editor.focus();
