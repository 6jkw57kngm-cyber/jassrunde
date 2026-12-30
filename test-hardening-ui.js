const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'ui.js'), 'utf8');

// Browser-only dependencies are doubled; real UI handlers, rendering and lifecycle execute.
function harness(initialError = null) {
  const handlers = {}, nodes = new Map(), timers = new Map(), saved = new Map(), locks = [];
  let timer = 0, hostsStarted = 0;
  class Node {
    constructor() {
      this.innerHTML = ''; this.textContent = ''; this.hidden = false; this.clientHeight = 800;
      this.clientWidth = 400; this.offsetHeight = 100; this.scrollLeft = 0; this.scrollTop = 0;
      this.dataset = {}; this.style = { setProperty() {}, getPropertyValue: () => '100px' };
      this.classes = new Set(); this.classList = {
        add: k => this.classes.add(k), remove: k => this.classes.delete(k),
        toggle: (k, on) => on ? this.classes.add(k) : this.classes.delete(k)
      };
    }
    querySelector() { return null; }
    querySelectorAll() { return []; }
    contains() { return false; }
    addEventListener() {}
    setAttribute() {}
    focus() {}
    blur() {}
    append() {}
    remove() {}
    getBoundingClientRect() { return { left: 0, top: 0, width: 400, height: 400 }; }
  }
  const app = new Node(), sheet = new Node(), body = new Node();
  sheet.firstElementChild = new Node(); sheet.hidden = true;
  const visible = {};
  const document = {
    hidden: false, body, documentElement: new Node(), activeElement: new Node(),
    createElement: () => new Node(),
    querySelector(s) {
      if (s === '#app') return app;
      if (s === '#sheet') return sheet;
      if (!nodes.has(s)) nodes.set(s, new Node());
      return nodes.get(s);
    },
    querySelectorAll: () => [],
    addEventListener(k, f) { (handlers[k] ||= []).push(f); },
    dispatchEvent(e) { for (const f of handlers[e.type] || []) f(e); }
  };
  body.insertBefore = el => { visible[el.id] = el; };
  const store = { error: initialError, get: k => saved.get(k), set: (k, v) => saved.set(k, v) };
  const env = {
    document, store, navigator: { standalone: true, userAgent: '', wakeLock: {
      request(kind) {
        assert.equal(kind, 'screen');
        return new Promise(resolve => locks.push({
          settle() {
            const l = this.sentinel = {
              released: false, releases: 0,
              addEventListener(k, f) { this.onrelease = f; },
              async release() { this.released = true; this.releases++; this.onrelease?.(); }
            };
            resolve(l); return l;
          }
        }));
      }
    } },
    screen: { width: 400, height: 800 }, innerWidth: 400, innerHeight: 800, addEventListener() {},
    performance: { now: () => 0 },
    Spring: class { constructor() { this.x = 0; } set() {} step() {} to(v, opt) { opt.done?.(); } },
    setTimeout: fn => { timers.set(++timer, fn); return timer; }, clearTimeout: id => timers.delete(id),
    history: { replaceState() {} }, location: { hash: '', pathname: '/', search: '' },
    sessionStorage: { getItem: () => '1' }, window: {}, scrollTo() {},
    PID: 'fixture-player', cleanName: n => n || 'Gast', Host: H => { hostsStarted++; return { H, push() {} }; }, validCode: c => /^\d{6}$/.test(c), born: new Map(), clearFx() {}, calm: { matches: true }, age: () => 100,
    suitIcon: () => '', cardSVG: () => '', cardName: String, backSVG: '', MODES: ['Rosen'], FACTOR: [1],
    canAnnounceTschau: () => false, oneSuit: () => false, sameRank: () => false,
    feuer: () => false, hoseScore: () => 20, celebrate() {}
  };
  const context = vm.createContext(env);
  vm.runInContext(source.replace(/}\s*$/, `
    globalThis.ui = { onView, status, home, click: (a, d = {}) => A[a](d),
      connect(c, code) { client = c; pendingJoin = code; }, own(h) { host = h; } };
  }`), context);
  const flushTimers = () => { for (const [id, f] of [...timers]) { timers.delete(id); f(); } };
  const button = a => assert.match(sheet.innerHTML, new RegExp('data-a="' + a + '"'));
  return { ui: context.ui, app, sheet, store, document, visible, locks, button, flushTimers, hostsStarted: () => hostsStarted };
}
const fixture = (g, phase, host = false) => ({
  g, phase, round: 1, host, code: '123456', online: true, me: 0, seat: 0, turn: -1,
  seats: Array.from({length: 4}, (_, i) => ({name: 'Spieler ' + i, bot: false, off: false})),
  opt: { game: g, mult: false }, hand: [], counts: [0,0,0,0], legal: [], note: '', noteP: -1,
  w: 1, wins: [0,1,0,0], top: 1, stock: 15, under: [], wish: -1, dir: 1,
  winner: 1, match: -1, mult: false, mode: -1, by: 1, fore: -1, table: [], played: [], last: null,
  score: [50,100], rp: [50,100], won: [3,6], weisP: [0,0], stoeckP: [0,0], target: 1000,
  lives: [3,2,3,1], shown: [[1,2,3],[4,5,6],[7,8,9],[10,11,12]], losers: [3], mid: [13,14,15], knock: -1, dealer: 0
});
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const tick = () => new Promise(setImmediate);

