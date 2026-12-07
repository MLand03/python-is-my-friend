// 효과음과 배경음을 Web Audio로 직접 합성한다 (음원 파일 없음 → 라이선스 걱정 없음, 오프라인 동작).
import { settings, onSettings } from './settings';

let ctx: AudioContext | null = null;
let sfxBus: GainNode;
/** 중요한 순간(정답·실패·업적)에 배경음을 잠깐 낮춰 효과음이 또렷하게 들리게 하는 마디 */
let bgmDuck: GainNode | null = null;
let bgmBus: GainNode;
let bgmFilter: BiquadFilterNode;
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
  // 배경음은 저역 통과 필터를 거친다: 위기 때 먹먹해지는 연출용
  bgmFilter = ctx.createBiquadFilter();
  bgmFilter.type = 'lowpass';
  bgmFilter.frequency.value = 12000;
  bgmFilter.Q.value = 0.7;
  bgmDuck = ctx.createGain();
  bgmBus.connect(bgmDuck).connect(bgmFilter);
  bgmFilter.connect(master);
  bgmFilter.connect(reverb);
  onSettings((s) => {
    if (!ctx) return;
    sfxBus.gain.setTargetAtTime(s.sfx * 0.6, ctx.currentTime, 0.05);
    bgmBus.gain.setTargetAtTime(s.bgm * 0.5, ctx.currentTime, 0.3);
  });
  return ctx;
}

/** 첫 터치/클릭 때 오디오를 깨운다 (브라우저 자동재생 정책). */
// ---------- 창밖 빗소리: 갈색 소음을 걸러 만든 빗줄기 + 가끔 창에 떨어지는 물방울 ----------
let rain: { src: AudioBufferSourceNode; gain: GainNode; timer: number } | null = null;
export const __thunder = () => thunder(); // 시험용
const rainLevel = () => (settings.rain ? 0.55 * settings.bgm : 0);

function syncRain() {
  const c = ctx;
  if (!c) return;
  if (settings.rain && !rain) {
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // 갈색 소음
        d[i] = last * 3.5 + (Math.random() * 2 - 1) * 0.05;
      }
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 350;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    const gain = c.createGain();
    gain.gain.value = 0;
    src.connect(hp).connect(lp).connect(gain).connect(bgmFilter);
    src.start();
    gain.gain.setTargetAtTime(rainLevel(), c.currentTime, 1.5);
    const timer = window.setInterval(() => {
      if (!rain || document.hidden) return;
      // 아주 가끔(평균 3분에 한 번) 먼 데서 천둥이 우르릉 (긴박한 순간엔 참음)
      if (Math.random() < 1 / 700 && !document.querySelector('.stage-screen.tension')) thunder();
      if (Math.random() > 0.35) return;
      // 창에 톡 떨어지는 물방울
      const t = c.currentTime + Math.random() * 0.3;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      const f0 = 1800 + Math.random() * 2400;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t + 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.02 * rainLevel() + 0.0001, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g).connect(bgmFilter);
      o.start(t);
      o.stop(t + 0.1);
    }, 260);
    rain = { src, gain, timer };
  } else if (!settings.rain && rain) {
    const r = rain;
    rain = null;
    clearInterval(r.timer);
    r.gain.gain.setTargetAtTime(0, c.currentTime, 0.6);
    setTimeout(() => r.src.stop(), 3000);
  } else if (rain) {
    rain.gain.gain.setTargetAtTime(rainLevel(), c.currentTime, 0.3);
  }
}

/** 먼 천둥: 낮게 깔리는 우르릉 + 하늘이 잠깐 번쩍 */
function thunder() {
  const c = ctx;
  if (!c) return;
  const lag = 0.8 + Math.random() * 1.6; // 번개를 본 뒤 소리가 늦게 도착
  if (!settings.reduceMotion) {
    const f = document.createElement('div');
    f.className = 'lightning-flash';
    f.setAttribute('aria-hidden', 'true');
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1300);
  }
  const dur = 3.5 + Math.random() * 2;
  const t = c.currentTime + lag;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      const k = i / len;
      // 처음엔 짧게 부풀고 길게 꼬리를 끌며 사그라듦, 중간에 두어 번 다시 울림
      const env = Math.min(1, k * 14) * Math.pow(1 - k, 1.6) * (1 + 0.5 * Math.sin(k * 17 + ch));
      d[i] = last * 6 * env;
    }
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 160;
  const g = c.createGain();
  g.gain.value = 0.9 * rainLevel();
  src.connect(lp).connect(g).connect(bgmFilter);
  src.start(t);
}

