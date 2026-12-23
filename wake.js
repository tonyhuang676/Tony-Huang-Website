// Live flow around the page title: a 2D lattice Boltzmann simulation (D2Q9, BGK).
// Fluid enters on the left, the letters are solid walls, and each stroke shows the
// local flow direction. Blue and red mark the two directions of spin.
// data-flow on .stream (or ?flow= in the address) picks the drawing: strokes, lines or smoke.
(async () => {
  const box = document.querySelector('.stream');
  if (!box) return;
  const title = box.querySelector('h1');
  await document.fonts.load('800 100px "Darker Grotesque"', title.textContent);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  box.prepend(canvas);
  const pen = canvas.getContext('2d');

  const CX = [0, 1, 0, -1, 0, 1, -1, -1, 1], CY = [0, 0, 1, 0, -1, 1, 1, -1, -1];
  const W = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36], OPP = [0, 3, 4, 1, 2, 7, 8, 5, 6];
  const U0 = .1, OMEGA = 1 / (3 * .008 + .5);
  let w, h, cell, nx, ny, f, g, solid, ux, uy, near, far, seeds, dye;
  const look = new URLSearchParams(location.search).get('flow') || box.dataset.flow || 'strokes';
  const mouse = { x: -1, y: -1, vx: 0, vy: 0 };

  function setup() {
    // The water reaches past the title block, up behind the top bar and down behind the text below,
    // and fades out on the way, so neither the drawing nor the swirls stop at a visible edge.
    const tall = box.clientHeight, next = box.nextElementSibling, above = document.querySelector('.top')?.offsetHeight || 0;
    const below = Math.round(Math.min(next ? next.offsetHeight : 0, tall * .7)), lead = title.offsetTop, end = above + tall;
    w = box.clientWidth; h = above + tall + below;
    canvas.style.top = -above + 'px'; canvas.style.height = h + 'px';
    const fade = `linear-gradient(rgb(0 0 0/.35),rgb(0 0 0/.4) ${above}px,rgb(0 0 0/.8) ${above + lead}px,#000 ${above + lead * 1.5}px,#000 ${end - tall * .2}px,rgb(0 0 0/.55) ${end - tall * .06}px,rgb(0 0 0/.2) ${end + below * .12}px,rgb(0 0 0/.09) ${end + below * .55}px,transparent)`;
    canvas.style.webkitMaskImage = canvas.style.maskImage = fade;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * dpr; canvas.height = h * dpr;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = Math.max(3, Math.sqrt(w * h / 46000));
    nx = Math.ceil(w / cell); ny = Math.ceil(h / cell);
    const n = nx * ny;
    // Draw the title at grid scale, letter by letter where the browser placed it.
    const m = document.createElement('canvas'); m.width = nx; m.height = ny;
    const c = m.getContext('2d', { willReadFrequently: true }), at = canvas.getBoundingClientRect(), css = getComputedStyle(title);
    c.scale(1 / cell, 1 / cell); c.font = `800 ${css.fontSize} "Darker Grotesque"`;
    const up = c.measureText('H').fontBoundingBoxAscent, range = document.createRange();
    const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) for (let i = 0; i < walk.currentNode.length; i++) {
      range.setStart(walk.currentNode, i); range.setEnd(walk.currentNode, i + 1);
      const r = range.getBoundingClientRect();
      if (r.width) c.fillText(walk.currentNode.data[i], r.left - at.left, r.top - at.top + up);
    }
    const px = c.getImageData(0, 0, nx, ny).data;
    solid = new Uint8Array(n); near = new Uint8Array(n); ux = new Float32Array(n).fill(U0); uy = new Float32Array(n);
    for (let i = 0; i < n; i++) solid[i] = px[i * 4 + 3] > 110 ? 1 : 0;
    for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = y * nx + x;
      if (solid[i]) { ux[i] = 0; continue; }
      for (let k = 1; k < 9; k++) if (solid[i - CX[k] - CY[k] * nx]) near[i] = 1;
    }
    // Distance to the nearest letter, in cells, as a 0 to 1 fade. Flow rubbing along a wall always
    // spins hard; fading it there keeps the edges of the letters clean.
    const d = Float32Array.from(solid, s => s ? 0 : 99), pass = (i, j, c) => { if (d[j] + c < d[i]) d[i] = d[j] + c; };
    for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = y * nx + x; pass(i, i - 1, 1); pass(i, i - nx, 1); pass(i, i - nx - 1, 1.4); pass(i, i - nx + 1, 1.4); }
    for (let y = ny - 2; y > 0; y--) for (let x = nx - 2; x > 0; x--) { const i = y * nx + x; pass(i, i + 1, 1); pass(i, i + nx, 1); pass(i, i + nx + 1, 1.4); pass(i, i + nx - 1, 1.4); }
    const reach = 40 / cell;
    far = d.map((v, i) => { const x = i % nx, y = i / nx | 0, t = Math.min(1, Math.max(0, v * cell - 8) / 40, x / reach, y / reach, (nx - 1 - x) / reach, (ny - 1 - y) / reach); return t * t * (3 - 2 * t); });
    seeds = Array.from({ length: Math.round(w * h / 760) }, () => ({ x: Math.random() * nx, y: Math.random() * ny, age: Math.random() * 160 }));
    dye = [0, 1].map(() => new Float32Array(n));
    f = []; g = [];
    for (let k = 0; k < 9; k++) { const cu = 3 * CX[k] * U0, e = W[k] * (1 + cu + cu * cu / 2 - 1.5 * U0 * U0); f.push(new Float32Array(n).fill(e)); g.push(new Float32Array(n).fill(e)); }
  }

  // The incoming stream sways slowly up and down, which keeps the wake shedding.
  let time = 0;
  function edges() {
    const v = .035 * Math.sin(time / 420) + .015 * Math.sin(time / 173), base = 1 - 1.5 * (U0 * U0 + v * v);
    for (let k = 0; k < 9; k++) {
      const cu = 3 * (CX[k] * U0 + CY[k] * v), e = W[k] * (base + cu + cu * cu / 2), a = f[k];
      for (let y = 0; y < ny; y++) a[y * nx] = e;
      a.fill(e, 0, nx); a.fill(e, (ny - 1) * nx, ny * nx);
    }
  }

  const q = new Float64Array(9);
  function step() {
    if (time++ % 10 === 0) { edges(); [f, g] = [g, f]; edges(); [f, g] = [g, f]; }
    const off = CX.map((c, k) => c + CY[k] * nx), stir = mouse.vx || mouse.vy, reach = Math.max(4, 34 / cell), r2 = reach * reach;
    for (let y = 1; y < ny - 1; y++) for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
      if (solid[i]) continue;
      if (near[i]) for (let k = 0; k < 9; k++) { const s = i - off[k]; q[k] = solid[s] ? f[OPP[k]][i] : f[k][s]; }
      else for (let k = 0; k < 9; k++) q[k] = f[k][i - off[k]];
      const rho = q[0] + q[1] + q[2] + q[3] + q[4] + q[5] + q[6] + q[7] + q[8];
      let u = (q[1] + q[5] + q[8] - q[3] - q[6] - q[7]) / rho, v = (q[2] + q[5] + q[6] - q[4] - q[7] - q[8]) / rho;
      if (stir) { const dx = x - mouse.x, dy = y - mouse.y, d = dx * dx + dy * dy; if (d < r2) { const a = .12 * (1 - d / r2); u += (mouse.vx - u) * a; v += (mouse.vy - v) * a; } }
      const sp = Math.sqrt(u * u + v * v); if (sp > .24) { u *= .24 / sp; v *= .24 / sp; }
      ux[i] = u; uy[i] = v;
      const base = 1 - 1.5 * (u * u + v * v);
      for (let k = 0; k < 9; k++) { const cu = 3 * (CX[k] * u + CY[k] * v); g[k][i] = q[k] + OMEGA * (W[k] * rho * (base + cu + cu * cu / 2) - q[k]); }
    }
    // Outflow on the right copies its neighbour; edges() sets the other three.
    for (let k = 0; k < 9; k++) for (let y = 1, e = 2 * nx - 1; y < ny - 1; y++, e += nx) g[k][e] = g[k][e - 1];
    [f, g] = [g, f];
  }

  const css = getComputedStyle(box), ink = css.getPropertyValue('--ink'), cold = css.getPropertyValue('--cold'), hot = css.getPropertyValue('--hot');
  const spin = i => (uy[i + 1] - uy[i - 1] - ux[i + nx] + ux[i - nx]) / U0 * far[i];
  const cellAt = (x, y) => Math.max(1, Math.min(ny - 2, y | 0)) * nx + Math.max(1, Math.min(nx - 2, x | 0));
  const strokeAll = (styles, paths) => { styles.forEach(([c, lw, a], i) => { pen.strokeStyle = c; pen.lineWidth = lw; pen.globalAlpha = a; pen.stroke(paths[i]); }); pen.globalAlpha = 1; };
  const LEVELS = 5, shades = [[ink, .9, .24]];
  for (const c of [cold, hot]) for (let k = 1; k <= LEVELS; k++) shades.push([c, .9 + .16 * k, .3 + .11 * k]);
  const shadeOf = s => { const k = Math.min(LEVELS, Math.floor(Math.abs(s) / .032)); return k ? (s < 0 ? 0 : LEVELS) + k : 0; };

  const looks = {
    strokes() {
      const gap = w < 700 ? 9 : 12, paths = shades.map(() => new Path2D());
      for (let y = gap / 2; y < h; y += gap) for (let x = gap / 2; x < w; x += gap) {
        const i = cellAt(x / cell, y / cell);
        if (solid[i] || near[i]) continue;
        const u = ux[i] / U0, v = uy[i] / U0, s = Math.sqrt(u * u + v * v), len = gap * .46 * Math.min(1.35, .25 + .75 * s) / (s || 1), p = paths[shadeOf(spin(i))];
        p.moveTo(x - u * len, y - v * len); p.lineTo(x + u * len, y + v * len);
      }
      pen.clearRect(0, 0, w, h); strokeAll(shades, paths);
    },
    // Fine threads: specks carried by the flow, leaving trails that fade.
    lines(moves) {
      pen.globalCompositeOperation = 'destination-out'; pen.globalAlpha = .035; pen.fillRect(0, 0, w, h);
      pen.globalCompositeOperation = 'source-over'; pen.globalAlpha = 1;
      const paths = shades.map(() => new Path2D());
      for (const p of seeds) {
        const i = cellAt(p.x, p.y), x = p.x, y = p.y;
        p.x += ux[i] * moves; p.y += uy[i] * moves;
        if (++p.age > 200 || solid[i] || p.x > nx || p.x < 0 || p.y < 0 || p.y > ny) { p.age = Math.random() * 60; p.x = Math.random() < .5 ? 0 : Math.random() * nx; p.y = Math.random() * ny; continue; }
        const t = paths[shadeOf(spin(i))]; t.moveTo(x * cell, y * cell); t.lineTo(p.x * cell, p.y * cell);
      }
      strokeAll(shades.map(([c, lw, a]) => [c, Math.min(1.1, lw), a * .85]), paths);
    },
    // Smoke: bands of colour released on the left and carried along.
    smoke(moves) {
      const rgb = [[28, 63, 196], [229, 65, 31]], band = Math.max(6, ny / 9), img = looks.img && looks.img.width === nx && looks.img.height === ny ? looks.img : (looks.img = pen.createImageData(nx, ny));
      dye = dye.map((a, k) => {
        const b = new Float32Array(a.length);
        for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
          const i = y * nx + x; if (solid[i]) continue;
          if (x < 3) { const m = (y / band) % 2; b[i] = (m < 1) === (k === 0) ? Math.sin(Math.PI * (m % 1)) ** 2 : 0; continue; }
          const X = Math.max(1, Math.min(nx - 2.01, x - ux[i] * moves)), Y = Math.max(1, Math.min(ny - 2.01, y - uy[i] * moves)), X0 = X | 0, Y0 = Y | 0, s = X - X0, t = Y - Y0, j = Y0 * nx + X0;
          b[i] = ((a[j] * (1 - s) + a[j + 1] * s) * (1 - t) + (a[j + nx] * (1 - s) + a[j + nx + 1] * s) * t) * .9995;
        }
        return b;
      });
      for (let i = 0; i < nx * ny; i++) { const a = dye[0][i], b = dye[1][i], s = a + b || 1; for (let c = 0; c < 3; c++) img.data[i * 4 + c] = (rgb[0][c] * a + rgb[1][c] * b) / s; img.data[i * 4 + 3] = Math.min(1, a + b) * 200; }
      const o = looks.off || (looks.off = document.createElement('canvas')); if (o.width !== nx || o.height !== ny) { o.width = nx; o.height = ny; }
      o.getContext('2d').putImageData(img, 0, 0); pen.clearRect(0, 0, w, h); pen.imageSmoothingQuality = 'high'; pen.drawImage(o, 0, 0, nx * cell, ny * cell);
    }
  };
  const draw = still ? looks.strokes : looks[look] || looks.strokes;

  let seen = true, budget = 8, frame = 0;
  function loop() {
    frame = 0;
    const t = performance.now();
    // Behind the loading screen, use the time to get the wake going.
    if (document.documentElement.classList.contains('hold')) { while (performance.now() - t < 6) step(); return go(); }
    for (let i = 0; i < budget; i++) step();
    draw(budget);
    const took = performance.now() - t;
    if (took > 13 && budget > 2) budget--; else if (took < 8 && budget < 12) budget++;
    mouse.vx *= .85; mouse.vy *= .85;
    if (Math.abs(mouse.vx) + Math.abs(mouse.vy) < .002) mouse.vx = mouse.vy = 0;
    go();
  }
  const go = () => { if (!still && seen && !document.hidden && !frame) frame = requestAnimationFrame(loop); };
  function start() {
    setup();
    // With reduced motion the flow is worked out in short bursts, then shown as a still picture.
    if (still) { let left = 60; const id = setup.id = Math.random(); const burst = () => { if (id !== setup.id) return; for (let i = 0; i < 50; i++) step(); if (--left) setTimeout(burst); else draw(); }; draw(); burst(); }
    else go();
  }
  start();
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; go(); }).observe(canvas);
  document.addEventListener('visibilitychange', go);
  let wait, size = w + 'x' + h;
  addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { const s = box.clientWidth + 'x' + box.clientHeight; if (s !== size) { size = s; start(); } }, 200); });
  let last;
  addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) { last = null; return; }
    const x = (e.clientX - r.left) / cell, y = (e.clientY - r.top) / cell;
    if (last) { const lim = v => Math.max(-.22, Math.min(.22, v)); mouse.vx = lim((x - last[0]) * .05); mouse.vy = lim((y - last[1]) * .05); }
    mouse.x = x; mouse.y = y; last = [x, y];
  });
  document.documentElement.addEventListener('pointerleave', () => { last = null; });
  box.wake = () => ({ nx, ny, bad: ux.some(v => !isFinite(v)), top: ux.reduce((a, v) => Math.max(a, Math.abs(v)), 0), budget });
})();
