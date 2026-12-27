/* Ansicht über die Verbindung: PeerJS macht aus undefined null. Beim Gast darf daraus kein Match entstehen. */
const fs = require('node:fs'), assert = require('node:assert/strict');
const E = new Function(fs.readFileSync(__dirname + '/engine.js', 'utf8') + ';return {newSchieber,actSchieber,stepSchieber,dealSchieber,viewOf,legal}')();
const wire = v => JSON.parse(JSON.stringify(v, (k, x) => x === undefined ? null : x));
for (let g = 0; g < 30; g++) {
  const S = E.newSchieber({ mult: g % 2 });
  for (let k = 0; S.phase !== 'game' && k < 5000; k++) {
    for (let p = 0; p < 4; p++) { const own = E.viewOf(S, p); assert.deepEqual(wire(own), JSON.parse(JSON.stringify(own)), 'Kein undefined in der Ansicht'); }
    const v = wire(E.viewOf(S, 1));
    if (S.phase === 'round') { assert.equal(v.match >= 0, S.won[0] === 9 || S.won[1] === 9); E.dealSchieber(S); continue; }
    if (S.phase === 'trick') { E.stepSchieber(S); continue; }
    const p = S.turn; assert.ok(E.actSchieber(S, p, S.phase === 'trump' ? { t: 'mode', m: k % 6 } : { t: 'card', c: E.legal(S.hands[p], S.table, S.mode)[0] }));
  }
  assert.ok(E.viewOf(S, 0).winner >= 0);
}
console.log('Regression OK: Ansicht beim Gast, kein falsches Match');
