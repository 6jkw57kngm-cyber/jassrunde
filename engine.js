/* Spiellogik für Schieber, Tschau Sepp und Hose abe. Karte = Farbe*9 + Rang.
   Farben: 0 Schellen, 1 Schilten, 2 Rosen, 3 Eicheln. Ränge: 6 7 8 9 Banner Under Ober König Ass */
const SUITS = ['Schellen', 'Schilten', 'Rosen', 'Eicheln'];
const RANKS = ['6', '7', '8', '9', 'Banner', 'Under', 'Ober', 'König', 'Ass'];
const MODES = [...SUITS, 'Obenabe', 'Undenufe'];
const FACTOR = [2, 2, 1, 1, 3, 3];
const suit = c => Math.floor(c / 9), rank = c => c % 9;
const cardName = c => SUITS[suit(c)].replace(/n$/, '').replace('Rose', 'Rosen').replace('Schelle', 'Schellen').replace('Schilte', 'Schilten') + '-' + RANKS[rank(c)];
const rnd = n => Math.floor(Math.random() * n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const deck = () => shuffle([...Array(36).keys()]);
const sortHand = h => h.sort((a, b) => a - b);

/* ---------- Stichregeln ---------- */
const TR_ORD = [0, 1, 2, 7, 3, 8, 4, 5, 6];           // Trumpf: Under > 9 > Ass > König ...
const PLAIN = [0, 0, 0, 0, 10, 2, 3, 4, 11];
const P_TR = [0, 0, 0, 14, 10, 20, 3, 4, 11], P_OB = [0, 0, 8, 0, 10, 2, 3, 4, 11], P_UN = [11, 0, 8, 0, 10, 2, 3, 4, 0];
const points = (c, m) => (m === 4 ? P_OB : m === 5 ? P_UN : suit(c) === m ? P_TR : PLAIN)[rank(c)];
function strength(c, lead, m) {
  const s = suit(c), r = rank(c);
  if (s === m) return 100 + TR_ORD[r];
  if (s !== lead) return -1;
  return m === 5 ? 8 - r : r;
}
function winnerIdx(cards, m) {
  const lead = suit(cards[0]); let b = 0;
  for (let i = 1; i < cards.length; i++) if (strength(cards[i], lead, m) > strength(cards[b], lead, m)) b = i;
  return b;
}
function legal(hand, table, m) {
  if (!table.length) return hand.slice();
  const lead = suit(table[0]), has = hand.filter(c => suit(c) === lead);
  if (lead === m) return has.length && !(has.length === 1 && rank(has[0]) === 5) ? has : hand.slice();
  if (m > 3) return has.length ? has : hand.slice();
  if (hand.every(c => suit(c) === m)) return hand.slice();
  let top = -1; for (const c of table) if (suit(c) === m) top = Math.max(top, TR_ORD[rank(c)]);
  const okT = c => suit(c) === m && TR_ORD[rank(c)] > top;
  return has.length ? hand.filter(c => suit(c) === lead || okT(c)) : hand.filter(c => suit(c) !== m || okT(c));
}

/* ---------- Weisen ---------- */
function findWeis(hand) {
  const out = [], S = new Set(hand);
  for (let s = 0; s < 4; s++) for (let r = 0; r < 9;) {
    let n = 0; while (r + n < 9 && S.has(s * 9 + r + n)) n++;
    if (n >= 3) out.push({ pts: n === 3 ? 20 : n === 4 ? 50 : (n - 3) * 50, quad: 0, len: n, suit: s, hi: r + n - 1, lo: r, cards: [...Array(n)].map((_, i) => s * 9 + r + i) });
    r += n + 1;
  }
  for (let r = 3; r < 9; r++) if ([0, 1, 2, 3].every(s => S.has(s * 9 + r)))
    out.push({ pts: r === 5 ? 200 : r === 3 ? 150 : 100, quad: 1, len: 4, suit: -1, hi: r, lo: r, cards: [0, 1, 2, 3].map(s => s * 9 + r) });
  return out;
}
const LEN = { 3: 'Dreiblatt', 4: 'Vierblatt', 5: 'Fünfblatt', 6: 'Sechsblatt', 7: 'Siebenblatt', 8: 'Achtblatt', 9: 'Neunblatt' };
const weisName = w => w.quad ? 'vier ' + ['', '', '', 'Neuner', 'Banner', 'Under', 'Ober', 'Könige', 'Asse'][w.hi] : `${LEN[w.len]} ${SUITS[w.suit]} bis ${RANKS[w.hi]}`;
// Rangfolge: Punkte, dann mehr Karten (eine Folge schlägt vier Gleiche), dann höhere Karte, dann Trumpf.
const weisKey = (w, m) => w.pts * 1000 + w.len * 100 + (m === 5 ? 8 - w.lo : w.hi) * 10 + (w.suit === m ? 1 : 0);

/* ---------- Computergegner Schieber: Karten zufällig verteilen und ausspielen ---------- */
function policy(hand, table, m, partnerWins) {
  const L = legal(hand, table, m);
  if (L.length === 1) return L[0];
  if (Math.random() < .08) return L[rnd(L.length)];
  let best = L[0], bv = -1e9;
  if (!table.length) {
    for (const c of L) { const v = strength(c, suit(c), m) % 100 + (suit(c) === m ? (rank(c) === 5 ? 6 : 0) : 1.5) + Math.random() * 2; if (v > bv) bv = v, best = c; }
    return best;
  }
  const lead = suit(table[0]), top = Math.max(...table.map(c => strength(c, lead, m))), last = table.length === 3;
  for (const c of L) {
    const st = strength(c, lead, m), wins = st > top, p = points(c, m); let v;
    if (partnerWins && (last || top > 6)) v = (wins ? -8 : 0) + p - (suit(c) === m ? 12 : 0);
    else if (wins) v = 20 + (last ? p : st % 100) - (suit(c) === m ? 10 + p / 2 : 0) + table.reduce((a, x) => a + points(x, m), 0) / 2;
    else v = -p * 1.5 - (suit(c) === m ? 8 : 0);
    if (v > bv) bv = v, best = c;
  }
  return best;
}
/* hands[4], table = Karten im laufenden Stich, turn = wer dran ist. Ergebnis: Punkte Team 0 minus Team 1 */
function rollout(hands, table, turn, m, won) {
  const h = hands.map(x => x.slice()); let t = table.slice(), p = turn, d = 0; const w = won.slice();
  for (;;) {
    if (t.length === 4) {
      const win = (p + winnerIdx(t, m)) % 4, last = h.every(x => !x.length);
      d += (t.reduce((a, c) => a + points(c, m), 0) + (last ? 5 : 0)) * (win % 2 ? -1 : 1); w[win % 2]++;
      if (last) return d + (w[0] === 9 ? 100 : w[1] === 9 ? -100 : 0);
      t = []; p = win; continue;
    }
    const lead = (p - t.length + 4) % 4, pw = t.length > 1 && (lead + winnerIdx(t, m)) % 4 === (p + 2) % 4;
    const c = policy(h[p], t, m, pw); h[p].splice(h[p].indexOf(c), 1); t.push(c); p = (p + 1) % 4;
  }
}
/* v: {me, hand, table:[Karten], played:[{p,c,lead}], mode, counts, won} – nur was der Spieler wissen darf */
function dealUnknown(v) {
  const known = new Set([...v.hand, ...v.played.map(x => x.c)]), un = shuffle([...Array(36).keys()].filter(c => !known.has(c)));
  const no = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
  for (const x of v.played) if (x.lead >= 0 && suit(x.c) !== x.lead && (x.lead === v.mode || suit(x.c) !== v.mode)) no[x.p][x.lead] = 1;
  const can = (p, c) => !no[p][suit(c)] || (suit(c) === v.mode && rank(c) === 5);
  const others = [0, 1, 2, 3].filter(p => p !== v.me);
  for (let tr = 0; tr < 12; tr++) {
    const h = [[], [], [], []]; let ok = true; h[v.me] = v.hand.slice();
    const cs = un.slice().sort((a, b) => others.filter(p => can(p, a)).length - others.filter(p => can(p, b)).length || Math.random() - .5);
    for (const c of cs) {
      const f = others.filter(p => h[p].length < v.counts[p] && (tr > 9 || can(p, c)));
      if (!f.length) { ok = false; break; }
      let tot = f.reduce((a, p) => a + v.counts[p] - h[p].length, 0), r = Math.random() * tot, q = f[0];
      for (const p of f) { r -= v.counts[p] - h[p].length; if (r < 0) { q = p; break; } }
      h[q].push(c);
    }
    if (ok) return h;
  }
  return null;
}
function bestCard(v, n = 40) {
  const L = legal(v.hand, v.table, v.mode); if (L.length === 1) return L[0];
  const sum = L.map(() => 0), sg = v.me % 2 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const h = dealUnknown(v); if (!h) continue;
    L.forEach((c, k) => { const g = h.slice(); g[v.me] = v.hand.filter(x => x !== c); sum[k] += sg * rollout(g, [...v.table, c], (v.me + 1) % 4, v.mode, v.won); });
  }
  let b = 0; sum.forEach((s, i) => { if (s > sum[b]) b = i; }); return L[b];
}
function bestMode(hand, me, lead, canShove, mult, n = 24) {
  const sg = me % 2 ? -1 : 1; let best = 0, bv = -1e9;
  for (let m = 0; m < 6; m++) {
    let s = 0; const v = { me, hand, table: [], played: [], mode: m, counts: [9, 9, 9, 9], won: [0, 0] };
    for (let i = 0; i < n; i++) s += sg * rollout(dealUnknown(v), [], lead, m, [0, 0]);
    s = s / n * (mult ? FACTOR[m] : 1); if (s > bv) bv = s, best = m;
  }
  return canShove && bv < (mult ? 45 : 28) ? -1 : best;
}

