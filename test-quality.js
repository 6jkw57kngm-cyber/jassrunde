/* Qualitätsprüfungen: aktuelle Gastansichten, gespeicherte Sitzungen, Offline-Cache. */
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
const source = ['engine.js','net.js'].map(read).join('\n');
const mem = new Map(), peers = [];
class Conn {
  constructor() { this.handlers = {}; this.sent = []; this.open = true; }
  on(k, fn) { this.handlers[k] = fn; }
  emit(k, v) { this.handlers[k]?.(v); }
  send(v) { this.sent.push(v); }
}
class FakePeer extends Conn {
  constructor() { super(); peers.push(this); }
  connect() { return (this.conn = new Conn()); }
  destroy() { this.destroyed = true; }
}
const ctx = vm.createContext({
  Peer: FakePeer, crypto: { getRandomValues: a => a.fill(3) },
  localStorage: { getItem: k => mem.get(k), setItem: (k,v) => mem.set(k,v), removeItem: k => mem.delete(k) },
  setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
  document: { addEventListener() {}, removeEventListener() {} }, location: { search: '?peer=external.invalid:9000' }
});
const E = vm.runInContext(source + '\n;({validView,validCode,validAction,validJoin,peerOpt,newCode,Client,store,PID,viewOf,newSchieber,actSchieber,stepSchieber,dealSchieber,legal,newSepp,actSepp,botSepp,dealSepp})',ctx);
assert.equal(E.peerOpt().secure,true);
assert.equal(E.peerOpt().host,undefined,'URL darf Peer-Server nicht umschalten');
assert.ok(E.validCode('1234') && E.validCode('123456') && !E.validCode('12345'));
assert.match(E.newCode(), /^\d{6}$/);
assert.notEqual(E.newCode('100003'),'100003');
assert.ok(E.validAction({t:'card',c:35,tschau:true}));
assert.ok(!E.validAction({t:'card',c:'35'}));
assert.ok(!E.validAction({t:'card',c:36}));
assert.ok(!E.validAction({t:'mode',m:7}));
assert.ok(!E.validAction({t:'card',c:1,s:'1'}));
assert.ok(!E.validAction({t:'start'}));
assert.ok(!E.validJoin({t:'join',version:1,pid:'a'.repeat(24),token:'b'.repeat(32),name:'Test'}));
const wireView = (S,p) => JSON.parse(JSON.stringify({code:'123456', online:true, opt:{game:S.g,mult:!!S.mult},host:false,seat:p,
  seats:S.hands.map((_,i)=>({name:'Gast '+i,bot:i!==p,off:false})),...E.viewOf(S,p)}));
