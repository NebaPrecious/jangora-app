// Sets the backend URL of the production web build from the API_BASE_URL environment variable
// (set on Vercel, e.g. https://api.jangora.app). Run by `npm run build:web` before `ng build`.
//
// Only the apiBaseUrl value in src/environments/environment.prod.ts is changed; the other settings
// stay as committed. Local development (`npm start`) uses environment.ts and is not affected.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../src/environments/environment.prod.ts', import.meta.url);

function fail(message) {
  console.error(`\n[set-prod-env] ${message}\n`);
  process.exit(1);
}

const raw = (process.env.API_BASE_URL ?? '').trim();
if (!raw) {
  fail(
    'API_BASE_URL is not set. The production web build needs the backend URL, e.g.\n' +
      '  API_BASE_URL=https://api.jangora.app npm run build:web\n' +
      'On Vercel: Project → Settings → Environment Variables → add API_BASE_URL.',
  );
}

let url;
try {
  url = new URL(raw);
} catch {
  fail(`API_BASE_URL is not a valid URL: "${raw}"`);
}

const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
  fail(`API_BASE_URL must use https:// (a page served over https cannot call an http:// API): "${raw}"`);
}
if (url.search || url.hash) {
  fail(`API_BASE_URL must not contain a query string or #fragment: "${raw}"`);
}

// No trailing slash: the services build URLs as `${apiBaseUrl}/path`.
const apiBaseUrl = `${url.origin}${url.pathname}`.replace(/\/+$/, '');

const source = readFileSync(file, 'utf8');
const pattern = /apiBaseUrl:\s*(['"`]).*?\1/;
if (!pattern.test(source)) {
  fail('Could not find the apiBaseUrl setting in src/environments/environment.prod.ts.');
}

writeFileSync(file, source.replace(pattern, `apiBaseUrl: ${JSON.stringify(apiBaseUrl)}`));
console.log(`[set-prod-env] apiBaseUrl = ${apiBaseUrl}`);
