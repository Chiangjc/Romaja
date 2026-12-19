import { describe, expect, it } from "vitest";
import { insertThai, keyToThai, THAI_ROWS, thaiToKeys, typeKeys } from "../src/index.js";

describe("鍵位表", () => {
  const keys = THAI_ROWS.flat();

  it("47 個鍵，每個鍵的四個位置都有一個字，泰文不重複", () => {
    expect(THAI_ROWS.map((r) => r.length)).toEqual([13, 13, 11, 10]);
    for (const k of keys) {
      for (const s of [k.latin, k.latinShift, k.thai, k.thaiShift]) expect(s, k.code).toHaveLength(1);
    }
    const thai = keys.flatMap((k) => [k.thai, k.thaiShift]);
    expect(new Set(thai).size).toBe(thai.length);
  });

  it("44 個子音、聲調、母音、泰文數字都打得出來", () => {
    const thai = new Set(keys.flatMap((k) => [k.thai, k.thaiShift]));
    for (let c = 0x0e01; c <= 0x0e59; c++) {
      if (c >= 0x0e3b && c <= 0x0e3e) continue; // 未使用的字碼
      if (c === 0x0e4e || c === 0x0e4f) continue; // ๎ ๏：標準鍵盤上沒有
      expect(thai.has(String.fromCharCode(c)), c.toString(16)).toBe(true);
    }
  });

  it("用實體位置查，Shift 打第二層", () => {
    expect(keyToThai("KeyL", false)).toBe("ส");
    expect(keyToThai("KeyL", true)).toBe("ศ");
    expect(keyToThai("Digit7", true)).toBe("฿");
    expect(keyToThai("Space", false)).toBeNull();
    expect(keyToThai("Numpad1", false)).toBeNull();
  });
});

describe("打常用詞", () => {
  const words: [string, string][] = [
    ["l;ylfu", "สวัสดี"],
    ["-v[86I", "ขอบคุณ"],
    ["8iy[", "ครับ"],
    ["8jt", "ค่ะ"],
    ["wmp", "ไทย"],
    ["ohe", "น้ำ"],
    ["w,jgxHowi", "ไม่เป็นไร"],
  ];
  it.each(words)("%s → %s，反查也一樣", (keys, thai) => {
    expect(typeKeys(keys)).toBe(thai);
    expect(thaiToKeys(thai)).toBe(keys);
  });
});

describe("順序修正", () => {
  it("聲調先打、母音後打，換成母音在前", () => {
    expect(insertThai("ก่", "ี")).toEqual({ remove: 1, insert: "ี่" });
    expect(typeKeys(thaiToKeys("ท") + thaiToKeys("่") + thaiToKeys("ี"))).toBe("ที่");
  });
  it("ำ 之後的聲調移到前面", () => {
    expect(typeKeys("oeh")).toBe("น้ำ");
  });
  it("เ 兩次變成 แ", () => {
    expect(typeKeys("gg")).toBe("แ");
  });
  it("正常順序不動", () => {
    expect(insertThai("กี", "่")).toEqual({ remove: 0, insert: "่" });
    expect(insertThai("น้", "ำ")).toEqual({ remove: 0, insert: "ำ" });
  });
});
