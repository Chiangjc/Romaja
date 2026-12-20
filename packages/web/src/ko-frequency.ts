// 韓文詞頻表：頁面打開後在背景下載（壓縮後約 200 KB），載好之後候選改照詞頻排序。
// 還沒載好或載入失敗時照規則排序，打字不受影響。
import { createFrequencyScore } from "@romanization/engine";
import { setFrequencyScore } from "@romanization/input-state";
import wordsUrl from "./data/ko-words.txt?url";

export function parseWordList(text: string): string[] {
  return text.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
}

export async function loadKoreanFrequency(): Promise<void> {
  try {
    const res = await fetch(wordsUrl);
    if (!res.ok) return;
    setFrequencyScore(createFrequencyScore(parseWordList(await res.text())));
  } catch {
    // 離線或下載失敗：維持規則排序
  }
}
