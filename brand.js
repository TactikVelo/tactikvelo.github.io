// TactikVelo · la marca dibujada en el lienzo con los mismos trazos que icons/mark.svg (sin imágenes externas).
export const BRAND = {
  name: 'TactikVelo', tagline: 'Planificador táctico de rutas · Estrategia y logística',
  navy: '#0B111E', volt: '#D2FF00', cyan: '#00E5FF', slate: '#233044', white: '#FFFFFF',
};
const TRAZOS = [
  [5, 'M17 12H51l-6 8'], [5, 'M39 12 21 54'], [4.5, 'M47.5 31.7A13 13 0 1 1 28.8 47.4'],
  [3.5, 'M33 28 41 43'], [2.5, 'M44 8l3-4 3 4M3 24h11M1 30h13M5 36h9'],
];
/** Dibuja la marca (sin fondo) dentro de un cuadrado de lado `s` con su esquina en (x, y). */
export function drawMark(ctx, x, y, s) {
  const k = s / 64;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k); ctx.translate(5, 1.5);
  const g = ctx.createLinearGradient(6, 8, 58, 58);
  g.addColorStop(0, BRAND.cyan); g.addColorStop(1, BRAND.volt);
  ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, d] of TRAZOS) { ctx.lineWidth = w; ctx.stroke(new Path2D(d)); }
  ctx.fillStyle = BRAND.volt; ctx.beginPath(); ctx.arc(41, 43, 3, 0, 7); ctx.fill();
  ctx.restore();
}
