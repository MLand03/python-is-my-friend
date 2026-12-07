import { sparkle, manaPulse, runeWord, inkAsh } from './stars';
import { sfx, soundAt } from './audio';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState, Prec, StateEffect, StateField } from '@codemirror/state';
import { keymap, Decoration, placeholder, hoverTooltip, ViewPlugin, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import { LEXICON, RUNES } from './lexicon';
import { autocompletion } from '@codemirror/autocomplete';
import { indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { HighlightStyle, syntaxHighlighting, indentUnit } from '@codemirror/language';
import { tags } from '@lezer/highlight';

// 주문서의 '룬': 키워드와 함수 이름이 은은하게 빛난다 (색은 oneDark를 그대로 쓰고 빛만 더한다)
const runeGlow = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword, tags.moduleKeyword], textShadow: '0 0 6px rgba(200, 155, 255, 0.55)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.definition(tags.variableName))], textShadow: '0 0 6px rgba(97, 175, 239, 0.45)' },
  { tag: [tags.string], textShadow: '0 0 5px rgba(152, 195, 121, 0.35)' },
  { tag: [tags.bool, tags.null, tags.number], textShadow: '0 0 5px rgba(209, 154, 102, 0.45)' },
  // 주석은 주문서 여백에 깃펜으로 적은 메모처럼: 기울인 빛바랜 잉크색
  { tag: [tags.comment, tags.lineComment], color: '#a99c84', fontStyle: 'italic', textShadow: '0 0 4px rgba(232, 196, 106, 0.12)' },
]);

const astraTheme = EditorView.theme(
  {
    '&': { backgroundColor: 'transparent', fontSize: 'calc(16px * var(--font-scale, 1))', height: '100%' },
    '.cm-scroller': { fontFamily: "'D2Coding', 'JetBrains Mono', Consolas, monospace", lineHeight: '1.6' },
    '.cm-gutters': { backgroundColor: 'transparent', borderRight: '1px solid rgba(232,196,106,0.18)', color: '#6f6a9a' },
    '.cm-activeLine': { background: 'linear-gradient(90deg, rgba(92,225,230,0.11), rgba(92,225,230,0.04) 40%, transparent)' },
    '.cm-activeLineGutter': { backgroundColor: 'rgba(92,225,230,0.08)', color: '#ffe6a0', textShadow: '0 0 6px rgba(232,196,106,0.9)' },
    // 짝이 맞는 괄호는 금빛 고리로 함께 빛나고, 짝이 없는 괄호는 붉게 떨린다
    '&.cm-focused .cm-matchingBracket': {
      backgroundColor: 'rgba(232,196,106,0.16)', color: '#ffe6a0', outline: '1px solid rgba(232,196,106,0.55)',
      borderRadius: '3px', textShadow: '0 0 6px rgba(232,196,106,0.9)', animation: 'bracket-pop 0.35s ease-out',
    },
    '&.cm-focused .cm-nonmatchingBracket': {
      backgroundColor: 'rgba(255,111,181,0.14)', color: '#ff8cc6', borderRadius: '3px',
      textShadow: '0 0 6px rgba(255,111,181,0.8)', animation: 'bracket-miss 0.3s ease-out',
    },
    '.cm-cursor': { borderLeftColor: '#5ce1e6', borderLeftWidth: '2px', boxShadow: '0 0 8px 1px rgba(92,225,230,0.8)' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'rgba(124,92,230,0.35)' },
    // 낱말을 고르면 주문서 속 같은 이름의 룬들이 금빛으로 함께 공명한다
    '.cm-selectionMatch': {
      backgroundColor: 'rgba(232,196,106,0.14)', borderRadius: '3px', color: '#ffe6a0',
      boxShadow: 'inset 0 -1px 0 rgba(255,220,140,0.8), 0 0 8px rgba(232,196,106,0.35)',
      textShadow: '0 0 6px rgba(232,196,106,0.8)', animation: 'rune-echo 1.6s ease-in-out infinite',
    },
    '.cm-selectionMatch-main': { animation: 'none', boxShadow: 'inset 0 -1px 0 rgba(255,220,140,0.8)' },
  },
  { dark: true },
);

