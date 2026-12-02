// Latype Practice 影片選單（/practice/）：列出 public/lessons/index.json 裡的課，
// 可以搜尋、照程度篩選，上面放「繼續練習」。卡片建置時已經先寫進頁面（cards.ts），這裡加上進度重畫。

import "./video.css";
import { cardHtml, lessonHref, thumb, titleOf, type LessonSummary, type Ui } from "./cards.js";
import { loadLast, loadProgress } from "./storage.js";

const isEn = document.documentElement.lang.startsWith("en");
const ui: Ui = isEn ? "en" : "zh";

const T = isEn
  ? {
      at: (i: number, n: number) => `Line ${i} of ${n}`,
      done: "Finished",
      loadError: "Couldn't load the video list.",
    }
  : {
      at: (i: number, n: number) => `練到第 ${i} / ${n} 句`,
      done: "練完了",
      loadError: "影片清單載入失敗。",
    };

/** 這一課的進度說明；沒練過回傳 null */
function progressText(l: LessonSummary): { text: string; ratio: number } | null {
  const p = loadProgress(l.id);
  if (!p) return null;
  if (p.idx >= l.lines) return { text: T.done, ratio: 1 };
  if (p.idx === 0 && Object.keys(p.firstTry).length === 0) return null;
  return { text: T.at(p.idx + 1, l.lines), ratio: p.idx / l.lines };
}

function showContinue(lessons: LessonSummary[]) {
  const id = loadLast();
  const l = lessons.find((x) => x.id === id);
  if (!l) return;
  const prog = progressText(l);
  if (!prog || prog.ratio >= 1) return;
  const el = document.querySelector<HTMLAnchorElement>("#continue")!;
  el.href = lessonHref(ui, l.id);
  el.querySelector<HTMLImageElement>("img")!.src = thumb(l.youtubeId);
  el.querySelector(".practice-continue-title")!.textContent = titleOf(ui, l);
  el.querySelector(".practice-continue-meta")!.textContent = `${l.channel} · ${prog.text}`;
  el.hidden = false;
}

async function main() {
  const list = document.querySelector<HTMLUListElement>("#lessons")!;
  const empty = document.querySelector<HTMLParagraphElement>("#empty")!;
  const search = document.querySelector<HTMLInputElement>("#search")!;
  const levelButtons = document.querySelectorAll<HTMLButtonElement>("[data-level]");

  const res = await fetch("/lessons/index.json").catch(() => null);
  const lessons = res?.ok ? ((await res.json().catch(() => null)) as LessonSummary[] | null) : null;
  if (!Array.isArray(lessons)) {
    empty.textContent = T.loadError;
    empty.hidden = false;
    return;
  }

  let level = "";

  function render() {
    const q = search.value.trim().toLowerCase();
    levelButtons.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.level === level)));
    const shown = lessons!.filter((l) => {
      if (level && l.level !== level) return false;
      if (!q) return true;
      return [l.title.zh, l.title.en, l.channel].some((s) => s.toLowerCase().includes(q));
    });
    list.innerHTML = shown.map((l) => cardHtml(ui, l, progressText(l))).join("");
    empty.hidden = shown.length > 0;
  }

  levelButtons.forEach((b) =>
    b.addEventListener("click", () => {
      level = b.dataset.level ?? "";
      render();
    }),
  );
  search.addEventListener("input", render);

  showContinue(lessons);
  render();
}

main();
