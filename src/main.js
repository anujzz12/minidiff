const { app, BrowserWindow, ipcMain, shell, clipboard, Menu, screen, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { ElectronBlocker } = require('@ghostery/adblocker-electron');
const { runHighlight } = require('./syntax');


const SITE_URL = process.env.MINIDIFF_URL || 'https://www.diffchecker.com/';
const APP_ID = 'com.anujzz12.minidiff';
const FALLBACK_BG = '#f8faf9';

function isInternal(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'file:') return true;
    return (
      u.protocol === 'https:' &&
      (u.hostname === 'diffchecker.com' || u.hostname.endsWith('.diffchecker.com'))
    );
  } catch {
    return false;
  }
}

const stateFile = path.join(app.getPath('userData'), 'window-state.json');

function loadState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    const b = s.bounds;
    const visible =
      b &&
      screen.getAllDisplays().some((d) => {
        const a = d.workArea;
        return b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y;
      });
    return visible ? s : { pinned: !!s.pinned, maximized: false };
  } catch {
    return {};
  }
}

function saveState(win) {
  try {
    fs.writeFileSync(
      stateFile,
      JSON.stringify({
        bounds: win.getNormalBounds(),
        maximized: win.isMaximized(),
        pinned: win.isAlwaysOnTop(),
      })
    );
  } catch {}
}



const ADBLOCK_CACHE = path.join(app.getPath('userData'), 'adblock-engine.bin');
const ADBLOCK_MAX_AGE = 7 * 24 * 60 * 60 * 1000; //week

async function enableAdblock() {
  try {
    try {
      if (Date.now() - fs.statSync(ADBLOCK_CACHE).mtimeMs > ADBLOCK_MAX_AGE) fs.unlinkSync(ADBLOCK_CACHE);
    } catch {}

    const blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, {
      path: ADBLOCK_CACHE,
      read: fs.promises.readFile,
      write: fs.promises.writeFile,
    });
    blocker.enableBlockingInSession(session.defaultSession);
  } catch (err) {
    console.error('adblock disabled:', err.message);
  }
}



// Ctrl+Shift+D copies dom skeleton for debugging purpose

function domSkeleton() {
  const out = [];
  const SKIP = new Set(['SVG', 'SCRIPT', 'STYLE', 'PATH', 'LINK', 'NOSCRIPT']);
  const label = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = (el.getAttribute('class') || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 8)
      .map((c) => c.slice(0, 120));
    if (cls.length) s += '.' + cls.join('.');
    const t = el.getAttribute('data-testid');
    if (t) s += '[data-testid=' + t + ']';
    const r = el.getBoundingClientRect();
    return s + '  ' + Math.round(r.width) + 'x' + Math.round(r.height);
  };
  const walk = (el, depth) => {
    if (out.length > 700 || depth > 16 || SKIP.has(el.tagName.toUpperCase())) return;
    if (getComputedStyle(el).display === 'none') return;
    out.push('  '.repeat(depth) + label(el));
    if (el.children.length > 14) {
      out.push('  '.repeat(depth + 1) + '... ' + el.children.length + ' children (skipped)');
      return;
    }
    for (const ch of el.children) walk(ch, depth + 1);
  };
  walk(document.body, 0);
  return out.join('\n');
}






function createWindow() {
  const state = loadState();
  const css = fs.readFileSync(path.join(__dirname, 'inject.css'), 'utf8');
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');

  const win = new BrowserWindow({
    width: state.bounds?.width ?? 1180,
    height: state.bounds?.height ?? 760,
    x: state.bounds?.x,
    y: state.bounds?.y,
    minWidth: 640,
    minHeight: 420,
    show: false,
    frame: false, // FRAMELESS!! LETS GO BABY😍😍
    title: app.name,
    backgroundColor: FALLBACK_BG,
    ...(fs.existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  const wc = win.webContents;
  let shown = false;

  if (state.pinned) win.setAlwaysOnTop(true);
  win.on('page-title-updated', (e) => e.preventDefault());
  win.on('maximize', () => wc.send('win:maximized', true));
  win.on('unmaximize', () => wc.send('win:maximized', false));

  const reveal = () => {
    if (shown) return;
    shown = true;
    if (state.maximized) win.maximize();
    win.show();
  };


  wc.on('dom-ready', async () => {
    try {
      await wc.insertCSS(css);
    } catch {}
    reveal();
  });


  wc.on('did-fail-load', (_e, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; 
    win.loadFile(path.join(__dirname, 'offline.html'));
  });

// other links opn in nativ browserr
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => {
    if (!isInternal(url)) {
      e.preventDefault();
      if (/^https?:/i.test(url)) shell.openExternal(url);
    }
  });

  // shotcuts
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const ctrl = input.control || input.meta;
    const k = input.key.toLowerCase();

    if (ctrl && input.shift && k === 'i') {
      wc.toggleDevTools();
    } else if (ctrl && input.shift && k === 'd') {
      wc.executeJavaScript('(' + domSkeleton.toString() + ')()').then((txt) => clipboard.writeText(txt));
    } else if ((ctrl && k === 'r') || k === 'f5') {
      wc.reload();
    } else if (ctrl && (k === '=' || k === '+')) {
      wc.setZoomLevel(wc.getZoomLevel() + 0.5);
    } else if (ctrl && k === '-') {
      wc.setZoomLevel(wc.getZoomLevel() - 0.5);
    } else if (ctrl && k === '0') {
      wc.setZoomLevel(0);
    } else {
      return;
    }
    e.preventDefault();
  });

  win.on('close', () => saveState(win));

  win.loadURL(SITE_URL);
  return win;
}






ipcMain.on('chrome:bg', (event, rgb) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || win.isDestroyed()) return;
  if (!rgb || ![rgb.r, rgb.g, rgb.b].every(Number.isFinite)) return;
  win.setBackgroundColor('#' + [rgb.r, rgb.g, rgb.b].map((v) => v.toString(16).padStart(2, '0')).join(''));
});

// window controls for custom title bar
const winFrom = (e) => BrowserWindow.fromWebContents(e.sender);
ipcMain.on('win:minimize', (e) => winFrom(e)?.minimize());
ipcMain.on('win:toggle-maximize', (e) => {
  const w = winFrom(e);
  if (w) (w.isMaximized() ? w.unmaximize() : w.maximize());
});
ipcMain.on('win:close', (e) => winFrom(e)?.close());
ipcMain.handle('win:is-maximized', (e) => winFrom(e)?.isMaximized() ?? false);
ipcMain.handle('win:is-pinned', (e) => winFrom(e)?.isAlwaysOnTop() ?? false);
ipcMain.handle('win:toggle-pin', (e) => {
  const w = winFrom(e);
  if (!w) return false;
  w.setAlwaysOnTop(!w.isAlwaysOnTop());
  return w.isAlwaysOnTop();
});




ipcMain.handle('hl:run', async (_e, req) => {
  try {
    if (!req || !Array.isArray(req.texts) || !req.texts.every((t) => typeof t === 'string')) {
      return { lang: null, results: [] };
    }
    return await runHighlight(req.texts, typeof req.lang === 'string' ? req.lang : 'auto');
  } catch (err) {
    console.error('highlight failed:', err.message);
    return { lang: null, results: (req?.texts || []).map(() => []) };
  }
});




if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    app.setAppUserModelId(APP_ID); // taskbar icon/grouping
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
