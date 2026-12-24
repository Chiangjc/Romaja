import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createFrequencyScore } from "@romanization/engine";
import { initialState, reduce, setFrequencyScore } from "@romanization/input-state";
import { isUnreadable } from "../src/editor.js";

describe("打不出字的提示", () => {
  it("打到一半的詞每一步都不提示", () => {
    for (const word of ["annyeonghaseyo", "gamsahabnida", "choi", "kkoch-i", "gwaenchanhayo", "eobsseoyo"]) {
      for (let i = 1; i <= word.length; i++) expect(isUnreadable(word.slice(0, i)), word.slice(0, i)).toBe(false);
    }
  });

  it("再打下去也組不出字的才提示", () => {
    for (const word of ["xyz", "qq", "annvv"]) expect(isUnreadable(word), word).toBe(true);
  });
});

describe("首頁的範例", () => {
  // 跟網站一樣載入詞表，第一個候選才是使用者看到的
  const words = readFileSync(new URL("../src/data/ko-words.txt", import.meta.url), "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
  beforeAll(() => setFrequencyScore(createFrequencyScore(words)));
  afterAll(() => setFrequencyScore(null));

  it.each(["../index.html", "../en/index.html"])("%s 寫的結果就是打出來的結果", (path) => {
    const html = readFileSync(new URL(path, import.meta.url), "utf8");
    const examples = [...html.matchAll(/data-example="([^"]+)">\1 → <span lang="ko">([^<]+)</g)];
    expect(examples).toHaveLength(5);
    for (const [, keys, hangul] of examples) {
      let state = initialState();
      for (const char of keys) state = reduce(state, { type: "char", char });
      expect(state.composing!.candidates[0].hangul).toBe(hangul);
    }
  });
});
