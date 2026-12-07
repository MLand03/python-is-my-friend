// 주문 사전: 파이썬 내장 함수에 마우스를 올리면 서고 말투의 짧은 설명이 뜬다
export const LEXICON: Record<string, [string, string]> = {
  print: ['print(값, …)', '값을 수정구슬(화면)에 띄워요. 여러 개는 띄어쓰기로 이어져요.'],
  input: ['input()', '견습생에게 한 줄을 받아 문자열로 돌려줘요.'],
  len: ['len(모음)', '문자열·리스트 같은 모음에 든 것의 개수를 세어요.'],
  range: ['range(시작, 끝, 걸음)', '시작부터 끝 바로 앞까지 수를 차례로 내놓아요. 끝은 밟지 않아요.'],
  int: ['int(값)', '값을 정수로 바꿔요. "42" → 42, 3.9 → 3 (버림).'],
  float: ['float(값)', '값을 실수(소수)로 바꿔요.'],
  str: ['str(값)', '값을 문자열로 바꿔요. 42 → "42".'],
  bool: ['bool(값)', '값이 참인지 거짓인지 따져요. 0, "", [] 는 거짓.'],
  list: ['list(모음)', '모음을 새 리스트로 옮겨 담아요.'],
  dict: ['dict()', '이름표(키)와 값을 짝지어 담는 사전을 만들어요.'],
  set: ['set(모음)', '중복 없이 담는 주머니를 만들어요. 순서는 없어요.'],
  tuple: ['tuple(모음)', '바꿀 수 없는 묶음을 만들어요.'],
  sum: ['sum(모음)', '모음에 든 수를 모두 더해요.'],
  max: ['max(모음)', '가장 큰 것을 골라요.'],
  min: ['min(모음)', '가장 작은 것을 골라요.'],
  abs: ['abs(수)', '부호를 떼고 크기만 남겨요. -3 → 3.'],
  round: ['round(수, 자리)', '반올림해요. 딱 반(.5)이면 짝수 쪽으로 가요.'],
  sorted: ['sorted(모음, key=, reverse=)', '정렬한 새 리스트를 돌려줘요. 원본은 그대로.'],
  reversed: ['reversed(모음)', '거꾸로 도는 순서를 내놓아요.'],
  enumerate: ['enumerate(모음, 시작)', '(번호, 값) 짝을 차례로 내놓아요.'],
  zip: ['zip(모음1, 모음2, …)', '여러 모음을 같은 자리끼리 짝지어요. 짧은 쪽에서 멈춰요.'],
  map: ['map(함수, 모음)', '모음의 모든 값에 함수를 걸어요.'],
  filter: ['filter(함수, 모음)', '함수가 참이라 답한 값만 걸러 내요.'],
  type: ['type(값)', '값의 자료형을 알려 줘요. type(3) → int.'],
  isinstance: ['isinstance(값, 형)', '값이 그 자료형인지 참/거짓으로 답해요.'],
  any: ['any(모음)', '하나라도 참이면 True.'],
  all: ['all(모음)', '모두 참이어야 True. 빈 모음이면 True.'],
  ord: ['ord(글자)', '글자의 번호(유니코드)를 알려 줘요. ord("A") → 65.'],
  chr: ['chr(번호)', '번호에 해당하는 글자를 돌려줘요. chr(65) → "A".'],
  divmod: ['divmod(a, b)', '(몫, 나머지)를 한 번에 돌려줘요.'],
  pow: ['pow(밑, 지수, 나눌수)', '거듭제곱. 세 번째 값을 주면 그 나머지만.'],
  append: ['리스트.append(값)', '리스트 맨 끝에 값을 하나 붙여요.'],
  split: ['문자열.split(구분자)', '문자열을 잘라 리스트로 만들어요. 비우면 공백 기준.'],
  join: ['구분자.join(모음)', '문자열 모음을 구분자로 이어 붙여요.'],
  strip: ['문자열.strip()', '양 끝의 공백·줄바꿈을 털어 내요.'],
  replace: ['문자열.replace(옛것, 새것)', '옛것을 모두 새것으로 바꾼 새 문자열.'],
  upper: ['문자열.upper()', '모두 대문자로.'],
  lower: ['문자열.lower()', '모두 소문자로.'],
  items: ['사전.items()', '(키, 값) 짝을 차례로 내놓아요.'],
  keys: ['사전.keys()', '키들을 내놓아요.'],
  values: ['사전.values()', '값들을 내놓아요.'],
  get: ['사전.get(키, 기본값)', '키가 없으면 오류 대신 기본값을 돌려줘요.'],
  pop: ['모음.pop(자리)', '꺼내면서 지워요. 비우면 맨 끝.'],
  count: ['모음.count(값)', '값이 몇 번 들어 있는지 세어요.'],
  index: ['모음.index(값)', '값이 처음 나오는 자리 번호.'],
  format: ['문자열.format(…)', '{} 자리에 값을 끼워 넣어요. f"…"와 같은 일.'],
};

// 키워드 룬: 주문서에 이 낱말을 쓰면 이름표가 떠오른다 [이름표, 빛깔]
export const RUNES: Record<string, [string, string]> = {
  def: ['✦ 주문 정의', '#f3d27a'],
  return: ['⤴ 되돌림', '#f3d27a'],
  for: ['↻ 순환', '#7fe9ef'],
  while: ['∞ 지속', '#7fe9ef'],
  if: ['◇ 갈림길', '#c9a7ff'],
  elif: ['◇ 또 다른 길', '#c9a7ff'],
  else: ['◆ 남은 길', '#c9a7ff'],
  import: ['📜 소환', '#9fe39a'],
  class: ['⌂ 설계도', '#ffb38a'],
  lambda: ['λ 순간 주문', '#f3d27a'],
  try: ['🛡 보호막', '#ff9fb8'],
  except: ['🛡 받아내기', '#ff9fb8'],
  with: ['⟡ 결계', '#9fe39a'],
  yield: ['✧ 흘려보냄', '#f3d27a'],
};

/** 코드 조각들에 나온 내장 함수·키워드 가운데 사전에 있는 것을 처음 나온 순서대로 (최대 max개) */
export function spellsIn(sources: string[], max = 12): string[] {
  const seen = new Set<string>();
  for (const src of sources) {
    for (const m of src.matchAll(/\b[a-zA-Z_]\w*\b/g)) {
      if (seen.size >= max) return [...seen];
      if (LEXICON[m[0]] || RUNES[m[0]]) seen.add(m[0]);
    }
  }
  return [...seen];
}
