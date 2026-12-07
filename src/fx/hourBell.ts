// 서고 탑의 시계: 실제 시각이 정각이 되면 멀리서 종이 울리고 화면 위에 작은 글귀가 떠오른다
import { sfx } from '../audio';

const KO = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'];
const AFTER: Record<string, string> = {
  dawn: '창밖이 희미하게 밝아 와요.',
  morning: '아침 햇살이 서가에 걸렸어요.',
  noon: '서고가 가장 조용한 낮이에요.',
  evening: '등불지기가 촛대에 불을 붙여요.',
  night: '별들이 하나둘 또렷해져요.',
  late: '이 시간엔 별빛이 가장 진해요.',
};
const partOf = (h: number) => (h < 5 ? 'late' : h < 8 ? 'dawn' : h < 11 ? 'morning' : h < 16 ? 'noon' : h < 20 ? 'evening' : h < 24 ? 'night' : 'late');

let lastHour = -1;

export function initHourBell() {
  lastHour = new Date().getHours();
  setInterval(() => {
    const d = new Date();
    const h = d.getHours();
    if (h === lastHour) return;
    lastHour = h;
    if (d.getMinutes() > 2 || document.hidden) return; // 잠들었다 깨어난 경우엔 조용히
    // 의뢰 중 긴박한 순간엔 방해하지 않음
    if (document.querySelector('.stage-screen.tension, .modal-backdrop')) return;
    ring(h);
  }, 15000);
}

export function ring(h: number) {
  const n = h % 12 || 12;
  sfx.tower(n);
  const el = document.createElement('div');
  el.className = 'hour-bell';
  el.setAttribute('role', 'status');
  el.innerHTML = `<b>🔔 서고의 종이 ${KO[h % 12]} 번 울려요</b><span>${AFTER[partOf(h)]}</span>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 6200);
}
