import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { siteNav } from "../site-nav/index.mjs";
import { thaiKeyboardHtml } from "./src/thai-keyboard";
import { cardHtml, type LessonSummary } from "./src/video/cards";

// Latype Practice 選單：建置時就把 public/lessons/index.json 的卡片寫進 <!--lesson-list-->，
// 搜尋引擎不跑 JavaScript 也看得到有哪些影片
function lessonList(): Plugin {
  return {
    name: "latype-lesson-list",
    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        if (!html.includes("<!--lesson-list-->")) return html;
        const lessons = JSON.parse(readFileSync(resolve(__dirname, "public/lessons/index.json"), "utf8")) as LessonSummary[];
        const ui = ctx.path.startsWith("/en/") ? "en" : "zh";
        return html.replace("<!--lesson-list-->", lessons.map((l) => cardHtml(ui, l)).join("\n"));
      },
    },
  };
}

// 泰文鍵位圖：從 engine-th 的鍵位表畫出來，寫進 <!--kbd-th-->
function thaiKeyboard(): Plugin {
  return {
    name: "latype-thai-keyboard",
    transformIndexHtml: { order: "pre", handler: (html) => html.replace("<!--kbd-th-->", () => thaiKeyboardHtml()) },
  };
}

// 每一頁右下角的回饋按鈕：把 src/feedback.ts 插進所有頁面（順便插 src/header.ts、src/revisit-hint.ts）。
// 開發時沒有 Worker，/api/feedback 由這裡假裝收下，內容印在 dev server 的 log。
function feedback(): Plugin {
  return {
    name: "latype-feedback",
    transformIndexHtml: {
      order: "pre",
      handler: () => [
        { tag: "script", attrs: { type: "module", src: "/src/feedback.ts" }, injectTo: "body" },
        { tag: "script", attrs: { type: "module", src: "/src/header.ts" }, injectTo: "body" },
        { tag: "script", attrs: { type: "module", src: "/src/revisit-hint.ts" }, injectTo: "body" },
      ],
    },
    configureServer(server) {
      server.middlewares.use("/api/feedback", (req, res) => {
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", () => {
          console.log("[feedback] (dev，沒有真的寄出)", body);
          res.setHeader("Content-Type", "application/json");
          res.end('{"ok":true}');
        });
      });
    },
  };
}

export default defineConfig({
  // 頁首、⇄ 方向切換列、工具清單由 site-nav 產生
  plugins: [siteNav(), lessonList(), thaiKeyboard(), feedback()],
  server: {
    port: process.env.PORT ? Number(process.env.PORT) : 5173,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, "index.html"),
        en: resolve(__dirname, "en/index.html"),
        privacy: resolve(__dirname, "privacy/index.html"),
        enPrivacy: resolve(__dirname, "en/privacy/index.html"),
        ja: resolve(__dirname, "ja/index.html"),
        enJa: resolve(__dirname, "en/ja/index.html"),
        vi: resolve(__dirname, "vi/index.html"),
        enVi: resolve(__dirname, "en/vi/index.html"),
        th: resolve(__dirname, "th/index.html"),
        enTh: resolve(__dirname, "en/th/index.html"),
        dubeolsik: resolve(__dirname, "dubeolsik/index.html"),
        enDubeolsik: resolve(__dirname, "en/dubeolsik/index.html"),
        romanize: resolve(__dirname, "romanize/index.html"),
        enRomanize: resolve(__dirname, "en/romanize/index.html"),
        romanizeJa: resolve(__dirname, "romanize/ja/index.html"),
        enRomanizeJa: resolve(__dirname, "en/romanize/ja/index.html"),
        romanizeZh: resolve(__dirname, "romanize/zh/index.html"),
        enRomanizeZh: resolve(__dirname, "en/romanize/zh/index.html"),
        romanizeTh: resolve(__dirname, "romanize/th/index.html"),
        enRomanizeTh: resolve(__dirname, "en/romanize/th/index.html"),
        romanizeVi: resolve(__dirname, "romanize/vi/index.html"),
        enRomanizeVi: resolve(__dirname, "en/romanize/vi/index.html"),
        practice: resolve(__dirname, "practice/index.html"),
        enPractice: resolve(__dirname, "en/practice/index.html"),
        practiceLesson: resolve(__dirname, "practice/lesson/index.html"),
        enPracticeLesson: resolve(__dirname, "en/practice/lesson/index.html"),
      },
    },
  },
});
