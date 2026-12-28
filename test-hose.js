/* Hose abe: Wertung, Ablauf, Einsätze, geheime Karten und viele Partien mit vier Computergegnern. */
const fs = require('node:fs'), assert = require('node:assert/strict'), vm = require('node:vm'), path = require('node:path');
const src = ['engine.js', 'net.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
// eigener Zufallsgenerator, damit die übrigen Tests ihre Zahlenfolge behalten
let seed = Number(process.env.JASS_TEST_SEED || 20261228) >>> 0;
const math = Object.create(Math); math.random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
const ctx = vm.createContext({ Math: math, crypto: { getRandomValues: a => a.fill(3) }, localStorage: { getItem() {}, setItem() {}, removeItem() {} }, location: { search: '' }, document: { addEventListener() {}, removeEventListener() {} } });
const E = vm.runInContext(src + '\n;({newHose,dealHose,actHose,botHose,hoseScore,feuer,viewOf,validView,validAction})', ctx);
const c = (s, r) => s * 9 + r, plain = x => JSON.parse(JSON.stringify(x));

// Wertung: 6–9 nach Zahl, Banner bis König 10, Ass 11, je Farbe; drei gleiche Werte 30,5
assert.equal(E.hoseScore([c(0, 8), c(0, 4), c(0, 7)]), 31);
assert.equal(E.hoseScore([c(1, 0), c(1, 1), c(1, 2)]), 21);
assert.equal(E.hoseScore([c(1, 3), c(2, 8), c(3, 5)]), 11);
assert.equal(E.hoseScore([c(0, 2), c(1, 2), c(3, 2)]), 30.5);
assert.ok(E.feuer([c(0, 8), c(1, 8), c(2, 8)]) && !E.feuer([c(0, 7), c(1, 7), c(2, 7)]));

// Feste Lage: Geber ist Platz 0
const set = (hands, mid, lives = [3, 3, 3, 3]) => ({ g: 'hose', lives: [...lives], dealer: 0, round: 1, hands: hands.map(h => [...h]), extra: [], mid: [...mid], phase: 'play', turn: 1, knock: -1, turns: 4, note: '', noteP: -1, end: '', by: -1, losers: [], winner: -1 });
const H = [[c(0, 0), c(1, 1), c(2, 2)], [c(0, 4), c(0, 7), c(3, 0)], [c(1, 4), c(1, 5), c(3, 1)], [c(2, 6), c(2, 7), c(3, 2)]];
const M = [c(0, 8), c(1, 8), c(2, 8)];

{ // Tausch einer Karte, sofort 31
  const S = set(H, M);
  assert.ok(!E.actHose(S, 0, { t: 'knock' }), 'nur wer dran ist');
  assert.ok(!E.actHose(S, 1, { t: 'stay' }), 'behalten erst nach dem Klopfen');
  assert.ok(E.actHose(S, 1, { t: 'swap', h: c(3, 0), c: c(0, 8) }));
  assert.equal(S.end, '31'); assert.equal(S.by, 1); assert.deepEqual(plain(S.losers), [0]); assert.deepEqual(plain(S.lives), [2, 3, 3, 3]);
  assert.equal(S.mid[0], c(3, 0), 'abgelegte Karte liegt am selben Platz');
}
{ // Erste Runde: tauschen ist Pflicht, klopfen erst danach
  const S = set(H, [c(3, 3), c(3, 4), c(1, 0)]); S.turns = 0;
  for (const p of [1, 2, 3, 0]) {
    assert.ok(!E.actHose(S, p, { t: 'knock' }), 'in der ersten Runde nicht klopfen');
    assert.ok(!E.actHose(S, p, { t: 'stay' }));
    assert.equal(E.viewOf(S, p).first, true);
    assert.ok(!E.actHose(S, p, { t: 'swapall' }), 'gemischte Farben: nicht alle tauschen');
    assert.ok(E.actHose(S, p, { t: 'swap', h: S.hands[p][0], c: S.mid[2] }));
  }
  assert.equal(E.viewOf(S, 1).first, false); assert.ok(E.actHose(S, 1, { t: 'knock' }), 'ab der zweiten Runde');
  const T = set([[], H[1], [], H[3]], [c(3, 3), c(3, 4), c(1, 0)], [-1, 3, -1, 3]); T.turns = 0;
  for (const p of [1, 3]) assert.ok(E.actHose(T, p, { t: 'swap', h: T.hands[p][0], c: T.mid[2] })); assert.ok(E.actHose(T, 1, { t: 'knock' }), 'zu zweit reicht je ein Tausch');
}
{ // Drei gleiche Farben in der Mitte: nur alle nehmen oder klopfen
  const mono = [c(3, 3), c(3, 4), c(3, 6)];
  const S = set(H, mono);
  assert.ok(!E.actHose(S, 1, { t: 'swap', h: c(3, 0), c: c(3, 3) }), 'kein Einzeltausch');
  const K = set(H, mono); assert.ok(E.actHose(K, 1, { t: 'knock' }));
  assert.ok(!E.actHose(K, 2, { t: 'swap', h: c(1, 4), c: c(3, 3) })); assert.ok(E.actHose(K, 2, { t: 'stay' }), 'nach dem Klopfen auch behalten');
  assert.ok(E.actHose(S, 1, { t: 'swapall' })); assert.deepEqual(plain(S.hands[1]), mono);
  const F = set(H, mono); F.turns = 0; assert.ok(!E.actHose(F, 1, { t: 'knock' })); assert.ok(E.actHose(F, 1, { t: 'swapall' }), 'erste Runde: alle nehmen');
}
{ // Drei gleiche Werte in verschiedenen Farben (30,5): eine Karte oder alle drei
  const trio = [c(0, 5), c(1, 5), c(3, 5)];
  const S = set(H, trio);
  assert.ok(E.actHose(S, 1, { t: 'swapall' })); assert.deepEqual(plain(S.hands[1]), trio); assert.deepEqual(plain(S.mid), H[1]);
  const O = set(H, trio); assert.ok(E.actHose(O, 1, { t: 'swap', h: c(3, 0), c: c(0, 5) }), 'auch nur eine Karte');
  const F = set(H, trio); F.turns = 0; assert.ok(!E.actHose(F, 1, { t: 'knock' })); assert.ok(E.actHose(F, 1, { t: 'swapall' }), 'erste Runde: alle nehmen');
  const K = set(H, trio); assert.ok(E.actHose(K, 1, { t: 'knock' })); assert.ok(E.actHose(K, 2, { t: 'swapall' }), 'auch nach dem Klopfen');
  const A = set(H, M); assert.ok(E.actHose(A, 1, { t: 'swapall' })); assert.equal(A.end, 'feuer'); assert.equal(A.by, 1);
  assert.deepEqual(plain(E.botHose(set(H, trio), 1)), { t: 'swapall' }, 'Computer nimmt 30,5');
}
{ // Klopfen: jede andere Person ist noch genau einmal dran
  const S = set(H, [c(3, 3), c(3, 4), c(1, 0)]);
  assert.ok(E.actHose(S, 1, { t: 'knock' }));
  assert.ok(!E.actHose(S, 2, { t: 'knock' }), 'nur einmal klopfen');
  assert.ok(E.actHose(S, 2, { t: 'stay' })); assert.ok(E.actHose(S, 3, { t: 'stay' })); assert.equal(S.phase, 'play');
  assert.ok(E.actHose(S, 0, { t: 'stay' }));
  assert.equal(S.phase, 'round'); assert.equal(S.end, 'knock'); assert.deepEqual(plain(S.losers), [0]);
}
{ // Füür im Dach: alle anderen verlieren
  const S = set([H[0], [c(0, 8), c(1, 8), c(3, 0)], H[2], H[3]], [c(2, 8), c(3, 4), c(3, 5)]);
  assert.ok(E.actHose(S, 1, { t: 'swap', h: c(3, 0), c: c(2, 8) }));
  assert.equal(S.end, 'feuer'); assert.deepEqual(plain(S.losers), [0, 2, 3]); assert.deepEqual(plain(S.lives), [2, 3, 2, 2]);
}
{ // Gleichstand, schwimmen, ausscheiden und Sieg
  const tie = [[c(0, 0), c(1, 1), c(2, 2)], [c(0, 4), c(0, 7), c(0, 0)], [c(1, 0), c(2, 1), c(3, 2)], [c(2, 6), c(2, 7), c(3, 2)]];
  const S = set(tie, [c(3, 3), c(3, 4), c(1, 8)], [0, 1, 0, 0]);
  E.actHose(S, 1, { t: 'knock' }); for (const p of [2, 3, 0]) E.actHose(S, p, { t: 'stay' });
  assert.deepEqual(plain(S.losers), [0, 2], 'alle Tiefsten verlieren'); assert.deepEqual(plain(S.lives), [-1, 1, -1, 0]); assert.equal(S.phase, 'round');
  E.dealHose(S); assert.deepEqual(plain(S.hands.map(h => h.length)), [0, 3, 0, 3], 'wer draussen ist, bekommt keine Karten');
  const T = set([[], [c(0, 4), c(0, 7), c(3, 0)], [], [c(2, 0), c(1, 1), c(3, 2)]], [c(3, 3), c(3, 4), c(1, 8)], [-1, 1, -1, 0]);
  E.actHose(T, 1, { t: 'knock' }); assert.equal(T.turn, 3); E.actHose(T, 3, { t: 'stay' });
  assert.equal(T.phase, 'game'); assert.equal(T.winner, 1);
  const U = set([[], [c(0, 0), c(1, 1), c(2, 2)], [], [c(1, 0), c(2, 1), c(3, 2)]], [c(3, 3), c(3, 4), c(1, 8)], [-1, 0, -1, 0]);
  E.actHose(U, 1, { t: 'knock' }); E.actHose(U, 3, { t: 'stay' });
  assert.deepEqual(plain(U.losers), [], 'müssten alle raus, zählt die Runde nicht'); assert.equal(U.phase, 'round');
}
{ // Geber: behalten oder alle wechseln
  for (const t of ['keep', 'redeal']) {
    let S; do S = E.newHose(); while (S.phase !== 'dealer');
    const d = S.turn, own = plain(S.hands[d]), second = plain(S.extra);
    assert.equal(d, S.dealer); assert.ok(E.actHose(S, d, { t }));
    assert.deepEqual(plain(S.mid), t === 'keep' ? second : own); assert.deepEqual(plain(S.hands[d]), t === 'keep' ? own : second);
  }
}
assert.ok(E.validAction({ t: 'swap', h: 0, c: 35 }) && !E.validAction({ t: 'swap', h: 0 }) && E.validAction({ t: 'knock' }));

// Viele Partien: jede endet, keine Karte doppelt, fremde Karten bleiben geheim
const ends = { knock: 0, 31: 0, feuer: 0 }; let longest = 0, rounds = 0;
for (let g = 0; g < 1500; g++) {
  const S = E.newHose(); let k = 0;
  while (S.phase !== 'game') {
    assert.ok(++k < 4000, 'Partie endet nicht');
    const all = [...S.hands.flat(), ...S.mid, ...S.extra]; assert.equal(new Set(all).size, all.length, 'Karte doppelt');
    if (g < 40) for (let p = 0; p < 4; p++) {
      const v = plain({ code: '123456', online: true, opt: { game: 'hose', mult: false }, host: false, seat: p, seats: [0, 1, 2, 3].map(i => ({ name: 'G' + i, bot: i !== p, off: false })), ...E.viewOf(S, p) });
      assert.ok(E.validView(v, '123456'), 'Gastansicht: ' + JSON.stringify(v));
      if (S.phase === 'dealer' || S.phase === 'play') assert.equal(v.shown, null, 'fremde Karten bleiben geheim');
      assert.ok(!('extra' in v));
    }
    if (S.phase === 'round') { ends[S.end]++; rounds++; E.dealHose(S); continue; }
    assert.ok(E.actHose(S, S.turn, E.botHose(S, S.turn)), 'Computergegner macht gültigen Zug');
  }
  ends[S.end]++; rounds++; longest = Math.max(longest, k);
  assert.equal(S.lives.filter(x => x >= 0).length, 1); assert.ok(S.lives[S.winner] >= 0);
}
console.log(`Hose abe OK: ${rounds} Runden (geklopft ${ends.knock}, 31 ${ends[31]}, Füür im Dach ${ends.feuer}), längste Partie ${longest} Züge`);