/* ---------- Schieber: Zustand ---------- */
function newSchieber(opt) { const S = { g: 'schieber', target: opt.mult ? 2500 : 1000, mult: !!opt.mult, score: [0, 0], fore: -1, round: 0, log: [] }; dealSchieber(S); return S; }
function dealSchieber(S) {
  const d = deck(); S.hands = [0, 1, 2, 3].map(i => sortHand(d.slice(i * 9, i * 9 + 9)));
  S.fore = S.fore < 0 ? S.hands.findIndex(h => h.includes(19)) : (S.fore + 1) % 4;   // Rosen-7 beginnt
  Object.assign(S, { round: S.round + 1, phase: 'trump', shoved: false, turn: S.fore, mode: -1, table: [], lead: S.fore, played: [], won: [0, 0], rp: [0, 0], weisP: [0, 0], stoeckP: [0, 0], weis: S.hands.map(findWeis), said: null, stoeck: -1, last: null, match: undefined, note: '' });
}
const fac = S => S.mult ? FACTOR[S.mode] : 1;
function addPts(S, team, p) { S.score[team] += p * fac(S); if (S.score[team] >= S.target && !S.winner && S.winner !== 0) S.winner = team; }
function actSchieber(S, p, a) {
  if (p !== S.turn) return false;
  if (S.phase === 'trump') {
    if (a.t === 'shove' && !S.shoved) { S.shoved = true; S.turn = (p + 2) % 4; return true; }
    if (a.t === 'mode' && a.m >= 0 && a.m < 6 && Number.isInteger(a.m)) {
      S.mode = a.m; S.phase = 'play'; S.turn = S.fore; S.by = p;
      if (a.m < 4) S.stoeck = S.hands.findIndex(h => h.includes(a.m * 9 + 6) && h.includes(a.m * 9 + 7));
      return true;
    }
    return false;
  }
  if (S.phase !== 'play' || a.t !== 'card') return false;
  const h = S.hands[p]; if (!h.includes(a.c) || !legal(h, S.table, S.mode).includes(a.c)) return false;
  S.note = '';
  h.splice(h.indexOf(a.c), 1); S.played.push({ p, c: a.c, lead: S.table.length ? suit(S.table[0]) : -1 }); S.table.push(a.c);
  if (S.stoeck === p && suit(a.c) === S.mode && (rank(a.c) === 6 || rank(a.c) === 7) && !h.some(c => suit(c) === S.mode && (rank(c) === 6 || rank(c) === 7))) {
    S.stoeckP[p % 2] += 20; addPts(S, p % 2, 20); S.note = 'stoeck'; S.noteP = p; S.stoeck = -1;
  }
  if (S.table.length < 4) { S.turn = (p + 1) % 4; if (S.winner !== undefined) S.phase = 'trick'; return true; }
  S.phase = 'trick'; S.turn = -1; S.tw = (S.lead + winnerIdx(S.table, S.mode)) % 4;
  if (S.played.length === 4) {                                            // Weis nach dem ersten Stich
    let bp = -1, bk = -1;
    for (let i = 0; i < 4; i++) { const q = (S.lead + i) % 4; for (const w of S.weis[q]) { const k = weisKey(w, S.mode); if (k > bk) bk = k, bp = q; } }
    if (bp >= 0) {
      const t = bp % 2, list = [t, t + 2].flatMap(q => S.weis[q].map(w => ({ p: q, n: weisName(w), pts: w.pts, cards: w.cards })));
      S.weisP[t] = list.reduce((x, w) => x + w.pts, 0); S.said = list; addPts(S, t, S.weisP[t]);
    }
  }
  const t = S.tw % 2, end = S.hands.every(x => !x.length), v = S.table.reduce((x, c) => x + points(c, S.mode), 0) + (end ? 5 : 0);
  S.won[t]++; S.rp[t] += v; addPts(S, t, v);
  if (end && S.won[t] === 9) { S.rp[t] += 100; S.match = t; addPts(S, t, 100); } else S.match = undefined;
  return true;
}
function stepSchieber(S) {                                                // Stich wegräumen
  if (S.phase !== 'trick') return;
  if (S.winner !== undefined) { S.phase = 'game'; S.turn = -1; return; }
  S.last = { cards: S.table, lead: S.lead, w: S.tw }; S.table = []; S.lead = S.turn = S.tw; S.said = null; S.note = '';
  S.phase = S.hands.every(x => !x.length) ? 'round' : 'play'; if (S.phase === 'round') S.turn = -1;
}
const know = (S, p) => ({ me: p, hand: S.hands[p], table: S.table, played: S.played, mode: S.mode, counts: S.hands.map(h => h.length), won: S.won });
function botSchieber(S, p) {
  if (S.phase === 'trump') { const m = bestMode(S.hands[p], p, S.fore, !S.shoved, S.mult); return m < 0 ? { t: 'shove' } : { t: 'mode', m }; }
  return { t: 'card', c: bestCard(know(S, p)) };
}

