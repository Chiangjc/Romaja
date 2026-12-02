// 包一層 YouTube IFrame API：一次只播一句（從 s 播到 e 自動暫停）、變速、關掉 YouTube 自己的字幕。
// 用 youtube-nocookie.com，不登入的訪客不會被 YouTube 寫追蹤 cookie。

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<any> | null = null;

function loadApi(): Promise<any> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.onerror = () => reject(new Error("YouTube API failed to load"));
    document.head.appendChild(tag);
  });
  return apiPromise;
}

export interface SegmentPlayer {
  /** 播 s 到 e 秒，到了就暫停 */
  play(s: number, e: number, rate?: number): void;
  stop(): void;
  /** 目前有沒有正在播一句 */
  readonly playing: boolean;
}

export interface PlayerOptions {
  videoId: string;
  /** 一開始停在哪一秒（顯示那一格畫面） */
  start: number;
  onReady?: () => void;
  /** 一句播完（自動暫停）時呼叫 */
  onSegmentEnd?: () => void;
  onError?: (code: number) => void;
}

// 字幕的時間常常剛好切在最後一個字上，多播一點點才聽得到尾音
const END_PADDING = 0.3;
const START_PADDING = 0.1;

export function createPlayer(el: HTMLElement, opts: PlayerOptions): SegmentPlayer {
  let yt: any = null;
  let ready = false;
  let pending: [number, number, number] | null = null;
  let timer = 0;
  let playing = false;

  // 瀏覽器語言是中文時 YouTube 可能自己打開字幕，聽寫會露出答案：每次開始播都關一次
  const hideCaptions = () => {
    try {
      yt.unloadModule("captions");
      yt.unloadModule("cc");
    } catch {
      /* 播放器還沒載入字幕模組 */
    }
  };

  function stopLoop() {
    clearInterval(timer);
    timer = 0;
  }

  function start(s: number, e: number, rate: number) {
    stopLoop();
    const from = Math.max(0, s - START_PADDING);
    const until = e + END_PADDING;
    yt.setPlaybackRate(rate);
    yt.seekTo(from, true);
    yt.playVideo();
    playing = true;
    // seekTo 之後 getCurrentTime 可能還停在舊位置：先等它進到這一句，再開始看有沒有播過頭。
    // 用 setInterval 不用 requestAnimationFrame：rAF 在分頁沒有重畫時會很久才跑一次，實測會多播 0.7 秒
    let armed = false;
    timer = window.setInterval(() => {
      const t = yt.getCurrentTime() as number;
      if (!armed && t >= from - 0.5 && t < until) armed = true;
      if (armed && t >= until) {
        yt.pauseVideo();
        playing = false;
        stopLoop();
        opts.onSegmentEnd?.();
      }
    }, 20);
  }

  loadApi()
    .then((YT) => {
      yt = new YT.Player(el, {
        host: "https://www.youtube-nocookie.com",
        videoId: opts.videoId,
        playerVars: {
          start: Math.floor(opts.start),
          controls: 0,
          disablekb: 1,
          cc_load_policy: 0,
          iv_load_policy: 3,
          rel: 0,
          playsinline: 1,
          fs: 0,
        },
        events: {
          onReady: () => {
            ready = true;
            hideCaptions();
            opts.onReady?.();
            if (pending) {
              start(...pending);
              pending = null;
            }
          },
          onStateChange: (ev: { data: number }) => {
            if (ev.data === 1) hideCaptions();
          },
          onError: (ev: { data: number }) => opts.onError?.(ev.data),
        },
      });
    })
    .catch(() => opts.onError?.(-1));

  return {
    play(s, e, rate = 1) {
      if (!ready) {
        pending = [s, e, rate];
        return;
      }
      start(s, e, rate);
    },
    stop() {
      stopLoop();
      playing = false;
      if (ready) yt.pauseVideo();
    },
    get playing() {
      return playing;
    },
  };
}
