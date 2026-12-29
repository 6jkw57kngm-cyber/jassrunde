/* Deterministische Regressionen fuer Tschau Sepp und unveraenderliche Spielersichten. */
const fs = require('node:fs'), assert = require('node:assert/strict');
const math = Object.create(Math);
const E = new Function('Math', fs.readFileSync(__dirname + '/engine.js', 'utf8') + ';return {dealSepp,actSepp,newSchieber,actSchieber,stepSchieber,viewOf}')(math);
const cards = [...Array(36).keys()];
const ordinary = [0, 3, 6, 7, 9, 12, 15, 16, 18, 21, 24, 25, 27, 30, 33, 34];

// Reproduce a shuffled deck without changing the test runner's own random generator.
// The fixture has every ordinary starting card in the first 16 positions.
function randomForDeck(order) {
  const left = cards.slice(), draws = [];
  for (let i = left.length - 1; i > 0; i--) {
    const j = left.indexOf(order[i]);
    assert.ok(j >= 0 && j <= i);
    draws.push((j + .5) / (i + 1));
    [left[i], left[j]] = [left[j], left[i]];
  }
  assert.deepEqual(left, order);
  math.random = () => { assert.ok(draws.length, 'Unerwarteter Zufallsaufruf'); return draws.shift(); };
}
{
  const order = [...ordinary, ...cards.filter(c => !ordinary.includes(c))];
  for (const n of [2, 3, 4]) {
    // dealSepp alone consumes exactly the 35 shuffle draws; newSepp also draws the first seat.
    randomForDeck(order);
    const S = { g: 'sepp', n, wins: Array(n).fill(0), start: -1, round: 0 };
    E.dealSepp(S);
    assert.ok(ordinary.includes(S.pile[0]), `Startkarte fuer ${n} Spieler muss ohne Sonderwirkung sein`);
    assert.deepEqual(S.hands.map(h => h.length), Array(n).fill(7));
    assert.equal(S.pile.length, 1);
    assert.equal(S.stock.length, 35 - n * 7);
    assert.deepEqual([...S.hands.flat(), ...S.pile, ...S.stock].sort((a, b) => a - b), cards, 'Alle 36 Karten muessen genau einmal vorhanden sein');
  }
  console.log('Regression OK: Tschau-Sepp-Startkarte ist immer normal, alle 36 Karten erhalten');
}

// Run all independent checks even while more than one regression still fails.
const failures = [];
function regression(name, check) {
  try { check(); console.log(`Regression OK: ${name}`); }
  catch (e) { console.error(`Regression FAIL: ${name}\n${e}`); failures.push(e); }
}
function firstSchieberTrick() {
  randomForDeck(cards);
  const S = E.newSchieber({ mult: false });
  assert.ok(E.actSchieber(S, S.turn, { t: 'mode', m: 4 }));
  return S;
}
function playFirstTrick(S) {
  for (let i = 0; i < 4; i++) {
    const p = S.turn;
    assert.ok(E.actSchieber(S, p, { t: 'card', c: E.viewOf(S, p).legal[0] }));
  }
  assert.equal(S.phase, 'trick');
}
regression('Schieber: alte Ansicht behaelt ihren bisherigen Spielstand', () => {
  const S = firstSchieberTrick();
  const before = E.viewOf(S, 0), expected = structuredClone(before);
  assert.deepEqual(before.hand, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.ok(!('hands' in before) && !('weis' in before), 'Fremde Haende und Weisen bleiben geheim');
  playFirstTrick(S);
  assert.deepEqual(E.viewOf(S, 0).score, [600, 0], 'Der erste Stich meldet beide Neunblatt-Weisen');
  assert.deepEqual(before.score, [0, 0], 'Punkte der vorherigen Ansicht aendern sich nicht');
  assert.deepEqual(before, expected, 'Auch Tisch, gespielte Karten und Rundenzahlen bleiben unveraendert');
});
regression('Schieber: eine veraenderte Ansicht kann den echten Spielzustand nicht veraendern', () => {
  const S = firstSchieberTrick();
  playFirstTrick(S);
  const v = E.viewOf(S, 0), expected = structuredClone(v);
  v.hand.length = 0; v.counts[0] = 0; v.score[0] = 0;
  v.table.length = 0; v.played[0].c = 35; v.won[0] = 0;
  v.rp[0] = 987; v.weisP[0] = 0; v.stoeckP[0] = 20; v.said[0].cards.length = 0;
  assert.deepEqual(E.viewOf(S, 0), expected, 'Auch verschachtelte Kartenlisten und Spielereignisse sind Kopien');
});
regression('Schieber: der letzte Stich ist eine unabhaengige Ansicht', () => {
  const S = firstSchieberTrick();
  playFirstTrick(S);
  E.stepSchieber(S);
  assert.equal(S.phase, 'play');
  const next = E.viewOf(S, 0), nextExpected = structuredClone(next);
  next.last.cards.length = 0; next.last.w = 1;
  assert.deepEqual(E.viewOf(S, 0), nextExpected, 'Der letzte Stich ist ebenfalls eine unabhaengige Kopie');
});
regression('Tschau Sepp: alte Ansicht behaelt ihre Rundensiege', () => {
  const S = { g: 'sepp', n: 2, phase: 'play', round: 1, turn: 0, hands: [[3], [4]], pile: [0],
    stock: cards.filter(c => ![0, 3, 4].includes(c)), wish: -1, pend: 0, again: false, drew: false,
    wins: [0, 0], w: -1, dir: 1, note: '', noteP: -1 };
  const before = E.viewOf(S, 0), expected = structuredClone(before);
  assert.ok(E.actSepp(S, 0, { t: 'card', c: 3 }));
  assert.deepEqual(E.viewOf(S, 0).wins, [1, 0]);
  assert.deepEqual(before, expected, 'Rundensiege sind Momentaufnahmen');
});
if (failures.length) throw new AggregateError(failures, 'Engine-Regressionspruefungen fehlgeschlagen');
