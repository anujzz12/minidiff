const fs = require('fs');

function fail(msg) {
  console.error('release-notes: ' + msg);
  process.exit(1);
}

const tag = process.argv[2];
if (!/^v\d+\.\d+\.\d+/.test(tag || '')) fail('usage: node scripts/release-notes.js vX.Y.Z');

const pkgVersion = require('../package.json').version;
if ('v' + pkgVersion !== tag) fail(`package.json is ${pkgVersion} but the tag is ${tag}`);

const md = fs.readFileSync('CHANGELOG.md', 'utf8').replace(/\r\n/g, '\n');
const entries = md.split(/^(?=## )/m).filter((s) => s.startsWith('## '));
if (!entries.length) fail('no "## vX.Y.Z" entries found in CHANGELOG.md');

const versionOf = (e) => (e.split('\n', 1)[0].match(/v?(\d+\.\d+\.\d+(?:-[\w.]+)?)/) || [])[1];

const [latest, ...older] = entries;
if (versionOf(latest) !== tag.slice(1)) {
  fail(`top CHANGELOG entry is ${versionOf(latest)} but the tag is ${tag}`);
}

let out = latest.split('\n').slice(1).join('\n').trim();

if (older.length) {
  const newest = 'v' + versionOf(older[0]);
  const oldest = 'v' + versionOf(older[older.length - 1]);
  const range = older.length === 1 ? newest : `${newest}-${oldest}`;
  const body = older.map((e) => e.trim().replace(/^(#+) /gm, '#$1 ')).join('\n\n'); // demote headings one level
  out += `\n\n<details>\n<summary>Other changelogs (${range})</summary>\n\n${body}\n\n</details>`;
}

fs.writeFileSync('release-notes.md', out + '\n');
console.log(out);