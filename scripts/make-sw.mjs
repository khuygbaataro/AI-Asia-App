// dist/ доторх бүх файлаар dist/sw.js үүсгэнэ. `npm run build:web` (Vercel) expo export-ийн дараа ажиллуулна.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const SKIP = /^(sw\.js|metadata\.json|\.well-known\/.*|.*\.map)$/; // .well-known: Android апп шалгах файл, апп өөрөө хэрэглэхгүй

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

const template = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
const hash = createHash('sha256').update(template);
let bytes = 0;
const urls = [];
for (const file of walk(dist).sort()) {
  const rel = relative(dist, file).split(sep).join('/');
  if (SKIP.test(rel)) continue;
  const data = readFileSync(file);
  bytes += data.length;
  hash.update(rel).update(data);
  urls.push(rel === 'index.html' ? '/' : `/${rel.split('/').map(encodeURIComponent).join('/')}`);
}
if (!urls.includes('/')) throw new Error(`${dist}/index.html алга`);
const version = hash.digest('hex').slice(0, 12);
const code = template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(urls, null, 1));
new Function(code); // синтакс буруу бол build зогсоно
if (/__(VERSION|FILES)__/.test(code)) throw new Error('sw-template.js бүрэн бөглөгдсөнгүй');
writeFileSync(join(dist, 'sw.js'), code);
console.log(`sw.js: ${urls.length} файл, ${(bytes / 1e6).toFixed(1)} MB, хувилбар ${version}`);
