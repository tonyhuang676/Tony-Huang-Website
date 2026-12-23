// CAD loading screen: sketch the page, extrude it, then turn to face the front, where
// the drawing lines up with the real page underneath. The page holds still until it is done;
// a click or a key press plays the rest faster.
(async () => {
  const root = document.documentElement, loader = document.querySelector('.loader[data-load=cad]');
  if (!loader || !root.classList.contains('loading')) return;
  const title = document.querySelector('.stream h1');
  await Promise.race([document.fonts.load('800 100px "Darker Grotesque"', title.textContent), new Promise(r => setTimeout(r, 1200))]);
  const top = scrollY, block = e => { if (e.cancelable) e.preventDefault(); };
  const keys = e => { if ([' ', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) e.preventDefault(); speed = 3; };
  const click = () => { speed = 3; };
  let speed = 1;
  addEventListener('wheel', block, { passive: false }); addEventListener('touchmove', block, { passive: false });
  addEventListener('keydown', keys); addEventListener('pointerdown', click);
  const finish = () => {
    removeEventListener('wheel', block); removeEventListener('touchmove', block); removeEventListener('keydown', keys); removeEventListener('pointerdown', click);
    root.classList.remove('loading', 'hold', 'reveal'); loader.remove(); history.scrollRestoration = 'auto';
  };
  if (title.getBoundingClientRect().bottom < 80) return finish(); // refreshed part-way down the page

  // FULL is taller than the screen on phones, to reach behind the browser's bottom bar.
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d'), W = innerWidth, H = innerHeight, FULL = Math.max(H, loader.offsetHeight), dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = FULL * dpr; loader.replaceChildren(canvas);

  // Letters and blocks, measured from the page itself.
  const css = getComputedStyle(title), font = `800 ${css.fontSize} "Darker Grotesque"`, letters = [], range = document.createRange();
  pen.font = font;
  const up = pen.measureText('H').fontBoundingBoxAscent, walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) for (let i = 0; i < walk.currentNode.length; i++) {
    range.setStart(walk.currentNode, i); range.setEnd(walk.currentNode, i + 1);
    const r = range.getBoundingClientRect(), ch = walk.currentNode.data[i], m = pen.measureText(ch);
    if (r.width && ch.trim()) letters.push({ ch, x: r.left, y: r.top + up, l: r.left - m.actualBoundingBoxLeft, r: r.left + m.actualBoundingBoxRight, t: r.top + up - m.actualBoundingBoxAscent, b: r.top + up + m.actualBoundingBoxDescent });
  }
  const blocks = [...document.querySelectorAll('.top .name, .top nav a, .statement, .say .lead, .actions a')].map(e => e.getBoundingClientRect()).filter(r => r.width && r.top < H).map(r => [r.left, r.top, r.width, r.height]);
  const box = { l: Math.min(...letters.map(a => a.l)), r: Math.max(...letters.map(a => a.r)), t: Math.min(...letters.map(a => a.t)), b: Math.max(...letters.map(a => a.b)) };

  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, part = (t, a, b) => ease((t - a) / (b - a));
  const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})`;
  const PAGE = [236, 238, 240], INK = [21, 23, 28], STEEL = [214, 219, 225], SIDE = [138, 147, 160], BLUE = [28, 63, 196], HOT = 'rgb(229 65 31)';
  const cx = W / 2, cy = H / 2, small = W < 700, DEEP = Math.min(130, W * .13), LINE = small ? 1.2 : 1.6;
  const T = { sketch: 1000, out: 1150, up: 1850, back: 2050, face: 2650, end: 2950 };

  let yaw = 0, pitch = 0, scale = 1;
  // Parallel projection, as CAD uses: every plane of constant depth is a flat, slanted copy.
  const plane = z => {
    const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch), k = dpr * scale;
    pen.setTransform(k * a, k * b * d, 0, k * c, dpr * cx + k * (-cx * a + z * b), dpr * cy + k * (-cx * b * d - cy * c - z * a * d));
  };
  const each = (fn) => letters.forEach(l => fn(l.ch, l.x, l.y));
  const arrow = (x, y, dx, dy) => { const s = small ? 6 : 9; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + dx * s - dy * s * .35, y + dy * s + dx * s * .35); pen.lineTo(x + dx * s + dy * s * .35, y + dy * s - dx * s * .35); pen.fill(); };

  function draw(t) {
    const s = t / T.sketch, turn = part(t, T.sketch, T.up) - part(t, T.back, T.face), rise = part(t, T.out, T.up), sink = part(t, T.back, T.face), clear = part(t, T.face - 120, T.end);
    const deep = DEEP * rise * (1 - sink), defined = part(t, 800, T.sketch);
    yaw = -.5 * turn; pitch = -.42 * turn; scale = 1 - (small ? .2 : .24) * turn;
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.globalAlpha = 1 - clear; pen.fillStyle = mix(PAGE, PAGE, 0); pen.fillRect(0, 0, canvas.width, canvas.height);

    // Sketch plane
    plane(0); pen.globalAlpha = (1 - sink) * .5 * part(t, 0, 250); pen.strokeStyle = 'rgb(21 23 28/.16)'; pen.lineWidth = 1; pen.beginPath();
    const g = small ? 30 : 48; for (let x = cx % g; x <= W; x += g) { pen.moveTo(x, 0); pen.lineTo(x, FULL); } for (let y = cy % g; y <= FULL; y += g) { pen.moveTo(0, y); pen.lineTo(W, y); }
    pen.rect(0, 0, W, FULL); pen.stroke();

    // Extruded sides: slices from the back to the front
    pen.font = font; pen.lineJoin = 'round';
    const slices = Math.ceil(deep / 2), shade = mix(SIDE, INK, sink * .6);
    if (deep > .5) for (let i = 0; i <= slices; i++) {
      const z = deep * i / slices; plane(z); pen.globalAlpha = 1; pen.fillStyle = i ? shade : mix(INK, INK, 0);
      each((c, x, y) => pen.fillText(c, x, y));
      if (z <= deep * .35) { pen.globalAlpha = 1 - sink; blocks.forEach(b => pen.fillRect(...b)); }
    }
    // Front faces
    if (deep > .5) { plane(deep * .35); pen.globalAlpha = 1 - sink; pen.fillStyle = mix(STEEL, STEEL, 0); pen.strokeStyle = mix(INK, INK, 0); pen.lineWidth = LINE; blocks.forEach(b => { pen.fillRect(...b); pen.strokeRect(...b); }); }
    plane(deep);

    // Sketch lines: blue while being drawn, black once fully defined
    pen.strokeStyle = mix(BLUE, INK, defined); pen.globalAlpha = 1; pen.lineWidth = LINE * 2;
    const run = parseFloat(css.fontSize) * 5;
    letters.forEach((l, i) => { const p = part(s, i * .05, i * .05 + .55); if (p > 0) { pen.setLineDash([run * p, run]); pen.strokeText(l.ch, l.x, l.y); } });
    // Filling the letters afterwards hides the inner half of each line, and with it the places
    // where the font's own shapes overlap, so every letter keeps one clean outline.
    pen.setLineDash([]); pen.fillStyle = rise ? mix(PAGE.map((v, i) => v + (STEEL[i] - v) * Math.min(1, rise * 5)), INK, part(t, T.back + 150, T.face)) : mix(PAGE, PAGE, 0);
    letters.forEach((l, i) => { if (s > i * .05) pen.fillText(l.ch, l.x, l.y); });
    pen.lineWidth = LINE;
    if (!rise) blocks.forEach(([x, y, w, h], i) => { const p = part(s, .25 + i * .03, .65 + i * .03), len = 2 * (w + h); if (p > 0) { pen.setLineDash([len * p, len]); pen.strokeRect(x, y, w, h); } });
    pen.setLineDash([]);

    // Dimensions: the real size of the name on this screen, in pixels
    const dim = part(t, 620, 820) * (1 - part(t, T.sketch, T.out + 150));
    if (dim > 0) {
      plane(0); pen.globalAlpha = dim; pen.strokeStyle = pen.fillStyle = HOT; pen.lineWidth = 1.2; pen.beginPath();
      const y = box.t - (small ? 14 : 24), x = Math.min(W - 26, box.r + (small ? 14 : 30));
      pen.moveTo(box.l, y); pen.lineTo(box.r, y); pen.moveTo(box.l, box.t - 4); pen.lineTo(box.l, y - 6); pen.moveTo(box.r, box.t - 4); pen.lineTo(box.r, y - 6);
      pen.moveTo(x, box.t); pen.lineTo(x, box.b); pen.moveTo(box.r + 4, box.t); pen.lineTo(x + 6, box.t); pen.moveTo(box.r + 4, box.b); pen.lineTo(x + 6, box.b); pen.stroke();
      arrow(box.l, y, 1, 0); arrow(box.r, y, -1, 0); arrow(x, box.t, 0, 1); arrow(x, box.b, 0, -1);
      pen.font = `500 ${small ? 12 : 15}px Inter, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle';
      const tag = (n, a, b) => { const w = pen.measureText(n).width + 12; pen.fillStyle = mix(PAGE, PAGE, 0); pen.fillRect(a - w / 2, b - 10, w, 20); pen.fillStyle = HOT; pen.fillText(n, a, b); };
      tag(Math.round(box.r - box.l), (box.l + box.r) / 2, y); tag(Math.round(box.b - box.t), x, (box.t + box.b) / 2);
      pen.textAlign = 'left'; pen.textBaseline = 'alphabetic';
    }

    // View triad and the current feature, bottom left
    pen.setTransform(dpr, 0, 0, dpr, 0, 0); pen.globalAlpha = 1 - sink;
    const ox = small ? 34 : 64, oy = H - (small ? 40 : 56), L = small ? 22 : 32, a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pitch), d = Math.sin(pitch);
    [[a, b * d, HOT], [0, -c, 'rgb(40 140 70)'], [b, -a * d, mix(BLUE, BLUE, 0)]].forEach(([x, y, col]) => { pen.strokeStyle = col; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(ox, oy); pen.lineTo(ox + x * L, oy + y * L); pen.stroke(); });
    pen.font = `500 ${small ? 13 : 15}px Inter, sans-serif`; const label = t < T.sketch ? 'Sketch1' : 'Extrude1';
    pen.fillStyle = mix(PAGE, PAGE, 0); pen.fillRect(ox + L + 8, oy - 14, pen.measureText(label).width + 16, 26);
    pen.fillStyle = mix(INK, INK, 0); pen.fillText(label, ox + L + 16, oy + 4);
  }

  let t = 0, before = performance.now(), freed = false;
  const tick = now => {
    // Counting frame by frame means a slow moment pauses the drawing instead of making it jump.
    t += Math.min(40, Math.max(0, now - before)) * speed; before = now;
    if (t >= T.end || !loader.isConnected || !root.classList.contains('loading')) return finish();
    if (scrollY !== top) scrollTo({ top, behavior: 'instant' });
    if (t > T.back && !freed) { freed = true; root.classList.remove('hold'); }
    if (t > T.face - 120) root.classList.add('reveal');
    draw(t); requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();
