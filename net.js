/* Verbindung: der Gastgeber führt das Spiel; Gäste erhalten ausschliesslich ihre eigene Ansicht.
   Protokoll 2: Sitzfreigabe, ein privates Wiederverbindungs-Token und enge Nachrichtenvalidierung. */
const store = { get(k) { try { return JSON.parse(localStorage.getItem('jass-' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('jass-' + k) : localStorage.setItem('jass-' + k, JSON.stringify(v)); } catch { } } };
const randomHex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
const PID = store.get('pid') || (() => { const p = randomHex(12); store.set('pid', p); return p; })();
// Nur der fest konfigurierte, verschlüsselte PeerJS-Dienst. Keine Server-Umschaltung via URL-Parameter.
const peerOpt = () => ({ secure: true });
const PREFIX = 'jassrunde-v1-', PROTOCOL = 6, REQUEST_TTL = 45000, MAX_REQUESTS = 4;
const BOTS = ['Vreni', 'Köbi', 'Heidi'];
const GAMES = ['schieber', 'sepp', 'hose'];
const RULE = g => g === 'sepp' ? actSepp : g === 'hose' ? actHose : actSchieber;
const BOT = g => g === 'sepp' ? botSepp : g === 'hose' ? botHose : botSchieber;
const DEAL = g => g === 'sepp' ? dealSepp : g === 'hose' ? dealHose : dealSchieber;
const cleanName = n => typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 14) || 'Gast' : 'Gast';
const validCode = x => typeof x === 'string' && /^(?:\d{4}|\d{6})$/.test(x);
const validPid = x => typeof x === 'string' && /^[0-9a-f]{24}$/.test(x);
const validToken = x => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x);
const secureInt = max => crypto.getRandomValues(new Uint32Array(1))[0] % max;
const newCode = previous => validCode(previous) && previous.length === 6
  ? String(100000 + (Number(previous) - 100000 + 1 + secureInt(899999)) % 900000)
  : String(100000 + secureInt(900000));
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
  return obj(d) && d.t === 'join' && d.version === PROTOCOL && validPid(d.pid) && validToken(d.token) && boundedText(d.name, 14);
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
      !boundedText(v.note, 20) || !/^(?:|stoeck|tschau|sepp|vergessen|passt|zieht\d{1,2}|klopft|tauscht|alle|bleibt|richtung|decken)$/.test(v.note)) return false;
  if (v.g === 'hose') {
    return ['dealer', 'play', 'round', 'game'].includes(v.phase) && cards(v.mid, 3) && (v.mid.length === 0 || v.mid.length === 3) && bool(v.first) && seat(v.dealer) && optSeat(v.knock) &&
      Array.isArray(v.lives) && v.lives.length === 4 && v.lives.every(x => range(x, -1, 3)) && ['', 'knock', '31', 'feuer'].includes(v.end) && optSeat(v.by) &&
      Array.isArray(v.losers) && v.losers.length <= 4 && v.losers.every(seat) && optSeat(v.winner) && (v.shown === null || Array.isArray(v.shown) && v.shown.length === 4 && v.shown.every(h => cards(h, 3)));
  }
  if (v.g === 'sepp') {
    return ['play', 'round'].includes(v.phase) && cardId(v.top) && cards(v.under, 3) &&
      range(v.stock, 0, 36) && range(v.wish, -1, 3) && range(v.pend, 0, 36) && bool(v.again) &&
      bool(v.drew) && nums(v.wins, n) && optSeat(v.w) && (v.dir === 1 || v.dir === -1);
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
    Array.isArray(v.myWeis) && v.myWeis.length <= 9 && v.myWeis.every(weis);
}
function Host(saved, onView, onStatus) {
  const H = saved || { code: '', online: false, opt: { game: 'schieber', mult: false, n: 4 }, seats: [], S: null };
  const live = new Map(), pending = new Map();
  let peer = null, timer = 0, dead = false, tries = 0, requestSeq = 0;
  for (const s of H.seats) if (!s.bot && s.pid !== PID) s.gone = Date.now();
  const save = () => store.set('host', H);
  const isBot = i => H.seats[i].bot || (H.seats[i].gone && Date.now() - H.seats[i].gone > 25000);
  const people = () => H.seats.map(s => ({ name: cleanName(s.name), bot: !!s.bot, off: !!s.gone }));
  function view(pid) {
    const i = H.seats.findIndex(s => s.pid === pid), base = { code: H.code, online: H.online, opt: H.opt, seats: people(), host: pid === PID, seat: i };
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
    let pid = null, asked = false, requestId = null;
    conn.on('data', d => {
      if (!obj(d)) return;
      if (d.t === 'join') {
        if (asked || pid !== null) return;
        if (d.version !== PROTOCOL) { conn.send({ t: 'update' }); return; }
        if (!validJoin(d) || d.pid === PID) return;
        asked = true;
        const s = H.seats.find(x => x.pid === d.pid);
        const accept = approved => { if (join(d, conn, approved)) { pid = d.pid; push(); return true; } return false; };
        if (s && validToken(s.token)) { accept(false); return; }
        if (!s && (H.S || H.seats.length >= 4 && vacant() === undefined)) { conn.send({ t: 'full', started: !!H.S }); return; }
        if (pending.size >= MAX_REQUESTS || [...pending.values()].some(r => r.pid === d.pid)) { conn.send({ t: 'busy' }); return; }
        requestId = ++requestSeq;
        pending.set(requestId, { id: requestId, pid: d.pid, name: cleanName(d.name), conn, at: Date.now(), accept: () => accept(true) });
        conn.send({ t: 'pending' }); push();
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
  let peer, conn, dead = false, at = 0, timer = 0, trying = 0;
  const saved = store.get('client'), attempt = store.get('join-attempt');
  const token = saved?.code === code && validToken(saved.token) ? saved.token : attempt?.code === code && validToken(attempt.token) ? attempt.token : randomHex(16);
  // Der neue Sitz bleibt bei einem Reload während der Freigabe erreichbar, ohne den bisherigen Sitz zu überschreiben.
  store.set('join-attempt', { code, token });
  function open() {
    if (dead) return; clearTimeout(timer); trying = Date.now(); at = 0; onStatus('wait'); if (peer) peer.destroy();
    const me = peer = new Peer(peerOpt());
    peer.on('open', () => {
      if (dead || me !== peer) return; const c = conn = peer.connect(PREFIX + code, { reliable: true }); let welcomed = false;
      c.on('open', () => { at = Date.now(); c.send({ t: 'join', version: PROTOCOL, pid: PID, name, token }); });
      c.on('data', d => {
        if (c !== conn || dead || !obj(d)) return;
        if (d.t === 'welcome' && d.version === PROTOCOL) { welcomed = true; at = Date.now(); return; }
        if (d.t === 'pending') { at = Date.now(); onStatus('pending'); return; }
        if (d.t === 'pong') { at = Date.now(); return; }
        if (d.t === 'view') {
          if (!welcomed || !validView(d.v, code)) { stop(false); onStatus(welcomed ? 'invalid-view' : 'update'); return; }
          at = Date.now(); store.set('client', { code, name, token }); if (store.get('join-attempt')?.code === code) store.set('join-attempt', null); onStatus('ok'); onView(d.v); return;
        }
        if (['full', 'bye', 'denied', 'busy', 'update'].includes(d.t)) { stop(d.t === 'bye'); onStatus(d.t, d.started === true); }
      });
      c.on('close', () => { if (c === conn && me === peer) retry(); });
    });
    peer.on('error', e => { if (me !== peer || dead) return; onStatus(e.type === 'peer-unavailable' ? 'none' : 'err'); retry(); });
  }
  const retry = () => { if (!dead) { clearTimeout(timer); timer = setTimeout(open, 2500); } };
  const beat = setInterval(() => {
    if (dead) return; if (conn && conn.open) { try { conn.send({ t: 'ping' }); } catch { } }
    if (at ? Date.now() - at > 11000 : Date.now() - trying > 16000) open();
  }, 3500);
  const wake = () => { if (!document.hidden && at && Date.now() - at > 6000) open(); };
  document.addEventListener('visibilitychange', wake);
  function stop(forget) {
    dead = true; clearInterval(beat); clearTimeout(timer); document.removeEventListener('visibilitychange', wake);
    // Ein fehlgeschlagener Versuch darf die zuvor gespeicherte Verbindung nicht löschen.
    if (forget && store.get('client')?.code === code && store.get('client')?.token === token) store.set('client', null);
    if (forget && store.get('join-attempt')?.code === code) store.set('join-attempt', null);
    const p = peer; setTimeout(() => p && p.destroy(), 300);
  }
  open();
  return { act: a => validAction(a) && conn && conn.open && conn.send({ t: 'act', a }), close() { try { conn && conn.send({ t: 'leave' }); } catch { } stop(true); } };
}
