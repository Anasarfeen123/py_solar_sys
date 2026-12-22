import assert from 'node:assert/strict'; import test from 'node:test';
import { advance, circular, energy, orbit, parent, EARTH } from '../site/physics.js'; import { pack, SCENES, solar, unpack } from '../site/scenes.js';
const find = (l, n) => l.find((b) => b.name === n), angle = (b, s) => Math.atan2(b.y - s.y, b.x - s.x) * 180 / Math.PI, apart = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const run = (bodies, years, o = {}) => { let t = 0; while (t < years - 1e-9) t += advance(bodies, years - t, o); return bodies; };
const lined = (date, a, b) => { const s = solar(Date.parse(date)), sun = find(s, 'Sun'); return apart(angle(find(s, a), sun), angle(find(s, b), sun)); };
test('planets are where they really were: Earth lines up with a planet on the day of its opposition', () => {
  for (const [day, name] of [['2025-01-16T03:00Z', 'Mars'], ['2023-11-03T05:00Z', 'Jupiter'], ['2024-09-08T05:00Z', 'Saturn'], ['2024-09-21T00:00Z', 'Neptune']]) assert.ok(lined(day, 'Earth', name) < 1, `${name}: ${lined(day, 'Earth', name)} degrees`);
});
test('each planet\'s year is the right length', () => {
  const s = solar(), sun = find(s, 'Sun');
  for (const [name, year] of [['Mercury', 0.2408], ['Venus', 0.6152], ['Earth', 1], ['Mars', 1.8808], ['Jupiter', 11.862], ['Saturn', 29.457], ['Uranus', 84.02], ['Neptune', 164.79]]) { const got = orbit(find(s, name), sun).year; assert.ok(Math.abs(got / year - 1) < 0.015, `${name}: ${got}`); }
});
test('running the sheet for 10 years agrees with where JPL puts the planets', () => {
  const from = Date.parse('2020-01-01'), s = run(solar(from), 10), real = solar(from + 10 * 365.25636 * 86400000);
  for (const n of ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn']) { const off = apart(angle(find(s, n), find(s, 'Sun')), angle(find(real, n), find(real, 'Sun'))); assert.ok(off < 2, `${n} is ${off} degrees out`); }
});
test('energy doesn\'t leak', () => { const s = solar(), before = energy(s); run(s, 50); assert.equal(s.length, 9); assert.ok(Math.abs(energy(s) / before - 1) < 1e-5); });
test('the figure of eight and the two suns hold together', () => { for (const id of ['eight', 'twins']) { const s = SCENES[id].make(); run(s, 12); assert.equal(s.length, 3, id); assert.ok(s.every((b) => Math.hypot(b.x, b.y) < 3), id); } });
test('a tapped marble goes round in a circle', () => { const sun = SCENES.empty.make()[0], b = { name: 'a', kind: 'rock', m: EARTH, x: 1.7, y: 0.4 }; Object.assign(b, circular(b, sun)); assert.equal(parent([sun, b], b), sun); assert.ok(orbit(b, sun).stretch < 1e-6); });
test('crashes keep mass and momentum, and black holes always win', () => {
  const pair = () => [{ name: 'a', kind: 'star', m: 5, x: -0.5, y: 0, vx: 3, vy: 0 }, { name: 'b', kind: 'hole', m: 2, x: 0.5, y: 0.02, vx: -4, vy: 1 }], push = (l) => l.reduce((n, b) => n + b.m * b.vx, 0);
  const s = pair(), before = push(s); run(s, 0.5); assert.equal(s.length, 1); assert.equal(s[0].name, 'b'); assert.equal(s[0].m, 7); assert.ok(Math.abs(push(s) - before) < 1e-6);
  const t = pair().map((b) => ({ ...b, kind: 'rock' })), was = push(t); let hits = 0; advance(t, 0.3, { crash: 'bounce', most: 3000, onHit: () => hits++ }); assert.equal(t.length, 2); assert.ok(hits > 0); assert.ok(Math.abs(push(t) - was) < 1e-6);
});
test('links bring a system back, and broken ones are refused', () => {
  const s = SCENES.twins.make(); s[0].name = 'ग्रह <b>'; const back = unpack(pack(s, 'bounce')); assert.equal(back.crash, 'bounce'); assert.equal(back.bodies[0].name, 'ग्रह <b>'); assert.ok(Math.abs(back.bodies[2].vy - s[2].vy) < 1e-4);
  for (const bad of ['', '???', btoa('[0]'), btoa('[0,["a",0,"red",1,0,0,0,0]]'), btoa('[0,["a",0,"#ffffff",1,null,0,0,0]]'), btoa('[0,["a",9,"#ffffff",1,0,0,0,0]]')]) assert.equal(unpack(bad), null);
});
