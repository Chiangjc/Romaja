// 越南文 Telex 輸入法：把一個詞的按鍵（只有英文字母）轉成越南文。
//
// Telex 是越南最通行的打法，規則都是確定的，不需要詞表：
//   aa → â   ee → ê   oo → ô   aw → ă   ow → ơ   uw → ư   dd → đ   w → ư
//   s 銳聲 ´   f 玄聲 `   r 問聲 ̉   x 跌聲 ˜   j 重聲 ̣   z 去掉聲調
// 修飾鍵可以晚一點打（toio → tôi、vieejt 和 viejet 都是 việt），聲調位置每打一個鍵就重算一次。
// 同一個修飾鍵連打兩次是「取消」：ass → as、aaa → aa、ddd → dd，之後這個詞照原樣輸出（給英文字用，例如 class）。

type Mod = "" | "hat" | "breve" | "horn" | "bar";

interface Letter {
  base: string; // 小寫 a–z
  upper: boolean;
  mod: Mod;
}

const VOWELS = new Set(["a", "e", "i", "o", "u", "y"]);
const TONE_KEYS: Record<string, string> = { s: "́", f: "̀", r: "̉", x: "̃", j: "̣" };

const MODDED: Record<string, string> = {
  "a:hat": "â",
  "a:breve": "ă",
  "e:hat": "ê",
  "o:hat": "ô",
  "o:horn": "ơ",
  "u:horn": "ư",
  "d:bar": "đ",
};

const isVowel = (l: Letter) => VOWELS.has(l.base);

function charOf(l: Letter): string {
  const c = (l.mod && MODDED[`${l.base}:${l.mod}`]) || l.base;
  return l.upper ? c.toUpperCase() : c;
}

/** 最後一串連續母音的範圍 [start, end]；沒有母音回傳 null */
function lastCluster(letters: Letter[]): [number, number] | null {
  let end = -1;
  for (let i = letters.length - 1; i >= 0; i--) {
    if (isVowel(letters[i])) {
      end = i;
      break;
    }
  }
  if (end < 0) return null;
  let start = end;
  while (start > 0 && isVowel(letters[start - 1])) start--;
  return [start, end];
}

/** 母音串裡真正的韻腹範圍：qu 的 u、gi 的 i 算子音 */
function nucleus(letters: Letter[], [start, end]: [number, number]): [number, number] {
  if (start < end) {
    const prev = start > 0 ? letters[start - 1].base : "";
    if (prev === "q" && letters[start].base === "u") start++;
    else if (prev === "g" && start === 1 && letters[start].base === "i") start++;
  }
  return [start, end];
}

/** 聲調標在哪個字母上（舊式：hòa、thủy） */
function tonePosition(letters: Letter[]): number {
  const cluster = lastCluster(letters);
  if (!cluster) return -1;
  const [start, end] = nucleus(letters, cluster);
  // 有帽子、短音符、鉤的母音優先；ươ 標在 ơ
  for (let i = end; i >= start; i--) {
    if (letters[i].mod && letters[i].mod !== "bar") return i;
  }
  const hasFinal = end < letters.length - 1;
  const len = end - start + 1;
  if (hasFinal) return end; // toán、hoàng
  if (len === 1) return start;
  if (len === 2) return start; // múa、mía、hòa、cái
  return start + 1; // ngoài、khuỷu
}

/** 一個詞的按鍵 → 越南文 */
export function telexWord(keys: string): string {
  const letters: Letter[] = [];
  let tone = "";
  let raw = false; // 取消過一次之後，這個詞剩下的字照打

  const push = (ch: string) => letters.push({ base: ch.toLowerCase(), upper: ch !== ch.toLowerCase(), mod: "" });
  const undo = (ch: string) => {
    push(ch);
    raw = true;
  };

  for (const ch of keys) {
    const k = ch.toLowerCase();
    if (raw || !/[a-z]/.test(k)) {
      push(ch);
      continue;
    }
    const cluster = lastCluster(letters);

    if (k in TONE_KEYS) {
      if (!cluster) push(ch);
      else if (tone === k) {
        tone = "";
        undo(ch);
      } else tone = k;
      continue;
    }

    if (k === "z") {
      if (tone) tone = "";
      else push(ch);
      continue;
    }

    if (k === "w") {
      if (!cluster) {
        letters.push({ base: "u", upper: ch !== k, mod: "horn" });
        continue;
      }
      const [start, end] = nucleus(letters, cluster);
      // ươ：u 和 o 一起加鉤
      const uo = end > start && letters[end].base === "o" && letters[end - 1].base === "u" ? [end - 1, end] : null;
      let targets = uo;
      if (!targets) {
        let t = -1;
        for (let i = end; i >= start; i--) {
          if (["a", "o", "u"].includes(letters[i].base)) {
            t = i;
            break;
          }
        }
        targets = t >= 0 ? [t] : null;
      }
      if (!targets) {
        push(ch);
        continue;
      }
      const wanted = (i: number): Mod => (letters[i].base === "a" ? "breve" : "horn");
      if (targets.every((i) => letters[i].mod === wanted(i))) {
        for (const i of targets) letters[i].mod = "";
        undo(ch);
      } else {
        for (const i of targets) letters[i].mod = wanted(i);
      }
      continue;
    }

    if (k === "a" || k === "e" || k === "o") {
      let t = -1;
      if (cluster) {
        for (let i = cluster[1]; i >= cluster[0]; i--) {
          if (letters[i].base === k) {
            t = i;
            break;
          }
        }
      }
      if (t < 0) push(ch);
      else if (letters[t].mod === "hat") {
        letters[t].mod = "";
        undo(ch);
      } else letters[t].mod = "hat";
      continue;
    }

    if (k === "d" && letters.length > 0 && letters[0].base === "d") {
      if (letters[0].mod === "bar") {
        letters[0].mod = "";
        undo(ch);
      } else letters[0].mod = "bar";
      continue;
    }

    push(ch);
  }

  const chars = letters.map(charOf);
  const at = tone ? tonePosition(letters) : -1;
  if (at >= 0) chars[at] = (chars[at] + TONE_KEYS[tone]).normalize("NFC");
  return chars.join("");
}
