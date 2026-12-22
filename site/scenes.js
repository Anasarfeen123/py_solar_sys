import { G, EARTH, circular, steady } from './physics.js';
// JPL's approximate orbits, good from 1800 to 2050: size, stretch, longitude, its change per century, closest point, its change.
// https://ssd.jpl.nasa.gov/planets/approx_pos.html   The small tilts between orbits are left out, because the sheet is flat.
const PLANETS = [
  ['Mercury', '#b9a99a', 0.055274, 0.38709927, 0.20563593, 252.2503235, 149472.67411175, 77.45779628, 0.16047689],
  ['Venus', '#f0cf8e', 0.815, 0.72333566, 0.00677672, 181.9790995, 58517.81538729, 131.60246718, 0.00268329],
  ['Earth', '#3f8fff', 1, 1.00000261, 0.01671123, 100.46457166, 35999.37244981, 102.93768193, 0.32327364],
  ['Mars', '#ee5a36', 0.10745, 1.52371034, 0.0933941, -4.55343205, 19140.30268499, -23.94362959, 0.44441088],
  ['Jupiter', '#e3a06d', 317.83, 5.202887, 0.04838624, 34.39644051, 3034.74612775, 14.72847983, 0.21252668],
  ['Saturn', '#ecd08a', 95.16, 9.53667594, 0.05386179, 49.95424423, 1222.49362201, 92.59887831, -0.41897216],
  ['Uranus', '#a8eef0', 14.54, 19.18916464, 0.04725744, 313.23810451, 428.48202785, 170.9542763, 0.40805281],
  ['Neptune', '#5470ff', 17.15, 30.06992276, 0.00859048, -55.12002969, 218.45945325, 44.96476227, -0.32241464],
];
const RAD = Math.PI / 180;
const sun = (more) => ({ name: 'Sun', kind: 'star', color: '#ffb52e', m: 1, x: 0, y: 0, vx: 0, vy: 0, ...more });
export function planet([name, color, earths, a, e, L, dL, w, dw], date) {
  const T = (date / 86400000 + 2440587.5 - 2451545) / 36525, peri = (w + dw * T) * RAD, M = ((L + dL * T) * RAD - peri) % (2 * Math.PI), m = earths * EARTH;
  let E = M; for (let i = 0; i < 20; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const b = Math.sqrt(1 - e * e), rate = Math.sqrt(G * (1 + m) / a ** 3) / (1 - e * Math.cos(E)), px = a * (Math.cos(E) - e), py = a * b * Math.sin(E), qx = -a * Math.sin(E) * rate, qy = a * b * Math.cos(E) * rate, c = Math.cos(peri), s = Math.sin(peri);
  return { name, kind: m > 1e-5 ? 'giant' : 'rock', color, m, x: px * c - py * s, y: px * s + py * c, vx: qx * c - qy * s, vy: qx * s + qy * c };
}
export const solar = (date = Date.now()) => steady([sun(), ...PLANETS.map((p) => planet(p, date))]);
const round = (b, p) => Object.assign(b, circular(b, p));
export const SCENES = {
  today: { name: 'The planets today', about: 'Starts with every planet where it is today, at its real mass, distance and speed.', view: 1.9, speed: 0.25, make: solar },
  heavy: { name: 'What if Jupiter were a star?', about: 'Jupiter starts 300 times heavier. Watch who keeps their orbit.', view: 6.5, speed: 1, make: () => steady(solar().map((b) => (b.name === 'Jupiter' ? { ...b, m: b.m * 300, kind: 'star', color: '#ff7d3c' } : b))) },
  visitor: { name: 'A passing star', about: 'A second star cuts through the solar system.', view: 9, speed: 1, make: () => [...solar(), { name: 'Visitor', kind: 'star', color: '#ff6a5a', m: 0.8, x: -14, y: -7, vx: 5.2, vy: 1.4 }] },
  twins: { name: 'Two suns', about: 'Two stars circle each other, with one planet going round both.', view: 2.6, speed: 0.25, make: () => { const v = Math.sqrt(G * 1.8 / 0.8), a = sun({ name: 'Gold', m: 0.9, x: 0.4, vy: v / 2 }), b = sun({ name: 'Rose', color: '#ff6a5a', m: 0.9, x: -0.4, vy: -v / 2 }); const far = { name: 'Far one', kind: 'rock', color: '#a8eef0', m: EARTH, x: 2.2, y: 0 }; return [a, b, round(far, { x: 0, y: 0, vx: 0, vy: 0, m: 1.8 })]; } },
  eight: { name: 'Figure of eight', about: 'Three equal stars chase each other along one path. It was found by computer in 1993.', view: 1.6, speed: 0.25, make: () => { const k = 2 * Math.PI, x = 0.97000436, y = -0.24308753, vx = -0.93240737 * k, vy = -0.86473146 * k; return [['Amber', '#ffb52e', x, y, -vx / 2, -vy / 2], ['Rose', '#ff6a5a', -x, -y, -vx / 2, -vy / 2], ['Sky', '#8fd6ff', 0, 0, vx, vy]].map(([name, color, a, b, c, d]) => ({ name, kind: 'star', color, m: 1, x: a, y: b, vx: c, vy: d })); } },
  empty: { name: 'Just the Sun', about: 'An empty sheet with one star. Throw something at it.', view: 1.9, speed: 0.25, make: () => [sun()] },
};
export const KINDS = { rock: { name: 'Rock', m: EARTH, colors: ['#3f8fff', '#ee5a36', '#7ddc6f', '#f08bd0', '#f4f1e6'] }, giant: { name: 'Giant', m: 318 * EARTH, colors: ['#e3a06d', '#ecd08a', '#b58cff', '#a8eef0'] }, star: { name: 'Star', m: 1, colors: ['#ffb52e', '#ff6a5a', '#8fd6ff'] }, hole: { name: 'Black hole', m: 10, colors: ['#05090d'] } };

/* ---------- links ---------- */
const COLOR = /^#[0-9a-f]{6}$/, LIMIT = 60;
export function pack(bodies, crash) { return btoa(unescape(encodeURIComponent(JSON.stringify([crash === 'bounce' ? 1 : 0, ...bodies.map((b) => [b.name, Object.keys(KINDS).indexOf(b.kind), b.color, ...[b.m, b.x, b.y, b.vx, b.vy].map((v) => +v.toPrecision(7))])])))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }
/** Links come from anyone, so check everything in them. */
export function unpack(text) {
  try {
    const [bouncy, ...rows] = JSON.parse(decodeURIComponent(escape(atob(text.replaceAll('-', '+').replaceAll('_', '/')))));
    if (!rows.length || rows.length > LIMIT) return null;
    const bodies = rows.map(([name, kind, color, m, x, y, vx, vy]) => { const k = Object.keys(KINDS)[kind]; if (!k || !COLOR.test(color) || ![m, x, y, vx, vy].every((v) => Number.isFinite(v) && Math.abs(v) < 1e5) || m <= 0 || m > 1000) throw 0; return { name: String(name).slice(0, 40), kind: k, color, m, x, y, vx, vy }; });
    return { bodies, crash: bouncy ? 'bounce' : 'merge' };
  } catch { return null; }
}
export { LIMIT };
