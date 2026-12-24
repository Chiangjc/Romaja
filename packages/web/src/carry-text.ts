// 韓文的兩種輸入法（羅馬拼音／두벌식）是兩個頁面：點上面的切換時，把打到一半的文字帶過去。
// 只存在這個分頁的 sessionStorage，到了另一頁讀出來就刪掉。
const KEY = "latype:carry";

export function carryText(editor: { text(): string; setText(text: string): void }) {
  try {
    const text = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (text) editor.setText(text);
  } catch {
    /* 瀏覽器不給存就算了，照樣能切換 */
  }
  document.querySelectorAll<HTMLAnchorElement>(".dir-choices a:not([aria-current])").forEach((link) => {
    link.addEventListener("click", () => {
      try {
        sessionStorage.setItem(KEY, editor.text());
      } catch {
        /* 同上 */
      }
    });
  });
}
