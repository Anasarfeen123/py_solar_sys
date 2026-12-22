import { advance, circular, EARTH, KMS, orbit, parent, radius } from './physics.js';
import { KINDS, LIMIT, pack, SCENES, unpack } from './scenes.js';
import { draw, onScreen, onSheet, size } from './draw.js';
const $ = (id) => document.getElementById(id), canvas = $('sheet'), g = canvas.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cam = { x: 0, y: 0, k: 200, w: 1, h: 1 };
let bodies = [], trails = new Map(), flashes = [], chosen = null, follow = false, playing = !calm, speed = 0.25, crash = 'merge', kind = 'rock', time = 0, scene = 'today', aim = null, count = 0, before = null, slow = false;

/* ---------- loading systems ---------- */
const room = () => Math.min(cam.w, cam.h - (cam.w < 700 ? 330 : 190));
function load(id, own) {
  scene = id; const s = SCENES[id]; bodies = own ? own.bodies : s.make(); trails = new Map(); flashes = []; chosen = null; follow = false; time = 0; count = 0; before = null;
  if (own) setCrash(own.crash);
  const far = own ? Math.max(1, ...bodies.map((b) => Math.hypot(b.x, b.y))) * 1.15 : s.view; cam.x = 0; cam.y = 0; cam.k = Math.max(40, room() / 2 / far); if (cam.w < 700) cam.y = -40 / cam.k;
  setSpeed(own ? 0.25 : s.speed); $('about').textContent = own ? 'Somebody sent you this system.' : s.about; $('scene').value = own ? '' : id; list(); info();
}
$('scene').append(...Object.entries(SCENES).map(([id, s]) => new Option(s.name, id))); $('scene').prepend(Object.assign(new Option('A shared system', ''), { hidden: true }));
$('scene').onchange = () => { history.replaceState(null, '', location.pathname); load($('scene').value); };
let shared = null; const fromLink = () => { shared = unpack(location.hash.slice(1)); return shared; };
$('reset').onclick = () => { if ($('scene').value) load($('scene').value); else if (shared || fromLink()) load('empty', structuredClone(shared)); };

/* ---------- time ---------- */
const SPEEDS = [0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20];
function setSpeed(v) { speed = SPEEDS.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)); $('speed').value = SPEEDS.indexOf(speed); const days = speed * 365.25; $('speedtext').textContent = speed < 1 ? `${Math.round(days)} days a second` : `${speed} ${speed === 1 ? 'year' : 'years'} a second`; $('speed').setAttribute('aria-valuetext', $('speedtext').textContent); }
$('speed').max = SPEEDS.length - 1; $('speed').oninput = () => setSpeed(SPEEDS[+$('speed').value]);
const faster = (by) => setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed) + by))]);
function play(on) { playing = on; $('play').textContent = on ? 'Pause' : 'Play'; }
$('play').onclick = () => play(!playing);
function setCrash(v) { crash = v; $('crash').value = v; } $('crash').onchange = () => { crash = $('crash').value; };

/* ---------- adding marbles ---------- */
for (const [id, k] of Object.entries(KINDS)) { const b = Object.assign(document.createElement('button'), { type: 'button', className: `kind ${id}`, onclick: () => { kind = id; pick(); } }); b.dataset.kind = id; b.append(document.createElement('i'), k.name); $('kinds').append(b); }
const pick = () => document.querySelectorAll('.kind').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === kind)); pick();
function fresh(at) { const k = KINDS[kind]; return { name: `${k.name} ${count + 1}`, kind, color: k.colors[count % k.colors.length], m: k.m, vx: 0, vy: 0, ...at }; }
function strongest(b) { let best = null, most = 0; for (const o of bodies) { const p = o.m / ((o.x - b.x) ** 2 + (o.y - b.y) ** 2 + 1e-9); if (p > most) { most = p; best = o; } } return best; }
function add(b) {
  if (bodies.length >= LIMIT) return say(`That's the most this sheet can hold: ${LIMIT} marbles.`);
  if (bodies.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < radius(o) + radius(b))) return say('There\'s already a marble there. Try an empty spot.');
  before = structuredClone(bodies); bodies.push(b); count++; choose(b); list(); say(`Added ${b.name}.`, true); $('undo').disabled = false;
}
/** Throwing: 100 pixels of drag is the speed of a circular orbit there, or 30 km/s if there's nothing to orbit. */
function thrown(b, dx, dy) { const p = strongest(b), base = p ? Math.hypot(...Object.values(circular(b, { ...p, vx: 0, vy: 0 }))) : 6.28; return { ...b, vx: (p?.vx || 0) + dx / 100 * base, vy: (p?.vy || 0) - dy / 100 * base }; }
function preview(b) {
  const copy = [...bodies, b].map((o) => ({ ...o })), me = copy.at(-1), p = strongest(b), span = p ? Math.min(8, Math.max(0.05, Math.sqrt(Math.hypot(b.x - p.x, b.y - p.y) ** 3 / p.m) * 1.1)) : 1, path = [];
  for (let i = 0; i < 70 && copy.includes(me); i++) { advance(copy, span / 70, { crash: 'merge', most: 12 }); path.push([me.x, me.y]); } return path;
}
$('undo').onclick = () => { if (!before) return; bodies = before; before = null; trails = new Map(); chosen = null; $('undo').disabled = true; list(); info(); };
$('drop').onclick = () => { const p = bodies.length ? bodies.reduce((a, b) => (b.m > a.m ? b : a)) : null, far = (room() / 2 / cam.k) * (0.35 + 0.5 * ((count * 0.38) % 1)), turn = count * 2.4; const b = fresh({ x: (p?.x || cam.x) + far * Math.cos(turn), y: (p?.y || cam.y) + far * Math.sin(turn) }); add(p ? Object.assign(b, circular(b, p)) : b); };

