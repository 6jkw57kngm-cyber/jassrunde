/* Verifiziert den vollständigen Minimal-Kartensatz und die Offline-Einbindung. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const E = new Function(read('engine.js') + '\n' + read('cards.js') + ';return {cardSVG,backSVG,IDX,suit,rank,SUITS,PIP,SUIT_ACCENT,suitIcon}')();
assert.equal(E.IDX.join(','), '6,7,8,9,B,U,O,K,A');
assert.deepEqual(E.SUITS, ['Schellen','Schilten','Rosen','Eicheln']);
assert.equal(new Set(E.PIP).size, 4);
assert.equal(new Set(E.SUIT_ACCENT).size, 4);
const all = Array.from({length:36},(_,c)=>E.cardSVG(c));
assert.equal(new Set(all).size, 36, 'Alle 36 Karten müssen einzigartig sein');
const courts = new Set();
for(let c=0;c<36;c++){
  const r=E.rank(c), s=E.suit(c), svg=all[c];
  assert.ok(svg.startsWith('<svg data-f="'+c+'" viewBox="0 0 100 156"'), 'Karten-ID und Spielformat bleiben gleich');
  assert.equal([...svg.matchAll(new RegExp('>'+E.IDX[r]+'</text>','g'))].length,2,'Beide Ecken müssen den korrekten Rang zeigen');
  assert.ok(svg.includes(E.PIP[s]), 'Korrektes Farbzeichen');
  assert.ok(svg.includes(E.SUIT_ACCENT[s]), 'Korrekte Rangfarbe');
  assert.ok(svg.includes('rotate(180 50 78)'), 'Gespiegelte Ecke');
  if(r<4||r===8) assert.equal((svg.match(/data-face-pip="true"/g)||[]).length,r===8?2:r+6,'Zahlen und Asse haben richtige Symbolanzahl');
  if(r>=5&&r<=7){
    const court=svg.match(/data-court="([^"]+)"/);
    assert.ok(court, 'Jede Hoffigur benötigt eine eigene Kennung');
    assert.equal(court[1],s+'-'+r);
    courts.add(court[1]);
  }else assert.ok(!svg.includes('data-court='));
  assert.ok(!/<image\b|\bhref=|url\(/i.test(svg), 'Karten sind vollständig autonome SVGs');
}
assert.equal(courts.size,12,'12 unterschiedliche Hoffiguren');
assert.ok(E.backSVG.startsWith('<svg data-f="36"'));
assert.ok(!/<image\b|\bhref=|url\(/i.test(E.backSVG));
for(let s=0;s<6;s++) assert.ok(E.suitIcon(s).startsWith('<svg class="si"'));
const shell = JSON.parse(read('sw.js').match(/const F = (\[[^\n]+\]);/)[1]);
assert.ok(shell.includes('cards.js'), 'Kartensatz wird offline gecacht');
assert.ok(!read('sw.js').includes('jassrunde-hofkarten.png'), 'Veralteter Atlas wird nicht mehr gecacht');
assert.ok(!read('index.html').includes('jassrunde-hofkarten.png'), 'Veralteter Atlas wird nicht mehr vorab geladen');
console.log('Kartensatz OK: 36 Karten, 12 Vektor-Hoffiguren, Rückseite und Offline-Cache');
