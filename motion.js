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
