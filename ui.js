{
const $ = q => document.querySelector(q), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let pendingJoin = '', pendingStart = null;
let host = null, client = null, V = null, st = 'ok', sel = -1, wishFor = -1, tip = -1, tschau = false, swapSel = -1, lastTable = '', roundShown = '', confirmLeave = false, lock = null, tt = 0, F = null, swept = '', dealt = '', noClick = false;
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); };
const act = a => host ? host.act(a) : client && client.act(a);
const nm = i => i === V.me ? 'Du' : V.seats[i].name;
const awake = async () => { try { if (V && V.g !== 'lobby' && !document.hidden) lock = await navigator.wakeLock.request('screen'); } catch { } };
document.addEventListener('visibilitychange', awake);

/* ---------- Start ---------- */
function home(join = '') {
  dropFlyer(); pendingJoin = ''; pendingStart = null; host = client = V = null; hideSheet(); const h = store.get('host'), c = store.get('client');
  app.innerHTML = `<div class="page"><div class="fan">${[[7, -24], [17, -8], [23, 8], [32, 24]].map(([c, r]) => cardSVG(c).replace('<svg', `<svg style="--r:${r}deg"`)).join('')}</div>
  <h1>Jassrunde</h1><p class="soft">Schieber und Tschau Sepp, allein oder zusammen im gleichen WLAN.</p>
  <label>Dein Name<input id="name" maxlength="14" autocomplete="off" value="${esc(store.get('name') || '')}"></label>
  <div class="col end">${h && h.S ? '<button class="main" data-a="resume">Letzte Runde weiterspielen</button>' : ''}${c && !join ? `<button class="${h && h.S ? '' : 'main'}" data-a="rejoin">Zurück an Tisch ${esc(c.code)}</button>` : ''}
  ${join ? '' : '<button class="' + (h && h.S || c ? '' : 'main') + '" data-a="solo">Allein spielen</button><button data-a="open">Tisch eröffnen</button>'}
  <div class="two" style="grid-template-columns:1fr auto"><input id="code" inputmode="numeric" maxlength="6" placeholder="Tischnummer" aria-label="Tischnummer" autocomplete="off" value="${esc(join)}"><button class="${join ? 'main' : ''}" data-a="join">Beitreten</button></div>
  ${join ? '<button class="ghost" data-a="home">Zur Startseite</button>' : '<button class="ghost" data-a="rules">Spielregeln</button>'}</div></div>`;
}
const myName = () => { document.activeElement?.blur?.(); const n = cleanName($('#name') ? $('#name').value : store.get('name')); if (n !== 'Gast') store.set('name', n); return n; };
function status(s, x) {
  if (s === 'ok' && st === s && V) return;                                      // Gast: nicht vor jeder neuen Ansicht die alte nochmals zeichnen
  st = s;
  if (s === 'full') { toast(x ? 'Dieses Spiel läuft schon' : 'Der Tisch ist voll'); home(); }
  else if (s === 'bye') { toast('Der Tisch wurde geschlossen'); home(); }
  else if (s === 'denied') { toast('Der Gastgeber hat den Beitritt nicht bestätigt.'); home(); }
  else if (s === 'busy') { toast('Zu viele offene Anfragen. Bitte versuche es später.'); home(); }
  else if (s === 'update') { toast('Andere App-Version. Beide Geräte bitte neu laden.'); home(); }
  else if (s === 'invalid-view') { toast('Ungültige Spieldaten. Verbindung beendet.'); home(); }
  else if (s === 'code-conflict') { toast('Tischnummer belegt. Bitte den Tisch neu eröffnen.'); if (V) render(); }
  else if (s === 'none' && !V) toast('Kein Tisch mit dieser Nummer gefunden, ich suche weiter');
  else if (V) render(); 
  else if (client) connecting();
}
const connecting = () => app.innerHTML = `<div class="page"><div class="slate card col" style="margin:auto 0;text-align:center"><p>Verbinde mit Tisch</p><div class="code">${esc(pendingJoin)}</div><p class="soft">${st === 'pending' ? 'Warte auf die Freigabe durch den Gastgeber.' : 'Beide Geräte brauchen Internet für den Verbindungsaufbau.'}</p><button data-a="quit">Abbrechen</button></div></div>`;
function startHost(online, saved) {
  const n = myName(); // Ein gespeicherter Gast-Zugang bleibt unabhängig vom eigenen Spiel erhalten.
  host = Host(saved || { code: '', online, opt: { game: 'schieber', mult: false }, seats: [{ pid: PID, name: n }], S: null }, onView, status); host.push(); if (host.H.online) host.open(); awake();
}
function startClient(code) { const n = myName(); pendingJoin = code; st = 'wait'; V = null; client = Client(code, n, onView, status); connecting(); awake(); }
function onView(v) {
  const was = V; V = v; const key = v.g + v.round + v.turn + v.hand?.length + v.phase;
  if (!was || key !== onView.k) { sel = wishFor = tip = -1; tschau = false; } onView.k = key;
  if (was && was.g === 'lobby' && v.g !== 'lobby') { hideSheet(); roundShown = ''; awake(); }
  render();
}

