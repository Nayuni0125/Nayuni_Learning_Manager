const { app, BrowserWindow, ipcMain, shell, Menu, dialog, protocol } = require('electron');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const storageCore = require('./storage-core');
const imageStore = require('./image-store');

// 이미지 파일을 화면에서 <img src="nayuni-img://img/..."> 로 바로 보여주기 위한 전용 주소 체계.
// app.ready 이전에 등록해야 합니다.
protocol.registerSchemesAsPrivileged([
  { scheme: imageStore.SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

// Large image-heavy learning databases need a larger V8 heap than Electron's default.
// This sets a ceiling, not an eager allocation; actual use grows as needed.
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096');

// Keep the v1.10.4 user-data folder unchanged even though the visible app name is Korean.
// This prevents an update from appearing to lose the user's existing students, scores, and PDFs.
app.setPath('userData', path.join(app.getPath('appData'), 'Nayuni Learning Manager'));

const STORE_KEY = 'wrongNoteData';
let dataDir, dataFile, compressedFile, backupDir, bookPdfDir, imageDir;
let lastSnapshotDate = '';
let storageReadBlocked = false;

function ensureStorage() {
  dataDir = path.join(app.getPath('userData'), 'data');
  backupDir = path.join(dataDir, 'automatic-backups');
  dataFile = path.join(dataDir, 'wrongNoteData.json');
  compressedFile = path.join(dataDir, 'wrongNoteData.json.gz');
  bookPdfDir = path.join(dataDir, 'book-pdfs');
  imageDir = path.join(dataDir, 'images');
  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(bookPdfDir, { recursive: true });
  fs.mkdirSync(imageDir, { recursive: true });

  // 첫 실행에만 동봉된 기본 데이터 구조를 초기 파일로 복사합니다.
  // 기존 사용자 데이터가 있으면 절대 덮어쓰지 않습니다.
  if (!fs.existsSync(dataFile) && !fs.existsSync(compressedFile)) {
    const bundled = path.join(__dirname, 'initial-data.json');
    if (fs.existsSync(bundled)) {
      const raw = fs.readFileSync(bundled, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.students) || !Array.isArray(parsed.books) ||
          !Array.isArray(parsed.wrongs) || !Array.isArray(parsed.problems)) {
        throw new Error('초기 데이터 구조가 올바르지 않습니다.');
      }
      const temp = `${dataFile}.first-run.tmp`;
      fs.writeFileSync(temp, raw, 'utf8');
      fs.renameSync(temp, dataFile);
      // app.asar 안의 파일은 일반 파일처럼 copyFileSync로 복사할 수 없는 환경이 있어
      // 읽어 둔 원문을 사용자 데이터 폴더에 직접 기록합니다.
      fs.writeFileSync(path.join(backupDir, 'initial-import.json'), raw, 'utf8');
    } else {
      throw new Error('설치 패키지에서 initial-data.json을 찾지 못했습니다.');
    }
  }
}

function readStoredValue(key) {
  if (key !== STORE_KEY) return null;
  try {
    let value = storageCore.readStore(compressedFile, dataFile);
    storageReadBlocked = false;
    // 1.16 이하 데이터(이미지가 JSON 안에 통째로 들어 있음)는 첫 실행 때 이미지를 파일로 옮깁니다.
    // 실패해도 원본 데이터는 그대로 사용하므로 데이터가 사라지지 않습니다.
    try {
      const result = imageStore.migrateStoreImages(value, { compressedFile, legacyFile: dataFile, backupDir, imageDir, storageCore });
      if (result.migrated) console.log(`[이미지 이전] ${result.converted}개 참조, 고유 이미지 ${result.uniqueImages}개 → images 폴더`);
      value = result.value;
    } catch (migrationError) {
      console.error('[이미지 이전 실패 - 기존 방식으로 계속]', migrationError);
    }
    return value;
  } catch (error) {
    storageReadBlocked = true;
    dialog.showErrorBox('데이터 읽기 오류', `저장된 데이터를 읽지 못했습니다.\n${error.message}\n\n데이터 손실을 막기 위해 읽기 오류가 해결될 때까지 자동 저장을 차단합니다.`);
    return null;
  }
}

function createDailySnapshot() {
  if (!fs.existsSync(compressedFile) && !fs.existsSync(dataFile)) return;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  if (lastSnapshotDate === today) return;
  const snapshot = path.join(backupDir, `wrongNoteData_${today}.json.gz`);
  if (!fs.existsSync(snapshot)) {
    // Create a valid snapshot from the active store, or recover from the legacy JSON
    // if the compressed store is damaged. Never snapshot corrupt bytes.
    const created = storageCore.createValidatedSnapshot(snapshot, compressedFile, dataFile);
    if (!created) throw new Error('저장 전 자동 백업을 만들지 못했습니다. 안전을 위해 새 저장을 중단했습니다.');
  }
  lastSnapshotDate = today;
  const snapshots = fs.readdirSync(backupDir)
    .filter(name => /^wrongNoteData_\d{4}-\d{2}-\d{2}\.json(?:\.gz)?$/.test(name)).sort();
  for (const old of snapshots.slice(0, Math.max(0, snapshots.length - 30))) {
    fs.rmSync(path.join(backupDir, old), { force: true });
  }
}

function writeStoredValue(key, value) {
  if (key !== STORE_KEY || typeof value !== 'string') return { ok: false, error: '허용되지 않은 저장 요청입니다.' };
  if (storageReadBlocked) return { ok: false, error: '기존 저장 데이터를 읽는 데 실패해 저장을 차단했습니다. 데이터 폴더의 원본 또는 백업을 복구한 뒤 프로그램을 다시 실행해 주세요.' };
  try {
    createDailySnapshot();
    return storageCore.writeCompressedStore(compressedFile, value);
  } catch (error) {
    try { fs.rmSync(`${compressedFile}.tmp`, { force: true }); } catch {}
    return { ok: false, error: error.message };
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 940, minWidth: 980, minHeight: 700, show: false,
    autoHideMenuBar: false, backgroundColor: '#f4f6fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  try { ensureStorage(); }
  catch (error) {
    dialog.showErrorBox('초기 데이터 준비 실패', `데이터 파일을 준비하지 못했습니다. 원본 백업은 변경하지 않았습니다.\n${error.message}`);
    app.quit(); return;
  }
  protocol.handle(imageStore.SCHEME, async (request) => {
    try {
      const url = new URL(request.url);
      const name = decodeURIComponent(url.pathname.replace(/^\//, ''));
      const file = imageStore.resolveImageFile(imageDir, name);
      if (!file) return new Response('bad request', { status: 400 });
      const data = await fs.promises.readFile(file);
      return new Response(data, { headers: { 'content-type': imageStore.mimeFromName(name), 'cache-control': 'private, max-age=31536000, immutable' } });
    } catch (_) {
      return new Response('not found', { status: 404 });
    }
  });
  ipcMain.on('store:snapshot', (event, label) => {
    try {
      const safe = String(label || 'manual').replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'manual';
      if (!fs.existsSync(compressedFile)) { event.returnValue = { ok: false, error: '저장 파일을 찾지 못했습니다.' }; return; }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const dest = path.join(backupDir, `wrongNoteData_${safe}_${stamp}.json.gz`);
      fs.copyFileSync(compressedFile, dest);
      try { storageCore.validateStore(zlib.gunzipSync(fs.readFileSync(dest)).toString('utf8')); }
      catch (checkError) { fs.rmSync(dest, { force: true }); throw checkError; }
      event.returnValue = { ok: true, file: path.basename(dest) };
    } catch (error) {
      console.error('store:snapshot 실패', error);
      event.returnValue = { ok: false, error: String(error && error.message || error) };
    }
  });
  ipcMain.on('image:put', (event, dataUrl) => {
    try { event.returnValue = imageStore.putDataUrl(imageDir, dataUrl); }
    catch (error) { console.error('image:put 실패', error); event.returnValue = null; }
  });
  ipcMain.on('store:get', (event, key) => { event.returnValue = readStoredValue(key); });
  ipcMain.on('store:set', (event, key, value) => { event.returnValue = writeStoredValue(key, value); });
  ipcMain.handle('backup:save', async (_event, payload) => { try { const result=await dialog.showSaveDialog({title:'백업 파일 저장',defaultPath:'나유니_학습관리_백업.json',filters:[{name:'JSON 백업 파일',extensions:['json']}]}); if(result.canceled||!result.filePath)return {canceled:true}; const parsed=JSON.parse(payload); if(!parsed||!Array.isArray(parsed.students)||!Array.isArray(parsed.books)||!Array.isArray(parsed.wrongs)) throw new Error('백업 데이터 형식이 올바르지 않습니다.'); const written=imageStore.writeInlinedBackup(result.filePath,payload,imageDir); return {ok:true,missing:written.missing,inlined:written.inlined}; } catch(error){return {ok:false,error:error.message};} });
  ipcMain.handle('book-pdf:choose', async (_event, bookId) => {
    const result = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'PDF 문서', extensions: ['pdf'] }] });
    if (result.canceled || !result.filePaths?.[0]) return { canceled: true };
    const source = result.filePaths[0];
    const ext = path.extname(source).toLowerCase();
    if (ext !== '.pdf') return { ok: false, error: 'PDF 파일만 등록할 수 있습니다.' };
    const safeId = String(bookId || 'book').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
    const targetName = `${safeId}_${Date.now()}.pdf`;
    fs.copyFileSync(source, path.join(bookPdfDir, targetName));
    return { ok: true, relativePath: path.join('book-pdfs', targetName), name: path.basename(source) };
  });
  ipcMain.handle('book-pdf:read', async (_event, relativePath) => {
    const candidate = path.resolve(dataDir, String(relativePath || ''));
    const allowed = path.resolve(bookPdfDir) + path.sep;
    if (!candidate.startsWith(allowed) || path.extname(candidate).toLowerCase() !== '.pdf' || !fs.existsSync(candidate)) throw new Error('PDF 경로가 올바르지 않거나 파일을 찾을 수 없습니다.');
    return Array.from(fs.readFileSync(candidate));
  });
  const menu = Menu.buildFromTemplate([
    { label: '파일', submenu: [
      { label: '데이터 폴더 열기', click: () => shell.openPath(dataDir) },
      { label: '자동 백업 폴더 열기', click: () => shell.openPath(backupDir) },
      { label: '이미지 폴더 열기', click: () => shell.openPath(imageDir) },
      { type: 'separator' }, { role: 'quit', label: '프로그램 종료' }
    ]},
    { label: '도움말', submenu: [
      { label: '자동 저장 및 백업 안내', click: () => dialog.showMessageBox({
        type: 'info', title: '자동 저장 및 백업 안내',
        message: '학생·교재·문제·오답 정보는 변경할 때마다 이 컴퓨터에 자동 저장됩니다.\n\n현재 데이터는 이 컴퓨터에 저장됩니다.\n\n매일 첫 저장 전에 데이터 사본을 만들고 최근 30일분의 자동 백업을 보관합니다. 최초 데이터 구조 파일도 별도로 보관합니다.\n\n파일 > 데이터 폴더 열기에서 저장 파일을 확인할 수 있습니다. PC 고장에 대비해 백업 저장 기능으로 외부 저장장치에도 보관해 주세요.'
      }) }
    ]}
  ]);
  Menu.setApplicationMenu(menu);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });