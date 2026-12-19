// assets/brand/src/*.svg давхаргуудаас бүх icon PNG-г дахин үүсгэнэ: npm run icons
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'brand');
const src = join(root, 'src');
mkdirSync(src, { recursive: true });

const inner = (name) => readFileSync(join(src, name), 'utf8').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1];
const wrap = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${body}</svg>`;
const zoom = (body, k) => `<g transform="translate(512 512) scale(${k}) translate(-512 -512)">${body}</g>`;

const bg = inner('background.svg');
const fg = inner('foreground.svg');

// Бүтэн icon (iOS, дөрвөлжин, тунгалаггүй): дүрийг том болгоно. Android safe zone-д хамаарахгүй.
const iconSvg = wrap(bg + zoom(fg, 1.22));
writeFileSync(join(src, 'icon.svg'), iconSvg);

function png(svg, file, size = 1024) {
  const data = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(join(root, file), data);
  console.log(file, size, data.length, 'bytes');
}

png(iconSvg, 'icon.png');
png(wrap(bg), 'android-icon-background.png');
png(wrap(fg), 'android-icon-foreground.png');
png(readFileSync(join(src, 'monochrome.svg'), 'utf8'), 'android-icon-monochrome.png');
// Splash: интро шиг ногоон дэвсгэр (app.json) дээр цайвар дугуй, дотор нь дүр.
png(wrap('<circle cx="512" cy="512" r="500" fill="#DCEFE3"/>' + fg), 'splash-icon.png');
png(iconSvg, 'favicon.png', 48);
// Вэб апп (manifest.json) ба Android APK-ийн icon.
mkdirSync(join(root, '..', '..', 'public', 'icons'), { recursive: true });
png(iconSvg, '../../public/icons/icon-192.png', 192);
png(iconSvg, '../../public/icons/icon-512.png', 512);
png(wrap(bg + fg), '../../public/icons/maskable-512.png', 512);
