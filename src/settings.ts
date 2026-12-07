// 사용자 설정 (진행도와 따로 저장). 바뀌면 구독자에게 알려 화면/소리에 바로 반영한다.
const KEY = 'astra.settings.v1';

export interface Settings {
  sfx: number; // 0~1
  bgm: number; // 0~1
  fontScale: number; // 0.9 | 1 | 1.15 | 1.3
  reduceMotion: boolean;
  /** 휴대폰 진동 피드백 */
  vibrate: boolean;
  /** 가벼운 연출: 입자 수를 줄이고 무거운 배경 효과를 끈다 (저사양 기기용) */
  lite: boolean;
  /** 창밖 빗소리 (배경음 크기를 따름) */
  rain: boolean;
  /** 견습생 이름 (비우면 '견습생') */
  name: string;
  /** 견습생 생일 'MM-DD' (비우면 없음). 그날 서고가 축하해 준다 */
  birthday: string;
}

const DEFAULTS: Settings = {
  sfx: 0.7,
  bgm: 0.35,
  fontScale: 1,
  reduceMotion: typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  vibrate: true,
  lite: false,
  rain: false,
  name: '',
  birthday: '',
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* 깨진 설정은 무시 */
  }
  return { ...DEFAULTS };
}

export const settings: Settings = load();
const listeners: ((s: Settings) => void)[] = [];

export function onSettings(fn: (s: Settings) => void) {
  listeners.push(fn);
  fn(settings);
}

export function updateSettings(patch: Partial<Settings>) {
  Object.assign(settings, patch);
  localStorage.setItem(KEY, JSON.stringify(settings));
  listeners.forEach((fn) => fn(settings));
}

/** 화면 쪽 설정(글꼴 크기, 움직임 줄이기)을 문서에 반영한다. */
export function applyDocumentSettings() {
  onSettings((s) => {
    document.documentElement.style.setProperty('--font-scale', String(s.fontScale));
    document.documentElement.classList.toggle('reduce-motion', s.reduceMotion);
    document.documentElement.classList.toggle('lite', s.lite);
    document.documentElement.classList.toggle('raining', s.rain);
  });
}
