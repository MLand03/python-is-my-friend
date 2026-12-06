# 아스트라 서고 (python-is-my-friend)

파이썬을 주문처럼 시전하며 배우는 학습 게임. 빈칸 채우기 → 결과 예측 → 블럭 작성 → 전체 작성 → 디버깅 순서로 실력을 쌓는다.
기획서: [docs/DESIGN.md](docs/DESIGN.md)

## 실행 방법 (Windows / macOS 공통)

처음 한 번만 [Node.js LTS](https://nodejs.org/)를 설치한다. 그 다음 저장소 폴더에서:

```bash
npm install        # 필요한 라이브러리 내려받기 (처음 한 번, 또는 package.json이 바뀌었을 때)
npm run dev        # 웹으로 실행 → 터미널에 나오는 http://localhost:5173 을 브라우저로 연다
npm run app        # 데스크톱 창(Electron)으로 실행
```

- 파이썬은 따로 설치하지 않아도 된다. 게임 안에 들어 있는 Pyodide(브라우저용 파이썬)가 코드를 실행한다.
- 진행도(별, 점수)는 브라우저/앱 저장소에 자동 저장된다.

## 폴더 구조

```
content/problems/   문제 JSON (chapterNN.json)
docs/DESIGN.md      게임 기획서
electron/main.cjs   데스크톱 앱 창
src/grader/         파이썬 채점 엔진 (Web Worker + Pyodide, 무한 반복 시 3초 후 중단)
src/screens/        타이틀, 별자리 맵, 스테이지, 결과 화면
src/style.css       신비로운 밤하늘 테마
```

## 문제 추가하기

`content/problems/chapterNN.json` 파일을 새로 만들면 자동으로 탑의 새 층(챕터)이 된다. 형식은 기존 파일을 그대로 따르고, 설명은 기획서 7절 참고.

문제를 넣은 뒤에는 꼭 검증기를 돌린다. 모든 모범 답안을 실제 파이썬(Pyodide)으로 채점해서 정답이 틀린 문제를 잡아 준다.

```bash
npm run check:content   # 문제 데이터 검증
npm test                # 문제 검증 + 타입 검사 + 빌드 (PR마다 GitHub Actions에서도 자동 실행)
```

검사 항목: id 중복과 필수 필드, 빈칸 문제의 답안이 빈칸만 채운 코드인지, 결과 예측 문제의 정답이 실제 출력과 같은지(보기 포함),
디버깅 문제의 원래 코드가 정말 테스트에 실패하는지와 고친 줄이 `bugLines`와 같은지.

## 웹 배포 (Vercel)

`vercel.json`에 빌드 설정이 들어 있어서, Vercel에 저장소를 연결하면 별도 설정 없이 `npm run build` → `dist/`가 배포된다.
Production 주소에는 **main 브랜치**가 배포되므로, 작업 브랜치는 PR을 머지해야 반영된다 (PR마다 Preview 주소는 따로 생긴다).
