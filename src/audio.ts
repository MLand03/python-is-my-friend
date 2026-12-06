// 효과음과 배경음을 Web Audio로 직접 합성한다 (음원 파일 없음 → 라이선스 걱정 없음, 오프라인 동작).
import { settings, onSettings } from './settings';

let ctx: AudioContext | null = null;
let sfxBus: GainNode;
let bgmBus: GainNode;
let reverb: ConvolverNode;
let bgmStarted = false;

// 펜타토닉(신비로운 느낌) 음계: 콤보가 오를수록 한 칸씩 올라간다
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const BASE = 523.25; // C5
const hz = (semi: number, base = BASE) => base * Math.pow(2, semi / 12);

function makeImpulse(c: AudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const master = ctx.createGain();
  master.connect(ctx.destination);
  reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(ctx, 2.8, 2.5);
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  reverb.connect(wet).connect(master);
  sfxBus = ctx.createGain();
  bgmBus = ctx.createGain();
  sfxBus.connect(master);
  sfxBus.connect(reverb);
  bgmBus.connect(master);
  bgmBus.connect(reverb);
  onSettings((s) => {
    if (!ctx) return;
    sfxBus.gain.setTargetAtTime(s.sfx * 0.6, ctx.currentTime, 0.05);
    bgmBus.gain.setTargetAtTime(s.bgm * 0.5, ctx.currentTime, 0.3);
  });
  return ctx;
}

/** 첫 터치/클릭 때 오디오를 깨운다 (브라우저 자동재생 정책). */
export function unlockAudioOnGesture() {
  const wake = () => {
    const c = ensure();
    if (c?.state === 'suspended') void c.resume();
    startBgm();
  };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);
}

interface ToneOpts {
  freq: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  attack?: number;
  slideTo?: number;
  bus?: 'sfx' | 'bgm';
}