test('each guest round/game result has a leave action, cancel restores the result, confirm leaves only the guest', () => {
  for (const [g, phase] of [['schieber','round'],['schieber','game'],['sepp','round'],['hose','round'],['hose','game']]) {
    const h = harness(); let closed = 0;
    h.ui.connect({ close(forget = true) { assert.equal(forget, true); closed++; } }, '123456');
    h.ui.onView(fixture(g, phase)); h.flushTimers();
    h.button('quit'); assert.doesNotMatch(h.sheet.innerHTML, /data-a="next"|data-a="lobby"/);
    h.ui.click('quit'); assert.equal(closed, 0); h.button('cancel-leave');
    h.ui.click('cancel-leave'); h.button('quit');
    h.ui.click('quit'); h.button('leave'); h.ui.click('leave');
    assert.equal(closed, 1); assert.equal(h.app.inert, false);
    assert.match(h.app.innerHTML, /Tisch eröffnen/);
  }
});
test('guest result refreshes on host loss/recovery, can leave offline with saved connection', () => {
  const h = harness(); let abandoned = 0;
  h.ui.connect({ close(forget) { assert.equal(forget, false); abandoned++; } }, '123456');
  h.store.set('client', {code:'123456'});
  h.ui.onView(fixture('sepp','round')); h.flushTimers();
  h.ui.status('none'); assert.match(h.sheet.innerHTML, /Verbindung.*unterbrochen/i); h.button('pause');
  h.ui.status('ok'); assert.doesNotMatch(h.sheet.innerHTML, /Verbindung.*unterbrochen/i);
  h.ui.status('err'); h.button('pause'); h.ui.click('pause');
  assert.equal(abandoned, 1); assert.match(h.app.innerHTML, /Zurück an Tisch 123456/);
});
test('offline guest can return to the start screen from lobby and play without losing the seat', () => {
  for (const g of ['lobby','sepp']) {
    const h = harness(); let abandoned = 0;
    h.store.set('client', {code:'123456'});
    h.ui.connect({close(forget) { assert.equal(forget, false); abandoned++; }}, '123456');
    h.ui.onView(fixture(g,'play')); h.ui.status('wait');
    if (g === 'lobby') {
      assert.match(h.app.innerHTML, /Verbindung.*unterbrochen/i);
      assert.match(h.app.innerHTML, /data-a="pause"/);
    } else {
      h.ui.click('menu'); h.button('pause');
    }
    h.ui.click('pause'); assert.equal(abandoned, 1);
    assert.match(h.app.innerHTML, /Zurück an Tisch 123456/);
  }
});
test('host next round action remains available', () => {
  const h = harness(); let advanced = 0;
  h.ui.own({ next() { advanced++; } });
  h.ui.onView(fixture('hose','game',true)); h.flushTimers();
  h.button('next'); h.ui.click('next'); assert.equal(advanced, 1);
});
test('duplicate wake requests are coalesced and a held lock is released by lobby or home', async () => {
  const h = harness();
  const v = fixture('sepp','round'); v.phase = 'play';
  h.ui.onView(v); h.ui.onView(v); h.document.dispatchEvent({type:'visibilitychange'});
  assert.equal(h.locks.length, 1);
  const l = h.locks[0].settle(); await tick();
  h.document.dispatchEvent({type:'visibilitychange'}); assert.equal(h.locks.length, 1);
  h.ui.onView({...v, g:'lobby'}); await tick(); assert.equal(l.releases, 1);
  h.ui.onView(v); const l2 = h.locks[1].settle(); await tick();
  h.ui.home(); await tick(); assert.equal(l2.releases, 1);
});
test('late wake lock is released after return to home; hidden page never retains it', async () => {
  const h = harness(), v = fixture('sepp','play');
  h.ui.onView(v); assert.equal(h.locks.length, 1, 'first game view requests wake lock'); h.ui.home(); const first = h.locks[0].settle(); await tick();
  assert.equal(first.releases, 1);
  h.ui.onView(v); h.document.hidden = true; h.document.dispatchEvent({type:'visibilitychange'});
  const second = h.locks[1].settle(); await tick(); assert.equal(second.releases, 1);
  h.document.hidden = false; h.document.dispatchEvent({type:'visibilitychange'});
  assert.equal(h.locks.length, 3); const third = h.locks[2].settle(); await tick();
  h.document.hidden = true; h.document.dispatchEvent({type:'visibilitychange'}); await tick();
  assert.equal(third.releases, 1);
});
test('identity mismatch explains changed host; returning home retains prior guest and own game', () => {
  const h = harness(); const own = {S:{g:'sepp'}}; let closed = [];
  h.store.set('client',{code:'123456'}); h.store.set('host',own);
  h.ui.connect({ close: forget => closed.push(forget) }, '123456'); h.ui.status('identity-mismatch');
  assert.match(h.app.innerHTML, /Gastgeber/i); assert.match(h.app.innerHTML, /neue Tischnummer/i);
  assert.match(h.app.innerHTML, /data-a="pause"/);
  h.ui.click('pause'); assert.deepEqual(closed,[false]); assert.equal(h.store.get('client').code,'123456');
  assert.equal(h.store.get('host'),own);
});
test('reset for changed identity requires confirmation and deletes only conflicting connection records', () => {
  const h = harness(), own = {S:{g:'hose'}};
  h.store.set('client',{code:'123456'}); h.store.set('join-attempt',{code:'123456'}); h.store.set('host',own);
  h.ui.connect({close() {}}, '123456'); h.ui.status('identity-mismatch');
  assert.match(h.app.innerHTML, /data-a="forget-guest"/); h.ui.click('forget-guest');
  assert.equal(h.store.get('client').code,'123456'); h.button('cancel-start'); h.ui.click('cancel-start');
  assert.equal(h.store.get('client').code,'123456');
  h.ui.click('forget-guest'); h.button('confirm-start'); h.ui.click('confirm-start');
  assert.equal(h.store.get('client'),null); assert.equal(h.store.get('join-attempt'),null); assert.equal(h.store.get('host'),own);
  assert.equal(h.document.querySelector('#code').value, '123456');
});
test('mutual authentication failure explains rejection and permits safe home navigation', () => {
  const h = harness(); let abandoned;
  h.store.set('client',{code:'222222'});
  h.ui.connect({close: forget => abandoned = forget}, '123456'); h.ui.status('auth-failed');
  assert.match(h.app.innerHTML, /nicht.*bestätigt|nicht.*verifiziert|fehlgeschlagen/i);
  assert.doesNotMatch(h.app.innerHTML, /data-a="forget-guest"/);
  h.ui.click('pause'); assert.equal(abandoned,false); assert.equal(h.store.get('client').code,'222222');
});
test('new own game asks before replacing a malformed saved host record', () => {
  const h = harness(); h.store.invalidKeys = new Set(['host']);
  h.ui.click('solo'); assert.equal(h.hostsStarted(),0);
  h.button('cancel-start'); h.ui.click('cancel-start'); assert.equal(h.hostsStarted(),0);
  h.ui.click('solo'); h.button('confirm-start'); h.ui.click('confirm-start'); assert.equal(h.hostsStarted(),1);
});
test('storage error is visible at startup, updated via event, and cleared on recovery', () => {
  const h = harness('Speicher nicht verfügbar');
  const warning = h.visible['storage-warning']; assert.ok(warning); assert.equal(warning.hidden,false);
  assert.equal(warning.textContent, 'Speicher nicht verfügbar');
  h.store.error = 'Speicher voll'; h.document.dispatchEvent({type:'jass-storage-error'});
  assert.equal(warning.textContent,'Speicher voll'); assert.equal(warning.hidden,false);
  h.store.error = null; h.document.dispatchEvent({type:'jass-storage-error'}); assert.equal(warning.hidden,true);
});
(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log('PASS ' + name); }
    catch (e) { failed++; console.error('FAIL ' + name + '\n' + e.stack); }
  }
  if (failed) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
