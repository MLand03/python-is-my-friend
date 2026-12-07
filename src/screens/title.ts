import { mount, $ } from './ui';
import { showMap } from './map';
import { magicCircle } from '../fx/magicCircle';
import { openSettings } from './settings';
import { showIntro, hasSeen } from './guide';
import { chapters } from '../content';
import { progress, chapterStars, defaultChapterIndex, starsToday, streakDays, daysInLibrary, previousVisit } from '../progress';
import { showEnding } from './ending';
import { setSkyHue, sparkle } from '../stars';
import { setBgmFloor, setBgmTension, sfx } from '../audio';
import { settings } from '../settings';
import { startRush } from './result';
import { driftRunes } from '../fx/runeDrift';
import { wanderer } from '../fx/wanderer';
import { bookshelves } from '../fx/shelves';
import { mySky } from '../fx/mySky';
import { snowfall, windowFrost, seasonLine, horizonClass, garland, lowMist, festiveSky, isBirthday, holiday } from '../fx/season';
import { moonBadge, moonPhase, moonName, daysToFull } from '../fx/moon';
import { apprentice, starName } from '../lore';
import { escapeHtml } from '../md';

let firstShow = true;

export function showTitle() {
  const intro = firstShow;
  firstShow = false;
  setSkyHue(0);
  setBgmFloor(-1);
  setBgmTension(0);
  const total = chapters.reduce((s, c) => s + chapterStars(c), 0);
  const returning = total > 0;
  const ch = chapters[defaultChapterIndex()];
  const el = mount(`
    <div class="title-screen ${intro ? 'intro' : ''}">
      <div class="light-beams" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="beam-motes" aria-hidden="true">${'<i></i>'.repeat(14)}</div>
      <div class="horizon ${horizonClass()}" aria-hidden="true"></div>
      <div class="title-circle">${magicCircle()}</div>
      ${moonBadge()}
      <div class="title-content">
        <div class="title-ornament" aria-hidden="true">✦ ─── ✧ ─── ✦</div>
        <h1 class="game-title" data-text="아스트라 서고">아스트라 서고</h1>
        <p class="subtitle">${[...'파이썬 주문술 견습 과정'].map((c, i) => `<span style="--d:${i}">${c === ' ' ? '&nbsp;' : c}</span>`).join('')}</p>
        <p class="greeting">${greeting(returning)}</p>
        <button class="btn btn-primary btn-large" id="start">
          <span>${returning ? '이어하기' : '서고에 들어가기'}</span>
        </button>
        ${returning ? `<div class="continue-info">${ch.chapter}층 · ${ch.title} &nbsp;★ ${total}${progress.wrong.length ? ` &nbsp;📜 ${progress.wrong.length}` : ''}${starsToday() ? `<span class="today-stars">오늘 +${starsToday()}★</span>` : ''}${nextStarLine()}</div>${candle()}` : ''}
        <div class="title-sub">
          ${returning ? `<button class="btn btn-ghost" id="rush" title="깨운 층의 빈칸·예측 문제가 무작위로 쏟아져요">🌠 별똥별 러시${progress.rushBest ? ` <small>${progress.rushBest}</small>` : ''}</button>` : ''}
          <button class="btn btn-ghost" id="guide">📖 안내</button>
          <button class="btn btn-ghost" id="settings">⚙ 설정</button>
          ${hasSeen('ending') ? '<button class="btn btn-ghost" id="ending">🌟 엔딩</button>' : ''}
        </div>
        <p class="tiny">별빛이 꺼진 탑에서, 코드는 곧 주문이 된다.</p>
      </div>
    </div>`);
  // 제목 번짐이 끝나면 마스크를 걷어 낸다 (빛 번짐이 잘리지 않게)
  if (intro) setTimeout(() => el.querySelector('.title-screen')?.classList.remove('intro'), 2800);
  // 달을 누르면 달빛이 번지고, 오늘 달 이야기가 잠깐 떠오른다
  const moon = el.querySelector<HTMLElement>('.sky-moon');
  const moonTalk = () => {
    if (!moon || moon.querySelector('.moon-say')) return;
    const n = daysToFull();
    const say = document.createElement('div');
    say.className = 'moon-say';
    say.textContent = n === 0 ? '오늘은 보름! 주문이 가장 잘 듣는 밤이에요.' : `보름달까지 ${n}일 남았어요`;
    moon.appendChild(say);
    moon.classList.add('glow');
    sfx.star(1);
    setTimeout(() => { say.remove(); moon.classList.remove('glow'); }, 2600);
  };
  moon?.addEventListener('click', moonTalk);
  moon?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); moonTalk(); } });
  titleChime(el);
  titleLantern(el);
  snowfall(el.querySelector<HTMLElement>('.title-screen') ?? el);
  windowFrost(el.querySelector<HTMLElement>('.title-screen') ?? el);
  garland(el.querySelector<HTMLElement>('.title-screen') ?? el);
  bookshelves(el.querySelector<HTMLElement>('.title-screen') ?? el);
  mySky(el.querySelector<HTMLElement>('.title-screen') ?? el);
  lowMist(el.querySelector<HTMLElement>('.title-screen') ?? el);
  festiveSky(el.querySelector<HTMLElement>('.title-screen') ?? el);
  wanderer(el.querySelector<HTMLElement>('.title-screen') ?? el);
  driftRunes(el.querySelector<HTMLElement>('.title-screen') ?? el, 3200);
  let opening = false;
  $(el, '#start').addEventListener('click', async () => {
    if (opening) return;
    if (!hasSeen('intro') && !returning) await showIntro();
    opening = true;
    // 서고의 문이 열린다: 마법진이 빠르게 돌며 커지고 빛이 번진다
    if (!settings.reduceMotion) {
      $(el, '.title-screen').classList.add('opening');
      sfx.portal();
      await new Promise((r) => setTimeout(r, 650));
    }
    showMap();
  });
  // Enter 한 번으로 서고에 들어간다 (다른 버튼에 초점이 있으면 그 버튼이 눌린다)
  const onKey = (e: KeyboardEvent) => {
    if (!el.isConnected || el.classList.contains('leaving')) return document.removeEventListener('keydown', onKey);
    if (e.key !== 'Enter' || document.querySelector('.modal-backdrop')) return;
    if ((e.target as HTMLElement | null)?.closest('button, input, a')) return;
    e.preventDefault();
    document.removeEventListener('keydown', onKey);
    $(el, '#start').click();
  };
  document.addEventListener('keydown', onKey);
  $(el, '#guide').addEventListener('click', () => showIntro());
  $(el, '#settings').addEventListener('click', () =>
    openSettings(() => {
      // 이름을 새로 적었으면 인사가 바로 그 이름을 부른다
      const g = el.querySelector<HTMLElement>('.greeting');
      const want = `${apprentice()}.`;
      if (g && !g.textContent?.includes(want)) {
        g.innerHTML = greeting(returning);
        g.classList.remove('tickled');
        void g.offsetWidth;
        g.classList.add('tickled');
      }
    }),
  );
  el.querySelector('#rush')?.addEventListener('click', () => {
    if (!startRush(ch)) {
      const b = $(el, '#rush');
      b.textContent = '빈칸·예측 의뢰를 조금 더 깨워 주세요';
      b.setAttribute('disabled', '');
    }
  });
  el.querySelector('#ending')?.addEventListener('click', () => showEnding(showTitle));
}