/* ---------- mouse, touch and keys ---------- */
const fingers = new Map(); let grip = null;
const spot = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function zoom(by, x = cam.w / 2, y = cam.h / 2) { const a = onSheet(cam, x, y); cam.k = Math.max(4, Math.min(4000, cam.k * by)); const b = onSheet(cam, x, y); cam.x += a.x - b.x; cam.y += a.y - b.y; }
const pan = (dx, dy) => { cam.x -= dx / cam.k; cam.y += dy / cam.k; if (dx || dy) setFollow(false); };
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId); const at = spot(e); fingers.set(e.pointerId, at); if (fingers.size > 1) { grip = null; aim = null; return; }
  if (e.button > 0 || e.shiftKey) { grip = { move: true }; return; }
  const hit = bodies.map((b) => [Math.hypot(onScreen(cam, b)[0] - at[0], onScreen(cam, b)[1] - at[1]) - size(cam, b), b]).filter(([d]) => d < (e.pointerType === 'touch' ? 18 : 8)).sort((a, b) => a[0] - b[0])[0];
  grip = hit ? { hit: hit[1], from: at } : { from: at, b: fresh(onSheet(cam, ...at)) };
};
canvas.onpointermove = (e) => {
  if (!fingers.has(e.pointerId)) return; const at = spot(e), was = fingers.get(e.pointerId);
  if (fingers.size === 2) { const other = [...fingers].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(was[0] - other[0], was[1] - other[1]), b = Math.hypot(at[0] - other[0], at[1] - other[1]); pan((at[0] - was[0]) / 2, (at[1] - was[1]) / 2); if (a > 5) zoom(b / a, (at[0] + other[0]) / 2, (at[1] + other[1]) / 2); }
  else if (grip?.move) pan(at[0] - was[0], at[1] - was[1]);
  else if (grip?.b) { const dx = at[0] - grip.from[0], dy = at[1] - grip.from[1]; if (Math.hypot(dx, dy) > 8) { const b = thrown(grip.b, dx, dy); aim = { b, from: grip.from, to: at, path: preview(b) }; } else aim = null; }
  fingers.set(e.pointerId, at);
};
canvas.onpointerup = (e) => {
  fingers.delete(e.pointerId); if (!grip) return; const { hit, b, move } = grip; grip = null;
  if (hit) choose(hit); else if (b && aim) add(aim.b); else if (b && !move) { if (chosen && !$('card').hidden && cam.w < 700) choose(null); else { const p = strongest(b); add(p ? Object.assign(b, circular(b, p)) : b); } }
  aim = null;
};
canvas.onpointercancel = (e) => { fingers.delete(e.pointerId); grip = aim = null; };
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004), ...spot(e)); }, { passive: false });
$('in').onclick = () => zoom(1.35); $('out').onclick = () => zoom(1 / 1.35);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || (e.target.tagName === 'BUTTON' && /^( |Enter)$/.test(e.key)) || $('help').open) return;
  const act = { ' ': () => play(!playing), '+': () => zoom(1.2), '=': () => zoom(1.2), '-': () => zoom(1 / 1.2), ArrowLeft: () => pan(60, 0), ArrowRight: () => pan(-60, 0), ArrowUp: () => pan(0, 60), ArrowDown: () => pan(0, -60), k: () => faster(1), l: () => faster(-1), Delete: remove, Backspace: remove, Escape: () => { aim = grip = null; choose(null); } }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (act) { e.preventDefault(); act(); }
});

