import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createFrequencyScore, hangulToRoman } from "@romanization/engine";
import { computeCandidates, setFrequencyScore } from "@romanization/input-state";
import { firstCandidate, spelling } from "../src/video/compare.js";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const words = read("../src/data/ko-words.txt").split("\n").filter((l) => l && !l.startsWith("#"));
const known = new Set(words);

// 評測用十課影片的字幕，跟詞表的來源（電影字幕）無關，數字才不會自己考自己
const lessonDir = new URL("../public/lessons/", import.meta.url);
const tokens = readdirSync(lessonDir)
  .filter((f) => f !== "index.json")
  .flatMap((f) => (JSON.parse(read(`../public/lessons/${f}`)).sentences as { ko: string }[]).map((s) => s.ko))
  .join(" ")
  .match(/[가-힣]+/g)!;
const unseen = [...new Set(tokens)].filter((w) => !known.has(w));

function accuracy(label: string, list: string[], top: number): number {
  const hit = list.filter((w) => computeCandidates(hangulToRoman(w)).slice(0, top).some((c) => c.hangul === w));
  const rate = hit.length / list.length;
  console.log(`[${label}] 前 ${top} 名 ${hit.length}/${list.length} (${(rate * 100).toFixed(1)}%)`);
  return rate;
}

describe("詞頻排序", () => {
  it("沒有詞表時照規則排序（對照組）", () => {
    setFrequencyScore(null);
    accuracy("規則", tokens, 1);
    accuracy("規則", tokens, 3);
    expect(computeCandidates("gaeul")[0].hangul).toBe("개울");
  });

  describe("有詞表", () => {
    beforeAll(() => setFrequencyScore(createFrequencyScore(words)));
    afterAll(() => setFrequencyScore(null));

    it("字幕第一名正確率至少 97%，前三名至少 99%", () => {
      expect(accuracy("詞頻", tokens, 1)).toBeGreaterThanOrEqual(0.97);
      expect(accuracy("詞頻", tokens, 3)).toBeGreaterThanOrEqual(0.99);
    });

    it("詞表沒收錄的詞第一名正確率至少 90%", () => {
      expect(accuracy("沒收錄的詞", unseen, 1)).toBeGreaterThanOrEqual(0.9);
    });

    it("claude.md 4.4 的九個難詞全部第一名就對", () => {
      for (const w of ["가을", "있어요", "좋아요", "많이", "같이", "괜찮아요", "맛있어요", "한국어", "생일"]) {
        expect(computeCandidates(hangulToRoman(w))[0].hangul).toBe(w);
      }
    });

    it("人名、地名、新詞", () => {
      for (const w of ["지민", "정국", "김민수", "박서준", "방탄소년단", "제주도", "떡볶이", "바다"]) {
        expect(computeCandidates(hangulToRoman(w))[0].hangul).toBe(w);
      }
    });

    it("只換順序，不會少掉字面的候選", () => {
      const list = computeCandidates("gaeul").map((c) => c.hangul);
      expect(list[0]).toBe("가을");
      expect(list).toContain("개울");
    });

    it("照發音打的常見詞：正確的詞排第一，字面仍在候選裡", () => {
      const typed = { hamnida: "합니다", gamsahamnida: "감사합니다", eobsseumnida: "없습니다", issseumnida: "있습니다", joayo: "좋아요", gwaenchanayo: "괜찮아요" };
      for (const [roman, w] of Object.entries(typed)) {
        expect(computeCandidates(roman)[0].hangul, roman).toBe(w);
      }
    });

    it("字面本身就是詞的，不會被還原的詞擠掉", () => {
      for (const w of ["엄마", "음악", "정말", "생명"]) expect(computeCandidates(hangulToRoman(w))[0].hangul, w).toBe(w);
      expect(computeCandidates("gungmul").map((c) => c.hangul)).toContain("국물"); // 궁물 也收在詞表裡
      expect(computeCandidates("hamnida").map((c) => c.hangul)).toContain("함니다");
    });

    it("choi：초이 第一名，최 在候選裡", () => {
      const list = computeCandidates("choi").map((c) => c.hangul);
      expect(list[0]).toBe("초이");
      expect(list).toContain("최");
    });

    it("連字號仍是固定結果", () => {
      expect(computeCandidates("gae-ul")).toEqual([{ hangul: "개울", spelling: "gae-ul" }]);
    });

    it("練習頁的正確拼法照著打，每一個詞都對", () => {
      for (const w of new Set(tokens)) expect(firstCandidate(spelling(w)), w).toBe(w);
    });
  });
});
