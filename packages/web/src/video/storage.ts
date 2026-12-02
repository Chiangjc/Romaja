// 練習進度存在瀏覽器的 localStorage；練習頁和影片選單共用。

export interface Progress {
  /** 下一句要練的索引；等於句數代表練完了 */
  idx: number;
  /** 每一句第一次對答案時對不對 */
  firstTry: Record<number, boolean>;
}

export const PREFS_KEY = "latype:video:prefs";
/** 最後練的是哪一課（選單上的「繼續練習」） */
export const LAST_KEY = "latype:video:last";
export const progressKey = (id: string) => `latype:video:progress:${id}`;

export function loadJson<V>(key: string, fallback: V): V {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function saveJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 無痕模式或空間滿了：不存進度也能練 */
  }
}

export function loadProgress(id: string): Progress | null {
  try {
    const raw = localStorage.getItem(progressKey(id));
    return raw ? { idx: 0, firstTry: {}, ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export function loadLast(): string | null {
  try {
    return localStorage.getItem(LAST_KEY);
  } catch {
    return null;
  }
}

export function saveLast(id: string) {
  try {
    localStorage.setItem(LAST_KEY, id);
  } catch {
    /* 同上 */
  }
}
