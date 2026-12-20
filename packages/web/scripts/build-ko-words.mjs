// 把韓文詞頻表整理成 src/data/ko-words.txt（由最常用排到最少用，一行一個詞，不含次數）。
//
// 原始檔不進 git。要重建時先下載：
//   https://github.com/hermitdave/FrequencyWords/blob/master/content/2018/ko/ko_50k.txt
// 再跑：node scripts/build-ko-words.mjs <ko_50k.txt 的路徑>

import { readFileSync, writeFileSync } from "node:fs";

const source = process.argv[2];
if (!source) throw new Error("用法：node scripts/build-ko-words.mjs <ko_50k.txt>");

const words = readFileSync(source, "utf8")
  .split("\n")
  .map((line) => line.split(" ")[0])
  .filter((word) => /^[가-힣]+$/.test(word)); // 去掉英文、數字、單獨的字母（ㅋㅋ）

// 手動補的詞放在第 3000 名的位置：贏得過罕見詞，又不會蓋過真正的常用詞。原本排得更前面的不動。
const EXTRA_RANK = 3000;
const extra = new Set(
  readFileSync(new URL("./ko-extra-words.txt", import.meta.url), "utf8")
    .split("\n")
    .filter((line) => !line.startsWith("#"))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean),
);
const head = words.slice(0, EXTRA_RANK);
for (const word of head) extra.delete(word);
const merged = [...head, ...extra, ...words.slice(EXTRA_RANK).filter((word) => !extra.has(word))];

const header = `# Korean words by frequency, most common first.
# Derived from FrequencyWords (https://github.com/hermitdave/FrequencyWords, Hermit Dave), based on OpenSubtitles 2018.
# Changes: kept Hangul-only entries and removed the counts; added names, places and modern words. License: CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).
`;
writeFileSync(new URL("../src/data/ko-words.txt", import.meta.url), header + merged.join("\n") + "\n");
console.log(`${merged.length} words（手動補 ${extra.size} 個）`);
