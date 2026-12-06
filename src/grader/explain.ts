// 파이썬 오류 메시지를 초보자가 읽기 쉬운 한국어 설명으로 바꾼다.
// 원문도 함께 보여 줘서 진짜 오류 메시지를 읽는 연습도 되게 한다.

export interface FriendlyError {
  /** 오류가 난 줄 (1부터). 알 수 없으면 undefined */
  line?: number;
  /** 오류 종류 (NameError 등) */
  type: string;
  /** 한국어 설명 */
  text: string;
  /** 원문 마지막 줄 */
  raw: string;
}

const q = (s: string) => `'${s}'`;

const RULES: [RegExp, (m: RegExpMatchArray) => string][] = [
  // ---- 문법 ----
  [/SyntaxError: unterminated string literal/, () => '문자열의 따옴표가 닫히지 않았어요. 여는 따옴표와 닫는 따옴표의 짝을 확인하세요.'],
  [/SyntaxError: unterminated triple-quoted string/, () => '세 겹 따옴표(""")가 닫히지 않았어요.'],
  [/SyntaxError: expected ':'/, () => '줄 끝에 콜론(:)이 빠졌어요. if, for, while, def 줄은 `:`로 끝나야 해요.'],
  [/SyntaxError: invalid syntax\. Maybe you meant '==' or ':=' instead of '='\?/, () => '조건에서 같은지 비교할 때는 `=`가 아니라 `==`를 써요.'],
  [/SyntaxError: '(.)' was never closed/, (m) => `여는 괄호 ${q(m[1])}가 닫히지 않았어요. 괄호 짝을 세어 보세요.`],
  [/SyntaxError: unmatched '(.)'/, (m) => `닫는 괄호 ${q(m[1])}의 짝이 되는 여는 괄호가 없어요.`],
  [/SyntaxError: closing parenthesis '(.)' does not match opening parenthesis '(.)'/, (m) => `여는 괄호 ${q(m[2])}와 닫는 괄호 ${q(m[1])}의 모양이 달라요.`],
  [/SyntaxError: invalid syntax\. Perhaps you forgot a comma\?/, () => '값 사이에 쉼표(,)가 빠진 것 같아요.'],
  [/SyntaxError: 'return' outside function/, () => '`return`은 함수(def) 안에서만 쓸 수 있어요. 들여쓰기를 확인하세요.'],
  [/SyntaxError: 'break' outside loop/, () => '`break`는 반복문 안에서만 쓸 수 있어요.'],
  [/SyntaxError: cannot assign to/, () => '`=` 왼쪽에는 변수 이름만 올 수 있어요. 비교하려던 거라면 `==`예요.'],
  [/SyntaxError: invalid character '(.)'/, (m) => `파이썬이 모르는 글자 ${q(m[1])}가 있어요. 전각 기호나 한글 따옴표(“ ”)가 섞였는지 확인하세요.`],
  [/SyntaxError: invalid decimal literal/, () => '숫자 바로 뒤에 글자가 붙어 있어요. 변수 이름은 숫자로 시작할 수 없어요.'],
  [/SyntaxError:/, () => '문법이 맞지 않아 주문을 시작조차 못 했어요. 표시된 줄과 바로 윗줄을 살펴보세요.'],
  // ---- 들여쓰기 ----
  [/IndentationError: expected an indented block/, () => '`:`로 끝난 줄 다음에는 안쪽으로 들여쓴 줄(스페이스 4칸)이 와야 해요.'],
  [/IndentationError: unexpected indent/, () => '필요 없는 곳이 들여쓰기되어 있어요. 줄 앞 공백을 확인하세요.'],
  [/IndentationError: unindent does not match/, () => '들여쓰기 깊이가 위쪽 줄들과 맞지 않아요. 스페이스 개수를 맞추세요.'],
  [/TabError/, () => '탭과 스페이스가 섞여 있어요. 들여쓰기는 스페이스 4칸으로 통일하세요.'],
  // ---- 이름 ----
  [/NameError: name '(.+?)' is not defined\. Did you mean: '(.+?)'\?/, (m) => `${q(m[1])}라는 이름을 몰라요. 혹시 ${q(m[2])}를 쓰려던 건가요?`],
  [/NameError: name '(.+?)' is not defined/, (m) => `${q(m[1])}라는 이름을 몰라요. 철자를 확인하거나, 쓰기 전에 값을 넣었는지(또는 따옴표를 빠뜨렸는지) 보세요.`],
  [/UnboundLocalError: cannot access local variable '(.+?)'/, (m) => `함수 안에서 ${q(m[1])}에 값을 넣기 전에 읽었어요. 바깥 변수를 바꾸려면 \`global ${m[1]}\`이 필요해요.`],
  // ---- 자료형 ----
  [/TypeError: can only concatenate str \(not "(.+?)"\) to str/, (m) => `문자열에 ${m[1]}을(를) \`+\`로 이을 수 없어요. \`str()\`로 바꾸거나 f-string을 쓰세요.`],
  [/TypeError: unsupported operand type\(s\) for (.+?): 'NoneType'/, () => '계산하려는 값이 `None`이에요. 함수가 `return` 없이 끝났거나 `x = x.sort()`처럼 None을 담지 않았는지 보세요.'],
  [/TypeError: unsupported operand type\(s\) for (.+?): '(.+?)' and '(.+?)'/, (m) => `${m[2]}와(과) ${m[3]}는 \`${m[1]}\` 할 수 없어요. 입력값을 \`int()\`로 바꿨는지 확인하세요.`],
  [/TypeError: '(.+?)' object is not subscriptable/, (m) => m[1] === 'NoneType' ? '`None`에서 `[ ]`로 꺼내려 했어요. 함수가 값을 돌려주는지 확인하세요.' : `${m[1]}은(는) \`[ ]\`로 꺼낼 수 없어요.`],
  [/TypeError: '(.+?)' object does not support item assignment/, (m) => `${m[1]}은(는) 한 번 만들면 원소를 바꿀 수 없어요(불변). 리스트로 바꿔 쓰세요.`],
  [/TypeError: '(.+?)' object is not callable/, (m) => `${m[1]} 값을 함수처럼 \`( )\`로 불렀어요. 변수 이름이 함수 이름(예: list, str, sum)을 덮어쓰지 않았는지 보세요.`],
  [/TypeError: '(.+?)' object is not iterable/, (m) => `${m[1]}은(는) for로 하나씩 꺼낼 수 없어요. 숫자라면 \`range()\`를 쓰세요.`],
  [/TypeError: (.+?)\(\) missing (\d+) required positional argument/, (m) => `함수 ${m[1]}()에 넘겨야 할 값이 ${m[2]}개 모자라요.`],
  [/TypeError: (.+?)\(\) takes (\d+) positional arguments? but (\d+)/, (m) => `함수 ${m[1]}()는 값을 ${m[2]}개 받는데 ${m[3]}개를 넘겼어요.`],
  [/ValueError: invalid literal for int\(\) with base 10: (.+)/, (m) => `${m[1]}은(는) 정수로 바꿀 수 없어요. 공백이나 소수점이 섞였는지, \`split()\`을 했는지 확인하세요.`],
  [/ValueError: could not convert string to float: (.+)/, (m) => `${m[1]}은(는) 실수로 바꿀 수 없어요.`],
  [/ValueError: not enough values to unpack \(expected (\d+), got (\d+)\)/, (m) => `${m[1]}개로 나눠 담으려 했는데 값이 ${m[2]}개뿐이에요. 입력 형식을 확인하세요.`],
  [/ValueError: too many values to unpack \(expected (\d+)/, (m) => `${m[1]}개로 나눠 담으려 했는데 값이 더 많아요. 입력 형식을 확인하세요.`],
  // ---- 범위/키 ----
  [/IndexError: (list|string|tuple) index out of range/, (m) => `${m[1] === 'string' ? '문자열' : m[1] === 'list' ? '리스트' : '튜플'}에 없는 번호를 꺼냈어요. 번호는 0부터 길이-1까지예요.`],
  [/IndexError: pop from empty list/, () => '빈 리스트에서 꺼내려 했어요.'],
  [/KeyError: (.+)/, (m) => `딕셔너리에 키 ${m[1]}가 없어요. \`get(키, 기본값)\`이나 \`in\`으로 먼저 확인하세요.`],
  [/AttributeError: '(.+?)' object has no attribute '(.+?)'/, (m) => `${m[1]}에는 ${q(m[2])}라는 기능이 없어요.${m[1] === 'set' && m[2] === 'append' ? ' 집합은 `add`를 써요.' : m[1] === 'NoneType' ? ' 값이 None이 아닌지 확인하세요.' : ''}`],
  [/ZeroDivisionError/, () => '0으로 나눴어요. 나누는 수가 0이 될 수 있는지 확인하세요.'],
  [/RecursionError/, () => '함수가 자기 자신을 끝없이 불렀어요. 멈추는 조건(기저 사례)을 확인하세요.'],
  [/EOFError/, () => '입력을 더 읽으려 했지만 남은 입력이 없어요. `input()` 횟수를 확인하세요.'],
  [/ModuleNotFoundError: No module named '(.+?)'/, (m) => `${q(m[1])} 모듈은 이 서고에서 쓸 수 없어요.`],
];

export function explainError(err: string): FriendlyError {
  const lines = err.trim().split('\n');
  const raw = lines[lines.length - 1].trim();
  const type = raw.split(':')[0];
  const nums = [...err.matchAll(/File "<주문서>", line (\d+)/g)].map((m) => Number(m[1]));
  const line = nums.length ? nums[nums.length - 1] : undefined;
  for (const [re, fn] of RULES) {
    const m = raw.match(re);
    if (m) return { line, type, text: fn(m), raw };
  }
  return { line, type, text: '주문이 도중에 멈췄어요.', raw };
}

/** 수정구슬에 보여 줄 짧은 설명 */
export function friendlyText(err: string): string {
  if (err.startsWith('시간 초과')) return err;
  const f = explainError(err);
  return `${f.line ? `${f.line}번 줄: ` : ''}${f.text.replace(/`/g, '')}\n  └ ${f.raw}`;
}
