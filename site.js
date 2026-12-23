const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const all = q => [...document.querySelectorAll(q)];

// Headlines rise in word by word.
if (!calm) all('h2').forEach(h => {
  const host = h.querySelector('a') || h;
  const words = host.textContent.trim().split(/\s+/);
  host.textContent = '';
  words.forEach((w, i) => {
    const outer = document.createElement('span'), inner = document.createElement('span');
    outer.className = 'word';
    inner.style.setProperty('--i', i);
    inner.textContent = w;
    outer.append(inner);
    host.append(outer, ' ');
  });
});

// Images unveil as they scroll in; .flow images fill with colour from inlet to outlet.
if (!calm) all('.article figure:not(.try), .trio, .about-photos figure').forEach(f => f.classList.add('unveil'));
const seen = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    e.target.classList.add('run');
    seen.unobserve(e.target);
  }
}, { threshold: 0.12 });
all('h1, h2, .flow, .unveil').forEach(el => seen.observe(el));

// Pointing at the vessel sends the flow through again.
all('.shot a').forEach(a => a.addEventListener('mouseenter', () => {
  const over = a.querySelector('.flow.run .over');
  if (over && !calm) over.getAnimations().forEach(x => { if (x.playState === 'finished') x.play(); });
}));

// Side contents follow the section being read.
const links = all('.contents a');
if (links.length) {
  const targets = links.map(a => document.querySelector(a.hash));
  const mark = () => {
    let now = 0;
    targets.forEach((t, i) => { if (t.getBoundingClientRect().top < innerHeight * 0.35) now = i; });
    if (scrollY + innerHeight > document.documentElement.scrollHeight - 4) now = links.length - 1;
    links.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
}

// Resume: open or close every entry.
const toggle = document.querySelector('.toggle-all');
if (toggle) toggle.addEventListener('click', () => {
  const open = toggle.dataset.open !== 'yes';
  all('details').forEach(d => { d.open = open; });
  toggle.dataset.open = open ? 'yes' : 'no';
  toggle.textContent = open ? 'Close all' : 'Open all';
});

// Click a figure to enlarge it.
const figures = all('.article .frame').filter(f => f.querySelector('img'));
if (figures.length) {
  const box = document.createElement('dialog');
  box.innerHTML = '<button type="button">Close</button><img alt="">';
  document.body.append(box);
  box.addEventListener('click', () => box.close());
  figures.forEach(f => {
    const img = f.querySelector('.over') || f.querySelector('img');
    f.classList.add('zoom');
    f.tabIndex = 0;
    f.setAttribute('role', 'button');
    f.setAttribute('aria-label', 'Enlarge: ' + img.alt);
    const show = () => {
      const big = box.querySelector('img');
      big.src = img.src;
      big.alt = img.alt;
      box.showModal();
    };
    f.addEventListener('click', show);
    f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
  });
}

// Fallback page fade where the browser has no page-to-page transitions.
const native = 'onpagereveal' in window && location.protocol !== 'file:';
if (!native && !calm) {
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || a.hasAttribute('download') || a.target || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const to = new URL(a.href);
    if (to.protocol !== location.protocol || to.pathname === location.pathname) return;
    e.preventDefault();
    document.body.classList.add('leaving');
    setTimeout(() => { location.href = a.href; }, 280);
  });
  addEventListener('pageshow', () => document.body.classList.remove('leaving'));
}

// The top bar takes the colour of whatever is passing under its lower edge,
// following the same fades as the backgrounds in style.css.
{
  const bar = document.querySelector('.top');
  const grounds = all('.project, .ground, .contact');
  const mix = (a, b, t) => `color-mix(in oklab, ${b} ${(Math.max(0, Math.min(1, t)) * 100).toFixed(1)}%, ${a})`;
  let last = '';
  const paint = () => {
    const edge = bar.offsetHeight, el = grounds.find(g => { const r = g.getBoundingClientRect(); return r.top <= edge && r.bottom > edge; });
    let colour = 'var(--page)', dark = false;
    if (el && el.classList.contains('contact')) { colour = 'var(--accent)'; dark = true; }
    else if (el) {
      const css = getComputedStyle(el), own = css.getPropertyValue('--ground').trim(), r = el.getBoundingClientRect(), left = r.bottom - edge;
      const fadesOut = el.classList.contains('ground') || !el.nextElementSibling;
      if (el.classList.contains('project') && edge - r.top < 420) colour = mix(css.getPropertyValue('--from').trim(), own, (edge - r.top) / 420);
      else colour = fadesOut && left < 260 ? mix(own, css.getPropertyValue('--page').trim(), 1 - left / 260) : own;
    }
    if (colour === last) return;
    last = colour; bar.style.background = colour; bar.classList.toggle('dark', dark);
  };
  addEventListener('scroll', paint, { passive: true });
  addEventListener('resize', paint);
  paint();

  // Scrolling down the page slides the bar away; any scroll back up brings it straight back.
  // At the very top it has no background, so the flow runs behind it.
  const TOP = 48;
  let was = 0, turn = 0, low = 0; // turn: where the last upward scroll ended; low: the furthest point down since the bar left
  const slide = () => {
    const y = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight)); // ignores iPhone overscroll
    if (y > was) { low = Math.max(low, y); if (y - turn > TOP) bar.classList.add('away'); }
    else if (y < was && (low - y > 4 || y < TOP)) { turn = low = y; bar.classList.remove('away'); }
    was = y;
    if (y < TOP) bar.classList.add('clear'); else if (!bar.classList.contains('away')) bar.classList.remove('clear');
  };
  addEventListener('scroll', slide, { passive: true });
  bar.addEventListener('focusin', () => { turn = was; bar.classList.remove('away'); if (was >= TOP) bar.classList.remove('clear'); });
  slide();
}