export function unlockAudioOnGesture() {
  onSettings(() => syncRain());
  const wake = () => {
    const c = ensure();
    if (c?.state === 'suspended') void c.resume();
    startBgm();
    syncRain();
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

/** 잠깐 모든 효과음을 작게 (의뢰인의 작은 기척 등) */
let gScale = 1;
/** 소리가 나는 자리: -1(왼쪽) ~ 1(오른쪽). 화면에서 일어난 자리 쪽 귀에서 조금 더 크게 들린다 */
let gPan = 0;
/** 화면 x 좌표에서 난 소리로 fn 안의 효과음을 재생한다 (가운데에서 멀수록 그쪽으로 최대 60%) */
export function soundAt(x: number, fn: () => void) {
  const w = typeof window === 'undefined' ? 0 : window.innerWidth;
  gPan = w ? Math.max(-1, Math.min(1, (x / w) * 2 - 1)) * 0.6 : 0;
  try {
    fn();
  } finally {
    gPan = 0;
  }
}
function out(c: AudioContext, node: AudioNode, dest: AudioNode) {
  if (!gPan || typeof c.createStereoPanner !== 'function') return node.connect(dest);
  const p = c.createStereoPanner();
  p.pan.value = gPan;
  return node.connect(p).connect(dest);
}

function tone({ freq, dur, type = 'sine', gain: g0 = 0.3, delay = 0, attack = 0.005, slideTo, bus = 'sfx' }: ToneOpts) {
  const gain = g0 * gScale;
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
  out(c, osc.connect(g), bus === 'sfx' ? sfxBus : bgmBus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** 계절의 소리 (서고 창밖) */
function seasonal(season: 'spring' | 'summer' | 'autumn' | 'winter') {
  const c = ensure();
  if (!c || settings.sfx <= 0) return;
  if (season === 'winter') {
    // 창틈으로 스미는 바람: 낮은 대역 소음이 부풀었다 가라앉는다
    const t = c.currentTime;
    const dur = 3.2;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin((Math.PI * i) / len), 2);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(380, t);
    f.frequency.linearRampToValueAtTime(820, t + dur * 0.55);
    f.frequency.linearRampToValueAtTime(450, t + dur);
    const g = c.createGain();
    g.gain.value = 0.05 * gScale;
    out(c, src.connect(f).connect(g), sfxBus);
    src.start(t);
  } else if (season === 'summer') {
    // 풀벌레: 높은 짧은 울음이 몇 번 이어진다
    const base = 4200 + Math.random() * 600;
    for (let k = 0; k < 6; k++) tone({ freq: base, dur: 0.045, gain: 0.006, delay: k * 0.09 + (k > 2 ? 0.25 : 0), type: 'triangle', attack: 0.005 });
  } else if (season === 'autumn') {
    // 마른 잎이 창틀을 스친다
    for (let k = 0; k < 4; k++) noise(0.05 + Math.random() * 0.05, 0.012, 2600 + Math.random() * 2000, k * 0.11 + Math.random() * 0.05);
  } else {
    // 봄 낮엔 멀리 작은 새, 밤엔 조용히
    const h = new Date().getHours();
    if (h < 6 || h >= 19) return;
    for (let k = 0; k < 2; k++) tone({ freq: 3000 + k * 400, slideTo: 3900 + k * 300, dur: 0.12, gain: 0.006, delay: k * 0.16, type: 'sine', attack: 0.01 });
  }
}

/** 배경음 잠깐 낮추기: depth만큼 줄였다가 hold초 뒤 천천히 돌아온다 */
function duck(depth = 0.45, hold = 0.6) {
  if (!ctx || !bgmDuck) return;
  const t = ctx.currentTime;
  const g = bgmDuck.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(1 - depth, t, 0.04);
  g.setTargetAtTime(1, t + hold, 0.35);
}

/** 맑은 종소리: 기본음 + 비정수배 배음 */
function bell(freq: number, delay = 0, gain = 0.25) {
  tone({ freq, dur: 1.6, gain, delay, type: 'sine' });
  tone({ freq: freq * 2.76, dur: 0.6, gain: gain * 0.35, delay, type: 'sine' });
  tone({ freq: freq * 5.4, dur: 0.25, gain: gain * 0.15, delay, type: 'sine' });
}

function noise(dur: number, g0: number, filterFreq: number, delay = 0) {
  const gain = g0 * gScale;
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
  out(c, src.connect(f).connect(g), sfxBus);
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
  /** 지나가는 별똥별: 아주 작은 바람 소리가 높은 데서 낮게 스쳐 간다 */
  meteor() {
    const c = ensure();
    if (!c || settings.sfx <= 0) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * 0.9);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 6;
    f.frequency.setValueAtTime(5200, t);
    f.frequency.exponentialRampToValueAtTime(1400, t + 0.85);
    const g = c.createGain();
    g.gain.value = 0.02 * gScale;
    out(c, src.connect(f).connect(g), sfxBus);
    src.start(t);
    tone({ freq: 2600, slideTo: 1900, dur: 0.6, gain: 0.004, attack: 0.1 });
  },
  hover() {
    tone({ freq: 2200, dur: 0.04, gain: 0.03, type: 'sine' });
  },
  /** 정답: 콤보가 쌓일수록 음이 한 칸씩 올라간다 */
  success(combo: number) {
    duck(0.4, 0.5);
    const step = Math.min(PENTA.length - 3, Math.max(0, combo - 1));
    bell(hz(PENTA[step]), 0, 0.22);
    bell(hz(PENTA[step + 2]), 0.09, 0.18);
    noise(0.5, 0.05, 6000, 0.05); // 별가루 반짝임
    buzz(combo >= 4 ? [12, 30, 12, 30, 20] : [14]);
  },
  fail() {
    duck(0.35, 0.5);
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
    duck(0.55, 1.4);
    [0, 4, 7, 12, 16].forEach((s, i) => bell(hz(s), i * 0.12, 0.18));
    tone({ freq: hz(-12), dur: 2.4, gain: 0.12, type: 'triangle', delay: 0.5 });
    buzz([20, 60, 20, 60, 90]);
  },
  /** 지도 별에 마우스를 올리면 별마다 제 음을 낸다: 차례로 훑으면 작은 선율이 됨 */
  starNote(i: number, lit: boolean) {
    const f = hz(PENTA[i % PENTA.length]) * 2;
    if (lit) bell(f, 0, 0.05);
    else tone({ freq: f, dur: 0.5, gain: 0.025, type: 'sine' });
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
  /** 타자 소리: 글자는 맑은 틱, 지우기는 거꾸로 스치는 소리, 줄바꿈은 낮은 '톡', 기호는 살짝 높은 틱 */
  type(kind: 'char' | 'delete' | 'enter' | 'symbol' | 'comment' | 'string' = 'char') {
    const now = performance.now();
    if (now - lastType < 35 && (kind === 'char' || kind === 'comment' || kind === 'string')) return;
    lastType = now;
    if (kind === 'enter') {
      tone({ freq: 520, slideTo: 380, dur: 0.08, gain: 0.04, type: 'sine' });
      tone({ freq: 1560, dur: 0.05, gain: 0.015, type: 'sine', delay: 0.02 });
    } else if (kind === 'delete') {
      tone({ freq: 1500, slideTo: 2600, dur: 0.05, gain: 0.016, type: 'sine' });
    } else if (kind === 'comment') {
      // 주석은 여백에 깃펜으로 끄적이는 소리: 사각, 짧은 종이 긁힘
      noise(0.045 + Math.random() * 0.03, 0.05, 4200 + Math.random() * 1800);
    } else if (kind === 'string') {
      // 따옴표 안의 글자는 봉인된 말이라 한 톤 낮고 부드럽게
      tone({ freq: 1500 + Math.random() * 400, dur: 0.045, gain: 0.014, type: 'sine' });
    } else if (kind === 'symbol') {
      tone({ freq: 3300 + Math.random() * 500, dur: 0.03, gain: 0.02, type: 'triangle' });
    } else {
      tone({ freq: 2400 + Math.random() * 900, dur: 0.035, gain: 0.018, type: 'sine' });
    }
  },
  /** 점수가 올라가는 동안 짤랑짤랑 (k: 0~1 진행도, 높아질수록 음도 올라간다) */
  count(k: number) {
    const now = performance.now();
    if (now - lastType < 70) return;
    lastType = now;
    tone({ freq: 900 + k * 900, dur: 0.05, gain: 0.03, type: 'sine' });
  },
  /** 완벽(별 3개) 인장이 찍히는 소리 */
  stamp() {
    tone({ freq: 110, slideTo: 55, dur: 0.25, gain: 0.3, type: 'sine', attack: 0.005 });
    noise(0.15, 0.08, 700);
    [0, 4, 7, 11, 14].forEach((s, i) => bell(hz(s, 659.25), 0.1 + i * 0.05, 0.08));
  },
  /** 지도에서 별이 깨어나는 소리: 열림은 맑게 올라가고, 완수는 따뜻하게 */
  awaken(opened: boolean) {
    const seq = opened ? [0, 7, 12, 19] : [0, 4, 7];
    seq.forEach((s, i) => bell(hz(s, opened ? 783.99 : 523.25), i * 0.09, 0.1));
    if (opened) tone({ freq: 196, slideTo: 392, dur: 0.6, gain: 0.05, type: 'triangle', attack: 0.1 });
  },
  /** 빛 구슬이 두루마리에 닿아 봉인되는 소리 */
  seal() {
    bell(hz(12), 0, 0.09);
    tone({ freq: 1568, dur: 0.12, gain: 0.03, type: 'triangle', delay: 0.04 });
  },
  /** 서고의 먼 기척: 아주 작게, 멀리서 들리는 듯 (지도 화면 배경) */
  ambient(season?: 'spring' | 'summer' | 'autumn' | 'winter') {
    // 열에 셋쯤은 계절의 소리: 겨울 바람, 여름밤 풀벌레, 가을 낙엽, 봄 낮의 작은 새
    if (season && Math.random() < 0.3) return seasonal(season);
    const k = Math.floor(Math.random() * 4);
    if (k === 0) {
      // 먼 부엉이
      tone({ freq: 330, slideTo: 311, dur: 0.3, gain: 0.018, attack: 0.08 });
      tone({ freq: 311, slideTo: 277, dur: 0.5, gain: 0.018, attack: 0.08, delay: 0.42 });
    } else if (k === 1) {
      // 책장 넘기는 소리
      noise(0.16, 0.02, 3800);
      noise(0.12, 0.015, 5000, 0.14);
    } else if (k === 2) {
      // 바람에 울리는 풍경
      [0, 4, 9].forEach((st, i) => bell(hz(st + 12), i * 0.18 + Math.random() * 0.05, 0.012));
    } else {
      // 촛불 일렁임
      noise(0.5, 0.01, 700);
    }
  },
  /** 마지막 의뢰: 낮은 북 울림 + 올라가는 세 종 */
  finalCall() {
    tone({ freq: 110, slideTo: 82, dur: 0.6, gain: 0.09, type: 'triangle', attack: 0.01 });
    noise(0.18, 0.04, 900);
    [0, 7, 12].forEach((st, i) => bell(hz(st, 392), 0.18 + i * 0.12, 0.06));
  },
  /** 서고의 문이 열리는 소리: 낮게 차오르는 울림 + 바람 + 화음 */
  portal() {
    tone({ freq: 98, slideTo: 196, dur: 0.9, gain: 0.12, type: 'triangle', attack: 0.3 });
    noise(0.9, 0.06, 1800);
    [0, 7, 12, 16, 19].forEach((s, i) => bell(hz(s, 392), 0.25 + i * 0.06, 0.07));
  },
  /** 몰입 상태에 들어갈 때: 위로 쓸어 올리는 하프 같은 소리 */
  flow(level: number) {
    const steps = level >= 2 ? [0, 2, 4, 7, 9, 12, 14] : [0, 4, 7, 12];
    steps.forEach((s, i) => tone({ freq: hz(s, 659.25), dur: 0.5, gain: 0.05, type: 'triangle', delay: i * 0.045, attack: 0.005 }));
  },
  /** 의뢰가 끝나는 순간: 성공은 쓸어 올리는 바람 + 종, 실패는 낮게 꺼지는 바람 */
  finale(won: boolean) {
    duck(0.5, 1.2);
    if (won) {
      noise(0.6, 0.07, 3000);
      tone({ freq: 330, slideTo: 990, dur: 0.5, gain: 0.05, type: 'sine', attack: 0.05 });
      bell(hz(12), 0.3, 0.12);
    } else {
      noise(0.9, 0.08, 500);
      tone({ freq: 160, slideTo: 60, dur: 1.1, gain: 0.12, type: 'sawtooth', attack: 0.05 });
    }
  },
  /** 업적 달성: 반짝이며 올라가는 아르페지오 + 맑은 종 */
  achieve() {
    duck(0.4, 0.8);
    [0, 4, 7, 11, 14, 19].forEach((s, i) => tone({ freq: hz(s, 783.99), dur: 0.35, gain: 0.05, type: 'triangle', delay: i * 0.055 }));
    bell(hz(24, 523.25), 0.36, 0.1);
    buzz([15, 40, 15]);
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
  /** 시전: 마나가 빨려 들어가며 차오르는 소리 */
  charge(full: boolean) {
    tone({ freq: 196, slideTo: full ? 523.25 : 392, dur: 0.45, gain: full ? 0.05 : 0.035, type: 'triangle', attack: 0.12 });
    noise(0.4, full ? 0.04 : 0.025, 2600);
  },
  /** 콤보가 깨질 때: 유리 조각이 흩어지며 음이 내려간다 */
  comboBreak() {
    [19, 14, 10, 5, 0].forEach((st, i) => tone({ freq: hz(st, 1046.5), dur: 0.12, gain: 0.035, type: 'triangle', delay: i * 0.045 }));
    noise(0.25, 0.05, 6000);
    tone({ freq: 330, slideTo: 165, dur: 0.4, gain: 0.05, type: 'sine', delay: 0.05 });
  },
  /** 빈칸을 모두 채웠을 때: 맑은 두 음 */
  ready() {
    bell(hz(7, 783.99), 0, 0.05);
    bell(hz(12, 783.99), 0.08, 0.04);
  },
  /** 안내 책장을 넘길 때: 사락 */
  page() {
    noise(0.18, 0.05, 3200);
    noise(0.12, 0.03, 1400, 0.05);
  },
  /** 두루마리를 말아 접을 때: 짧고 낮은 사륵 */
  pageClose() {
    noise(0.1, 0.035, 1800);
  },
  /** 제목을 두드릴 때: 누를 때마다 한 칸씩 올라가는 종소리 */
  chime(n: number) {
    const step = (n - 1) % 6;
    bell(hz(PENTA[step], 523.25), 0, 0.09);
    bell(hz(PENTA[step + 2], 523.25), 0.05, 0.05);
  },
  /** 밀랍 봉인이 깨질 때: 툭 하는 짧은 파열음과 작은 종 */
  sealBreak() {
    noise(0.06, 0.08, 900);
    noise(0.05, 0.05, 2400, 0.04);
    bell(hz(PENTA[5], 523.25), 0.06, 0.04);
  },
  /** 정각마다 멀리 탑의 종: 낮고 긴 종소리를 n번 (최대 4번까지만 울리고 나머지는 생략) */
  /** 밤 서고의 부엉이: 낮고 둥근 '부-엉' 두 번 */
  hoot() {
    tone({ freq: 400, slideTo: 350, dur: 0.32, gain: 0.05, type: 'sine', attack: 0.06 });
    tone({ freq: 380, slideTo: 310, dur: 0.6, gain: 0.055, type: 'sine', attack: 0.08, delay: 0.5 });
    tone({ freq: 760, slideTo: 620, dur: 0.5, gain: 0.008, type: 'triangle', attack: 0.08, delay: 0.5 });
  },
  tower(n: number) {
    for (let i = 0; i < Math.min(n, 4); i++) {
      bell(hz(-12, 196), i * 1.4, 0.06);
      bell(hz(-5, 196), i * 1.4 + 0.02, 0.025);
    }
  },
  /** 봉인된 별을 건드렸을 때: 낮은 사슬 소리 두 번 */
  sealed() {
    [0, 0.09].forEach((d, i) => {
      tone({ freq: 220 - i * 30, dur: 0.12, gain: 0.05, type: 'square', delay: d, slideTo: 180 - i * 30 });
      noise(0.08, 0.06, 2400, d);
    });
    buzz([20, 40, 20]);
  },
  /** 키워드 룬이 새겨질 때: 맑은 두 음 */
  rune(step: number) {
    tone({ freq: hz(PENTA[step % PENTA.length], 1046.5), dur: 0.18, gain: 0.03, type: 'sine', attack: 0.01 });
    tone({ freq: hz(PENTA[(step + 2) % PENTA.length], 1046.5), dur: 0.22, gain: 0.022, type: 'sine', delay: 0.06 });
  },
  /** 의뢰인마다 다른 작은 목소리 (의뢰가 펼쳐질 때) */
  voice(icon: string, scale = 1) {
    gScale = scale;
    try {
      this.voiceRaw(icon);
    } finally {
      gScale = 1;
    }
  },
  voiceRaw(icon: string) {
    const d = 0.28;
    switch (icon) {
      case '🦉':
        tone({ freq: 392, slideTo: 370, dur: 0.22, gain: 0.05, delay: d, attack: 0.04 });
        tone({ freq: 370, slideTo: 330, dur: 0.38, gain: 0.05, delay: d + 0.32, attack: 0.05 });
        break;
      case '🧙':
        tone({ freq: 131, slideTo: 147, dur: 0.55, gain: 0.05, type: 'triangle', delay: d, attack: 0.1 });
        tone({ freq: 196, slideTo: 220, dur: 0.5, gain: 0.02, type: 'sine', delay: d + 0.02, attack: 0.1 });
        break;
      case '🐈‍⬛':
        tone({ freq: 520, slideTo: 860, dur: 0.16, gain: 0.035, type: 'triangle', delay: d, attack: 0.03 });
        tone({ freq: 860, slideTo: 470, dur: 0.32, gain: 0.035, type: 'triangle', delay: d + 0.15 });
        break;
      case '📚':
        noise(0.12, 0.05, 4200, d);
        noise(0.1, 0.04, 5200, d + 0.12);
        tone({ freq: 660, slideTo: 990, dur: 0.12, gain: 0.025, type: 'sine', delay: d + 0.26 });
        break;
      case '🌙':
        [0, 4, 7].forEach((st, i) => bell(hz(st + 12), d + i * 0.09, 0.025));
        break;
      case '🕯️':
        noise(0.4, 0.035, 900, d);
        tone({ freq: 880, dur: 0.3, gain: 0.02, type: 'sine', delay: d + 0.15 });
        break;
      case '🐉':
        noise(0.28, 0.06, 1600, d);
        tone({ freq: 240, slideTo: 120, dur: 0.25, gain: 0.03, type: 'square', delay: d + 0.02 });
        break;
      case '🔭':
        noise(0.03, 0.06, 6000, d);
        noise(0.03, 0.05, 6000, d + 0.09);
        bell(hz(19, 1046.5) / 2, d + 0.2, 0.03);
        break;
    }
  },
  /** 주문서가 펼쳐지는 소리: 종이 스치는 소리 + 작은 종 */
  unfurl() {
    noise(0.28, 0.05, 3200);
    noise(0.22, 0.04, 5200, 0.08);
    bell(hz(PENTA[3 + Math.floor(Math.random() * 3)]), 0.12, 0.06);
  },
};

// ---------- 배경음: 느린 화음이 바뀌며 가끔 반짝이는 음이 떠오르는 앰비언트 ----------
// 층마다 조성과 분위기가 조금씩 달라진다 (밝음 → 신비 → 깊음 → 마지막 층은 어둡고 장엄하게).
/** glow: 0 보통, 1 층의 별을 모두 밝힘(오르골 선율이 더해짐), 2 모두 별 3개(높은 종까지) */
type Mood = { chords: number[][]; root: number; sparkle: number; bar: number; glow?: number };
const MOODS: Record<'bright' | 'mystic' | 'deep' | 'final' | 'title', number[][]> = {
  title: [[0, 7, 12, 16], [-3, 4, 9, 12], [-7, 0, 5, 9], [-5, 2, 7, 11]],
  bright: [[0, 7, 12, 16], [-5, 2, 7, 11], [-3, 4, 9, 12], [-7, 0, 5, 9]],
  mystic: [[0, 7, 14, 18], [-2, 5, 12, 16], [-5, 2, 9, 14], [-7, 0, 7, 11]], // 리디안 느낌
  deep: [[0, 7, 10, 15], [-4, 3, 8, 12], [-2, 5, 10, 14], [-5, 2, 7, 10]], // 단조
  final: [[0, 7, 12, 15], [1, 8, 13, 17], [-4, 3, 8, 12], [-5, 2, 7, 11]], // 프리지안 + 장3화음 종지
};
const ROOTS = [0, 2, -3, 5, -1, 3, -5, 4, 1, -2, 6, -4, 2, -6, 3, 0, 5, -1];
let mood: Mood = { chords: MOODS.title, root: 0, sparkle: 2, bar: 7000 };
let tensionLevel = 0;
let flowBoost = 0;

/** 콤보로 '몰입' 상태가 되면 배경음에 반짝이는 음이 늘어난다 (0 평상, 1, 2). */
export function setBgmFlow(level: 0 | 1 | 2) {
  flowBoost = level * 2;
}

/** 층(챕터)에 맞춰 배경음 분위기를 바꾼다. -1은 타이틀. 다음 마디부터 적용된다. */
export function setBgmFloor(chapter: number, glow = 0) {
  if (chapter < 0) {
    mood = { chords: MOODS.title, root: 0, sparkle: 2, bar: 7000 };
    return;
  }
  const kind = chapter >= 18 ? 'final' : chapter < 6 ? 'bright' : chapter < 12 ? 'mystic' : 'deep';
  mood = {
    chords: MOODS[kind],
    root: chapter >= 18 ? -2 : ROOTS[chapter % ROOTS.length],
    sparkle: kind === 'bright' ? 3 : kind === 'final' ? 1 : 2,
    bar: kind === 'final' ? 8000 : kind === 'deep' ? 7500 : 7000,
    glow,
  };
}

/** 위기 정도(0 평상, 1 긴장, 2 아슬아슬)에 따라 배경음을 먹먹하게 한다. */
export function setBgmTension(level: 0 | 1 | 2) {
  if (level === tensionLevel) return;
  tensionLevel = level;
  if (!ctx || !bgmFilter) return;
  const f = level === 2 ? 520 : level === 1 ? 1400 : 12000;
  bgmFilter.frequency.setTargetAtTime(f, ctx.currentTime, level ? 0.4 : 0.8);
}

function startBgm() {
  if (bgmStarted || !ctx) return;
  bgmStarted = true;
  let bar = 0;
  const playBar = () => {
    if (!ctx) return;
    const m = mood;
    if (settings.bgm > 0 && document.visibilityState === 'visible') {
      const chord = m.chords[bar % m.chords.length];
      const len = m.bar / 1000;
      chord.forEach((s, i) =>
        tone({ freq: hz(s + m.root, 130.81), dur: len + 0.5, gain: i === 0 ? 0.12 : 0.06, type: i === 0 ? 'sine' : 'triangle', attack: 2.2, bus: 'bgm' }),
      );
      // 반짝이는 음
      const n = m.sparkle + (bar % 2) + flowBoost;
      for (let k = 0; k < n; k++) {
        const s = chord[Math.floor(Math.random() * chord.length)] + 24 + m.root;
        tone({ freq: hz(s, 130.81), dur: 2.5, gain: 0.035, type: 'sine', delay: 1 + Math.random() * (len - 2), attack: 0.02, bus: 'bgm' });
      }
      // 다 밝힌 층에선 두 마디마다 오르골이 화음을 한 번 위로 굴린다 (완벽한 층은 끝에 높은 종까지)
      if (m.glow && bar % 2 === 0) {
        const up = [...chord].sort((a, b) => a - b);
        up.forEach((s, k) => tone({ freq: hz(s + 36 + m.root, 130.81), dur: 1.4, gain: 0.018, type: 'sine', delay: len * 0.45 + k * 0.17, attack: 0.01, bus: 'bgm' }));
        if (m.glow >= 2) {
          const f = hz(up[0] + 48 + m.root, 130.81);
          const d = len * 0.45 + up.length * 0.17 + 0.1;
          tone({ freq: f, dur: 1.6, gain: 0.014, delay: d, bus: 'bgm' });
          tone({ freq: f * 2.76, dur: 0.6, gain: 0.005, delay: d, bus: 'bgm' });
        }
      }
    }
    bar++;
    window.setTimeout(playBar, m.bar);
  };
  playBar();
}
