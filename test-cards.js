/* Verifiziert den vollständigen neuen Kartensatz samt Bildatlas und Offline-Cache. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = __dirname;
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');
const E = new Function(read('engine.js') + '\n' + read('cards.js') + ';return {cardSVG,backSVG,IDX,COURT_ATLAS}')();
assert.equal(E.IDX.join(','), '6,7,8,9,B,U,O,K,A');
const all = Array.from({length:36},(_,c)=>E.cardSVG(c));
assert.equal(new Set(all).size, 36, 'Alle 36 Karten müssen einzigartig sein');
const courtViews = new Set();
for(let c=0;c<36;c++){
  const r=c%9, svg=all[c], tag=(r<4||r===8);
  assert.ok(svg.startsWith('<svg data-f="'+c+'" viewBox="0 0 100 156"'), 'Karten-ID und Spielformat müssen gleich bleiben');
  assert.equal([...svg.matchAll(new RegExp('>'+E.IDX[r]+'</text>','g'))].length,2,'Beide Ecken müssen den korrekten Rang zeigen');
  if(tag) assert.equal((svg.match(/data-face-pip="true"/g)||[]).length,r===8?2:r+6,'Zahlen- und Asskarten müssen die richtige Anzahl Farbzeichen haben');
  if(r>=5&&r<=7){
    const crop=svg.match(/class="court-art"[^>]*viewBox="([^"]+)"/);
    assert.ok(crop,'Jede Hoffigur benötigt ihren eigenen Bildausschnitt');
    courtViews.add(crop[1]);
    assert.ok(svg.includes('href="'+E.COURT_ATLAS+'"'));
  }else assert.ok(!svg.includes(E.COURT_ATLAS));
}
assert.equal(courtViews.size,12,'12 unterschiedliche Hoffiguren');
assert.ok(E.backSVG.startsWith('<svg data-f="36"'));
const png=fs.readFileSync(path.join(dir,E.COURT_ATLAS));
assert.equal(png.readUInt32BE(16),1254,'Bildatlas-Breite');
assert.equal(png.readUInt32BE(20),1254,'Bildatlas-Höhe');
assert.ok(read('sw.js').includes("'"+E.COURT_ATLAS+"'"),'Hoffiguren müssen offline gecacht werden');
assert.ok(!read('sw.js').includes('Array.from({ length: 37 }'), 'Historische Karten werden nicht mehr unnötig gecacht');
console.log('Kartensatz OK: 36 Karten, 12 Hoffiguren, Rückseite und Offline-Cache');
