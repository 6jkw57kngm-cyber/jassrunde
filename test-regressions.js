/* Deterministische Regressionstests. Keine PeerJS-Verbindung und kein Browser erforderlich. */
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const { webcrypto, createHmac } = require('node:crypto');
const src = ['engine.js', 'net.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n');

function setup() {
  const peers = [], timers = new Map(), storage = new Map(), statuses = []; let lastView;
  let seq = 0;
  class Connection {
    constructor() { this.handlers = {}; this.sent = []; this.open = true; }
    on(event, fn) { this.handlers[event] = fn; }
    emit(event, value) { return this.handlers[event]?.(value); }
    send(message) { if (this.open) this.sent.push(JSON.parse(JSON.stringify(message))); }
    close() { this.open = false; this.emit('close'); }
  }
  class Peer extends Connection {
    constructor(id) { super(); this.id = id; peers.push(this); }
    destroy() { this.destroyed = true; }
  }
  const math = Object.create(Math);
  math.random = () => 0;
  const ctx = vm.createContext({
    Math: math, Peer, URLSearchParams,
    crypto: { getRandomValues: a => a.fill(1), subtle: webcrypto.subtle }, TextEncoder,
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    location: { search: '' },
    document: { addEventListener() {}, removeEventListener() {} },
    setTimeout: (fn, ms) => { const id = ++seq; timers.set(id, { fn, ms }); return id; },
    clearTimeout: id => timers.delete(id)
  });
  const E = vm.runInContext(src + '\n;({Host, PID, newSepp, actSepp, viewOf, canAnnounceTschau, validView})', ctx);
  const host = E.Host({ code: '1234', online: true, opt: { game: 'schieber', mult: false },
    seats: [{ pid: E.PID, name: 'Gastgeber' }], S: null }, v => { lastView = v; }, s => statuses.push(s));
  host.push(); host.open();
  const retry = () => {
    const next = [...timers].find(([, t]) => t.ms === 2500);
    assert.ok(next, 'Eine Wiederholung wurde erwartet');
    timers.delete(next[0]); next[1].fn();
  };
  return { E, host, peers, timers, statuses, Connection, retry, requests: () => lastView.requests };
}

const guestA = 'a'.repeat(24), guestB = 'b'.repeat(24), guestC = 'c'.repeat(24);
const tokenFor = pid => pid[0].repeat(32);
const join = async (conn, pid, token = tokenFor(pid)) => {
  const at = conn.sent.length, nonce = '2'.repeat(32);
  await conn.emit('data', { t: 'hello', version: 7, pid, nonce, name: pid[0] });
  const reply = conn.sent[at];
  if (reply?.t === 'new-seat') await conn.emit('data', { t: 'enroll', token });
  if (reply?.t === 'challenge') {
    const proof = createHmac('sha256', Buffer.from(token, 'hex')).update(['jassrunde-v7','guest','1234',pid,nonce,reply.nonce].join('|')).digest('hex');
    await conn.emit('data', { t: 'proof', proof });
  }
};
const views = conn => conn.sent.filter(m => m.t === 'view' && m.v.g === 'schieber');

