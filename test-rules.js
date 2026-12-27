/* Zweitprüfung der Regeln: eine unabhängig geschriebene Fassung muss für Zufallslagen dasselbe liefern. */
const fs = require('node:fs'), assert = require('node:assert/strict');
const E = new Function(fs.readFileSync(__dirname + '/engine.js', 'utf8') + ';return {legal,winnerIdx,newSchieber,actSchieber,stepSchieber,dealSchieber,findWeis,weisKey}')();
const S_ = c => Math.floor(c / 9), R = c => c % 9, card = (s, r) => s * 9 + r;
// Trumpf von oben: Under, Neun, Ass, König, Ober, Banner, 8, 7, 6
const TRUMP = [5, 3, 8, 7, 6, 4, 2, 1, 0];
const beats = (a, b, mode) => {                       // schlägt a die bisher beste Karte b?
  if (S_(a) === mode && S_(b) !== mode) return true;
  if (S_(a) !== S_(b)) return false;
  if (S_(a) === mode) return TRUMP.indexOf(R(a)) < TRUMP.indexOf(R(b));
  return mode === 5 ? R(a) < R(b) : R(a) > R(b);
};
function allowed(c, hand, table, mode) {
  if (!table.length) return true;
  const lead = S_(table[0]), follows = hand.some(x => S_(x) === lead);
  if (mode >= 4) return !follows || S_(c) === lead;
  if (lead === mode) {
    const must = hand.filter(x => S_(x) === mode && R(x) !== 5);   // nur der Puur allein muss nicht
    return must.length === 0 || S_(c) === mode;
  }
  if (S_(c) === mode) {
    const played = table.filter(x => S_(x) === mode);
    const under = played.some(x => beats(x, c, mode));
    return !under || hand.every(x => S_(x) === mode);
  }
  return !follows || S_(c) === lead;
}
let n = 0;
for (let i = 0; i < 300000; i++) {
  const d = [...Array(36).keys()]; for (let j = 35; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [d[j], d[k]] = [d[k], d[j]]; }
  const mode = i % 6, table = d.slice(0, Math.floor(Math.random() * 4)), hand = d.slice(4, 4 + 1 + Math.floor(Math.random() * 9));
  const got = E.legal(hand, table, mode), want = hand.filter(c => allowed(c, hand, table, mode));
  assert.deepEqual(got, want, `Erlaubte Karten: Modus ${mode}, Tisch ${table}, Hand ${hand}`);
  assert.ok(got.length > 0, 'Es gibt immer eine erlaubte Karte');
  const four = d.slice(0, 4); let best = 0; for (let k = 1; k < 4; k++) if (beats(four[k], four[best], mode)) best = k;
  assert.equal(E.winnerIdx(four, mode), best, `Stich: Modus ${mode}, ${four}`); n++;
}
// Weis: gleiche Punkte
const weis = (hand) => E.findWeis(hand)[0], key = (h, m) => E.weisKey(weis(h), m);
const fiveRow = [0, 1, 2, 3, 4].map(r => card(1, r)), fourKings = [0, 1, 2, 3].map(s => card(s, 7));
assert.ok(key(fiveRow, 0) > key(fourKings, 0), 'Fünfblatt schlägt vier Könige');
const sixRow = [0, 1, 2, 3, 4, 5].map(r => card(1, r)), fourNines = [0, 1, 2, 3].map(s => card(s, 3));
assert.ok(key(sixRow, 0) > key(fourNines, 0), 'Sechsblatt schlägt vier Neuner');
assert.ok(key(fourKings, 0) > key([4, 5, 6, 7].map(r => card(1, r)), 0), 'Mehr Punkte gehen vor');
assert.ok(key([card(2, 3), card(2, 4), card(2, 5)], 2) > key([card(1, 3), card(1, 4), card(1, 5)], 2), 'Trumpf bei Gleichstand');
assert.ok(key([card(1, 0), card(1, 1), card(1, 2)], 5) > key([card(2, 6), card(2, 7), card(2, 8)], 5), 'Undenufe: tiefe Folge ist höher');
// Ganze Runden: Kartenpunkte je Runde 157, mit Match 257
for (let g = 0; g < 4000; g++) {
  const S = E.newSchieber({ mult: false }); S.target = 1e9;
  E.actSchieber(S, S.turn, { t: 'mode', m: g % 6 });
  while (S.phase !== 'round') {
    if (S.phase === 'trick') { E.stepSchieber(S); continue; }
    const L = E.legal(S.hands[S.turn], S.table, S.mode);
    assert.ok(E.actSchieber(S, S.turn, { t: 'card', c: L[Math.floor(Math.random() * L.length)] }));
  }
  const match = S.won[0] === 9 || S.won[1] === 9;
  assert.equal(S.rp[0] + S.rp[1], match ? 257 : 157);
  assert.equal(S.score[0] + S.score[1], S.rp[0] + S.rp[1] + S.weisP[0] + S.weisP[1] + S.stoeckP[0] + S.stoeckP[1]);
}
console.log(`Regeln OK: ${n} Zufallslagen gegen Zweitfassung, Weis-Rangfolge, 4000 Runden Punktesumme`);
