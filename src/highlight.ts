// 화면에 보여 주기만 하는 주문(코드)도 주문서(에디터)와 같은 색과 룬 빛으로 그린다.
import { parser } from '@lezer/python';
import { highlightCode, classHighlighter, tagHighlighter, tags } from '@lezer/highlight';

const fnHighlighter = tagHighlighter([{ tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], class: 'tok-fn' }]);
import { escapeHtml } from './md';

/**
 * 파이썬 코드를 줄 단위 HTML 배열로 바꾼다. 각 조각은 tok-* 클래스를 가진 span이다.
 * hole을 주면 코드 속 '___'(빈칸)을 그 함수가 돌려준 HTML로 바꿔 끼운다.
 */
export function highlightLines(code: string, hole?: (i: number) => string): string[] {
  const lines: string[] = [''];
  let holes = 0;
  const put = (text: string, cls: string) => {
    const parts = hole ? text.split('___') : [text];
    const html = parts
      .map((part, i) => {
        const piece = part ? (cls ? `<span class="${cls}">${escapeHtml(part)}</span>` : escapeHtml(part)) : '';
        return i < parts.length - 1 ? piece + hole!(holes++) : piece;
      })
      .join('');
    lines[lines.length - 1] += html;
  };
  try {
    highlightCode(code, parser.parse(code), [classHighlighter, fnHighlighter], put, () => lines.push(''));
  } catch {
    return code.split('\n').map((l) => escapeHtml(l));
  }
  return lines;
}

export function highlightPython(code: string, hole?: (i: number) => string): string {
  return highlightLines(code, hole).join('\n');
}
