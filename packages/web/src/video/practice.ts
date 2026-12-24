// 影片練習頁（/video/lesson/?id=…）：播一句、停下來、打出聽到的韓文、對答案、下一句。
// 規格見 VIDEO.md「頁面與互動」。

import "./video.css";
import { syllableToKeys } from "@romanization/engine-dubeolsik";
import { createDubeolsikEditor, isTouchOnly } from "../dubeolsik-editor.js";
import { createEditor } from "../editor.js";
import { currentLocale } from "../i18n.js";
import { check, isSyllable, mask, spelling, syllableCount, type CheckResult } from "./compare.js";
import { createPlayer, type SegmentPlayer } from "./player.js";
import { PREFS_KEY, loadJson, progressKey as progressKeyOf, saveJson, saveLast, type Progress } from "./storage.js";
import { loadKoreanFrequency } from "../ko-frequency.js";

interface Sentence {
  s: number;
  e: number;
  ko: string;
}

interface Lesson {
  id: string;
  title: { zh: string; en: string };
  youtubeId: string;
  channel: string;
  level: string;
  start: number;
  end: number;
  sentences: Sentence[];
}

type Mode = "dictation" | "copy";
/** 두벌식是主要的練習方式，羅馬拼音給還沒學鍵盤的人 */
type InputKind = "dubeolsik" | "romaja";

interface Prefs {
  mode: Mode;
  input: InputKind;
  rate: number;
}

/** 練習頁只用到輸入框的這幾個動作，두벌식和羅馬拼音兩種輸入框都有 */
interface TypingBox {
  text(): string;
  clear(): void;
  focus(options?: FocusOptions): void;
}

const isEn = document.documentElement.lang.startsWith("en");
const locale = currentLocale();

const T = isEn
  ? {
      progress: (i: number, n: number) => `Line ${i} / ${n}`,
      meta: (channel: string, n: number) => `${channel} · ${n} lines · `,
      watch: "Watch the full video on YouTube",
      answer: "Answer",
      typed: "You typed",
      spelling: "Spelling",
      keys: "Keys",
      phoneKeyboard: "Korean keyboard",
      phoneEditorLabel: "Type the Korean you hear (your phone's Korean keyboard)",
      editorLabel: { dubeolsik: "Type the Korean you hear (Dubeolsik)", romaja: "Type the Korean you hear (romanized)" },
      correct: "Correct! Press Enter for the next line.",
      wrong: (m: number, n: number) => `${m} of ${n} syllables right. Fix it and press Enter to check again, or press Enter now to move on.`,
      check: "Check",
      next: "Next",
      done: (k: number, n: number) => `Done! You got ${k} of ${n} lines right on the first try.`,
      restart: "Start over",
      notFound: "This lesson doesn't exist.",
      videoError: "This video can't be played here (it may have been removed or had embedding turned off).",
      blank: "blank",
    }
  : {
      progress: (i: number, n: number) => `第 ${i} / ${n} 句`,
      meta: (channel: string, n: number) => `${channel} · ${n} 句 · `,
      watch: "到 YouTube 看完整影片",
      answer: "答案",
      typed: "你打的",
      spelling: "拼法",
      keys: "按鍵",
      phoneKeyboard: "手機韓文鍵盤",
      phoneEditorLabel: "打出聽到的韓文（手機的韓文鍵盤）",
      editorLabel: { dubeolsik: "打出聽到的韓文（두벌식）", romaja: "打出聽到的韓文（羅馬拼音）" },
      correct: "全對！按 Enter 下一句。",
      wrong: (m: number, n: number) => `${n} 個字對了 ${m} 個。改好再按 Enter 重新對答案，或直接按 Enter 下一句。`,
      check: "對答案",
      next: "下一句",
      done: (k: number, n: number) => `練完了！${n} 句裡第一次就對的有 ${k} 句。`,
      restart: "從頭再練一次",
      notFound: "找不到這一課。",
      videoError: "這部影片在這裡播不了（可能被刪除，或原頻道關閉了嵌入）。",
      blank: "空格",
    };

