import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const tokens = read('css/tokens.css');

/** Valor de una variable dentro de un bloque (`:root {` o `:root[data-theme="light"] {`). */
function bloque(inicio) {
  const i = tokens.indexOf(inicio); assert.ok(i >= 0, `falta el bloque ${inicio}`);
  return tokens.slice(i, tokens.indexOf('}', i));
}
const variable = (b, n) => { const m = b.match(new RegExp(`--${n}:\\s*(#[0-9a-fA-F]{6})`)); assert.ok(m, `falta --${n}`); return m[1]; };
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('la paleta de marca es la de TactikVelo', () => {
  const o = bloque(':root {');
  assert.equal(variable(o, 'navy').toUpperCase(), '#0B111E');
  assert.equal(variable(o, 'volt').toUpperCase(), '#D2FF00');
  assert.equal(variable(o, 'cyan').toUpperCase(), '#00E5FF');
  assert.equal(variable(o, 'slate').toUpperCase(), '#233044');
});

test('contraste del texto (WCAG AA, 4,5:1) en modo oscuro y en modo sol', () => {
  for (const [nombre, b] of [['oscuro', bloque(':root {')], ['sol', bloque(':root[data-theme="light"] {')]]) {
    for (const [t, f] of [['text', 'bg'], ['text', 'card'], ['muted', 'card'], ['muted', 'bg'], ['on-accent', 'accent'], ['link', 'card'], ['bad', 'card'], ['ok', 'card']]) {
      const c = contraste(variable(b, t), variable(b, f));
      assert.ok(c >= 4.5, `${nombre}: --${t} sobre --${f} = ${c.toFixed(2)}:1`);
    }
  }
});

test('contraste de los colores de datos: textos 4,5:1 y gráficos 3:1 sobre el fondo y la tarjeta, en los dos temas', () => {
  const textos = ['k-viento-txt', 'k-temp-txt', 'k-luz-txt', 'faint'], graficos = ['k-viento', 'k-temp', 'k-lluvia', 'k-luz'];
  for (const [nombre, b] of [['oscuro', bloque(':root {')], ['sol', bloque(':root[data-theme="light"] {')]]) {
    for (const f of ['bg', 'card', 'surface']) {
      for (const t of textos) { const c = contraste(variable(b, t), variable(b, f)); assert.ok(c >= 4.5, `${nombre}: --${t} sobre --${f} = ${c.toFixed(2)}:1`); }
      if (f !== 'surface') for (const t of graficos) { const c = contraste(variable(b, t), variable(b, f)); assert.ok(c >= 3, `${nombre}: --${t} sobre --${f} = ${c.toFixed(2)}:1`); }
    }
  }
});

test('lenguaje «hoja de ruta»: volt y cian como dato (4,5:1) y línea de control 3:1, en los dos temas', () => {
  const oscuro = bloque(':root {');
  // en oscuro --tick y --meteo apuntan a la marca (var(--volt) / var(--cyan)); en sol llevan su propio hexadecimal
  const dato = (b, n, marca) => (new RegExp(`--${n}:\\s*var\\(--${marca}\\)`).test(b) ? variable(oscuro, marca) : variable(b, n));
  for (const [nombre, b] of [['oscuro', oscuro], ['sol', bloque(':root[data-theme="light"] {')]]) {
    for (const f of ['bg', 'card']) {
      const fondo = variable(b, f);
      for (const [t, marca] of [['tick', 'volt'], ['meteo', 'cyan']]) { const c = contraste(dato(b, t, marca), fondo); assert.ok(c >= 4.5, `${nombre}: --${t} sobre --${f} = ${c.toFixed(2)}:1`); }
      const c = contraste(variable(b, 'line-strong'), fondo); assert.ok(c >= 3, `${nombre}: --line-strong sobre --${f} = ${c.toFixed(2)}:1`);
    }
  }
});

test('sin fuentes ni recursos de estilo externos: todo se sirve desde el proyecto', () => {
  for (const f of ['index.html', 'css/base.css', 'css/app.css', 'css/estilo.css', 'css/tokens.css']) {
    const s = read(f);
    assert.ok(!/fonts\.googleapis|fonts\.gstatic|cdn\./i.test(s), `${f}: recurso externo`);
  }
  assert.ok(readdirSync(new URL('../fonts/', import.meta.url)).some((n) => n.startsWith('saira')));
});

