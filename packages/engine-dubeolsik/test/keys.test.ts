import { describe, expect, it } from "vitest";
import { feedKey, feedLiteral, finalizeState, hangulToKeys, initialDubeolsikState, toPlainText } from "../src/index.js";

function typeKeys(keys: string): string {
  let s = initialDubeolsikState();
  for (const ch of keys) {
    if (/[a-zA-Z]/.test(ch)) s = feedKey(s, ch.toLowerCase(), ch !== ch.toLowerCase());
    else s = feedLiteral(s, ch);
  }
  return toPlainText(finalizeState(s));
}

describe("hangulToKeys", () => {
  it("spells common words", () => {
    expect(hangulToKeys("안녕")).toBe("dkssud");
    expect(hangulToKeys("감사합니다")).toBe("rkatkgkqslek");
    expect(hangulToKeys("까")).toBe("Rk");
    expect(hangulToKeys("과")).toBe("rhk");
    expect(hangulToKeys("닭")).toBe("ekfr");
  });

  it("keeps non-Hangul text", () => {
    expect(hangulToKeys("아 1등!")).toBe("dk 1emd!");
  });

  it("every syllable types back to itself", () => {
    for (let c = 0xac00; c <= 0xd7a3; c++) {
      const syl = String.fromCodePoint(c);
      expect(typeKeys(hangulToKeys(syl))).toBe(syl);
    }
  });

  it("syllable pairs type back to themselves", () => {
    // 前一個字的終聲會不會被下一個字搶走、複合終聲會不會拆錯
    const samples = ["각사", "닭이", "앉아", "없어", "까까", "가빠", "괜찮아요", "읽었어", "값", "넋이"];
    for (const w of samples) expect(typeKeys(hangulToKeys(w))).toBe(w);
  });
});
