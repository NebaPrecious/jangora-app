// Lists texts that the app shows but the French dictionary does not translate yet.
// Run: npm run i18n:check   (exits 1 when something is missing)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('../src/app/', import.meta.url).pathname;
const dictionaryDir = join(root, 'core/i18n/fr');
const dictionaryFiles = readdirSync(dictionaryDir).filter((name) => name.endsWith('.ts'));

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

/** Keys defined in core/i18n/fr/*.ts: `'English text': 'French text'` pairs. Warns about a key that two areas translate differently. */
function definedKeys() {
  const keys = new Map(); // key -> { file, value }
  const pair = /^\s*(['"])((?:\\.|(?!\1).)*)\1\s*:\s*(['"])((?:\\.|(?!\3).)*)\3/gm;
  for (const file of dictionaryFiles) {
    const source = readFileSync(join(dictionaryDir, file), 'utf8');
    for (const match of source.matchAll(pair)) {
      const key = unescape(match[2]);
      const value = unescape(match[4]);
      const previous = keys.get(key);
      if (previous && previous.value !== value) {
        console.log(`  note: "${key}" is translated differently in ${previous.file} and ${file}`);
      }
      if (!previous) keys.set(key, { file, value });
    }
  }
  return keys;
}

function unescape(text) {
  return text.replace(/\\(['"\\])/g, '$1');
}

// Texts that read the same in French (names, codes) and need no entry.
const SAME_IN_FRENCH = new Set(['JANGORA', 'Jangora AI', 'Transport', 'Message', 'Menu', 'Description', 'Total', 'Date', 'Source', 'Budget', 'Notes']);

const defined = definedKeys();
const used = new Map(); // text -> first file

function note(text, file) {
  const key = unescape(text);
  if (!used.has(key)) used.set(key, relative(root, file));
}

for (const file of walk(root)) {
  if (file.endsWith('.spec.ts')) continue;
  const source = readFileSync(file, 'utf8');

  if (file.endsWith('.html')) {
    // 'text' | t   and   "text" | t
    for (const m of source.matchAll(/(['"])((?:\\.|(?!\1).)*)\1\s*\|\s*t\b/g)) note(m[2], file);
  } else if (file.endsWith('.ts') && !file.includes('/i18n/')) {
    // i18n.t('text')  /  this.i18n.t("text")  /  tr('text') marker for texts shown through a template
    for (const m of source.matchAll(/(?:\bi18n\.t|\btr)\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)) note(m[2], file);
    // Messages the code assigns, returns or throws; the template shows them through `| t`.
    for (const m of source.matchAll(/(?:(?:[Ee]rror|[Mm]essage|Reason|Note|Hint)\w*\s*=|\breturn|new Error\(|\?|:)\s*'((?:\\.|[^'\\\n])*)'/g)) {
      const text = m[1];
      if (/^[A-Z][^'\n]*[.?!]$/.test(text) || (/^[A-Z][a-z]+( [A-Za-z]+)*$/.test(text) && /\b(?:return|[Ee]rror|[Mm]essage)/.test(m[0]))) note(text.replace(/\\'/g, "'"), file);
    }
  }
}

const missing = [...used].filter(([text]) => !defined.has(text) && !SAME_IN_FRENCH.has(text));

if (missing.length) {
  console.log(`${missing.length} text(s) without a French translation:`);
  for (const [text, file] of missing) console.log(`  ${file}: ${text}`);
  process.exit(1);
}

console.log(`All ${used.size} texts used in templates and t() calls have a French translation.`);
