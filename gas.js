// The two Isomass instruments, simplified.
// data-draw="degas": a magnetic stirrer turns water over, and the gas dissolved in it escapes at the surface.
// data-draw="valve": the TIC/TOC valve from Tony's schematic, stepping through its four positions.
// The degassing curve comes from counting the drawn particles; its numbers are for illustration only.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#15171c', COLD = '#1c3fc4', HOT = '#e5411f', DT = 1 / 60, TAU = Math.PI * 2, rnd = Math.random;
  const PLOT = { x0: 412, x1: 622, y0: 330, y1: 84 }; // every drawing uses a 640 x 400 sheet

  // A point a distance d along a list of corners
  const lengths = p => p.slice(1).map((b, i) => Math.hypot(b[0] - p[i][0], b[1] - p[i][1]));
  function along(path, d) {
    const l = lengths(path);
    for (let i = 0; i < l.length; i++) {
      if (d <= l[i] || i === l.length - 1) { const t = Math.min(1, d / l[i]), a = path[i], b = path[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
      d -= l[i];
    }
  }
  const total = path => lengths(path).reduce((a, b) => a + b, 0);
  const line = (pen, pts) => { pen.beginPath(); pts.forEach((p, i) => i ? pen.lineTo(...p) : pen.moveTo(...p)); pen.stroke(); };
  const dot = (pen, x, y, r) => { pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); };
  function axes(pen, text, title) {
    pen.strokeStyle = INK; pen.lineWidth = 1.5; line(pen, [[PLOT.x0, PLOT.y1], [PLOT.x0, PLOT.y0], [PLOT.x1, PLOT.y0]]);
    text(title, PLOT.x0, PLOT.y1 - 18, 'left'); text('Time', PLOT.x1, PLOT.y0 + 20, 'right');
  }

  function degas() {
    const cx = 156, R = 146, floor = 326, H = 170, N = 150, T = 15, OUT = [[cx, 128], [cx, 46], [384, 46]];
    let t, stir = 1, aim = 1, spin = 0, gas, trace;
    const fill = () => { t = 0; trace = []; gas = Array.from({ length: N }, () => ({ s: Math.sqrt(rnd()), q: rnd(), a: rnd() * TAU, he: rnd() < .4, out: -1, j: rnd() * 2 - 1 })); };
    // A stirred surface is a parabola, deeper the faster it turns; the water's volume stays the same.
    const depth = s => H + 62 * Math.min(1.6, stir * stir) * (s * s - .5);
    fill();
    return {
      aim: x => { aim = .55 + .8 * x; }, rest: () => { aim = 1; },
      step() {
        t += DT; stir += (aim - stir) * .03; spin += 7 * stir * DT;
        if (t > T + 2) fill();
        for (const g of gas) {
          if (g.out >= 0) { g.out += 95 * DT; continue; }
          // The bar throws water outwards along the floor; it climbs the wall and sinks in the middle.
          const s = Math.max(.02, g.s), p = Math.PI, v = 1.1 * stir * DT;
          g.s += v * Math.sin(p * s) * Math.cos(p * g.q) + (rnd() - .5) * .012;
          g.q -= v * (Math.sin(p * s) / (p * s) + Math.cos(p * s)) * Math.sin(p * g.q) + (rnd() - .5) * .016;
          g.a += (3.4 - 2 * s) * stir * DT;
          g.s = Math.abs(g.s); if (g.s > 1) g.s = 2 - g.s;
          g.q = Math.abs(g.q);
          if (g.q > 1) g.q = 2 - g.q;
          if (g.q > .9 && rnd() < .16 * stir) { g.out = 0; g.x = cx + R * g.s * Math.cos(g.a); g.y = floor - depth(g.s); }
        }
        if (t < T) trace.push(gas.filter(g => g.out < 0).length / N);
      },
      draw(pen, text) {
        const surf = []; for (let i = -20; i <= 20; i++) surf.push([cx + R * i / 20, floor - depth(Math.abs(i / 20))]);
        pen.fillStyle = 'rgb(28 63 196/.13)'; pen.beginPath(); pen.moveTo(cx - R, floor - 14); surf.forEach(p => pen.lineTo(...p)); pen.lineTo(cx + R, floor - 14); pen.arcTo(cx + R, floor, cx + R - 14, floor, 14); pen.lineTo(cx - R + 14, floor); pen.arcTo(cx - R, floor, cx - R, floor - 14, 14); pen.fill();
        pen.strokeStyle = COLD; pen.lineWidth = 1.5; line(pen, surf);
        // Vessel with one outlet at the top
        pen.strokeStyle = INK; pen.lineWidth = 2;
        pen.beginPath(); pen.moveTo(384, 58); pen.lineTo(cx + 12, 58); pen.lineTo(cx + 12, 92); pen.lineTo(cx + R - 14, 92); pen.arcTo(cx + R, 92, cx + R, 106, 14); pen.lineTo(cx + R, floor - 14); pen.arcTo(cx + R, floor, cx + R - 14, floor, 14);
        pen.lineTo(cx - R + 14, floor); pen.arcTo(cx - R, floor, cx - R, floor - 14, 14); pen.lineTo(cx - R, 106); pen.arcTo(cx - R, 92, cx - R + 14, 92, 14); pen.lineTo(cx - 12, 92); pen.lineTo(cx - 12, 34); pen.lineTo(384, 34); pen.stroke();
        // Stirrer plate, and the bar seen from the side as it turns
        pen.strokeRect(cx - R, floor + 10, R * 2, 34); text('Magnetic stirrer', cx, floor + 28, 'center');
        pen.lineCap = 'round'; pen.lineWidth = 11; const b = 4 + 44 * Math.abs(Math.cos(spin)); line(pen, [[cx - b, floor - 12], [cx + b, floor - 12]]);
        for (const g of gas) {
          pen.fillStyle = g.he ? COLD : HOT; let x, y;
          if (g.out < 0) { x = cx + (R - 6) * g.s * Math.cos(g.a); y = floor - 6 - (depth(g.s) - 10) * g.q; pen.globalAlpha = .62 + .3 * Math.sin(g.a); }
          else {
            const reach = Math.hypot(g.x - cx, g.y - 128), pipe = total(OUT);
            if (g.out < reach) { const k = g.out / reach; x = g.x + (cx + g.j * 7 - g.x) * k; y = g.y + (128 - g.y) * k; pen.globalAlpha = .95; }
            else { const d = g.out - reach; if (d > pipe) continue; [x, y] = along(OUT, d); d < 82 ? x += g.j * 7 : y += g.j * 7; pen.globalAlpha = .95 * Math.min(1, (pipe - d) / 40); }
          }
          dot(pen, x, y, 3.1);
        }
        pen.globalAlpha = 1; axes(pen, text, 'Gas left in the water');
        pen.strokeStyle = COLD; pen.lineWidth = 2.5; pen.lineJoin = 'round';
        line(pen, trace.filter((_, i) => i % 6 === 0).map((v, i) => [PLOT.x0 + (PLOT.x1 - PLOT.x0) * i * 6 * DT / T, PLOT.y0 - (PLOT.y0 - PLOT.y1 - 10) * v]));
      },
      check: () => ({ t: +t.toFixed(1), left: trace.at(-1) }),
    };
  }

  function valve() {
    // Four ports round one valve. In each position a single port opens to the centre, which leads to
    // the furnace; the others send their gas straight back out. The top port feeds the bottom one.
    const NAMES = ['Standby', 'Trapping', 'Standby', 'Pre-release'], OPEN = ['w', 'n', 'w', 's'], STAY = 6, V = 190;
    const cx = 205, cy = 205, R = 112, r = 46;
    const IN = {
      w: [[8, 196], [94, 196]], n: [[217, 38], [217, 94]], e: [[388, 214], [316, 214]],
      s: [[195, 94], [195, 22], [448, 22], [448, 388], [195, 388], [195, 316]],
    };
    const BACK = {
      w: [[94, 196], [124, 196], [118, 211], [94, 214]], n: [[217, 94], [217, 114], [207, 123], [195, 110], [195, 94]],
      e: [[316, 214], [288, 211], [294, 196], [316, 196]], s: [[195, 316], [195, 298], [205, 286], [217, 298], [217, 316]],
    };
    const THROUGH = {
      w: [[94, 196], [126, 196], [140, 205], [159, 205]], n: [[217, 94], [217, 122], [205, 132], [205, 159]],
      s: [[195, 316], [195, 290], [205, 280], [205, 251]],
    };
    const OUT = { w: [[94, 214], [8, 214]], e: [[316, 196], [388, 196]], s: [[217, 316], [217, 376]] };
    const EXIT = [[cx, cy], [cx + r * .707, cy - r * .707], [318, 92]];
    let t = 0, hold = -1, dots = [], due = 0, fed = {}, mix = { w: 1, n: 0, s: 0 };
    const at = () => hold < 0 ? Math.floor(t / STAY) % 4 : hold;
    const enter = (d, leg, path) => { d.leg = leg; d.path = path; d.len = total(path); };
    function step() {
      if (hold < 0) t += DT; const open = OPEN[at()];
      for (const k in mix) mix[k] += ((k === open) - mix[k]) * .12;
      for (due += DT; due >= .13; due -= .13) for (const port of ['w', 'n', 'e']) { const d = { port, d: 0 }; enter(d, 'in', IN[port]); dots.push(d); }
      for (const d of dots) {
        d.d += V * DT;
        while (d.d >= d.len && d.leg !== 'gone') {
          d.d -= d.len;
          if (d.leg === 'in') d.port === open ? enter(d, 'through', THROUGH[d.port]) : enter(d, 'back', BACK[d.port]);
          else if (d.leg === 'through') { fed[at() + 1] = (fed[at() + 1] || '') + (fed[at() + 1]?.includes(d.port) ? '' : d.port); enter(d, 'exit', [d.path.at(-1), ...EXIT]); }
          else if (d.leg === 'back' && d.port === 'n') { d.port = 's'; enter(d, 'in', IN.s); }
          else if (d.leg === 'back') enter(d, 'out', OUT[d.port]);
          else d.leg = 'gone';
        }
      }
      dots = dots.filter(d => d.leg !== 'gone');
    }
    for (let i = 0; i < STAY / DT; i++) { step(); t = 0; } // start with the lines already full
    fed = {};
    const arrow = (pen, x, y, a) => line(pen, [[x - 8 * Math.cos(a - .5), y - 8 * Math.sin(a - .5)], [x, y], [x - 8 * Math.cos(a + .5), y - 8 * Math.sin(a + .5)]]);
    return {
      step, names: NAMES, at, held: () => hold >= 0,
      select(i) { // -1 plays them all, carrying on from the position now showing
        t = (i < 0 ? at() : i) * STAY; hold = i;
        if (i < 0) return;
        const from = { ...mix }; for (let n = 0; n < STAY / DT; n++) step(); // let the lines settle first
        if (!still) mix = from; fed = {};
      },
      draw(pen, text) {
        pen.lineJoin = pen.lineCap = 'round'; pen.strokeStyle = INK; pen.lineWidth = 2;
        pen.fillStyle = 'rgb(28 63 196/.13)'; dot(pen, cx, cy, r);
        for (const q of [R, r]) { pen.beginPath(); pen.arc(cx, cy, q, 0, TAU); pen.stroke(); }
        pen.lineWidth = 1.5;
        for (const p of [IN.w, IN.n, IN.e, OUT.w, OUT.e, OUT.s, [[195, 94], [195, 40]], [[195, 370], [195, 316]], EXIT.slice(1), [[80, 101], [112, 133]]]) line(pen, p);
        pen.setLineDash([6, 6]); line(pen, [[195, 40], [195, 22], [448, 22], [448, 388], [195, 388], [195, 370]]); pen.setLineDash([]);
        arrow(pen, 58, 196, 0); arrow(pen, 36, 214, Math.PI); arrow(pen, 217, 74, Math.PI / 2); arrow(pen, 195, 58, -Math.PI / 2);
        arrow(pen, 346, 214, Math.PI); arrow(pen, 372, 196, 0); arrow(pen, 195, 340, -Math.PI / 2); arrow(pen, 217, 362, Math.PI / 2);
        arrow(pen, 318, 92, -Math.PI / 4); arrow(pen, 114, 135, Math.PI / 4);
        // Inside the valve: the open port in red, the others turned back on themselves
        pen.lineWidth = 2.5; line(pen, BACK.e);
        for (const k in mix) { pen.strokeStyle = INK; pen.globalAlpha = 1 - mix[k]; line(pen, BACK[k]); pen.strokeStyle = HOT; pen.globalAlpha = mix[k]; line(pen, THROUGH[k]); }
        for (const d of dots) {
          const [x, y] = along(d.path, d.d); pen.fillStyle = COLD;
          pen.globalAlpha = d.leg === 'out' || d.leg === 'exit' ? Math.min(1, (d.len - d.d) / 30) : 1; dot(pen, x, y, 3.1);
        }
        text('Helium', 8, 174, 'left'); text('Helium', 230, 54, 'left'); text('Sample', 14, 86, 'left');
        text('Furnace,', 328, 58, 'left'); text('CF4,', 328, 81, 'left'); text('IRMS', 328, 104, 'left');
        text('Molecular', 332, 240, 'left'); text('sieve', 332, 263, 'left');
      },
      check: () => ({ t: +t.toFixed(1), position: at() + 1, fedBy: fed }),
    };
  }

  for (const canvas of document.querySelectorAll('canvas.gas')) {
    const pen = canvas.getContext('2d'), scene = canvas.dataset.draw === 'valve' ? valve() : degas();
    let w, h, showing = '', seen = false, frame = 0, before = 0, owed = 0;
    const size = () => { w = canvas.clientWidth; h = canvas.clientHeight; const d = Math.min(2, devicePixelRatio || 1); canvas.width = w * d; canvas.height = h * d; };
    const draw = () => {
      const k = Math.min(canvas.width / 640, canvas.height / 400), px = Math.max(12, Math.min(15, 15 * w / 640)) * 640 / w;
      pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, canvas.width, canvas.height); pen.setTransform(k, 0, 0, k, 0, 0);
      pen.font = `500 ${px}px Inter, sans-serif`; pen.textBaseline = 'middle';
      scene.draw(pen, (s, x, y, align, colour = INK) => { pen.globalAlpha = 1; pen.fillStyle = colour; pen.textAlign = align; pen.fillText(s, x, y); });
    };
    // A list of buttons beside the drawing; it stays outside the link that wraps the drawing on the home page
    let buttons = [];
    if (scene.select) {
      const box = document.createElement('div'), list = document.createElement('div'), link = canvas.closest('a') || canvas;
      box.className = 'picker'; list.className = 'positions'; list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Valve position');
      list.innerHTML = '<span>Valve position</span>';
      buttons = [...scene.names.map((name, i) => [`${i + 1}  ${name}`, i]), ['Play all', -1]].map(([label, i]) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
        b.addEventListener('click', () => { scene.select(i); draw(); mark(); }); list.append(b); return b;
      });
      if (still) buttons.pop().remove();
      link.replaceWith(box); box.append(link, list);
    }
    const mark = () => {
      const now = `${scene.at?.()} ${scene.held?.()}`; if (now === showing) return; showing = now;
      buttons.forEach((b, i) => { b.classList.toggle('on', i === scene.at()); b.setAttribute('aria-pressed', i === 4 ? !scene.held() : scene.held() && i === scene.at()); });
    };
    const loop = now => { // steps follow the clock, so fast screens don't speed things up
      frame = 0; owed = Math.min(3, owed + (now - before) / 16.7); before = now;
      for (; owed >= 1; owed--) scene.step();
      draw(); mark(); go();
    };
    const go = () => { if (!still && seen && !document.hidden && !frame) frame = requestAnimationFrame(loop); };
    // Without motion, show a moment part way through
    for (let i = 0; i < (still ? (scene.aim ? 7 : 3) : 2) / DT; i++) scene.step();
    size(); draw(); mark(); document.fonts.load('500 15px Inter').then(draw);
    new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; go(); }).observe(canvas);
    document.addEventListener('visibilitychange', go);
    if (scene.aim) {
      canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); scene.aim(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width))); });
      canvas.addEventListener('pointerleave', scene.rest);
    }
    new ResizeObserver(() => { if (canvas.clientWidth !== w || canvas.clientHeight !== h) { size(); draw(); } }).observe(canvas);
    canvas.check = scene.check; // for testing
  }
})();
