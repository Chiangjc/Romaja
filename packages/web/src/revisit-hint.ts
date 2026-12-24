// 按過「複製」之後，在按鈕下面提示怎麼下次直接打開：手機是加入主畫面，電腦是加入書籤。
// 已經從主畫面打開的就不用提示。由 vite.config.ts 插進每一頁。
const copyButton = document.querySelector<HTMLButtonElement>("#copy");
const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

if (copyButton && !standalone) {
  copyButton.addEventListener(
    "click",
    () => {
      const isEn = document.documentElement.lang.startsWith("en");
      const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
      const keys = /Mac/.test(navigator.platform) ? "⌘D" : "Ctrl+D";
      const p = document.createElement("p");
      p.className = "revisit-hint";
      if (touch) {
        p.textContent = isEn
          ? "Use this often? Choose “Add to Home Screen” in your browser menu to open it in one tap."
          : "常用的話，從瀏覽器選單選「加入主畫面」，下次直接打。";
      } else {
        p.textContent = isEn ? `Use this often? Press ${keys} to bookmark this page.` : `常用的話，按 ${keys} 加入書籤，下次直接打。`;
      }
      copyButton.closest(".actions")?.after(p);
    },
    { once: true },
  );
}
