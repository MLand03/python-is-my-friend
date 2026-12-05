import { Grader } from './grader';

// 앱 전체에서 하나만 쓰는 파이썬 엔진. 타이틀 화면에서 미리 불러온다.
export const grader = new Grader();
grader.ready.catch((err) => console.error('Pyodide 로딩 실패', err));
