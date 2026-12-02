// 影片練習：對答案、聽寫遮罩、正確拼法。純函式，不碰 DOM。
//
// 對答案只比韓文音節（VIDEO.md「已定的決定」第 3 條）：空格、標點、分寫法都不算錯；
// 字幕裡的英文、數字不要求使用者打，比對時視為已填好。

import { hangulToRoman } from "@romanization/engine";
import { computeCandidates } from "@romanization/input-state";

const HANGUL_SYLLABLE = /^[가-힣]$/;

export function isSyllable(ch: string): boolean {
  return HANGUL_SYLLABLE.test(ch);
}

/** 答案的每一個字元：韓文音節是 ok／miss，其他字元（空格、標點、英文、數字）是 fixed，照原樣顯示 */
export interface AnswerChar {
  ch: string;
  status: "ok" | "miss" | "fixed";
}

/** 使用者打的每一個字元：韓文音節是 ok／extra，其他字元是 other（不計分） */
export interface TypedChar {
  ch: string;
  status: "ok" | "extra" | "other";
}

export interface CheckResult {
  correct: boolean;
  answer: AnswerChar[];
  typed: TypedChar[];
  /** 答案的韓文音節數、對到的音節數 */
  total: number;
  matched: number;
}

/** 兩串音節的最長共同子序列，回傳兩邊各自哪些位置有對到 */
function lcsMatch(a: string[], b: string[]): { inA: boolean[]; inB: boolean[] } {
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const inA = new Array<boolean>(n).fill(false);
  const inB = new Array<boolean>(m).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      inA[i] = true;
      inB[j] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return { inA, inB };
}

export function check(answer: string, typed: string): CheckResult {
  const answerChars = [...answer.normalize("NFC")];
  const typedChars = [...typed.normalize("NFC")];
  const a = answerChars.filter(isSyllable);
  const b = typedChars.filter(isSyllable);
  const { inA, inB } = lcsMatch(a, b);

  let ai = 0;
  const answerOut: AnswerChar[] = answerChars.map((ch) => {
    if (!isSyllable(ch)) return { ch, status: "fixed" };
    return { ch, status: inA[ai++] ? "ok" : "miss" };
  });
  let bi = 0;
  const typedOut: TypedChar[] = typedChars.map((ch) => {
    if (!isSyllable(ch)) return { ch, status: "other" };
    return { ch, status: inB[bi++] ? "ok" : "extra" };
  });

  const matched = inA.filter(Boolean).length;
  return {
    correct: matched === a.length && b.length === a.length,
    answer: answerOut,
    typed: typedOut,
    total: a.length,
    matched,
  };
}

/** 答案裡韓文音節的個數 */
export function syllableCount(answer: string): number {
  return [...answer].filter(isSyllable).length;
}

/**
 * 聽寫模式的遮罩：前 revealed 個音節照原樣，之後的音節換成 null（畫成空格子）。
 * 空格、標點、英文、數字一律露出來，讓使用者知道字數和斷句。
 */
export function mask(answer: string, revealed: number): (string | null)[] {
  let seen = 0;
  return [...answer].map((ch) => {
    if (!isSyllable(ch)) return ch;
    return seen++ < revealed ? ch : null;
  });
}

/** 在輸入框打這串羅馬字、不按 ↓ 直接確定，會得到的韓文（跟輸入框用同一套候選排序和連字號規則） */
export function firstCandidate(romaja: string): string | undefined {
  return computeCandidates(romaja)[0]?.hangul;
}

/**
 * 正確拼法：每一段韓文照拼寫轉成羅馬字。直接打這串字會被引擎轉錯的（例如 가을 → gaeul 會先出 개울），
 * 改成每個音節之間加連字號（ga-eul），保證照著打就對。
 */
export function spelling(answer: string): string {
  return answer.replace(/[가-힣]+/g, (run) => {
    const plain = hangulToRoman(run);
    if (firstCandidate(plain) === run) return plain;
    return [...run].map((syl) => hangulToRoman(syl)).join("-");
  });
}
