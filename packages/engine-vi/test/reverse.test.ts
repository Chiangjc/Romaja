import { describe, expect, it } from "vitest";
import { roundTrips, stripDiacritics, telexWord, toTelex, wordToTelex } from "../src/index.js";

describe("越南文 → Telex", () => {
  const cases: [string, string][] = [
    ["việt", "vieejt"],
    ["người", "nguwowif"],
    ["được", "dduwowjc"],
    ["chào", "chaof"],
    ["tôi", "tooi"],
    ["Đà", "DDaf"],
    ["Nẵng", "Nawxng"],
    ["ơn", "own"],
    ["khỏe", "khoer"],
    ["xin", "xin"],
    ["VIỆT", "VIEEJT"],
  ];
  it.each(cases)("%s → %s", (vi, keys) => expect(wordToTelex(vi)).toBe(keys));

  it("整句：標點、空白照留", () => {
    expect(toTelex("Xin chào, tôi là người Việt Nam.")).toBe("Xin chaof, tooi laf nguwowif Vieejt Nam.");
  });

  it("NFD 輸入也能轉", () => {
    expect(toTelex("việt".normalize("NFD"))).toBe("vieejt");
  });

  // 常見詞全部要打得回去（例外：thuở 這種 u 不加鉤、o 加鉤的詞，Telex 的 w 會把 uo 一起變成 ươ）
  const corpus =
    "Tôi yêu Việt Nam. Hôm nay trời đẹp quá, chúng ta đi ăn phở nhé! Cảm ơn bạn rất nhiều. " +
    "Hà Nội, Thành phố Hồ Chí Minh, Đà Nẵng, Huế, Hải Phòng, Cần Thơ. " +
    "Mười một giờ, chuyện, khuya, khuỷu, quyển sách, giữa, người ngoài, tiếng Anh, trường học, " +
    "nước, thương, những, được, đường, biết, xuống, muốn, uống, nghiêng, khoẻ, hoà bình, gì, ừ, ở, ạ";
  for (const w of corpus.match(/[A-Za-zÀ-ỹĐđ]+/g)!) {
    it(`來回：${w}`, () => {
      // 新式聲調位置（hoà、khoẻ）打回去會是舊式，比的時候都換成舊式
      const old = w === "hoà" ? "hòa" : w === "khoẻ" ? "khỏe" : w;
      expect(telexWord(wordToTelex(w))).toBe(old);
    });
  }

  it("roundTrips", () => expect(roundTrips("Việt")).toBe(true));
});

describe("去掉聲調", () => {
  it("轉成英文字母", () => {
    expect(stripDiacritics("Xin chào, tôi là người Việt Nam. Đà Nẵng")).toBe("Xin chao, toi la nguoi Viet Nam. Da Nang");
  });
});