/* ---------- Lobby ---------- */
const joinRequests = () => (V?.requests || []).map(r => `<div class="join-request"><span>${esc(r.name)}</span><button data-a="approve" data-i="${r.id}" aria-label="${esc(r.name)} annehmen">Annehmen</button><button class="ghost" data-a="deny" data-i="${r.id}" aria-label="${esc(r.name)} ablehnen">Ablehnen</button></div>`).join('');
const requestPanel = () => V?.requests?.length ? `<div class="request-panel"><h3>Beitrittsanfragen</h3>${joinRequests()}</div>` : '';
function requestSheet() { showSheet(`<h2>Beitrittsanfragen</h2>${joinRequests() || '<p>Keine offenen Anfragen.</p>'}<button class="main" data-a="close">Schliessen</button>`); }

const seg = (k, v, list) => `<div class="seg">${list.map(([x, l, s]) => `<button data-a="opt" data-k="${k}" data-v="${x}" aria-pressed="${String(v) === String(x)}" ${V.host ? '' : 'disabled'}>${l}${s ? `<small>${s}</small>` : ''}</button>`).join('')}</div>`;
function lobby() {
  const sch = V.opt.game === 'schieber', row = i => { const s = V.seats[i]; return `<div class="seat ${swapSel === i ? 'sel' : ''}"><span>${esc(s.name)}${i === V.seat ? ' (du)' : s.bot ? ' <small class="soft">Computer</small>' : ''}${s.off ? ' <small class="soft">getrennt</small>' : ''}</span>${V.host && sch ? `<button data-a="swap" data-i="${i}">${swapSel === i ? 'Gewählt' : 'Tauschen'}</button>` : ''}${V.host && i !== V.seat && !(sch && s.bot) ? `<button data-a="kick" data-i="${i}" aria-label="${esc(s.name)} entfernen">Weg</button>` : ''}</div>`; };
  app.innerHTML = `<div class="page">${V.online ? `<div class="slate card col" style="text-align:center"><p class="soft">Tischnummer</p><div class="code">${esc(V.code || '····')}</div><p class="soft">${st === 'ok' ? 'Tischnummer nur mit deinen Mitspielern teilen. Neue Gäste benötigen deine Freigabe.' : st === 'err' ? 'Keine Verbindung zum Internet. Ich versuche es weiter.' : st === 'code-conflict' ? 'Tischnummer belegt. Bitte den Tisch verlassen und neu eröffnen.' : 'Verbinde …'}</p>${V.host ? '<button data-a="share">Einladung teilen</button>' : ''}</div>` : '<h1>Dein Tisch</h1>'}
  ${V.host ? requestPanel() : ''}
  ${seg('game', V.opt.game, [['schieber', 'Schieber'], ['sepp', 'Tschau Sepp']])}
  ${sch ? seg('mult', V.opt.mult, [[false, 'Alles einfach', 'bis 1000 Punkte'], [true, 'Mit Faktoren', 'bis 2500 Punkte']]) : ''}
  <div class="col">${sch ? `<p class="team">Team 1</p>${row(0)}${row(2)}<p class="team">Team 2</p>${row(1)}${row(3)}` : V.seats.map((_, i) => row(i)).join('')}
  ${!sch && V.host && V.seats.length < 4 ? '<button data-a="bot">Computer dazunehmen</button>' : ''}</div>
  <div class="col end">${V.host ? (V.requests?.length ? '<button class="main" disabled>Offene Anfragen zuerst bearbeiten</button>' : '<button class="main" data-a="start">Karten geben</button>') : '<p class="soft">Der Gastgeber startet das Spiel.</p>'}<button class="ghost" data-a="quit">Tisch verlassen</button></div></div>`;
}

