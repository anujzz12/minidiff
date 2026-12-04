const { ipcRenderer } = require('electron');


const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
// dc debug
const debug = (...a) => { if (store.get('dc-debug')) console.log('[dc]', ...a); };





const ICONS = {
  min: '<svg viewBox="0 0 12 12"><path d="M2 6h8"/></svg>',
  max: '<svg viewBox="0 0 12 12"><rect x="2.5" y="2.5" width="7" height="7" rx="1"/></svg>',
  restore:
    '<svg viewBox="0 0 12 12"><rect x="2.5" y="4" width="5.5" height="5.5" rx="1"/><path d="M4 4V3.5a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1V7a1 1 0 0 1-1 1H8"/></svg>',
  close: '<svg viewBox="0 0 12 12"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>',
  pin: '<svg viewBox="0 0 12 12"><circle cx="6" cy="4.2" r="2.4"/><path d="M6 6.6v4.2"/></svg>',
};



const LANGS = [
  ['javascript', 'JavaScript'], ['typescript', 'TypeScript'], ['json', 'JSON'], ['python', 'Python'],
  ['java', 'Java'], ['c', 'C'], ['cpp', 'C++'], ['csharp', 'C#'], ['go', 'Go'], ['rust', 'Rust'],
  ['php', 'PHP'], ['ruby', 'Ruby'], ['swift', 'Swift'], ['kotlin', 'Kotlin'], ['bash', 'Shell'],
  ['powershell', 'PowerShell'], ['sql', 'SQL'], ['css', 'CSS'], ['scss', 'SCSS'], ['xml', 'HTML / XML'],
  ['yaml', 'YAML'], ['markdown', 'Markdown'], ['ini', 'INI / TOML'], ['dockerfile', 'Dockerfile'],
  ['lua', 'Lua'], ['dart', 'Dart'],
];
const LANG_LABEL = Object.fromEntries(LANGS);

let bar, maxBtn, themeBtn, pinBtn, langSel, autoOpt;
let isMax = false;
let isPinned = false;
let lastThemeIcon = '';

ipcRenderer.on('win:maximized', (_e, v) => {
  isMax = v;
  renderMax();
});

function renderMax() {
  if (!maxBtn) return;
  maxBtn.innerHTML = isMax ? ICONS.restore : ICONS.max;
  maxBtn.title = isMax ? 'Restore' : 'Maximize';
}

function renderPin() {
  if (!pinBtn) return;
  pinBtn.classList.toggle('on', isPinned);
  pinBtn.title = isPinned ? 'Unpin from top' : 'Keep on top';
}


function siteThemeButton() {
  const nav = document.querySelector('nav[class*="nav_nav__"]');
  if (!nav) return null;
  return (
    [...nav.querySelectorAll('button')].find(
      (b) => b.querySelector('svg') && !b.textContent.trim() && !b.getAttribute('aria-label')
    ) || null
  );
}



function syncTheme() {
  if (!themeBtn) return;
  const src = siteThemeButton();
  themeBtn.hidden = !src;
  const svg = src && src.querySelector('svg');
  if (svg && svg.outerHTML !== lastThemeIcon) {
    lastThemeIcon = svg.outerHTML;
    themeBtn.innerHTML = lastThemeIcon;
  }
}

function setDetected(id) {
  if (!autoOpt) return;
  const label = id ? 'Auto · ' + (LANG_LABEL[id] || id) : 'Auto';
  if (autoOpt.textContent !== label) autoOpt.textContent = label;
}

