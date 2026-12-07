import { ACHIEVEMENTS, unlocked, currentTitle, stats } from '../achievements';
import { mount, $, setTitleSoon, attachTilt } from './ui';
import { sfx } from '../audio';
import { NOTES } from '../fx/hiddenNotes';
import { REQUESTERS, LETTERS, LETTER_AT, GIFTS, GIFT_AT, personalize } from '../lore';
import { escapeHtml } from '../md';
import { showMap } from './map';
import { progress, saveProgress } from '../progress';

/** 업적 전시실 */
export function showTrophies() {
  const have = unlocked();
  const t = currentTitle();
  const s = stats();
  const seen = new Set(progress.seenTrophies ?? []);
  const cards = ACHIEVEMENTS.map((a, i) => {
    const on = have.has(a.id);
    const fresh = on && !seen.has(a.id);
    return `<div class="trophy ${on ? 'on' : ''} ${fresh ? 'fresh' : ''}" title="${a.desc}" style="--i:${i}">${fresh ? '<i class="t-shine" aria-hidden="true"></i><em class="t-new">새로</em>' : ''}
      <span class="t-icon" aria-hidden="true">${on ? a.icon : '?'}</span>
      <b>${a.name}</b>
      <small>${a.desc}</small>
      ${!on && a.prog ? progBar(a.prog()) : ''}
      ${on && progress.achievedAt?.[a.id] ? `<time class="t-date" datetime="${progress.achievedAt[a.id]}">${kDate(progress.achievedAt[a.id])} 각인</time>` : ''}
    </div>`;
  }).join('');

  setTitleSoon('🏅 업적 전시실');
  const el = mount(`
    <div class="notes-screen trophies-screen">
      <header class="map-header">
        <button class="btn btn-ghost" id="back">← 별자리로</button>
        <div>
          <div class="floor">업적 ${have.size} / ${ACHIEVEMENTS.length}</div>
          <h2>별빛 전시실</h2>
        </div>
      </header>
      <section class="title-card panel">
        <div class="tc-label">현재 칭호</div>
        <div class="tc-name">${t.name}</div>
        ${t.next ? `<div class="tc-next">별 ${t.next.need}개를 더 모으면 <b>${t.next.name}</b></div>` : '<div class="tc-next">최고 칭호에 도달했어요</div>'}
        <div class="tc-bar" aria-hidden="true"><i style="--k:${t.to ? Math.max(0.02, t.have / t.to).toFixed(3) : 1}"></i><span>★ ${t.have}${t.to ? ` / ${t.to}` : ''}</span></div>
        <div class="tc-stats">
          <span>클리어 <b>${s.clears}</b></span>
          <span>별 3개 <b>${s.perfects}</b></span>
          <span>최고 콤보 <b>${s.bestCombo}</b></span>
          <span>극복한 오답 <b>${s.conquered}</b></span>
        </div>
      </section>
      <div class="notes-body"><div class="trophy-grid">${cards}</div>${friends(s.helped ?? {})}${foundNotes()}</div>
    </div>`);
  $(el, '#back').addEventListener('click', () => showMap());
  progress.seenTrophies = [...have];
  saveProgress();
  // 선물을 누르면 (휴대폰에서도) 설명이 말풍선처럼 뜬다
  el.querySelectorAll<HTMLButtonElement>('.gift.on').forEach((g) =>
    g.addEventListener('click', () => {
      el.querySelector('.gift-say')?.remove();
      const say = document.createElement('div');
      say.className = 'gift-say';
      say.textContent = g.title;
      g.closest('.gift-shelf')?.appendChild(say);
      sfx.chime(Number(g.style.getPropertyValue('--i')) + 1);
      setTimeout(() => say.remove(), 4200);
    }),
  );
  el.querySelectorAll<HTMLElement>('.trophy, .title-card, .friend.on').forEach((c) => attachTilt(c, c.classList.contains('title-card') ? 4 : 12));
}