/* ---------- Spieltisch ---------- */
const placeOf = i => { const n = V.seats.length, d = (i - V.me + n) % n; return n === 2 ? d * 2 : n === 3 ? [0, 1, 3][d] : d; };
function noteText() {
  const n = V.note; if (!n) return '';
  return n === 'stoeck' ? 'Stöck!' : n === 'tschau' ? 'Tschau!' : n === 'sepp' ? 'Sepp!' : n === 'vergessen' ? 'Tschau vergessen, +2' : n === 'passt' ? 'Weiter' : n.startsWith('zieht') ? `zieht ${n.slice(5)}` : '';
}
function prompt() {
  const mine = V.turn === V.me;
  if (st !== 'ok' && V.online && !V.host) return 'Verbindung unterbrochen …';
  if (V.phase === 'trick') return V.tw < 0 || V.table.length < 4 ? '' : V.tw === V.me ? 'Dein Stich' : `Stich für ${esc(nm(V.tw))}`;
  if (V.turn < 0) return '';
  if (!mine && V.seats[V.turn].off && !V.seats[V.turn].bot) return `${esc(nm(V.turn))} ist getrennt, der Computer springt ein`;
  if (!mine) return `${esc(nm(V.turn))} ${V.phase === 'trump' ? 'wählt Trumpf' : 'ist dran'}`;
  if (V.phase === 'trump') return V.shoved ? 'Geschoben: Du bestimmst' : 'Du bestimmst';
  if (wishFor >= 0) return 'Welche Farbe wünschst du?';
  if (sel >= 0) return 'Nochmals tippen oder hochziehen';
  if (V.g === 'sepp') return V.pend ? (V.legal.length ? `7 legen oder ${V.pend} ziehen` : `Du musst ${V.pend} ziehen`) : V.again ? 'Ass: Du legst nochmals' : V.legal.length ? 'Du bist dran' : 'Keine passende Karte';
  return V.table.length ? 'Du bist dran' : 'Du spielst aus';
}
function render() {
  if (F && F.mode === 'drag') return;                                          // Hand nicht unter dem Finger wegziehen
  if (!V) return; if (V.g === 'lobby') { dropFlyer(); hideSheet(); return lobby(); }
  const H = app.clientHeight, W = Math.min(innerWidth, 760), n = V.hand.length, cw = Math.max(46, Math.min(W * .245, H * .165, 118)), tw = Math.max(44, Math.min(W * .215, H * .125, 150));
  const avail = W - 20, step = n > 1 ? Math.max(44, Math.min(cw + 6, (avail - cw) / (n - 1))) : cw, longHand = (n - 1) * step + cw > avail, sch = V.g === 'schieber', mine = V.turn === V.me, us = V.me % 2;
  const nt = noteText(), scroll = $('.hand')?.scrollLeft || 0;
  const pl = V.seats.map((s, i) => { const p = placeOf(i), note = nt && V.noteP === i ? `<div class="bubble">${esc(nt)}</div>` : ''; if (!p) return note ? `<div class="pl p0">${note}</div>` : '';
    return `<div class="pl p${p} ${V.turn === i ? 'on' : ''} ${s.off ? 'off' : ''}"><span>${esc(s.name)}</span>${sch ? (V.mode < 0 && V.fore === i ? '<em>Vorhand</em>' : '') : `<div class="backs">${backSVG.repeat(Math.min(V.counts[i], 7))}</div><em>${V.counts[i]} ${V.counts[i] === 1 ? 'Karte' : 'Karten'}</em>`}${note}</div>`; }).join('');
  let mid = '';
  if (sch) {
    const xy = [[0, .62], [.72, 0], [0, -.62], [-.72, 0]], key = V.played.length + '/' + V.round;
    mid = V.table.map((c, k) => { const s = (V.lead + k) % 4, [x, y] = xy[placeOf(s)], nw = k === V.table.length - 1 && key !== lastTable && !(F && F.c === c); return `<div data-c="${c}" role="img" aria-label="${esc(nm(s))}: ${cardName(c)}" class="tc ${nw ? 'new' : ''} ${V.phase === 'trick' && V.table.length === 4 && s === V.tw ? 'win' : ''}" style="--x:${x * tw}px;--y:${y * tw * 1.25}px;--a:${[-3, 4, 2, -5][k]}deg">${cardSVG(c)}</div>`; }).join(''); lastTable = key;
    if (V.last && !V.table.length && swept !== key) { const [ex, ey] = xy[placeOf(V.last.w)]; mid += V.last.cards.map((c, k) => { const [x, y] = xy[placeOf((V.last.lead + k) % 4)]; return `<div class="tc sweep" style="--x:${x * tw}px;--y:${y * tw * 1.25}px;--a:${[-3, 4, 2, -5][k]}deg;--ex:${ex * tw * 4}px;--ey:${ey * tw * 5}px">${cardSVG(c)}</div>`; }).join(''); }
    swept = key;
    if (V.phase === 'trump' && mine) mid += `<div class="panel"><strong>Was ist Trumpf?</strong><div class="modes">${MODES.map((m, i) => `<button data-a="mode" data-i="${i}">${suitIcon(i, 26)}${m}${V.mult ? `<small>${FACTOR[i]}×</small>` : ''}</button>`).join('')}</div>${V.shoved ? '' : '<button class="main" data-a="shove">Schieben</button>'}</div>`;
    if (V.said) mid += `<div class="said">${V.said.map(w => `<p><b>${esc(nm(w.p))}:</b> ${esc(w.n)}, ${w.pts}</p><div>${w.cards.map(cardSVG).join('')}</div>`).join('')}</div>`;
  } else {
    mid = `<button class="stock" data-a="draw" aria-label="Karte ziehen" ${mine && !V.drew ? '' : 'disabled style="opacity:1"'}>${backSVG}<small>${V.stock} im Stapel</small></button><div style="position:absolute;inset:0;transform:translateX(calc(var(--tw)*.62));pointer-events:none">${[...V.under, V.top].map((c, k, a) => `<div data-c="${c}" ${k === a.length - 1 ? `role="img" aria-label="Oberste Karte: ${cardName(c)}"` : 'aria-hidden="true"'} class="tc ${k === a.length - 1 && render.top !== c && !(F && F.c === c) ? 'new' : ''}" style="--x:0px;--y:${k === a.length - 1 ? 1 : 0}px;--a:${(c * 37 % 17) - 8}deg">${cardSVG(c)}</div>`).join('')}</div>${V.wish >= 0 ? `<div class="wish">${suitIcon(V.wish, 40)}Wunsch</div>` : ''}`; render.top = V.top;
    if (wishFor >= 0) mid += `<div class="panel"><strong>Farbe wünschen</strong><div class="modes">${SUITS.map((m, i) => `<button data-a="wish" data-i="${i}">${suitIcon(i, 26)}${m}</button>`).join('')}</div></div>`;
  }
  const btn = (sch ? `${V.phase === 'play' && V.last ? '<button data-a="last">Letzter Stich</button>' : ''}${V.phase === 'play' && mine ? '<button data-a="tip">Tipp</button>' : ''}`
    : `${canAnnounceTschau(V) ? `<button class="tschau" data-a="tschau" aria-pressed="${tschau}">Tschau!</button>` : ''}${mine ? V.drew ? '<button data-a="pass">Weiter</button>' : `<button class="${V.legal.length ? '' : 'main'}" data-a="draw">${V.pend ? V.pend + ' ziehen' : 'Ziehen'}</button>` : ''}`) + (sel >= 0 && canPlay(sel) ? selectedPlayButton() : '') + (V.host && V.requests?.length ? `<button data-a="requests">Anfragen (${V.requests.length})</button>` : '');
  const score = sch ? `<div>Wir<b>${V.score[us]}</b></div><div class="t">${V.mode >= 0 ? suitIcon(V.mode, 28) + (V.mode < 4 ? 'Trumpf' : MODES[V.mode]) : 'bis ' + V.target}</div><div>Die anderen<b>${V.score[1 - us]}</b></div>` : V.seats.map((s, i) => `<div>${esc(nm(i))}<b>${V.wins[i]}</b></div>`).join('');
  const fe = app.contains(document.activeElement) ? document.activeElement.dataset : null;
  const pool = {}; for (const e of app.querySelectorAll('.game svg[data-f]')) (pool[e.dataset.f] ||= []).push(e);   // gezeichnete Karten weiterverwenden: kein Flackern
  app.innerHTML = `<div class="game" style="--cw:${cw}px;--tw:${tw}px;--step:${step}px"><div class="bar"><div class="score slate">${score}</div><button data-a="menu" aria-label="Menü"><svg width="22" height="22" viewBox="0 0 22 22" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"><path d="M3 5H19M3 11H19M3 17H19"/></svg></button></div>
  <div class="table">${pl}${mid}</div><div class="act"><p>${prompt()}</p>${btn}</div>
   <div class="hand ${longHand ? 'long' : ''} ${dealt !== V.g + V.round ? 'deal' : ''}" role="group" aria-label="Deine Handkarten${longHand ? ', horizontal scrollen für weitere Karten' : ''}">${V.hand.map((c, k) => `<button data-a="card" data-i="${c}" aria-pressed="${sel === c}" aria-disabled="${mine && V.phase === 'play' && !V.legal.includes(c)}" aria-label="${esc(cardName(c))}${mine && V.phase === 'play' && !V.legal.includes(c) ? ', jetzt nicht erlaubt' : ''}" class="${mine && V.phase === 'play' && !V.legal.includes(c) ? 'no' : ''} ${sel === c ? 'sel' : ''} ${tip === c ? 'tip' : ''}" style="--i:${k}">${cardSVG(c)}</button>`).join('')}</div></div>`;
  for (const e of app.querySelectorAll('svg[data-f]')) { const o = pool[e.dataset.f]?.pop(); if (o) e.replaceWith(o); }
  $('.hand').scrollLeft = scroll; dealt = V.g + V.round; placeFlyer();
  if (fe && fe.a) ($(`#app [data-a="${fe.a}"]${fe.i ? `[data-i="${fe.i}"]` : ''}`) || $('.hand button') || $('.bar button'))?.focus({ preventScroll: true });
  speak();
  const rk = V.g + V.round + V.phase;
  if (V.phase === 'round' || V.phase === 'game') { if (roundShown !== rk) { roundShown = rk; ending(); } } else if (roundShown) { roundShown = ''; hideSheet(); }
}

