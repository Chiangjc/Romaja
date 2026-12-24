// 頁首的語言選單（<details>）：點選單外面或按 Esc 就收起來。沒有 JavaScript 時選單照樣能開關。
const menu = document.querySelector<HTMLDetailsElement>(".lang-menu");
if (menu) {
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target as Node)) menu.open = false;
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !menu.open) return;
    menu.open = false;
    menu.querySelector("summary")?.focus();
  });
}
