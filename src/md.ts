// 문제 설명용 아주 작은 마크다운 변환기: 코드 블럭, 인라인 코드, 굵게, 줄바꿈만 지원.
export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(s: string): string {
  return escapeHtml(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

export function md(src: string): string {
  const parts = src.split(/```[a-z]*\n?/);
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return `<pre class="md-code">${escapeHtml(part.replace(/\n$/, ''))}</pre>`;
      return part
        .split(/\n{2,}/)
        .filter((p) => p.trim())
        .map((p) => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`)
        .join('');
    })
    .join('');
}
