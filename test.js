// Fester Zufallsgenerator für reproduzierbare CI-Läufe; weitere Seeds via JASS_TEST_SEED.
let seed = Number(process.env.JASS_TEST_SEED || 20261227) >>> 0;
Math.random = () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
const fs=require('fs');const E=new Function(fs.readFileSync(__dirname+'/engine.js','utf8')+';return {legal,winnerIdx,points,findWeis,newSchieber,dealSchieber,actSchieber,stepSchieber,botSchieber,newSepp,dealSepp,actSepp,botSepp,legalSepp,viewOf,policy,weisName,cardName}')();
require('./test-regressions.js');
require('./test-cards.js');
require('./test-quality.js');
require('./test-view.js');
require('./test-rules.js');
require('./test-hose.js');
require('./test-hardening-engine.js');
require('./test-hardening-net.js');
require('./test-hardening-ui.js');
require('./test-cache-version.js');
const A=require('assert');const c=(s,r)=>s*9+r;
// Regeln
A.deepEqual(E.legal([c(0,5),c(1,0)],[c(0,3)],0),[c(0,5),c(1,0)]); // Puur muss nicht
A.deepEqual(E.legal([c(0,5),c(0,1),c(1,0)],[c(0,3)],0),[c(0,5),c(0,1)]);
A.deepEqual(E.legal([c(1,0),c(0,0),c(2,2)],[c(1,8),c(0,3)],0),[c(1,0)]); // kein Untertrumpfen, Farbe
A.deepEqual(E.legal([c(0,0),c(0,5),c(2,2)],[c(1,8),c(0,3)],0),[c(0,5),c(2,2)]);
A.deepEqual(E.legal([c(0,0),c(0,1)],[c(1,8),c(0,3)],0),[c(0,0),c(0,1)]);
A.equal(E.winnerIdx([c(1,8),c(0,0),c(0,3),c(0,8)],0),2);A.equal(E.winnerIdx([c(1,3),c(1,0),c(2,0),c(1,8)],5),1);
for(let m=0;m<6;m++){let s=0;for(let i=0;i<36;i++)s+=E.points(i,m);A.equal(s,152)}
A.equal(E.findWeis([0,1,2,3,4,9,18,27,35]).reduce((a,w)=>a+w.pts,0),100);
A.equal(E.findWeis([5,14,23,32,6,7,0,9,18]).reduce((a,w)=>a+w.pts,0),220);
console.log(E.cardName(0),E.cardName(17),E.cardName(22),E.cardName(35));
// Schieber: Klug (Team 0) gegen zufällig (Team 1)
let win=0,t=0,mx=0,sh=0,N=16;
for(let g=0;g<N;g++){const S=E.newSchieber({mult:g%2});if(g==0)A(S.hands[S.fore].includes(19));let k=0;
 while(S.phase!=='game'){A(++k<9999);if(S.phase==='trick'){E.stepSchieber(S);continue}
  if(S.phase==='round'){A.equal(S.rp[0]+S.rp[1],S.match===undefined?157:257);E.dealSchieber(S);continue}
  const p=S.turn;let a;const t0=performance.now();
  if(p%2===0||S.phase==='trump')a=E.botSchieber(S,p);else{const L=E.viewOf(S,p).legal;a={t:'card',c:L[Math.floor(Math.random()*L.length)]}}
  const dt=performance.now()-t0;mx=Math.max(mx,dt);t++;if(a.t=='shove')sh++;A(E.actSchieber(S,p,a));}
 if(S.winner===0)win++;}
console.log('Schieber',win+'/'+N,'max ms',mx.toFixed(0),'geschoben',sh);A(win>=N-2);
let mxk=0;for(let g=0;g<3000;g++){const n=2+g%3,S=E.newSepp(n);let k=0;while(S.phase==='play'){k++;if(k>3000)throw 'endlos';
  const all=[...S.stock,...S.pile,...S.hands.flat()];A.equal(new Set(all).size,36);A.equal(all.length,36);
  A(E.actSepp(S,S.turn,E.botSepp(S,S.turn)))}mxk=Math.max(mxk,k)}
console.log('Sepp ok, längste Partie',mxk);
