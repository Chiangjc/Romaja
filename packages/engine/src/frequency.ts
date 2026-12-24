// 詞頻排序（claude.md 12.1）
//
// 只用來替 parser 列出的候選打分數，不會增加或刪除候選：沒有詞表時照 rank.ts 的規則排，
// 任何合法的羅馬字一樣轉得出來。
//
// 整個詞在詞表裡：分數是它的詞頻。
// 不在詞表裡（人名、新詞、沒收錄的詞尾變化）：用「音節接音節」的統計估計像不像韓文，
// 統計就從同一份詞表算出來，不用另外的資料。

/** 分數越高越像真的韓文；knows 回答這個詞有沒有收錄在詞表裡 */
export interface FrequencyScore {
  (hangul: string): number;
  knows(hangul: string): boolean;
}

// 詞表只存順序、不存次數，次數用 Zipf 定律（1 ÷ 名次）估計；實測跟用真實次數的正確率一樣。
const RANK_OFFSET = 10;
// 音節接續沒看過時，退回單一音節頻率的力道
const SMOOTHING = 60;
// 在詞表裡的詞加的分數，讓真的詞贏過「每個音節都常見、但合起來不是詞」的候選
const KNOWN_WORD_BONUS = 4;
// 現代韓文音節總數，給完全沒看過的音節留一點機率
const SYLLABLES = 11172;
const UNSEEN = 0.01;

/** @param words 韓文詞，由最常用排到最少用 */
export function createFrequencyScore(words: string[]): FrequencyScore {
  const known = new Map<string, number>();
  const pairs = new Map<string, number>();
  const contexts = new Map<string, number>();
  const syllables = new Map<string, number>();
  const add = (map: Map<string, number>, key: string, value: number) => map.set(key, (map.get(key) ?? 0) + value);

  let totalWords = 0;
  let totalSyllables = 0;
  words.forEach((word, i) => {
    const frequency = 1 / (i + RANK_OFFSET);
    known.set(word, frequency);
    totalWords += frequency;
    // 接續統計取平方根：常用詞不會蓋過整張表，沒收錄的詞才估得準
    const weight = Math.sqrt((10 * (words.length + RANK_OFFSET)) / (i + RANK_OFFSET));
    let prev = "^";
    for (const syllable of word + "$") {
      add(pairs, prev + syllable, weight);
      add(contexts, prev, weight);
      add(syllables, syllable, weight);
      totalSyllables += weight;
      prev = syllable;
    }
  });

  const score = (hangul: string): number => {
    const frequency = known.get(hangul);
    if (frequency !== undefined) return Math.log(frequency / totalWords) + KNOWN_WORD_BONUS;
    let points = 0;
    let prev = "^";
    for (const syllable of hangul + "$") {
      const base = ((syllables.get(syllable) ?? 0) + UNSEEN) / (totalSyllables + UNSEEN * SYLLABLES);
      points += Math.log(((pairs.get(prev + syllable) ?? 0) + SMOOTHING * base) / ((contexts.get(prev) ?? 0) + SMOOTHING));
      prev = syllable;
    }
    return points;
  };
  return Object.assign(score, { knows: (hangul: string) => known.has(hangul) });
}

// 規則排出來的第一名加一點分：分數差不多時照規則走
const RULE_FIRST_BONUS = 2;

/** 依分數重排。傳進來的順序是規則排序（第一個是規則的第一名），同分時維持原本順序 */
export function rankByFrequency<T extends { hangul: string }>(candidates: T[], score: FrequencyScore): T[] {
  return candidates
    .map((candidate, i) => ({ candidate, points: score(candidate.hangul) + (i === 0 ? RULE_FIRST_BONUS : 0) }))
    .sort((a, b) => b.points - a.points)
    .map((x) => x.candidate);
}