function buildTitlebar() {
  if (document.getElementById('dc-titlebar')) return;
  bar = document.createElement('div');
  bar.id = 'dc-titlebar'; // from inject.css
  const root = bar.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { color-scheme: light; }
      .row { display:flex; justify-content:flex-end; align-items:stretch; height:100%; color:var(--dc-fg,#1f2937); }
      button, select { -webkit-app-region:no-drag; appearance:none; border:0; background:transparent; color:inherit;
        padding:0; cursor:default; opacity:.65; transition:background-color .12s, opacity .12s; outline:none; }
      button { width:38px; display:flex; align-items:center; justify-content:center; }
      select { font:11px/1 system-ui, sans-serif; padding:0 10px; field-sizing:content; max-width:170px; text-align:center; }
      button:hover, select:hover { opacity:1; background:rgba(127,127,127,.2); }
      button.on { opacity:1; }
      button.on circle { fill:currentColor; }
      button.close:hover { background:#e81123; color:#fff; }
      [hidden] { display:none !important; }
      svg { width:12px; height:12px; fill:none; stroke:currentColor; stroke-width:1.2; stroke-linecap:round; stroke-linejoin:round; }
      .theme svg { width:14px !important; height:14px !important; stroke-width:1.5; }
    </style>
    <div class="row">
      <select class="lang" title="Syntax highlighting">
        <option value="auto">Auto</option>
        <option value="off">Off</option>
        ${LANGS.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
      </select>
      <button class="pin"></button>
      <button class="theme" title="Toggle theme" hidden></button>
      <button class="min" title="Minimize">${ICONS.min}</button>
      <button class="max"></button>
      <button class="close" title="Close">${ICONS.close}</button>
    </div>`;

  langSel = root.querySelector('.lang');
  autoOpt = langSel.querySelector('option[value="auto"]');
  pinBtn = root.querySelector('.pin');
  themeBtn = root.querySelector('.theme');
  maxBtn = root.querySelector('.max');
  pinBtn.innerHTML = ICONS.pin;

  langSel.value = LANG_LABEL[hlMode] || hlMode === 'off' ? hlMode : 'auto';
  langSel.onchange = () => {
    hlMode = langSel.value;
    store.set('dc-lang', hlMode);
    if (hlMode !== 'auto') setDetected(null);
    scheduleHighlight(0);
  };
  pinBtn.onclick = async () => {
    isPinned = await ipcRenderer.invoke('win:toggle-pin');
    renderPin();
  };
  themeBtn.onclick = () => {
    siteThemeButton()?.click(); // the site does the actual theme switch
    setTimeout(() => { syncTheme(); reportBg(); }, 80);
  };
  root.querySelector('.min').onclick = () => ipcRenderer.send('win:minimize');
  maxBtn.onclick = () => ipcRenderer.send('win:toggle-maximize');
  root.querySelector('.close').onclick = () => ipcRenderer.send('win:close');

  document.documentElement.appendChild(bar);
  renderMax();
  renderPin();
  ipcRenderer.invoke('win:is-maximized').then((v) => { isMax = v; renderMax(); });
  ipcRenderer.invoke('win:is-pinned').then((v) => { isPinned = v; renderPin(); });
  syncTheme();
  setInterval(syncTheme, 400);
}


let ctx;
function toRGB(css) {
  ctx = ctx || document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = '#000';
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { r, g, b, a };
}

function pageBackground() {
  for (const el of [document.body, document.documentElement]) {
    if (!el) continue;
    const c = toRGB(getComputedStyle(el).backgroundColor);
    if (c.a > 200) return { r: c.r, g: c.g, b: c.b };
  }
  return null;
}

let bgTimer;
function reportBg() {
  clearTimeout(bgTimer);
  bgTimer = setTimeout(() => {
    const rgb = pageBackground();
    if (!rgb) return;
    ipcRenderer.send('chrome:bg', rgb);
    const light = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255 > 0.5;
    document.documentElement.setAttribute('data-dc-theme', light ? 'light' : 'dark');
    if (bar) {
      bar.style.setProperty('--dc-fg', light ? '#1f2937' : '#e5e7eb'); // title bar icon colour
      bar.style.colorScheme = light ? 'light' : 'dark'; // native dropdown list colours
    }
  }, 60);
}

// SYNTAX HIGHLIGHTIGNG

const CATS = ['comment', 'string', 'number', 'keyword', 'type', 'function', 'attr', 'meta']; // = syntax.js
const CODE_FONT = /mono|consolas|courier|menlo|code|hack/i;
const KNOWN_LINE = '.cm-line, .view-line, .CodeMirror-line, .ace_line';
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'SELECT', 'OPTION', 'SVG', 'BUTTON']);
const MAX_CHARS = 200000;






const EXT = {
  js: 'javascript', mjs: 'javascript', cjs: 'javascript', jsx: 'javascript', ts: 'typescript',
  tsx: 'typescript', json: 'json', py: 'python', java: 'java', c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp',
  hpp: 'cpp', cs: 'csharp', go: 'go', rs: 'rust', php: 'php', rb: 'ruby', swift: 'swift', kt: 'kotlin',
  kts: 'kotlin', sh: 'bash', bash: 'bash', zsh: 'bash', ps1: 'powershell', sql: 'sql', css: 'css',
  scss: 'scss', html: 'xml', htm: 'xml', xml: 'xml', svg: 'xml', yml: 'yaml', yaml: 'yaml',
  md: 'markdown', ini: 'ini', toml: 'ini', conf: 'ini', lua: 'lua', dart: 'dart', dockerfile: 'dockerfile',
};

let hlMode = store.get('dc-lang') || 'auto';
let fileLang = null;
let hlVersion = 0;
let hlTimer;

function noteFiles(files) {
  if (!files || !files.length) return;
  for (const f of files) {
    const name = String(f.name || '').toLowerCase();
    const ext = name.includes('.') ? name.split('.').pop() : name;
    if (EXT[ext]) { fileLang = EXT[ext]; debug('file language:', fileLang, '(' + name + ')'); scheduleHighlight(300); return; }
  }
}



function collectGroups() {
  const root = document.getElementById('page') || document.body;
  if (!root) return [];

  const inlineCache = new Map();
  const isInline = (el) => {
    let v = inlineCache.get(el);
    if (v === undefined) { v = getComputedStyle(el).display === 'inline'; inlineCache.set(el, v); }
    return v;
  };

  

  const ownerOf = new Map();
  const lines = new Map();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (!p || SKIP_TAGS.has(p.tagName.toUpperCase())) continue;
    let owner = ownerOf.get(p);
    if (owner === undefined) {
      owner = p.closest(KNOWN_LINE);
      if (!owner) { owner = p; while (owner && isInline(owner)) owner = owner.parentElement; }
      ownerOf.set(p, owner || null);
    }
    if (!owner) continue;
    let line = lines.get(owner);
    if (!line) { line = { el: owner, nodes: [], text: '' }; lines.set(owner, line); }
    line.nodes.push({ node: n, start: line.text.length, len: n.nodeValue.length });
    line.text += n.nodeValue;
  }

  

  const kept = [];
  for (const line of lines.values()) {
    if (!line.text.trim() || /^\s*\d+\s*$/.test(line.text)) continue;
    const rects = line.el.getClientRects();
    if (!rects.length) continue;
    if (!line.el.matches(KNOWN_LINE) && !CODE_FONT.test(getComputedStyle(line.el).fontFamily)) continue;
    line.top = rects[0].top;
    line.left = rects[0].left;
    kept.push(line);
  }

  
  const mid = window.innerWidth * 0.45;
  const panes = [[], []];
  for (const l of kept) panes[l.left >= mid ? 1 : 0].push(l);
  return panes
    .filter((p) => p.length)
    .map((p) => {
      p.sort((a, b) => a.top - b.top || a.left - b.left);
      let text = '';
      const rows = p.map((l) => {
        const row = { start: text.length, end: text.length + l.text.length, nodes: l.nodes };
        text += l.text + '\n';
        return row;
      });
      return { text: text.slice(0, -1), rows };
    });
}



function rangesFor(pane, s, e, out) {
  const rows = pane.rows;
  let lo = 0, hi = rows.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (rows[m].end <= s) lo = m + 1; else hi = m; }
  for (let i = lo; i < rows.length && rows[i].start < e; i++) {
    const row = rows[i];
    const a = Math.max(s, row.start), b = Math.min(e, row.end);
    if (a >= b) continue;
    for (const { node, start, len } of row.nodes) {
      const ns = row.start + start, ne = ns + len;
      if (ne <= a) continue;
      if (ns >= b) break;
      const r = new Range();
      r.setStart(node, Math.max(a, ns) - ns);
      r.setEnd(node, Math.min(b, ne) - ns);
      out.push(r);
    }
  }
}

function clearHighlights() {
  if (typeof CSS === 'undefined' || !CSS.highlights) return;
  for (const c of CATS) CSS.highlights.delete('hl-' + c);
}

async function highlightPass() {
  const version = ++hlVersion;
  if (typeof Highlight === 'undefined' || typeof CSS === 'undefined' || !CSS.highlights) return;
  if (hlMode === 'off') { clearHighlights(); return; }

  const panes = collectGroups();
  const total = panes.reduce((n, p) => n + p.text.length, 0);
  if (!total) { fileLang = null; clearHighlights(); setDetected(null); debug('no code lines found'); return; }
  if (total > MAX_CHARS) { clearHighlights(); debug('too large to highlight:', total); return; }

  const requested = hlMode !== 'auto' ? hlMode : fileLang || 'auto';
  const res = await ipcRenderer.invoke('hl:run', { texts: panes.map((p) => p.text), lang: requested });
  if (version !== hlVersion) return; // a newer pass has started

  const buckets = CATS.map(() => []);
  panes.forEach((pane, i) => {
    const t = (res.results && res.results[i]) || [];
    for (let k = 0; k < t.length; k += 3) rangesFor(pane, t[k], t[k + 1], buckets[t[k + 2]]);
  });
  CATS.forEach((c, i) => {
    if (!buckets[i].length) { CSS.highlights.delete('hl-' + c); return; }
    const h = new Highlight();
    for (const r of buckets[i]) h.add(r);
    CSS.highlights.set('hl-' + c, h);
  });
  if (hlMode === 'auto') setDetected(res.lang);
  debug('panes:', panes.map((p) => p.rows.length + ' lines').join(' + '), '| language:', res.lang,
    '| ranges:', buckets.reduce((n, b) => n + b.length, 0));
}

function scheduleHighlight(delay = 150) {
  clearTimeout(hlTimer);
  hlTimer = setTimeout(highlightPass, delay);
}



function dismissPromoModal() {
  const glow = document.querySelector('.mkt-modal-glow');
  if (!glow) return;
  const root = glow.closest('.fixed.inset-0') || glow;
  const webLink = [...root.querySelectorAll('a, button')].find((el) => /use web version/i.test(el.textContent));
  (webLink || root.querySelector('button.absolute'))?.click();
}





window.addEventListener('DOMContentLoaded', () => {
  buildTitlebar();
  reportBg();
  dismissPromoModal();


  const opts = { attributes: true, attributeFilter: ['class', 'data-theme', 'style', 'data-mode'] };
  new MutationObserver(reportBg).observe(document.documentElement, opts);
  new MutationObserver(reportBg).observe(document.body, opts);
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', reportBg);

  
  new MutationObserver(dismissPromoModal).observe(document.body, { childList: true });
  new MutationObserver(() => scheduleHighlight()).observe(document.body, {
    childList: true, subtree: true, characterData: true,
  });
  window.addEventListener('resize', () => scheduleHighlight(250));

  
  // opened files extension detect for syntax fallback
  document.addEventListener('drop', (e) => noteFiles(e.dataTransfer && e.dataTransfer.files), true);
  document.addEventListener('change', (e) => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'file') noteFiles(e.target.files);
  }, true);

  scheduleHighlight(400);
});

window.addEventListener('load', () => { reportBg(); scheduleHighlight(300); });
