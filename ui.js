{
const $ = q => document.querySelector(q), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let pendingJoin = '', pendingStart = null;
let host = null, client = null, V = null, st = 'ok', sel = -1, wishFor = -1, tip = -1, tschau = false, swapSel = -1, selMid = -1, lastTable = '', drawn = [], reveal = false, gain = null, endTimer = 0, roundShown = '', confirmLeave = false, notFound = false, lock = null, tt = 0, F = null, swept = '', dealt = '', noClick = false;
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 4000); };
const act = a => host ? host.act(a) : client && client.act(a);
const nm = i => i === V.me ? 'Du' : V.seats[i].name;
// Die Sicherheitsrichtlinie verbietet style-Attribute im HTML: veränderliche Masse (data-vars) erst danach setzen.
const applyVars = root => { for (const e of root.querySelectorAll('[data-vars]')) for (const v of e.dataset.vars.split(';')) { const [k, x] = v.split(':'); e.style.setProperty(k, x); } };
let wakeBusy = false, wakeAgain = false;
const wantsWake = () => V && V.g !== 'lobby' && !document.hidden;
const awake = () => { syncWake().catch(() => { }); };
async function syncWake() {
  if (wakeBusy) { wakeAgain = true; return; }
  wakeBusy = true;
  try {
    if (!wantsWake()) {
      const old = lock; lock = null;
      if (old && !old.released) await old.release();
    } else if (!lock || lock.released) {
      const next = await navigator.wakeLock.request('screen');
      if (!wantsWake()) { if (!next.released) await next.release(); }
      else if (!next.released) {
        lock = next;
        next.addEventListener('release', () => { if (lock === next) lock = null; });
      }
    }
  } catch { } finally {
    wakeBusy = false;
    if (wakeAgain) { wakeAgain = false; awake(); }
  }
}
document.addEventListener('visibilitychange', awake);
const storageWarning = document.createElement('p');
storageWarning.id = 'storage-warning'; storageWarning.hidden = true;
storageWarning.setAttribute('role', 'alert');
document.body.insertBefore(storageWarning, app);
function showStorageError() {
  const message = store.error || '';
  storageWarning.textContent = message; storageWarning.hidden = !message;
  document.body.classList.toggle('storage-problem', !!message);
}
document.addEventListener('jass-storage-error', showStorageError);
showStorageError();

/* ---------- Start ---------- */
const GAME_LIST = [['schieber', 'Schieber'], ['sepp', 'Tschau Sepp'], ['hose', 'Hose abe']];
const gameName = g => GAME_LIST.find(([x]) => x === g)?.[1];
/* Untere Leiste der Startseite: Glas, darin eine Auswahl, die gleitet und dem Finger folgt */
const icon = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
function dockBar() {
  const tabs = [['dock-play', 'Spielen', 'M8 4h9a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM12.500 9l2.500 3-2.500 3-2.500-3zM3 7v10'],
    ['rules', 'Regeln', 'M12 6.500C10.500 5 8 4.500 3 5v13c5-.5 7.500 0 9 1.500 1.500-1.500 4-2 9-1.500V5c-5-.5-7.500 0-9 1.500zm0 0v13', 'Spielregeln'],
    ...installed() ? [] : [['install', 'App installieren', 'M12 3v11m-4-4 4 4 4-4M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4']]];
  return `<nav class="dock" aria-label="Hauptmenü" data-n="${tabs.length}" data-i="0"><span class="pill" aria-hidden="true"></span>${tabs.map(([a, t, d, l], i) => `<button data-a="${a}"${l ? ` aria-label="${l}"` : ''}${i ? '' : ' aria-current="page"'}>${icon(d)}<span>${t}</span></button>`).join('')}</nav>`;
}
const dockTo = name => { const d = $('.dock'); if (d) d.dataset.i = Math.max(0, [...d.querySelectorAll('button')].findIndex(b => b.dataset.a === name)); };
let drag = null;
app.addEventListener('pointerdown', e => {
  const bar = e.target.closest('.dock'); if (!bar || e.button || !e.isPrimary) return;
  drag = { bar, id: e.pointerId, x: e.clientX, moved: false, at: -1 }; bar.classList.add('held');
});
app.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id || !drag.moved && Math.abs(e.clientX - drag.x) < 10) return;
  const { bar } = drag, tabs = [...bar.querySelectorAll('button')], r = tabs[0].getBoundingClientRect();
  if (!drag.moved) { drag.moved = true; bar.setPointerCapture(e.pointerId); bar.classList.add('moving'); }
  const x = Math.max(0, Math.min((tabs.length - 1) * r.width, e.clientX - r.left - r.width / 2));
  bar.querySelector('.pill').style.transform = `translateX(${x}px)`; drag.at = Math.round(x / r.width);
  tabs.forEach((b, i) => b.classList.toggle('under', i === drag.at));
});
const dockRelease = e => {
  if (!drag || e.pointerId !== drag.id) return; const { bar, moved, at } = drag; drag = null;
  const tabs = [...bar.querySelectorAll('button')];
  if (moved && e.type === 'pointerup') A[tabs[at].dataset.a]();             // zuerst wählen, dann loslassen: die Auswahl gleitet von hier ans Ziel
  bar.classList.remove('held', 'moving'); bar.querySelector('.pill').style.transform = ''; tabs.forEach(b => b.classList.remove('under'));
};
addEventListener('pointerup', dockRelease); addEventListener('pointercancel', dockRelease);

const lastGame = () => gameName(store.get('game')) ? store.get('game') : 'schieber';
const pauseButton = '<button data-a="pause">Zur Startseite (später verbinden)</button>';
function home(join = '') {
  dropFlyer(); clearFx(); born.clear(); drawn = []; reveal = false; gain = null; clearTimeout(endTimer); roundShown = ''; pendingJoin = ''; pendingStart = null; host = client = V = null; st = 'ok'; hideSheet(); awake(); const h = store.get('host'), c = store.get('client');
  app.innerHTML = `<div class="page start"><header><h1>Karten-Spiel</h1></header>
  <div class="mat" aria-hidden="true">${[0, 1, 2, 3].map(s => `<i class="c${s}">${suitIcon(s, 30)}</i>`).join('')}<div class="fan">${[7, 17, 23, 32].map(c => cardSVG(c)).join('')}</div></div>
  <div class="col actions">${h && h.S ? `<button class="main" data-a="resume">${gameName(h.S.g) || 'Letzte Runde'} weiterspielen</button>` : ''}${c && !join ? `<button class="${h && h.S ? '' : 'main'}" data-a="rejoin">Zurück an Tisch ${esc(c.code)}</button>` : ''}
  ${join ? '' : `<div class="seg games" role="group" aria-label="Spiel wählen">${GAME_LIST.map(([x, l]) => `<button data-a="game" data-v="${x}" aria-pressed="${x === lastGame()}">${l}</button>`).join('')}</div>`}
  <label>Dein Name<input id="name" maxlength="14" autocomplete="off" enterkeyhint="done" value="${esc(store.get('name') || '')}"></label>
  ${join ? '' : '<div class="two"><button class="' + (h && h.S || c ? '' : 'main') + '" data-a="solo">Allein spielen</button><button data-a="open">Tisch eröffnen</button></div><p class="soft other">Oder bei jemandem mitspielen</p>'}
  <div class="two joinrow"><input id="code" inputmode="numeric" maxlength="6" placeholder="Tischnummer" aria-label="Tischnummer" autocomplete="off"><button class="${join ? 'main' : ''}" data-a="join">Beitreten</button></div>
  ${join ? '<button class="ghost" data-a="home">Zur Startseite</button>' : ''}</div>${join ? '' : dockBar()}</div>`;
  if (join) $('#code').value = join;
}
const myName = () => { document.activeElement?.blur?.(); const n = cleanName($('#name') ? $('#name').value : store.get('name')); if (n !== 'Gast') store.set('name', n); return n; };
function status(s, x) {
  if (s === 'ok' && st === s && V) return;                                      // Gast: nicht vor jeder neuen Ansicht die alte nochmals zeichnen
  const changed = s !== st;
  st = s;
  if (s === 'none') notFound = true; else if (s !== 'wait') notFound = false;         // bleibt stehen, während weiter gesucht wird
  if (s === 'full') { toast(x ? 'Dieses Spiel läuft schon' : 'Der Tisch ist voll'); home(); }
  else if (s === 'bye') { toast('Der Tisch wurde geschlossen'); home(); }
  else if (s === 'denied') { toast('Der Gastgeber hat den Beitritt nicht bestätigt.'); home(); }
  else if (s === 'busy') { toast('Zu viele offene Anfragen. Bitte versuche es später.'); home(); }
  else if (s === 'update') { toast('Andere App-Version. Beide Geräte bitte neu laden.'); home(); }
  else if (s === 'invalid-view') { toast('Ungültige Spieldaten. Verbindung beendet.'); home(); }
  else if (s === 'code-conflict') { toast('Tischnummer belegt. Bitte den Tisch neu eröffnen.'); if (V) render(); }
  else if (s === 'identity-mismatch' || s === 'auth-failed') {
    dropFlyer(); clearFx(); clearTimeout(endTimer); roundShown = ''; V = null;
    hideSheet(); awake(); connecting();
  }
  else if (V) { render(); if (changed && !V.host && atEnd() && sheetOpen && sheetLock && !confirmLeave) ending(); }
  else if (client) connecting();
}
const connecting = () => {
  const failed = st === 'identity-mismatch' || st === 'auth-failed';
  const note = st === 'identity-mismatch' ? 'Die Identität des Gastgebers stimmt nicht mit deiner gespeicherten Verbindung überein. Das passiert auch, wenn dich der Gastgeber entfernt hat. Bitte kläre das mit ihm und lass dir eine neue Tischnummer geben. Dein bisheriger Zugang bleibt erhalten.' : st === 'auth-failed' ? 'Die sichere Verbindung konnte nicht bestätigt werden. Bitte versuche es später erneut. Dein bisheriger Zugang bleibt erhalten.' : st === 'pending' ? 'Warte auf die Freigabe durch den Gastgeber.' : notFound ? '<b>Kein Tisch mit dieser Nummer gefunden.</b> Prüfe die Nummer, ich suche weiter.' : st === 'err' ? 'Keine Verbindung zum Internet. Ich versuche es weiter.' : 'Beide Geräte brauchen Internet für den Verbindungsaufbau.';
  const reset = st === 'identity-mismatch' && (store.get('client')?.code === pendingJoin || store.get('join-attempt')?.code === pendingJoin);
  app.innerHTML = `<div class="page"><div class="slate card col waiting"><p>${failed ? 'Verbindung abgelehnt' : 'Verbinde mit Tisch'}</p><div class="code">${esc(pendingJoin)}</div><p class="soft" role="status">${note}</p><button data-a="pause">${failed ? 'Zur Startseite' : 'Abbrechen'}</button>${reset ? '<button class="ghost" data-a="forget-guest">Gespeicherten Zugang entfernen</button>' : ''}</div></div>`;
};
function startHost(online, saved) {
  const n = myName(); // Ein gespeicherter Gast-Zugang bleibt unabhängig vom eigenen Spiel erhalten.
  host = Host(saved || { code: '', online, opt: { game: lastGame(), mult: false }, seats: [{ pid: PID, name: n }], S: null }, onView, status); host.push();
  if (!saved && !online && host.H.opt.game === 'sepp') { host.addBot(); host.addBot(); }   // allein: zwei Gegner; am Tisch kommen zuerst die Gäste
  if (host.H.online) host.open();
}
function startClient(code) { const n = myName(); pendingJoin = code; st = 'wait'; notFound = false; V = null; client = Client(code, n, onView, status); connecting(); }
function onView(v) {
  const was = V; V = v; const key = v.g + v.round + v.turn + v.hand?.length + v.phase;
  if (!was || key !== onView.k) { sel = wishFor = tip = selMid = -1; tschau = false; } onView.k = key;
  if (was && was.g === 'lobby' && v.g !== 'lobby') { hideSheet(); roundShown = ''; }
  if (v.g === 'lobby') { born.clear(); clearFx(); dealt = ''; }
  else if (was && was.g === v.g && was.round === v.round) {                      // was hat sich verändert?
    if (v.g === 'sepp') drawn = v.counts.map((n, p) => [p, n - was.counts[p]]).filter(([, n]) => n > 0);
    else if (v.g === 'schieber') {
      if (was.mode < 0 && v.mode >= 0) reveal = true;
      if (v.score[0] !== was.score[0] || v.score[1] !== was.score[1]) { gain = { from: was.score.slice(), d: v.score.map((x, i) => x - was.score[i]) }; born.set('gain', performance.now()); }
    }
  }
  awake(); render();
}

