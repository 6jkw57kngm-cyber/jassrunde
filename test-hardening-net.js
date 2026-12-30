/* Regressions: mutually authenticated reconnects, phase invariants and recoverable storage failures. */
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const { webcrypto, createHmac } = require('node:crypto');
const source = ['engine.js', 'net.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');
const proof = (token, role, code, pid, c, h) => createHmac('sha256', Buffer.from(token, 'hex')).update(['jassrunde-v7', role, code, pid, c, h].join('|')).digest('hex');
function setup() {
  const mem = new Map(), peers = [], statuses = [], events = []; let fail = false;
  class Conn {
    constructor() { this.handlers = {}; this.sent = []; this.open = true; }
    on(k, f) { this.handlers[k] = f; } emit(k, v) { return this.handlers[k]?.(v); }
    send(v) { this.sent.push(JSON.parse(JSON.stringify(v))); } close() { this.open = false; this.emit('close'); }
  }
  class Peer extends Conn { constructor() { super(); peers.push(this); } connect() { return this.conn = new Conn(); } destroy() { this.destroyed = true; } }
  const ctx = vm.createContext({ Peer, crypto: webcrypto, TextEncoder, Event,
    localStorage: { getItem: k => mem.get(k) ?? null, setItem(k,v) { if (fail === true || fail === k) throw Error('quota'); mem.set(k,v); }, removeItem(k) { if (fail === true) throw Error('quota'); mem.delete(k); } },
    document: { addEventListener() {}, removeEventListener() {}, dispatchEvent: e => events.push(e.type) },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {} });
  const E = vm.runInContext(source + '\n;({Client, Host, PID, store, validView, newHose, newSepp, newSchieber, viewOf, botHose, actHose, dealHose})', ctx);
  const client = (code, onView = () => {}) => { const c = E.Client(code, 'Gast', onView, s => statuses.push(s)); const p = peers.at(-1); p.emit('open'); p.conn.emit('open'); return { c, conn: p.conn }; };
  return { E, mem, events, statuses, client, Conn, peers, setFail: x => fail = x };
}
const code = '123456', token = 'b'.repeat(32), nonce = 'c'.repeat(32);
const wait = async pred => { for (let i=0; i<200 && !pred(); i++) await new Promise(r => setTimeout(r, 5)); assert.ok(pred(), 'asynchrone Antwort fehlt'); };
const base = (E, S) => JSON.parse(JSON.stringify({ code, online:true, opt:{game:S.g,mult:!!S.mult},host:false,seat:0,seats:S.hands.map((_,i)=>({name:'Gast '+i,bot:!!i,off:false})),...E.viewOf(S,0) }));
async function run() {
  const a=setup(); a.E.store.set('client',{code,name:'Gast',token});
  const {c: firstClient,conn}=a.client(code), hello=conn.sent[0];
  assert.equal(hello.t,'hello','Wiederverbindung muss zuerst eine Challenge aushandeln');
  assert.ok(!JSON.stringify(conn.sent).includes(token),'Bestehendes Sitz-Token darf nie ungeschützt übertragen werden');
  firstClient.act({t:'card',c:7}); assert.equal(conn.sent.length,1,'Keine privaten Spielzüge vor authentifizierter aktiver Ansicht übertragen');
  conn.emit('data',{t:'new-seat',version:7});
  assert.equal(a.statuses.at(-1),'identity-mismatch'); assert.equal(a.E.store.get('client').token,token);
  assert.ok(!JSON.stringify(conn.sent).includes(token));
  const uncertain=setup(); uncertain.E.store.set('join-attempt',{code,token});
  const unknown=uncertain.client(code).conn; unknown.emit('data',{t:'new-seat',version:7});
  // Unbestätigter Versuch (abgelehnt, abgelaufen, abgebrochen): neu anfragen ist erlaubt, das alte Token geht nie hinaus.
  assert.ok(!uncertain.statuses.includes('identity-mismatch'), 'Ein Gast muss nach Ablehnung oder Abbruch neu anfragen können');
  assert.equal(unknown.sent.at(-1).t,'enroll'); assert.notEqual(unknown.sent.at(-1).token,token);
  assert.ok(!JSON.stringify(unknown.sent).includes(token));
  assert.equal(uncertain.E.store.get('join-attempt').token,unknown.sent.at(-1).token);
  const quota=setup(), q=quota.client(code).conn; q.emit('data',{t:'new-seat',version:7});
  const candidate=quota.E.store.get('join-attempt').token; quota.setFail('jass-client');
  q.emit('data',{t:'welcome',version:7}); q.emit('data',{t:'view',v:base(quota.E,quota.E.newSchieber({mult:false}))});
  assert.equal(quota.E.store.get('join-attempt')?.token,candidate,'Bei vollem Speicher das letzte persistierte Token nicht löschen');
  const b=setup(); b.E.store.set('client',{code,name:'Gast',token}); const bc=b.client(code), x=bc.conn, h=x.sent[0];
  x.emit('data',{t:'challenge',version:7,nonce,proof:proof(token,'host',code,b.E.PID,h.nonce,nonce)});
  await wait(()=>x.sent.some(m=>m.t==='proof'));
  assert.equal(x.sent.find(m=>m.t==='proof').proof,proof(token,'guest',code,b.E.PID,h.nonce,nonce));
  assert.ok(!JSON.stringify(x.sent).includes(token));
  x.emit('data',{t:'welcome',version:7}); x.emit('data',{t:'view',v:base(b.E,b.E.newSchieber({mult:false}))});
  assert.equal(b.statuses.at(-1),'ok'); assert.equal(b.E.store.get('client').token,token);
  bc.c.act({t:'card',c:7}); assert.deepEqual(x.sent.at(-1),{t:'act',a:{t:'card',c:7}});
  const c=setup(); c.E.store.set('client',{code,name:'Gast',token}); const y=c.client(code).conn;
  y.emit('data',{t:'challenge',version:7,nonce,proof:'0'.repeat(64)});
  await wait(()=>c.statuses.includes('auth-failed')); assert.equal(y.sent.length,1,'Kein Proof oder Token an falschen Gastgeber');
  const d=setup(), host=d.E.Host({code,online:true,opt:{game:'schieber',mult:false},seats:[{pid:d.E.PID,name:'Host'},{pid:'a'.repeat(24),name:'Gast',token}],S:null},()=>{},()=>{});
  host.push(); host.open(); const hp=d.peers.at(-1), guest=new d.Conn(); hp.emit('connection',guest);
  const pid='a'.repeat(24), cn='d'.repeat(32); guest.emit('data',{t:'hello',version:7,pid,name:'Gast',nonce:cn});
  await wait(()=>guest.sent.some(m=>m.t==='challenge')); const challenge=guest.sent.find(m=>m.t==='challenge');
  assert.equal(challenge.proof,proof(token,'host',code,pid,cn,challenge.nonce));
  guest.emit('data',{t:'proof',proof:proof(token,'guest',code,pid,cn,challenge.nonce)});
  await wait(()=>guest.sent.some(m=>m.t==='welcome')); assert.ok(!JSON.stringify(guest.sent).includes(token));
  const replay=new d.Conn(); hp.emit('connection',replay); replay.emit('data',{t:'hello',version:7,pid,name:'Gast',nonce:cn});
  await wait(()=>replay.sent.some(m=>m.t==='challenge')); assert.notEqual(replay.sent[0].nonce,challenge.nonce);
  replay.emit('data',{t:'proof',proof:proof(token,'guest',code,pid,cn,challenge.nonce)});
  await wait(()=>replay.sent.some(m=>m.t==='denied')); assert.equal(guest.open,true,'Replay darf bisherigen Gast nicht trennen');
  const e=setup(), hose=base(e.E,e.E.newHose()), sepp=base(e.E,e.E.newSepp(3));
  assert.equal(e.E.validView({...hose,phase:'round',turn:-1,shown:null},code),false,'Rundenabschluss braucht sichtbare Hände');
  assert.equal(e.E.validView({...sepp,phase:'round',turn:-1,w:-1},code),false,'Sepp-Rundenabschluss braucht Gewinner');
  const invalidHose=e.E.newHose(); invalidHose.phase='play'; invalidHose.lives=[-1,-1,-1,-1]; invalidHose.turn=1; invalidHose.mid=invalidHose.extra; invalidHose.extra=[];
  assert.equal(e.E.validView(base(e.E,invalidHose),code),false,'Ohne aktive Spieler darf kein Zug mehr möglich sein');
  e.E.store.set('host',{code,online:true,opt:{game:'hose',mult:false},seats:[{pid:e.E.PID,name:'Host'},...['A','B','C'].map(name=>({name,bot:true}))],S:invalidHose});
  assert.equal(e.E.store.get('host'),null,'Spielstand mit vier ausgeschiedenen Spielern nicht laden');
  e.mem.set('jass-host','{"code":"123456","S":{"round":1}}');
  assert.equal(e.E.store.get('host'),null,'Defekten Spielstand nicht laden'); assert.ok(e.E.store.error); assert.ok(e.E.store.invalidKeys.has('host')); assert.ok(e.mem.has('jass-host'),'Defekten Stand nicht ungefragt löschen');
  e.E.store.set('client',{code,name:'Gast',token}); e.setFail(true);
  assert.equal(e.E.store.set('client',null),false,'Speicherfehler wird signalisiert'); assert.ok(e.events.includes('jass-storage-error')); assert.equal(e.E.store.get('client').token,token);
  e.setFail(false); e.E.store.set('client',{code,name:'Gast',token}); assert.ok(e.E.store.error,'Ungültiger Host-Spielstand bleibt als Warnung sichtbar');
  e.E.store.set('host',null); assert.equal(e.E.store.error,null,'Nach tatsächlicher Behebung darf keine alte Warnung stehen bleiben');
  // Legitimate save snapshots (including rounds ending immediately after the deal) still load in every phase.
  const seats=[{pid:e.E.PID,name:'Host'},...['A','B','C'].map(name=>({name,bot:true}))];
  for(let game=0;game<10;game++){
    const S=e.E.newHose(); let steps=0;
    while(true){
      assert.ok(++steps<1000,'Hose abe Partie beendet sich');
      e.E.store.set('host',{code,online:true,opt:{game:'hose',mult:false},seats,S});
      assert.ok(e.E.store.get('host'),`Legitimer Spielstand muss ladbar sein: ${S.phase} ${S.lives}`);
      for(let p=0;p<4;p++){const v={...base(e.E,S),seat:p,...JSON.parse(JSON.stringify(e.E.viewOf(S,p)))};assert.ok(e.E.validView(v,code));}
      if(S.phase==='game')break;
      if(S.phase==='round')e.E.dealHose(S);else assert.ok(e.E.actHose(S,S.turn,e.E.botHose(S,S.turn)));
    }
  }
  // Two real Host/Client implementations in separate browser-like contexts; only the transport is simulated.
  const hh=setup(), gg=setup(); let hostView, guestView;
  const hhHost=hh.E.Host({code,online:true,opt:{game:'schieber',mult:false},seats:[{pid:hh.E.PID,name:'Host'}],S:null},v=>hostView=v,()=>{});
  hhHost.push(); hhHost.open(); const hostPeer=hh.peers.at(-1); hostPeer.emit('open');
  const oldLobby=hostView; assert.ok(oldLobby,'Lobby-Ansicht vorhanden'); hhHost.set({mult:true}); assert.equal(oldLobby.opt.mult,false,'Vorherige Lobby-Ansicht behält ihre Einstellungen'); hhHost.set({mult:false});
  async function link() {
    const g=gg.client(code,v=>guestView=v), h=new hh.Conn(); hostPeer.emit('connection',h);
    let fromGuest=0, fromHost=0;
    return { ...g, h, async pump() {
      for(let round=0;round<100;round++) {
        const before=fromGuest+fromHost;
        while(fromGuest<g.conn.sent.length) await h.emit('data',g.conn.sent[fromGuest++]);
        while(fromHost<h.sent.length) await g.conn.emit('data',h.sent[fromHost++]);
        if(before===fromGuest+fromHost) return;
      }
      throw Error('Transport konnte Nachrichten nicht abarbeiten');
    } };
  }
  let linked=await link(); await linked.pump(); assert.equal(gg.statuses.at(-1),'pending'); assert.equal(hostView.requests.length,1);
  hhHost.approve(hostView.requests[0].id); await linked.pump(); assert.equal(gg.statuses.at(-1),'ok');
  hhHost.start(); await linked.pump(); assert.equal(guestView.hand.length,9); assert.notEqual(guestView.me,hostView.me); assert.ok(!guestView.hand.some(x=>hostView.hand.includes(x)));
  const remembered=gg.E.store.get('client').token; linked.c.close(false); linked=await link(); await linked.pump();
  assert.equal(gg.statuses.at(-1),'ok'); assert.equal(gg.E.store.get('client').token,remembered); assert.ok(!JSON.stringify(linked.conn.sent).includes(remembered));
  console.log('Hardening OK: authentifizierte Wiederverbindung, Replay-Schutz, Endzustände und Speicherfehler');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
