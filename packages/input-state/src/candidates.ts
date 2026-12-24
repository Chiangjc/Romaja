import { rankByFrequency, rankedCandidatesWithSpelling, type FrequencyScore } from "@romanization/engine";
import type { Candidate } from "./types.js";
import { pronunciationVariants } from "./pronunciation-rules.js";

const MAX_CANDIDATES = 3;

let frequencyScore: FrequencyScore | null = null;

/**
 * 設定詞頻分數，之後的候選都照它排序；null 則只用規則排序。
 * 詞表在網頁打開後才下載（web/src/ko-frequency.ts），載好之前、載入失敗都照規則走，不影響打字。
 */
export function setFrequencyScore(score: FrequencyScore | null): void {
  frequencyScore = score;
}

function byFrequency(candidates: Candidate[]): Candidate[] {
  return frequencyScore ? rankByFrequency(candidates, frequencyScore) : candidates;
}

/**
 * 照字面拼字的候選，加上「常見音變」猜測還原出來的候選（見 pronunciation-rules.ts）。
 * 字面候選排前面，猜測還原的接在後面，用 hangul 去重——不動 engine 的排序邏輯。
 * 唯一的例外：字面的第一名不是詞表裡的詞、還原後是（gamsahamnida 的 감사함니다／감사합니다），
 * 就把還原的排第一，不然直接按空白或複製會拿到錯字。人名、新詞的還原結果不會剛好是詞，不受影響。
 *
 * 字面候選本身有時就已經有好幾個切法歧義（跟音變無關），若直接把猜測還原的候選接在
 * 最後面再裁切到 MAX_CANDIDATES，常常會被字面的其他歧義擠出候選框。所以固定保留至少
 * 一格給猜測還原的候選（若存在），字面候選永遠至少留一格。
 *
 * 有詞頻表時，猜測還原的候選先照詞頻排過，最好的那個就是第一個，所以只需要保留一格；
 * 沒有詞頻表時，像 없습니다 這種本身又有切法歧義的詞，目標答案可能排在猜測候選的後面而看不到。
 */
function candidatesWithPronunciationGuesses(spelling: string): Candidate[] {
  const literal = byFrequency(rankedCandidatesWithSpelling(spelling));
  const seen = new Set(literal.map((c) => c.hangul));
  const guessed: Candidate[] = [];
  for (const variant of pronunciationVariants(spelling)) {
    for (const candidate of rankedCandidatesWithSpelling(variant)) {
      if (!seen.has(candidate.hangul)) {
        seen.add(candidate.hangul);
        guessed.push(candidate);
      }
    }
  }
  const reserved = Math.min(guessed.length, frequencyScore ? 1 : MAX_CANDIDATES - 1);
  const guesses = byFrequency(guessed);
  if (frequencyScore && guesses.length > 0 && frequencyScore.knows(guesses[0].hangul) && !(literal[0] && frequencyScore.knows(literal[0].hangul))) {
    return [guesses[0], ...literal];
  }
  return [...literal.slice(0, MAX_CANDIDATES - reserved), ...guesses];
}

/**
 * claude.md 4.6：連字號用來標記強制的音節邊界，在這一層處理，
 * 不進 engine（parser/rank 保持跟連字號無關，職責分離）。
 *
 * 每一段各自照一般的排序邏輯取最佳解，不強制段內只能有一個音節——
 * 如果整個字逐一標滿邊界（每段剛好一個音節，如 ga-eul），結果就是完全確定的唯一解；
 * 如果只在某個點插一個連字號當「硬邊界」（如 chijeubol-i，只確保 bol／i 不會被切成別的組合），
 * 該連字號兩側各自照多音節貪婪排序取最佳解，一樣回傳唯一解——連字號保證的只是邊界位置，
 * 不是段內一定只有一個音節。
 *
 * 連字號路徑不用詞頻：使用者已經自己決定邊界了，要的是固定、可預期的結果。
 */
export function computeCandidates(spelling: string): Candidate[] {
  if (!spelling.includes("-")) {
    return candidatesWithPronunciationGuesses(spelling).slice(0, MAX_CANDIDATES);
  }

  const segments = spelling.split("-");
  if (segments.some((s) => s.length === 0)) {
    return []; // 還在打，例如剛打完 "-" 或連續 "--"
  }

  const perSegment = segments.map((s) => rankedCandidatesWithSpelling(s)[0] ?? null);
  if (perSegment.some((c) => c === null)) {
    return []; // 某段完全無法組成合法音節
  }

  return [
    {
      hangul: perSegment.map((c) => c!.hangul).join(""),
      spelling: segments.join("-"),
    },
  ];
}