function checkViews(S) {
  for(let p=0;p<S.hands.length;p++){
    const v=wireView(S,p);
    assert.ok(E.validView(v,v.code),`Protokoll muss gültige Ansicht akzeptieren: ${S.g} ${S.phase} ${p} ${JSON.stringify(v)}`);
    assert.ok(!E.validView({...v,code:'999999'},v.code));
    assert.ok(!E.validView({...v,hand:['<img>']},v.code));
    assert.ok(!E.validView({...v,note:'<img>'},v.code));
  }
}
for (const mult of [false,true]) {
  const S=E.newSchieber({mult});
  for(let k=0;k<5000;k++){
    checkViews(S);
    if(S.phase==='game')break;
    if(S.phase==='round'){E.dealSchieber(S);continue;}
    if(S.phase==='trick'){E.stepSchieber(S);continue;}
    assert.ok(E.actSchieber(S,S.turn,S.phase==='trump'?{t:'mode',m:k%6}:{t:'card',c:E.legal(S.hands[S.turn],S.table,S.mode)[0]}));
  }
  assert.equal(S.phase,'game');
}
for(const n of [2,3,4]){
  const S=E.newSepp(n);
  for(let k=0;k<500;k++){checkViews(S);if(S.phase==='round')break;assert.ok(E.actSepp(S,S.turn,E.botSepp(S,S.turn)));}
  assert.equal(S.phase,'round');
}
const baseView=wireView(E.newSchieber({mult:false}),0);
assert.ok(!E.validView({...baseView,score:['100',0]},'123456'));
assert.ok(!E.validView({...baseView,table:[1,1]},'123456'));
assert.ok(!E.validView({...baseView,seats:baseView.seats.map(s=>({...s,name: '<x>'.repeat(10)}))},'123456'));
console.log('Qualität OK: Spielansichten aller Phasen und Nachrichtenvalidierung');
const hostBefore=JSON.parse(JSON.stringify({ S:{...E.newSchieber({mult:false}),round:42},code:'111111',online:true,opt:{game:'schieber',mult:false},seats:[{pid:E.PID,name:'Host'},...['A','B','C'].map(name=>({name,bot:true}))] }));
E.store.set('host',hostBefore);E.store.set('client',{code:'222222',name:'Alter Tisch',token:'f'.repeat(32)});
const status=[], client=E.Client('123456','Gast',()=>{},s=>status.push(s));
const p=peers.at(-1);p.emit('open');p.conn.emit('open');
assert.equal(p.conn.sent[0].version,7);
assert.equal(E.store.get('client').code,'222222','Unbestätigter Wechsel verändert gespeicherten Tisch nicht');
p.conn.emit('data',{t:'new-seat',version:7});
p.conn.emit('data',{t:'pending'});
assert.equal(status.at(-1),'pending');
assert.equal(E.store.get('host').S.round,42);
p.conn.emit('data',{t:'denied'});
assert.equal(E.store.get('client').code,'222222');
// An interrupted enrollment can already have been approved; only an explicit reset discards it.
assert.equal(E.store.get('join-attempt').code,'123456');
E.store.set('join-attempt',null);
const next=E.Client('123456','Gast',()=>{},s=>status.push(s));
const p2=peers.at(-1);p2.emit('open');p2.conn.emit('open');
p2.conn.emit('data',{t:'new-seat',version:7});
p2.conn.emit('data',{t:'welcome',version:7});
p2.conn.emit('data',{t:'view',v:baseView});
assert.equal(status.at(-1),'ok');
assert.equal(E.store.get('client').code,'123456');
assert.equal(E.store.get('host').S.round,42);
assert.match(E.store.get('client').token,/^[0-9a-f]{32}$/);
next.close();assert.equal(E.store.get('client'),null);
assert.deepEqual(JSON.parse(JSON.stringify(E.store.get('host'))),hostBefore);
console.log('Qualität OK: gespeichertes Gastspiel und eigenes Spiel bleiben bis zum bestätigten Wechsel erhalten');
const icon=fs.readFileSync(path.join(__dirname,'icon.png'));
assert.equal(icon.readUInt32BE(16),512);assert.equal(icon.readUInt32BE(20),512);
assert.ok(icon.length < 175000,'App-Icon bleibt unter dem vereinbarten Grössenbudget');
const ui=read('ui.js'), css=read('style.css'), index=read('index.html');
assert.ok(ui.includes('Neue Runde beginnen?') && ui.includes('confirm-start'));
assert.ok(!/function startClient[^]*?store\.set\('host', null\)[^]*?\}/.test(ui));
assert.ok(ui.includes('selectedPlayButton') && ui.includes('aria-pressed') && css.includes('pointer-events:none') && ui.includes('Math.max(44'));
assert.ok(ui.includes('sheetOpen && e.key') && ui.includes('returnFocus'));
assert.ok(index.includes('Content-Security-Policy') && index.includes("script-src 'self'"));
async function offlineTest() {
  const scope='https://example.test/jassrunde/', origin='https://example.test', entries=new Map([['jassrunde-9',new Map()],['unrelated',new Map()]]), listeners={};
  const key=req=>typeof req==='string'?req:req.url;
  let mode='ok', fetches=0;
  const cacheOpen=async name=>{
    if(!entries.has(name)) entries.set(name,new Map());
    const m=entries.get(name);
    return {addAll:async urls=>{for(const req of urls){assert.equal(req.cache,'reload');m.set(key(req),new Response('cached:'+key(req)));}},
      match:async req=>m.get(key(req))?.clone(), put:async(req,res)=>m.set(key(req),res.clone())};
  };
  const self={registration:{scope},location:{origin},clients:{claim:async()=>{}},skipWaiting:async()=>{},addEventListener:(name,fn)=>listeners[name]=fn};
  const caches={open:cacheOpen,keys:async()=>[...entries.keys()],delete:async name=>entries.delete(name)};
  vm.runInNewContext(read('sw.js'),{self,caches,URL,Request,Response,fetch:async ()=>{fetches++;if(mode==='offline')throw Error('offline');return new Response('network',{status:mode==='503'?503:200});}});
  async function lifecycle(name){let p;listeners[name]({waitUntil:x=>p=x});await p;}
  await lifecycle('install');await lifecycle('activate');
  assert.ok(entries.has('unrelated'));assert.ok(!entries.has('jassrunde-9'));
  const active=[...entries.keys()].find(k=>k.startsWith('jassrunde-')), core=entries.get(active);
  async function request(url,method='GET'){let p;listeners.fetch({request:new Request(url,{method}),respondWith:x=>p=x});return p?await p:null;}
  mode='offline';
  for(const file of ['./','index.html','style.css','engine.js','cards.js','net.js','motion.js','ui.js','peerjs.min.js','icon.png','manifest.json']){
    const r=await request(new URL(file,scope).href);assert.equal(r.status,200);assert.match(await r.text(),/^cached:/);
  }
  mode='503';const v=await request(scope+'cards.js?v=10');assert.equal(v.status,200);assert.match(await v.text(),/^cached:/);
  assert.equal(fetches,0,'Kernressourcen stammen geschlossen aus Versionscache');
  assert.equal(await request('https://different.test/cards.js'),null);
  assert.equal(await request(scope+'unbekannt.js'),null);
  assert.equal(await request(scope+'cards.js','POST'),null);
  core.delete(scope+'cards.js');mode='offline';const fail=await request(scope+'cards.js');assert.equal(fail.status,503);
  mode='ok';assert.equal((await request(scope+'cards.js')).status,200);assert.ok(core.has(scope+'cards.js'));
  console.log('Qualität OK: vollständiger Offline-Cache, HTTP-Fehler, Cache-Installation und fremde Ressourcen');
}
offlineTest().catch(e=>{console.error(e);process.exitCode=1;});
