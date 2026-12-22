// Newton's gravity in astronomers' units: distance in AU (Earth to Sun), time in years, mass in Suns.
export const G = 4 * Math.PI ** 2, EARTH = 3.0035e-6, KMS = 4.74047;
/** Marbles are far bigger than real planets, or you'd never see them. */
export const radius = (b) => (b.kind === 'hole' ? 0.07 : Math.max(0.018, 0.045 + 0.018 * Math.log10(b.m / EARTH)));

export function pulls(bodies) {
  const n = bodies.length, ax = new Float64Array(n), ay = new Float64Array(n); let quick = Infinity;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = bodies[i], b = bodies[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 1e-9, d3 = d2 * Math.sqrt(d2);
    ax[i] += G * b.m * dx / d3; ay[i] += G * b.m * dy / d3; ax[j] -= G * a.m * dx / d3; ay[j] -= G * a.m * dy / d3;
    quick = Math.min(quick, d3 / (G * (a.m + b.m)), d2 / ((b.vx - a.vx) ** 2 + (b.vy - a.vy) ** 2 + 1e-12));
  }
  return { ax, ay, quick: Math.sqrt(quick) };
}
// Yoshida's fourth-order steps. They don't leak energy, so orbits stay put for centuries.
const C = Math.cbrt(2), W1 = 1 / (2 - C), W0 = -C * W1, DRIFT = [W1 / 2, (W0 + W1) / 2, (W0 + W1) / 2, W1 / 2], KICK = [W1, W0, W1];
export function step(bodies, dt) {
  for (let s = 0; s < 4; s++) {
    for (const b of bodies) { b.x += b.vx * DRIFT[s] * dt; b.y += b.vy * DRIFT[s] * dt; }
    if (s < 3) { const { ax, ay } = pulls(bodies); bodies.forEach((b, i) => { b.vx += ax[i] * KICK[s] * dt; b.vy += ay[i] * KICK[s] * dt; }); }
  }
}
const heavier = (a, b) => (a.kind === 'hole') !== (b.kind === 'hole') ? a.kind === 'hole' : a.m >= b.m;
function merge(a, b) {
  const m = a.m + b.m; for (const k of ['x', 'y', 'vx', 'vy']) a[k] = (a[k] * a.m + b[k] * b.m) / m; a.m = m;
}
function bounce(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-9, nx = dx / d, ny = dy / d, m = a.m + b.m, gap = radius(a) + radius(b) - d;
  a.x -= nx * gap * b.m / m; a.y -= ny * gap * b.m / m; b.x += nx * gap * a.m / m; b.y += ny * gap * a.m / m;
  const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (speed >= 0) return false;
  const push = -1.85 * speed / m; a.vx -= nx * push * b.m; a.vy -= ny * push * b.m; b.vx += nx * push * a.m; b.vy += ny * push * a.m; return true;
}
/** Moves everything on by `time` years. Returns the time really covered, which is less if it ran out of steps. */
export function advance(bodies, time, { crash = 'merge', most = 700, onStep, onHit } = {}) {
  let done = 0;
  for (let n = 0; n < most && done < time - 1e-12; n++) {
    const dt = Math.min(time - done, Math.max(2e-6, 0.035 * (bodies.length > 1 ? pulls(bodies).quick : 1)), 0.5);
    step(bodies, dt); done += dt;
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i], b = bodies[j], reach = radius(a) + radius(b); if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 > reach * reach) continue;
      if (crash === 'bounce' && a.kind !== 'hole' && b.kind !== 'hole') { if (bounce(a, b)) onHit?.(a, b, false); continue; }
      const [keep, gone] = heavier(a, b) ? [a, b] : [b, a]; onHit?.(keep, gone, true); merge(keep, gone); bodies.splice(bodies.indexOf(gone), 1); i = -1; break;
    }
    onStep?.(bodies);
  }
  return done;
}
/** What this one is circling: the heavier body that pulls on it hardest. */
export function parent(bodies, b) {
  let best = null, most = 0;
  for (const o of bodies) { if (o === b || o.m <= b.m) continue; const pull = o.m / ((o.x - b.x) ** 2 + (o.y - b.y) ** 2 + 1e-12); if (pull > most) { most = pull; best = o; } }
  return best;
}
export function orbit(b, p) {
  const dx = b.x - p.x, dy = b.y - p.y, vx = b.vx - p.vx, vy = b.vy - p.vy, d = Math.hypot(dx, dy), speed = Math.hypot(vx, vy), mu = G * (b.m + p.m), a = 1 / (2 / d - speed * speed / mu);
  return { distance: d, speed, bound: a > 0, size: a, year: a > 0 ? 2 * Math.PI * Math.sqrt(a ** 3 / mu) : Infinity, stretch: Math.sqrt(Math.max(0, 1 - (dx * vy - dy * vx) ** 2 / (mu * a))) };
}
export function circular(b, p) { const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1e-6, v = Math.sqrt(G * (p.m + b.m) / d); return { vx: p.vx - dy / d * v, vy: p.vy + dx / d * v }; }
export function energy(bodies) {
  let e = 0; bodies.forEach((a, i) => { e += a.m * (a.vx ** 2 + a.vy ** 2) / 2; for (const b of bodies.slice(i + 1)) e -= G * a.m * b.m / Math.hypot(a.x - b.x, a.y - b.y); }); return e;
}
/** Keeps the whole system from drifting off the sheet. */
export function steady(bodies) {
  const m = bodies.reduce((n, b) => n + b.m, 0); if (!m) return bodies;
  for (const k of ['x', 'y', 'vx', 'vy']) { const mid = bodies.reduce((n, b) => n + b[k] * b.m, 0) / m; for (const b of bodies) b[k] -= mid; } return bodies;
}
