import { EditorView, basicSetup } from 'codemirror';
import { EditorState, Prec } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';

const astraTheme = EditorView.theme(
  {
    '&': { backgroundColor: 'transparent', fontSize: 'calc(16px * var(--font-scale, 1))', height: '100%' },
    '.cm-scroller': { fontFamily: "'D2Coding', 'JetBrains Mono', Consolas, monospace", lineHeight: '1.6' },
    '.cm-gutters': { backgroundColor: 'transparent', borderRight: '1px solid rgba(232,196,106,0.18)', color: '#6f6a9a' },
    '.cm-activeLine': { backgroundColor: 'rgba(92,225,230,0.06)' },
    '.cm-activeLineGutter': { backgroundColor: 'rgba(92,225,230,0.08)', color: '#e8c46a' },
    '.cm-cursor': { borderLeftColor: '#5ce1e6' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': { backgroundColor: 'rgba(124,92,230,0.35)' },
  },
  { dark: true },
);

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
    astraTheme,
    keymap.of([indentWithTab]),
    EditorState.tabSize.of(4),
    EditorView.contentAttributes.of({ autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }),
  ];
  if (opts.readOnly) extensions.push(EditorState.readOnly.of(true), EditorView.editable.of(false));
  if (opts.onSubmit) {
    const submit = opts.onSubmit;
    extensions.push(Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => (submit(), true) }])));
  }
  return new EditorView({ state: EditorState.create({ doc: opts.doc, extensions }), parent });
}