// 오류가 난 줄을 붉게 표시한다. 내용을 고치면 표시가 사라진다.
const setErrorLine = StateEffect.define<number | null>();
const errorLineField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    if (tr.docChanged) return Decoration.none;
    for (const e of tr.effects) {
      if (!e.is(setErrorLine)) continue;
      if (e.value === null || e.value < 1 || e.value > tr.state.doc.lines) return Decoration.none;
      const line = tr.state.doc.line(e.value);
      return Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(line.from)]);
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// 들여쓰기 룬 선: 4칸마다 아주 옅은 세로 실선을 그어 블럭의 깊이를 보여 준다 (깊이마다 다른 빛깔)
function indentDecos(state: EditorState): DecorationSet {
  const marks = [];
  for (let n = 1; n <= state.doc.lines; n++) {
    const line = state.doc.line(n);
    const lead = /^ */.exec(line.text)![0].length;
    if (lead === line.text.length) continue; // 빈 줄은 건너뜀
    for (let k = 0; k + 4 <= lead; k += 4) marks.push(Decoration.mark({ class: `cm-indent-rune r${(k / 4) % 3}` }).range(line.from + k, line.from + k + 1));
  }
  return Decoration.set(marks);
}
const indentRunes = StateField.define<DecorationSet>({
  create: (s) => indentDecos(s),
  update: (deco, tr) => (tr.docChanged ? indentDecos(tr.state) : deco),
  provide: (f) => EditorView.decorations.from(f),
});

// 주문 사전: 내장 함수·메서드 이름에 마우스를 올리면 양피지 쪽지가 뜬다
const lexiconTip = hoverTooltip((view, pos) => {
  const line = view.state.doc.lineAt(pos);
  const text = line.text;
  let a = pos - line.from;
  let b = a;
  while (a > 0 && /\w/.test(text[a - 1])) a--;
  while (b < text.length && /\w/.test(text[b])) b++;
  const word = text.slice(a, b);
  const entry = LEXICON[word];
  // 이름 바로 뒤에 ( 가 와야 '부르는 주문'으로 본다 (변수 이름 count 등과 헷갈리지 않게)
  if (!entry || !/^\s*\(/.test(text.slice(b))) return null;
  return {
    pos: line.from + a,
    end: line.from + b,
    above: true,
    create: () => {
      const dom = document.createElement('div');
      dom.className = 'lexicon-tip';
      const h = document.createElement('b');
      h.textContent = entry[0];
      const p = document.createElement('span');
      p.textContent = entry[1];
      dom.append(h, p);
      return { dom };
    },
  };
}, { hoverTime: 450 });

/** 커서 앞 줄을 읽어 지금 쓰는 곳이 주석(#)인지 문자열 안인지 가린다 */
function inkKind(state: EditorState): 'char' | 'comment' | 'string' {
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  const before = line.text.slice(0, head - line.from);
  let q = '';
  for (const ch of before) {
    if (q) { if (ch === q) q = ''; }
    else if (ch === '"' || ch === "'") q = ch;
    else if (ch === '#') return 'comment';
  }
  return q ? 'string' : 'char';
}

export function markErrorLine(view: EditorView, line: number | null) {
  view.dispatch({ effects: setErrorLine.of(line) });
  if (line && line <= view.state.doc.lines) {
    const pos = view.state.doc.line(line).from;
    view.dispatch({ effects: EditorView.scrollIntoView(pos, { y: 'nearest' }) });
  }
}

export interface EditorOptions {
  doc: string;
  readOnly?: boolean;
  onSubmit?: () => void;
  /** 내용이 바뀔 때마다 (타자든 기호 막대든) */
  onChange?: () => void;
  /** 빈 주문서일 때 흐릿하게 떠 있는 안내 */
  placeholder?: string;
}

// 갓 쓴 잉크: 방금 친 글자는 잠깐 금빛으로 젖어 있다가 천천히 마른다
const WET_MS = 1100;
const dryInk = StateEffect.define<number>();
const wetInk = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (e.is(dryInk)) deco = deco.update({ filter: (_f, _t, d) => (d.spec.t as number) > e.value });
    }
    if (tr.docChanged && tr.isUserEvent('input')) {
      const now = Date.now();
      const add: ReturnType<Decoration['range']>[] = [];
      tr.changes.iterChangedRanges((_fa, _ta, fb, tb) => {
        // 줄바꿈과 들여쓰기 공백만 들어온 곳은 젖을 잉크가 없다
        if (tb > fb && /\S/.test(tr.state.doc.sliceString(fb, tb))) add.push(Decoration.mark({ class: 'cm-wet', t: now }).range(fb, tb));
      });
      if (add.length) deco = deco.update({ add, sort: true });
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});
const inkDrier = ViewPlugin.fromClass(
  class {
    timer = 0;
    constructor(readonly view: EditorView) {}
    update(u: ViewUpdate) {
      if (u.docChanged && !this.timer && u.state.field(wetInk).size) this.tick();
    }
    tick() {
      this.timer = window.setTimeout(() => {
        this.timer = 0;
        const v = this.view;
        if (!v.state.field(wetInk, false)?.size) return;
        v.dispatch({ effects: dryInk.of(Date.now() - WET_MS) });
        if (v.state.field(wetInk).size) this.tick();
      }, 300);
    }
    destroy() {
      clearTimeout(this.timer);
    }
  },
);

