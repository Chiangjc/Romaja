import { describe, expect, it } from "vitest";
import { parsePagePath, renderDirectionSwitch, renderHeader, renderPracticePromo, renderToolIndex } from "../index.mjs";

describe("parsePagePath", () => {
  it("分出介面語言與頁面", () => {
    expect(parsePagePath("/index.html")).toEqual({ ui: "zh", page: "/" });
    expect(parsePagePath("/en/index.html")).toEqual({ ui: "en", page: "/" });
    expect(parsePagePath("/en/ja/index.html")).toEqual({ ui: "en", page: "/ja/" });
    expect(parsePagePath("/romanize/th/")).toEqual({ ui: "zh", page: "/romanize/th/" });
  });
});

describe("renderHeader", () => {
  it("打字頁換語言時優先留在打字工具，沒有才換到轉換頁", () => {
    const html = renderHeader({ htmlPath: "/ja/index.html" });
    expect(html).toContain('<a href="/">韓文</a>');
    expect(html).toContain('<a href="/ja/" aria-current="page">日文</a>');
    expect(html).toContain('<a href="/romanize/zh/">中文</a>');
    expect(html).toContain('<a href="/th/">泰文</a>');
    expect(html).toContain('href="/en/ja/"');
  });

  it("轉換頁的語言分頁都留在轉換頁", () => {
    const html = renderHeader({ htmlPath: "/en/romanize/th/index.html" });
    expect(html).toContain('<a href="/en/romanize/">Korean</a>');
    expect(html).toContain('<a href="/en/romanize/ja/">Japanese</a>');
    expect(html).toContain('<a href="/en/romanize/th/" aria-current="page">Thai</a>');
    expect(html).toContain('<a class="lang-toggle" href="/romanize/th/"');
  });

  it("두벌식頁亮韓文，韓文分頁連回本頁", () => {
    const html = renderHeader({ htmlPath: "/dubeolsik/index.html" });
    expect(html).toContain('<a href="/dubeolsik/" aria-current="page">韓文</a>');
  });

  it("語言收在選單裡，選單標題是目前的語言", () => {
    expect(renderHeader({ htmlPath: "/ja/index.html" })).toContain('<summary title="更多語言">日文</summary>');
    expect(renderHeader({ htmlPath: "/en/practice/index.html" })).toContain('<summary title="More languages">Korean</summary>');
    expect(renderHeader({ htmlPath: "/en/privacy/index.html" })).toContain('<summary title="More languages">Languages</summary>');
  });

  it("隱私權頁不亮任何語言", () => {
    expect(renderHeader({ htmlPath: "/privacy/index.html" })).not.toContain("aria-current");
  });
});

describe("renderDirectionSwitch", () => {
  it("轉換頁：⇄ 連到打字頁", () => {
    const html = renderDirectionSwitch({ htmlPath: "/romanize/index.html" });
    expect(html).toContain('<span class="dir-side dir-from">韓文</span>');
    expect(html).toContain('class="dir-swap" href="/"');
    expect(html).toContain('<span class="dir-side">羅馬拼音</span>');
  });

  it("韓文打字頁：左邊可以換輸入法，⇄ 連到轉換頁", () => {
    const html = renderDirectionSwitch({ htmlPath: "/dubeolsik/index.html" });
    expect(html).toContain('<a href="/">羅馬拼音</a><a href="/dubeolsik/" class="dir-needs-kbd" aria-current="page">두벌식</a>');
    expect(html).toContain('class="dir-swap" href="/romanize/"');
  });

  it("英文頁連到英文版", () => {
    const html = renderDirectionSwitch({ htmlPath: "/en/ja/index.html" });
    expect(html).toContain('<span class="dir-side dir-from">Romaji</span>');
    expect(html).toContain('class="dir-swap" href="/en/romanize/ja/"');
  });

  it("只有轉換頁的語言、隱私權頁不顯示", () => {
    expect(renderDirectionSwitch({ htmlPath: "/romanize/zh/index.html" })).toBe("");
    expect(renderDirectionSwitch({ htmlPath: "/privacy/index.html" })).toBe("");
  });
});

