// Genera los PNG de icons/ desde mark.svg. Solo para desarrollo: node tools/iconos.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { readFileSync, writeFileSync } from 'node:fs';
const mark = readFileSync(new URL('../icons/mark.svg', import.meta.url), 'utf8');
const inner = mark.replace(/<svg[^>]*>/, '').replace('</svg>', '');
const page = (size, radius, markPct, bg) => `<html><body style="margin:0;background:transparent">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
 <defs><radialGradient id="bg" cx="30%" cy="20%" r="90%"><stop offset="0" stop-color="#1b2740"/><stop offset="1" stop-color="#0B111E"/></radialGradient></defs>
 <rect width="${size}" height="${size}" rx="${radius}" fill="${bg ? '#0B111E' : 'url(#bg)'}"/>
 <g transform="translate(${size * (1 - markPct) / 2} ${size * (1 - markPct) / 2}) scale(${size * markPct / 64}) translate(5 1.5)">${inner}</g></svg></body></html>`;
const b = await chromium.launch(); const p = await b.newPage();
for (const [file, size, rad, pct, bg] of [
  ['icon-192.png', 192, 192 * .22, .66, false], ['icon-512.png', 512, 512 * .22, .66, false],
  ['maskable-512.png', 512, 0, .56, true], ['apple-touch.png', 180, 0, .66, true]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(page(size, rad, pct, bg));
  writeFileSync(new URL(`../icons/${file}`, import.meta.url), await p.screenshot({ omitBackground: true }));
}
await b.close();
