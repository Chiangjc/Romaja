// 泰文鍵位圖：建置時由 vite.config.ts 把 <!--kbd-th--> 換成這裡畫的圖，
// 鍵位只寫在 engine-th 一個地方，圖和實際打字不會對不上。
import { isCombining, THAI_ROWS } from "../../engine-th/src/layout";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
/** 上下方的母音和聲調掛在 ◌ 上，單獨顯示才看得清楚 */
const show = (ch: string) => (isCombining(ch) ? "\u25cc" + ch : esc(ch));

export function thaiKeyboardHtml(): string {
  const rows = THAI_ROWS.map((row, i) => {
    const keys = row.map(
      (k) =>
        `<span class="kbd-key"><span class="kbd-shift" lang="th">${show(k.thaiShift)}</span><span class="kbd-jamo" lang="th">${show(k.thai)}</span><span class="kbd-latin">${esc(k.latin)}</span></span>`,
    );
    return `<div class="kbd-row kbd-th-row-${i + 1}">${keys.join("")}</div>`;
  });
  return `<div class="kbd-scroll">
              <div class="kbd-diagram kbd-th">
                ${rows.join("\n                ")}
              </div>
            </div>`;
}
