/* Bewegung: Federn statt fester Animationen. Sie starten immer beim aktuellen Wert, übernehmen Tempo und sind jederzeit umlenkbar. */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const springs = new Set(); let springRaf = 0, springT = 0;
function springLoop(t) {
  let dt = Math.min(.034, (t - springT) / 1000 || .016); springT = t;
  for (const s of [...springs]) {
    const w = 2 * Math.PI / s.resp, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) { s.vel += (-w * w * (s.x - s.goal) - 2 * s.damp * w * s.vel) * h; s.x += s.vel * h; }
    const end = Math.abs(s.x - s.goal) < s.eps && Math.abs(s.vel) < s.eps * 20;
    if (end) { s.x = s.goal; s.vel = 0; springs.delete(s); }
    s.step(s.x); if (end && s.done) { const d = s.done; s.done = null; d(); }
  }
  springRaf = springs.size ? requestAnimationFrame(springLoop) : 0;
}
class Spring {
  constructor(x, step, eps = .4) { Object.assign(this, { x, goal: x, vel: 0, step, eps, damp: 1, resp: .35, done: null }); }
  set(x) { springs.delete(this); this.x = this.goal = x; this.vel = 0; this.done = null; this.step(x); }
  to(goal, { damp = 1, resp = .35, vel, done } = {}) {
    Object.assign(this, { goal, damp, resp, done: done || null }); if (vel !== undefined) this.vel = vel;
    if (calm.matches) { this.vel = 0; this.x = goal; }
    springs.add(this); if (!springRaf) { springT = performance.now(); springRaf = requestAnimationFrame(springLoop); }
  }
  stop() { springs.delete(this); this.done = null; this.vel = 0; }
}
const project = (v, d = .99) => v / 1000 * d / (1 - d);                       // wohin der Schwung trägt
const rubber = (o, dim, c = .55) => o * dim * c / (dim + c * Math.abs(o));     // weicher Widerstand
function tracker(e) {                                                          // Tempo der letzten 80 ms
  const h = []; const add = e => { h.push([e.clientX, e.clientY, performance.now()]); if (h.length > 12) h.shift(); }; add(e);
  return { add, vel() { const now = performance.now(), r = h.filter(p => now - p[2] < 80); if (r.length < 2) return [0, 0]; const a = r[0], b = r[r.length - 1], dt = Math.max(8, b[2] - a[2]) / 1000; return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt]; } };
}

/* Die Karte in der Luft: schwebt über allem, unabhängig vom Neuzeichnen des Tisches */
class Flyer {
  constructor(c, rect, html) {
    this.c = c; this.w = rect.width; this.h = rect.width * 1.56; this.mode = 'drag';
    const e = this.el = document.createElement('div'); e.className = 'flyer'; e.style.width = this.w + 'px'; e.innerHTML = html; document.body.append(e);
    const draw = () => { e.style.transform = `translate3d(${this.x.x - this.w / 2}px,${this.y.x - this.h / 2}px,0) rotate(${this.r.x}deg) scale(${this.s.x})`; };
    this.x = new Spring(rect.left + rect.width / 2, draw); this.y = new Spring(rect.top + rect.height / 2, draw);
    this.s = new Spring(1, draw, .003); this.r = new Spring(0, draw, .1); draw();
  }
  grab() { for (const s of [this.x, this.y, this.r]) s.stop(); this.mode = 'drag'; this.s.to(1.06, { resp: .25 }); }
  go(x, y, scale, rot, opt = {}) {
    let left = 2; const done = () => { if (!--left && opt.done) opt.done(); };
    this.x.to(x, { ...opt, vel: opt.vx, done }); this.y.to(y, { ...opt, vel: opt.vy, done }); this.s.to(scale, { resp: .35 }); this.r.to(rot, { damp: .8, resp: .4 });
  }
  kill() { for (const s of [this.x, this.y, this.s, this.r]) s.stop(); clearTimeout(this.timer); this.el.remove(); }
}

/* ---------- Auftritte: laufen weiter, auch wenn der Tisch neu gezeichnet wird ---------- */
const born = new Map();                                                        // Schlüssel -> Startzeit
const age = key => born.has(key) ? performance.now() - born.get(key) : null;
function play(el, key, frames, { duration, delay = 0, easing = 'cubic-bezier(.2,.9,.25,1)' }) {
  const a = age(key); if (a === null || !el) return;
  if (calm.matches || a >= delay + duration) return;
  el.animate(frames, { duration, delay: delay - a, easing, fill: 'backwards' });
}
const middle = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

