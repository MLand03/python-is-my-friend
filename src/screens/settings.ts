import { settings, updateSettings } from '../settings';
import { sfx } from '../audio';
import { progress, saveProgress } from '../progress';
import { closeModal } from './ui';

const FONT_STEPS = [
  { v: 0.9, label: '작게' },
  { v: 1, label: '보통' },
  { v: 1.15, label: '크게' },
  { v: 1.3, label: '아주 크게' },
];

/** 설정 창 (현재 화면 위에 덮어 띄운다). */
export function openSettings(onClose?: () => void) {
  if (document.querySelector('.modal-backdrop')) return;
  const back = document.createElement('div');
  back.className = 'modal-backdrop';
  back.innerHTML = `
    <div class="panel modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <h2 id="settings-title">서고 설정</h2>
      <label class="setting-row">
        <span>견습생 이름 <small>(서고 사람들이 불러 줄 이름)</small></span>
        <input type="text" id="apprentice" class="name-input" maxlength="10" placeholder="견습생" autocomplete="off" spellcheck="false" />
      </label>
      <div class="setting-row">
        <span>생일 <small>(그날 서고가 축하해 줘요)</small></span>
        <select id="bday-m" aria-label="생일 월"><option value="">월</option>${Array.from({ length: 12 }, (_, i) => `<option value="${String(i + 1).padStart(2, '0')}">${i + 1}월</option>`).join('')}</select>
        <select id="bday-d" aria-label="생일 일"><option value="">일</option>${Array.from({ length: 31 }, (_, i) => `<option value="${String(i + 1).padStart(2, '0')}">${i + 1}일</option>`).join('')}</select>
      </div>
      <label class="setting-row">
        <span>효과음</span>
        <input type="range" min="0" max="100" step="5" id="sfx" value="${Math.round(settings.sfx * 100)}" />
        <output id="sfx-v">${Math.round(settings.sfx * 100)}</output>
      </label>
      <label class="setting-row">
        <span>배경음</span>
        <input type="range" min="0" max="100" step="5" id="bgm" value="${Math.round(settings.bgm * 100)}" />
        <output id="bgm-v">${Math.round(settings.bgm * 100)}</output>
      </label>
      <div class="setting-row">
        <span>글자 크기</span>
        <div class="seg" role="radiogroup" aria-label="글자 크기">
          ${FONT_STEPS.map((f) => `<button class="seg-btn ${settings.fontScale === f.v ? 'on' : ''}" data-v="${f.v}" role="radio" aria-checked="${settings.fontScale === f.v}">${f.label}</button>`).join('')}
        </div>
      </div>
      <label class="setting-row check">
        <span>창밖 빗소리 <small>(공부할 때 잔잔한 비, 배경음 크기를 따라요)</small></span>
        <input type="checkbox" id="rain" ${settings.rain ? 'checked' : ''} />
      </label>
      <label class="setting-row check">
        <span>움직임 줄이기 <small>(회전·흔들림·입자 효과 최소화)</small></span>
        <input type="checkbox" id="motion" ${settings.reduceMotion ? 'checked' : ''} />
      </label>
      <label class="setting-row check">
        <span>가벼운 연출 <small>(느린 기기용: 입자·배경 효과를 줄여요)</small></span>
        <input type="checkbox" id="lite" ${settings.lite ? 'checked' : ''} />
      </label>
      ${'vibrate' in navigator ? `<label class="setting-row check">
        <span>진동 <small>(휴대폰에서 성공·실패를 손끝으로)</small></span>
        <input type="checkbox" id="vibrate" ${settings.vibrate ? 'checked' : ''} />
      </label>` : ''}
      <div class="setting-row danger">
        <span>진행도 초기화 <small>(별, 점수, 오답 노트 모두 삭제)</small></span>
        <button class="btn btn-ghost btn-small" id="reset">초기화</button>
      </div>
      <div class="actions center"><button class="btn btn-primary" id="close">닫기</button></div>
    </div>`;
  document.body.appendChild(back);
  const q = <T extends HTMLElement>(sel: string) => back.querySelector(sel) as T;

  const close = () => {
    closeModal(back);
    document.removeEventListener('keydown', onKey);
    onClose?.();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  back.addEventListener('click', (e) => {
    if (e.target === back) close();
  });
  q('#close').addEventListener('click', close);

  for (const key of ['sfx', 'bgm'] as const) {
    const input = q<HTMLInputElement>(`#${key}`);
    const fill = () => input.style.setProperty('--v', `${input.value}%`);
    fill();
    input.addEventListener('input', () => {
      fill();
      q(`#${key}-v`).textContent = input.value;
      updateSettings({ [key]: Number(input.value) / 100 });
    });
    if (key === 'sfx') input.addEventListener('change', () => sfx.success(1));
  }
  back.querySelectorAll<HTMLButtonElement>('.seg-btn').forEach((b) =>
    b.addEventListener('click', () => {
      updateSettings({ fontScale: Number(b.dataset.v) });
      back.querySelectorAll('.seg-btn').forEach((x) => {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-checked', String(x === b));
      });
    }),
  );
  back.querySelector<HTMLInputElement>('#vibrate')?.addEventListener('change', (e) => updateSettings({ vibrate: (e.target as HTMLInputElement).checked }));
  const bm = q<HTMLSelectElement>('#bday-m');
  const bd = q<HTMLSelectElement>('#bday-d');
  bm.value = settings.birthday.slice(0, 2);
  bd.value = settings.birthday.slice(3, 5);
  const saveBday = () => updateSettings({ birthday: bm.value && bd.value ? `${bm.value}-${bd.value}` : '' });
  bm.addEventListener('change', saveBday);
  bd.addEventListener('change', saveBday);
  const nameIn = q<HTMLInputElement>('#apprentice');
  nameIn.value = settings.name;
  nameIn.addEventListener('input', () => updateSettings({ name: nameIn.value.replace(/[<>&"]/g, '').slice(0, 10) }));
  q<HTMLInputElement>('#rain').addEventListener('change', (e) => updateSettings({ rain: (e.target as HTMLInputElement).checked }));
  q<HTMLInputElement>('#lite').addEventListener('change', (e) => updateSettings({ lite: (e.target as HTMLInputElement).checked }));
  q<HTMLInputElement>('#motion').addEventListener('change', (e) => updateSettings({ reduceMotion: (e.target as HTMLInputElement).checked }));

  const reset = q<HTMLButtonElement>('#reset');
  let armed = false;
  reset.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      reset.textContent = '정말 지울까요? 한 번 더 누르기';
      reset.classList.add('armed');
      return;
    }
    progress.stars = {};
    progress.best = {};
    progress.wrong = [];
    delete progress.lastChapter;
    progress.seen = [];
    progress.achievements = [];
    delete progress.stats;
    saveProgress();
    reset.textContent = '초기화했어요';
    reset.disabled = true;
  });
  q<HTMLButtonElement>('#close').focus();
}
