import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('TactikVelo: el manifest permite instalarla como app propia', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.scope, './');
  assert.equal(m.id, './');
  assert.equal(m.name, 'TactikVelo');
  assert.equal(m.theme_color.toUpperCase(), '#0B111E');
  assert.equal(m.short_name, 'TactikVelo');
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src, root)), `falta ${i.src}`);
});

test('TactikVelo: la página enlaza su manifest, sus iconos y sus hojas de estilo', () => {
  const h = read('index.html');
  assert.match(h, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(h, /apple-touch-icon" href="icons\/apple-touch\.png"/);
  assert.match(h, /apple-mobile-web-app-title" content="TactikVelo"/);
  for (const f of ['css/tokens.css', 'css/base.css', 'css/estilo.css', 'css/app.css', 'icons/mark.svg', 'icons/favicon.svg', 'icons/apple-touch.png']) {
    assert.ok(existsSync(new URL(f, root)), `falta ${f}`);
  }
});

/** Todos los archivos de texto del proyecto salvo lo de terceros. */
function* archivos(dir = '.') {
  for (const n of readdirSync(new URL(`${dir}/`, root))) {
    const p = join(dir, n);
    if (['vendor', 'ejemplo.gpx', 'node_modules', '.git', 'tests'].includes(n)) continue;
    if (statSync(new URL(p, root)).isDirectory()) yield* archivos(p);
    else if (/\.(js|css|html|svg|webmanifest)$/.test(n)) yield p;
  }
}

test('TactikVelo es independiente: ningún archivo sale de la carpeta ni nombra al club', () => {
  const malos = [];
  for (const f of archivos()) {
    const s = read(f);
    const hondo = f.split('/').length - 1;   // niveles de carpeta del archivo: más «../» que eso sale del proyecto
    for (const m of s.matchAll(/(?:(?:src|href|from|import)\s*[=(]?\s*['"]|url\(\s*['"]?)((?:\.\.\/)+)/g)) {
      if (m[1].length / 3 > hondo) malos.push(`${f}: sale del proyecto (${m[1]})`);
    }
    if (/monz[oó]n|club ciclista|cuadrilla|app del club/i.test(s)) malos.push(`${f}: nombra al club`);
  }
  assert.deepEqual(malos, []);
});