test('el nombre es TactikVelo y no queda rastro de nombres anteriores', () => {
  for (const f of ['index.html', 'manifest.webmanifest', 'brand.js', 'app.js', 'card.js', 'chuleta.js', 'tubo.js', 'logic.js']) {
    assert.ok(!/roadbook/i.test(read(f)), `${f} nombra a Roadbook`);
  }
  assert.match(read('brand.js'), /name: 'TactikVelo'/);
});

test('los iconos de línea que usa la interfaz existen y el menú apunta a secciones reales', () => {
  const app = read('app.js');
  const bloqueSvg = app.slice(app.indexOf('const SVG = {'), app.indexOf('const svg = '));
  const claves = new Set([...bloqueSvg.matchAll(/^\s*(?:const SVG = \{)?\s*(\w+):\s*'/gm)].map((m) => m[1]));
  const usados = new Set([...app.matchAll(/\bic\('(\w+)'\)/g)].map((m) => m[1]));
  for (const k of usados) assert.ok(claves.has(k), `falta el icono «${k}» en SVG`);
  // el menú de la cabecera: cada entrada «Ir a» apunta a una sección o a un bloque que existe
  for (const id of ['sec-resumen', 'sec-mapa', 'sec-tiempo', 'sec-avit', 'sec-export', 'sec-compare']) {
    assert.match(app, new RegExp(`sec\\('${id}'`), `el menú no tiene la sección ${id}`);
    assert.match(app, new RegExp(`id="${id}"`), `no existe la sección ${id}`);
  }
  for (const k of ['reparto', 'hidratos', 'despensa', 'paradas', 'bidones', 'hora', 'totales', 'tomas', 'lista']) {
    assert.match(app, new RegExp(`\\['f-${k}',`), `el menú no lista el bloque ${k}`);
    assert.match(app, new RegExp(`FA\\('${k}'`), `no existe el bloque ${k}`);
  }
  for (const [id, key] of [['mapcard', 'submapa'], ['profbox', 'subperfil'], ['climbs', 'subclimbs']]) assert.match(app, new RegExp(`id="${id}" data-sec="${key}"`), `no existe el bloque ${id}`);
  assert.doesNotMatch(app, /class="tabbar"/, 'la barra inferior ya no existe');
});

test('plegables: cada «Cerrar esta sección» tiene su sección y el mapa arranca aunque esté cerrado', () => {
  const app = read('app.js');
  for (const m of app.matchAll(/closeBtn\('(\w+)'\)/g)) assert.match(app, new RegExp(`id="sec-${m[1]}"`), `closeBtn('${m[1]}') no tiene sección`);
  const initMap = app.slice(app.indexOf('function initMap()'), app.indexOf('function initMap()') + 600);
  assert.match(initMap, /map\.setView\(/, 'initMap necesita una vista inicial para que invalidateSize funcione');
  assert.match(app.slice(app.indexOf('function renderPlan()'), app.indexOf('function renderPlan()') + 120), /fitted = false/);
  const dm = app.indexOf('function drawMap()');
  assert.match(app.slice(dm, dm + 700), /getContainer\(\)\.clientWidth > 0/);
});

test('bloques plegables de las secciones 4 y 5: FA y FZ cierran bien', () => {
  const app = read('app.js');
  const regiones = [['function fuelHtml(', 'function tomaSheet('], ["id=\"sec-export\"", "id=\"sec-compare\""]];
  for (const [a, b] of regiones) {
    const r = app.slice(app.indexOf(a), app.indexOf(b));
    const abren = (r.match(/\$\{FA\(/g) || []).length, primeros = (r.match(/, (?:true, true|!planOn)[,)]/g) || []).length, cierres = (r.match(/\$\{FZ\}/g) || []).length;
    assert.ok(abren >= 2, `faltan bloques en ${a}`);
    assert.equal(primeros, 1, `un solo primer bloque en ${a}`);
    assert.equal(cierres, 1, `un solo cierre final en ${a}`);
  }
});