/* ---------- Tschau Sepp ---------- */
function newSepp(n) { const S = { g: 'sepp', n, wins: Array(n).fill(0), start: rnd(n) - 1, round: 0 }; dealSepp(S); return S; }
function dealSepp(S) {
  const d = deck(), ordinary = c => [0, 3, 6, 7].includes(rank(c));
  // Startkarte vor dem Geben reservieren; normalerweise aus dem verbleibenden Stapel.
  const i = d.findIndex((c, j) => j >= S.n * 7 && ordinary(c));
  S.pile = d.splice(i < 0 ? d.findIndex(ordinary) : i, 1);
  S.hands = Array.from({ length: S.n }, () => sortHand(d.splice(0, 7)));
  S.stock = d; S.start = (S.start + 1) % S.n;
  Object.assign(S, { round: S.round + 1, phase: 'play', turn: S.start, wish: -1, pend: 0, again: false, drew: false, note: '', noteP: -1, w: -1, idle: 0, dir: 1 });
}
// Nächster Platz in Spielrichtung; jeder Banner dreht sie (ohne dir: Spielstand aus einer älteren Version)
const seppNext = (S, p, k = 1) => (p + (S.dir === -1 ? S.n - k : k)) % S.n;
// Auch bei einer laufenden Siebner-Kette muss die zweitletzte Karte angekündigt werden können.
const canAnnounceTschau = V => V.g === 'sepp' && V.phase === 'play' && V.turn === V.me && V.hand.length === 2 && V.legal.length > 0;
function legalSepp(S, h) {
  const top = S.pile[S.pile.length - 1], s = S.wish >= 0 ? S.wish : suit(top);
  if (S.pend) return h.filter(c => rank(c) === 1);
  return h.filter(c => rank(c) === 5 || suit(c) === s || (S.wish < 0 && rank(c) === rank(top)));
}
function drawN(S, p, n) {
  let k = 0; for (; k < n; k++) {
    if (!S.stock.length) { const top = S.pile.pop(); S.stock = shuffle(S.pile); S.pile = [top]; }
    if (!S.stock.length) break; S.hands[p].push(S.stock.pop());
  }
  sortHand(S.hands[p]); return k;
}
function actSepp(S, p, a) {
  if (S.phase !== 'play' || p !== S.turn) return false;
  const h = S.hands[p], nx = k => { S.turn = seppNext(S, p, k); S.drew = false; S.again = false; };
  if (a.t === 'card') {
    if (!h.includes(a.c) || !legalSepp(S, h).includes(a.c)) return false;
    const r = rank(a.c); if (r === 5 && h.length > 1 && !(Number.isInteger(a.s) && a.s >= 0 && a.s < 4)) return false;
    h.splice(h.indexOf(a.c), 1); S.pile.push(a.c); S.wish = -1; S.note = ''; S.noteP = p; S.idle = 0;
    if (!h.length && r !== 8) { S.phase = 'round'; S.w = p; S.wins[p]++; S.note = 'sepp'; S.turn = -1; return true; }
    if (!h.length) S.note = 'decken';   // ein Ass als letzte Karte muss gedeckt werden: eine Karte ziehen
    else if (h.length === 1) { if (a.tschau) S.note = 'tschau'; else { drawN(S, p, 2); S.note = 'vergessen'; } }
    if (r === 5) S.wish = a.s;
    if (r === 1) S.pend += 2;
    if (r === 4 && S.n > 2) { S.dir = S.dir === -1 ? 1 : -1; S.note ||= 'richtung'; }   // zu zweit ohne Wirkung
    if (r === 8) { S.drew = false; S.again = true; } else nx(r === 2 ? 2 : 1);
    return true;
  }
  if (a.t === 'draw') {
    if (S.drew) return false; S.noteP = p;
    if (S.pend) { const n = S.pend; S.note = 'zieht' + drawN(S, p, n); S.pend = 0; nx(1); return true; }
    const k = drawN(S, p, 1); S.note = 'zieht' + k; S.idle = k ? 0 : S.idle + 1; S.drew = true;
    if (!legalSepp(S, h).length) nx(1);
    return true;
  }
  if (a.t === 'pass' && S.drew) { S.note = 'passt'; S.noteP = p; nx(1); return true; }
  return false;
}
function botSepp(S, p) {
  const h = S.hands[p], L = legalSepp(S, h);
  if (!L.length) return S.drew ? { t: 'pass' } : { t: 'draw' };
  const cnt = s => h.filter(c => suit(c) === s && rank(c) !== 5).length;
  const v = c => (rank(c) === 5 ? -20 : 0) + cnt(suit(c)) + (S.hands[seppNext(S, p)].length < 3 && [1, 2].includes(rank(c)) ? 8 : 0) + (rank(c) === 8 ? (L.length > 1 ? 3 : -3) : 0) + Math.random();
  const c = L.reduce((a, b) => v(b) > v(a) ? b : a);
  return { t: 'card', c, s: [0, 1, 2, 3].reduce((a, b) => cnt(b) > cnt(a) ? b : a, 0), tschau: Math.random() < .93 };
}

