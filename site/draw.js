import { radius } from './physics.js';
// The sheet is a picture of gravity, not the sum itself: heavier marbles sink deeper and drag the weave towards them.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const onScreen = (cam, b) => [cam.w / 2 + (b.x - cam.x) * cam.k, cam.h / 2 - (b.y - cam.y) * cam.k];
export const onSheet = (cam, x, y) => ({ x: cam.x + (x - cam.w / 2) / cam.k, y: cam.y - (y - cam.h / 2) / cam.k });
export const size = (cam, b) => Math.max(b.kind === 'star' ? 9 : b.kind === 'hole' ? 8 : b.kind === 'giant' ? 6 : 4.5, radius(b) * cam.k);
const DEPTH = { rock: 2.6, giant: 3.4, star: 6, hole: 11 };
const shade = (hex, by) => { const n = parseInt(hex.slice(1), 16), f = (v) => clamp(Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by)), 0, 255); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

export function draw(g, cam, { bodies, trails, chosen, aim, flashes, now }) {
  const { w, h } = cam; g.fillStyle = '#0f7f83'; g.fillRect(0, 0, w, h);
  const all = bodies.map((b) => { const [x, y] = onScreen(cam, b), r = size(cam, b); return { b, x, y, r, s: clamp(r * DEPTH[b.kind], 10, b.kind === 'hole' ? 300 : 190) }; });
  const dents = all.filter((d) => d.x > -300 && d.x < w + 300 && d.y > -300 && d.y < h + 300).sort((a, b) => b.s - a.s);
  for (const { x, y, s } of dents) { const f = g.createRadialGradient(x, y, 0, x, y, s * 1.7); f.addColorStop(0, '#02353cd0'); f.addColorStop(0.45, '#04464d66'); f.addColorStop(1, '#04464d00'); g.fillStyle = f; g.fillRect(x - s * 1.7, y - s * 1.7, s * 3.4, s * 3.4); }
  // the weave
  let gap = cam.k; while (gap > 64) gap /= 2; while (gap < 32) gap *= 2;
  const pull = dents.slice(0, 12), bend = (x, y) => { let ox = 0, oy = 0; for (const d of pull) { const dx = d.x - x, dy = d.y - y, q = dx * dx + dy * dy + d.s * d.s, f = 0.62 * d.s * d.s / q; ox += dx * f; oy += dy * f; } g.lineTo(x + ox, y + oy); };
  const x0 = ((w / 2 - cam.x * cam.k) % gap + gap) % gap - gap * 3, y0 = ((h / 2 + cam.y * cam.k) % gap + gap) % gap - gap * 3;
  g.beginPath(); for (let x = x0; x < w + gap * 3; x += gap) { let first = true; for (let y = -40; y < h + 52; y += 12) { if (first) { g.moveTo(x, y - 60); first = false; } bend(x, y); } }
  for (let y = y0; y < h + gap * 3; y += gap) { g.moveTo(-100, y); for (let x = -40; x < w + 52; x += 12) bend(x, y); }
  g.strokeStyle = '#6fd0c799'; g.lineWidth = 1.1; g.stroke();
  // chalk trails
  g.lineCap = g.lineJoin = 'round';
  for (const { b } of all) { const t = trails.get(b); if (!t || t.length < 4) continue; g.strokeStyle = b.kind === 'hole' ? '#02353c' : shade(b.color, 0.25); g.lineWidth = 2.2; const n = t.length / 2, parts = Math.min(8, n - 1);
    for (let p = 0; p < parts; p++) { g.globalAlpha = 0.12 + 0.78 * (p + 1) / parts; g.beginPath(); for (let i = Math.floor(p * (n - 1) / parts); i <= Math.floor((p + 1) * (n - 1) / parts); i++) { const px = w / 2 + (t[i * 2] - cam.x) * cam.k, py = h / 2 - (t[i * 2 + 1] - cam.y) * cam.k; if (i === Math.floor(p * (n - 1) / parts)) g.moveTo(px, py); else g.lineTo(px, py); } if (p === parts - 1) { const [x, y] = onScreen(cam, b); g.lineTo(x, y); } g.stroke(); } }
  g.globalAlpha = 1;
  if (aim) { g.fillStyle = '#fff'; aim.path.forEach(([x, y], i) => { const [px, py] = onScreen(cam, { x, y }); g.globalAlpha = 1 - i / aim.path.length * 0.8; g.beginPath(); g.arc(px, py, 2.4, 0, TAU); g.fill(); }); g.globalAlpha = 1; g.strokeStyle = '#ffe45c'; g.lineWidth = 4; g.beginPath(); g.moveTo(...aim.from); g.lineTo(...aim.to); g.stroke(); marble(g, { ...aim.b }, ...onScreen(cam, aim.b), size(cam, aim.b), now); }
  for (const { b, x, y, r } of [...all].sort((a, c) => a.r - c.r)) marble(g, b, x, y, r, now);
  for (const f of flashes) { const p = (now - f.at) / 500, [x, y] = onScreen(cam, f); g.globalAlpha = 1 - p; g.strokeStyle = '#ffe45c'; g.lineWidth = 5 * (1 - p) + 1; g.beginPath(); g.arc(x, y, f.r + 40 * p, 0, TAU); g.stroke(); } g.globalAlpha = 1;
  // names, biggest first, skipping any that would overlap
  g.font = '600 15px Baloo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; const used = [];
  for (const { b, x, y, r } of [...all].sort((a, c) => (c.b === chosen) - (a.b === chosen) || c.b.m - a.b.m)) {
    if (x < 0 || x > w || y < 0 || y > h) continue; const wide = g.measureText(b.name).width / 2 + 4, box = [x - wide, y + r + 4, x + wide, y + r + 22];
    if (used.some((u) => u[0] < box[2] && u[2] > box[0] && u[1] < box[3] && u[3] > box[1])) continue; used.push(box);
    g.lineWidth = 4; g.strokeStyle = '#06444bcc'; g.strokeText(b.name, x, y + r + 4); g.fillStyle = b === chosen ? '#ffe45c' : '#fff'; g.fillText(b.name, x, y + r + 4);
    if (b === chosen) { g.strokeStyle = '#ffe45c'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 5, 0, TAU); g.stroke(); }
  }
}
function marble(g, b, x, y, r, now) {
  if (b.kind === 'hole') { g.fillStyle = '#010507'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.strokeStyle = '#ffd27a'; g.lineWidth = Math.max(1.5, r * 0.12); g.beginPath(); g.ellipse(x, y, r * 1.5, r * 0.45, -0.35, 0, TAU); g.stroke(); return; }
  g.fillStyle = '#01252b88'; g.beginPath(); g.ellipse(x + r * 0.28, y + r * 0.42, r * 1.02, r * 0.92, 0, 0, TAU); g.fill();
  if (b.kind === 'star') { const f = g.createRadialGradient(x, y, r * 0.8, x, y, r * 2.6); f.addColorStop(0, `${b.color}88`); f.addColorStop(1, `${b.color}00`); g.fillStyle = f; g.beginPath(); g.arc(x, y, r * 2.6, 0, TAU); g.fill(); }
  const f = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r); f.addColorStop(0, shade(b.color, 0.45)); f.addColorStop(0.55, b.color); f.addColorStop(1, shade(b.color, b.kind === 'star' ? -0.18 : -0.45)); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  if (r > 7) { // the twist of colour inside the glass
    g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip(); g.translate(x, y); g.rotate(now / 9000 + (b.name.length % 7)); g.strokeStyle = shade(b.color, b.kind === 'star' ? 0.6 : 0.7); g.globalAlpha *= 0.6; g.lineWidth = r * 0.2;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-r * 0.95, 0); g.bezierCurveTo(-r * 0.3, s * r * 0.85, r * 0.3, -s * r * 0.45, r * 0.95, s * r * 0.15); g.stroke(); } g.restore();
  }
  g.fillStyle = '#ffffffd0'; g.beginPath(); g.ellipse(x - r * 0.38, y - r * 0.45, r * 0.24, r * 0.14, -0.7, 0, TAU); g.fill();
}
