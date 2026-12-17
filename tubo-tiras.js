// Chuleta de tubo a escala real: tiras de 35 × 150 mm (a 300 ppp, 413 × 1772 px) en un PDF A4. Cada tira se pega en el tubo
// con su largo a lo largo del tubo, así que el texto va como se lee desde el sillín. En blanco y negro, sin gramos.
import * as R from './logic.js';
import { wrap, hm, kmf, FONT } from './chuleta.js';
import { makePdf } from './pdf.js';

const PW = 413, PH = 1772, HEAD = 56, M = 14;
const LABEL = { puerto: 'PUERTO', toma: 'COME', agua: 'AGUA', bidon: 'BIDÓN', parada: 'PARADA' };

function title(r) {
  if (r.kind === 'puerto') return `${r.n} · ${r.title}`;
  if (r.kind === 'agua') return r.title && r.title !== 'Rellenar bidones' ? `Agua: ${r.title}` : 'Rellenar agua';
  if (r.kind === 'bidon') return `Coger bidón de ${r.ml} ml`;
  if (r.kind === 'parada') return [r.title, r.eat].filter(Boolean).join(' · ');
  return r.eat || 'Comer';
}

/** Dibuja una tira (canvas de 413 × 1772 px). */
function drawStrip(cv, strip, per, start) {
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.fillStyle = '#000';
  ctx.font = `800 38px ${FONT}`; ctx.fillText(`${strip.n}/${strip.of} · km ${kmf(strip.kmFrom).replace(',0', '')}–${kmf(strip.kmTo).replace(',0', '')}`, M, 40);
  if (strip.n < strip.of) { ctx.beginPath(); ctx.moveTo(PW - M - 34, 14); ctx.lineTo(PW - M, 14); ctx.lineTo(PW - M - 17, 44); ctx.closePath(); ctx.fill(); } // sigue abajo
  ctx.fillRect(M, HEAD - 4, PW - 2 * M, 4);
  const rowH = (PH - HEAD) / per;
  strip.rows.forEach((r, i) => {
    const y0 = HEAD + i * rowH;
    ctx.fillStyle = '#000'; ctx.font = `800 76px ${FONT}`; ctx.fillText(kmf(r.d), M, y0 + 70);   // el km manda: ~18 pt
    ctx.font = `700 40px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText(hm(start + r.ms), PW - M, y0 + 66); ctx.textAlign = 'left';
    ctx.font = `800 34px ${FONT}`;
    const lw = ctx.measureText(LABEL[r.kind]).width + 20;
    if (r.kind === 'puerto' || r.kind === 'parada') { ctx.fillStyle = '#000'; ctx.fillRect(M, y0 + 86, lw, 42); ctx.fillStyle = '#fff'; }
    else { ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.strokeRect(M + 1.5, y0 + 87.5, lw - 3, 39); ctx.fillStyle = '#000'; }
    ctx.fillText(LABEL[r.kind], M + 10, y0 + 118);
    ctx.fillStyle = '#000'; ctx.font = `700 40px ${FONT}`;
    const lines = wrap(ctx, title(r), PW - 2 * M, 2);
    lines.forEach((l, j) => ctx.fillText(l, M, y0 + 172 + j * 44));
    if (r.kind === 'puerto') { ctx.font = `600 36px ${FONT}`; ctx.fillText(`${kmf(r.len)} km al ${(r.avg * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`, M, y0 + 172 + lines.length * 44); }
    ctx.fillStyle = '#000'; ctx.fillRect(M, y0 + rowH - 3, PW - 2 * M, 2);
  });
}

/** d: igual que la chuleta de tubo ({ name, start, total, km, rows }). Devuelve { pdf: Blob, strips: n }. */
export async function buildTubeStrips(d, { per = 6 } = {}) {
  try { await Promise.race([Promise.all([document.fonts.load('800 40px Inter'), document.fonts.load('700 28px Inter')]), new Promise((r) => setTimeout(r, 1500))]); } catch { /* sin fuentes cargadas se usa la de reserva */ }
  const strips = R.tubeStrips(d.rows, { per });
  const imgs = [];
  for (const s of strips) {
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
    drawStrip(cv, s, per, d.start);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.95));
    imgs.push({ jpeg: new Uint8Array(await blob.arrayBuffer()), wPx: PW, hPx: PH });
  }
  const pages = [];
  for (let i = 0; i < imgs.length; i += 5) pages.push({ title: `${d.name} · tiras de tubo 35 x 150 mm (${Math.floor(i / 5) + 1}/${Math.ceil(imgs.length / 5)})`, strips: imgs.slice(i, i + 5) });
  if (!pages.length) throw new Error('no hay nada que poner en las tiras');
  return { pdf: new Blob([makePdf(pages)], { type: 'application/pdf' }), strips: strips.length };
}
