import { settings, onSettings } from './settings';
// 배경 밤하늘: 성운, 3겹 별(시차), 십자 광채 별, 희미한 별자리 선, 떠오르는 빛먼지, 유성, 마우스 별가루.
// 외부 그림 없이 캔버스만으로 그린다.

interface Star { x: number; y: number; r: number; phase: number; speed: number; layer: number; bright: boolean; hue: number }
interface Mote { x: number; y: number; r: number; vy: number; vx: number; phase: number; hue: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: number; size: number; gravity: number; star: boolean }
interface Meteor { x: number; y: number; vx: number; vy: number; life: number; max: number }
interface Ring { x: number; y: number; life: number; max: number; hue: number }

const canvas = document.getElementById('sky') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
let nebula: HTMLCanvasElement | null = null;
let stars: Star[] = [];
let links: [Star, Star][] = [];
let motes: Mote[] = [];
const sparks: Spark[] = [];
const meteors: Meteor[] = [];
const rings: Ring[] = [];
let w = 0;
let h = 0;
let t = 0;
let mouseX = 0.5;
let mouseY = 0.5;
let nextMeteor = 200;
/** 유성우가 내리는 밤엔 별똥별이 몇 배 자주, 한 복사점(오른쪽 위)에서 쏟아진다 */
let meteorRate = 1;
/** 별똥별이 생길 때 알려 줄 곳 (소리를 붙이는 쪽에서 등록. 하늘은 소리 모듈을 모른다) */
let onMeteor: ((x: number) => void) | null = null;
export function setOnMeteor(fn: ((x: number) => void) | null) {
  onMeteor = fn;
}
export function setMeteorRate(rate: number) {
  meteorRate = Math.max(1, rate);
  nextMeteor = Math.min(nextMeteor, 120);
}
let lastTrail = 0;
// 마우스/기울기 시차: 목표값을 향해 부드럽게 따라간다
let targetX = 0.5;
let targetY = 0.5;
// 층 이동 워프: 별이 세로로 흐르며 꼬리를 남긴다
let warpStart = -1;
let warpDir = 1;
let warpShift = 0;
let warpK = 0; // 0..1, 현재 워프 세기
const WARP_MS = 950;

const LAYER_DEPTH = [10, 22, 40]; // 마우스 시차(px)