function totalStars(): number {
  return chapters.reduce((s, c) => s + chapterStars(c), 0);
}

/** 시간대에 따라 서고가 건네는 인사가 달라진다 */
function greeting(returning: boolean): string {
  const h = new Date().getHours();
  // 견습생 이름은 깃펜으로 서명하듯 왼쪽부터 써진다
  const sign = `<span class="sign">${escapeHtml(apprentice())}<i aria-hidden="true"></i></span>`;
  const who = returning ? `다시 오셨군요, ${sign}.` : `어서 오세요, ${sign}.`;
  const line =
    h < 5 ? '새벽 별이 가장 또렷한 시간이에요. 너무 늦지 않게 쉬어 가세요.'
    : h < 9 ? '아침 햇살에 서고의 별빛이 옅어지기 전에 한 주문 어때요?'
    : h < 12 ? '오전의 서고는 조용해서 주문 외우기 좋아요.'
    : h < 14 ? '점심 무렵, 짧은 의뢰 하나로 머리를 깨워 볼까요?'
    : h < 18 ? '오후의 서고에 별 먼지가 천천히 내려앉고 있어요.'
    : h < 21 ? '해가 지고, 서고의 별들이 하나둘 깨어나고 있어요.'
    : '밤이 깊었어요. 별이 가장 잘 보이는 시간이지요.';
  const moon = moonName(moonPhase());
  const extra = moon === '보름달' ? ' 오늘은 보름달, 주문이 유난히 잘 듣는 밤이에요.' : moon === '삭' ? ' 달이 숨은 밤이라 별빛이 더 진하네요.' : '';
  // 서고에 온 지 7·30·50·100·200일째, 그리고 해마다 그날엔 기념 인사
  const n = daysInLibrary();
  const anniv = [7, 30, 50, 100, 200].includes(n) || (n > 1 && (n - 1) % 365 === 0)
    ? (n - 1) % 365 === 0 ? ` 서고에 온 지 꼭 ${(n - 1) / 365}년이 되는 날이에요! 그동안 밝힌 별 ${totalStars()}개가 함께 반짝여요.` : ` 서고에 온 지 ${n}일째예요. 그동안 밝힌 별이 ${totalStars()}개나 돼요!`
    : '';
  // 오랜만에 돌아오면 며칠 만인지 알아본다
  const away = previousVisit ? Math.floor((Date.now() - previousVisit) / 86400000) : 0;
  const missed = !returning || away < 3 ? '' : away >= 30 ? ` ${Math.floor(away / 30)}달 넘게 비어 있던 서고에 다시 등불이 켜졌어요. 정말 반가워요!` : ` ${away}일 만이네요! 서고 먼지를 털어 두었어요.`;
  return `<b>${who}</b> ${line}${isBirthday() || holiday() ? seasonLine() : anniv || missed || extra || seasonLine()}`;
}

