// Loading screen and divider lines, both simply supported beams (Euler-Bernoulli).
// A point load at a gives mode n the weight sin(n*pi*a)/n^4, and mode n rings at n^2 times the first.
(() => {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 9, sag = (a, d) => { // mode sizes for a beam pushed down by d at position a (0 to 1)
    const c = []; let at = 0;
    for (let n = 1; n <= N; n++) { const s = Math.sin(n * Math.PI * a); c.push(s / n ** 4); at += s * s / n ** 4; }
    return c.map(v => v * d / at);
  };
  const ring = (c, t, hz) => c.map((v, i) => v * Math.cos(2 * Math.PI * hz * (i + 1) ** 2 * t) * Math.exp(-3.2 * (i + 1) ** 1.5 * t));
  const line = (c, w, y0 = 0) => { let d = ''; for (let i = 0; i <= 60; i++) { let y = y0; for (let n = 0; n < N; n++) y += c[n] * Math.sin((n + 1) * Math.PI * i / 60); d += `${i ? 'L' : 'M'}${(i / 60 * w).toFixed(1)},${y.toFixed(2)}`; } return d; };

  // Loading screen: the number is the load. index.html decides when it shows.
  const loader = document.querySelector('.loader');
  if (loader && loader.dataset.load !== 'cad' && root.classList.contains('loading')) {
    const bone = loader.dataset.load === 'femur';
    // Femur from the front, lying on its side: head and neck at the left, condyles at the right.
    const femur = [[62, -13], [48, -20], [39, -30], [35, -43], [23, -50], [9, -46], [2, -34], [5, -21], [16, -13], [13, -6], [3, 0], [0, 11], [8, 21], [26, 22], [46, 17], [72, 12], [120, 10], [180, 9.5], [235, 10.5], [275, 14], [303, 23], [326, 31], [347, 30], [358, 20], [358, 8], [349, 1], [359, -7], [361, -20], [350, -32], [328, -34], [305, -26], [276, -15], [235, -10.5], [180, -9.5], [125, -10.5], [92, -13], [80, -18], [71, -17]];
    const from = bone ? 78 : 0, to = bone ? 282 : 360, span = to - from, drop = bone ? 24 : 34, seat = bone ? 11 : 0;
    // Past the supports a bone carries no load, so it just tilts with the slope there.
    const bend = (c, x) => {
      const s = (x - from) / span, e = Math.max(0, Math.min(1, s)); let y = 0, k = 0;
      c.forEach((v, i) => { const m = (i + 1) * Math.PI; y += v * Math.sin(m * e); k += v * m * Math.cos(m * e); });
      return [y + k * (s - e), k / span];
    };
    const pose = c => {
      if (!bone) return line(c, 360);
      const p = femur.map(([x, y]) => { const [w, k] = bend(c, x); return [x - y * k, y + w]; }), n = p.length, r = v => v.toFixed(1);
      let d = `M${r(p[0][0])},${r(p[0][1])}`;
      for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], q = p[(i + 1) % n], z = p[(i + 2) % n]; d += `C${r(b[0] + (q[0] - a[0]) / 6)},${r(b[1] + (q[1] - a[1]) / 6)} ${r(q[0] - (z[0] - b[0]) / 6)},${r(q[1] - (z[1] - b[1]) / 6)} ${r(q[0])},${r(q[1])}`; }
      return d + 'Z';
    };
    loader.querySelector('.left').setAttribute('transform', `translate(${from} ${seat})`);
    loader.querySelector('.right').setAttribute('transform', `translate(${to} ${seat})`);
    const beam = loader.querySelector('.bar'), num = loader.querySelector('text'), t0 = performance.now(), HOLD = 1200;
    let ready = document.readyState === 'complete', free = 0;
    addEventListener('load', () => { ready = true; });
    const tick = now => {
      const t = now - t0;
      if (!free) {
        const p = Math.min(t / HOLD, ready || t > 2800 ? 1 : .92), e = p * p * (3 - 2 * p);
        beam.setAttribute('d', pose(sag(.5, drop * e)));
        num.setAttribute('y', drop * e - 12 - seat); num.textContent = Math.round(p * 100);
        if (p === 1) { free = now; loader.classList.add('lift'); root.classList.remove('hold'); }
      } else {
        const c = ring(sag(.5, drop), (now - free) / 1000, 3.4);
        beam.setAttribute('d', pose(c));
        num.setAttribute('y', c.reduce((y, v, i) => y + v * Math.sin((i + 1) * Math.PI / 2), 0) - 12 - seat);
        if (now - free > 900) { root.classList.remove('loading'); loader.remove(); return; }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // Divider lines: the cursor pushes a line until it slips off, then the line rings.
  if (calm) return;
  const NS = 'http://www.w3.org/2000/svg', MAX = 22, lines = [];
  const add = host => {
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'beam'); svg.setAttribute('aria-hidden', 'true'); svg.append(path); host.append(svg);
    const l = { svg, path, width: 0 }; lines.push(l); rest(l);
  };
  const rest = l => { l.width = l.svg.clientWidth || l.width; l.path.setAttribute('d', `M0,0H${l.width}`); l.svg.classList.remove('on'); l.free = 0; };
  document.querySelectorAll('summary').forEach(add);
  document.querySelectorAll('details:last-of-type').forEach(d => { const end = document.createElement('div'); end.className = 'end'; d.after(end); add(end); });
  if (!lines.length) return;
  root.classList.add('beams');
  lines.forEach(rest);
  addEventListener('resize', () => lines.forEach(rest));

  let frame = 0;
  const run = now => {
    frame = 0; let busy = false;
    for (const l of lines) if (l.free) {
      const t = (now - l.free) / 1000;
      if (t > 1.3) rest(l); else { busy = true; l.path.setAttribute('d', line(ring(l.modes, Math.max(0, t), 4.2), l.width)); }
    }
    if (busy) frame = requestAnimationFrame(run);
  };
  const push = (l, a, d) => { l.free = 0; l.modes = sag(a, d); l.svg.classList.add('on'); l.path.setAttribute('d', line(l.modes, l.width)); };
  const let_go = l => { l.held = false; l.free = performance.now(); if (!frame) frame = requestAnimationFrame(run); };
  let was = null;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    for (const l of lines) {
      const r = l.svg.getBoundingClientRect(), a = (e.clientX - r.left) / l.width, d = e.clientY - r.top, before = was === null ? d : was - r.top;
      const inside = a > .02 && a < .98;
      if (l.held) { if (!inside || Math.abs(d) > MAX || d * l.side < -3) let_go(l); else push(l, a, d); }
      else if (inside && before * d <= 0 && before !== d) {
        l.side = Math.sign(d - before);
        if (Math.abs(d) <= MAX) { l.held = true; push(l, a, d); } else { push(l, a, l.side * MAX); let_go(l); }
      }
    }
    was = e.clientY;
  }, { passive: true });
  addEventListener('scroll', () => { was = null; lines.forEach(l => { if (l.held) let_go(l); }); }, { passive: true });
  // On a phone, tapping near a line plucks it.
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    for (const l of lines) { const r = l.svg.getBoundingClientRect(), a = (e.clientX - r.left) / l.width; if (a > .02 && a < .98 && Math.abs(e.clientY - r.top) < 26) { push(l, a, 12); let_go(l); } }
  }, { passive: true });
})();