function makeNebula(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * 1.1);
  c.height = Math.ceil(h * 1.1);
  const g = c.getContext('2d')!;
  const blobs = [
    { x: 0.75, y: 0.18, r: 0.55, color: [120, 70, 220], a: 0.32 },
    { x: 0.2, y: 0.85, r: 0.5, color: [30, 110, 170], a: 0.3 },
    { x: 0.55, y: 0.55, r: 0.35, color: [190, 70, 170], a: 0.12 },
    { x: 0.1, y: 0.2, r: 0.3, color: [60, 50, 160], a: 0.18 },
    { x: 0.9, y: 0.75, r: 0.32, color: [92, 225, 230], a: 0.08 },
  ];
  for (const b of blobs) {
    // 성운 하나를 작은 구름 여러 개로 쌓아 질감을 만든다
    for (let i = 0; i < 14; i++) {
      const cx = (b.x + (Math.random() - 0.5) * b.r * 0.6) * c.width;
      const cy = (b.y + (Math.random() - 0.5) * b.r * 0.6) * c.height;
      const rr = b.r * Math.max(c.width, c.height) * (0.25 + Math.random() * 0.35);
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      const [r, gg, bb] = b.color;
      grad.addColorStop(0, `rgba(${r},${gg},${bb},${(b.a / 3).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(${r},${gg},${bb},${(b.a / 8).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);
    }
  }
  return c;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  nebula = makeNebula();

  const count = Math.round((w * h) / (settings.lite ? 5200 : 2600));
  stars = Array.from({ length: count }, () => {
    const layer = Math.random() < 0.6 ? 0 : Math.random() < 0.75 ? 1 : 2;
    const bright = layer === 2 && Math.random() < 0.35;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      r: [0.5, 0.9, 1.4][layer] * (0.6 + Math.random() * 0.6) * (bright ? 1.4 : 1),
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.03 + 0.006,
      layer,
      bright,
      hue: Math.random() < 0.7 ? 230 : Math.random() < 0.5 ? 45 : 185,
    };
  });

  // 가까운 밝은 별끼리 희미한 별자리 선으로 잇는다
  const brights = stars.filter((s) => s.bright);
  links = [];
  for (const a of brights) {
    let best: Star | null = null;
    let bestD = 200;
    for (const b of brights) {
      if (a === b) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best && !links.some(([p, q]) => (p === best && q === a))) links.push([a, best]);
  }

  motes = Array.from({ length: Math.round((w * h) / 45000) }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 18 + 6,
    vy: -(Math.random() * 0.15 + 0.05),
    vx: (Math.random() - 0.5) * 0.1,
    phase: Math.random() * Math.PI * 2,
    hue: Math.random() < 0.5 ? 270 : 185,
  }));
}

function starPos(s: Star) {
  const d = LAYER_DEPTH[s.layer];
  let y = s.y - (mouseY - 0.5) * d;
  if (warpShift) y = (((y + warpShift * (s.layer + 1)) % h) + h) % h;
  return { x: s.x - (mouseX - 0.5) * d, y };
}

/** 층을 오르내릴 때 별이 흐르는 워프 연출. dir 1 = 위층으로(별이 아래로 흐름) */
export function warp(dir: 1 | -1) {
  if (settings.reduceMotion) return;
  warpDir = dir;
  warpStart = performance.now();
}

/** 층마다 밤하늘 색조를 바꾼다 (deg, 0 = 기본 보랏빛) */
export function setSkyHue(deg: number) {
  canvas.style.filter = deg ? `hue-rotate(${deg}deg)` : '';
}

function drawFlare(x: number, y: number, size: number, alpha: number, hue: number) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 4);
  glow.addColorStop(0, `hsla(${hue}, 100%, 90%, ${alpha * 0.8})`);
  glow.addColorStop(1, `hsla(${hue}, 100%, 70%, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, size * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `hsla(${hue}, 100%, 92%, ${alpha * 0.7})`;
  ctx.lineWidth = 0.7;
  const len = size * 7 * (0.7 + alpha * 0.3);
  ctx.beginPath();
  ctx.moveTo(x - len, y);
  ctx.lineTo(x + len, y);
  ctx.moveTo(x, y - len);
  ctx.lineTo(x, y + len);
  ctx.stroke();
}

function drawStarShape(x: number, y: number, r: number) {
  // 네 갈래 별 모양
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i;
    const rr = i % 2 === 0 ? r : r * 0.32;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function frame() {
  t++;
  mouseX += (targetX - mouseX) * 0.08;
  mouseY += (targetY - mouseY) * 0.08;
  warpK = 0;
  if (warpStart >= 0) {
    const p = (performance.now() - warpStart) / WARP_MS;
    if (p >= 1) warpStart = -1;
    else {
      warpK = Math.sin(p * Math.PI);
      warpShift += warpDir * (2 + warpK * 22);
    }
  }
  ctx.clearRect(0, 0, w, h);

  // 성운: 천천히 흔들리며 숨쉬듯 밝기 변화
  if (nebula) {
    ctx.globalAlpha = 0.85 + Math.sin(t * 0.004) * 0.15;
    const ox = Math.sin(t * 0.0007) * w * 0.03 - w * 0.05 - (mouseX - 0.5) * 4;
    const oy = Math.cos(t * 0.0005) * h * 0.03 - h * 0.05 - (mouseY - 0.5) * 4;
    ctx.drawImage(nebula, ox, oy, w * 1.1, h * 1.1);
    ctx.globalAlpha = 1;
  }

  // 빛먼지 (보케)
  for (const m of motes) {
    m.y += m.vy;
    m.x += m.vx + Math.sin(t * 0.01 + m.phase) * 0.1;
    if (m.y < -40) {
      m.y = h + 40;
      m.x = Math.random() * w;
    }
    const a = 0.04 + Math.sin(t * 0.02 + m.phase) * 0.025;
    const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
    g.addColorStop(0, `hsla(${m.hue}, 80%, 75%, ${a})`);
    g.addColorStop(1, `hsla(${m.hue}, 80%, 60%, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 별자리 선
  ctx.lineWidth = 0.6;
  for (const [a, b] of links) {
    const pa = starPos(a);
    const pb = starPos(b);
    const al = 0.07 + Math.sin(t * 0.01 + a.phase) * 0.04;
    ctx.strokeStyle = `rgba(232, 196, 106, ${al})`;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
  }

  // 별
  for (const s of stars) {
    s.phase += s.speed;
    const { x, y } = starPos(s);
    const a = 0.45 + Math.sin(s.phase) * 0.4;
    if (warpK > 0.05) {
      const len = warpK * 26 * (s.layer + 1);
      ctx.strokeStyle = `hsla(${s.hue}, 70%, 88%, ${Math.max(0.1, a) * 0.8})`;
      ctx.lineWidth = s.r;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - warpDir * len);
      ctx.stroke();
    }
    if (s.bright) {
      drawFlare(x, y, s.r, Math.max(0.15, a), s.hue);
    }
    ctx.fillStyle = `hsla(${s.hue}, 70%, 90%, ${Math.max(0.1, a)})`;
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 유성
  if (--nextMeteor <= 0) {
    nextMeteor = (300 + Math.random() * 500) / meteorRate;
    const fromLeft = meteorRate > 1 ? false : Math.random() < 0.5;
    const mx = fromLeft ? Math.random() * w * 0.5 : w * 0.5 + Math.random() * w * 0.5;
    onMeteor?.(mx);
    meteors.push({
      x: mx,
      y: Math.random() * h * 0.4,
      vx: (fromLeft ? 1 : -1) * (7 + Math.random() * 5),
      vy: 3 + Math.random() * 3,
      life: 0,
      max: 45 + Math.random() * 30,
    });
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.life++;
    m.x += m.vx;
    m.y += m.vy;
    const k = 1 - m.life / m.max;
    if (k <= 0) {
      meteors.splice(i, 1);
      continue;
    }
    const tail = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 14, m.y - m.vy * 14);
    tail.addColorStop(0, `rgba(255, 245, 220, ${0.9 * k})`);
    tail.addColorStop(0.3, `rgba(232, 196, 106, ${0.4 * k})`);
    tail.addColorStop(1, 'rgba(155, 123, 255, 0)');
    ctx.strokeStyle = tail;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x - m.vx * 14, m.y - m.vy * 14);
    ctx.stroke();
  }

  // 충격파 고리
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life++;
    const k = r.life / r.max;
    if (k >= 1) {
      rings.splice(i, 1);
      continue;
    }
    if (k < 0) continue;
    ctx.strokeStyle = `hsla(${r.hue}, 90%, 75%, ${(1 - k) * 0.8})`;
    ctx.lineWidth = 3 * (1 - k) + 0.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, 20 + k * 220, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 불꽃 입자
  ctx.globalCompositeOperation = 'lighter';
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.life++;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.vx *= 0.97;
    p.vy *= 0.99;
    const k = 1 - p.life / p.max;
    if (k <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    ctx.fillStyle = `hsla(${p.hue}, 95%, 72%, ${k})`;
    if (p.star) drawStarShape(p.x, p.y, p.size * (0.5 + k));
    else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * k + 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  requestAnimationFrame(frame);
}

/** (x, y) 위치에서 별가루와 빛의 고리를 터뜨린다. */
export function burst(x: number, y: number, count = 60) {
  if (settings.reduceMotion) count = Math.ceil(count / 5);
  else if (settings.lite) count = Math.ceil(count / 2);
  rings.push({ x, y, life: 0, max: 50, hue: 45 }, { x, y, life: -8, max: 55, hue: 183 });
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 5 + 1;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.2,
      life: 0,
      max: 50 + Math.random() * 50,
      hue: [45, 183, 270][Math.floor(Math.random() * 3)],
      size: Math.random() * 3 + 1.5,
      gravity: 0.035,
      star: Math.random() < 0.35,
    });
  }
}

/** 그림자 기운: 어두운 자주색 입자가 가라앉는다. */
export function gloom(x: number, y: number, count = 24) {
  if (settings.reduceMotion) count = Math.ceil(count / 5);
  else if (settings.lite) count = Math.ceil(count / 2);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 2 + 0.5;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      max: 40 + Math.random() * 30,
      hue: 320,
      size: Math.random() * 2 + 1,
      gravity: 0.06,
      star: false,
    });
  }
}

export function startSky() {
  window.addEventListener('resize', resize);
  // 가벼운 연출을 켜고 끄면 별 수를 다시 만든다
  let wasLite = settings.lite;
  onSettings((st) => {
    if (st.lite !== wasLite) {
      wasLite = st.lite;
      resize();
    }
  });
  window.addEventListener('pointermove', (e) => {
    targetX = e.clientX / w;
    targetY = e.clientY / h;
    // 마우스를 따라 작은 별가루가 흩날린다
    if (t - lastTrail >= 2) {
      lastTrail = t;
      sparks.push({
        x: e.clientX,
        y: e.clientY,
        vx: (Math.random() - 0.5) * 0.6,
        vy: Math.random() * 0.4 + 0.1,
        life: 0,
        max: 35,
        hue: Math.random() < 0.6 ? 45 : 183,
        size: Math.random() * 1.6 + 0.8,
        gravity: 0.01,
        star: Math.random() < 0.3,
      });
    }
  });
  // 휴대폰: 기울이면 별이 입체적으로 움직인다 (권한이 필요 없는 기기에서만)
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null || e.beta == null) return;
    targetX = 0.5 + Math.max(-1, Math.min(1, e.gamma / 30)) * 0.9;
    targetY = 0.5 + Math.max(-1, Math.min(1, (e.beta - 45) / 30)) * 0.9;
  });
  resize();
  requestAnimationFrame(frame);
}

/** 챕터 번호별 하늘 색조: 층마다 조금씩 다른 밤하늘 (꼭대기 층은 황금빛) */
export function hueForChapter(n: number): number {
  if (n >= 18) return -40;
  const table = [0, 24, -22, 48, -46, 70, 14, -60, 36, -34, 60, -12, 82, -70, 28, -50, 52, -28];
  return table[n % table.length];
}

/** 글자를 칠 때 커서에서 피어나는 작은 별가루 (화면 맨 위 DOM 층에 그려 편집기 위에서도 보인다) */
let sparkleLayer: HTMLDivElement | null = null;
function layer(): HTMLElement {
  if (!sparkleLayer || !sparkleLayer.isConnected) {
    sparkleLayer = document.createElement('div');
    sparkleLayer.className = 'sparkle-layer';
    document.body.appendChild(sparkleLayer);
  }
  return sparkleLayer;
}

/** 지금 의뢰인의 빛깔: 타자 별가루가 이 두 색으로 피어난다 (null이면 기본 금빛·청록) */
let sparkPalette: [string, string] | null = null;
export function setSparkPalette(p: [string, string] | null) {
  sparkPalette = p;
}

export function sparkle(x: number, y: number) {
  if (settings.reduceMotion) return;
  const host = layer();
  for (let i = 0; i < (settings.lite ? 1 : 3); i++) {
    const d = document.createElement('i');
    const gold = Math.random() < 0.6;
    d.className = Math.random() < 0.35 ? 'sp star' : 'sp';
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    d.style.setProperty('--dx', `${(Math.random() - 0.5) * 34}px`);
    d.style.setProperty('--dy', `${-10 - Math.random() * 26}px`);
    d.style.setProperty('--c', sparkPalette ? sparkPalette[gold ? 0 : 1] : gold ? '#f3d27a' : '#7fe9ef');
    host.appendChild(d);
    setTimeout(() => d.remove(), 700);
  }
}

/** 마우스가 지나간 자리에 별가루가 흩날리고, 누른 자리엔 작은 빛의 고리가 퍼진다. */
export function initCursorDust() {
  let lx = -999;
  let ly = -999;
  let live = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      if (settings.reduceMotion || settings.lite || e.pointerType !== 'mouse') return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      if (dx * dx + dy * dy < 22 * 22 || live > 24) return;
      lx = e.clientX;
      ly = e.clientY;
      const d = document.createElement('i');
      d.className = 'dust';
      d.style.left = `${e.clientX + (Math.random() - 0.5) * 6}px`;
      d.style.top = `${e.clientY + (Math.random() - 0.5) * 6}px`;
      d.style.setProperty('--dx', `${(Math.random() - 0.5) * 16}px`);
      d.style.setProperty('--c', Math.random() < 0.7 ? '#f3d27a' : '#b9a2ff');
      layer().appendChild(d);
      live++;
      setTimeout(() => {
        d.remove();
        live--;
      }, 900);
    },
    { passive: true },
  );
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (settings.reduceMotion) return;
      const r = document.createElement('i');
      r.className = 'tap-ring';
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      layer().appendChild(r);
      setTimeout(() => r.remove(), 600);
    },
    { passive: true },
  );
}

/**
 * 빛 구슬이 from 영역 안 여기저기서 솟아 곡선을 그리며 to 지점으로 날아간다.
 * 첫 구슬이 닿을 때 onArrive가 한 번 불린다. 움직임 줄이기면 바로 onArrive.
 */
export function flyOrbs(from: DOMRect, to: { x: number; y: number }, n: number, onArrive?: () => void, kind: 'light' | 'shadow' = 'light') {
  if (settings.reduceMotion || typeof Element.prototype.animate !== 'function') {
    onArrive?.();
    return;
  }
  const host = layer();
  if (settings.lite) n = Math.max(2, Math.ceil(n / 2));
  let arrived = false;
  for (let i = 0; i < n; i++) {
    const o = document.createElement('i');
    o.className = kind === 'shadow' ? 'orb-fly shadow' : 'orb-fly';
    const sx = from.left + from.width * (0.15 + Math.random() * 0.7);
    const sy = from.top + from.height * (0.2 + Math.random() * 0.6);
    o.style.setProperty('--c', kind === 'shadow' ? (i % 2 ? '#ff4fa3' : '#9b3dff') : i % 3 === 0 ? '#7fe9ef' : '#f3d27a');
    host.appendChild(o);
    // 위로 솟았다가 휘어 들어가는 곡선 (중간점을 옆으로 밀어 낸다)
    const mx = (sx + to.x) / 2 + (Math.random() - 0.5) * (kind === 'shadow' ? 320 : 220);
    // 빛은 위로 솟고, 그림자는 아래로 처지며 기어간다
    const my = kind === 'shadow' ? Math.max(sy, to.y) + 20 + Math.random() * 60 : Math.min(sy, to.y) - 40 - Math.random() * 80;
    const delay = 120 + i * 70;
    const dur = 650 + Math.random() * 250;
    const anim = o.animate(
      [
        { transform: `translate(${sx}px, ${sy}px) scale(0.2)`, opacity: 0 },
        { transform: `translate(${sx}px, ${sy - 24}px) scale(1.2)`, opacity: 1, offset: 0.15 },
        { transform: `translate(${mx}px, ${my}px) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(0.5)`, opacity: 0.9 },
      ],
      { duration: dur, delay, easing: 'cubic-bezier(0.45, 0, 0.3, 1)', fill: 'both' },
    );
    anim.onfinish = () => {
      o.remove();
      if (!arrived) {
        arrived = true;
        onArrive?.();
      }
    };
  }
}

// ---------- 마나: 타이핑할수록 차오르고 천천히 가라앉는다 (의뢰 화면 뒤 마법진이 반응) ----------
let mana = 0;
let manaAt = 0;
export function manaPulse(amount = 0.06) {
  mana = Math.min(1, manaLevel() + amount);
  manaAt = performance.now();
}
export function manaLevel(): number {
  const dt = (performance.now() - manaAt) / 1000;
  return Math.max(0, mana - dt * 0.35);
}

/** 키워드를 다 쓰면 그 자리에서 작은 룬 이름표가 떠올랐다 사라진다. */
export function runeWord(x: number, y: number, label: string, color: string, cls = '', ms = 1100) {
  if (settings.reduceMotion) return;
  const d = document.createElement('div');
  d.className = `rune-word ${cls}`.trim();
  d.textContent = label;
  d.style.left = `${x}px`;
  d.style.top = `${y}px`;
  d.style.setProperty('--c', color);
  layer().appendChild(d);
  setTimeout(() => d.remove(), ms);
}

/** 지운 글자는 그냥 사라지지 않고 재가 되어 한 글자씩 아래로 흩어진다 (한 번에 14자까지, 동시에 40조각까지). */
let ashLive = 0;
export function inkAsh(x: number, y: number, text: string, charW = 9) {
  if (settings.reduceMotion || settings.lite) return;
  const chars = [...text].slice(-14);
  const host = layer();
  chars.forEach((ch, i) => {
    if (!ch.trim() || ashLive > 40) return;
    ashLive++;
    const d = document.createElement('i');
    d.className = 'ink-ash';
    d.textContent = ch;
    d.style.left = `${x + i * charW}px`;
    d.style.top = `${y}px`;
    d.style.setProperty('--dx', `${(Math.random() - 0.5) * 26}px`);
    d.style.setProperty('--dy', `${18 + Math.random() * 22}px`);
    d.style.setProperty('--r', `${(Math.random() - 0.5) * 70}deg`);
    d.style.animationDelay = `${Math.min(i, 8) * 18}ms`;
    host.appendChild(d);
    setTimeout(() => (d.remove(), ashLive--), 1000 + Math.min(i, 8) * 18);
  });
}

/** 그 자리를 지나가는 별똥별이 있으면 붙잡는다(꼬리 근처 48px 안). 붙잡으면 그 별똥별은 사라진다. */
export function catchMeteor(x: number, y: number): boolean {
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    const ax = m.x - m.vx * 14;
    const ay = m.y - m.vy * 14;
    const dx = m.x - ax;
    const dy = m.y - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < 48) {
      meteors.splice(i, 1);
      return true;
    }
  }
  return false;
}
