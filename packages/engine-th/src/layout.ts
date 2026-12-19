// 泰文標準鍵位（Kedmanee，Windows、macOS 預設的泰文鍵盤）
//
// 一個鍵固定對一個字，沒有歧義，不需要組字或候選。每個鍵用 KeyboardEvent.code（實體位置）
// 查，所以使用者的英文鍵盤是哪一種排列、有沒有開 Caps Lock 都不影響。

export interface ThaiKey {
  /** KeyboardEvent.code */
  code: string;
  /** 美式英文鍵盤上這個鍵的字（直接按／按住 Shift） */
  latin: string;
  latinShift: string;
  /** 打出來的泰文（直接按／按住 Shift） */
  thai: string;
  thaiShift: string;
}

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((d) => `Digit${d}`);
const letters = (s: string) => Array.from(s, (c) => `Key${c}`);

function row(codes: string[], latin: string, latinShift: string, thai: string, thaiShift: string): ThaiKey[] {
  return codes.map((code, i) => ({
    code,
    latin: latin[i],
    latinShift: latinShift[i],
    thai: thai.split(" ")[i],
    thaiShift: thaiShift.split(" ")[i],
  }));
}

/** 四排按鍵，由上到下、由左到右（鍵位圖照這個順序畫） */
export const THAI_ROWS: ThaiKey[][] = [
  row(
    ["Backquote", ...DIGITS, "Minus", "Equal"],
    "`1234567890-=",
    "~!@#$%^&*()_+",
    "_ \u0e45 / - ภ ถ \u0e38 \u0e36 ค ต จ ข ช",
    "% + ๑ ๒ ๓ ๔ \u0e39 ฿ ๕ ๖ ๗ ๘ ๙",
  ),
  row(
    [...letters("QWERTYUIOP"), "BracketLeft", "BracketRight", "Backslash"],
    "qwertyuiop[]\\",
    "QWERTYUIOP{}|",
    "ๆ ไ \u0e33 พ ะ \u0e31 \u0e35 ร น ย บ ล ฃ",
    '๐ " ฎ ฑ ธ \u0e4d \u0e4a ณ ฯ ญ ฐ , ฅ',
  ),
  row(
    [...letters("ASDFGHJKL"), "Semicolon", "Quote"],
    "asdfghjkl;'",
    'ASDFGHJKL:"',
    "ฟ ห ก ด เ \u0e49 \u0e48 า ส ว ง",
    "ฤ ฆ ฏ โ ฌ \u0e47 \u0e4b ษ ศ ซ .",
  ),
  row(
    [...letters("ZXCVBNM"), "Comma", "Period", "Slash"],
    "zxcvbnm,./",
    "ZXCVBNM<>?",
    "ผ ป แ อ \u0e34 \u0e37 ท ม ใ ฝ",
    "( ) ฉ ฮ \u0e3a \u0e4c ? ฒ ฬ ฦ",
  ),
];

const KEYS = THAI_ROWS.flat();
const BY_CODE = new Map(KEYS.map((k) => [k.code, k]));
const BY_LATIN = new Map(KEYS.flatMap((k) => [[k.latin, k.thai], [k.latinShift, k.thaiShift]] as [string, string][]));
const BY_THAI = new Map(KEYS.flatMap((k) => [[k.thai, k.latin], [k.thaiShift, k.latinShift]] as [string, string][]));

/** 按下的鍵 → 泰文；不在鍵位表上的鍵（空白、數字鍵盤、Enter…）回傳 null */
export function keyToThai(code: string, shift: boolean): string | null {
  const key = BY_CODE.get(code);
  return key ? (shift ? key.thaiShift : key.thai) : null;
}

/** 美式鍵盤上的字 → 泰文；查不到回傳 null */
export function latinToThai(ch: string): string | null {
  return BY_LATIN.get(ch) ?? null;
}

/** 泰文 → 要按的鍵（美式鍵盤上的字，大寫和符號代表按住 Shift） */
export function thaiToKeys(text: string): string {
  return Array.from(text, (ch) => BY_THAI.get(ch) ?? ch).join("");
}

/** 單獨顯示時要掛在 ◌ 上的符號（上下方的母音、聲調、不發音記號） */
export function isCombining(ch: string): boolean {
  return /^[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]$/.test(ch);
}

/** 照鍵序打出來的泰文 */
export function typeKeys(keys: string): string {
  let text = "";
  for (const ch of keys) text = appendThai(text, latinToThai(ch) ?? ch);
  return text;
}

const TONE = /[\u0e48-\u0e4b]/;
const ABOVE_BELOW_VOWEL = /[\u0e31\u0e34-\u0e39]/;

/**
 * 在游標前的文字後面接一個字。回傳要先刪掉幾個字、再插入什麼。
 *
 * 三種看起來一樣、但字碼順序錯了會搜尋不到的打法，直接改成正確的：
 * - 聲調先打、母音後打（ก ่ ี）→ 母音在前（กี่）
 * - ำ 之後才打聲調（น ำ ้）→ 聲調在前（น้ำ）
 * - เ 打兩次 → แ
 */
export function insertThai(before: string, ch: string): { remove: number; insert: string } {
  const prev = before.slice(-1);
  if (TONE.test(prev) && ABOVE_BELOW_VOWEL.test(ch)) return { remove: 1, insert: ch + prev };
  if (prev === "\u0e33" && TONE.test(ch)) return { remove: 1, insert: ch + prev };
  if (prev === "เ" && ch === "เ") return { remove: 1, insert: "แ" };
  return { remove: 0, insert: ch };
}

function appendThai(text: string, ch: string): string {
  const { remove, insert } = insertThai(text, ch);
  return text.slice(0, text.length - remove) + insert;
}
