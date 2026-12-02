// 選單上的影片卡片。產生 HTML 字串，建置時（vite.config.ts）先把卡片寫進頁面，
// 讓搜尋引擎不跑 JavaScript 也看得到有哪些影片；載入後 menu.ts 用同一個函式加上進度重畫。

export interface LessonSummary {
  id: string;
  title: { zh: string; en: string };
  youtubeId: string;
  channel: string;
  level: "beginner" | "elementary" | "intermediate" | "advanced";
  lines: number;
  seconds: number;
}

export type Ui = "zh" | "en";

export const LEVELS: Record<Ui, Record<LessonSummary["level"], string>> = {
  zh: { beginner: "入門", elementary: "初級", intermediate: "中級", advanced: "高級" },
  en: { beginner: "Beginner", elementary: "Elementary", intermediate: "Intermediate", advanced: "Advanced" },
};

const lines = (ui: Ui, n: number) => (ui === "en" ? `${n} lines` : `${n} 句`);

export const lessonHref = (ui: Ui, id: string) =>
  `${ui === "en" ? "/en/practice/lesson/" : "/practice/lesson/"}?id=${encodeURIComponent(id)}`;
export const thumb = (youtubeId: string) => `https://i.ytimg.com/vi/${encodeURIComponent(youtubeId)}/mqdefault.jpg`;
export const titleOf = (ui: Ui, l: LessonSummary) => l.title[ui];

export function minutes(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** 一張卡片的 <li>；progress 是練過的進度（沒練過不傳） */
export function cardHtml(ui: Ui, l: LessonSummary, progress?: { text: string; ratio: number } | null): string {
  const prog = progress
    ? `<span class="practice-card-progress"><span style="width:${Math.round(progress.ratio * 100)}%"></span></span>` +
      `<span class="practice-card-note">${esc(progress.text)}</span>`
    : "";
  return (
    `<li><a class="practice-card" href="${esc(lessonHref(ui, l.id))}">` +
    `<span class="practice-card-media">` +
    `<img src="${esc(thumb(l.youtubeId))}" alt="" loading="lazy" />` +
    `<span class="practice-card-level">${esc(LEVELS[ui][l.level] ?? l.level)}</span>` +
    `<span class="practice-card-len">${esc(`${lines(ui, l.lines)} · ${minutes(l.seconds)}`)}</span>` +
    `</span>` +
    `<span class="practice-card-title">${esc(titleOf(ui, l))}</span>` +
    `<span class="practice-card-channel">${esc(l.channel)}</span>` +
    prog +
    `</a></li>`
  );
}