/* Ebene über allem: fliegende Kopien, unabhängig vom Spieltisch darunter */
const fx = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fx' }));
fx.setAttribute('aria-hidden', 'true');
function ghost(html, w, frames, opt) {
  const e = document.createElement('div'); e.className = 'ghost-card'; e.style.width = w + 'px'; e.style.height = w * 1.56 + 'px'; e.innerHTML = html; fx.append(e);
  const a = e.animate(frames, { fill: 'both', ...opt }); a.onfinish = a.oncancel = () => e.remove(); return e;
}
const at = (x, y, w, rot = 0, s = 1, sx = 1) => `translate(${x - w / 2}px,${y - w * .78}px) rotate(${rot}deg) scale(${s * sx},${s})`;

/* Stich einziehen: zusammenschieben, umdrehen, zum Gewinner */
function collectTrick(cards, to, back) {
  if (calm.matches || !cards.length) return;
  const cx = cards.reduce((a, c) => a + c.x, 0) / cards.length, cy = cards.reduce((a, c) => a + c.y, 0) / cards.length;
  const px = cx + (to[0] - cx) * .18, py = cy + (to[1] - cy) * .18, duration = 720;
  cards.forEach((c, k) => {
    const tilt = k * 5 - 8;
    const e = ghost(c.html + `<i class="back">${back}</i>`, c.w, [
      { transform: at(c.x, c.y, c.w, c.a), opacity: 1 },
      { transform: at(px, py, c.w, tilt, .92), opacity: 1, offset: .38 },
      { transform: at(px, py, c.w, tilt, .92, .04), opacity: 1, offset: .5 },
      { transform: at(px, py, c.w, tilt, .9), opacity: 1, offset: .62 },
      { transform: at(to[0], to[1], c.w, 0, .3), opacity: 0 }], { duration, easing: 'ease-in-out' });
    e.querySelector('.back').animate([{ opacity: 0 }, { opacity: 0, offset: .5 }, { opacity: 1, offset: .5 }, { opacity: 1 }], { duration, fill: 'both', easing: 'ease-in-out' });
  });
}

/* Karten vom Stapel zum Spieler */
function dealTo(from, to, n, w, back) {
  if (calm.matches) return;
  for (let k = 0; k < Math.min(n, 6); k++) ghost(back, w, [
    { transform: at(from[0], from[1], w), opacity: 1 },
    { opacity: 1, offset: .75 },
    { transform: at(to[0], to[1], w, 12 - k * 5, .55), opacity: 0 }], { duration: 440, delay: k * 90, easing: 'cubic-bezier(.3,.7,.3,1)' });
}

/* Trumpfansage: gross in der Mitte, danach wandert sie dorthin, wo sie stehen bleibt */
function announce(html, from, to) {
  if (calm.matches) return;
  fx.querySelector('.reveal')?.remove();
  const e = document.createElement('div'); e.className = 'reveal'; e.innerHTML = html; fx.append(e);
  const t = (x, y, s) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${s})`;
  const a = e.animate([
    { transform: t(...from, .55), opacity: 0 },
    { transform: t(...from, 1.05), opacity: 1, offset: .14 },
    { transform: t(...from, 1), opacity: 1, offset: .22 },
    { transform: t(...from, 1), opacity: 1, offset: .76, easing: 'cubic-bezier(.5,0,.3,1)' },
    { transform: t(...to, .2), opacity: 0 }], { duration: 1600, fill: 'both' });
  a.onfinish = a.oncancel = () => e.remove();
}

/* Sieg: die vier Jassfarben regnen kurz über den Tisch */
function celebrate(pips) {
  if (calm.matches) return;
  for (let k = 0; k < 28; k++) {
    const e = document.createElement('div'); e.className = 'confetti'; e.innerHTML = pips[k % pips.length]; fx.append(e);
    const x = Math.random() * innerWidth, drift = (Math.random() - .5) * 140, spin = (Math.random() - .5) * 540;
    const a = e.animate([
      { transform: `translate(${x}px,-40px) rotate(0)`, opacity: 1 },
      { opacity: 1, offset: .8 },
      { transform: `translate(${x + drift}px,${innerHeight * (.7 + Math.random() * .35)}px) rotate(${spin}deg)`, opacity: 0 }],
      { duration: 1700 + Math.random() * 900, delay: Math.random() * 500, easing: 'cubic-bezier(.25,.4,.6,1)', fill: 'both' });
    a.onfinish = a.oncancel = () => e.remove();
  }
}
const clearFx = () => fx.replaceChildren();