/* ---------- Hose abe (auch Schnauz oder Schwimmen) ----------
   Vier Plätze, je drei Karten, drei offen in der Mitte. Einsätze: 3 bis 1, 0 = schwimmt, -1 = draussen. */
const hoseValue = c => rank(c) < 4 ? rank(c) + 6 : rank(c) === 8 ? 11 : 10;
function hoseScore(h) {
  if (h.length !== 3) return 0;
  if (h.every(c => rank(c) === rank(h[0]))) return 30.5;
  return Math.max(...[0, 1, 2, 3].map(s => h.reduce((a, c) => a + (suit(c) === s ? hoseValue(c) : 0), 0)));
}
const feuer = h => h.length === 3 && h.every(c => rank(c) === 8);           // Füür im Dach: drei Asse
const inGame = S => [0, 1, 2, 3].filter(p => S.lives[p] >= 0);
const oneSuit = m => m.length === 3 && m.every(c => suit(c) === suit(m[0]));   // drei gleiche Farben: nur alle nehmen oder klopfen
const sameRank = m => m.length === 3 && m.every(c => rank(c) === rank(m[0]));  // drei gleiche Werte (30,5): eine oder alle drei
const hoseFirst = S => S.turns < inGame(S).length;                             // erste Runde: jede Person muss tauschen
const nextIn = (S, p) => { do p = (p + 1) % 4; while (S.lives[p] < 0); return p; };
function newHose() { const S = { g: 'hose', lives: [3, 3, 3, 3], dealer: rnd(4), round: 0 }; dealHose(S); return S; }
function dealHose(S) {
  const d = deck(); S.dealer = nextIn(S, S.dealer);
  S.hands = [0, 1, 2, 3].map(p => S.lives[p] >= 0 ? sortHand(d.splice(0, 3)) : []);
  S.extra = sortHand(d.splice(0, 3));                                      // zweites Häufchen des Gebers
  Object.assign(S, { round: S.round + 1, phase: 'dealer', turn: S.dealer, mid: [], knock: -1, turns: 0, note: '', noteP: -1, end: '', by: -1, losers: [], winner: -1 });
  hoseCheck(S);
}
function endHose(S, how, by) {
  const a = inGame(S), score = S.hands.map(hoseScore), low = Math.min(...a.map(p => score[p]));
  let losers = how === 'feuer' ? a.filter(p => p !== by) : a.filter(p => score[p] === low);
  if (losers.length === a.length && losers.every(p => S.lives[p] === 0)) losers = [];   // sonst bliebe niemand übrig
  for (const p of losers) S.lives[p]--;
  const left = inGame(S);
  Object.assign(S, { end: how, by, losers, turn: -1, phase: left.length === 1 ? 'game' : 'round', winner: left.length === 1 ? left[0] : -1 });
}
// 31 und drei Asse werden sofort aufgedeckt, auch gleich nach dem Geben
function hoseCheck(S) {
  const a = inGame(S), f = a.find(p => feuer(S.hands[p])), q = f ?? a.find(p => hoseScore(S.hands[p]) === 31);
  if (q === undefined) return false;
  endHose(S, f !== undefined ? 'feuer' : '31', q); return true;
}
function actHose(S, p, a) {
  if (p !== S.turn) return false;
  const h = S.hands[p];
  if (S.phase === 'dealer') {
    if (a.t !== 'keep' && a.t !== 'redeal') return false;
    if (a.t === 'redeal') { S.mid = h; S.hands[p] = S.extra; } else S.mid = S.extra;
    S.extra = []; S.phase = 'play'; S.note = a.t === 'redeal' ? 'alle' : 'bleibt'; S.noteP = p;
    if (!hoseCheck(S)) S.turn = nextIn(S, p);
    return true;
  }
  if (S.phase !== 'play') return false;
  if (a.t === 'swap' && !oneSuit(S.mid)) {
    const i = h.indexOf(a.h), j = S.mid.indexOf(a.c); if (i < 0 || j < 0) return false;
    h[i] = a.c; S.mid[j] = a.h; S.note = 'tauscht';                       // am selben Platz, damit nichts springt
  } else if (a.t === 'swapall' && (oneSuit(S.mid) || sameRank(S.mid))) { S.hands[p] = S.mid; S.mid = h; S.note = 'alle'; }
  else if (a.t === 'knock' && S.knock < 0 && !hoseFirst(S)) { S.knock = p; S.note = 'klopft'; }
  else if (a.t === 'stay' && S.knock >= 0) S.note = 'bleibt';
  else return false;
  S.noteP = p; S.turns++;
  if (hoseCheck(S)) return true;
  S.turn = nextIn(S, p);
  if (S.turn === S.knock) endHose(S, 'knock', S.knock);
  return true;
}
// Computergegner: kennt nur die eigene Hand und die Mitte
const hoseWorth = h => feuer(h) ? 99 : hoseScore(h) + h.reduce((a, c) => a + hoseValue(c), 0) / 100 + (new Set(h.map(rank)).size === 2 ? 1 : 0);
function botHose(S, p) {
  const h = S.hands[p];
  if (S.phase === 'dealer') return { t: hoseScore(h) < 17 ? 'redeal' : 'keep' };
  const one = oneSuit(S.mid), triple = sameRank(S.mid);
  let best = { t: 'swapall' }, bv = one || triple ? hoseWorth(S.mid) : -1;
  if (!one) for (const x of h) for (const c of S.mid) { const v = hoseWorth(h.map(y => y === x ? c : y)); if (v >= bv) bv = v, best = { t: 'swap', h: x, c }; }
  if (hoseFirst(S) || bv >= 31) return best;
  const gain = bv - hoseWorth(h), now = hoseScore(h), hold = { t: S.knock >= 0 ? 'stay' : 'knock' };
  if (S.knock >= 0) return gain > .3 ? best : hold;
  if (triple && best.t === 'swapall' && gain > .3) return best;               // 30,5 aus der Mitte lohnt sich vor dem Klopfen
  if (now >= 26 + rnd(3) || S.turns >= 12) return hold;
  if (gain > .3) return best;
  return now >= 21 || S.turns >= 8 ? hold : best;                          // sonst das kleinste Übel
}
function viewHose(S, p) {
  const over = S.phase === 'round' || S.phase === 'game';
  return { g: 'hose', phase: S.phase, me: p, turn: S.turn, hand: S.hands[p].slice(), counts: S.hands.map(h => h.length), round: S.round, note: S.note, noteP: S.noteP, legal: S.turn === p ? S.hands[p].slice() : [],
    mid: S.mid.slice(), first: hoseFirst(S), dealer: S.dealer, knock: S.knock, lives: S.lives.slice(), end: S.end, by: S.by, losers: S.losers.slice(), winner: S.winner, shown: over ? S.hands.map(h => h.slice()) : null };
}