// ---------- 마우스가 제목 가까이 오면 그 자리 글자가 등불처럼 밝아진다 ----------
function titleLantern(el: HTMLElement) {
  const h = el.querySelector<HTMLElement>('.game-title');
  if (!h || !matchMedia('(hover: hover)').matches) return;
  let raf = 0;
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || settings.lite || settings.reduceMotion) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const r = h.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      // 제목 밖 160px까지는 빛이 서서히 약해짐
      const dx = Math.max(0, -x, x - r.width);
      const dy = Math.max(0, -y, y - r.height);
      const near = Math.max(0, 1 - Math.hypot(dx, dy) / 160);
      h.style.setProperty('--lx', `${x}px`);
      h.style.setProperty('--ly', `${y}px`);
      h.style.setProperty('--la', near.toFixed(2));
    });
  });
  el.addEventListener('pointerleave', () => h.style.setProperty('--la', '0'));
}

// ---------- 제목을 누르면 글자가 종처럼 울리며 빛가루를 흩뿌린다 ----------
const TICKLE = ['서고가 간지러워해요…', '책장들이 키득거려요.', '별들이 이쪽을 쳐다봐요!'];
function titleChime(el: HTMLElement) {
  const h = el.querySelector<HTMLElement>('.game-title');
  if (!h) return;
  let taps = 0;
  h.addEventListener('click', () => {
    taps++;
    sfx.chime(taps);
    h.classList.remove('ring');
    void h.offsetWidth;
    h.classList.add('ring');
    const r = h.getBoundingClientRect();
    for (let i = 0; i < 6; i++) sparkle(r.left + Math.random() * r.width, r.top + Math.random() * r.height);
    // 여러 번 두드리면 서고가 반응한다
    if (taps % 7 === 0) {
      const g = el.querySelector<HTMLElement>('.greeting');
      if (g) {
        g.textContent = TICKLE[(taps / 7 - 1) % TICKLE.length];
        g.classList.remove('tickled');
        void g.offsetWidth;
        g.classList.add('tickled');
      }
    }
  });
}

// 며칠째 이어 온 서고의 촛불 (이틀 이상일 때만). 오늘 아직이면 불꽃이 가늘게 흔들린다.
function candle(): string {
  const { days, today } = streakDays();
  if (days < 2) return '';
  return `<div class="candle-streak ${today ? 'lit' : 'waiting'}" title="며칠 연속으로 의뢰를 완수했는지">
    <span class="flame" aria-hidden="true"></span>${days}일째 촛불${today ? '이 타오르는 중' : ' · 오늘도 이어 주세요'}</div>`;
}

/** 이어하기 아래: 다음에 밝힐 별의 이름 (아직 별이 없는 첫 열린 별) */
function nextStarLine(): string {
  for (const c of chapters) {
    const st = c.stages.find((s) => !(progress.stars[s.id] ?? 0));
    if (st) return `<span class="next-star-name">다음 별 ✧ ${escapeHtml(starName(st.id))}</span>`;
  }
  return '';
}
