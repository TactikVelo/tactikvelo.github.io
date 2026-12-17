// Chuleta de tubo: una tira estrecha en blanco y negro para pegar al cuadro o imprimir. Va por kilómetro:
// qué tomar, dónde rellenar agua, paradas y el inicio de cada puerto. Sin colores ni emojis: se lee igual impresa.
import { wrap, hm, kmf, FONT } from './chuleta.js';

const W = 540, M = 22, ROW = 120, MAXROWS = 18, GAP = 26;
const elapsed = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
const LABEL = { puerto: 'PUERTO', toma: 'COME', agua: 'AGUA', bidon: 'BIDÓN', parada: 'PARADA' };

/**
 * d: { name, start, total (ms), km (m de la ruta), rows: [{ kind, d, ms (desde la salida), title, eat, grams, stop, water, n, len, avg }],
 *      resumen (texto de una línea), footer }. Devuelve { blob, canvas }.
 */
export async function buildTubeSheet(d) {
  try { await Promise.race([Promise.all([document.fonts.load('800 40px Inter'), document.fonts.load('700 28px Inter')]), new Promise((r) => setTimeout(r, 1500))]); } catch { /* sin fuentes se usa la del sistema */ }
  const cols = d.rows.length > MAXROWS ? 2 : 1, per = Math.ceil(d.rows.length / cols) || 1;
  const cw = W - 2 * M, width = cols * W + (cols - 1) * GAP;
  const cv = document.createElement('canvas');
  const probe = cv.getContext('2d');
  // cabecera
  let head = M + 8;
  const ctx0 = probe; ctx0.font = `800 36px ${FONT}`;
  const nameLines = wrap(ctx0, d.name, width - 2 * M, 2);
  head += nameLines.length * 42 + 86;
  const bodyH = Math.max(per, 1) * ROW + (d.rows.length ? 0 : 90);
  cv.width = width; cv.height = head + bodyH + 70;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  let y = M + 8;
  ctx.fillStyle = '#000'; ctx.font = `800 36px ${FONT}`;
  for (const l of nameLines) { y += 42; ctx.fillText(l, M, y); }
  ctx.font = `700 22px ${FONT}`; y += 32;
  ctx.fillText(`${kmf(d.km)} km · salida ${hm(d.start)} · llegada ${hm(d.start + d.total)}`, M, y);
  ctx.font = `600 20px ${FONT}`; ctx.fillStyle = '#333'; y += 28;
  ctx.fillText(wrap(ctx, d.resumen || '', width - 2 * M, 1)[0] || '', M, y);
  ctx.fillStyle = '#000'; ctx.fillRect(M, head - 6, width - 2 * M, 4);
  if (!d.rows.length) {
    ctx.font = `600 24px ${FONT}`; ctx.fillStyle = '#333';
    wrap(ctx, 'No hay nada que poner: activa el avituallamiento o añade paradas y rellenos.', cw, 3).forEach((l, i) => ctx.fillText(l, M, head + 50 + i * 32));
  }
  d.rows.forEach((r, i) => {
    const col = Math.floor(i / per), k = i % per, x0 = col * (W + GAP) + M, y0 = head + k * ROW;
    if (k % 2 === 0) { ctx.fillStyle = '#f0f0f0'; ctx.fillRect(x0 - 12, y0, cw + 24, ROW - 4); }
    // km grande y tiempo de marcha: el km manda, la hora de reloj depende de a qué hora salgas
    ctx.fillStyle = '#000'; ctx.textAlign = 'left'; ctx.font = `800 40px ${FONT}`;
    ctx.fillText(kmf(r.d), x0, y0 + 46);
    ctx.font = `600 20px ${FONT}`; ctx.fillStyle = '#333'; ctx.fillText(`km · ${elapsed(r.ms)}`, x0, y0 + 74);
    ctx.fillStyle = '#555'; ctx.font = `600 18px ${FONT}`; ctx.fillText(hm(d.start + r.ms), x0, y0 + 94);
    // etiqueta de tipo, en negro sobre blanco
    const tx = x0 + 150; ctx.font = `800 16px ${FONT}`;
    const lw = ctx.measureText(LABEL[r.kind]).width + 16;
    if (r.kind === 'puerto' || r.kind === 'parada') { ctx.fillStyle = '#000'; ctx.beginPath(); ctx.roundRect(tx, y0 + 12, lw, 24, 5); ctx.fill(); ctx.fillStyle = '#fff'; }
    else { ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(tx + 1, y0 + 13, lw - 2, 22, 5); ctx.stroke(); ctx.fillStyle = '#000'; }
    ctx.fillText(LABEL[r.kind], tx + 8, y0 + 30);
    ctx.fillStyle = '#000'; ctx.font = `800 26px ${FONT}`;
    const tw = cw - 150;
    let title = r.kind === 'puerto' ? `${r.n} · ${r.title}` : r.kind === 'agua' ? 'Rellenar agua' : r.kind === 'bidon' ? `Coger bidón de ${r.ml} ml` : r.kind === 'parada' ? r.title : (r.eat || 'Comer');
    const lines = wrap(ctx, title, tw, 2);
    lines.forEach((l, j) => ctx.fillText(l, tx, y0 + 62 + j * 28));
    const subY = y0 + 62 + (lines.length - 1) * 28 + 26;
    let sub = '';
    if (r.kind === 'puerto') sub = `${kmf(r.len)} km al ${(r.avg * 100).toLocaleString('es-ES', { maximumFractionDigits: 1 })} %`;
    else if (r.kind === 'agua') sub = r.title === 'Rellenar bidones' ? '' : r.title;
    else if (r.kind === 'bidon') sub = r.title;
    else if (r.kind === 'parada') sub = [r.eat, r.stop > 0 ? `${r.stop} min` : '', r.water ? 'agua' : ''].filter(Boolean).join(' · ');
    else if (r.grams > 0) sub = `${Math.round(r.grams)} g de hidratos`;
    if (sub) { ctx.fillStyle = '#333'; ctx.font = `600 20px ${FONT}`; ctx.fillText(wrap(ctx, sub, tw, 1)[0], tx, subY); }
  });
  ctx.fillStyle = '#555'; ctx.font = `600 18px ${FONT}`; ctx.textAlign = 'left';
  ctx.fillText(d.footer, M, cv.height - 22);
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  return { blob, canvas: cv };
}