const $ = <E extends HTMLElement>(sel: string) => document.querySelector<E>(sel)!;

function showError(msg: string) {
  $("#practice").hidden = true;
  const el = $("#error");
  el.textContent = msg;
  el.hidden = false;
  $("#lesson-meta").textContent = "";
}

async function loadLesson(): Promise<Lesson | null> {
  const id = new URLSearchParams(location.search).get("id") ?? "";
  if (!/^[a-z0-9-]+$/.test(id)) return null;
  const res = await fetch(`/lessons/${id}.json`).catch(() => null);
  if (!res || !res.ok) return null;
  return (await res.json().catch(() => null)) as Lesson | null;
}

function start(lesson: Lesson) {
  const n = lesson.sentences.length;
  const progressKey = progressKeyOf(lesson.id);
  const prefs = loadJson<Prefs>(PREFS_KEY, { mode: "dictation", input: "dubeolsik", rate: 1 });
  if (prefs.input !== "romaja") prefs.input = "dubeolsik";
  const progress = loadJson<Progress>(progressKey, { idx: 0, firstTry: {} });
  if (progress.idx >= n) progress.idx = 0;
  saveLast(lesson.id);

  // 手機、平板用自己的韓文鍵盤打，不是照實體鍵位，所以不叫두벌식，也不列英文按鍵和鍵位圖
  const phoneKeyboard = isTouchOnly();
  if (phoneKeyboard) $('[data-input="dubeolsik"]').textContent = T.phoneKeyboard;

  let revealed = 0;
  let result: CheckResult | null = null;
  let checkedText: string | null = null;

  // ── 頁首資訊 ──
  const title = isEn ? lesson.title.en : lesson.title.zh;
  document.title = `${title}｜latype`;
  $("#lesson-title").textContent = title;
  const meta = $("#lesson-meta");
  meta.textContent = T.meta(lesson.channel, n);
  const watch = document.createElement("a");
  watch.href = `https://www.youtube.com/watch?v=${encodeURIComponent(lesson.youtubeId)}&t=${Math.floor(lesson.start)}s`;
  watch.target = "_blank";
  watch.rel = "noopener";
  watch.textContent = T.watch;
  meta.appendChild(watch);
  $("#practice").hidden = false;

  const promptEl = $("#prompt");
  const resultEl = $("#result");
  const progressEl = $("#progress");
  const checkBtn = $<HTMLButtonElement>("#check");
  const hintBtn = $<HTMLButtonElement>("#hint");
  const overlay = $<HTMLButtonElement>("#video-overlay");
  const subcover = $<HTMLDivElement>("#subcover");
  const speed = $<HTMLSelectElement>("#speed");
  speed.value = String(prefs.rate);

  const current = () => lesson.sentences[progress.idx];

  let player: SegmentPlayer;

  // 對完答案之後又改了字：收起結果，Enter 變回「對答案」
  const onEditorChange = () => {
    if (result && checkedText !== null && editor.text() !== checkedText) {
      result = null;
      checkedText = null;
      render();
    }
  };

  // 換輸入法時整個輸入框重建：換一個新的元素，舊的事件處理器跟著丟掉
  function makeEditor(): TypingBox {
    const old = $("#editor");
    const el = old.cloneNode(false) as HTMLElement;
    old.replaceWith(el);
    el.setAttribute("aria-label", phoneKeyboard && prefs.input === "dubeolsik" ? T.phoneEditorLabel : T.editorLabel[prefs.input]);
    const common = { imeWarning: $("#ime-warning"), imeWarningText: locale.imeWarning, onSubmit: () => submit() };
    el.classList.remove("with-candidates"); // 두벌식沒有候選，不用留選單的位置
    const candidateMenu = $("#candidates");
    candidateMenu.hidden = true;
    return prefs.input === "dubeolsik"
      ? createDubeolsikEditor(el, { ...common, latinHint: locale.latinHint, onChange: () => editor && onEditorChange() })
      : createEditor(el, { ...common, candidateMenu, onChange: () => editor && onEditorChange() });
  }

  let editor: TypingBox = null as unknown as TypingBox;
  editor = makeEditor();
  const kbdMap = $<HTMLDetailsElement>("#kbd-map");

  function playCurrent(rate = prefs.rate) {
    overlay.classList.remove("idle");
    const s = current();
    player.play(s.s, s.e, rate);
    editor.focus({ preventScroll: true });
  }

  function charSpans(chars: { ch: string; cls?: string }[]): DocumentFragment {
    const frag = document.createDocumentFragment();
    for (const { ch, cls } of chars) {
      const span = document.createElement("span");
      if (cls) span.className = cls;
      span.textContent = ch;
      frag.appendChild(span);
    }
    return frag;
  }

  // 두벌식的按鍵提示：一個音節一組鍵，中間留一點空隙比較好對
  function keySpans(text: string): DocumentFragment {
    const frag = document.createDocumentFragment();
    for (const ch of text.normalize("NFC")) {
      if (isSyllable(ch)) {
        const span = document.createElement("span");
        span.className = "key-syl";
        span.textContent = syllableToKeys(ch);
        frag.appendChild(span);
      } else {
        frag.append(ch);
      }
    }
    return frag;
  }

  function renderPrompt() {
    const ko = current().ko;
    promptEl.innerHTML = "";
    if (prefs.mode === "copy" || result) {
      promptEl.textContent = ko;
      return;
    }
    for (const ch of mask(ko, revealed)) {
      const span = document.createElement("span");
      if (ch === null) {
        span.className = "blank";
        span.setAttribute("aria-label", T.blank);
      } else {
        span.textContent = ch;
      }
      promptEl.appendChild(span);
    }
  }

  function renderResult() {
    resultEl.innerHTML = "";
    resultEl.hidden = !result;
    if (!result) return;
    const row = (label: string, body: Node | string, cls = "") => {
      const p = document.createElement("p");
      p.className = "video-result-row " + cls;
      const l = document.createElement("span");
      l.className = "video-result-label";
      l.textContent = label;
      const b = document.createElement("span");
      b.className = "video-result-body";
      b.append(body);
      p.append(l, b);
      resultEl.appendChild(p);
    };
    const status = document.createElement("p");
    status.className = "video-result-status " + (result.correct ? "ok" : "wrong");
    status.textContent = result.correct ? T.correct : T.wrong(result.matched, result.total);
    resultEl.appendChild(status);
    if (!result.correct) {
      row(T.answer, charSpans(result.answer.map((c) => ({ ch: c.ch, cls: c.status === "miss" ? "miss" : undefined }))));
      row(T.typed, charSpans(result.typed.map((c) => ({ ch: c.ch, cls: c.status === "extra" ? "extra" : undefined }))));
    }
    if (prefs.input === "dubeolsik") {
      if (!phoneKeyboard) row(T.keys, keySpans(current().ko), "mono keys");
    } else row(T.spelling, spelling(current().ko), "mono");
  }

  function render() {
    progressEl.textContent = T.progress(progress.idx + 1, n);
    document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) => {
      b.setAttribute("aria-checked", String(b.dataset.mode === prefs.mode));
    });
    document.querySelectorAll<HTMLButtonElement>("[data-input]").forEach((b) => {
      b.setAttribute("aria-checked", String(b.dataset.input === prefs.input));
    });
    kbdMap.hidden = phoneKeyboard || prefs.input !== "dubeolsik";
    // 很多綜藝、電台影片把字幕燒在畫面上：聽寫時遮住下方，對完答案再打開
    subcover.hidden = prefs.mode !== "dictation" || !!result;
    renderPrompt();
    renderResult();
    checkBtn.textContent = result ? T.next : T.check;
    hintBtn.disabled = prefs.mode !== "dictation" || !!result || revealed >= syllableCount(current().ko);
  }

  function doCheck() {
    const text = editor.text();
    if (!text.trim()) return;
    result = check(current().ko, text);
    checkedText = text;
    if (!(progress.idx in progress.firstTry)) {
      progress.firstTry[progress.idx] = result.correct;
      saveJson(progressKey, progress);
    }
    render();
  }

  function next() {
    progress.idx++;
    revealed = 0;
    result = null;
    checkedText = null;
    editor.clear();
    if (progress.idx >= n) {
      saveJson(progressKey, progress);
      showDone();
      return;
    }
    saveJson(progressKey, progress);
    render();
    playCurrent();
  }

  function submit() {
    if (result && editor.text() === checkedText) next();
    else doCheck();
  }

  function showDone() {
    player.stop();
    $("#practice").hidden = true;
    const done = $("#done");
    done.innerHTML = "";
    const k = Object.values(progress.firstTry).filter(Boolean).length;
    const p = document.createElement("p");
    p.textContent = T.done(k, n);
    const again = document.createElement("button");
    again.type = "button";
    again.textContent = T.restart;
    again.addEventListener("click", () => {
      progress.idx = 0;
      progress.firstTry = {};
      saveJson(progressKey, progress);
      done.hidden = true;
      $("#practice").hidden = false;
      render();
      playCurrent();
    });
    done.append(p, again);
    done.hidden = false;
  }

  function hint() {
    if (prefs.mode !== "dictation" || result) return;
    revealed = Math.min(revealed + 1, syllableCount(current().ko));
    render();
    editor.focus({ preventScroll: true });
  }

  player = createPlayer($("#player"), {
    videoId: lesson.youtubeId,
    start: current().s,
    onSegmentEnd: () => editor.focus({ preventScroll: true }),
    onError: () => showError(T.videoError),
  });

  // ── 按鈕 ──
  overlay.classList.add("idle");
  overlay.addEventListener("click", () => playCurrent());
  $("#replay").addEventListener("click", () => playCurrent());
  checkBtn.addEventListener("click", () => {
    submit();
    editor.focus({ preventScroll: true });
  });
  hintBtn.addEventListener("click", hint);
  speed.addEventListener("change", () => {
    prefs.rate = Number(speed.value) || 1;
    saveJson(PREFS_KEY, prefs);
    editor.focus({ preventScroll: true });
  });
  document.querySelectorAll<HTMLButtonElement>("[data-mode]").forEach((b) => {
    b.addEventListener("click", () => {
      prefs.mode = b.dataset.mode === "copy" ? "copy" : "dictation";
      saveJson(PREFS_KEY, prefs);
      render();
      editor.focus({ preventScroll: true });
    });
  });

  document.querySelectorAll<HTMLButtonElement>("[data-input]").forEach((b) => {
    b.addEventListener("click", () => {
      const input: InputKind = b.dataset.input === "romaja" ? "romaja" : "dubeolsik";
      if (input === prefs.input) return;
      prefs.input = input;
      saveJson(PREFS_KEY, prefs);
      result = null;
      checkedText = null;
      editor = makeEditor();
      render();
      editor.focus({ preventScroll: true });
    });
  });

  // ── 快速鍵：Tab 重播、Shift+Tab 慢速重播、Ctrl+H 提示 ──
  // 掛在 capture 階段，比輸入框先收到，也擋掉 Tab 移動焦點
  window.addEventListener(
    "keydown",
    (e) => {
      if ($("#practice").hidden) return;
      if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        playCurrent(e.shiftKey ? Math.min(prefs.rate, 0.75) : prefs.rate);
        return;
      }
      if (e.ctrlKey && !e.metaKey && (e.key === "h" || e.key === "H")) {
        e.preventDefault();
        hint();
      }
    },
    true,
  );

  render();
  editor.focus({ preventScroll: true });
}

loadLesson().then((lesson) => {
  if (!lesson || !Array.isArray(lesson.sentences) || lesson.sentences.length === 0) {
    showError(T.notFound);
    return;
  }
  start(lesson);
});

void loadKoreanFrequency();
