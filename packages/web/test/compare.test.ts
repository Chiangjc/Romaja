import { describe, expect, it } from "vitest";
import { check, firstCandidate, mask, spelling, syllableCount } from "../src/video/compare.js";

describe("check", () => {
  it("ignores spaces and punctuation", () => {
    expect(check("기회가 오겠죠?", "기회가오겠죠").correct).toBe(true);
    expect(check("저도요", "저도 요.").correct).toBe(true);
  });

  it("treats English and digits in the answer as already filled", () => {
    const r = check("아 이게 1등!", "아이게등");
    expect(r.correct).toBe(true);
    expect(r.answer.find((c) => c.ch === "1")?.status).toBe("fixed");
  });

  it("marks a missing syllable", () => {
    const r = check("감사합니다", "감사니다");
    expect(r.correct).toBe(false);
    expect(r.answer.map((c) => c.status)).toEqual(["ok", "ok", "miss", "ok", "ok"]);
    expect(r.matched).toBe(4);
    expect(r.total).toBe(5);
  });

  it("marks a wrong syllable on both sides", () => {
    const r = check("감사합니다", "감사함니다");
    expect(r.correct).toBe(false);
    expect(r.answer[2]).toEqual({ ch: "합", status: "miss" });
    expect(r.typed[2]).toEqual({ ch: "함", status: "extra" });
  });

  it("marks extra syllables", () => {
    const r = check("저도요", "저도요요");
    expect(r.correct).toBe(false);
    expect(r.typed.filter((c) => c.status === "extra")).toHaveLength(1);
  });

  it("does not count non-Hangul typed text", () => {
    const r = check("짜장면!", "짜장면 abc");
    expect(r.correct).toBe(true);
    expect(r.typed.filter((c) => c.status === "other").map((c) => c.ch).join("")).toBe(" abc");
  });

  it("normalizes decomposed Hangul", () => {
    expect(check("한", "한".normalize("NFD")).correct).toBe(true);
  });
});

describe("mask", () => {
  it("hides syllables after the revealed count and keeps everything else", () => {
    expect(mask("아 이게 1등!", 2)).toEqual(["아", " ", "이", null, " ", "1", null, "!"]);
  });

  it("counts only syllables", () => {
    expect(syllableCount("아 이게 1등!")).toBe(4);
  });
});

describe("spelling", () => {
  it("spells unambiguous words plainly", () => {
    expect(spelling("감사합니다")).toBe("gamsahabnida");
  });

  it("hyphenates words the engine would convert differently", () => {
    expect(spelling("가을")).toBe("ga-eul");
  });

  it("keeps non-Hangul text", () => {
    expect(spelling("아 이게 1등!")).toMatch(/1deung!$/);
  });

  it("every word of every lesson can be typed back from its spelling", async () => {
    const { readFile } = await import("node:fs/promises");
    const dir = new URL("../public/lessons/", import.meta.url);
    const index = JSON.parse(await readFile(new URL("index.json", dir), "utf8")) as { id: string; lines: number }[];
    for (const entry of index) {
      const lesson = JSON.parse(await readFile(new URL(`${entry.id}.json`, dir), "utf8"));
      expect(lesson.sentences.length, entry.id).toBe(entry.lines);
      for (const s of lesson.sentences) {
        expect(s.e, `${entry.id} ${s.s}`).toBeGreaterThan(s.s);
        for (const run of (s.ko as string).match(/[가-힣]+/g) ?? []) {
          const typed = spelling(run);
          expect(firstCandidate(typed), `${entry.id}: ${run} ← ${typed}`).toBe(run);
        }
      }
    }
  });
});
