// PDF mínimo (A4) con tiras de imagen JPEG a tamaño real. Sin dependencias, y se puede probar en Node.
const latin1 = (s) => Uint8Array.from(String(s), (c) => c.charCodeAt(0) & 255);
const esc = (s) => String(s).replace(/[→⇒➜]/g, '-').replace(/[–—]/g, '-').replace(/[^\x20-\x7e\xa0-\xff]/g, '?').replace(/([\\()])/g, '\\$1');
const MM = 72 / 25.4;
export const A4 = { w: 210 * MM, h: 297 * MM };

/**
 * pages: [{ title, note, strips: [{ jpeg: Uint8Array, wPx, hPx }] }]. Cada tira mide stripMm = [ancho, alto] milímetros.
 * Devuelve Uint8Array con el PDF. Los desplazamientos de la tabla xref son exactos (cada entrada ocupa 20 bytes).
 */
export function makePdf(pages, { stripMm = [35, 150], gapMm = 3, topMm = 22 } = {}) {
  const parts = [], offs = [];
  let len = 0;
  const push = (u8) => { parts.push(u8); len += u8.length; };
  const text = (s) => push(latin1(s));
  const obj = (n, body) => { offs[n] = len; text(`${n} 0 obj\n`); if (typeof body === 'string') text(body); else body.forEach((b) => (typeof b === 'string' ? text(b) : push(b))); text('\nendobj\n'); };
  const nPages = pages.length;
  // numeración: 1 catálogo, 2 páginas, 3 fuente, luego por página: página, contenido, imágenes
  let next = 4;
  const ids = pages.map((pg) => { const page = next++, content = next++, imgs = pg.strips.map(() => next++); return { page, content, imgs }; });
  text('%PDF-1.4\n'); push(Uint8Array.of(0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${nPages} /Kids [${ids.map((x) => `${x.page} 0 R`).join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const [sw, sh] = [stripMm[0] * MM, stripMm[1] * MM], gap = gapMm * MM;
  pages.forEach((pg, i) => {
    const id = ids[i], n = pg.strips.length, total = n * sw + (n - 1) * gap, x0 = (A4.w - total) / 2, y0 = A4.h - topMm * MM - sh;
    const c = [];
    c.push(`BT /F1 11 Tf ${x0.toFixed(2)} ${(A4.h - 14 * MM).toFixed(2)} Td (${esc(pg.title || '')}) Tj ET`);
    pg.strips.forEach((s, k) => { const x = x0 + k * (sw + gap); c.push(`q ${sw.toFixed(2)} 0 0 ${sh.toFixed(2)} ${x.toFixed(2)} ${y0.toFixed(2)} cm /Im${k} Do Q`, `0.5 w ${x.toFixed(2)} ${y0.toFixed(2)} ${sw.toFixed(2)} ${sh.toFixed(2)} re S`); });
    const ry = y0 - 14 * MM, rl = 50 * MM;
    c.push(`1 w ${x0.toFixed(2)} ${ry.toFixed(2)} m ${(x0 + rl).toFixed(2)} ${ry.toFixed(2)} l S`);
    for (let t = 0; t <= 5; t++) { const x = x0 + t * 10 * MM; c.push(`${x.toFixed(2)} ${ry.toFixed(2)} m ${x.toFixed(2)} ${(ry + 3 * MM).toFixed(2)} l S`); }
    c.push(`BT /F1 9 Tf ${(x0 + rl + 6).toFixed(2)} ${(ry - 3).toFixed(2)} Td (${esc('Debe medir 5 cm. Si no, imprime al 100 %.')}) Tj ET`);
    c.push(`BT /F1 9 Tf ${x0.toFixed(2)} ${(ry - 9 * MM).toFixed(2)} Td (${esc(pg.note || 'Recorta por las líneas y pega cada tira en el tubo, con el texto leído desde el sillín.')}) Tj ET`);
    const stream = latin1(c.join('\n'));
    obj(id.page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w.toFixed(2)} ${A4.h.toFixed(2)}] /Resources << /Font << /F1 3 0 R >> /XObject << ${pg.strips.map((_, k) => `/Im${k} ${id.imgs[k]} 0 R`).join(' ')} >> >> /Contents ${id.content} 0 R >>`);
    obj(id.content, [`<< /Length ${stream.length} >>\nstream\n`, stream, '\nendstream']);
    pg.strips.forEach((s, k) => obj(id.imgs[k], [`<< /Type /XObject /Subtype /Image /Width ${s.wPx} /Height ${s.hPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.jpeg.length} >>\nstream\n`, s.jpeg, '\nendstream']));
  });
  const size = next, xref = len;
  text(`xref\n0 ${size}\n0000000000 65535 f \n`);
  for (let n = 1; n < size; n++) text(`${String(offs[n]).padStart(10, '0')} 00000 n \n`);
  text(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let p = 0; for (const u of parts) { out.set(u, p); p += u.length; }
  return out;
}