describe("renderToolIndex", () => {
  it("列出全部工具加上練習，目前這頁標成 aria-current", () => {
    const html = renderToolIndex({ htmlPath: "/en/romanize/zh/index.html" });
    expect(html.match(/class="lang-card"/g)).toHaveLength(11);
    expect(html).toContain("All tools");
    expect(html).toContain('href="/en/dubeolsik/"');
    expect(html).toContain('href="/en/romanize/zh/" aria-current="page"');
  });

  it("輸入法和轉換分成兩組，輸入法在前", () => {
    const html = renderToolIndex({ htmlPath: "/index.html" });
    const [, typing, converting] = html.split('<h3 class="tool-group-title">');
    expect(typing).toMatch(/^用英文鍵盤打外文/);
    expect(typing.match(/class="lang-card"/g)).toHaveLength(5);
    expect(typing).toContain('href="/dubeolsik/"');
    expect(typing).toContain('href="/vi/"');
    expect(converting).toMatch(/^外文轉羅馬拼音/);
    expect(converting.match(/class="lang-card"/g)).toHaveLength(5);
    expect(converting).toContain('href="/romanize/th/"');
  });
});

describe("越南文", () => {
  it("頁首有越南文分頁，轉換頁連到越南文轉 Telex、打字頁連到 Telex 打字", () => {
    expect(renderHeader({ htmlPath: "/romanize/index.html" })).toContain('<a href="/romanize/vi/">越南文</a>');
    expect(renderHeader({ htmlPath: "/index.html" })).toContain('<a href="/vi/">越南文</a>');
    expect(renderHeader({ htmlPath: "/en/vi/index.html" })).toContain('<a href="/en/vi/" aria-current="page">Vietnamese</a>');
  });

  it("方向列有 ⇄，兩頁互連", () => {
    const type = renderDirectionSwitch({ htmlPath: "/vi/index.html" });
    expect(type).toContain('class="dir-swap" href="/romanize/vi/"');
    const back = renderDirectionSwitch({ htmlPath: "/en/romanize/vi/index.html" });
    expect(back).toContain('class="dir-swap" href="/en/vi/"');
    expect(back).toContain("Vietnamese");
    expect(back).toContain("Telex");
  });
});

describe("泰文", () => {
  it("標準鍵位打字頁和轉換頁用 ⇄ 互連", () => {
    expect(renderDirectionSwitch({ htmlPath: "/th/index.html" })).toContain('class="dir-swap" href="/romanize/th/"');
    const back = renderDirectionSwitch({ htmlPath: "/en/romanize/th/index.html" });
    expect(back).toContain('class="dir-swap" href="/en/th/"');
    expect(back).toContain("Switch to typing Thai with Kedmanee");
  });
});

describe("Latype Practice", () => {
  it("頁首的練習連結每頁都有，練習頁標成 aria-current", () => {
    expect(renderHeader({ htmlPath: "/index.html" })).toContain('<a class="header-practice" href="/practice/"');
    expect(renderHeader({ htmlPath: "/en/dubeolsik/index.html" })).toMatch(/href="\/en\/practice\/"[^>]*>Practice<\/a>/);
    expect(renderHeader({ htmlPath: "/romanize/index.html" })).toContain("header-practice");
    expect(renderHeader({ htmlPath: "/practice/lesson/index.html" })).toMatch(/class="header-practice" href="\/practice\/"[^>]*aria-current="page"/);
    for (const htmlPath of ["/en/ja/index.html", "/romanize/zh/index.html", "/romanize/th/index.html", "/privacy/index.html"]) {
      expect(renderHeader({ htmlPath }), htmlPath).toContain("header-practice");
    }
  });

  it("導流卡片只放在韓文頁", () => {
    expect(renderPracticePromo({ htmlPath: "/index.html" })).toContain('href="/practice/"');
    expect(renderPracticePromo({ htmlPath: "/en/dubeolsik/index.html" })).toContain('href="/en/practice/"');
    expect(renderPracticePromo({ htmlPath: "/ja/index.html" })).toBe("");
    expect(renderPracticePromo({ htmlPath: "/practice/index.html" })).toBe("");
  });

  it("工具清單最後一組是練習", () => {
    const html = renderToolIndex({ htmlPath: "/en/index.html" });
    const groups = html.split('<h3 class="tool-group-title">');
    expect(groups.at(-1)).toContain('href="/en/practice/"');
  });
});