/* ---------- the chosen marble ---------- */
const amount = (v, d = 3) => (v >= 1000 ? Math.round(v).toLocaleString('en-IN') : Number(v.toPrecision(d)).toString());
const weight = (m) => (m >= 0.05 ? `${amount(m)} ${amount(m) === '1' ? 'Sun' : 'Suns'}` : `${amount(m / EARTH)} ${amount(m / EARTH) === '1' ? 'Earth' : 'Earths'}`);
const lasts = (y) => (y < 2 ? `${amount(y * 365.25)} days` : `${amount(y)} years`);
function setFollow(on) { follow = on && !!chosen; $('follow').setAttribute('aria-pressed', follow); }
function choose(b) { chosen = b; if (!b) setFollow(false); info(); if (b) { $('mass').value = Math.log10(b.m); } document.querySelectorAll('#marbles button').forEach((x) => x.setAttribute('aria-pressed', x.body === b)); }
function info() {
  $('card').hidden = !chosen; if (!chosen) return; const b = chosen, p = parent(bodies, b); $('name').textContent = b.name; $('weight').textContent = `Weighs as much as ${weight(b.m)}`;
  if (!p) { $('orbit').textContent = 'The heaviest thing here, so everything else goes round it.'; $('facts').textContent = ''; return; }
  const o = orbit(b, p); $('orbit').textContent = o.bound ? `Goes round ${p.name === 'Sun' ? 'the Sun' : p.name} every ${lasts(o.year)}${o.stretch > 0.3 ? ', on a long, stretched path' : ''}.` : `Too fast for ${p.name === 'Sun' ? 'the Sun' : p.name} to hold. It's leaving.`;
  $('facts').textContent = `${amount(o.distance * 149.6)} million km away, moving at ${amount(o.speed * KMS)} km a second`;
}
function remove() { if (!chosen) return; before = structuredClone(bodies); $('undo').disabled = false; const name = chosen.name; bodies.splice(bodies.indexOf(chosen), 1); choose(null); list(); say(`Removed ${name}.`); }
$('remove').onclick = remove; $('close').onclick = () => choose(null); $('follow').onclick = () => setFollow(!follow);
$('mass').oninput = () => { if (chosen) { chosen.m = 10 ** +$('mass').value; info(); } };
function list() { $('marbles').replaceChildren(...[...bodies].sort((a, b) => b.m - a.m).map((b) => { const x = Object.assign(document.createElement('button'), { type: 'button', textContent: b.name, onclick: () => choose(b) }); x.body = b; x.setAttribute('aria-pressed', b === chosen); x.style.setProperty('--c', b.kind === 'hole' ? '#010507' : b.color); return x; })); }
let quiet; function say(text, soft) { $('say').textContent = text; $('say').classList.toggle('soft', !!soft); clearTimeout(quiet); quiet = setTimeout(() => { $('say').textContent = ''; }, 3500); }
$('share').onclick = async () => { const link = `${location.origin}${location.pathname}#${pack(bodies, crash)}`; history.replaceState(null, '', link); try { await navigator.clipboard.writeText(link); say('Link copied. It opens this system exactly as it is now.'); } catch { say('The link is in your address bar. Copy it from there.'); } };
$('helpopen').onclick = () => $('help').showModal(); $('helpclose').onclick = () => $('help').close();

/* ---------- running ---------- */
function trace() {
  for (const b of bodies) { let t = trails.get(b); if (!t) trails.set(b, t = []); const n = t.length, turn = Math.atan2(b.vy, b.vx), gone = n ? Math.hypot(b.x - t[n - 2], b.y - t[n - 1]) : Infinity; if (gone * cam.k < 1.5 || (gone < 0.5 && Math.abs(Math.sin(turn - (t.turn ?? 9))) < 0.045 && gone * cam.k < 30)) continue; t.push(b.x, b.y); t.turn = turn; if (t.length > 900) t.splice(0, 60); }
}
function hit(keep, gone, joined) {
  if (!calm && flashes.length < 20) flashes.push({ x: gone.x, y: gone.y, r: size(cam, gone), at: performance.now() });
  if (joined) { trails.delete(gone); if (chosen === gone) queueMicrotask(() => choose(keep)); say(keep.kind === 'hole' ? `${keep.name} swallowed ${gone.name}.` : keep.kind === 'star' && gone.kind !== 'star' ? `${gone.name} fell into ${keep.name === 'Sun' ? 'the Sun' : keep.name}.` : `${gone.name} crashed into ${keep.name}.`); queueMicrotask(list); }
}
function fit() { const r = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cam.w = r.width; cam.h = r.height; canvas.width = r.width * d; canvas.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', fit); new ResizeObserver(([e]) => document.body.style.setProperty('--bar', `${e.target.offsetHeight}px`)).observe(document.querySelector('.bar')); let last = performance.now(), told = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (playing && !aim) { const want = dt * speed, did = advance(bodies, want, { crash, onStep: trace, onHit: hit }); time += did; slow = did < want * 0.6; }
  if (follow && chosen) { cam.x = chosen.x; cam.y = chosen.y; } flashes = flashes.filter((f) => now - f.at < 500);
  if (now - told > 200) { told = now; $('clock').textContent = `${time < 2 ? `${Math.floor(time * 365.25)} days` : `${amount(time, 3)} years`} in${slow && playing ? ' (slowed down for a close pass)' : ''}`; if (chosen) info(); }
  draw(g, cam, { bodies, trails, chosen, aim, flashes, now: calm ? 0 : now }); requestAnimationFrame(frame);
}
fit(); play(playing); if (location.hash.length > 1 && fromLink()) load('empty', structuredClone(shared)); else { if (location.hash.length > 1) say('That link is broken, so here are the planets instead.'); load('today'); }
addEventListener('hashchange', () => { if (fromLink()) load('empty', structuredClone(shared)); });
document.fonts.load('600 15px Baloo').finally(() => requestAnimationFrame(frame));