/* ---------- Sicht eines Spielers: fremde Karten bleiben geheim ---------- */
// Fehlende Werte als -1: undefined kommt über die Verbindung als null an und würde beim Gast falsch gelesen.
function viewOf(S, p) {
  if (S.g === 'hose') return viewHose(S, p);
  const V = { g: S.g, phase: S.phase, me: p, turn: S.turn, hand: S.hands[p].slice(), counts: S.hands.map(h => h.length), round: S.round, note: S.note, noteP: S.noteP ?? -1 };
  if (S.g === 'schieber') Object.assign(V, { target: S.target, mult: S.mult, score: S.score.slice(), fore: S.fore, shoved: S.shoved, mode: S.mode, by: S.by ?? -1, table: S.table.slice(), lead: S.lead, tw: S.tw ?? -1, played: S.played.map(x => ({ ...x })), won: S.won.slice(), rp: S.rp.slice(), weisP: S.weisP.slice(), stoeckP: S.stoeckP.slice(), said: S.said && S.said.map(w => ({ ...w, cards: w.cards.slice() })), last: S.last && { ...S.last, cards: S.last.cards.slice() }, match: S.match ?? -1, winner: S.winner ?? -1, myWeis: S.weis[p].map(w => ({ n: weisName(w), pts: w.pts })), legal: S.phase === 'play' && S.turn === p ? legal(S.hands[p], S.table, S.mode) : [] });
  else Object.assign(V, { top: S.pile[S.pile.length - 1], under: S.pile.slice(-4, -1), stock: S.stock.length, wish: S.wish, pend: S.pend, again: S.again, drew: S.drew, wins: S.wins.slice(), w: S.w, dir: S.dir === -1 ? -1 : 1, legal: S.phase === 'play' && S.turn === p ? legalSepp(S, S.hands[p]) : [] });
  return V;
}
