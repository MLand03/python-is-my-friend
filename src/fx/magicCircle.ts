// SVG 마법진 생성기: 룬 문자 고리, 육각별, 궤도 구슬. 고리마다 다른 방향으로 회전한다 (style.css의 .mc-*).

const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
const CODE_GLYPHS = ['def', 'for', 'if', 'in', 'print', 'return', 'while', 'import', 'class', 'lambda', 'yield', 'True'];

let uid = 0;

function polygon(n: number, r: number, rot = -90, step = 1): string {
  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = ((rot + (360 / n) * ((i * step) % n)) * Math.PI) / 180;
    pts.push(`${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`);
  }
  return pts.join(' ');
}

function ticks(r1: number, r2: number, n: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n;
    const rr = i % 4 === 0 ? r2 - 3 : r2;
    d += `M${(Math.cos(a) * r1).toFixed(2)},${(Math.sin(a) * r1).toFixed(2)}L${(Math.cos(a) * rr).toFixed(2)},${(Math.sin(a) * rr).toFixed(2)}`;
  }
  return d;
}

export interface CircleOptions {
  /** 바깥 고리에 룬 대신 파이썬 키워드를 새긴다 */
  code?: boolean;
  className?: string;
}

export function magicCircle(opts: CircleOptions = {}): string {
  const id = `mc${uid++}`;
  const runeText = (RUNES + RUNES).split('').join(' ');
  const codeText = Array(3).fill(CODE_GLYPHS.join(' · ')).join(' · ');
  const orbs = [0, 60, 120, 180, 240, 300]
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return `<circle cx="${(Math.cos(a) * 62).toFixed(1)}" cy="${(Math.sin(a) * 62).toFixed(1)}" r="3.2" class="mc-orb" />`;
    })
    .join('');
  return `
  <svg class="magic-circle ${opts.className ?? ''}" viewBox="-100 -100 200 200" aria-hidden="true">
    <defs>
      <path id="${id}-outer" d="M0,-88 A88,88 0 1,1 -0.01,-88" />
      <path id="${id}-inner" d="M0,-47 A47,47 0 1,1 -0.01,-47" />
      <radialGradient id="${id}-glow">
        <stop offset="0%" stop-color="#5ce1e6" stop-opacity="0.35" />
        <stop offset="60%" stop-color="#9b7bff" stop-opacity="0.08" />
        <stop offset="100%" stop-color="#9b7bff" stop-opacity="0" />
      </radialGradient>
    </defs>
    <circle r="98" fill="url(#${id}-glow)" />
    <g class="mc-ring mc-cw-slow">
      <circle r="96" class="mc-line gold" />
      <circle r="80" class="mc-line gold" />
      <text class="mc-text ${opts.code ? 'code' : ''}"><textPath href="#${id}-outer" startOffset="0">${opts.code ? codeText : runeText}</textPath></text>
      <path d="${ticks(92, 96, 72)}" class="mc-line gold thin" />
    </g>
    <g class="mc-ring mc-ccw">
      <polygon points="${polygon(6, 76, -90, 2)}" class="mc-line teal" />
      <polygon points="${polygon(6, 76, -60, 2)}" class="mc-line teal" />
      <circle r="76" class="mc-line teal dashed" />
    </g>
    <g class="mc-ring mc-cw">
      <circle r="62" class="mc-line violet" />
      ${orbs}
      <polygon points="${polygon(4, 62, -45)}" class="mc-line violet thin" />
      <polygon points="${polygon(4, 62, 0)}" class="mc-line violet thin" />
    </g>
    <g class="mc-ring mc-ccw-slow">
      <circle r="52" class="mc-line gold" />
      <circle r="42" class="mc-line gold thin" />
      <text class="mc-text small"><textPath href="#${id}-inner">${runeText}</textPath></text>
    </g>
    <g class="mc-core">
      <polygon points="${polygon(5, 34, -90, 2)}" class="mc-line gold" />
      <circle r="34" class="mc-line gold thin" />
      <circle r="6" class="mc-dot" />
    </g>
  </svg>`;
}
