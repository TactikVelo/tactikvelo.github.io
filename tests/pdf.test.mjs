// PDF de las tiras de tubo: estructura y tabla xref con desplazamientos exactos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makePdf } from '../pdf.js';

const fakeJpeg = (n) => Uint8Array.from({ length: n }, (_, i) => (i * 7 + 3) & 255);
const str = (u8) => Buffer.from(u8).toString('latin1');

test('makePdf: xref exacto, número de páginas e imágenes, tamaño de las tiras', () => {
  const strips = (k) => Array.from({ length: k }, () => ({ jpeg: fakeJpeg(500 + k), wPx: 413, hPx: 1772 }));
  const pdf = makePdf([{ title: 'Ruta · prueba', strips: strips(5) }, { title: 'Ruta · prueba (2)', strips: strips(2) }]);
  const s = str(pdf);
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.match(s, /\/Count 2/);
  const sx = Number(/startxref\n(\d+)\n%%EOF/.exec(s)[1]);
  assert.equal(s.slice(sx, sx + 4), 'xref');
  const size = Number(/xref\n0 (\d+)\n/.exec(s.slice(sx))[1]);
  assert.equal(size, 3 + 2 + 5 + 2 + 2 + 1 - 0 + 0 - 0, 'catálogo, páginas, fuente, 2×(página+contenido) y 7 imágenes');
  const body = s.slice(sx).split('\n').slice(2, 2 + size); // 0000000000 65535 f + entradas
  assert.equal(body.length, size);
  body.slice(1).forEach((line, i) => {
    assert.equal(line.length + 1, 20, 'cada entrada ocupa 20 bytes');
    const off = Number(line.slice(0, 10));
    assert.equal(s.slice(off, off + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`, `objeto ${i + 1} en su sitio`);
  });
  // 35 × 150 mm en puntos
  assert.match(s, /99\.21 0 0 425\.20 /);
  assert.equal((s.match(/\/Subtype \/Image/g) || []).length, 7);
  assert.match(s, /Debe medir 5 cm/);
});
