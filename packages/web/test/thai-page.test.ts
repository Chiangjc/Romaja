import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { typeKeys } from "@romanization/engine-th";
import { thaiToRoman } from "@romanization/romanize-th";

const unescape = (s: string) => s.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&amp;/g, "&");

// 頁面上的按鍵表是手寫的內容，照著按要真的打得出那個詞
describe.each(["th", "en/th"])("%s 的常用詞按鍵表", (dir) => {
  const html = readFileSync(new URL(`../${dir}/index.html`, import.meta.url), "utf8");
  const rows = [...html.matchAll(/<tr><td lang="th">(.+?)<\/td><td>(.+?)<\/td><td>(.+?)<\/td>/g)];
  it("有十個詞", () => expect(rows).toHaveLength(10));
  it.each(rows.map((r) => [r[1], unescape(r[2]), r[3]]))("%s", (thai, keys, reading) => {
    expect(typeKeys(keys)).toBe(thai);
    expect(thaiToRoman(thai).replace(/[ -]/g, "")).toBe(reading.replace(/[ -]/g, ""));
  });
});
