// Electron 메인 프로세스: dist/ 폴더를 app:// 주소로 열어 데스크톱 창에서 게임을 실행한다.
// file:// 대신 app:// 을 쓰는 이유: Pyodide가 fetch로 wasm 파일을 읽어야 하기 때문.
const { app, BrowserWindow, protocol, net } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

const MIME = { '.wasm': 'application/wasm', '.mjs': 'text/javascript', '.js': 'text/javascript' };

app.whenReady().then(() => {
  protocol.handle('app', async (request) => {
    let pathname = decodeURIComponent(new URL(request.url).pathname);
    if (pathname === '/' || pathname === '') pathname = '/index.html';
    const file = path.normalize(path.join(DIST, pathname));
    if (!file.startsWith(DIST)) return new Response('forbidden', { status: 403 });
    const res = await net.fetch(pathToFileURL(file).toString());
    const type = MIME[path.extname(file)];
    if (!type) return res;
    return new Response(res.body, { status: res.status, headers: { 'content-type': type } });
  });

  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0b0a1f',
    autoHideMenuBar: true,
    title: '아스트라 서고',
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.loadURL('app://bundle/index.html');
});

app.on('window-all-closed', () => app.quit());