// 몰입의 결: 쉬지 않고(2초 넘게 멈추지 않고) 8초 넘게 써 내려가면 주문서 테두리에 잔잔한 빛이 감돈다
const zone = new WeakMap<EditorView, { start: number; last: number; timer: number }>();
function typingZone(view: EditorView) {
  const host = view.dom.parentElement;
  if (!host) return;
  const now = performance.now();
  const z = zone.get(view) ?? { start: now, last: now, timer: 0 };
  if (now - z.last > 2000) z.start = now;
  z.last = now;
  clearTimeout(z.timer);
  if (now - z.start > 8000 && !host.classList.contains('in-zone')) host.classList.add('in-zone');
  z.timer = window.setTimeout(() => host.classList.remove('in-zone'), 2500);
  zone.set(view, z);
}

// 길 잃은 잉크: 따옴표·주석 밖에서 한글이나 전각 기호를 쓰면 (처음 배우는 사람이 흔히 막히는 곳) 커서 위에 살짝 귀띔한다
let strayAt = -Infinity;
function strayInk(inserted: string, state: EditorState, x: number, y: number) {
  const now = performance.now();
  if (now - strayAt < 15000 || inkKind(state) !== 'char') return;
  const hangul = /[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(inserted);
  const wide = /[（）：，．＂＇［］｛｝＝＋]/.test(inserted);
  if (!hangul && !wide) return;
  strayAt = now;
  runeWord(Math.max(150, Math.min(innerWidth - 150, x)), y - 6, hangul ? '한글은 "따옴표" 안이나 # 뒤에만 ✎' : '전각 기호예요. 영문 자판으로 바꿔 볼까요?', '#ff9fc8', 'stray', 2600);
}

// 잊은 콜론: if/for/def… 줄에서 Enter를 쳤는데 줄 끝에 ':'가 없으면 귀띔한다 (괄호가 아직 열려 있으면 여러 줄 쓰기라 넘어간다)
let colonAt = -Infinity;
function forgotColon(state: EditorState, x: number, y: number) {
  const now = performance.now();
  if (now - colonAt < 12000) return;
  const cur = state.doc.lineAt(state.selection.main.head);
  if (cur.number < 2) return;
  const prev = state.doc.line(cur.number - 1).text.replace(/#.*$/, '').trimEnd();
  const m = /^\s*(if|elif|else|for|while|def|class|try|except|finally|with)\b/.exec(prev);
  if (!m || prev.endsWith(':') || prev.endsWith('\\')) return;
  const open = (prev.match(/[([{]/g) ?? []).length - (prev.match(/[)\]}]/g) ?? []).length;
  if (open > 0) return;
  colonAt = now;
  runeWord(Math.max(150, Math.min(innerWidth - 150, x)), y - 30, `${m[1]} 줄 끝에 : 를 잊었나요?`, '#ff9fc8', 'stray', 2600);
}

// 흔한 헛디딤: 괄호 없는 print, 조건문 속 = 하나 (따옴표·주석 밖에서만, 10초에 한 번)
let slipAt = -Infinity;
function commonSlip(inserted: string, state: EditorState, x: number, y: number) {
  const now = performance.now();
  if (now - slipAt < 10000) return;
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  const before = line.text.slice(0, head - line.from);
  let say = '';
  if (/^["']{1,2}$/.test(inserted) && /(^|[^\w.])print\s+["']$/.test(before)) say = 'print 다음엔 괄호 ( ) 로 감싸요: print("…")';
  else if (inserted === ':' && inkKind(state) === 'char') {
    const cond = /^\s*(if|elif|while)\b(.*):$/.exec(before.replace(/#.*$/, ''));
    // 문자열을 걷어 낸 조건에 =가 홀로 있으면 (==, !=, <=, >=, := 가 아닌)
    if (cond && /(^|[^=!<>:])=([^=]|$)/.test(cond[2].replace(/(["']).*?\1/g, '""'))) say = '비교는 == 예요. = 는 값을 담을 때 써요';
  }
  if (!say) return;
  slipAt = now;
  runeWord(Math.max(160, Math.min(innerWidth - 160, x)), y - 6, say, '#ff9fc8', 'stray', 2800);
}

// 헛짚은 주문 이름: pritn( · Print( · retrun · true 처럼 아는 주문과 한 글자 어긋나면 "혹시 ○○?" 하고 귀띔한다
const KEYWORDS = ['True', 'False', 'None', 'and', 'or', 'not', 'in', 'is', 'elif', 'else', 'import', 'from', 'class', 'try', 'except', 'finally', 'with', 'pass', 'break', 'continue', 'lambda', 'global'];
let known: string[] | null = null;
let calls: string[] | null = null;
let words: string[] | null = null;
function near(a: string, b: string): boolean {
  if (a === b) return false;
  if (a.toLowerCase() === b.toLowerCase()) return true;
  if (b.length < 4 || Math.abs(a.length - b.length) > 1) return false;
  // 한 글자 바뀜·빠짐·더함·이웃 두 글자 뒤바뀜
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const ra = a.slice(i);
  const rb = b.slice(i);
  return ra.slice(1) === rb.slice(1) || ra === rb.slice(1) || ra.slice(1) === rb || (ra.length >= 2 && ra[0] === rb[1] && ra[1] === rb[0] && ra.slice(2) === rb.slice(2));
}
let typoAt = -Infinity;
function typoWhisper(inserted: string, state: EditorState, x: number, y: number) {
  const now = performance.now();
  if (inserted === '()') inserted = '('; // 괄호 자동 닫기로 한 쌍이 함께 들어온 경우
  if (now - typoAt < 10000 || !/^[ :(]$/.test(inserted) || inkKind(state) !== 'char') return;
  const head = state.selection.main.head;
  const line = state.doc.lineAt(head);
  const m = /(?:^|[^\w.])([A-Za-z_]\w*)[ :(]$/.exec(line.text.slice(0, head - line.from));
  if (!m) return;
  const word = m[1];
  known ??= [...new Set([...Object.keys(LEXICON), ...Object.keys(RUNES), ...KEYWORDS])];
  if (known.includes(word)) return;
  // ( 앞이면 함수 이름과, 띄어쓰기·: 앞이면 문장 첫머리 낱말과만 견준다 (lst = … 를 list 로 오해하지 않게)
  calls ??= Object.keys(LEXICON);
  words ??= [...new Set([...Object.keys(RUNES), ...KEYWORDS])];
  const pool = inserted === '(' ? calls : words;
  // 견습생이 직접 지은 이름이면 넘어간다 (= 로 담았거나 def·for·import·as 로 만든 이름)
  const doc = state.doc.toString();
  if (new RegExp(`(^|[^\\w.])${word}\\s*(=[^=]|,)|\\b(def|class|for|import|as)\\s+${word}\\b|,\\s*${word}\\s*(=|in\\b)`, 'm').test(doc)) return;
  const hit = pool.find((k) => near(word, k));
  if (!hit) return;
  typoAt = now;
  runeWord(Math.max(130, Math.min(innerWidth - 130, x)), y - 6, `혹시 ${hit} 인가요?`, '#ff9fc8', 'stray', 2400);
}

export function createEditor(parent: HTMLElement, opts: EditorOptions): EditorView {
  const extensions = [
    basicSetup,
    python(),
    oneDark,
    syntaxHighlighting(runeGlow),
    astraTheme,
    keymap.of([indentWithTab]),
    errorLineField,
    indentRunes,
    lexiconTip,
    // 자동완성 목록에서 고른 주문이 주문 사전에 있으면 그 뜻을 한 줄로 속삭인다
    autocompletion({
      addToOptions: [
        {
          position: 90,
          render: (c) => {
            const e = LEXICON[c.label];
            if (!e) return null;
            const span = document.createElement('span');
            span.className = 'ac-ko';
            span.textContent = e[1];
            return span;
          },
        },
      ],
    }),
    EditorState.tabSize.of(4),
    indentUnit.of('    '), // 파이썬 표준대로 4칸 들여쓰기
    EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
  ];
  if (!opts.readOnly) {
    extensions.push(wetInk, inkDrier);
    // 글자를 칠 때마다 커서에서 별가루가 피어나고 작은 소리가 난다
    extensions.push(
      EditorView.updateListener.of((u) => {
        if (!u.docChanged || !u.transactions.some((tr) => tr.isUserEvent('input') || tr.isUserEvent('delete'))) return;
        const c = u.view.coordsAtPos(u.state.selection.main.head);
        if (c) sparkle(c.left, (c.top + c.bottom) / 2);
        let inserted = '';
        u.changes.iterChanges((_a, _b, _c, _d, text) => (inserted += text.toString()));
        const kind = !inserted ? 'delete' : inserted.includes('\n') ? 'enter' : /^[^\w\s가-힣]+$/.test(inserted) ? 'symbol' : inkKind(u.state);
        // 커서가 있는 쪽 귀에서 펜 소리가 난다
        soundAt(c ? c.left : innerWidth / 2, () => sfx.type(kind));
        manaPulse();
        typingZone(u.view);
        if (c && !inserted && u.transactions.some((tr) => tr.isUserEvent('delete'))) {
          let gone = '';
          u.changes.iterChanges((fa, ta) => (gone += u.startState.doc.sliceString(fa, ta)));
          // 줄바꿈을 넘는 큰 지우기는 마지막 줄 조각만 재로 날린다
          const tail = gone.split('\n').pop() ?? '';
          if (tail.trim()) inkAsh(c.left, c.top, tail, u.view.defaultCharacterWidth);
        }
        if (c && inserted) strayInk(inserted, u.state, c.left, c.top);
        if (c && inserted.includes('\n')) forgotColon(u.state, c.left, c.top);
        if (c && inserted) commonSlip(inserted, u.state, c.left, c.top);
        if (c && inserted) typoWhisper(inserted, u.state, c.left, c.top);
        if (c && /^[ :(]$/.test(inserted)) {
          const head = u.state.selection.main.head;
          const line = u.state.doc.lineAt(head);
          const m = /(?:^|[^\w])([a-z]+)[ :(]$/.exec(line.text.slice(0, head - line.from));
          const r = m && RUNES[m[1]];
          if (r) {
            runeWord(c.left, c.top, r[0], r[1]);
            soundAt(c.left, () => sfx.rune(Object.keys(RUNES).indexOf(m[1])));
          }
        }
      }),
    );
  }
  if (opts.onChange) {
    const cb = opts.onChange;
    extensions.push(EditorView.updateListener.of((u) => u.docChanged && cb()));
  }
  if (opts.placeholder) {
    const ph = document.createElement('span');
    ph.className = 'scroll-ph';
    ph.innerHTML = `<i aria-hidden="true">✒</i> ${opts.placeholder}`;
    extensions.push(placeholder(ph));
  }
  if (opts.readOnly) extensions.push(EditorState.readOnly.of(true), EditorView.editable.of(false));
  if (opts.onSubmit) {
    const submit = opts.onSubmit;
    extensions.push(Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => (submit(), true) }])));
  }
  return new EditorView({ state: EditorState.create({ doc: opts.doc, extensions }), parent });
}
