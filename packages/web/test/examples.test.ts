import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as ko from "@romanization/engine-dubeolsik";
import * as ja from "@romanization/engine-ja";
import * as vi from "@romanization/engine-vi";

const page = (path: string) => readFileSync(new URL(`../${path}index.html`, import.meta.url), "utf8");
const pairs = (html: string) => [...html.matchAll(/data-example="([^"]+)">\1 → <span lang="\w+">([^<]+)</g)].map((m) => [m[1], m[2]]);

function dubeolsik(keys: string): string {
  let s = ko.initialDubeolsikState();
  for (const k of keys) s = ko.feedKey(s, k.toLowerCase(), k !== k.toLowerCase());
  return ko.toPlainText(ko.finalizeState(s));
}

function japanese(keys: string): string {
  let s = ja.initialJaState();
  for (const k of keys) s = ja.feedLetter(s, k);
  return ja.toPlainText(ja.finalizeState(s), "hiragana");
}

function vietnamese(keys: string): string {
  let s = vi.initialViState();
  for (const k of keys) s = /[a-z]/i.test(k) ? vi.feedLetter(s, k) : vi.feedLiteral(s, k);
  return vi.toPlainText(vi.finalizeState(s));
}

describe("頁面上的範例跟實際打出來的一樣", () => {
  it("두벌식：dkssud → 안녕，範例按鈕也對", () => {
    expect(dubeolsik("dkssud")).toBe("안녕");
    for (const path of ["dubeolsik/", "en/dubeolsik/"]) {
      const examples = [...page(path).matchAll(/data-keys="([^"]+)">([가-힣 ]+)</g)];
      expect(examples.length).toBeGreaterThan(0);
      for (const [, keys, hangul] of examples) expect(dubeolsik(keys)).toBe(hangul);
    }
  });

  it.each(["ja/", "en/ja/"])("日文 %s", (path) => {
    const list = pairs(page(path));
    expect(list).toHaveLength(6);
    for (const [keys, kana] of list) expect(japanese(keys)).toBe(kana);
  });

  it.each(["vi/", "en/vi/"])("越南文 %s", (path) => {
    const list = pairs(page(path));
    expect(list).toHaveLength(6);
    for (const [keys, word] of list) expect(vietnamese(keys)).toBe(word);
  });
});
