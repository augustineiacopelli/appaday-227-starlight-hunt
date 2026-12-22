// Core tests for Starlight Hunt (AppADay 227). Run: node app/test.js
// Loads the SH_CORE block from index.html (or CORE_JS=path) into a vm context (no DOM).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
let src;
if (process.env.CORE_JS) src = fs.readFileSync(process.env.CORE_JS, 'utf8');
else {
  const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const m = /<script id="SH_CORE">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('SH_CORE block not found');
  src = m[1];
}
const ctx = vm.createContext({ console });
vm.runInContext(src + '\nthis.SHCore = SHCore;', ctx);
const C = ctx.SHCore;
let pass = 0, fail = 0;
function t(name, fn) { try { fn(); pass++; } catch (e) { fail++; console.log('FAIL ' + name + ': ' + e.message); } }
const ok = (v, m) => assert.ok(v, m);
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const at = (y, m, d, h, mi) => new Date(y, m - 1, d, h || 12, mi || 0);

/* ---------- CATCH, carried from 177 ---------- */
const CATCH = C.CATCH;
t('catch block verbatim markers', () => { ok(/\/\* CATCH:BEGIN \*\/[\s\S]*\/\* CATCH:END \*\//.test(src)); });
t('grade thresholds', () => { eq(CATCH.gradeFor(0.9), 'nice'); eq(CATCH.gradeFor(0.5), 'great'); eq(CATCH.gradeFor(0.3), 'excellent'); });
t('ring bonus range', () => { eq(CATCH.ringBonus(1), 1); eq(CATCH.ringBonus(0.25), 2); });
t('multiplier capped', () => { ok(CATCH.multiplier({ inRing: true, ring: 0.25, curve: true }) <= CATCH.MULT_CAP); });
t('probability clamps', () => { ok(CATCH.probability(0.99, { inRing: true, ring: 0.25, curve: true }) <= 0.97); ok(CATCH.probability(0.0001, {}) >= 0.02); });
t('glow lowers odds', () => { ok(CATCH.probability(0.4, { glow: true }) < CATCH.probability(0.4, {})); });
t('wobbles caught means 3', () => { const r = CATCH.wobbles(0.97, () => 0); eq(r.caught, true); eq(r.wobbles, 3); });
t('wobbles break early', () => { const r = CATCH.wobbles(0.5, () => 0.999); eq(r.caught, false); eq(r.wobbles, 0); });
t('catch rate sim common', () => { const rng = C.mulberry(7); let k = 0; for (let i = 0; i < 4000; i++) if (CATCH.wobbles(CATCH.probability(0.55, {}), rng).caught) k++; ok(k / 4000 > 0.5 && k / 4000 < 0.6, String(k / 4000)); });

/* ---------- species table ---------- */
const SP = C.SPECIES;
t('64 species', () => eq(SP.length, 64));
t('numbers 1..64 in order', () => SP.forEach((s, i) => eq(s.no, i + 1)));
t('unique ids', () => eq(new Set(SP.map((s) => s.id)).size, 64));
t('unique names', () => eq(new Set(SP.map((s) => s.name)).size, 64));
t('evo targets exist and are stage+1 same family', () => SP.forEach((s) => { if (!s.evo) return; const to = C.SPECIES_BY_ID[s.evo]; ok(to, s.id + ' evo'); eq(to.stage, s.stage + 1, s.id); eq(to.fam, s.fam, s.id); }));
t('stage 2+ has a parent', () => SP.forEach((s) => { if (s.stage > 1) ok(SP.some((p) => p.evo === s.id), s.id); }));
t('every kind is a known painter', () => SP.forEach((s) => ok(C.KIND_LIST.indexOf(s.kind) >= 0, s.kind)));
t('38 painters, all used', () => { eq(C.KIND_LIST.length, 38); C.KIND_LIST.forEach((k) => ok(SP.some((s) => s.kind === k), k)); });
t('motions valid', () => SP.forEach((s) => ok(C.MOTIONS.indexOf(s.motion) >= 0, s.id)));
t('gates valid', () => SP.forEach((s) => ok(s.gate === null || C.GATES.indexOf(s.gate) >= 0, s.id)));
t('creche ids map to figures', () => { const cr = SP.filter((s) => s.creche); eq(cr.map((s) => s.creche).sort(), ['camel1', 'camel2', 'camel3', 'donkey', 'dove', 'lamb', 'ox']); cr.forEach((s) => ok(C.FIGURES.indexOf(s.creche) >= 0)); });
t('palettes are 3 hex colors', () => SP.forEach((s) => { [s.pal, s.gpal].forEach((p) => { eq(p.length, 3); p.forEach((c) => ok(/^#[0-9a-f]{6}$/i.test(c), s.id + ' ' + c)); }); }));
t('10 tier 2 species (the ones the manifest marks)', () => eq(SP.filter((s) => s.tier === 2).length, 10));
t('every family has a name', () => SP.forEach((s) => ok(C.FAMILY[s.fam], s.fam)));
t('descriptions ASCII and short', () => SP.forEach((s) => { ok(/^[\x20-\x7e]+$/.test(s.desc), s.id); ok(s.desc.length < 220, s.id); }));
t('no trademarked names', () => SP.forEach((s) => ok(!/rudolph|frosty|grinch|krampus|santa|elf on/i.test(s.name + s.desc), s.id)));
t('Catholic species 44..64 all gated', () => SP.filter((s) => s.no >= 44).forEach((s) => ok(s.gate, s.id)));
t('legendaries', () => eq(SP.filter((s) => s.rar === 'legendary').map((s) => s.id), ['aurorastag', 'starlingbeth']));

/* ---------- calendar ---------- */
t('2026-27 values', () => {
  const i = C.seasonInfo(2026);
  eq(ymd(i.advent1), '2026-11-29'); eq(ymd(i.gaudete), '2026-12-13'); eq(ymd(i.fourth), '2026-12-20');
  eq(ymd(i.holyFamily), '2026-12-27'); eq(ymd(i.epiphany), '2027-01-03'); eq(ymd(i.baptism), '2027-01-10');
});
t('2027-28 values', () => { const i = C.seasonInfo(2027); eq(ymd(i.advent1), '2027-11-28'); eq(ymd(i.epiphany), '2028-01-02'); eq(ymd(i.baptism), '2028-01-09'); });
t('2022 Christmas on Sunday', () => { const i = C.seasonInfo(2022); eq(ymd(i.fourth), '2022-12-18'); eq(ymd(i.holyFamily), '2022-12-30'); eq(ymd(i.epiphany), '2023-01-08'); eq(ymd(i.baptism), '2023-01-09'); });
t('seasonFor boundaries', () => {
  eq(C.seasonFor(at(2026, 11, 28)), 'winter'); eq(C.seasonFor(at(2026, 11, 29)), 'advent'); eq(C.seasonFor(at(2026, 12, 24, 23)), 'advent');
  eq(C.seasonFor(at(2026, 12, 25, 0, 1)), 'christmas'); eq(C.seasonFor(at(2027, 1, 10, 22)), 'christmas'); eq(C.seasonFor(at(2027, 1, 11)), 'winter');
  eq(C.seasonFor(at(2027, 7, 4)), 'winter'); eq(C.seasonFor(at(2028, 1, 9)), 'christmas'); eq(C.seasonFor(at(2028, 1, 10)), 'winter');
});

/* ---------- gates ---------- */
const S = C.SPECIES_BY_ID;
const w = (id, d, night) => C.speciesWeight(S[id], night == null ? C.isNight(d) : night, d);
t('no camel on Dec 24', () => { eq(w('caspardune', at(2026, 12, 24, 10)), 0); ok(w('caspardune', at(2026, 12, 25, 10)) > 0); });
t('Gaudewick only Dec 13-19 2026', () => { eq(w('gaudewick', at(2026, 12, 12)), 0); ok(w('gaudewick', at(2026, 12, 13)) > 0); ok(w('gaudewick', at(2026, 12, 19, 23)) > 0); eq(w('gaudewick', at(2026, 12, 20)), 0); });
t('Starling only at night Dec 24 17:00 to Jan 3', () => {
  eq(w('starlingbeth', at(2026, 12, 24, 16, 59)), 0); ok(w('starlingbeth', at(2026, 12, 24, 17, 0)) > 0);
  eq(w('starlingbeth', at(2026, 12, 28, 13)), 0); ok(w('starlingbeth', at(2026, 12, 28, 21)) > 0); ok(w('starlingbeth', at(2027, 1, 3, 22)) > 0);
  ok(w('starlingbeth', at(2027, 1, 4, 2)) > 0, 'night of Jan 3 into Jan 4 morning'); eq(w('starlingbeth', at(2027, 1, 4, 21)), 0);
});
t('Midnight Chime only Dec 24 20:00 to Dec 25', () => { eq(w('midnightchime', at(2026, 12, 24, 19, 59)), 0); ok(w('midnightchime', at(2026, 12, 24, 20)) > 0); ok(w('midnightchime', at(2026, 12, 25, 23, 50)) > 0); eq(w('midnightchime', at(2026, 12, 26, 0, 10)), 0); });
t('Purplewick in Advent only', () => { ok(w('purplewick', at(2026, 12, 1)) > 0); eq(w('purplewick', at(2026, 12, 25)), 0); });
t('Aurora Stag daylight only', () => { ok(w('aurorastag', at(2027, 3, 1, 12)) > 0); eq(w('aurorastag', at(2027, 3, 1, 21)), 0); });
t('winter season spawns zero Catholic species over 10000 picks', () => {
  const rng = C.mulberry(42); const d = at(2027, 2, 14, 12); let bad = 0;
  for (let i = 0; i < 10000; i++) { const sp = C.pickSpecies(i % 2 === 0, rng, false, d); if (C.isCatholic(sp)) bad++; }
  eq(bad, 0);
});
t('Christmas season spawns some Catholic species', () => { const rng = C.mulberry(9); const d = at(2026, 12, 27, 12); let k = 0; for (let i = 0; i < 3000; i++) if (C.isCatholic(C.pickSpecies(false, rng, false, d))) k++; ok(k > 100, String(k)); });
t('pickSpecies honors filter', () => { const rng = C.mulberry(3); for (let i = 0; i < 200; i++) eq(C.pickSpecies(false, rng, false, at(2026, 12, 20), (s) => s.fam === 'snowman').fam, 'snowman'); });

/* ---------- levels ---------- */
t('level curve from 177', () => { eq(C.xpForLevel(2), 600); eq(C.levelFor(0), 1); eq(C.levelFor(600), 2); eq(C.levelFor(1e9), 30); });

/* ---------- daily quests ---------- */
t('daily quests deterministic', () => { eq(JSON.stringify(C.questsFor('2026-12-20', 1)), JSON.stringify(C.questsFor('2026-12-20', 1))); });
t('daily quests differ by day', () => { const a = new Set(); for (let d = 1; d <= 20; d++) a.add(JSON.stringify(C.questsFor('2026-12-' + String(d).padStart(2, '0'), 2))); ok(a.size > 15); });
t('three quests, first is catch, unique kinds', () => { for (let d = 1; d <= 28; d++) { const q = C.questsFor('2027-02-' + String(d).padStart(2, '0'), 3); eq(q.length, 3); eq(q[0].k, 'catch'); eq(new Set(q.map((x) => x.k)).size, 3); } });
t('gift quest only with 2+ hunters', () => { for (let d = 1; d <= 28; d++) { const q = C.questsFor('2027-02-' + String(d).padStart(2, '0'), 1); ok(!q.some((x) => x.k === 'gift')); } let seen = 0; for (let d = 1; d <= 300; d++) { if (C.questsFor('k' + d, 3).some((x) => x.k === 'gift')) seen++; } ok(seen > 0); });
t('quest text is ASCII', () => { for (let d = 1; d <= 30; d++) C.questsFor('2026-11-' + d, 2).forEach((q) => ok(/^[\x20-\x7e]+$/.test(q.text))); });

/* ---------- side quests ---------- */
function run(events, date, state) {
  state = state || {}; const all = { steps: [], rewards: [] };
  for (const e of events) { const r = C.sqEvent(state, e, e.date || date); state = r.state; all.steps.push(...r.completedSteps); all.rewards.push(...r.rewards); }
  return { state, steps: all.steps, rewards: all.rewards };
}
const done = (r, id) => !!(r.state[id] && r.state[id].done);
t('9 side quests', () => eq(C.SIDEQUESTS.length, 9));
t('Lost Sheep completes', () => {
  const d = at(2027, 3, 3);
  const r = run([{ type: 'catch', sp: 'lambkin', hint: true }, { type: 'catch', sp: 'lambkin' }, { type: 'catch', sp: 'lambkin', hint: true }, { type: 'catch', sp: 'lambkin', hint: true }, { type: 'catch', sp: 'lambkin', hint: true, glow: true }, { type: 'home' }], d);
  ok(done(r, 'lostsheep')); eq(r.rewards[0].reward.figs, ['shepherds']);
});
t('Lost Sheep step 3 needs glow', () => { const d = at(2027, 3, 3); const r = run([1, 2, 3].map(() => ({ type: 'catch', sp: 'lambkin', hint: true })), d); eq(r.state.lostsheep.step, 2); });
t('Las Posadas window and walk', () => {
  const ev = [{ type: 'walk', m: 250 }, { type: 'walk', m: 120 }, { type: 'walk', m: 300 }, { type: 'walk', m: 300 }];
  ok(done(run(ev, at(2026, 12, 18)), 'posadas'));
  ok(!run(ev, at(2026, 12, 15)).state.posadas);
  ok(!run(ev, at(2026, 12, 25)).state.posadas);
});
t('Las Posadas rewards stable and candle skin', () => { const r = run([{ type: 'walk', m: 900 }, { type: 'walk', m: 300 }, { type: 'walk', m: 300 }], at(2026, 12, 20)); ok(done(r, 'posadas')); eq(r.rewards.find((x) => x.id === 'posadas').reward.skin, 'candle'); });
t('Workshop Woes', () => {
  const d = at(2027, 6, 1);
  const r = run(['tinker', 'deer', 'nutcracker', 'present', 'bell', 'bauble', { type: 'photo', fams: ['deer'] }, { type: 'photo', fams: ['present'] }].map((f) => typeof f === 'string' ? { type: 'catch', fam: f } : f), d);
  ok(done(r, 'workshop'));
});
t('Snowman Builder window', () => {
  const ev = [{ type: 'catch', fam: 'snowman' }, { type: 'catch', fam: 'snowman' }, { type: 'catch', fam: 'snowman' }, { type: 'photo', fams: [] }];
  ok(done(run(ev, at(2027, 2, 20)), 'snowman')); ok(!run(ev, at(2027, 3, 2)).state.snowman);
});
t('Gloria Night on Dec 24 20:00', () => {
  const ev = [{ type: 'catch', fam: 'ginger' }, { type: 'hunt' }, { type: 'catch', fam: 'ginger' }];
  ok(done(run(ev, at(2026, 12, 24, 20)), 'gloria')); ok(done(run(ev, at(2026, 12, 25, 9)), 'gloria'));
  ok(!run(ev, at(2026, 12, 24, 16)).state.gloria); ok(!run(ev, at(2026, 12, 26, 9)).state.gloria);
});
t('Wenceslas needs 2 distinct hunters on Dec 26', () => {
  const r1 = run([{ type: 'gift', toHid: 'a' }, { type: 'gift', toHid: 'a' }], at(2026, 12, 26)); ok(!done(r1, 'wenceslas'));
  const r2 = run([{ type: 'gift', toHid: 'a' }, { type: 'gift', toHid: 'b' }], at(2026, 12, 26)); ok(done(r2, 'wenceslas'));
  ok(!run([{ type: 'gift', toHid: 'a' }, { type: 'gift', toHid: 'b' }], at(2026, 12, 27)).state.wenceslas);
});
t('Holy Innocents youngest on Dec 28', () => {
  ok(!done(run([{ type: 'gift', toHid: 'a' }], at(2026, 12, 28)), 'innocents'));
  ok(done(run([{ type: 'gift', toHid: 'a', toKid: true }], at(2026, 12, 28)), 'innocents'));
  ok(!run([{ type: 'gift', toHid: 'a', toKid: true }], at(2026, 12, 29)).state.innocents);
});
t('Mary Mother of God Jan 1', () => {
  ok(done(run([{ type: 'catch', sp: 'shardling' }, { type: 'catch', sp: 'peacewing' }, { type: 'catch', sp: 'shardling' }], at(2027, 1, 1)), 'marymother'));
  ok(!run([{ type: 'catch', sp: 'peacewing' }], at(2027, 1, 2)).state.marymother);
});
t('Follow the Star with spawns and chalk', () => {
  const r = run([{ type: 'walk', m: 500 }, { type: 'walk', m: 700 }, { type: 'walk', m: 300 }, { type: 'photo', fams: [] }], at(2027, 1, 3));
  ok(done(r, 'followstar')); eq(r.steps.filter((s) => s.id === 'followstar' && s.spawn).map((s) => s.spawn[0]), ['goldgleam', 'incensa', 'myrrhwisp']);
  ok(done(run([{ type: 'walk', m: 1500 }, { type: 'walk', m: 500 }, { type: 'walk', m: 500 }, { type: 'photo' }], at(2027, 1, 10)), 'followstar'), 'grace week');
  ok(!run([{ type: 'walk', m: 500 }], at(2027, 1, 11)).state.followstar, 'after grace');
  ok(!run([{ type: 'walk', m: 500 }], at(2026, 12, 24)).state.followstar, 'before Christmas');
});
t('every side quest unavailable on some day of the year', () => {
  C.SIDEQUESTS.forEach((q) => { if (q.id === 'lostsheep' || q.id === 'workshop') return; let off = false; for (let d = 0; d < 366; d++) { if (!C.sqAvailable(q.id, new Date(2026, 0, 1 + d, 21))) { off = true; break; } } ok(off, q.id); });
});
t('sqEvent is pure', () => { const st = { posadas: { step: 1, prog: 10, done: false } }; const s0 = JSON.stringify(st); C.sqEvent(st, { type: 'walk', m: 400 }, at(2026, 12, 20)); eq(JSON.stringify(st), s0); });
t('done quest ignores events', () => { const st = { workshop: { step: 2, prog: 0, done: true } }; const r = C.sqEvent(st, { type: 'catch', fam: 'tinker' }, at(2027, 3, 1)); eq(r.completedSteps.length, 0); });
t('reward ornaments and skins exist', () => C.SIDEQUESTS.forEach((q) => { (q.reward.orn || []).forEach((o) => ok(C.ORN_BY_ID[o], o)); if (q.reward.skin) ok(C.SKINS.some((s) => s.id === q.reward.skin)); (q.reward.figs || []).forEach((f) => ok(C.FIGURES.indexOf(f) >= 0, f)); }));
t('about 30 ornaments, unique', () => { ok(C.ORNAMENTS.length >= 28); eq(new Set(C.ORNAMENTS.map((o) => o.id)).size, C.ORNAMENTS.length); });
t('family ornament sources are real families', () => C.ORNAMENTS.forEach((o) => { if (o.src.indexOf('fam:') === 0) ok(C.FAMILY[o.src.slice(4)], o.src); }));

/* ---------- Nativity scene ---------- */
t('creche on Dec 20 without Posadas has no holy figures', () => { const f = C.crecheFigures({}, at(2026, 12, 20), {}); ok(!f.mary && !f.child && !f.magi); });
t('Mary and Joseph from Dec 24, Child from Dec 25', () => { const a = C.crecheFigures({}, at(2026, 12, 24), {}); ok(a.mary && a.joseph && !a.child); ok(C.crecheFigures({}, at(2026, 12, 25), {}).child); });
t('Posadas places Mary and Joseph early', () => ok(C.crecheFigures({}, at(2026, 12, 21), { posadas: { done: true } }).mary));
t('Magi on Epiphany only when Follow the Star is done', () => { ok(!C.crecheFigures({}, at(2027, 1, 3), {}).magi); ok(!C.crecheFigures({}, at(2027, 1, 2), { followstar: { done: true } }).magi); ok(C.crecheFigures({}, at(2027, 1, 3), { followstar: { done: true } }).magi); });
t('camels move near on Epiphany', () => { ok(!C.crecheFigures({ camel1: 1 }, at(2027, 1, 2), {}).camelsNear); ok(C.crecheFigures({ camel1: 1 }, at(2027, 1, 3), {}).camelsNear); });
t('rests after Baptism', () => { const f = C.crecheFigures({}, at(2027, 1, 11), {}); ok(f.resting && !f.child && !f.mary); });

/* ---------- misc ---------- */
t('chalk blessing', () => { eq(C.chalk(2027), '20+C+M+B+27'); eq(C.chalk(2028), '20+C+M+B+28'); });
t('core source ASCII', () => ok(/^[\x00-\x7f]*$/.test(src)));

/* =====================================================================
   Session B: Family Party, sync documents, gifts, boss, sign-in, leaderboard
   ===================================================================== */
const CODE = 'K7MQ4D';
function mk(hid, name, o) {
  o = o || {};
  const caught = (o.caught || []).map((s, i) => ({ u: hid + i, s, g: (o.glow || []).indexOf(s) >= 0 ? 1 : 0, t: 1, gr: '', cv: 0 }));
  return { id: hid, hid, name, color: o.color || 0, xp: o.xp || 0, level: C.levelFor(o.xp || 0), candy: o.candy || {}, caught, seen: {}, stats: { throws: 0, catches: caught.length }, kid: false,
    orn: { own: (o.orn || []).map((id) => ({ id, t: 1 })), place: o.place || [] }, figs: o.figs || {}, skins: ['star'], skin: 'star', sq: o.sq || {}, gifts: { out: o.out || [], got: [] }, pc: o.pc || [], bh: o.bh || {}, famFirst: {}, lastCatchDay: '', sy: o.sy || { dev: o.dev || 'devA', devAt: 100, ggot: [], lb: o.lb } };
}
const NOW = new Date(2026, 11, 20, 14, 0, 0).getTime();
const docOf = (list) => { const d = C.emptyDoc(); list.forEach(([p, ctx]) => { const H = C.hunterDoc(p, Object.assign({ dev: p.sy.dev, now: NOW, qdone: 0 }, ctx || {})); H.up = NOW; H.seen = NOW; d.hunters[p.hid] = H; }); return d; };

t('partySpawns identical across runs, different across slots and codes', () => {
  const a = C.partySpawns(CODE, 29000000, false, new Date(29000000 * 60000)), b = C.partySpawns(CODE, 29000000, false, new Date(29000000 * 60000));
  eq(a, b); ok(a.length === 1);
  const c = C.partySpawns(CODE, 29000001, false, new Date(29000001 * 60000)), d = C.partySpawns('ABCDE2', 29000000, false, new Date(29000000 * 60000));
  ok(JSON.stringify(a) !== JSON.stringify(c)); ok(JSON.stringify(a) !== JSON.stringify(d));
  eq(a[0].id, CODE + ':29000000:0'); ok(a[0].bearing >= 0 && a[0].bearing < 360 && a[0].life === 90);
});
t('partySpawns: 2 at night or with 3+ hunters, none without a code', () => {
  eq(C.partySpawns(CODE, 5, true, new Date(2026, 11, 20, 22)).length, 2); eq(C.partySpawns(CODE, 5, false, new Date(2026, 11, 20, 12), 3).length, 2); eq(C.partySpawns('', 5, false).length, 0);
});
t('party bearings in adjacent slots are at least 70 degrees apart', () => {
  for (let slot = 1000; slot < 1400; slot++) {
    const a = C.partySpawns(CODE, slot, true, new Date(2026, 11, 20, 22)), b = C.partySpawns(CODE, slot + 1, true, new Date(2026, 11, 20, 22));
    for (const x of a) for (const y of b) ok(C.angDist(x.bearing, y.bearing) >= 70, slot + ' ' + x.bearing + ' ' + y.bearing);
  }
});
t('party spawns respect season gates (no camels on Dec 24, winter has no Catholic species)', () => {
  const d = new Date(2026, 11, 24, 12); let n = 0;
  for (let s = 0; s < 400; s++) for (const p of C.partySpawns('ZZZ222', s, false, d, 3)) { n++; ok(!['caspardune', 'melchidune', 'balthadune'].includes(p.sp)); }
  ok(n >= 800);
  for (let s = 0; s < 600; s++) for (const p of C.partySpawns('ZZZ222', s, false, new Date(2027, 5, 10, 12), 3)) ok(!C.isCatholic(C.SPECIES_BY_ID[p.sp]));
});
t('compass math: bearing to yaw and back, east is on the right of a north-facing view', () => {
  const rad = Math.PI / 180;
  const offE = C.compassOffset(0, 90); ok(Math.abs(C.yawForBearing(offE, 90)) < 1e-9);
  const offW = C.compassOffset(0, 270); ok(Math.abs(Math.abs(C.yawForBearing(offW, 90)) - Math.PI) < 1e-9);
  const offN = C.compassOffset(0, 0); ok(C.yawForBearing(offN, 90) < 0 && Math.abs(C.yawForBearing(offN, 90) + 90 * rad) < 1e-9);
  ok(Math.abs(C.compassOffset(30 * rad, 60) - (30 * rad + 60 * rad)) < 1e-9);
  ok(Math.abs(C.bearingForYaw(offE, C.yawForBearing(offE, 123)) - 123) < 1e-6);
  eq(C.dirName(0), 'north'); eq(C.dirName(90), 'east'); eq(C.dirName(225), 'south-west');
});
t('sha256 known answers and PIN hash', () => {
  eq(C.sha256hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  eq(C.sha256hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  const h = C.pinHash('hid123', '4821'); ok(C.pinOk('hid123', '4821', h)); ok(!C.pinOk('hid123', '4822', h)); ok(!C.pinOk('other', '4821', h)); ok(C.pinOk('x', '', ''));
});
t('join link round trip and bad links', () => {
  const link = C.joinLink('https://script.google.com/macros/s/AKfy_x-9/exec', 'pass phrase 12+', CODE);
  ok(link.indexOf('#join=') > 0 && /^[\x00-\x7f]+$/.test(link));
  const j = C.parseJoin(link.slice(link.indexOf('#'))); eq(j, { u: 'https://script.google.com/macros/s/AKfy_x-9/exec', p: 'pass phrase 12+', c: CODE });
  eq(C.parseJoin('#join=!!!'), null); eq(C.parseJoin('#nothing'), null); eq(C.parseJoin('#join=' + C.b64uEnc(JSON.stringify({ u: 'x', p: 'y', c: 'bad' }))), null);
  eq(C.b64uDec(C.b64uEnc('caf\u00e9 \u2605')), 'caf\u00e9 \u2605');
});
t('sync setup link round trip, carries no party, rejects bad links', () => {
  const l = C.syncLink('https://script.google.com/macros/s/AKfy_x-9/exec', 'pass phrase 12+');
  ok(l.indexOf('#sync=') > 0 && /^[\x00-\x7f]+$/.test(l));
  eq(C.parseSync(l.slice(l.indexOf('#'))), { u: 'https://script.google.com/macros/s/AKfy_x-9/exec', p: 'pass phrase 12+' });
  eq(C.parseSync('#sync=!!'), null); eq(C.parseSync('#join=abc'), null); eq(C.parseJoin(l.slice(l.indexOf('#'))), null);
  eq(C.parseSync('#sync=' + C.b64uEnc(JSON.stringify({ u: '', p: 'x' }))), null);
});
t('mergeDoc keeps both devices concurrent edits and never overwrites a foreign subtree', () => {
  const a = mk('hidA', 'Ava', { dev: 'devA', xp: 500, caught: ['crumbkin'] }), b = mk('hidB', 'Ben', { dev: 'devB', xp: 100, caught: ['flurrby'] });
  const base = docOf([[a], [b]]);
  const aNew = mk('hidA', 'Ava', { dev: 'devA', xp: 900, caught: ['crumbkin', 'fawnlet'] });
  const localA = docOf([[aNew]]); localA.hunters.hidA.up = NOW + 10;
  const bNew = mk('hidB', 'Ben', { dev: 'devB', xp: 300, caught: ['flurrby', 'tinkit'] });
  const localB = docOf([[bNew]]); localB.hunters.hidB.up = NOW + 20;
  const r1 = C.mergeDoc(base, localA, 'devA'), r2 = C.mergeDoc(r1, localB, 'devB');
  eq(r2.hunters.hidA.pf.xp, 900); eq(r2.hunters.hidB.pf.xp, 300); eq(r2.hunters.hidA.sb, 2); eq(r2.hunters.hidB.sb, 2);
  const stale = docOf([[mk('hidB', 'Ben', { dev: 'devB', xp: 1 })]]); const r3 = C.mergeDoc(r2, stale, 'devA'); eq(r3.hunters.hidB.pf.xp, 300);
  const claim = mk('hidA', 'Ava', { dev: 'devC', xp: 950 }); claim.sy.devAt = 500; claim.sy.claim = 1; const lc = docOf([[claim]]); lc.hunters.hidA.up = NOW + 30;
  const r4 = C.mergeDoc(r2, lc, 'devC'); eq(r4.hunters.hidA.dev, 'devC');
  const oldA = docOf([[mk('hidA', 'Ava', { dev: 'devA', xp: 2000 })]]); oldA.hunters.hidA.devAt = 100; const r5 = C.mergeDoc(r4, oldA, 'devA'); eq(r5.hunters.hidA.dev, 'devC');
  const gone = C.mergeDoc(r2, { v: 1, hunters: { hidB: { n: 'Ben', dev: 'devB', devAt: 100, gone: NOW + 100, up: NOW + 100 } } }, 'devB'); ok(gone.hunters.hidB.gone);
  const back = C.mergeDoc(gone, localB, 'devB'); ok(back.hunters.hidB.gone);
});
t('gift claim is idempotent, sender prune after claim, 14 day expiry', () => {
  const giver = mk('hidA', 'Ava', { dev: 'devA', out: [{ id: 'g1', toHid: 'hidB', k: 'candy', fam: 'ginger', n: 5, t: NOW, remote: 1, from: 'Ava' }, { id: 'g2', toHid: 'hidB', k: 'creature', sp: 'flurrby', t: NOW, remote: 1, from: 'Ava' }] });
  const rec = mk('hidB', 'Ben', { dev: 'devB' });
  let doc = docOf([[giver], [rec]]);
  eq(C.pendingGifts(doc, ['hidB']).map((g) => g.id).sort(), ['g1', 'g2']); eq(C.pendingGifts(doc, ['hidA']), []);
  ok(C.claimGift(rec.sy, 'g1')); ok(!C.claimGift(rec.sy, 'g1'));
  doc = docOf([[giver], [rec]]); eq(C.pendingGifts(doc, ['hidB']).map((g) => g.id), ['g2']);
  eq(C.pruneGout(doc.hunters.hidA.gout, doc).map((x) => x.id), ['g2']);
  const old = C.clone(doc); old.hunters.hidA.gout[0].t = NOW - 15 * 86400000; C.pruneDoc(old, NOW); ok(!old.hunters.hidA.gout.some((x) => x.id === 'g1'));
});
t('teamCatches needs two distinct hunters within 5 minutes and pays once', () => {
  const a = mk('hidA', 'Ava', { dev: 'devA', pc: [{ s: CODE + ':1:0', t: NOW, sp: 'flurrby' }, { s: CODE + ':2:0', t: NOW, sp: 'crumbkin' }] });
  const b = mk('hidB', 'Ben', { dev: 'devB', pc: [{ s: CODE + ':1:0', t: NOW + 200000, sp: 'flurrby' }, { s: CODE + ':2:0', t: NOW + 400000, sp: 'crumbkin' }] });
  const doc = docOf([[a], [b]]);
  eq(C.teamCatches(doc, 'hidA', []).map((x) => x.s), [CODE + ':1:0']); eq(C.teamCatches(doc, 'hidA', [CODE + ':1:0']), []); eq(C.teamCatches(docOf([[a]]), 'hidA', []), []);
});
t('boss: totals, hit values, bearing steps, win and expiry', () => {
  const host = mk('hidA', 'Ava', { dev: 'devA', bh: { b1: 15 }, sy: { dev: 'devA', devAt: 1, ggot: [], boss: { id: 'b1', start: NOW, end: NOW + 1800000, hp: 40, bearing: 100 } } });
  const kid = mk('hidB', 'Ben', { dev: 'devB', bh: { b1: 30 } });
  const doc = docOf([[host], [kid]]);
  eq(C.bossTotal(doc, 'b1'), 45); eq(C.bossHits('nice', false), 1); eq(C.bossHits('great', false), 2); eq(C.bossHits('excellent', false), 3); eq(C.bossHits('excellent', true), 4); eq(C.bossHits('', true), 2);
  const st = C.bossState(doc, NOW + 60000); ok(st.won && !st.active); eq(st.hp, 40);
  eq(C.bossBearing(doc.hunters.hidA.boss, NOW), 100); eq(C.bossBearing(doc.hunters.hidA.boss, NOW + 300000), 190); eq(C.bossBearing(doc.hunters.hidA.boss, NOW + 1500000), 190);
  const low = C.clone(doc); low.hunters.hidB.bh.b1 = 5; ok(C.bossState(low, NOW + 60000).active); ok(C.bossState(low, NOW + 1900000).over);
  C.pruneDoc(low, NOW + 3 * 86400000); ok(!low.hunters.hidA.boss);
});
t('pruneDoc: old hunters dropped, doc with 8 full hunters stays under 100 KB', () => {
  const sp = C.SPECIES.map((s) => s.id), list = [];
  for (let i = 0; i < 8; i++) {
    const caught = []; for (let k = 0; k < 400; k++) caught.push(sp[(k * 7 + i) % 64]);
    const place = []; for (let k = 0; k < 24; k++) place.push({ id: C.ORNAMENTS[k].id, slot: k });
    const p = mk('hid' + i, 'Hunter number ' + i, { dev: 'dev' + i, xp: 90000 + i, caught, candy: { ginger: 40, snowman: 33, deer: 5, yeti: 9, bear: 12, fox: 9, owl: 3, tinker: 8, cane: 20, bauble: 4 }, orn: C.ORNAMENTS.map((o) => o.id), place, figs: { ox: 1, donkey: 1, lamb: 1, dove: 1, camel1: 1, camel2: 1, camel3: 1, angel: 1, shepherds: 1, stable: 1 },
      sq: { lostsheep: { step: 3, prog: 0, done: false }, posadas: { step: 3, prog: 0, done: true }, gloria: { step: 1, prog: 0, done: true } }, bh: { b1: 40, b2: 33 }, pc: Array.from({ length: 50 }, (_, k) => ({ s: CODE + ':' + k + ':0', t: NOW, sp: 'flurrby' })), out: Array.from({ length: 6 }, (_, k) => ({ id: 'g' + k, toHid: 'hid0', k: 'creature', sp: 'flurrby', t: NOW, remote: 1, from: 'x' })) });
    p.stats = Object.fromEntries(['throws', 'hits', 'catches', 'fled', 'nice', 'great', 'excellent', 'curves', 'evolves', 'sent', 'walkM', 'photos', 'questsDone', 'gifts', 'sideDone', 'hunts'].map((k) => [k, 99999]));
    p.sy.ggot = Array.from({ length: 80 }, (_, k) => 'gift' + k);
    list.push([p]);
  }
  const doc = docOf(list); C.pruneDoc(doc, NOW); const size = JSON.stringify(doc).length;
  ok(size < 100000, 'size ' + size); eq(doc.hunters.hid0.pc.length, 40); ok(doc.hunters.hid0.ggot.length <= 60);
  ok(JSON.stringify(doc.hunters.hid0.pf).length < 3000, 'pf ' + JSON.stringify(doc.hunters.hid0.pf).length);
  const stale = C.clone(doc); stale.hunters.hid3.seen = NOW - 61 * 86400000; stale.hunters.hid3.up = NOW - 61 * 86400000; stale.hunters.hid4.gone = NOW - 61 * 86400000;
  C.pruneDoc(stale, NOW); ok(!stale.hunters.hid3 && !stale.hunters.hid4 && stale.hunters.hid5);
});
t('portable profile: round trip, max fold keeps unsynced gains, sign-in rebuilds a profile', () => {
  const a = mk('hidA', 'Ava', { dev: 'devA', xp: 4000, caught: ['crumbkin', 'crumbkin', 'flurrby', 'oxmund'], glow: ['flurrby'], candy: { ginger: 7 }, orn: ['goldball'], place: [{ id: 'goldball', slot: 3 }], figs: { ox: 5 }, sq: { lostsheep: { step: 2, prog: 0, done: false } } });
  a.stats.excellent = 4;
  const pf = C.pfFromProfile(a);
  const fresh = mk('hidA', 'Ava', { dev: 'devB' }); fresh.sy = {}; C.applyPf(fresh, pf, 5);
  eq(fresh.xp, 4000); eq(fresh.caught.filter((c) => c.s === 'crumbkin').length, 2); eq(fresh.caught.filter((c) => c.s === 'flurrby' && c.g).length, 1); eq(fresh.candy.ginger, 7);
  ok(fresh.orn.own.some((o) => o.id === 'goldball')); eq(fresh.orn.place, [{ id: 'goldball', slot: 3 }]); ok(fresh.figs.ox); eq(fresh.sq.lostsheep.step, 2); eq(fresh.stats.excellent, 4);
  C.applyPf(fresh, pf, 6); eq(fresh.caught.length, 4); eq(fresh.xp, 4000);
  const remotePf = C.clone(pf); remotePf.xp = 5000;
  const local = C.clone(pf); local.xp = 4600; local.cnt['43'] = [1, 0]; local.stats.excellent = 9; local.sq.lostsheep = [3, 0, 0]; local.orn = local.orn.concat(['bluestar']);
  const folded = C.foldPf(remotePf, local);
  eq(folded.xp, 5000); eq(folded.cnt['43'], [1, 0]); eq(folded.stats.excellent, 9); eq(folded.sq.lostsheep, [3, 0, 0]); ok(folded.orn.indexOf('bluestar') >= 0); eq(folded.candy, remotePf.candy);
});
t('leaderboard: ranks, ties share a rank, day and week rollover, stale counters ignored', () => {
  const day = new Date(2026, 11, 20, 14), mon = new Date(2026, 11, 21, 9);
  const mkH = (hid, name, lb, xp, q) => { const p = mk(hid, name, { dev: 'dev' + hid, xp, caught: ['crumbkin'] }); p.sy.lb = lb; return Object.assign(C.hunterDoc(p, { dev: p.sy.dev, now: day.getTime(), qdone: q || 0 }), { hid }); };
  const L = (c, x) => Object.assign(C.lbRoll({}, day), { cDay: c, cWk: c * 3, xDay: x || 0 });
  const doc = C.emptyDoc(); [['a', 'Ava', L(5), 100], ['b', 'Ben', L(5), 900], ['c', 'Cy', L(2, 3), 5], ['d', 'Di', L(0), 7]].forEach(([h, n, lb, xp]) => { doc.hunters[h] = mkH(h, n, lb, xp); delete doc.hunters[h].hid; });
  let rows = C.leaderboard(doc, [], 'today', day.getTime(), 'devx');
  eq(rows.map((r) => r.name), ['Ava', 'Ben', 'Cy', 'Di']); eq(rows.map((r) => r.rank), [1, 1, 3, 4]); ok(rows[0].crown && rows[1].crown && !rows[2].crown); ok(rows[0].cloud);
  rows = C.leaderboard(doc, [], 'all', day.getTime(), 'devx'); eq(rows[0].name, 'Ben');
  rows = C.leaderboard(doc, [], 'week', day.getTime(), 'devx'); eq(rows[0].val, 15);
  rows = C.leaderboard(doc, [], 'today', mon.getTime(), 'devx'); ok(rows.every((r) => r.val === 0) && rows.every((r) => !r.crown));
  rows = C.leaderboard(doc, [], 'week', mon.getTime(), 'devx'); ok(rows.every((r) => r.val === 0));
  const me = mkH('a', 'Ava', L(9), 100); rows = C.leaderboard(doc, [me], 'today', day.getTime(), 'deva'); eq(rows[0].name, 'Ava'); eq(rows[0].val, 9); ok(!rows[0].cloud);
  eq(C.weekKey(new Date(2026, 11, 20)), '2026-12-14'); eq(C.weekKey(new Date(2026, 11, 21)), '2026-12-21');
  const lb = C.lbBump({}, { type: 'catch', glow: 1, grade: 'excellent', party: CODE }, day); eq([lb.cDay, lb.glows, lb.xDay, lb.pn, lb.pcode], [1, 1, 1, 1, CODE]);
  const lb2 = C.lbBump(lb, { type: 'catch', party: 'NEW222' }, day); eq([lb2.pn, lb2.pcode], [1, 'NEW222']);
  const lb3 = C.lbRoll(C.clone(lb2), mon); eq([lb3.cDay, lb3.cWk, lb3.glows], [0, 0, 1]);
});
t('Starbook bitmask', () => { const m = C.speciesMask(['crumbkin', C.SPECIES[63].id]); eq(m.length, 16); eq(C.maskCount(m), 2); eq(C.maskCount(C.maskOr(m, C.speciesMask(['flurrby']))), 3); });
t('boss species is separate from the 64', () => { eq(C.SPECIES.length, 64); ok(!C.SPECIES_BY_ID.frostyeti); ok(C.BOSS_SP.boss && C.BOSS_SP.stage === 3); });

console.log(pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
