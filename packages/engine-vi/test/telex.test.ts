import { describe, expect, it } from "vitest";
import { feedBackspace, feedLetter, feedLiteral, finalizeState, initialViState, telexWord, toPlainText } from "../src/index.js";

const cases: [string, string][] = [
  ["vieejt", "việt"],
  ["viejet", "việt"],
  ["tieesng", "tiếng"],
  ["chaof", "chào"],
  ["camr", "cảm"],
  ["own", "ơn"],
  ["dduwowcj", "được"],
  ["nguwowif", "người"],
  ["hoaf", "hòa"],
  ["quas", "quá"],
  ["gias", "giá"],
  ["gif", "gì"],
  ["toans", "toán"],
  ["khoer", "khỏe"],
  ["muaf", "mùa"],
  ["muwaf", "mừa"],
  ["Ddaf", "Đà"],
  ["Nawngx", "Nẵng"],
  ["chuyeenr", "chuyển"],
  ["ngoaif", "ngoài"],
  ["thuyr", "thủy"],
  ["dduwngs", "đứng"],
  ["trowif", "trời"],
  ["toio", "tôi"],
  ["Hoaf", "Hòa"],
  ["VIEEJT", "VIỆT"],
  ["tw", "tư"],
  ["w", "ư"],
  ["hocj", "học"],
  ["sinh", "sinh"],
  ["xin", "xin"],
  ["rax", "rã"],
  ["cuar", "của"],
  ["khuyur", "khuỷu"],
];

describe("telexWord", () => {
  it.each(cases)("%s → %s", (keys, out) => {
    expect(telexWord(keys)).toBe(out);
  });

  it("z removes the tone", () => {
    expect(telexWord("asz")).toBe("a");
  });

  it("pressing a modifier twice undoes it and keeps the rest as typed", () => {
    expect(telexWord("ass")).toBe("as");
    expect(telexWord("classs")).toBe("class");
    expect(telexWord("aaa")).toBe("aa");
    expect(telexWord("ddd")).toBe("dd");
    expect(telexWord("uww")).toBe("uw");
  });

  it("a later tone key replaces the earlier one", () => {
    expect(telexWord("asf")).toBe("à");
  });

  it("outputs NFC", () => {
    expect(telexWord("vieejt").normalize("NFC")).toBe(telexWord("vieejt"));
  });
});

describe("state", () => {
  const type = (s: string) => {
    let st = initialViState();
    for (const ch of s) st = /[a-zA-Z]/.test(ch) ? feedLetter(st, ch) : feedLiteral(st, ch);
    return finalizeState(st);
  };

  it("types a sentence", () => {
    expect(toPlainText(type("Xin chaof, tooi laf nguwowif Vieejt Nam."))).toBe("Xin chào, tôi là người Việt Nam.");
  });

  it("backspace removes a key while composing, a character after", () => {
    let st = initialViState();
    for (const ch of "vieejt") st = feedLetter(st, ch);
    st = feedBackspace(st);
    expect(toPlainText(st)).toBe("việ");
    st = feedLiteral(st, " ");
    st = feedBackspace(feedBackspace(st));
    expect(toPlainText(st)).toBe("vi");
  });
});
