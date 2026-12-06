import { sparkle, manaPulse } from './stars';
import { sfx } from './audio';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState, Prec, StateEffect, StateField } from '@codemirror/state';
import { keymap, Decoration, type DecorationSet } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';

// 주문서의 '룬': 키워드와 함수 이름이 은은하게 빛난다 (색은 oneDark를 그대로 쓰고 빛만 더한다)
const runeGlow = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword, tags.operatorKeyword, tags.moduleKeyword], textShadow: '0 0 6px rgba(200, 155, 255, 0.55)' },
  { tag: [tags.function(tags.variableName), tags.function(tags.definition(tags.variableName))], textShadow: '0 0 6px rgba(97, 175, 239, 0.45)' },
  { tag: [tags.string], textShadow: '0 0 5px rgba(152, 195, 121, 0.35)' },
  { tag: [tags.bool, tags.null, tags.number], textShadow: '0 0 5px rgba(209, 154, 102, 0.45)' },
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
    EditorState.tabSize.of(4),
    EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
  ];
  if (!opts.readOnly) {
    // 글자를 칠 때마다 커서에서 별가루가 피어나고 작은 소리가 난다
    extensions.push(
      EditorView.updateListener.of((u) => {
        if (!u.docChanged || !u.transactions.some((tr) => tr.isUserEvent('input') || tr.isUserEvent('delete'))) return;
        const c = u.view.coordsAtPos(u.state.selection.main.head);
        if (c) sparkle(c.left, (c.top + c.bottom) / 2);
        let inserted = '';
        u.changes.iterChanges((_a, _b, _c, _d, text) => (inserted += text.toString()));
        sfx.type(!inserted ? 'delete' : inserted.includes('\n') ? 'enter' : /^[^\w\s가-힣]+$/.test(inserted) ? 'symbol' : 'char');
        manaPulse();
      }),
    );
  }
  if (opts.readOnly) extensions.push(EditorState.readOnly.of(true), EditorView.editable.of(false));
  if (opts.onSubmit) {
    const submit = opts.onSubmit;
    extensions.push(Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => (submit(), true) }])));
  }
  return new EditorView({ state: EditorState.create({ doc: opts.doc, extensions }), parent });
}
