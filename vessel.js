// Narrow-the-vessel demo on the aortic page: a 2D lattice Boltzmann channel (D2Q9, BGK)
// with uniform inflow, a pressure outlet and no-slip walls. Colour is speed.
(() => {
  const fig = document.querySelector('.try');
  if (!fig) return;
  const canvas = fig.querySelector('canvas'), slider = fig.querySelector('input'), says = fig.querySelector('output');
  const pen = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1], CY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
  const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36], OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
  const U0 = .045, OMEGA = 1 / (3 * .012 + .5), TOP = 4, ny = 66, mid = (ny - 1) / 2, R = 30;
  let nx, f, g, solid, ux, uy, cut = 0, w, h, dots, off, small, image;

  const eq = (k, rho, u, v) => { const cu = 3 * (CX[k] * u + CY[k] * v); return W[k] * rho * (1 + cu + cu * cu / 2 - 1.5 * (u * u + v * v)); };
  const half = x => { const d = Math.abs(x - nx * .36) / (nx * .11); return R * (1 - (d < 1 ? cut * (1 + Math.cos(Math.PI * d)) / 2 : 0)); };

  function setup() {
    w = canvas.clientWidth; h = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr; pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    nx = Math.round(ny * w / h);
    const n = nx * ny;
    off = CX.map((c, k) => c + CY[k] * nx);
    ux = new Float32Array(n).fill(U0); uy = new Float32Array(n); solid = new Uint8Array(n);
    f = CX.map((_, k) => new Float32Array(n).fill(eq(k, 1, U0, 0))); g = f.map(a => a.slice());
    small = document.createElement('canvas'); small.width = nx; small.height = ny; image = small.getContext('2d').createImageData(nx, ny);
    dots = Array.from({ length: w < 600 ? 70 : 150 }, () => ({ x: Math.random() * nx, s: Math.random() * 1.84 - .92 }));
    dots.forEach(d => { d.y = mid + d.s * R; });
    shape();
  }
  function shape() {
    for (let x = 0; x < nx; x++) { const r = half(x); for (let y = 0; y < ny; y++) {
      const i = y * nx + x, now = Math.abs(y - mid) > r ? 1 : 0;
      if (now !== solid[i]) { for (let k = 0; k < 9; k++) f[k][i] = g[k][i] = W[k]; ux[i] = uy[i] = 0; }
      solid[i] = now;
    } }
  }
  const q = new Float64Array(9);
  function step() {
    for (let y = 1; y < ny - 1; y++) for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
      if (solid[i]) continue;
      for (let k = 0; k < 9; k++) { const s = i - off[k]; q[k] = solid[s] ? f[OPP[k]][i] : f[k][s]; }
      const rho = q[0] + q[1] + q[2] + q[3] + q[4] + q[5] + q[6] + q[7] + q[8];
      const u = (q[1] + q[5] + q[8] - q[3] - q[6] - q[7]) / rho, v = (q[2] + q[5] + q[6] - q[4] - q[7] - q[8]) / rho;
      ux[i] = u; uy[i] = v;
      const base = 1 - 1.5 * (u * u + v * v);
      for (let k = 0; k < 9; k++) { const cu = 3 * (CX[k] * u + CY[k] * v); g[k][i] = q[k] + OMEGA * (W[k] * rho * (base + cu + cu * cu / 2) - q[k]); }
      if (x === 1) for (let k = 0; k < 9; k++) g[k][i - 1] = eq(k, rho, U0, 0);
      if (x === nx - 2) { for (let k = 0; k < 9; k++) g[k][i + 1] = eq(k, 1, u, v); ux[i + 1] = u; uy[i + 1] = v; }
    }
    [f, g] = [g, f];
  }

  const stops = [[24, 38, 140], [40, 110, 210], [80, 185, 200], [120, 190, 90], [240, 215, 70], [235, 120, 40], [170, 25, 25]];
  const table = Array.from({ length: 256 }, (_, i) => { const t = i / 255 * (stops.length - 1), a = Math.min(stops.length - 2, t | 0); return stops[a].map((c, j) => c + (stops[a + 1][j] - c) * (t - a)); });
  let shown = 1;
  function draw(moves) {
    const d = image.data; let fast = 0;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const i = y * nx + x; let j = i;
      if (solid[i]) j = Math.round(mid + Math.sign(y - mid) * Math.floor(half(x) - .5)) * nx + x; // colour runs under the wall edge
      const s = Math.sqrt(ux[j] * ux[j] + uy[j] * uy[j]) / U0, c = table[Math.min(255, s / TOP * 255 | 0)];
      if (!solid[i] && s > fast) fast = s;
      d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
    }
    small.getContext('2d').putImageData(image, 0, 0);
    const k = w / (nx - 1), Y = y => h / 2 + (y - mid) * h / ny;
    pen.clearRect(0, 0, w, h); pen.save();
    const wall = side => { for (let x = 0; x < nx; x++) pen.lineTo(x * k, Y(mid + side * half(x))); };
    pen.beginPath(); wall(-1); for (let x = nx - 1; x >= 0; x--) pen.lineTo(x * k, Y(mid + half(x))); pen.closePath(); pen.clip();
    pen.imageSmoothingEnabled = true; pen.drawImage(small, 0, 0, w, h);
    pen.strokeStyle = 'rgb(255 255 255/.85)'; pen.lineWidth = 1.6; pen.lineCap = 'round'; pen.beginPath();
    for (const p of dots) {
      const at = () => (Math.max(0, Math.min(ny - 1, Math.round(p.y))) * nx + Math.max(0, Math.min(nx - 1, Math.round(p.x))));
      let i = at(); const u = ux[i], v = uy[i];
      if (moves) { p.x += u * moves; p.y += v * moves; p.age = (p.age || 0) + 1; }
      i = at();
      if (p.x > nx - 1 || p.x < 0 || solid[i] || p.age > 900) { p.x = p.age > 900 ? Math.random() * nx : 0; p.s = Math.random() * 1.84 - .92; p.y = mid + p.s * half(p.x); p.age = 0; continue; }
      pen.moveTo(p.x * k, Y(p.y)); pen.lineTo((p.x - u * 55) * k, Y(p.y - v * 55));
    }
    pen.stroke(); pen.restore();
    pen.strokeStyle = '#15171c'; pen.lineWidth = 2.5; for (const s of [-1, 1]) { pen.beginPath(); wall(s); pen.stroke(); }
    shown += (fast - shown) * (moves ? .08 : 1);
    const text = `Fastest flow: ${shown.toFixed(1)}× the inlet speed`;
    if (says.textContent !== text) says.textContent = text;
  }

  let seen = false, frame = 0, budget = 8, job = 0;
  function loop() {
    frame = 0; const t = performance.now();
    for (let i = 0; i < budget; i++) step();
    draw(budget);
    const took = performance.now() - t; if (took > 13 && budget > 3) budget--; else if (took < 8 && budget < 14) budget++;
    go();
  }
  const go = () => { if (!still && seen && !document.hidden && !frame) frame = requestAnimationFrame(loop); };
  // Reduced motion: work out the settled flow in the background, then show one still picture.
  function settle() { const id = ++job; let left = 70; const burst = () => { if (id !== job) return; for (let i = 0; i < 60; i++) step(); if (--left) setTimeout(burst); else draw(0); }; burst(); }
  function change() {
    cut = slider.value / 100; slider.setAttribute('aria-valuetext', `${slider.value}% narrower`);
    fig.querySelector('b').textContent = `${slider.value}%`;
    shape(); if (still) { draw(0); settle(); }
  }
  setup(); change();
  slider.addEventListener('input', change);
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; go(); }).observe(canvas);
  document.addEventListener('visibilitychange', go);
  let wait, last = canvas.clientWidth;
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (canvas.clientWidth !== last) { last = canvas.clientWidth; setup(); change(); } }, 200); });
  fig.state = () => ({ nx, shown: +shown.toFixed(2), bad: ux.some(v => !isFinite(v)), top: Math.max(...ux), budget });
})();