/** 서고의 친구들: 의뢰인마다 도운 횟수와 친밀도(♥). 만나기 전엔 실루엣. */
function friends(helped: Record<string, number>) {
  const met = REQUESTERS.filter((r) => (helped[r.name] ?? 0) > 0).length;
  const cards = REQUESTERS.map((r, i) => {
    const n = helped[r.name] ?? 0;
    const hearts = n >= 30 ? 3 : n >= 10 ? 2 : n >= 1 ? 1 : 0;
    const nextAt = hearts === 1 ? 10 : hearts === 2 ? 30 : 0;
    return `<div class="friend ${n ? 'on' : ''}" style="--i:${i}">
      <span class="f-icon" aria-hidden="true">${r.icon}</span>
      <b>${n ? escapeHtml(r.name) : '아직 만나지 못한 의뢰인'}</b>
      <span class="f-hearts" aria-label="친밀도 ${hearts}">${[0, 1, 2].map((k) => `<i class="${k < hearts ? 'on' : ''}">♥</i>`).join('')}</span>
      <small>${n ? `도운 의뢰 ${n}번${nextAt ? ` · ${nextAt - n}번 더 도우면 ♥` : ' · 단짝'}` : '의뢰를 풀다 보면 만날 수 있어요'}</small>
      ${n ? `<q>${escapeHtml(hearts >= 2 ? r.thanks : r.line)}</q>` : ''}
      ${n >= GIFT_AT && GIFTS[r.icon] ? `<span class="f-gift" title="${escapeHtml(GIFTS[r.icon][2])}">${GIFTS[r.icon][0]} ${escapeHtml(GIFTS[r.icon][1])}</span>` : ''}
      ${letters(r.icon, n)}
    </div>`;
  }).join('');
  return `<h3 class="friends-title">서고의 친구들 <small>${met} / ${REQUESTERS.length}</small></h3>${shelf(helped)}<div class="friend-grid">${cards}</div>`;
}

// 선물 선반: 친구들이 남긴 선물이 한 줄로 놓이고, 아직 못 받은 자리는 빈 받침만
function shelf(helped: Record<string, number>): string {
  const got = REQUESTERS.filter((r) => (helped[r.name] ?? 0) >= GIFT_AT).length;
  if (!got) return '';
  const slots = REQUESTERS.map((r, i) => {
    const g = GIFTS[r.icon];
    const on = (helped[r.name] ?? 0) >= GIFT_AT && g;
    return on
      ? `<button class="gift on" type="button" style="--i:${i}" title="${escapeHtml(`${g[1]} — ${g[2]}`)}" aria-label="${escapeHtml(`${r.name}의 선물 ${g[1]}: ${g[2]}`)}">${g[0]}</button>`
      : `<span class="gift" aria-hidden="true"></span>`;
  }).join('');
  return `<div class="gift-shelf" aria-label="선물 선반 ${got} / ${REQUESTERS.length}">${slots}<small>선물 ${got} / ${REQUESTERS.length} · 의뢰인을 ${GIFT_AT}번 도우면 선물을 남겨요</small></div>`;
}

// 아직 못 얻은 업적: 얼마나 왔는지 가는 빛줄기로 (시작도 안 했으면 숨김)
function progBar([have, goal]: [number, number]): string {
  if (have <= 0 || goal <= 0) return '';
  const n = Math.min(have, goal - 1);
  return `<div class="t-prog" aria-label="진행 ${n} / ${goal}"><i style="width:${(n / goal) * 100}%"></i><span>${n} / ${goal}</span></div>`;
}

// 의뢰인이 남긴 편지: 접힌 두루마리를 누르면 펼쳐진다
function letters(icon: string, n: number): string {
  const got = (LETTERS[icon] ?? []).filter((_, k) => n >= LETTER_AT[k]);
  if (!got.length) return '';
  return `<details class="f-letters"><summary>📮 편지 ${got.length}통</summary>${got.map((t) => `<p>${escapeHtml(personalize(t))}</p>`).join('')}</details>`;
}

// 찾은 숨은 쪽지 (지도 구석에 층마다 하나)
function foundNotes(): string {
  const got = [...(progress.notesFound ?? [])].sort((a, b) => a - b);
  const head = `<h3 class="friends-title">숨은 쪽지 <small>${got.length} / ${NOTES.length}</small></h3>`;
  if (!got.length) return `${head}<p class="tiny notes-hint">별자리 지도 어딘가에 층마다 접힌 쪽지가 하나씩 숨어 있대요.</p>`;
  return `${head}<details class="f-letters found-notes"><summary>📜 펼쳐 읽기</summary>${got.map((c) => `<p><b>${c}층</b> ${escapeHtml(NOTES[c] ?? '')}</p>`).join('')}</details>`;
}

/** '2026-12-07' → '12월 7일' (올해가 아니면 '2025년 12월 7일') */
function kDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const yy = y !== new Date().getFullYear() ? `${y}년 ` : '';
  return `${yy}${m}월 ${d}일`;
}
