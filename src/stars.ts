// 배경 밤하늘: 반짝이는 별, 천천히 흐르는 별가루, 정답 시 터지는 빛 입자.
interface Star { x: number; y: number; r: number; phase: number; speed: number; drift: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: number }

const canvas = document.getElementById('sky') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
let stars: Star[] = [];
const sparks: Spark[] = [];
let w = 0;
let h = 0;

function resize() {
  const dpr = window.devicePixelRatio || 1;
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const count = Math.round((w * h) / 5500);
  stars = Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: Math.random() * 1.4 + 0.2,
    phase: Math.random() * Math.PI * 2,
    speed: Math.random() * 0.02 + 0.005,
    drift: Math.random() * 0.08 + 0.01,
  }));
}

function frame() {
  ctx.clearRect(0, 0, w, h);
  for (const s of stars) {
    s.phase += s.speed;
    s.y -= s.drift;
    if (s.y < -2) {
      s.y = h + 2;
      s.x = Math.random() * w;
    }
    const a = 0.35 + Math.sin(s.phase) * 0.35;
    ctx.fillStyle = `rgba(220, 225, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i];
    p.life++;
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.03;
    p.vx *= 0.98;
    const t = 1 - p.life / p.max;
    if (t <= 0) {
      sparks.splice(i, 1);
      continue;
    }
    ctx.fillStyle = `hsla(${p.hue}, 90%, 75%, ${t})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.2 * t + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  requestAnimationFrame(frame);
}

/** (x, y) 위치에서 별가루를 터뜨린다. */
export function burst(x: number, y: number, count = 60) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 4 + 1;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.5,
      life: 0,
      max: 50 + Math.random() * 40,
      hue: Math.random() < 0.5 ? 45 : 183,
    });
  }
}

export function startSky() {
  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(frame);
}