/* ---------- Lobby ---------- */
const joinRequests = () => (V?.requests || []).map(r => `<div class="join-request"><span>${esc(r.name)}</span><button data-a="approve" data-i="${r.id}" aria-label="${esc(r.name)} annehmen">Annehmen</button><button class="ghost" data-a="deny" data-i="${r.id}" aria-label="${esc(r.name)} ablehnen">Ablehnen</button></div>`).join('');
const requestPanel = () => V?.requests?.length ? `<div class="request-panel"><h3>Beitrittsanfragen</h3>${joinRequests()}</div>` : '';
function requestSheet() { showSheet(`<h2>Beitrittsanfragen</h2>${joinRequests() || '<p>Keine offenen Anfragen.</p>'}<button class="main" data-a="close">Schliessen</button>`); }

const seg = (k, v, list) => `<div class="seg">${list.map(([x, l, s]) => `<button data-a="opt" data-k="${k}" data-v="${x}" aria-pressed="${String(v) === String(x)}" ${V.host ? '' : 'disabled'}>${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
let openRequests = 0;
function lobby() {
  const sch = V.opt.game === 'schieber', four = V.opt.game !== 'sepp', row = i => { const s = V.seats[i]; return `<div class="seat ${swapSel === i ? 'sel' : ''}"><span>${esc(s.name)}${i === V.seat ? ' (du)' : s.bot ? ' <small class="soft">Computer</small>' : ''}${s.off ? ' <small class="soft">getrennt</small>' : ''}</span>${V.host && sch ? `<button data-a="swap" data-i="${i}">${swapSel === i ? 'Gewählt' : 'Tauschen'}</button>` : ''}${V.host && i !== V.seat && !(four && s.bot) ? `<button data-a="kick" data-i="${i}" aria-label="${esc(s.name)} entfernen">Entfernen</button>` : ''}</div>`; };
  const note = st === 'ok' ? (V.host ? 'Nur mit Mitspielern teilen. Neue Gäste brauchen deine Freigabe.' : 'Du sitzt am Tisch.') : !V.host ? 'Verbindung zum Gastgeber unterbrochen. Ich versuche es weiter.' : st === 'err' ? 'Keine Verbindung zum Internet. Ich versuche es weiter.' : st === 'code-conflict' ? 'Tischnummer belegt. Bitte den Tisch verlassen und neu eröffnen.' : 'Verbinde …';
  const head = V.online ? `<div class="slate tisch"><div><p class="soft">Tischnummer</p><div class="code">${esc(V.code || '····')}</div></div>${V.host ? '<button data-a="share" aria-label="Einladung teilen">Teilen</button>' : ''}<p class="soft">${note}</p></div>` : '<h1>Dein Tisch</h1>';
  // Listen nicht an den Anfang springen lassen, ausser es ist eine neue Beitrittsanfrage da
  const n = V.requests?.length || 0, parts = ['.scroll', '.setup', '.seats'], at = parts.map(q => n > openRequests ? 0 : $('.lobby ' + q)?.scrollTop || 0); openRequests = n;
  app.innerHTML = `<div class="page lobby"><div class="scroll"><div class="setup">${head}
  ${V.host ? requestPanel() : ''}
  ${seg('game', V.opt.game, GAME_LIST)}
  ${sch ? seg('mult', V.opt.mult, [[false, 'Alles einfach', 'bis 1000 Punkte'], [true, 'Mit Faktoren', 'bis 2500 Punkte']]) : ''}</div>
  <div class="col seats">${sch ? `<p class="team">Team 1</p>${row(0)}${row(2)}<p class="team">Team 2</p>${row(1)}${row(3)}` : V.seats.map((_, i) => row(i)).join('')}
  ${V.host && sch ? `<p class="soft">${swapSel < 0 ? 'Teams ändern: «Tauschen» bei zwei Spielern.' : 'Jetzt den zweiten Spieler wählen.'}</p>` : ''}
  ${!four && V.host && V.seats.length < 4 ? '<button data-a="bot">Computer dazunehmen</button>' : ''}${V.opt.game === 'hose' ? '<p class="soft">Vier Plätze, drei Einsätze pro Person.</p>' : ''}</div></div>
  <div class="col end">${V.host ? (n ? '<button class="main" disabled>Offene Anfragen zuerst bearbeiten</button>' : '<button class="main" data-a="start">Karten geben</button>') : '<p class="soft">Der Gastgeber startet das Spiel.</p>' + pauseButton}<button class="ghost" data-a="quit">Tisch verlassen</button></div></div>`;
  parts.forEach((q, k) => { const e = $('.lobby ' + q); if (e) e.scrollTop = at[k]; });
}

/* ---------- Spieltisch ---------- */
const placeOf = i => { const n = V.seats.length, d = (i - V.me + n) % n; return n === 2 ? d * 2 : n === 3 ? [0, 1, 3][d] : d; };
function noteText() {
  const n = V.note; if (!n) return '';
  if (V.g === 'hose') return { klopft: 'Klopft!', tauscht: 'tauscht', alle: 'tauscht alle', bleibt: 'behält' }[n] || '';
  return n === 'stoeck' ? 'Stöck!' : n === 'tschau' ? 'Tschau!' : n === 'sepp' ? 'Sepp!' : n === 'vergessen' ? 'Tschau vergessen, +2' : n === 'passt' ? 'Weiter' : n === 'richtung' ? 'Wechsel!' : n === 'decken' ? 'Decken!' : n.startsWith('zieht') ? `zieht ${n.slice(5)}` : '';
}
function prompt() {
  const mine = V.turn === V.me;
  if (st !== 'ok' && V.online && !V.host) return 'Verbindung unterbrochen …';
  if (V.phase === 'trick') return V.tw < 0 || V.table.length < 4 ? '' : V.tw === V.me ? 'Dein Stich' : `Stich für ${esc(nm(V.tw))}`;
  if (V.g === 'hose' && V.lives[V.me] < 0) return 'Du bist ausgeschieden';
  if (V.turn < 0) return '';
  if (!mine && V.seats[V.turn].off && !V.seats[V.turn].bot) return `${esc(nm(V.turn))} ist getrennt, der Computer springt ein`;
  if (V.g === 'hose') {
    if (V.phase === 'dealer') return mine ? 'Behalten oder alle wechseln?' : `${esc(nm(V.turn))} gibt`;
    const knocked = V.knock < 0 ? '' : V.knock === V.me ? 'Du hast geklopft' : `${esc(nm(V.knock))} hat geklopft`;
    if (!mine) return knocked || `${esc(nm(V.turn))} ist dran`;
    if (oneSuit(V.mid)) return V.first ? 'Gleiche Farbe: nimm alle drei' : `Gleiche Farbe: alle oder ${knocked ? 'behalten' : 'klopfen'}`;
    if (sel >= 0) return 'Jetzt eine Tischkarte wählen';
    if (selMid >= 0) return 'Jetzt eine Handkarte wählen';
    if (sameRank(V.mid)) return '30,5 in der Mitte: eine oder alle drei';
    return knocked ? `Letzte Runde: ${knocked}` : V.first ? 'Erste Runde: Du musst tauschen' : 'Tauschen oder klopfen';
  }
  if (!mine) return `${esc(nm(V.turn))} ${V.phase === 'trump' ? 'wählt Trumpf' : 'ist dran'}`;
  if (V.phase === 'trump') return V.shoved ? 'Geschoben: Du bestimmst' : 'Du bestimmst';
  if (wishFor >= 0) return 'Welche Farbe?';
  if (sel >= 0) return V.g === 'sepp' ? 'Nochmals tippen' : 'Nochmals tippen oder hochziehen';
  if (V.g === 'sepp') return V.pend ? (V.legal.length ? `7 legen oder ${V.pend} ziehen` : `Du musst ${V.pend} ziehen`) : V.again ? (V.hand.length ? 'Ass: Du legst nochmals' : 'Ass decken: Zieh eine Karte') : V.legal.length ? 'Du bist dran' : 'Keine passende Karte';
  return V.table.length ? 'Du bist dran' : 'Du spielst aus';
}
function render() {
  if (F && F.mode === 'drag') return;                                          // Hand nicht unter dem Finger wegziehen
  if (!V) return; if (V.g === 'lobby') { dropFlyer(); hideSheet(); return lobby(); }
  if (V.g === 'hose') return renderHose();
  const H = app.clientHeight, W = Math.min(innerWidth, 760), n = V.hand.length, avail = W - 20, sch = V.g === 'schieber', mine = V.turn === V.me, us = V.me % 2;
  let cw = Math.max(46, Math.min(W * .26, H * .165, 118));
  const tall = 8 * 44 + cw > avail && H > 500;                                  // neun Karten passen nicht in eine Reihe
  if (tall) cw = Math.max(46, Math.min(cw, H * .14));
  const rows = tall && (n - 1) * 44 + cw > avail ? 2 : 1, per = Math.ceil(n / rows), tw = Math.max(44, Math.min(W * .23, H * (tall ? .118 : .125), 150));
  const step = per > 1 ? Math.max(44, Math.min(cw + 6, (avail - cw) / (per - 1))) : cw, longHand = (per - 1) * step + cw > avail;
  // Menüknopf: oben rechts auf dem Tisch; wo es dort eng wird (Querformat, kleine Geräte mit offener Wahl) in der Zeile unter dem Tisch
  const inAct = H < 500 || H < 620 && (sch ? V.phase === 'trump' && mine : wishFor >= 0), menuBtn = MENU_BTN;
  const nt = noteText(), scroll = $('.hand')?.scrollLeft || 0;
  const pl = V.seats.map((s, i) => { const p = placeOf(i), note = nt && V.noteP === i ? `<div class="bubble">${esc(nt)}</div>` : ''; if (!p) return note ? `<div class="pl p0">${note}</div>` : '';
    const backs = `<div class="backs" aria-hidden="true">${backSVG.repeat(Math.min(V.counts[i], sch ? 9 : 7))}</div>`;
    return `<div data-p="${i}" class="pl p${p} ${V.turn === i ? 'on' : ''} ${s.off ? 'off' : ''}"><span>${esc(s.name)}${sch && V.mode >= 0 && V.by === i ? suitIcon(V.mode, 17) : ''}</span>${sch ? backs + (V.mode < 0 && V.fore === i ? '<em>Vorhand</em>' : '') : `${backs}<em>${V.counts[i]} ${V.counts[i] === 1 ? 'Karte' : 'Karten'}</em>`}${note}</div>`; }).join('');
  let mid = '';
  if (sch) {
    const key = V.played.length + '/' + V.round;
    mid = V.table.map((c, k) => { const s = (V.lead + k) % 4, [x, y] = XY[placeOf(s)];
      if (k === V.table.length - 1 && key !== lastTable && !(F && F.c === c)) born.set('t' + V.round + ':' + c, performance.now());
      return `<div data-c="${c}" data-s="${s}" role="img" aria-label="${esc(nm(s))}: ${cardName(c)}" class="tc ${V.phase === 'trick' && V.table.length === 4 && s === V.tw ? 'win' : ''}" data-vars="--x:${x * tw}px;--y:${y * tw * 1.25}px;--a:${[-3, 4, 2, -5][k]}deg">${cardSVG(c)}</div>`; }).join(''); lastTable = key;
    if (V.phase === 'trump' && mine) mid += `<div class="panel"><strong>Was ist Trumpf?</strong><div class="modes">${MODES.map((m, i) => `<button data-a="mode" data-i="${i}">${suitIcon(i, 26)}${m}${V.mult ? `<small>${FACTOR[i]}×</small>` : ''}</button>`).join('')}</div>${V.shoved ? '' : '<button class="main" data-a="shove">Schieben</button>'}</div>`;
  } else {
    if (render.top !== V.top && !(F && F.c === V.top)) born.set('t' + V.round + ':' + V.top, performance.now());
    mid = `<button class="stock" data-a="draw" aria-label="Karte ziehen" ${mine && !V.drew && wishFor < 0 ? '' : 'disabled'}>${backSVG}<small>${V.stock} im Stapel</small></button><div class="pile">${[...V.under, V.top].map((c, k, a) => `<div data-c="${c}" ${k === a.length - 1 ? `role="img" aria-label="Oberste Karte: ${cardName(c)}"` : 'aria-hidden="true"'} class="tc" data-vars="--x:0px;--y:${k === a.length - 1 ? 1 : 0}px;--a:${(c * 37 % 17) - 8}deg">${cardSVG(c)}</div>`).join('')}</div>${V.wish >= 0 ? `<div class="wish" role="img" aria-label="Gewünschte Farbe: ${SUITS[V.wish]}">${suitIcon(V.wish, 40)}<span aria-hidden="true"><b>${SUITS[V.wish]}</b><small>gewünscht</small></span></div>` : ''}`; render.top = V.top;
    if (V.seats.length > 2) mid += `<div class="dir ${V.dir < 0 ? 'cw' : ''}" role="img" aria-label="Spielrichtung: ${V.dir < 0 ? 'im' : 'gegen den'} Uhrzeigersinn">${DIR_ICON}<small aria-hidden="true">Richtung</small></div>`;
    if (wishFor >= 0) mid += `<div class="panel ask"><strong>Farbe wünschen</strong><div class="modes">${SUITS.map((m, i) => `<button data-a="wish" data-i="${i}">${suitIcon(i, 26)}${m}</button>`).join('')}</div></div>`;
  }
  const lastBtn = sch && V.phase === 'play' && V.last ? '<button class="lastbtn" data-a="last" aria-label="Letzter Stich">Letzter<br>Stich</button>' : '';
  const btn = (sch ? `${V.phase === 'play' && mine ? '<button data-a="tip">Tipp</button>' : ''}`
    : `${canAnnounceTschau(V) ? `<button class="tschau" data-a="tschau" aria-pressed="${tschau}">Tschau!</button>` : ''}${wishFor >= 0 ? '<button data-a="wish-cancel">Zurück</button>' : mine ? V.drew ? '<button data-a="pass">Weiter</button>' : `<button class="${V.legal.length ? '' : 'main'}" data-a="draw">${V.pend ? V.pend + ' ziehen' : 'Ziehen'}</button>` : ''}`) + (sel >= 0 && wishFor < 0 && canPlay(sel) ? selectedPlayButton() : '') + (V.host && V.requests?.length ? `<button data-a="requests">Anfragen (${V.requests.length})</button>` : '');
  const tricks = t => V.mode >= 0 ? `<small>${V.won[t]} ${V.won[t] === 1 ? 'Stich' : 'Stiche'}</small>` : '';
  const score = sch ? `<div>Wir<b data-t="${us}">${V.score[us]}</b>${tricks(us)}</div><div class="t">${V.mode >= 0 ? suitIcon(V.mode, 28) + (V.mode < 4 ? 'Trumpf' : MODES[V.mode]) : 'bis ' + V.target}</div><div>Die anderen<b data-t="${1 - us}">${V.score[1 - us]}</b>${tricks(1 - us)}</div>` : V.seats.map((s, i) => `<div>${esc(nm(i))}<b>${V.wins[i]}</b><small>${V.wins[i] === 1 ? 'Sieg' : 'Siege'}</small></div>`).join('');
  const fe = app.contains(document.activeElement) ? document.activeElement.dataset : null;
  const pool = {}; for (const e of app.querySelectorAll('.game svg[data-f]')) (pool[e.dataset.f] ||= []).push(e);   // gezeichnete Karten weiterverwenden: kein Flackern
  const taken = sch && V.last && !V.table.length ? [...app.querySelectorAll('.table .tc[data-c]')].map(e => { const [x, y] = middle(e); return { x, y, w: e.offsetWidth, a: Number.parseFloat(e.style.getPropertyValue('--a')) || 0, html: e.innerHTML }; }) : [];
  const hk = V.g + V.round;
  if (dealt !== hk) born.set('d' + hk, performance.now());
  const dealing = !calm.matches && age('d' + hk) < 1200;
  const card = (c, k) => { const no = mine && V.phase === 'play' && !V.legal.includes(c); return `<button data-a="card" data-i="${c}" aria-pressed="${sel === c}" aria-disabled="${no}" aria-label="${esc(cardName(c))}${no ? ', jetzt nicht erlaubt' : ''}" class="${no ? 'no' : ''} ${sel === c ? 'sel' : ''} ${tip === c ? 'tip' : ''}" data-vars="--i:${k}">${cardSVG(c)}${dealing ? `<i class="back" aria-hidden="true">${backSVG}</i>` : ''}</button>`; };
  const hand = [0, 1].slice(0, rows).map(r => `<div class="row">${V.hand.slice(r * per, (r + 1) * per).map((c, k) => card(c, r * per + k)).join('')}</div>`).join('');
  const said = sch && V.said ? `<div class="said">${V.said.map(w => `<div><p><b>${esc(nm(w.p))}:</b> ${esc(w.n)}, ${w.pts}</p><div>${w.cards.map(cardSVG).join('')}</div></div>`).join('')}</div>` : '';
  app.innerHTML = `<div class="game ${sch ? 'sch' : ''}" data-vars="--cw:${cw}px;--tw:${tw}px;--step:${step}px"><div class="bar"><div class="score slate">${score}</div></div>
  <div class="table">${inAct ? '' : menuBtn}${lastBtn}${pl}${mid}</div><div class="act">${inAct ? menuBtn : ''}<p>${prompt()}</p>${btn}</div>
   <div class="hand ${longHand ? 'long' : ''} ${tall ? 'tall' : ''} ${mine && V.phase === 'play' ? 'mine' : ''}" role="group" aria-label="Deine Handkarten${longHand ? ', horizontal scrollen für weitere Karten' : ''}">${hand}</div>${said}</div>`;
  applyVars(app);
  for (const e of app.querySelectorAll('svg[data-f]')) { const o = pool[e.dataset.f]?.pop(); if (o) e.replaceWith(o); }
  $('.hand').scrollLeft = scroll; dealt = hk; if (mine) $('.act p').classList.add('mine'); if (sch) fitTrick(); placeFlyer();
  animate(hk, taken);
  afterRender(fe);
}
const atEnd = () => V && (V.phase === 'round' || V.phase === 'game');
function afterRender(fe) {
  if (fe && fe.a) ($(`#app [data-a="${fe.a}"]${fe.i ? `[data-i="${fe.i}"]` : ''}`) || $('.hand button') || $('.menubtn'))?.focus({ preventScroll: true });
  speak();
  const rk = V.g + V.round + V.phase;
  if (atEnd()) {
    if (roundShown !== rk) {                                                    // erst den letzten Stich einziehen lassen
      roundShown = rk; clearTimeout(endTimer);
      endTimer = setTimeout(() => { if (V && V.g + V.round + V.phase === rk && !confirmLeave) { ending(); if (won()) celebrate([0, 1, 2, 3].map(i => suitIcon(i, 26))); } }, calm.matches ? 0 : 800);
    }
  } else if (roundShown) { roundShown = ''; clearTimeout(endTimer); hideSheet(); }
}
const XY = [[0, .62], [.72, 0], [0, -.62], [-.72, 0]];
/* Alle vier Stichkarten bleiben auf dem Tisch: ist er niedrig (Querformat, kleine Geräte), rücken oben und unten
   zusammen und die Seiten weiter auseinander; reicht auch das nicht, werden die Karten kleiner. */
function fitTrick() {
  const table = $('.table'), h = table.clientHeight, box = table.getBoundingClientRect();
  let tw = Number.parseFloat($('.game').style.getPropertyValue('--tw'));
  const head = $('.table .p2 span')?.getBoundingClientRect();                                      // Name des Partners direkt über dem Stich?
  const top = head && Math.abs(head.left + head.width / 2 - box.left - box.width / 2) < tw ? head.bottom - box.top : 0;
  const room = h - top - 4; if (room < tw * 2.15) { tw = room / 2.15; table.style.setProperty('--tw', tw + 'px'); }
  const y = Math.max(.2, Math.min(.62, (room / tw - 1.65) / 2.5));                                // 1.65: Kartenhöhe samt Drehung
  const side = $('.table .p1 span')?.getBoundingClientRect();                                      // seitlich nicht unter die Namen schieben
  const x = Math.max(.72, Math.min(.72 + (.62 - y) * .9, side ? (side.left - box.left - box.width / 2) / tw - .56 : 9));
  const half = tw * (.825 + 1.25 * y), mid = Math.min(Math.max(h * .51, top + half), h - half - 2);
  for (const e of table.querySelectorAll('.tc[data-s]')) {
    const [dx, dy] = XY[placeOf(+e.dataset.s)];
    e.style.top = mid + 'px'; e.style.setProperty('--x', Math.sign(dx) * x * tw + 'px'); e.style.setProperty('--y', Math.sign(dy) * y * 1.25 * tw + 'px');
  }
}
const DIR_ICON = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>';   // gegen den Uhrzeigersinn, .cw spiegelt
const MENU_BTN = '<button class="menubtn" data-a="menu" aria-label="Menü"><svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"><path d="M3 5H19M3 11H19M3 17H19"/></svg></button>';

/* ---------- Hose abe ---------- */
const lifeMarks = (l, me) => l < 0 ? 'raus' : l === 0 ? me ? 'schwimmst' : 'schwimmt' : '●'.repeat(l) + '○'.repeat(3 - l);
const lifeText = (l, me) => l < 0 ? 'ausgeschieden' : l === 0 ? me ? 'schwimmst' : 'schwimmt' : `${l} ${l === 1 ? 'Einsatz' : 'Einsätze'}`;
const points31 = h => feuer(h) ? '3 Asse' : String(hoseScore(h)).replace('.', ',');
const hoseTurn = () => V.phase === 'play' && V.turn === V.me;
function renderHose() {
  const H = app.clientHeight, W = Math.min(innerWidth, 760), mine = V.turn === V.me, inAct = H < 500;
  const cw = Math.max(56, Math.min(W * .27, H * .17, 124)), tw = Math.max(44, Math.min(W * .22, H * .135, 116));
  const nt = noteText(), hk = V.g + V.round;
  const before = new Map([...app.querySelectorAll('.game.hose [data-c]')].map(e => [+e.dataset.c, { r: cardRect(e), hand: !!e.closest('.hand'), html: cardSVG(+e.dataset.c) }]));
  const same = app.querySelector('.game.hose')?.dataset.hk === hk;
  const pl = V.seats.map((s, i) => {
    const p = placeOf(i), note = nt && V.noteP === i && !(V.knock === i && V.note === 'klopft') ? `<div class="bubble">${esc(nt)}</div>` : '';
    if (!p) return '';                                                     // unten steht die eigene Punktzahl
    const tag = note ? '' : V.knock === i ? '<em class="knock">geklopft</em>' : V.lives[i] < 0 ? '<em>draussen</em>' : V.dealer === i ? '<em>gibt</em>' : '';
    return `<div data-p="${i}" class="pl p${p} ${V.turn === i ? 'on' : ''} ${s.off ? 'off' : ''} ${V.lives[i] < 0 ? 'gone' : ''}"><span>${esc(s.name)}</span><div class="backs" aria-hidden="true">${backSVG.repeat(V.counts[i])}</div>${tag}${note}</div>`;
  }).join('');
  const can = hoseTurn(), all = V.phase === 'play' && oneSuit(V.mid), triple = V.phase === 'play' && sameRank(V.mid), single = can && !all;
  const mid = V.phase === 'dealer' ? `<div class="mid" role="img" aria-label="Drei verdeckte Tischkarten">${`<div>${backSVG}</div>`.repeat(3)}</div>`
    : `<div class="mid ${all || triple ? 'all' : ''}" role="group" aria-label="Karten in der Mitte${all ? ', alle gleiche Farbe' : triple ? ', drei gleiche Werte' : ''}">${V.mid.map(c => `<button data-a="mcard" data-i="${c}" data-c="${c}" class="${selMid === c ? 'sel' : ''}" aria-pressed="${selMid === c}" aria-disabled="${!single}" aria-label="Tischkarte ${cardName(c)}">${cardSVG(c)}</button>`).join('')}</div>`;
  if (dealt !== hk) born.set('d' + hk, performance.now());
  const dealing = !calm.matches && age('d' + hk) < 1200;
  const hand = V.hand.map((c, k) => `<button data-a="hcard" data-i="${c}" data-c="${c}" class="${sel === c ? 'sel' : ''}" aria-pressed="${sel === c}" aria-disabled="${!single}" aria-label="${cardName(c)}" data-vars="--i:${k}">${cardSVG(c)}${dealing ? `<i class="back" aria-hidden="true">${backSVG}</i>` : ''}</button>`).join('');
  const own = V.hand.length ? `<div class="pts">Du hast <b>${points31(V.hand)}</b></div>` : '';
  const btn = (mine && V.phase === 'dealer' ? `<button class="${hoseScore(V.hand) >= 17 ? 'main' : ''}" data-a="keep">Behalten</button><button class="${hoseScore(V.hand) >= 17 ? '' : 'main'}" data-a="redeal">Alle wechseln</button>`
    : can ? `${all || triple ? `<button class="${(all && V.first) || (triple && hoseScore(V.hand) < 30.5) ? 'main' : ''}" data-a="swapall">Alle nehmen</button>` : ''}${V.knock < 0 ? `<button data-a="knock" ${V.first ? 'disabled title="Erst ab der zweiten Runde"' : ''}>Klopfen</button>` : '<button data-a="stay">Behalten</button>'}` : '')
    + (V.host && V.requests?.length ? `<button data-a="requests">Anfragen (${V.requests.length})</button>` : '');
  const score = V.seats.map((s, i) => `<div class="${V.turn === i ? 'now' : ''}">${esc(nm(i))}<b class="lives ${V.lives[i] > 0 ? '' : 'word'}" role="img" aria-label="${lifeText(V.lives[i], i === V.me)}">${lifeMarks(V.lives[i], i === V.me)}</b></div>`).join('');
  const fe = app.contains(document.activeElement) ? document.activeElement.dataset : null;
  app.innerHTML = `<div class="game hose" data-hk="${hk}" data-vars="--cw:${cw}px;--tw:${tw}px;--step:${cw + 12}px"><div class="bar"><div class="score slate">${score}</div></div>
  <div class="table">${inAct ? '' : MENU_BTN}${pl}${mid}${own}</div><div class="act">${inAct ? MENU_BTN : ''}<p>${prompt()}</p>${btn}</div>
  <div class="hand ${mine && V.phase !== 'round' ? 'mine' : ''}" role="group" aria-label="Deine Handkarten"><div class="row">${hand}</div></div></div>`;
  applyVars(app);
  dealt = hk; if (mine) $('.act p').classList.add('mine');
  animate(hk, []);
  if (same && !dealing) moveCards(before);
  afterRender(fe);
}
/* Getauschte Karten wandern sichtbar: aus der Hand in die Mitte, aus der Mitte zum Platz */
function moveCards(before) {
  if (calm.matches || !before.size) return;
  const now = new Set(), from = V.noteP >= 0 ? seatPoint(V.noteP) : null;
  for (const e of app.querySelectorAll('.game.hose [data-c]')) {
    const c = +e.dataset.c, old = before.get(c), r = e.getBoundingClientRect(); now.add(c);
    const [x, y] = old ? [old.r.left + old.r.width / 2, old.r.top + old.r.height / 2] : from || [];
    if (x === undefined) continue;
    const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) continue;                     // nur angehoben, nicht getauscht
    e.animate([{ transform: `translate(${dx}px,${dy}px) scale(${old ? old.r.width / r.width : .4})` }, { transform: getComputedStyle(e).transform }], { duration: 460, easing: 'cubic-bezier(.2,.9,.25,1)', composite: 'replace' });
  }
  if (!from) return;
  for (const [c, old] of before) if (!now.has(c) && !old.hand) ghost(old.html, old.r.width, [
    { transform: at(old.r.left + old.r.width / 2, old.r.top + old.r.height / 2, old.r.width), opacity: 1 },
    { opacity: 1, offset: .7 },
    { transform: at(from[0], from[1], old.r.width, 0, .35), opacity: 0 }], { duration: 480, easing: 'cubic-bezier(.3,.7,.3,1)' });
}
/* Eine Handkarte und eine Tischkarte antippen, in beliebiger Reihenfolge */
function chooseSwap(h, c) {
  if (V.phase === 'dealer' && V.turn === V.me) return toast('Zuerst «Behalten» oder «Alle wechseln»');
  if (!hoseTurn()) return toast('Du bist noch nicht dran');
  if (oneSuit(V.mid)) return toast('Gleiche Farbe in der Mitte: nur alle drei zusammen');
  if (h >= 0) sel = sel === h ? -1 : h; else selMid = selMid === c ? -1 : c;
  if (sel >= 0 && selMid >= 0) { const a = { t: 'swap', h: sel, c: selMid }; sel = selMid = -1; return act(a); }
  for (const b of app.querySelectorAll('.game.hose [data-c]')) { const on = +b.dataset.c === sel || +b.dataset.c === selMid; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', String(on)); }
  $('.act p').innerHTML = prompt(); speak();
}
const won = () => V.g === 'sepp' ? V.w === V.me : V.g === 'hose' ? V.phase === 'game' && V.winner === V.me : V.phase === 'game' ? V.winner === V.me % 2 : V.match === V.me % 2;
/* Von wo aus spielt jemand? Beim eigenen Platz unten aus der Hand. */
function seatPoint(p) {
  const e = $(`.pl[data-p="${p}"]`); if (p !== V.me && e) return middle(e);
  const h = $('.hand').getBoundingClientRect(); return [h.left + h.width / 2, h.top + h.height * .4];
}
function animate(hk, taken) {
  const table = $('.table').getBoundingClientRect(), centre = [table.left + table.width / 2, table.top + table.height * .51];
  // Austeilen: beim Schieber in Dreierpaketen, von der Tischmitte her, verdeckt und dann umgedreht
  for (const b of app.querySelectorAll('.hand button')) {
    const k = +b.style.getPropertyValue('--i'), [x, y] = middle(b), dx = centre[0] - x, dy = centre[1] - y;
    const delay = V.g === 'schieber' ? Math.floor(k / 3) * 170 + (k % 3) * 45 : k * 65;
    play(b, 'd' + hk, [
      { transform: `translate(${dx}px,${dy}px) rotate(-10deg) scale(.5,.5)`, opacity: 0 },
      { opacity: 1, offset: .08 },
      { transform: 'translate(0,0) rotate(0) scale(1,1)', offset: .66 },
      { transform: 'translate(0,-6px) rotate(0) scale(.04,1)', offset: .82 },
      { transform: getComputedStyle(b).transform }], { duration: 640, delay });
    play(b.querySelector('.back'), 'd' + hk, [{ opacity: 1 }, { opacity: 1, offset: .82 }, { opacity: 0, offset: .82 }, { opacity: 0 }], { duration: 640, delay });
  }
  // Ausgespielte Karte: kommt vom Platz des Spielers
  for (const e of app.querySelectorAll('.table .tc[data-c]')) {
    const c = e.dataset.c, key = 't' + V.round + ':' + c; if (age(key) === null || (F && F.c === +c)) continue;
    const from = V.g === 'schieber' ? seatPoint(+e.dataset.s) : V.noteP >= 0 ? seatPoint(V.noteP) : middle($('.stock'));   // Startkarte: vom Stapel
    const x = e.style.getPropertyValue('--x'), y = e.style.getPropertyValue('--y'), a = Number.parseFloat(e.style.getPropertyValue('--a')) || 0;
    play(e, key, [
      { transform: `translate(${from[0] - centre[0]}px,${from[1] - centre[1]}px) rotate(${a - 28}deg) scale(.45)`, opacity: .3 },
      { transform: `translate(${x},${y}) rotate(${a}deg) scale(1.07)`, opacity: 1, offset: .76 },
      { transform: `translate(${x},${y}) rotate(${a}deg) scale(1)` }], { duration: 440 });
  }
  if (V.g === 'schieber' && taken.length === 4 && V.last) collectTrick(taken, seatPoint(V.last.w), backSVG);
  const stock = $('.stock svg');
  if (stock && drawn.length) for (const [p, n] of drawn) dealTo(middle(stock), seatPoint(p), n, stock.getBoundingClientRect().width, backSVG);
  drawn = [];
  if (reveal && V.mode >= 0) {
    const slot = $('.score .t');
    announce(`${suitIcon(V.mode, 76)}<b>${V.mode < 4 ? MODES[V.mode] + ' ist Trumpf' : MODES[V.mode]}</b><small>${V.by === V.me ? 'Du bestimmst' : esc(nm(V.by)) + ' bestimmt'}</small>`, [centre[0], centre[1]], middle(slot));
  }
  reveal = false;
  countUp();
}
/* Punkte zählen hoch, der Zuwachs steigt als Zahl auf */
function countUp() {
  if (!gain || calm.matches || age('gain') > 1400) return;
  const g = gain, step = () => {
    if (gain !== g || !V || V.g !== 'schieber') return;
    const t = Math.min(1, age('gain') / 700), e = 1 - (1 - t) ** 3;
    for (const b of app.querySelectorAll('.score b[data-t]')) b.textContent = Math.round(g.from[+b.dataset.t] + g.d[+b.dataset.t] * e);
    if (t < 1) requestAnimationFrame(step);
  };
  step();
  for (const b of app.querySelectorAll('.score b[data-t]')) {
    const d = g.d[+b.dataset.t]; if (d <= 0) continue;
    const chip = Object.assign(document.createElement('i'), { className: 'plus', textContent: '+' + d }); chip.setAttribute('aria-hidden', 'true'); b.parentNode.append(chip);
    play(chip, 'gain', [{ transform: 'translate(-50%,8px) scale(.8)', opacity: 0 }, { transform: 'translate(-50%,0) scale(1.1)', opacity: 1, offset: .2 }, { opacity: 1, offset: .75 }, { transform: 'translate(-50%,-8px)', opacity: 0 }], { duration: 1400, easing: 'ease-out' });
    setTimeout(() => chip.remove(), 1400);
  }
}

/* Für VoiceOver: letzte Karte und wer dran ist, nur bei Änderungen */
function speak() {
  const l = V.g === 'schieber' ? V.played[V.played.length - 1] : null, card = V.g === 'hose' ? `${V.noteP >= 0 && V.note ? `${nm(V.noteP)}: ${noteText()} ` : ''}${V.mid.length ? `In der Mitte: ${V.mid.map(cardName).join(', ')}. ` : ''}` : l ? `${nm(l.p)}: ${cardName(l.c)}. ` : V.g === 'sepp' ? `Oben liegt ${cardName(V.top)}. ` : '';
  const trump = V.g === 'schieber' && V.mode >= 0 && !V.played.length ? `${MODES[V.mode]}${V.mode < 4 ? ' ist Trumpf' : ''}. ` : '';
  const p = $('.act p').textContent, t = p ? trump + card + p : '', e = $('#say'); if (e.textContent !== t) e.textContent = t;
}

/* ---------- Dialoge ---------- */
let sheetOpen = false, sheetLock = false, returnFocus = null;
const sy = new Spring(innerHeight, y => { const b = sheet.firstElementChild; if (!b) return; const h = b.offsetHeight || 1; b.style.transform = `translate3d(0,${y}px,0)`; sheet.style.setProperty('--p', Math.max(0, Math.min(1, 1 - y / h)).toFixed(3)); });
function showSheet(h, lock = false) {
  const fresh = !sheetOpen; if (fresh) returnFocus = app.contains(document.activeElement) ? document.activeElement : null; sheetLock = lock; sheetOpen = true; sheet.hidden = false; sheet.classList.remove('out');
  sheet.innerHTML = `<div class="box glass-modal" role="dialog" aria-modal="true" tabindex="-1"><div class="grab" aria-hidden="true"></div>${h}</div>`;
  const box = sheet.firstElementChild; box.setAttribute('aria-label', box.querySelector('h2')?.textContent || 'Dialog'); app.inert = true;
  if (fresh) sy.set(innerHeight * .9); else sy.step(sy.x); sy.to(0, { resp: .38 }); sheet.firstElementChild.focus({ preventScroll: true });
}
function hideSheet(vel) {
  confirmLeave = false; if (!sheetOpen) return; dockTo('dock-play'); const back = sheet.contains(document.activeElement); app.inert = false; if (back) (returnFocus?.isConnected ? returnFocus : $('.menubtn') || app.querySelector('button'))?.focus({ preventScroll: true }); returnFocus = null; sheetOpen = sheetLock = false; sheet.classList.add('out');
  sy.to(innerHeight, { resp: .35, vel: typeof vel === 'number' ? vel : undefined, done: () => { sheet.hidden = true; sheet.innerHTML = ''; } });
}
sheet.addEventListener('pointerdown', e => {                                    // Dialog am oberen Rand greifen und wegziehen
  if (!sheetOpen || e.button || !e.target.closest('.grab,h2')) return;
  const t = tracker(e), y0 = sy.x, p0 = e.clientY; sy.stop();
  const move = e => { t.add(e); const d = y0 + e.clientY - p0; sy.x = d < 0 || sheetLock ? rubber(d, 240) : d; sy.step(sy.x); };
  const up = e => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (!sheetOpen) return;
    const v = e.type === 'pointerup' ? t.vel()[1] : 0;
    if (!sheetLock && sy.x + project(v, .995) > sheet.firstElementChild.offsetHeight / 2) hideSheet(v); else sy.to(0, { damp: .85, resp: .3, vel: v });
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
});
function ending() {
  const go = l => V.host ? `<button class="main" data-a="next">${l}</button>` :
    `${st === 'ok' ? '<p class="soft" role="status">Der Gastgeber gibt die nächsten Karten.</p>' : '<p class="soft" role="status">Verbindung zum Gastgeber unterbrochen. Ich versuche es weiter.</p>' + pauseButton}<button class="ghost" data-a="quit">Tisch verlassen</button>`;
  if (V.g === 'sepp') return showSheet(`<h2>${V.w === V.me ? 'Sepp! Du hast gewonnen' : `${esc(nm(V.w))} hat gewonnen`}</h2><table>${V.seats.map((s, i) => `<tr class="w"><td>${esc(nm(i))}</td><td>${V.wins[i]} ${V.wins[i] === 1 ? 'Sieg' : 'Siege'}</td></tr>`).join('')}</table>${go('Nächste Runde')}`, true);
  if (V.g === 'hose') {
    const t = V.phase === 'game' ? (V.winner === V.me ? 'Du hast gewonnen!' : `${esc(nm(V.winner))} gewinnt`) : V.end === 'feuer' ? 'Füür im Dach!' : V.end === '31' ? 'Hose abe!' : 'Runde vorbei';
    const why = V.end === 'feuer' ? `${V.by === V.me ? 'Du hast' : `${esc(nm(V.by))} hat`} drei Asse. ` : V.end === '31' ? `${V.by === V.me ? 'Du hast' : `${esc(nm(V.by))} hat`} 31. ` : '';
    const lost = V.losers.length ? `Ein Einsatz weniger: ${V.losers.map(i => esc(nm(i))).join(', ')}.` : 'Niemand verliert einen Einsatz.';
    const rows = V.shown.map((h, i) => h.length ? `<tr class="${V.losers.includes(i) ? 'lost' : ''}"><td>${esc(nm(i))}<small>${lifeText(V.lives[i], i === V.me)}</small></td><td><span class="mini" role="img" aria-label="${h.map(cardName).join(', ')}">${h.map(cardSVG).join('')}</span></td><td>${points31(h)}</td></tr>` : '').join('');
    const nobody = !V.seats.some((s, i) => !s.bot && V.lives[i] >= 0);      // nur noch Computer im Spiel
    return showSheet(`<h2>${t}</h2><p>${why}${lost}</p><table class="hands">${rows}</table>${go(V.phase === 'game' ? 'Neue Partie' : 'Nächste Runde')}${V.host && V.phase === 'round' && nobody ? '<button data-a="start">Neue Partie</button>' : ''}${V.host && V.phase === 'game' ? '<button data-a="lobby">Zurück zum Tisch</button>' : ''}`, true);
  }
  const u = V.me % 2, f = V.mult ? FACTOR[V.mode] : 1, r = (l, a) => a[0] || a[1] ? `<tr><td>${l}</td><td>${a[u]}</td><td>${a[1 - u]}</td></tr>` : '', sum = [0, 1].map(t => (V.rp[t] + V.weisP[t] + V.stoeckP[t]) * f);
  const t = V.phase === 'game' ? (V.winner === u ? 'Gewonnen!' : 'Die anderen gewinnen') : V.match >= 0 ? (V.match === u ? 'Match für euch!' : 'Match für die anderen') : sum[u] > sum[1 - u] ? 'Runde für euch' : sum[u] < sum[1 - u] ? 'Runde für die anderen' : 'Gleichstand';
  showSheet(`<h2>${t}</h2><table><tr><td></td><th>Wir</th><th>Die anderen</th></tr>${r(V.match >= 0 ? 'Stiche mit Match' : 'Stiche', V.rp)}${r('Weis', V.weisP)}${r('Stöck', V.stoeckP)}<tr class="sum"><td>Diese Runde${f > 1 ? ` (${f}-fach)` : ''}</td><td>${sum[u]}</td><td>${sum[1 - u]}</td></tr><tr><td>Gesamt</td><td>${V.score[u]}</td><td>${V.score[1 - u]}</td></tr></table><p class="soft">Gespielt wird bis ${V.target} Punkte.</p>${go(V.phase === 'game' ? 'Neue Partie' : 'Nächste Runde')}${V.host && V.phase === 'game' ? '<button data-a="lobby">Zurück zum Tisch</button>' : ''}`, true);
}
const RULES = `<h2>Spielregeln</h2><div class="rules" tabindex="0" role="region" aria-label="Regeltext"><h3>Schieber</h3><ul>
<li>Vier Spieler, zwei Teams. In der ersten Runde beginnt, wer die Rosen-7 hat.</li>
<li>Vorhand bestimmt Trumpf, Obenabe oder Undenufe, oder schiebt zum Partner. Ausspielen tut immer die Vorhand.</li>
<li>Farbe angeben oder trumpfen. Untertrumpfen ist verboten, ausser du hast nur noch Trumpf. Den Trumpf-Under musst du nie angeben.</li>
<li>Trumpf: Under 20, Neun 14. Sonst: Ass 11, Banner 10, König 4, Ober 3, Under 2. Bei Obenabe und Undenufe zählen Achter 8. Letzter Stich 5, Match 100.</li>
<li>Weis: Dreiblatt 20, Vierblatt 50, Fünfblatt 100, danach je 50 mehr. Vier gleiche 100, vier Neuner 150, vier Under 200. Nur das Team mit dem besten Weis schreibt. Bei gleich vielen Punkten gilt eine Folge mehr als vier Gleiche. Das Spiel weist automatisch, auch Stöck (20).</li>
<li>Mit Faktoren: Rosen und Eicheln 1×, Schellen und Schilten 2×, Obenabe und Undenufe 3×.</li></ul>
<h3>Tschau Sepp</h3><ul><li>Lege die gleiche Farbe oder den gleichen Wert. Sonst ziehst du eine Karte.</li>
<li>7: Der Nächste zieht zwei oder legt selbst eine 7. 8: Der Nächste setzt aus. Banner: Die Richtung wechselt (zu zweit ohne Wirkung). Ass: Du legst nochmals; ist es deine letzte Karte, ziehst du eine zum Decken. Under: passt immer, du wünschst eine Farbe.</li>
<li>Tippe «Tschau!», bevor du die zweitletzte Karte legst. Sonst ziehst du zwei Karten.</li></ul>
<h3>Hose abe</h3><ul>
<li>Vier Spieler, je drei Karten, drei offen in der Mitte. Der Geber darf zu Beginn sein ganzes Blatt wechseln.</li>
<li>Wer dran ist, tauscht eine Karte oder klopft. Zum Tauschen tippst du eine Handkarte und eine Tischkarte an. Nach dem Klopfen darf jede andere Person noch einmal tauschen oder behalten.</li>
<li>In der ersten Runde muss jede Person tauschen. Klopfen geht erst danach.</li>
<li>Liegen in der Mitte drei Karten derselben Farbe, gibt es keinen Einzeltausch: alle drei nehmen oder klopfen (nach einem Klopfen: oder behalten).</li>
<li>Liegen in der Mitte drei gleiche Werte (30,5), darfst du eine Karte tauschen oder alle drei nehmen.</li>
<li>Es zählt eine Farbe: 6 bis 9 nach Zahl, Banner bis König 10, Ass 11. Drei gleiche Werte zählen 30,5.</li>
<li>31 («Hose abe») wird sofort aufgedeckt und beendet die Runde.</li>
<li>Füür im Dach: Drei Asse beenden die Runde sofort, alle anderen verlieren einen Einsatz.</li>
<li>Die tiefste Punktzahl verliert einen von drei Einsätzen, bei Gleichstand alle Tiefsten. Ohne Einsatz schwimmst du, beim nächsten Verlieren bist du draussen. Müssten alle miteinander raus, zählt die Runde nicht.</li></ul><p class="soft">Kartenbilder: Swiss Minimal Edition: eigenständige Deutschschweizer SVG-Karten mit reduzierten Farbzeichen und vektorisierten Hoffiguren.</p></div><button class="main" data-a="close">Schliessen</button>`;
function showRules() {                                                          // beim Spiel öffnen, das gerade läuft oder gewählt ist
  const g = V ? V.g === 'lobby' ? V.opt.game : V.g : lastGame(); dockTo('rules'); showSheet(RULES);
  const box = sheet.querySelector('.rules'), head = [...box.querySelectorAll('h3')].find(h => h.textContent === gameName(g));
  if (head) box.scrollTop += head.getBoundingClientRect().top - box.getBoundingClientRect().top;
}
const QR = 'M4 4h7v1h-7zM13 4h4v1h-4zM18 4h1v1h-1zM20 4h1v1h-1zM22 4h1v1h-1zM25 4h1v1h-1zM28 4h1v1h-1zM30 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM12 5h1v1h-1zM17 5h1v1h-1zM20 5h2v1h-2zM23 5h1v1h-1zM30 5h1v1h-1zM36 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM19 6h2v1h-2zM23 6h1v1h-1zM25 6h1v1h-1zM30 6h1v1h-1zM32 6h3v1h-3zM36 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM16 7h1v1h-1zM19 7h1v1h-1zM22 7h4v1h-4zM28 7h1v1h-1zM30 7h1v1h-1zM32 7h3v1h-3zM36 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h2v1h-2zM15 8h1v1h-1zM19 8h8v1h-8zM30 8h1v1h-1zM32 8h3v1h-3zM36 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM13 9h1v1h-1zM17 9h4v1h-4zM22 9h1v1h-1zM24 9h2v1h-2zM27 9h2v1h-2zM30 9h1v1h-1zM36 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM28 10h1v1h-1zM30 10h7v1h-7zM12 11h4v1h-4zM18 11h3v1h-3zM22 11h2v1h-2zM26 11h3v1h-3zM5 12h1v1h-1zM7 12h4v1h-4zM12 12h3v1h-3zM16 12h2v1h-2zM19 12h1v1h-1zM21 12h1v1h-1zM23 12h2v1h-2zM27 12h1v1h-1zM29 12h2v1h-2zM32 12h2v1h-2zM35 12h1v1h-1zM4 13h3v1h-3zM8 13h1v1h-1zM12 13h1v1h-1zM14 13h1v1h-1zM16 13h4v1h-4zM22 13h2v1h-2zM26 13h3v1h-3zM32 13h3v1h-3zM7 14h2v1h-2zM10 14h1v1h-1zM13 14h1v1h-1zM15 14h2v1h-2zM19 14h1v1h-1zM21 14h2v1h-2zM27 14h1v1h-1zM30 14h1v1h-1zM32 14h5v1h-5zM5 15h1v1h-1zM8 15h1v1h-1zM15 15h5v1h-5zM21 15h3v1h-3zM30 15h2v1h-2zM34 15h1v1h-1zM36 15h1v1h-1zM6 16h6v1h-6zM14 16h1v1h-1zM16 16h1v1h-1zM18 16h7v1h-7zM27 16h5v1h-5zM4 17h1v1h-1zM6 17h2v1h-2zM12 17h3v1h-3zM16 17h1v1h-1zM19 17h4v1h-4zM25 17h3v1h-3zM29 17h1v1h-1zM31 17h1v1h-1zM33 17h2v1h-2zM4 18h3v1h-3zM10 18h2v1h-2zM13 18h1v1h-1zM15 18h1v1h-1zM17 18h1v1h-1zM19 18h1v1h-1zM21 18h1v1h-1zM23 18h1v1h-1zM26 18h1v1h-1zM30 18h1v1h-1zM32 18h2v1h-2zM5 19h5v1h-5zM12 19h3v1h-3zM19 19h2v1h-2zM22 19h1v1h-1zM27 19h1v1h-1zM29 19h1v1h-1zM31 19h4v1h-4zM36 19h1v1h-1zM5 20h1v1h-1zM7 20h4v1h-4zM14 20h2v1h-2zM17 20h2v1h-2zM21 20h2v1h-2zM24 20h1v1h-1zM26 20h1v1h-1zM30 20h4v1h-4zM4 21h1v1h-1zM6 21h3v1h-3zM11 21h2v1h-2zM14 21h1v1h-1zM17 21h2v1h-2zM23 21h2v1h-2zM26 21h1v1h-1zM29 21h2v1h-2zM32 21h1v1h-1zM34 21h1v1h-1zM36 21h1v1h-1zM5 22h3v1h-3zM10 22h4v1h-4zM17 22h2v1h-2zM20 22h4v1h-4zM26 22h2v1h-2zM31 22h1v1h-1zM33 22h4v1h-4zM4 23h2v1h-2zM8 23h1v1h-1zM12 23h2v1h-2zM15 23h1v1h-1zM18 23h1v1h-1zM20 23h2v1h-2zM23 23h1v1h-1zM26 23h4v1h-4zM32 23h4v1h-4zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h6v1h-6zM18 24h1v1h-1zM20 24h1v1h-1zM22 24h1v1h-1zM27 24h2v1h-2zM33 24h1v1h-1zM35 24h1v1h-1zM4 25h2v1h-2zM8 25h1v1h-1zM11 25h1v1h-1zM14 25h2v1h-2zM17 25h1v1h-1zM20 25h4v1h-4zM25 25h1v1h-1zM27 25h2v1h-2zM31 25h2v1h-2zM4 26h1v1h-1zM9 26h2v1h-2zM14 26h1v1h-1zM18 26h1v1h-1zM20 26h3v1h-3zM24 26h1v1h-1zM26 26h2v1h-2zM29 26h3v1h-3zM34 26h3v1h-3zM4 27h1v1h-1zM6 27h1v1h-1zM12 27h1v1h-1zM17 27h2v1h-2zM22 27h3v1h-3zM26 27h1v1h-1zM30 27h1v1h-1zM34 27h2v1h-2zM4 28h3v1h-3zM9 28h2v1h-2zM12 28h3v1h-3zM16 28h1v1h-1zM20 28h1v1h-1zM24 28h1v1h-1zM28 28h5v1h-5zM12 29h1v1h-1zM16 29h1v1h-1zM20 29h3v1h-3zM24 29h1v1h-1zM28 29h1v1h-1zM32 29h1v1h-1zM34 29h1v1h-1zM4 30h7v1h-7zM13 30h3v1h-3zM19 30h1v1h-1zM23 30h2v1h-2zM26 30h3v1h-3zM30 30h1v1h-1zM32 30h1v1h-1zM34 30h1v1h-1zM4 31h1v1h-1zM10 31h1v1h-1zM12 31h1v1h-1zM14 31h1v1h-1zM17 31h1v1h-1zM19 31h1v1h-1zM21 31h1v1h-1zM26 31h3v1h-3zM32 31h5v1h-5zM4 32h1v1h-1zM6 32h3v1h-3zM10 32h1v1h-1zM12 32h1v1h-1zM15 32h2v1h-2zM19 32h1v1h-1zM21 32h1v1h-1zM23 32h2v1h-2zM26 32h7v1h-7zM35 32h2v1h-2zM4 33h1v1h-1zM6 33h3v1h-3zM10 33h1v1h-1zM12 33h2v1h-2zM16 33h1v1h-1zM18 33h2v1h-2zM21 33h4v1h-4zM27 33h1v1h-1zM29 33h1v1h-1zM31 33h1v1h-1zM34 33h1v1h-1zM36 33h1v1h-1zM4 34h1v1h-1zM6 34h3v1h-3zM10 34h1v1h-1zM14 34h5v1h-5zM20 34h1v1h-1zM22 34h2v1h-2zM27 34h1v1h-1zM29 34h1v1h-1zM31 34h6v1h-6zM4 35h1v1h-1zM10 35h1v1h-1zM12 35h1v1h-1zM17 35h1v1h-1zM19 35h5v1h-5zM26 35h1v1h-1zM29 35h1v1h-1zM31 35h6v1h-6zM4 36h7v1h-7zM14 36h2v1h-2zM17 36h1v1h-1zM19 36h5v1h-5zM27 36h2v1h-2zM31 36h2v1h-2z';                                                    // https://6jkw57kngm-cyber.github.io/jassrunde/
const installed = () => navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;
function showInstall() {                                                        // nur im Browser, nicht in der installierten App
  const card = (title, by, steps, note = '') => `<section><h3>${title}</h3><p class="by">${by}</p><ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol>${note && `<p class="note">${note}</p>`}</section>`;
  dockTo('install');
  showSheet(`<h2>Das Karten-Spiel als App auf deinem Handy.</h2><div class="install" tabindex="0"><p>Speichere das Spiel auf dem Home-Bildschirm. Kostenlos und ohne App Store.</p><div class="ways">`
    + `<figure><svg viewBox="0 0 41 41" role="img" aria-label="QR-Code zum Karten-Spiel" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h41v41H0z"/><path fill="#000" d="${QR}"/></svg><figcaption>Mit der Handy-Kamera scannen und Website öffnen</figcaption></figure>`
    + card('iPhone', 'mit Safari', ['Website in Safari öffnen.', 'Links in der Adressleiste auf die drei Striche <b>☰</b> tippen.', '«Teilen» wählen&nbsp;<svg class="share" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-4 4 4-4 4 4M8 10H5v11h14V10h-3"/></svg>', 'Auf «Mehr anzeigen» tippen, dann «Zum Home-Bildschirm» wählen.', 'Falls angezeigt, «Als Web-App öffnen» eingeschaltet lassen. Dann «Hinzufügen».'], 'Ältere iOS-Versionen: statt ☰ auf die drei Punkte oder direkt auf «Teilen» tippen.')
    + card('Android', 'mit Chrome', ['Website in Chrome öffnen.', 'Oben rechts auf die drei Punkte tippen.', '«Zum Startbildschirm hinzufügen» wählen.', 'Mit «Installieren» oder «Hinzufügen» bestätigen.'])
    + `</div></div><button class="main" data-a="close">Weiter zum Spiel</button>`);
}
const menu = () => showSheet(`<h2>Menü</h2>${V.online ? `<p class="soft">Tischnummer ${esc(V.code)}</p>` : ''}<button class="main" data-a="close">Weiterspielen</button><button data-a="rules">Spielregeln</button>${V.host ? '<button data-a="ask-end">Spiel beenden, zurück zum Tisch</button>' : pauseButton}<button class="ghost" data-a="quit">Tisch verlassen</button>`);
function askLeave() {
  confirmLeave = true;
  const note = V.host ? 'Deine Partie wird beendet und der Tisch geschlossen.' : 'Nur du verlässt den Tisch. Dein gespeicherter Gast-Zugang zu diesem Tisch wird entfernt.';
  showSheet(`<h2>Tisch verlassen?</h2><p>${note}</p><button class="main" data-a="cancel-leave">Am Tisch bleiben</button><button class="ghost warn" data-a="leave">Tisch verlassen</button>`, atEnd());
}

const askEnd = () => showSheet(`<h2>Spiel beenden?</h2><p>Die laufende Partie und ihr Punktestand gehen verloren${V.online ? ', für alle am Tisch' : ''}.</p><button class="main" data-a="close">Weiterspielen</button><button class="ghost warn" data-a="lobby">Spiel beenden</button>`);

/* ---------- Eingaben ---------- */
const canPlay = c => V.phase === 'play' && V.turn === V.me && V.legal.includes(c);
function whyNot(c) {
  if (V.phase !== 'play' || V.turn !== V.me) return;
  if (V.g === 'sepp') return toast(V.pend ? 'Jetzt hilft nur eine 7' : 'Diese Karte passt nicht');
  const l = suit(V.table[0]); toast(suit(c) === V.mode && l !== V.mode ? 'Untertrumpfen ist nicht erlaubt' : `Du musst ${SUITS[l]} angeben`);
}
const handBtn = c => $(`.hand [data-i="${c}"]`), cardRect = el => (el?.querySelector('svg[data-f]') || el).getBoundingClientRect(), needWish = c => V.g === 'sepp' && rank(c) === 5 && V.hand.length > 1;
const selectedPlayButton = () => '<button data-a="play-selected" class="main" aria-label="Ausgewählte Karte spielen">Spielen</button>';
function refreshSelectionAction() {
  const action = $('.act'), old = action?.querySelector('[data-a="play-selected"]'); old?.remove();
  if (action && sel >= 0 && canPlay(sel)) action.insertAdjacentHTML('beforeend', selectedPlayButton());
}
function pick(c) {                                                              // auswählen ohne Neuzeichnen, damit die Karte weich hochkommt
  const w = wishFor >= 0; sel = c; wishFor = -1; if (w) return render();
  for (const b of document.querySelectorAll('.hand button')) { const chosen = +b.dataset.i === c; b.classList.toggle('sel', chosen); b.setAttribute('aria-pressed', String(chosen)); } $('.act p').textContent = prompt(); refreshSelectionAction(); speak();
}
function playCard(c) {
  if (V.phase !== 'play' || V.turn !== V.me) return;
  if (!canPlay(c)) return whyNot(c);
  if (sel !== c) return pick(c);
  if (needWish(c)) { wishFor = c; return render(); }
  send(c);
}
/* Karte loslassen: sie fliegt vom aktuellen Ort mit dem aktuellen Tempo auf den Tisch */
function send(c, s, vel = [0, 0]) {
  if (!F) { const b = handBtn(c); if (b) F = new Flyer(c, cardRect(b), cardSVG(c)); }
  if (F) { const f = F; f.mode = 'fly'; f.v = vel; f.timer = setTimeout(() => { if (F === f) { f.mode = 'back'; render(); } }, 2500); }
  act({ t: 'card', c, s, tschau }); if (F && F.v) placeFlyer();
}
function dropFlyer() { if (F) { F.kill(); F = null; } }
function placeFlyer() {
  const f = F; if (!f || f.mode === 'drag') return; const v = f.v || []; f.v = null;
  const opt = { damp: v[1] ? .82 : 1, resp: .38, vx: v[0], vy: v[1] }, land = q => () => { if (F === f && f.mode !== 'drag') { const e = $(q); if (e) e.style.visibility = ''; dropFlyer(); } };
  const q = f.mode === 'fly' ? `.table .tc[data-c="${f.c}"]:not(.sweep)` : `.hand [data-i="${f.c}"]`, e = $(q);
  if (e) {
    const b = f.mode === 'back' ? cardRect(e) : e.getBoundingClientRect(), w = b.width; e.style.visibility = 'hidden';
    f.go(b.left + b.width / 2, b.top + b.height / 2, w / f.w, f.mode === 'fly' ? Number.parseFloat(e.style.getPropertyValue('--a')) || 0 : 0, { ...opt, done: land(q) });
  } else if (f.mode === 'fly' && handBtn(f.c)) {                                // wartet noch auf den Gastgeber
    handBtn(f.c).style.visibility = 'hidden'; const t = $('.table').getBoundingClientRect(); f.go(t.left + t.width / 2, t.top + t.height * .55, .9, 0, opt);
  } else dropFlyer();
}
function startDrag(e, c, el) {
  const p0 = [e.clientX, e.clientY], id = e.pointerId, t = tracker(e); let on = !!el, base = on ? [F.x.x, F.y.x] : null, from = p0; if (on) F.grab();
  const move = e => {
    if (e.pointerId !== id) return; t.add(e); const dx = e.clientX - p0[0], dy = e.clientY - p0[1];
    if (!on) {
      if (Math.hypot(dx, dy) < 10) return; const b = handBtn(c); if (!b || (F && F.mode === 'fly') || ($('.hand.long') && Math.abs(dx) > Math.abs(dy))) return stop();
      dropFlyer(); const r = cardRect(b); F = new Flyer(c, r, cardSVG(c)); F.grab(); b.style.visibility = 'hidden'; on = true; base = [F.x.x, F.y.x]; from = [e.clientX, e.clientY];
    }
    const x = e.clientX - from[0], y = e.clientY - from[1], ok = canPlay(c);
    F.x.x = base[0] + (ok ? x : rubber(x, 130)); F.y.x = base[1] + (ok ? y : rubber(y, 130)); F.r.x = Math.max(-9, Math.min(9, t.vel()[0] / 160)); F.x.step();
  };
  const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  const up = e => {
    if (e.pointerId !== id) return; stop(); if (!on || !F) return; noClick = true; setTimeout(() => noClick = false, 60);
    const v = e.type === 'pointerup' ? t.vel() : [0, 0], hy = $('.hand') ? $('.hand').getBoundingClientRect().top : 0, end = F.y.x + project(v[1]), thrown = end < hy - F.h * .1 || base[1] - end > F.h * .8;
    if (thrown && canPlay(c) && !needWish(c)) return send(c, undefined, v);
    if (thrown && canPlay(c)) { sel = wishFor = c; } else if (thrown) whyNot(c);
    F.mode = 'back'; F.v = canPlay(c) ? v : [0, 0]; render();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
document.addEventListener('pointerdown', e => {
  noClick = false; if (e.button || !e.isPrimary || !V || !V.hand || V.g === 'hose') return;
  if (F && F.mode === 'back' && e.target.closest('.flyer')) return startDrag(e, F.c, F.el);
  const b = e.target.closest('.hand button'); if (b) startDrag(e, +b.dataset.i);
});
document.addEventListener('touchstart', () => { }, { passive: true });          // iOS zeigt :active erst damit sofort
function confirmReplacement(title, message, fn) {
  pendingStart = fn;
  showSheet(`<h2>${esc(title)}</h2><p>${esc(message)}</p><button class="main" data-a="cancel-start">Abbrechen</button><button class="ghost" data-a="confirm-start">Trotzdem fortfahren</button>`);
}
function fresh(online) {
  const start = () => startHost(online);
  if (store.get('host')?.S) return confirmReplacement('Neue Runde beginnen?', 'Deine gespeicherte eigene Runde wird ersetzt. Du kannst sie stattdessen auf der Startseite weiterspielen.', start);
  if (store.invalidKeys?.has('host')) return confirmReplacement('Neue Runde beginnen?', 'Deine gespeicherte eigene Runde konnte nicht gelesen werden. Wenn du fortfährst, wird der bisherige Spielstand ersetzt.', start);
  start();
}
function joinCode(code) {
  if (!validCode(code)) return toast('Die Tischnummer hat sechs Ziffern (ältere Tische vier).');
  const start = () => { history.replaceState(null, '', location.pathname + location.search); startClient(code); };
  const previous = store.get('client');
  if (previous?.code && previous.code !== code) return confirmReplacement('Anderem Tisch beitreten?', 'Die bisherige Tischverbindung wird erst bei erfolgreichem Beitritt ersetzt. Deine eigene gespeicherte Runde bleibt erhalten.', start);
  start();
}
const A = {
  solo: () => fresh(false), open: () => fresh(true), home: () => { history.replaceState(null, '', location.pathname + location.search); home(); },
  resume: () => startHost(false, store.get('host')), rejoin: () => { const c = store.get('client')?.code; if (validCode(c)) startClient(c); },
  join() { joinCode($('#code').value.replace(/\D/g, '')); },
  'cancel-start'() { pendingStart = null; hideSheet(); },
  'confirm-start'() { const fn = pendingStart; pendingStart = null; hideSheet(); if (fn) fn(); },
  requests: requestSheet,
  approve: d => { if (sheetOpen) hideSheet(); host?.approve(+d.i); },
  deny: d => { if (sheetOpen) hideSheet(); host?.deny(+d.i); },
  rules: showRules, install: showInstall, 'dock-play': () => $('.start')?.scrollTo({ top: 0, behavior: 'smooth' }), close: hideSheet, menu, 'ask-end': askEnd,
  game: d => { store.set('game', d.v); document.querySelectorAll('.games button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v)); },
  opt: d => { swapSel = -1; if (d.k === 'game') store.set('game', d.v); host.set({ [d.k]: d.v === 'true' ? true : d.v === 'false' ? false : d.v }); }, bot: () => host.addBot(), kick: d => { swapSel = -1; host.kick(+d.i); },
  swap(d) { const i = +d.i; if (swapSel < 0) swapSel = i; else { const j = swapSel; swapSel = -1; if (i !== j) return host.swap(i, j); } render(); },
  async share() { const u = location.origin + location.pathname + location.search + '#' + V.code, text = `Komm an meinen Kartentisch. Tischnummer: ${V.code}`; try { if (navigator.share) await navigator.share({ title: 'Karten-Spiel', text, url: u }); else { await navigator.clipboard.writeText(text + ' ' + u); toast('Einladung kopiert'); } } catch { } },
  start: () => { hideSheet(); host.start(); }, next: () => { hideSheet(); host.next(); }, lobby: () => { hideSheet(); host.lobby(); },
  quit() { if (V && V.g !== 'lobby') return askLeave(); if (!V && client) return A.pause(); A.leave(); },
  'cancel-leave'() { confirmLeave = false; if (atEnd()) ending(); else if (V) menu(); else hideSheet(); },
  leave() { if (host) host.close(); if (client) client.close(); home(); },
  pause() { if (client) client.close(false); home(); },
  'forget-guest'() {
    if (st !== 'identity-mismatch') return;
    const code = pendingJoin;
    confirmReplacement('Gespeicherten Zugang entfernen?', 'Du verlierst die Möglichkeit, deinen bisherigen Platz an diesem Tisch wieder einzunehmen. Frage zuerst beim Gastgeber nach. Deine eigene gespeicherte Runde bleibt erhalten.', () => {
      client?.close(false);
      for (const key of ['client', 'join-attempt']) if (store.get(key)?.code === code) store.set(key, null);
      home(code);
    });
  },
  hcard: d => chooseSwap(+d.i, -1), mcard: d => chooseSwap(-1, +d.i),
  swapall: () => act({ t: 'swapall' }), knock: () => act({ t: 'knock' }), stay: () => act({ t: 'stay' }), keep: () => act({ t: 'keep' }), redeal: () => act({ t: 'redeal' }),
  mode: d => act({ t: 'mode', m: +d.i }), shove: () => act({ t: 'shove' }),
  card: d => playCard(+d.i), 'play-selected': () => { if (sel >= 0 && canPlay(sel)) playCard(sel); }, wish: d => { const c = wishFor; dropFlyer(); send(c, +d.i); }, 'wish-cancel': () => { wishFor = sel = -1; dropFlyer(); render(); }, draw: () => { if (wishFor < 0) act({ t: 'draw' }); }, pass: () => act({ t: 'pass' }), tschau: () => { tschau = !tschau; $('.act .tschau').setAttribute('aria-pressed', tschau); },
  tip() { tip = sel = bestCard(V, 60); render(); },
  last() { showSheet(`<h2>Letzter Stich</h2><div class="two lasttrick">${V.last.cards.map((c, k) => { const p = (V.last.lead + k) % 4; return `<div class="lastcard">${cardSVG(c)}${esc(nm(p))}${p === V.last.w ? '<br><b>Stich</b>' : ''}</div>`; }).join('')}</div><button class="main" data-a="close">Schliessen</button>`); }
};
document.addEventListener('click', e => { if (noClick) { noClick = false; return; } const b = e.target.closest('[data-a]'); if (b && !b.disabled && typeof A[b.dataset.a] === 'function') A[b.dataset.a](b.dataset); else if (e.target === sheet && !sheetLock) hideSheet(); });
addEventListener('resize', () => V && render());
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheetLock) { pendingStart = null; hideSheet(); }
  if (sheetOpen && e.key === 'Tab') {
    const buttons = [...sheet.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex="0"]')];
    const first = buttons[0], last = buttons[buttons.length - 1], active = document.activeElement;
    if (!first) { e.preventDefault(); return; }
    if (!buttons.includes(active) || e.shiftKey && active === first || !e.shiftKey && active === last) {
      e.preventDefault(); (e.shiftKey ? last : first).focus();
    }
  }
  if (e.key === 'Enter' && e.target.id === 'code' && !sheetOpen) A.join();
  if (e.key === 'Enter' && e.target.id === 'name') e.target.blur();
});
/* iPhone: Seite nach der Tastatur wieder ganz nach oben holen; meldet iOS keinen Rand, den Platz für die Kamera selbst freihalten */
const settle = () => { if (!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { scrollTo(0, 0); document.documentElement.scrollTop = document.body.scrollTop = 0; } };
function safeTop() {
  const p = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top,0px)'; document.body.append(p); const h = p.offsetHeight; p.remove();
  const app = navigator.standalone === true, notch = /iPhone/.test(navigator.userAgent) && Math.max(screen.width, screen.height) >= 812 && innerHeight > innerWidth;
  document.documentElement.style.setProperty('--top', app && notch && h < 20 ? '59px' : 'env(safe-area-inset-top, 0px)');
  const gap = screen.height - innerHeight, short = app && notch && gap > 30 && gap < 90;
  document.documentElement.style.setProperty('--bottom', short ? '6px' : 'max(8px, calc(env(safe-area-inset-bottom, 0px) - 12px))');
}
safeTop(); addEventListener('resize', () => { safeTop(); settle(); }); addEventListener('pageshow', () => setTimeout(safeTop, 300));
document.addEventListener('focusout', () => setTimeout(settle, 60)); if (window.visualViewport) visualViewport.addEventListener('resize', settle);
const hash = location.hash.slice(1); home(validCode(hash) ? hash : '');
let seen = false; try { seen = !!sessionStorage.getItem('jass-install'); } catch { }
if (!installed() && !seen && !validCode(hash)) { try { sessionStorage.setItem('jass-install', '1'); } catch { } showInstall(); }   // Einladungslink: direkt zum Tisch
if ('serviceWorker' in navigator) {
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) toast('Neue App-Version verfügbar. Nach der Runde neu laden.');
    controlled = true;
  });
  navigator.serviceWorker.register('sw.js').catch(() => { });
}
}
