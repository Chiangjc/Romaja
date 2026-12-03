// 越南文 → Telex 按鍵（和 telexWord 反方向），以及去掉聲調、符號的純英文字母寫法。
//
// 每個詞的寫法：
//   帽子、短音符、鉤緊跟在母音後面：â → aa、ă → aw、ơ → ow、ư → uw、đ → dd
//   聲調鍵放在最後一個母音（含它的修飾鍵）後面：việt → vieejt、người → nguwowif、được → dduwowjc
// 這樣打回 telexWord 會得到同一個詞（聲調位置照舊式：hoà 會打回 hòa）。

import { telexWord } from "./telex.js";

const TONE_OF: Record<string, string> = {
  "́": "s",
  "̀": "f",
  "̉": "r",
  "̃": "x",
  "̣": "j",
};
const CIRCUMFLEX = "̂";
const BREVE = "̆";
const HORN = "̛";

const VOWEL = /[aeiouy]/i;
// 越南文會出現的字母（含聲調、符號）；連續的這些字母算一個詞
const WORD = /[A-Za-zÀ-ỹĐđ̀-ͯ]+/g;

/** 一個詞 → Telex 按鍵 */
export function wordToTelex(word: string): string {
  let out = "";
  let tone = "";
  let toneAt = -1; // 聲調鍵插在 out 的哪個位置（最後一個母音之後）
  for (const ch of word.normalize("NFC")) {
    if (ch === "đ" || ch === "Đ") {
      out += ch === "Đ" ? "DD" : "dd";
      continue;
    }
    const [base, ...marks] = Array.from(ch.normalize("NFD"));
    let keys = base;
    for (const m of marks) {
      if (m in TONE_OF) tone = TONE_OF[m];
      else if (m === CIRCUMFLEX) keys += base;
      else if (m === BREVE || m === HORN) keys += base === base.toUpperCase() && base !== base.toLowerCase() ? "W" : "w";
    }
    out += keys;
    if (VOWEL.test(base)) toneAt = out.length;
  }
  if (!tone || toneAt < 0) return out;
  const upper = word === word.toUpperCase() && word !== word.toLowerCase();
  const key = upper ? tone.toUpperCase() : tone;
  return out.slice(0, toneAt) + key + out.slice(toneAt);
}

/** 一段越南文 → Telex 按鍵；空白、標點、數字照原樣 */
export function toTelex(text: string): string {
  return text.normalize("NFC").replace(WORD, wordToTelex);
}

/** 一段越南文 → 去掉聲調和符號的英文字母（đ → d） */
export function stripDiacritics(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFC");
}

/** 這個詞照 Telex 按鍵打回去是不是同一個詞（給測試用） */
export function roundTrips(word: string): boolean {
  return telexWord(wordToTelex(word)) === word.normalize("NFC");
}