function tone({ freq, dur, type = 'sine', gain = 0.3, delay = 0, attack = 0.005, slideTo, bus = 'sfx' }: ToneOpts) {
  const c = ensure();
  if (!c || (bus === 'sfx' && settings.sfx <= 0)) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(bus === 'sfx' ? sfxBus : bgmBus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** 맑은 종소리: 기본음 + 비정수배 배음 */
function bell(freq: number, delay = 0, gain = 0.25) {
  tone({ freq, dur: 1.6, gain, delay, type: 'sine' });
  tone({ freq: freq * 2.76, dur: 0.6, gain: gain * 0.35, delay, type: 'sine' });
  tone({ freq: freq * 5.4, dur: 0.25, gain: gain * 0.15, delay, type: 'sine' });
}

function noise(dur: number, gain: number, filterFreq: number, delay = 0) {
  const c = ensure();
  if (!c || settings.sfx <= 0) return;
  const t = c.currentTime + delay;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(sfxBus);
  src.start(t);
}

/** 휴대폰 진동 (지원 기기 + 설정이 켜져 있을 때만) */
function buzz(pattern: number | number[]) {
  if (!settings.vibrate || typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* 일부 브라우저는 사용자 동작 전 진동을 막는다 */
  }
}

let lastType = 0;

export const sfx = {
  click() {
    tone({ freq: 1400, dur: 0.06, gain: 0.08, type: 'triangle' });
  },
  hover() {
    tone({ freq: 2200, dur: 0.04, gain: 0.03, type: 'sine' });
  },
  /** 정답: 콤보가 쌓일수록 음이 한 칸씩 올라간다 */
  success(combo: number) {
    const step = Math.min(PENTA.length - 3, Math.max(0, combo - 1));
    bell(hz(PENTA[step]), 0, 0.22);
    bell(hz(PENTA[step + 2]), 0.09, 0.18);
    noise(0.5, 0.05, 6000, 0.05); // 별가루 반짝임
    buzz(combo >= 4 ? [12, 30, 12, 30, 20] : [14]);
  },
  fail() {
    tone({ freq: 196, dur: 0.45, gain: 0.25, type: 'sawtooth', slideTo: 140 });
    tone({ freq: 207.65, dur: 0.45, gain: 0.18, type: 'sawtooth', slideTo: 146 });
    buzz([40, 50, 40]);
  },
  crystal() {
    tone({ freq: 880, dur: 0.18, gain: 0.12, type: 'triangle', slideTo: 330 });
    noise(0.25, 0.12, 900, 0.02);
    buzz(70);
  },
  tick(urgent: boolean) {
    tone({ freq: urgent ? 1760 : 1320, dur: 0.05, gain: urgent ? 0.1 : 0.05, type: 'square' });
  },
  hint() {
    tone({ freq: hz(7), dur: 0.5, gain: 0.1, type: 'triangle' });
    tone({ freq: hz(12), dur: 0.6, gain: 0.08, type: 'triangle', delay: 0.08 });
  },
  pick() {
    tone({ freq: 660, dur: 0.08, gain: 0.08, type: 'triangle' });
  },
  accuse(ok: boolean) {
    if (ok) [0, 4, 7].forEach((s, i) => bell(hz(s, 392), i * 0.07, 0.15));
    else sfx.fail();
  },
  clear() {
    [0, 4, 7, 12, 16].forEach((s, i) => bell(hz(s), i * 0.12, 0.18));
    tone({ freq: hz(-12), dur: 2.4, gain: 0.12, type: 'triangle', delay: 0.5 });
    buzz([20, 60, 20, 60, 90]);
  },
  star(i: number) {
    bell(hz(PENTA[4 + i * 2]), 0, 0.2);
  },
  defeat() {
    [0, -3, -7].forEach((s, i) => tone({ freq: hz(s, 220), dur: 0.9, gain: 0.15, type: 'triangle', delay: i * 0.25 }));
  },
  countdown(final: boolean) {
    bell(final ? hz(12) : hz(0), 0, 0.15);
    buzz(final ? 35 : 10);
  },
  /** 타자 소리: 아주 작은 유리 구슬 소리, 음높이가 조금씩 다르다 */
  type() {
    const now = performance.now();
    if (now - lastType < 35) return;
    lastType = now;
    tone({ freq: 2400 + Math.random() * 900, dur: 0.035, gain: 0.018, type: 'sine' });
  },
  /** 위기의 심장박동: 낮은 두 번의 쿵-쿵 */
  heartbeat(hard: boolean) {
    tone({ freq: 62, slideTo: 40, dur: 0.18, gain: hard ? 0.5 : 0.35, type: 'sine', attack: 0.01 });
    tone({ freq: 55, slideTo: 36, dur: 0.16, gain: hard ? 0.4 : 0.26, type: 'sine', attack: 0.01, delay: 0.2 });
    if (hard) buzz([25, 170, 20]);
  },
  /** 층 이동: 바람 소리와 함께 음이 올라가거나 내려간다 */
  warp(up: boolean) {
    tone({ freq: up ? 220 : 660, slideTo: up ? 660 : 220, dur: 0.7, gain: 0.06, type: 'triangle', attack: 0.15 });
    noise(0.8, 0.07, up ? 2400 : 900);
  },
};

// ---------- 배경음: 느린 화음이 바뀌며 가끔 반짝이는 음이 떠오르는 앰비언트 ----------
const CHORDS = [
  [0, 7, 12, 16],
  [-3, 4, 9, 12],
  [-7, 0, 5, 9],
  [-5, 2, 7, 11],
];

function startBgm() {
  if (bgmStarted || !ctx) return;
  bgmStarted = true;
  let bar = 0;
  const playBar = () => {
    if (!ctx) return;
    if (settings.bgm > 0 && document.visibilityState === 'visible') {
      const chord = CHORDS[bar % CHORDS.length];
      chord.forEach((s, i) =>
        tone({ freq: hz(s, 130.81), dur: 7.5, gain: i === 0 ? 0.12 : 0.06, type: i === 0 ? 'sine' : 'triangle', attack: 2.2, bus: 'bgm' }),
      );
      // 반짝이는 음 2~3개
      const n = 2 + (bar % 2);
      for (let k = 0; k < n; k++) {
        const s = chord[Math.floor(Math.random() * chord.length)] + 24;
        tone({ freq: hz(s, 130.81), dur: 2.5, gain: 0.035, type: 'sine', delay: 1 + Math.random() * 5, attack: 0.02, bus: 'bgm' });
      }
    }
    bar++;
  };
  playBar();
  window.setInterval(playBar, 7000);
}
