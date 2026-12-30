/* Verbindung: der Gastgeber führt das Spiel; Gäste erhalten ausschliesslich ihre eigene Ansicht.
   Protokoll 7: Sitzfreigabe und gegenseitiger Challenge-Response-Nachweis des privaten Sitz-Tokens. */
const store = {
  error: null,
  invalidKeys: new Set(),
  warnings: new Map(),
  notify() { const message = [...this.warnings.values()].at(-1) || null; if (this.error === message) return; this.error = message; if (typeof Event === 'function') document.dispatchEvent?.(new Event('jass-storage-error')); },
  warn(key, message) { this.warnings.set(key, message); this.notify(); },
  clear(...keys) { keys.forEach(key => this.warnings.delete(key)); this.notify(); },
  get(k) {
    let raw;
    try {
      raw = localStorage.getItem('jass-' + k); if (raw == null) { this.invalidKeys.delete(k); this.clear('read:' + k); return null; }
      const value = JSON.parse(raw);
      if (!validSaved(k, value)) { this.invalidKeys.add(k); this.warn('read:' + k, 'Gespeicherte Spieldaten sind ungültig. Sie wurden nicht gelöscht.'); return null; }
      this.invalidKeys.delete(k); this.clear('read:' + k);
      return value;
    } catch { if (raw != null) this.invalidKeys.add(k); this.warn('read:' + k, 'Gespeicherte Spieldaten konnten nicht gelesen werden.'); return null; }
  },
  set(k, v) {
    try { v === null ? localStorage.removeItem('jass-' + k) : localStorage.setItem('jass-' + k, JSON.stringify(v)); this.invalidKeys.delete(k); this.clear('read:' + k, 'write:' + k); return true; }
    catch { this.warn('write:' + k, 'Spielstand konnte nicht gespeichert werden. Die Runde ist möglicherweise nur in diesem Fenster verfügbar.'); return false; }
  }
};
const randomHex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
// Nur der fest konfigurierte, verschlüsselte PeerJS-Dienst. Keine Server-Umschaltung via URL-Parameter.
const peerOpt = () => ({ secure: true });
const PREFIX = 'jassrunde-v1-', PROTOCOL = 7, REQUEST_TTL = 45000, MAX_REQUESTS = 4;
const BOTS = ['Vreni', 'Köbi', 'Heidi'];
const GAMES = ['schieber', 'sepp', 'hose'];
const RULE = g => g === 'sepp' ? actSepp : g === 'hose' ? actHose : actSchieber;
const BOT = g => g === 'sepp' ? botSepp : g === 'hose' ? botHose : botSchieber;
const DEAL = g => g === 'sepp' ? dealSepp : g === 'hose' ? dealHose : dealSchieber;
const cleanName = n => typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 14) || 'Gast' : 'Gast';
const validCode = x => typeof x === 'string' && /^(?:\d{4}|\d{6})$/.test(x);
const validPid = x => typeof x === 'string' && /^[0-9a-f]{24}$/.test(x);
const validToken = x => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x);
const validProof = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
const unhex = x => Uint8Array.from(x.match(/../g), b => Number.parseInt(b, 16));
const hex = a => [...new Uint8Array(a)].map(b => b.toString(16).padStart(2, '0')).join('');
// Both parties prove possession of the seat secret; signing role + both nonces + table + PID prevents replay/reflection.
async function authKey(token) { return crypto.subtle.importKey('raw', unhex(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); }
const authMessage = (role, code, pid, c, h) => new TextEncoder().encode(['jassrunde-v7', role, code, pid, c, h].join('|'));
async function authProof(token, role, code, pid, c, h) { return hex(await crypto.subtle.sign('HMAC', await authKey(token), authMessage(role, code, pid, c, h))); }
async function authVerify(token, proof, role, code, pid, c, h) { return validProof(proof) && crypto.subtle.verify('HMAC', await authKey(token), unhex(proof), authMessage(role, code, pid, c, h)); }
// Ohne Modulo-Verzerrung: Zufallswerte oberhalb des letzten vollen Blocks verwerfen
const secureInt = max => {
  const limit = 2 ** 32 - (2 ** 32 % max), u = new Uint32Array(1);
  do crypto.getRandomValues(u); while (u[0] >= limit);
  return u[0] % max;
};
// Neue Tischnummer: von der vorherigen aus weiterrücken, damit sie nie gleich ist
const newCode = previous => {
  if (!validCode(previous) || previous.length !== 6) return String(100000 + secureInt(900000));
  const next = Number(previous) - 100000 + 1 + secureInt(899999);
  return String(100000 + (next < 900000 ? next : next - 900000));
};
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const range = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const bool = x => typeof x === 'boolean';
const boundedText = (x, max) => typeof x === 'string' && x.length <= max;
const cardId = x => range(x, 0, 35);
const cards = (x, max = 36) => Array.isArray(x) && x.length <= max && x.every(cardId) && new Set(x).size === x.length;
const nums = (x, n, hi = 1000000) => Array.isArray(x) && x.length === n && x.every(v => range(v, 0, hi));
function validAction(a) {
  if (!obj(a)) return false;
  if (a.t === 'card') return cardId(a.c) && (a.s == null || range(a.s, 0, 3)) && (a.tschau == null || bool(a.tschau));
  if (a.t === 'mode') return range(a.m, 0, 5);
  if (a.t === 'swap') return cardId(a.h) && cardId(a.c);
  return ['shove', 'draw', 'pass', 'swapall', 'knock', 'stay', 'keep', 'redeal'].includes(a.t);
}
function validJoin(d) {
  return obj(d) && d.t === 'hello' && d.version === PROTOCOL && validPid(d.pid) && validToken(d.nonce) && boundedText(d.name, 14);
}
// Prüft alle Daten, welche in der Oberfläche verwendet werden. Ein Host kann ein Spiel
// weiterhin absichtlich falsch führen – aber keine untypisierten HTML-/Script-Werte einschleusen.
function validView(v, code) {
  if (!obj(v) || v.code !== code || !validCode(v.code) || v.host !== false || v.online !== true || !obj(v.opt) ||
      !GAMES.includes(v.opt.game) || !bool(v.opt.mult) || !Array.isArray(v.seats)) return false;
  const n = v.seats.length, seat = x => range(x, 0, n - 1), optSeat = x => range(x, -1, n - 1);
  if (!range(n, 1, 4) || !seat(v.seat) || !v.seats.every(s => obj(s) && boundedText(s.name, 14) && bool(s.bot) && bool(s.off))) return false;
  if (v.opt.game !== 'sepp' && n !== 4) return false;
  if (v.g === 'lobby') return true;
  if (n < 2 || v.g !== v.opt.game || v.me !== v.seat || !optSeat(v.turn) || !range(v.round, 1, 1000000) ||
      !cards(v.hand) || !nums(v.counts, n, 36) || v.counts[v.me] !== v.hand.length ||
      !cards(v.legal) || !v.legal.every(c => v.hand.includes(c)) || !optSeat(v.noteP) ||
      !boundedText(v.note, 20) || !/^(?:stoeck|tschau|sepp|vergessen|passt|zieht\d{1,2}|klopft|tauscht|alle|bleibt|richtung|decken)?$/.test(v.note)) return false;
  if (v.g === 'hose') {
    const over = v.phase === 'round' || v.phase === 'game';
    if (!Array.isArray(v.lives) || v.lives.length !== 4 || !v.lives.every(x => range(x, -1, 3))) return false;
    const alive = v.lives.filter(l => l >= 0).length;
    return ['dealer', 'play', 'round', 'game'].includes(v.phase) && (v.phase === 'game' ? alive === 1 : alive >= 2) &&
      (over ? v.turn === -1 : seat(v.turn) && v.lives[v.turn] >= 0) && cards(v.mid, 3) &&
      (v.phase === 'dealer' ? v.mid.length === 0 && v.turn === v.dealer : v.phase === 'play' ? v.mid.length === 3 : v.mid.length === 0 || v.mid.length === 3) &&
      v.counts.every((count,i) => v.lives[i] >= 0 ? count === 3 : over ? count === 0 || count === 3 : count === 0) && bool(v.first) && seat(v.dealer) && optSeat(v.knock) && ['', 'knock', '31', 'feuer'].includes(v.end) && optSeat(v.by) &&
      Array.isArray(v.losers) && v.losers.length <= 4 && v.losers.every(seat) && (v.phase === 'game' ? seat(v.winner) && v.lives[v.winner] >= 0 : v.winner === -1) &&
      (over ? Array.isArray(v.shown) && v.shown.length === 4 && v.shown.every((h,i) => cards(h, 3) && h.length === v.counts[i]) && seat(v.by) && v.end !== '' : v.shown === null && v.end === '');
  }
  if (v.g === 'sepp') {
    return ['play', 'round'].includes(v.phase) && cardId(v.top) && cards(v.under, 3) &&
      range(v.stock, 0, 36) && range(v.wish, -1, 3) && range(v.pend, 0, 36) && bool(v.again) &&
      bool(v.drew) && nums(v.wins, n) && (v.phase === 'round' ? seat(v.w) && v.turn === -1 : v.w === -1 && seat(v.turn)) && (v.dir === 1 || v.dir === -1);
  }
  const weis = w => obj(w) && boundedText(w.n, 80) && range(w.pts, 0, 10000);
  const said = w => weis(w) && seat(w.p) && cards(w.cards, 9);
  const last = w => obj(w) && seat(w.lead) && seat(w.w) && cards(w.cards, 4) && w.cards.length === 4;
  return ['trump', 'play', 'trick', 'round', 'game'].includes(v.phase) &&
    [1000, 2500].includes(v.target) && bool(v.mult) && nums(v.score, 2) && seat(v.fore) &&
    bool(v.shoved) && range(v.mode, -1, 5) && optSeat(v.by) && cards(v.table, 4) && seat(v.lead) &&
    optSeat(v.tw) && Array.isArray(v.played) && v.played.length <= 36 &&
    v.played.every(p => obj(p) && seat(p.p) && cardId(p.c) && range(p.lead, -1, 3)) &&
    nums(v.won, 2, 9) && nums(v.rp, 2) && nums(v.weisP, 2) && nums(v.stoeckP, 2) &&
    (v.said === null || Array.isArray(v.said) && v.said.length <= 18 && v.said.every(said)) &&
    (v.last === null || last(v.last)) && range(v.match, -1, 1) && range(v.winner, -1, 1) &&
    (v.phase !== 'game' || v.winner >= 0 && v.turn === -1) && (v.phase !== 'round' || v.turn === -1) &&
    Array.isArray(v.myWeis) && v.myWeis.length <= 9 && v.myWeis.every(weis);
}
// Validate stored objects before passing them to the engine/UI. Old valid rounds are accepted;
// corrupt records are retained in storage (never silently erased on read).
function validSaved(k, v) {
  if (k === 'pid') return validPid(v);
  if (k === 'game') return GAMES.includes(v);
  if (k === 'name') return boundedText(v, 14);
  if (k === 'client' || k === 'join-attempt') return obj(v) && validCode(v.code) && validToken(v.token) && (k !== 'client' || boundedText(v.name, 14));
  if (k !== 'host') return true;
  if (!obj(v) || !bool(v.online) || !(v.code === '' || validCode(v.code)) || !obj(v.opt) || !GAMES.includes(v.opt.game) || !bool(v.opt.mult) || !Array.isArray(v.seats) || !range(v.seats.length, 1, 4)) return false;
  const seats = v.seats, humans = seats.filter(s => obj(s) && !s.bot);
  if (!seats.every(s => obj(s) && boundedText(s.name, 14) && (s.bot === true || (validPid(s.pid) && (s.token == null || validToken(s.token))))) || !humans.some(s => s.pid === PID) || new Set(humans.map(s => s.pid)).size !== humans.length) return false;
  if (v.S === null) return true;
  const S = v.S, n = seats.length;
  if (!obj(S) || S.g !== v.opt.game || !Array.isArray(S.hands) || S.hands.length !== n || !S.hands.every(h => cards(h)) || !cards(S.hands.flat())) return false;
  if (S.g === 'sepp') {
    if (S.n !== n || !range(S.start, 0, n-1) || !cards(S.stock) || !cards(S.pile) || !S.pile.length || !cards([...S.hands.flat(), ...S.stock, ...S.pile]) || S.hands.flat().length+S.stock.length+S.pile.length !== 36 || !range(S.idle, 0, 1000000)) return false;
  } else if (S.g === 'hose') {
    if (n !== 4 || !cards(S.extra, 3) || !cards(S.mid, 3) || S.extra.length+S.mid.length !== 3 || !cards([...S.hands.flat(), ...S.extra, ...S.mid]) || !range(S.turns, 0, 1000000)) return false;
  } else {
    if (n !== 4 || !Array.isArray(S.played) || !S.played.every(p => obj(p) && cardId(p.c)) || !cards([...S.hands.flat(), ...S.played.map(p=>p.c)]) || S.hands.flat().length+S.played.length !== 36 || !Array.isArray(S.weis) || S.weis.length !== 4 || !S.weis.every(ws => Array.isArray(ws) && ws.every(w => obj(w) && cards(w.cards, 9) && range(w.pts, 0, 10000) && range(w.len, 3, 9) && range(w.hi, 0, 8) && range(w.lo, 0, 8) && range(w.suit, -1, 3) && range(w.quad, 0, 1)))) return false;
  }
  try { return seats.every((s, i) => validView({ code: '100000', online: true, host: false, seat: i, opt: v.opt, seats: seats.map(x => ({ name: x.name, bot: !!x.bot, off: !!x.gone })), ...viewOf(S, i) }, '100000')); } catch { return false; }
}
const PID = store.get('pid') || (() => { const p = randomHex(12); store.set('pid', p); return p; })();
function Host(saved, onView, onStatus) {
  const H = saved || { code: '', online: false, opt: { game: 'schieber', mult: false, n: 4 }, seats: [], S: null };
  const live = new Map(), pending = new Map();
  let peer = null, timer = 0, dead = false, tries = 0, requestSeq = 0;
  for (const s of H.seats) if (!s.bot && s.pid !== PID) s.gone = Date.now();
  const save = () => store.set('host', H);
  const isBot = i => H.seats[i].bot || (H.seats[i].gone && Date.now() - H.seats[i].gone > 25000);
  const people = () => H.seats.map(s => ({ name: cleanName(s.name), bot: !!s.bot, off: !!s.gone }));
  function view(pid) {
    const i = H.seats.findIndex(s => s.pid === pid), base = { code: H.code, online: H.online, opt: { ...H.opt }, seats: people(), host: pid === PID, seat: i };
    if (base.host) base.requests = [...pending.values()].map(r => ({ id: r.id, name: r.name }));
    return H.S && i >= 0 ? { ...base, ...viewOf(H.S, i) } : { ...base, g: 'lobby' };
  }
  const bot = () => ({ bot: true, name: BOTS.find(b => !H.seats.some(s => s && s.name === b)) || 'Computer' });
  function drop(i) { if (H.opt.game !== 'sepp') H.seats[i] = bot(); else H.seats.splice(i, 1); }
  function push() {
    if (dead) return; if (!H.S && H.opt.game !== 'sepp') while (H.seats.length < 4) H.seats.push(bot());
    save(); onView(view(PID));
    for (const [pid, l] of live) if (l.conn.open) { try { l.conn.send({ t: 'view', v: view(pid) }); } catch { } }
    clearTimeout(timer); timer = setTimeout(tick, delay());
  }
  function delay() {
    const S = H.S; if (!S) return 3000;
    if (S.phase === 'trick') return S.said ? 3800 : S.note ? 2300 : 1500;
    if (S.turn >= 0 && isBot(S.turn)) return S.g === 'schieber' ? 800 : 1300;
    return 3000;
  }
  function finishRequest(id, approve) {
    const r = pending.get(id); if (!r) return;
    pending.delete(id);
    if (approve && r.conn.open && Date.now() - r.at <= REQUEST_TTL) { if (r.accept()) return; }
    else if (r.conn.open) { try { r.conn.send({ t: 'denied' }); } catch { } }
    push();
  }
  function tick() {
    if (dead) return; const S = H.S; let ch = false;
    for (const [id, r] of pending) if (Date.now() - r.at > REQUEST_TTL || !r.conn.open) {
      pending.delete(id); if (r.conn.open) try { r.conn.send({ t: 'denied' }); } catch { } ch = true;
    }
    for (const s of H.seats) if (!s.bot && s.pid !== PID) { const l = live.get(s.pid); if ((!l || Date.now() - l.at > 12000) && !s.gone) { s.gone = Date.now(); ch = true; } }
    if (S) {
      if (S.phase === 'trick') { stepSchieber(S); ch = true; }
      else if (S.turn >= 0 && isBot(S.turn)) { act(S.turn, BOT(S.g)(S, S.turn)); return; }
    }
    if (ch) push(); else timer = setTimeout(tick, delay());
  }
  function act(i, a) { const S = H.S; if (S && validAction(a) && RULE(S.g)(S, i, a)) push(); }
  function fromPid(pid, a) { const i = H.seats.findIndex(s => s.pid === pid); if (i >= 0) act(i, a); }
  const vacant = () => [2, 1, 3].find(i => H.seats[i] && H.seats[i].bot);
  function join(d, conn, approved) {
    const { pid, token } = d;
    let s = H.seats.find(x => x.pid === pid);
    if (s) {
      if (validToken(s.token) ? s.token !== token : !approved) { conn.send({ t: 'denied' }); return false; }
    } else {
      const b = vacant();
      if (H.S || (H.seats.length >= 4 && b === undefined)) { conn.send({ t: 'full', started: !!H.S }); return false; }
      if (!approved) { conn.send({ t: 'denied' }); return false; }
      s = { pid, name: cleanName(d.name), token };
      if (b !== undefined && (H.opt.game !== 'sepp' || H.seats.length >= 4)) H.seats[b] = s; else H.seats.push(s);
    }
    s.token = token; s.name = cleanName(d.name); delete s.gone;
    const old = live.get(pid); live.set(pid, { conn, at: Date.now() });
    if (old && old.conn !== conn) old.conn.close();
    conn.send({ t: 'welcome', version: PROTOCOL }); return true;
  }
  function wire(conn) {
    let pid = null, stage = 'hello', requestId = null, hello, serverNonce, seatToken, closed = false;
    const send = d => { if (!closed && conn.open) try { conn.send(d); } catch { } };
    const reject = () => { stage = 'ended'; send({ t: 'denied' }); };
    function accept(d, approved) { if (closed || !conn.open) return false; if (join(d, conn, approved)) { pid = d.pid; stage = 'ready'; push(); return true; } stage = 'ended'; return false; }
    const mayEnroll = s => !!s || !(H.S || H.seats.length >= 4 && vacant() === undefined);
    conn.on('data', async d => {
      if (!obj(d)) return;
      if (d.t === 'join' && stage === 'hello') { send({ t: 'update' }); return; } // Old clients cannot reconnect by sending a raw secret.
      if (d.t === 'hello' && stage === 'hello') {
        if (d.version !== PROTOCOL) { send({ t: 'update' }); return; }
        if (!validJoin(d) || d.pid === PID) return;
        hello = { pid: d.pid, name: cleanName(d.name), nonce: d.nonce };
        const s = H.seats.find(x => x.pid === d.pid);
        if (s && validToken(s.token)) {
          stage = 'signing'; seatToken = s.token; serverNonce = randomHex(16);
          try {
            const proof = await authProof(seatToken, 'host', H.code, hello.pid, hello.nonce, serverNonce);
            if (closed || stage !== 'signing') return;
            stage = 'proof'; send({ t: 'challenge', version: PROTOCOL, nonce: serverNonce, proof });
          } catch { reject(); }
          return;
        }
        if (!mayEnroll(s)) { stage = 'ended'; send({ t: 'full', started: !!H.S }); return; }
        stage = 'enroll'; send({ t: 'new-seat', version: PROTOCOL }); return;
      } else if (stage === 'proof' && d.t === 'proof') {
        stage = 'verifying';
        try {
          const ok = await authVerify(seatToken, d.proof, 'guest', H.code, hello.pid, hello.nonce, serverNonce);
          if (closed || stage !== 'verifying') return;
          if (!ok || H.seats.find(s => s.pid === hello.pid)?.token !== seatToken) { reject(); return; }
          accept({ ...hello, token: seatToken }, false);
        } catch { reject(); }
        return;
      } else if (stage === 'enroll' && d.t === 'enroll' && validToken(d.token)) {
        const s = H.seats.find(x => x.pid === hello.pid);
        if (s && validToken(s.token)) { reject(); return; }
        if (!mayEnroll(s)) { stage = 'ended'; send({ t: 'full', started: !!H.S }); return; }
        if (pending.size >= MAX_REQUESTS || [...pending.values()].some(r => r.pid === hello.pid)) { stage = 'ended'; send({ t: 'busy' }); return; }
        const joinData = { ...hello, token: d.token };
        stage = 'pending';
        requestId = ++requestSeq;
        pending.set(requestId, { id: requestId, pid: hello.pid, name: hello.name, conn, at: Date.now(), accept: () => accept(joinData, true) });
        send({ t: 'pending' }); push();
      } else if (requestId !== null && pending.has(requestId)) {
        if (d.t === 'ping') conn.send({ t: 'pong' });
        if (d.t === 'leave') finishRequest(requestId, false);
      } else if (pid && live.get(pid)?.conn === conn) {
        const l = live.get(pid), s = H.seats.find(x => x.pid === pid); l.at = Date.now();
        if (d.t === 'ping') { conn.send({ t: 'pong' }); if (s && s.gone) { delete s.gone; push(); } }
        if (d.t === 'act' && validAction(d.a)) fromPid(pid, d.a);
        if (d.t === 'leave') { live.delete(pid); if (s) { if (H.S) s.gone = 1; else drop(H.seats.indexOf(s)); } push(); }
      }
    });
    conn.on('close', () => {
      closed = true; stage = 'ended';
      if (requestId !== null && pending.delete(requestId)) push();
      if (pid && live.get(pid)?.conn === conn) { live.delete(pid); const s = H.seats.find(x => x.pid === pid); if (s) { s.gone = Date.now(); push(); } }
    });
  }
  function open() {
    if (dead || !H.online) return;
    if (!validCode(H.code)) H.code = newCode();
    onStatus('wait'); const current = peer = new Peer(PREFIX + H.code, peerOpt());
    current.on('open', () => { if (dead || peer !== current) return; tries = 0; onStatus('ok'); push(); });
    current.on('connection', conn => { if (!dead && peer === current) wire(conn); });
    current.on('disconnected', () => { if (dead || peer !== current) return; onStatus('wait'); setTimeout(() => { if (!dead && peer === current && !current.destroyed && current.disconnected) current.reconnect(); }, 1500); });
    current.on('error', e => {
      if (dead || peer !== current) return;
      if (e.type === 'unavailable-id') {
        peer = null; current.destroy();
        const hasGuests = H.seats.some(s => !s.bot && s.pid !== PID);
        if (++tries >= 5) { onStatus('code-conflict'); push(); return; }
        // Existierende Gastplätze behalten die bisherige Nummer; neue Tische verwenden sechs Stellen.
        if (!hasGuests) H.code = newCode(H.code);
        setTimeout(open, 2500);
      } else if (peer.destroyed || ['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { onStatus('err'); if (live.size === 0) { peer.destroy(); setTimeout(open, 4000); } }
    });
  }
  const wake = () => { if (!document.hidden && peer && peer.disconnected && !peer.destroyed) peer.reconnect(); };
  document.addEventListener('visibilitychange', wake);
  return {
    H, open, push, act: a => fromPid(PID, a), approve: id => finishRequest(id, true), deny: id => finishRequest(id, false),
    set(o) {
      if (o.game === 'sepp' && H.opt.game !== 'sepp') { const m = H.seats.filter(s => !s.bot); H.seats = m.length > 1 ? m : H.seats.filter(s => !s.bot).concat(H.seats.filter(s => s.bot).slice(0, 2)); }
      Object.assign(H.opt, o); push();
    },
    swap(i, j) { [H.seats[i], H.seats[j]] = [H.seats[j], H.seats[i]]; push(); },
    addBot() { if (H.seats.length < 4) H.seats.push(bot()); push(); },
    kick(i) { const s = H.seats[i]; if (s.pid === PID) return; const l = live.get(s.pid); drop(i); if (l) { l.conn.send({ t: 'bye' }); live.delete(s.pid); } push(); },
    start() { if (pending.size) return; if (H.opt.game === 'schieber') H.S = newSchieber(H.opt); else if (H.opt.game === 'hose') H.S = newHose(); else { while (H.seats.length < 2) H.seats.push(bot()); H.S = newSepp(H.seats.length); } push(); },
    next() { const S = H.S; if (S.phase === 'game') H.S = S.g === 'hose' ? newHose() : newSchieber(H.opt); else if (S.phase === 'round') DEAL(S.g)(S); push(); },
    lobby() { H.S = null; push(); },
    close() {
      dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake);
      for (const r of pending.values()) try { r.conn.send({ t: 'bye' }); } catch { }
      pending.clear(); for (const l of live.values()) try { l.conn.send({ t: 'bye' }); } catch { }
      const p = peer; setTimeout(() => p && p.destroy(), 300); store.set('host', null);
    }
  };
}
function Client(code, name, onView, onStatus) {
  let peer, conn, dead = false, ready = false, at = 0, timer = 0, trying = 0;
  const saved = store.get('client'), attempt = store.get('join-attempt');
  let confirmed = saved?.code === code && validToken(saved.token);             // Sitz, an dem schon eine Ansicht ankam
  let token = confirmed ? saved.token : attempt?.code === code && validToken(attempt.token) ? attempt.token : null;
  function open() {
    if (dead) return; ready = false; clearTimeout(timer); trying = Date.now(); at = 0; onStatus('wait');
    const old = peer; peer = conn = null; if (old) old.destroy();
    const me = peer = new Peer(peerOpt());
    peer.on('open', () => {
      if (dead || me !== peer) return; const c = conn = peer.connect(PREFIX + code, { reliable: true }); let stage = 'hello', welcomed = false;
      const clientNonce = randomHex(16), current = () => !dead && c === conn && me === peer && c.open;
      const failure = status => { if (!current()) return; stop(false); onStatus(status); };
      c.on('open', () => { if (!current()) return; at = Date.now(); c.send({ t: 'hello', version: PROTOCOL, pid: PID, name, nonce: clientNonce }); });
      c.on('data', async d => {
        if (c !== conn || dead || !obj(d)) return;
        if (d.t === 'challenge' && stage === 'hello') {
          if (d.version !== PROTOCOL || !validToken(token) || !validToken(d.nonce) || !validProof(d.proof)) { failure('auth-failed'); return; }
          stage = 'verifying'; const seatToken = token;
          try {
            const ok = await authVerify(seatToken, d.proof, 'host', code, PID, clientNonce, d.nonce);
            if (!current() || stage !== 'verifying') return;
            if (!ok) { failure('auth-failed'); return; }
            const proof = await authProof(seatToken, 'guest', code, PID, clientNonce, d.nonce);
            if (!current() || stage !== 'verifying') return;
            stage = 'proved'; at = Date.now(); c.send({ t: 'proof', proof });
          } catch { failure('auth-failed'); }
          return;
        }
        if (d.t === 'new-seat' && stage === 'hello' && d.version === PROTOCOL) {
          // A host that cannot prove an established seat must never receive its reusable token.
          // An unconfirmed attempt (denied, expired, interrupted) may ask again, but only with a fresh token.
          if (confirmed) { failure('identity-mismatch'); return; }
          token = randomHex(16); store.set('join-attempt', { code, token });
          stage = 'enrolled'; at = Date.now(); c.send({ t: 'enroll', token }); return;
        }
        if (d.t === 'welcome' && d.version === PROTOCOL && ['proved', 'enrolled'].includes(stage)) { welcomed = true; stage = 'ready'; at = Date.now(); return; }
        if (d.t === 'pending' && stage === 'enrolled') { at = Date.now(); onStatus('pending'); return; }
        if (d.t === 'pong') { at = Date.now(); return; }
        if (d.t === 'view') {
          if (!welcomed || !validView(d.v, code)) { stop(false); onStatus(welcomed ? 'invalid-view' : 'update'); return; }
          at = Date.now(); ready = true; confirmed = true;
          // Keep the recoverable enrollment token if saving the larger confirmed record fails.
          if (store.set('client', { code, name, token })) {
            const savedAttempt = store.get('join-attempt');
            if (savedAttempt?.code === code && savedAttempt.token === token) store.set('join-attempt', null);
          }
          onStatus('ok'); onView(d.v); return;
        }
        if (['full', 'bye', 'denied', 'busy', 'update'].includes(d.t)) { stop(d.t === 'bye' && welcomed); onStatus(d.t, d.started === true); }
      });
      c.on('close', () => { if (c === conn && me === peer) retry(); });
    });
    peer.on('error', e => { if (me !== peer || dead) return; onStatus(e.type === 'peer-unavailable' ? 'none' : 'err'); retry(); });
  }
  const retry = () => { if (!dead) { ready = false; clearTimeout(timer); timer = setTimeout(open, 2500); } };
  const beat = setInterval(() => {
    if (dead) return; if (conn && conn.open) { try { conn.send({ t: 'ping' }); } catch { } }
    if (at ? Date.now() - at > 11000 : Date.now() - trying > 16000) open();
  }, 3500);
  const wake = () => { if (!document.hidden && at && Date.now() - at > 6000) open(); };
  document.addEventListener('visibilitychange', wake);
  function stop(forget) {
    dead = true; ready = false; clearInterval(beat); clearTimeout(timer); document.removeEventListener('visibilitychange', wake);
    // Ein fehlgeschlagener Versuch darf die zuvor gespeicherte Verbindung nicht löschen.
    if (forget && store.get('client')?.code === code && store.get('client')?.token === token) store.set('client', null);
    if (forget && store.get('join-attempt')?.code === code) store.set('join-attempt', null);
    const p = peer; setTimeout(() => p && p.destroy(), 300);
  }
  open();
  return { act: a => !dead && ready && validAction(a) && conn && conn.open && conn.send({ t: 'act', a }), close(forget = true) { if (forget) try { conn && conn.send({ t: 'leave' }); } catch { } stop(forget); } };
}
