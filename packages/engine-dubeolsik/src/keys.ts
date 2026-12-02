// 反方向：韓文 → 두벌식 要按的鍵。影片練習頁的「拼法」提示用。
// 大寫字母代表要按住 Shift（R = Shift+r = ㄲ）。

import {
  JONG_MERGE,
  JUNG_MERGE,
  KEY_CHO,
  KEY_CHO_SHIFT,
  KEY_JONG,
  KEY_JONG_SHIFT,
  KEY_JUNG,
  KEY_JUNG_SHIFT,
} from "./tables.js";

function invert(plain: Record<string, number>, shifted: Record<string, number>): Map<number, string> {
  const out = new Map<number, string>();
  for (const [k, i] of Object.entries(plain)) out.set(i, k);
  for (const [k, i] of Object.entries(shifted)) out.set(i, k.toUpperCase());
  return out;
}

const CHO_KEYS = invert(KEY_CHO, KEY_CHO_SHIFT);
const JUNG_KEYS = invert(KEY_JUNG, KEY_JUNG_SHIFT);
const JONG_KEYS = invert(KEY_JONG, KEY_JONG_SHIFT);

// 複合母音、複合終聲：拆回兩個鍵
for (const [pair, merged] of Object.entries(JUNG_MERGE)) {
  const [a, b] = pair.split(",").map(Number);
  JUNG_KEYS.set(merged, JUNG_KEYS.get(a)! + JUNG_KEYS.get(b)!);
}
for (const [pair, merged] of Object.entries(JONG_MERGE)) {
  const [a, b] = pair.split(",").map(Number);
  JONG_KEYS.set(merged, JONG_KEYS.get(a)! + JONG_KEYS.get(b)!);
}

/** 一個韓文音節要按的鍵；不是完整音節（U+AC00–D7A3）就回傳 null */
export function syllableToKeys(syllable: string): string | null {
  const code = syllable.codePointAt(0);
  if (code === undefined || code < 0xac00 || code > 0xd7a3) return null;
  const offset = code - 0xac00;
  const cho = Math.floor(offset / 588);
  const jung = Math.floor((offset % 588) / 28);
  const jong = offset % 28;
  return CHO_KEYS.get(cho)! + JUNG_KEYS.get(jung)! + (jong ? JONG_KEYS.get(jong)! : "");
}

/** 整段文字換成要按的鍵：韓文音節換成鍵位，其他字元原樣保留 */
export function hangulToKeys(text: string): string {
  let out = "";
  for (const ch of text.normalize("NFC")) out += syllableToKeys(ch) ?? ch;
  return out;
}