async function run() {

{
  const { E, host, peers, Connection, requests } = setup();
  const peer = peers.at(-1); peer.emit('open');
  const a = new Connection(); peer.emit('connection', a);
  await join(a, 'invalid'); assert.equal(host.H.seats.filter(s => !s.bot).length, 1);
  await join(a, guestA); assert.equal(a.sent.at(-1).t, 'pending'); assert.equal(host.H.seats.filter(s => !s.bot).length, 1);
  host.approve(requests()[0].id); await join(a, guestB);
  assert.equal(host.H.seats.filter(s => !s.bot).length, 2, 'Eine Verbindung darf nicht zwei Plätze belegen');
  const b = new Connection(); peer.emit('connection', b); await join(b, guestB); assert.equal(b.sent.at(-1).t, 'pending');
  host.start(); assert.equal(host.H.S, null, 'Start mit offener Anfrage gesperrt'); host.approve(requests()[0].id);
  assert.equal(host.H.seats.filter(s => !s.bot).length, 3, 'Ein weiterer echter Gast muss beitreten können');
  host.start();
  assert.equal(views(a).length, 1);
  assert.equal(views(b).length, 1);
  assert.equal(views(a)[0].v.hand.length, 9);
  assert.equal(views(b)[0].v.hand.length, 9);
  assert.ok(E.validView(views(b)[0].v, '1234'), 'Gültige Gastansicht');
  assert.ok(!JSON.stringify(views(b)[0].v).includes(tokenFor(guestA)), 'Keine geheimen Sitz-Tokens in Gastansicht');
  assert.notEqual(views(a)[0].v.me, views(b)[0].v.me);
  assert.equal(new Set([...views(a)[0].v.hand, ...views(b)[0].v.hand]).size, 18);
  await join(a, guestB);
  host.push();
  assert.ok(views(a).every(m => m.v.me === views(a)[0].v.me), 'Auch nach einem zweiten Join darf nur die eigene Hand sichtbar sein');
  assert.equal(b.open, true, 'Ein zweiter Join darf den anderen Gast nicht trennen');
  const rejected = new Connection(); peer.emit('connection', rejected); await join(rejected, guestC);
  assert.equal(rejected.sent.at(-1).t, 'full', 'Neue Gäste nach Spielbeginn bleiben gesperrt');
  const forged = new Connection(); peer.emit('connection', forged); await join(forged, guestA, 'f'.repeat(32)); assert.equal(forged.sent.at(-1).t, 'denied', 'Falsches Sitz-Token'); assert.equal(a.open, true);
  const reconnect = new Connection(); peer.emit('connection', reconnect); await join(reconnect, guestA);
  assert.equal(a.open, false, 'Wiederverbinden ersetzt die alte Verbindung');
  assert.equal(views(reconnect)[0].v.me, views(a)[0].v.me);
  assert.deepEqual(views(reconnect)[0].v.hand, views(a)[0].v.hand);
  const before = a.sent.length; a.emit('data', { t: 'ping' }); assert.equal(a.sent.length, before);
  console.log('Regression OK: Freigabe, Sitz-Token, Spieleridentität, getrennte Karten und Wiederverbinden');
}

{
  const { E } = setup();
  const initial = () => {
    const hands = [[1, 12], [15]], pile = [10];
    return { g: 'sepp', phase: 'play', me: 0, turn: 0, n: 2, hands, pile,
      stock: Array.from({length: 36}, (_, i) => i).filter(c => ![...hands.flat(), ...pile].includes(c)),
      wish: -1, pend: 2, drew: false, again: false, wins: [0, 0] };
  };
  const S = initial(), V = E.viewOf(S, 0);
  assert.equal(E.canAnnounceTschau(V), true, 'Tschau muss bei der zweitletzten Sieben möglich sein');
  assert.equal(E.canAnnounceTschau(E.viewOf(S, 1)), false, 'Nur der aktive Spieler kann Tschau ankündigen');
  assert.ok(E.actSepp(S, 0, { t: 'card', c: 1, tschau: true }));
  assert.equal(S.hands[0].length, 1);
  assert.equal(S.note, 'tschau');
  assert.equal(S.pend, 4);
  const T = initial();
  assert.ok(E.actSepp(T, 0, { t: 'card', c: 1, tschau: false }));
  assert.equal(T.hands[0].length, 3, 'Ohne Tschau werden weiterhin zwei Strafkarten gezogen');
  assert.equal(T.note, 'vergessen');
  console.log('Regression OK: Tschau während Siebner-Kette');
}

{
  const { E } = setup();
  // Karte = Farbe*9 + Rang; Rang 1 = Sieben, 2 = Acht, 4 = Banner. Alles Schellen (0–8), damit jede Karte passt.
  const table = n => ({ g: 'sepp', phase: 'play', turn: 0, n, hands: Array.from({ length: n }, () => [4, 2, 1, 13].slice()), pile: [0],
    stock: [20, 21, 22, 23, 24, 25], wish: -1, pend: 0, drew: false, again: false, wins: Array(n).fill(0) });   // ohne dir wie ein alter Spielstand
  const play = (S, c) => assert.ok(E.actSepp(S, S.turn, { t: 'card', c }));
  const S = table(4);
  assert.equal(E.viewOf(S, 0).dir, 1);
  play(S, 4); assert.equal(S.turn, 3, 'Banner dreht die Richtung sofort'); assert.equal(S.note, 'richtung'); assert.equal(E.viewOf(S, 0).dir, -1);
  play(S, 2); assert.equal(S.turn, 1, 'Acht überspringt in der neuen Richtung');
  play(S, 1); assert.equal(S.turn, 0, 'Sieben trifft den Nächsten in der neuen Richtung');
  const B = table(4); play(B, 4); B.hands[3] = [4, 2, 1]; play(B, 4); assert.equal(B.turn, 0, 'zweiter Banner dreht zurück'); assert.equal(B.dir, 1);
  const Z = table(2); play(Z, 4); assert.equal(Z.turn, 1, 'zu zweit ohne Wirkung'); assert.equal(Z.note, '');
  for (let i = 0; i < 200; i++) { const N = E.newSepp(3); assert.notEqual(N.pile[0] % 9, 4, 'Banner nie als Startkarte'); assert.equal(N.dir, 1); }
  console.log('Regression OK: Banner wechselt die Richtung');
}

{
  const { E } = setup();
  // Karte = Farbe*9 + Rang; 8 = Schellen-Ass, 3 = Schellen-9, 12 = Schilten-9, 13 = Schilten-Banner
  const last = next => ({ g: 'sepp', phase: 'play', turn: 0, n: 2, hands: [[8], [13, 14]], pile: [0], stock: [next], wish: -1, pend: 0, drew: false, again: false, wins: [0, 0] });
  const passt = last(3);
  assert.ok(E.actSepp(passt, 0, { t: 'card', c: 8 }));
  assert.equal(passt.phase, 'play', 'Ass als letzte Karte gewinnt noch nicht'); assert.equal(passt.turn, 0); assert.equal(passt.note, 'decken');
  assert.equal(E.viewOf(passt, 0).hand.length, 0);
  assert.ok(!E.actSepp(passt, 0, { t: 'pass' }), 'zuerst ziehen');
  assert.ok(E.actSepp(passt, 0, { t: 'draw' })); assert.equal(passt.turn, 0);
  assert.ok(E.actSepp(passt, 0, { t: 'card', c: 3 })); assert.equal(passt.phase, 'round'); assert.equal(passt.w, 0);
  const nicht = last(12);
  E.actSepp(nicht, 0, { t: 'card', c: 8 }); assert.ok(E.actSepp(nicht, 0, { t: 'draw' }));
  assert.equal(nicht.turn, 1, 'gezogene Karte passt nicht: die nächste Person ist dran'); assert.equal(nicht.hands[0].length, 1); assert.equal(nicht.phase, 'play');
  console.log('Regression OK: Ass als letzte Karte muss gedeckt werden');
}

{
  const { host, peers, timers, statuses, retry } = setup();
  assert.equal(host.H.seats.length, 4, 'Schieber-Lobby enthält drei Computerplätze');
  const used = new Set();
  for (let i = 0; i < 4; i++) {
    const p = peers.at(-1); used.add(p.id);
    p.emit('error', { type: 'unavailable-id' }); retry();
  }
  used.add(peers.at(-1).id);
  assert.equal(used.size, 5, 'Bei Kollision muss ohne menschliche Gäste jede neue Nummer verschieden sein');
  peers.at(-1).emit('error', { type: 'unavailable-id' });
  assert.equal(statuses.at(-1), 'code-conflict');
  assert.ok(![...timers.values()].some(t => t.ms === 2500), 'Nach fünf Kollisionen endet die Wiederholung');
  console.log('Regression OK: Tischnummer-Kollision mit Computerplätzen');
}

{
  const { host, peers, Connection, timers, statuses, retry, requests } = setup();
  const first = peers.at(-1); first.emit('open');
  const guest = new Connection(); first.emit('connection', guest); await join(guest, guestA); host.approve(requests()[0].id);
  for (let i = 0; i < 4; i++) {
    peers.at(-1).emit('error', { type: 'unavailable-id' }); retry();
    assert.equal(host.H.code, '1234', 'Bei bestehenden Gästen bleibt die Nummer für Wiederverbindungen erhalten');
  }
  peers.at(-1).emit('error', { type: 'unavailable-id' });
  assert.equal(statuses.at(-1), 'code-conflict');
  assert.ok(![...timers.values()].some(t => t.ms === 2500));
  console.log('Regression OK: Kollision mit bestehenden Gästen endet kontrolliert');
}

{
  const { host, peers, Connection, requests } = setup();
  const p = peers.at(-1); p.emit('open');
  const old = new Connection(); p.emit('connection', old);
  old.emit('data', { t: 'join', pid: guestA, name: 'Alt' });
  assert.equal(old.sent.at(-1).t, 'update');
  const a = new Connection(); p.emit('connection', a); await join(a, guestA);
  assert.equal(requests().length, 1);
  host.deny(requests()[0].id);
  assert.equal(a.sent.at(-1).t, 'denied');
  assert.equal(host.H.seats.filter(s => !s.bot).length, 1);
  assert.equal(requests().length, 0);
  console.log('Regression OK: alte Protokolle und abgelehnte Gäste');
}
}
run().catch(e => { console.error(e); process.exitCode = 1; });