/* Für VoiceOver: letzte Karte und wer dran ist, nur bei Änderungen */
function speak() {
  const l = V.g === 'schieber' ? V.played[V.played.length - 1] : null, card = l ? `${nm(l.p)}: ${cardName(l.c)}. ` : V.g === 'sepp' ? `Oben liegt ${cardName(V.top)}. ` : '';
  const p = $('.act p').textContent, t = p ? card + p : '', e = $('#say'); if (e.textContent !== t) e.textContent = t;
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
  confirmLeave = false; if (!sheetOpen) return; const back = sheet.contains(document.activeElement); app.inert = false; if (back) (returnFocus?.isConnected ? returnFocus : $('.bar button') || app.querySelector('button'))?.focus({ preventScroll: true }); returnFocus = null; sheetOpen = sheetLock = false; sheet.classList.add('out');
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
  const go = l => V.host ? `<button class="main" data-a="next">${l}</button>` : '<p class="soft">Der Gastgeber gibt die nächsten Karten.</p>';
  if (V.g === 'sepp') return showSheet(`<h2>${V.w === V.me ? 'Sepp! Du hast gewonnen' : `${esc(nm(V.w))} hat gewonnen`}</h2><table>${V.seats.map((s, i) => `<tr class="w"><td>${esc(nm(i))}</td><td>${V.wins[i]} ${V.wins[i] === 1 ? 'Sieg' : 'Siege'}</td></tr>`).join('')}</table>${go('Nächste Runde')}`, true);
  const u = V.me % 2, f = V.mult ? FACTOR[V.mode] : 1, r = (l, a) => a[0] || a[1] ? `<tr><td>${l}</td><td>${a[u]}</td><td>${a[1 - u]}</td></tr>` : '', sum = [0, 1].map(t => (V.rp[t] + V.weisP[t] + V.stoeckP[t]) * f);
  const t = V.phase === 'game' ? (V.winner === u ? 'Gewonnen!' : 'Die anderen gewinnen') : V.match >= 0 ? (V.match === u ? 'Match für euch!' : 'Match für die anderen') : sum[u] > sum[1 - u] ? 'Runde für euch' : sum[u] < sum[1 - u] ? 'Runde für die anderen' : 'Gleichstand';
  showSheet(`<h2>${t}</h2><table><tr><th></th><th>Wir</th><th>Die anderen</th></tr>${r(V.match >= 0 ? 'Stiche mit Match' : 'Stiche', V.rp)}${r('Weis', V.weisP)}${r('Stöck', V.stoeckP)}${f > 1 ? `<tr><td>Zählt ${f}-fach</td><td>${sum[u]}</td><td>${sum[1 - u]}</td></tr>` : ''}<tr><td>Total</td><td>${V.score[u]}</td><td>${V.score[1 - u]}</td></tr></table>${go(V.phase === 'game' ? 'Neue Partie' : 'Nächste Runde')}${V.host && V.phase === 'game' ? '<button data-a="lobby">Zurück zum Tisch</button>' : ''}`, true);
}
const RULES = `<h2>Spielregeln</h2><h3>Schieber</h3><ul>
<li>Vier Spieler, zwei Teams. In der ersten Runde beginnt, wer die Rosen-7 hat.</li>
<li>Vorhand bestimmt Trumpf, Obenabe oder Undenufe, oder schiebt zum Partner. Ausspielen tut immer die Vorhand.</li>
<li>Farbe angeben oder trumpfen. Untertrumpfen ist verboten, ausser du hast nur noch Trumpf. Den Trumpf-Under musst du nie angeben.</li>
<li>Trumpf: Under 20, Neun 14. Sonst: Ass 11, Banner 10, König 4, Ober 3, Under 2. Bei Obenabe und Undenufe zählen Achter 8. Letzter Stich 5, Match 100.</li>
<li>Weis: Dreiblatt 20, Vierblatt 50, Fünfblatt 100, danach je 50 mehr. Vier gleiche 100, vier Neuner 150, vier Under 200. Nur das Team mit dem besten Weis schreibt. Das Spiel weist automatisch, auch Stöck (20).</li>
<li>Mit Faktoren: Rosen und Eicheln 1×, Schellen und Schilten 2×, Obenabe und Undenufe 3×.</li></ul>
<h3>Tschau Sepp</h3><ul><li>Lege die gleiche Farbe oder den gleichen Wert. Sonst ziehst du eine Karte.</li>
<li>7: Der Nächste zieht zwei oder legt selbst eine 7. 8: Der Nächste setzt aus. Ass: Du legst nochmals. Under: passt immer, du wünschst eine Farbe.</li>
<li>Tippe «Tschau!», bevor du die zweitletzte Karte legst. Sonst ziehst du zwei Karten.</li></ul><p class="soft">Kartenbilder: Swiss Minimal Edition: eigenständige Deutschschweizer SVG-Karten mit reduzierten Farbzeichen und vektorisierten Hoffiguren.</p><button class="main" data-a="close">Schliessen</button>`;
const menu = () => showSheet(`<h2>Menü</h2>${V.online ? `<p class="soft">Tischnummer ${esc(V.code)}</p>` : ''}<button class="main" data-a="close">Weiterspielen</button><button data-a="rules">Spielregeln</button>${V.host ? '<button data-a="lobby">Spiel beenden, zurück zum Tisch</button>' : ''}<button class="ghost" data-a="quit">${confirmLeave ? 'Wirklich verlassen?' : 'Tisch verlassen'}</button>`);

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
    f.go(b.left + b.width / 2, b.top + b.height / 2, w / f.w, f.mode === 'fly' ? parseFloat(e.style.getPropertyValue('--a')) || 0 : 0, { ...opt, done: land(q) });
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
    const v = e.type === 'pointerup' ? t.vel() : [0, 0], hy = $('.hand') ? $('.hand').getBoundingClientRect().top : 0, thrown = F.y.x + project(v[1]) < hy - F.h * .1;
    if (thrown && canPlay(c) && !needWish(c)) return send(c, undefined, v);
    if (thrown && canPlay(c)) { sel = wishFor = c; } else if (thrown) whyNot(c);
    F.mode = 'back'; F.v = canPlay(c) ? v : [0, 0]; render();
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
document.addEventListener('pointerdown', e => {
  noClick = false; if (e.button || !e.isPrimary || !V || !V.hand) return;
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
  rules: () => showSheet(RULES), close: hideSheet, menu,
  opt: d => { swapSel = -1; host.set({ [d.k]: d.v === 'true' ? true : d.v === 'false' ? false : d.v }); }, bot: () => host.addBot(), kick: d => { swapSel = -1; host.kick(+d.i); },
  swap(d) { const i = +d.i; if (swapSel < 0) swapSel = i; else { const j = swapSel; swapSel = -1; if (i !== j) return host.swap(i, j); } render(); },
  async share() { const u = location.origin + location.pathname + location.search + '#' + V.code, text = `Komm an meinen Jasstisch. Tischnummer: ${V.code}`; try { if (navigator.share) await navigator.share({ title: 'Jassrunde', text, url: u }); else { await navigator.clipboard.writeText(text + ' ' + u); toast('Einladung kopiert'); } } catch { } },
  start: () => host.start(), next: () => { hideSheet(); host.next(); }, lobby: () => { hideSheet(); host.lobby(); },
  quit() { if (V && V.g !== 'lobby' && !confirmLeave) { confirmLeave = true; return menu(); } if (host) host.close(); if (client) client.close(); home(); },
  mode: d => act({ t: 'mode', m: +d.i }), shove: () => act({ t: 'shove' }),
  card: d => playCard(+d.i), 'play-selected': () => { if (sel >= 0 && canPlay(sel)) playCard(sel); }, wish: d => { const c = wishFor; dropFlyer(); send(c, +d.i); }, draw: () => act({ t: 'draw' }), pass: () => act({ t: 'pass' }), tschau: () => { tschau = !tschau; $('.act .tschau').setAttribute('aria-pressed', tschau); },
  tip() { tip = sel = bestCard(V, 60); render(); },
  last() { showSheet(`<h2>Letzter Stich</h2><div class="two" style="grid-template-columns:repeat(4,1fr)">${V.last.cards.map((c, k) => { const p = (V.last.lead + k) % 4; return `<div style="text-align:center;font-size:14px">${cardSVG(c)}${esc(nm(p))}${p === V.last.w ? '<br><b>Stich</b>' : ''}</div>`; }).join('')}</div><button class="main" data-a="close">Schliessen</button>`); }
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
});
/* iPhone: Seite nach der Tastatur wieder ganz nach oben holen; meldet iOS keinen Rand, den Platz für die Kamera selbst freihalten */
const settle = () => { if (!/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { scrollTo(0, 0); document.documentElement.scrollTop = document.body.scrollTop = 0; } };
function safeTop() {
  const p = document.createElement('div'); p.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top,0px)'; document.body.append(p); const h = p.offsetHeight; p.remove();
  const app = navigator.standalone === true, notch = /iPhone/.test(navigator.userAgent) && Math.max(screen.width, screen.height) >= 812 && innerHeight > innerWidth;
  document.documentElement.style.setProperty('--top', app && notch && h < 20 ? '59px' : 'env(safe-area-inset-top, 0px)');
}
safeTop(); addEventListener('resize', () => { safeTop(); settle(); }); addEventListener('pageshow', () => setTimeout(safeTop, 300));
document.addEventListener('focusout', () => setTimeout(settle, 60)); if (window.visualViewport) visualViewport.addEventListener('resize', settle);
const hash = location.hash.slice(1); home(validCode(hash) ? hash : '');
if ('serviceWorker' in navigator) {
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (controlled) toast('Neue App-Version verfügbar. Nach der Runde neu laden.');
    controlled = true;
  });
  navigator.serviceWorker.register('sw.js').catch(() => { });
}
}
