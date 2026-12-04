// note:
//   detection : @vscode/vscode-languagedetection 
//   colouring : highlight.js

let hljs;
let detector;
const loadHljs = () => (hljs = hljs || require('highlight.js'));
const loadDetector = () => {
  if (!detector) {
    const { ModelOperations } = require('@vscode/vscode-languagedetection');
    detector = new ModelOperations();
  }
  return detector;
};


const CATEGORIES = ['comment', 'string', 'number', 'keyword', 'type', 'function', 'attr', 'meta'];

const MAX_CHARS = 250000;
const MIN_CONFIDENCE = 0.05;


const MODEL_TO_HLJS = {
  js: 'javascript', ts: 'typescript', py: 'python', sh: 'bash', cs: 'csharp', kt: 'kotlin',
  rs: 'rust', rb: 'ruby', pl: 'perl', ps1: 'powershell', html: 'xml', toml: 'ini', hs: 'haskell',
  coffee: 'coffeescript', ex: 'elixir', erl: 'erlang', jl: 'julia', tex: 'latex', bat: 'dos',
  mm: 'objectivec', m: 'objectivec', cbl: 'cobol', pas: 'delphi', clj: 'clojure',
};



const NEVER_AUTO = new Set(['ini', 'csv', 'md', 'bat', 'toml', 'tex']);


function quickDetect(text) {
  const t = text.trim();
  if (/^#!.*\b(python)/.test(t)) return 'python';
  if (/^#!.*\b(ba|z)?sh\b/.test(t)) return 'bash';
  if (/^#!.*\bnode\b/.test(t)) return 'javascript';
  if (/^<\?php/.test(t)) return 'php';
  if (/^<!doctype html|^<html[\s>]/i.test(t)) return 'xml';
  if (/^<([a-z][\w-]*)[\s>]/i.test(t) && /<\/[a-z]/i.test(t)) return 'xml';
  if (/^[{[]/.test(t)) {
    try { JSON.parse(t); return 'json'; } catch {}
  }
  return null;
}

async function detect(text) {
  const quick = quickDetect(text);
  if (quick) return quick;
  const sample = text.slice(0, 20000);
  if (sample.trim().length < 20) return null;
  const results = await loadDetector().runModel(sample);
  const top = results && results[0];
  if (!top || top.confidence < MIN_CONFIDENCE || NEVER_AUTO.has(top.languageId)) return null;
  const id = MODEL_TO_HLJS[top.languageId] || top.languageId;
  return loadHljs().getLanguage(id) ? id : null;
}



function categoryOf(cls) {
  const t = cls.split(/\s+/).map((c) => c.replace(/^hljs-/, '').replace(/_$/, ''));
  const has = (...k) => k.some((x) => t.includes(x));
  if (has('comment', 'quote', 'doctag')) return 0;
  if (has('string', 'regexp', 'char', 'link', 'code')) return 1;
  if (has('number', 'literal', 'symbol', 'bullet')) return 2;
  if (has('keyword', 'selector-tag', 'name')) return 3;
  if (has('type', 'built_in', 'builtin-name') || (has('title') && has('class'))) return 4;
  if (has('title', 'section')) return 5;
  if (has('attr', 'attribute', 'property', 'selector-class', 'selector-id', 'selector-attr', 'selector-pseudo')) return 6;
  if (has('meta')) return 7;
  return -1; // punctuation, operetosr, params, vars, subst, tag, ...
}

const decode = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
   .replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, '&');



function tokensFromHtml(html) {
  const tokens = [];
  const stack = [];
  let pos = 0;
  const re = /<span class="([^"]*)">|<\/span>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[1] !== undefined) stack.push({ cls: m[1], start: pos });
    else if (m[2] !== undefined) pos += decode(m[2]).length;
    else {
      const open = stack.pop();
      if (open && pos > open.start) tokens.push([open.start, pos, open.cls]);
    }
  }
  return tokens;
}


function flatten(tokens, length) {
  const cat = new Int8Array(length).fill(-1);
  tokens.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  for (const [s, e, cls] of tokens) {
    const c = categoryOf(cls);
    if (c < 0) continue;
    cat.fill(c, s, Math.min(e, length));
  }
  const out = [];
  let i = 0;
  while (i < length) {
    if (cat[i] < 0) { i++; continue; }
    let j = i + 1;
    while (j < length && cat[j] === cat[i]) j++;
    out.push(i, j, cat[i]);
    i = j;
  }
  return out;
}



async function runHighlight(texts, lang) {
  const empty = { lang: null, results: texts.map(() => []) };
  const total = texts.reduce((n, t) => n + t.length, 0);
  if (!total || total > MAX_CHARS) return empty;

  const h = loadHljs();
  let used = null;
  if (!lang || lang === 'auto') used = await detect(texts.join('\n'));
  else if (h.getLanguage(lang)) used = lang;
  if (!used) return empty;

  const results = texts.map((t) => {
    if (!t.trim()) return [];
    const res = h.highlight(t, { language: used, ignoreIllegals: true });
    return flatten(tokensFromHtml(res.value), t.length);
  });
  return { lang: used, results };
}

module.exports = { runHighlight, CATEGORIES };
