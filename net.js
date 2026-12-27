/* Verbindung: ein Gerät ist Gastgeber und führt das Spiel, die anderen verbinden sich direkt mit ihm (WebRTC). */
const store = { get(k) { try { return JSON.parse(localStorage.getItem('jass-' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('jass-' + k) : localStorage.setItem('jass-' + k, JSON.stringify(v)); } catch { } } };
const PID = store.get('pid') || (() => { const p = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join(''); store.set('pid', p); return p; })();
const peerOpt = () => { const h = new URLSearchParams(location.search).get('peer'); return h ? { host: h.split(':')[0], port: +h.split(':')[1], path: '/', secure: false } : {}; };
const PREFIX = 'jassrunde-v1-';
const BOTS = ['Vreni', 'Köbi', 'Heidi'];
const cleanName = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Gast';

function Host(saved, onView, onStatus) {
  const H = saved || { code: '', online: false, opt: { game: 'schieber', mult: false, n: 4 }, seats: [], S: null };
  const live = new Map(); let peer = null, timer = 0, dead = false, tries = 0;    // live: pid -> {conn, at}
  for (const s of H.seats) if (!s.bot && s.pid !== PID) s.gone = Date.now();
  const save = () => store.set('host', H);
  const isBot = i => H.seats[i].bot || (H.seats[i].gone && Date.now() - H.seats[i].gone > 25000);
  const people = () => H.seats.map(s => ({ name: s.name, bot: !!s.bot, off: !!s.gone }));
  function view(pid) {
    const i = H.seats.findIndex(s => s.pid === pid), base = { code: H.code, online: H.online, opt: H.opt, seats: people(), host: pid === PID, seat: i };
    return H.S && i >= 0 ? { ...base, ...viewOf(H.S, i) } : { ...base, g: 'lobby' };
  }
  const bot = () => ({ bot: true, name: BOTS.find(b => !H.seats.some(s => s && s.name === b)) || 'Computer' });
  function drop(i) { if (H.opt.game === 'schieber') H.seats[i] = bot(); else H.seats.splice(i, 1); }
  function push() {
    if (dead) return; if (!H.S && H.opt.game === 'schieber') while (H.seats.length < 4) H.seats.push(bot());
    save(); onView(view(PID));
    for (const [pid, l] of live) if (l.conn.open) { try { l.conn.send({ t: 'view', v: view(pid) }); } catch { } }
    clearTimeout(timer); timer = setTimeout(tick, delay());
  }
  function delay() {
    const S = H.S; if (!S) return 3000;
    if (S.phase === 'trick') return S.said ? 3800 : S.note ? 2300 : 1500;
    if (S.turn >= 0 && isBot(S.turn)) return S.g === 'sepp' ? 1300 : 800;
    return 3000;
  }
  function tick() {
    if (dead) return; const S = H.S; let ch = false;
    for (const s of H.seats) if (!s.bot && s.pid !== PID) { const l = live.get(s.pid); if ((!l || Date.now() - l.at > 12000) && !s.gone) { s.gone = Date.now(); ch = true; } }
    if (S) {
      if (S.phase === 'trick') { stepSchieber(S); ch = true; }
      else if (S.turn >= 0 && isBot(S.turn)) { act(S.turn, (S.g === 'sepp' ? botSepp : botSchieber)(S, S.turn)); return; }
    }
    if (ch) push(); else timer = setTimeout(tick, delay());
  }
  function act(i, a) { const S = H.S; if (S && a && (S.g === 'sepp' ? actSepp : actSchieber)(S, i, a)) push(); }
  function fromPid(pid, a) { const i = H.seats.findIndex(s => s.pid === pid); if (i >= 0) act(i, a); }
  function join(pid, name, conn) {
    let s = H.seats.find(x => x.pid === pid);
    if (!s) {
      const b = [2, 1, 3].find(i => H.seats[i] && H.seats[i].bot);                 // Gäste ersetzen Computer
      if (H.S || (H.seats.length >= 4 && !b)) { conn.send({ t: 'full', started: !!H.S }); return false; }
      s = { pid, name: cleanName(name) }; if (b && (H.opt.game === 'schieber' || H.seats.length >= 4)) H.seats[b] = s; else H.seats.push(s);
    }
    s.name = cleanName(name); delete s.gone; const old = live.get(pid); live.set(pid, { conn, at: Date.now() }); if (old && old.conn !== conn) old.conn.close(); push(); return true;
  }
  function wire(conn) {
    let pid = null;
    conn.on('data', d => {
      if (!d || typeof d !== 'object') return;
      if (d.t === 'join') {
        // Eine Verbindung darf genau eine Spieleridentität annehmen. Wiederverbinden erfolgt über eine neue Verbindung.
        if (pid !== null || typeof d.pid !== 'string' || !/^[0-9a-f]{24}$/.test(d.pid) || d.pid === PID) return;
        pid = d.pid;
        if (!join(pid, d.name, conn)) pid = null;
      }
      else if (pid && live.get(pid)?.conn === conn) {
        const l = live.get(pid), s = H.seats.find(x => x.pid === pid); l.at = Date.now();
        if (d.t === 'ping') { conn.send({ t: 'pong' }); if (s && s.gone) { delete s.gone; push(); } }
        if (d.t === 'act') fromPid(pid, d.a);
        if (d.t === 'leave') { live.delete(pid); if (s) { if (H.S) s.gone = 1; else drop(H.seats.indexOf(s)); } push(); }
      }
    });
    conn.on('close', () => { if (pid && live.get(pid)?.conn === conn) { live.delete(pid); const s = H.seats.find(x => x.pid === pid); if (s) { s.gone = Date.now(); push(); } } });
  }
  function open() {
    if (dead || !H.online) return;
    if (!H.code) H.code = String(1000 + rnd(9000));
    onStatus('wait'); const current = peer = new Peer(PREFIX + H.code, peerOpt());
    current.on('open', () => { if (dead || peer !== current) return; tries = 0; onStatus('ok'); push(); });
    current.on('connection', conn => { if (!dead && peer === current) wire(conn); });
    current.on('disconnected', () => { if (dead || peer !== current) return; onStatus('wait'); setTimeout(() => { if (!dead && peer === current && !current.destroyed && current.disconnected) current.reconnect(); }, 1500); });
    current.on('error', e => {
      if (dead || peer !== current) return;
      if (e.type === 'unavailable-id') {
        peer = null; current.destroy();
        // Computerplätze sind keine Gäste. Ohne weitere Menschen darf der Gastgeber eine neue Nummer wählen.
        const hasGuests = H.seats.some(s => !s.bot && s.pid !== PID);
        if (++tries >= 5) { onStatus('code-conflict'); push(); return; }
        if (!hasGuests) H.code = String(1000 + (Number(H.code) - 1000 + 1 + rnd(8999)) % 9000);
        // Mit Gästen bleibt die bisherige Nummer erhalten, damit Wiederverbinden möglich bleibt.
        setTimeout(open, 2500);
      }
      else if (peer.destroyed || ['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) { onStatus('err'); if (live.size === 0) { peer.destroy(); setTimeout(open, 4000); } }
    });
  }
  const wake = () => { if (!document.hidden && peer && peer.disconnected && !peer.destroyed) peer.reconnect(); };
  document.addEventListener('visibilitychange', wake);
  return {
    H, open, push, act: a => fromPid(PID, a),
    set(o) {
      if (o.game === 'sepp' && H.opt.game !== 'sepp') { const m = H.seats.filter(s => !s.bot); H.seats = m.length > 1 ? m : H.seats.filter(s => !s.bot).concat(H.seats.filter(s => s.bot).slice(0, 2)); }
      Object.assign(H.opt, o); push();
    },
    swap(i, j) { [H.seats[i], H.seats[j]] = [H.seats[j], H.seats[i]]; push(); },
    addBot() { if (H.seats.length < 4) H.seats.push(bot()); push(); },
    kick(i) { const s = H.seats[i]; if (s.pid === PID) return; const l = live.get(s.pid); drop(i); if (l) { l.conn.send({ t: 'bye' }); live.delete(s.pid); } push(); },
    start() { if (H.opt.game === 'schieber') H.S = newSchieber(H.opt); else { while (H.seats.length < 2) H.seats.push(bot()); H.S = newSepp(H.seats.length); } push(); },
    next() { const S = H.S; if (S.phase === 'game') H.S = newSchieber(H.opt); else if (S.phase === 'round') (S.g === 'sepp' ? dealSepp : dealSchieber)(S); push(); },
    lobby() { H.S = null; push(); },
    close() { dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); for (const l of live.values()) try { l.conn.send({ t: 'bye' }); } catch { } const p = peer; setTimeout(() => p && p.destroy(), 300); store.set('host', null); }
  };
}

function Client(code, name, onView, onStatus) {
  let peer, conn, dead = false, at = 0, timer = 0, trying = 0;
  store.set('client', { code, name });
  function open() {
    if (dead) return; clearTimeout(timer); trying = Date.now(); at = 0; onStatus('wait'); if (peer) peer.destroy();
    const me = peer = new Peer(peerOpt());
    peer.on('open', () => {
      if (dead || me !== peer) return; const c = conn = peer.connect(PREFIX + code, { reliable: true });
      c.on('open', () => { at = Date.now(); c.send({ t: 'join', pid: PID, name }); });
      c.on('data', d => {
        if (c !== conn || dead) return; at = Date.now();
        if (d.t === 'view') { onStatus('ok'); onView(d.v); }
        if (d.t === 'full') { stop(); onStatus('full', d.started); }
        if (d.t === 'bye') { stop(); onStatus('bye'); }
      });
      c.on('close', () => { if (c === conn) retry(); });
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
  function stop() { dead = true; clearInterval(beat); clearTimeout(timer); document.removeEventListener('visibilitychange', wake); store.set('client', null); const p = peer; setTimeout(() => p && p.destroy(), 300); }
  open();
  return { act: a => conn && conn.open && conn.send({ t: 'act', a }), close() { try { conn && conn.send({ t: 'leave' }); } catch { } stop(); } };
}
