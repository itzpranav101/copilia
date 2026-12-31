/* Copilia: scroll scenes, frame reels, autofocus headlines, the readable sentence, menu and gallery.
   One animation loop runs everything, and it stops whenever nothing is moving. */
{
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const root = document.documentElement; root.classList.add(calm ? 'calm' : 'moves');

/* ---- one loop ---- */
const jobs = new Set(); let running = false;
const tick = t => { let busy = false; for (const j of jobs) if (j(t)) busy = true; if (busy) requestAnimationFrame(tick); else running = false; };
const wake = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
addEventListener('scroll', wake, { passive: true }); addEventListener('resize', wake);

/* ---- frame reels: rendered frames packed in one script per scene ---- */
const packs = {};
const pack = name => packs[name] ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = `img/reel/${name}.js`; s.onload = () => ok(window.REEL[name]); s.onerror = no; document.head.append(s); });
function reel(canvas, name, count, { loop = false, first = 0, contain = false, phone = 1.5, blend = false, pan = .5 } = {}) {
  const ctx = canvas.getContext('2d'), imgs = Array(count); let want = first, W = 0, H = 0, box = null;
  const idx = i => loop ? (i % count + count) % count : clamp(i, 0, count - 1);
  const near = i => { for (let d = 0; d < count; d++) for (const k of [i + d, i - d]) { const im = imgs[idx(k)]; if (im) return im; } };
  const place = im => {
    const cover = Math.max(W / im.width, H / im.height); let s = cover;
    if (contain) s = Math.min(W * (W < H * 1.1 ? 1.42 : 1.04) / im.width, H * 1.16 / im.height); else if (W < H) s = Math.min(cover, W * phone / im.width);
    const w = im.width * s, h = im.height * s; return { x: w > W + 1 ? clamp(W / 2 - pan * w, W - w, 0) : (W - w) / 2, y: (H - h) * (!contain && h < H - 4 ? .60 : .5), w, h };
  };
  const draw = () => {
    const im = near(Math.floor(want)); if (!im || !W) return; box = place(im); ctx.clearRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.drawImage(im, box.x, box.y, box.w, box.h);
    const f = want % 1; if (blend && f > .02) { const n = near(Math.floor(want) + 1); if (n && n !== im) { ctx.globalAlpha = f; ctx.drawImage(n, box.x, box.y, box.w, box.h); ctx.globalAlpha = 1; } }
    if (!contain && box.h < H - 4) { // on tall phones, melt the picture's edges into the section colour
      ctx.globalCompositeOperation = 'destination-in'; const g = ctx.createLinearGradient(0, box.y, 0, box.y + box.h); g.addColorStop(0, 'transparent'); g.addColorStop(.16, '#000'); g.addColorStop(.86, '#000'); g.addColorStop(1, 'transparent'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalCompositeOperation = 'source-over';
    }
  };
  new ResizeObserver(() => { const r = Math.min(devicePixelRatio || 1, 2); W = canvas.width = Math.round(canvas.clientWidth * r); H = canvas.height = Math.round(canvas.clientHeight * r); draw(); wake(); }).observe(canvas);
  const load = async () => {
    const src = await pack(name), get = async i => { const im = new Image(); im.src = src[i]; try { await im.decode(); } catch { return; } imgs[i] = im; if (Math.abs(i - want) < 6 || imgs.filter(Boolean).length < 6) draw(); };
    await get(first); canvas.classList.add('ready'); wake();
    const order = [...Array(count).keys()].filter(i => i !== first).sort((a, b) => (a % 4 ? 1 : 0) - (b % 4 ? 1 : 0)); for (let i = 0; i < order.length; i += 5) await Promise.all(order.slice(i, i + 5).map(get)); draw();
  };
  const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); load().catch(() => {}); } }, { rootMargin: '140% 0px' }); io.observe(canvas);
  return { look(x) { if (Math.abs(x - pan) > .0004) { pan = x; draw(); } }, show(i) { const n = blend ? i : Math.round(i); if (n === want) return; want = loop ? idx(n) : n; draw(); }, box: () => box && { x: box.x / (devicePixelRatio > 2 ? 2 : devicePixelRatio || 1), y: box.y / Math.min(devicePixelRatio || 1, 2), w: box.w / Math.min(devicePixelRatio || 1, 2), h: box.h / Math.min(devicePixelRatio || 1, 2) } };
}

/* ---- pinned scenes: scroll position drives the picture and which words are in focus ---- */
for (const pin of $$('.pin')) {
  const c = $('canvas[data-reel]', pin), n = c ? +c.dataset.n : 0, [a, b] = (c?.dataset.span || '0,1').split(',').map(Number);
  const film = c && reel(c, c.dataset.reel, n, { phone: +(c.dataset.phone || 1.5), pan: +(c.dataset.pan || .5), blend: c.dataset.blend === '1', first: calm ? +(c.dataset.still || n >> 1) : 0 });
  const steps = $$('[data-at]', pin).map(el => ({ el, at: el.dataset.at.split(',').map(Number) })); let cur = -1, eye = .5;
  const parts = $('.parts', pin), tops = parts && JSON.parse(parts.dataset.tops), items = parts && $$('li', parts);
  const apply = p => {
    pin.style.setProperty('--p', p.toFixed(4)); const f = clamp((p - a) / (b - a)) * (n - 1); film?.show(f);
    for (const s of steps) s.el.classList.toggle('on', p >= s.at[0] && p < (s.at[1] ?? 2));
    pin.dispatchEvent(new CustomEvent('progress', { detail: p }));
    if (parts) { const t = tops[Math.round(f)], active = p < b ? -1 : Math.min(Math.floor((p - b) / (1 - b) * items.length), items.length - 1); const aim = active < 0 ? .5 : t[active][0]; eye += (aim - eye) * (calm ? 1 : .12); film.look(eye); const bx = film.box();
      if (bx) items.forEach((li, i) => { const q = t[i]; li.style.setProperty('--x', (bx.x + q[0] * bx.w).toFixed(1) + 'px'); li.style.setProperty('--y', (bx.y + (1 - q[1]) * bx.h).toFixed(1) + 'px'); li.classList.toggle('on', i === active); }); parts.classList.toggle('open', p > b * .82); }
  };
  if (calm) { addEventListener('load', () => apply(1)); continue; }
  jobs.add(() => {
    const r = pin.getBoundingClientRect(); if (r.bottom < -innerHeight || r.top > innerHeight * 2) return false;
    const want = clamp(-r.top / Math.max(r.height - innerHeight, 1)); if (cur < 0) cur = want;
    const d = want - cur; cur = Math.abs(d) < .0006 ? want : cur + d * .15; apply(cur); return cur !== want || (parts && Math.abs(eye - (p2 => p2 < b ? .5 : tops[n - 1][Math.min(Math.floor((p2 - b) / (1 - b) * items.length), items.length - 1)][0])(cur)) > .001);
  });
}

/* ---- headlines find focus the way a camera does: soft, sharp, a small overshoot, sharp ---- */
const split = el => { let i = 0; const walk = n => { for (const k of [...n.childNodes]) if (k.nodeType === 3) { const f = document.createDocumentFragment(); for (const w of k.textContent.split(/(\s+)/)) if (w.trim()) { const s = document.createElement('span'); s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = w; f.append(s); } else if (w) f.append(w); k.replaceWith(f); } else if (k.nodeType === 1 && k.tagName !== 'BR') walk(k); }; walk(el); };
if (!calm) {
  const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('focused'); seen.unobserve(e.target); } }, { threshold: .25, rootMargin: '0px 0px -8% 0px' });
  for (const h of $$('h1,h2,.big,[data-focus]')) { split(h); h.classList.add('af'); if (!h.closest('[data-at]')) seen.observe(h); }
  for (const m of $$('main img:not(.glass),.lede,.soft')) if (!m.closest('.pin,dialog,.hero')) { m.classList.add('rack'); seen.observe(m); }
}

/* ---- header: clear over the opening scene, white after it; full-screen menu on phones ---- */
const head = $('header'), hero = $('.hero');
if (hero) { const set = () => { head.classList.toggle('over', hero.getBoundingClientRect().bottom > 90); return false; }; jobs.add(set); set(); }
const menu = $('.menu');
menu?.addEventListener('click', () => { const open = root.classList.toggle('open'); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; });
addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) menu.click(); });

/* ---- turntable: scrolls round slowly, spins when you drag it ---- */
const spin = $('.spin');
if (spin) {
  const N = 40, film = reel($('canvas', spin), 'turn', N, { loop: true, contain: true }); let pos = 0, vel = 0, x0 = null, base = 0;
  const drive = () => { const r = spin.getBoundingClientRect(); return calm ? 0 : clamp(1 - (r.top + r.height * .5) / innerHeight, -1, 2) * 9 - 4.5; };
  jobs.add(() => { const w = drive(), d = w - base; base += d * .12; if (x0 === null) { pos += vel; vel *= .94; } film.show(pos + base); return Math.abs(d) > .02 || Math.abs(vel) > .004; });
  spin.addEventListener('pointerdown', e => { x0 = e.clientX; vel = 0; spin.setPointerCapture(e.pointerId); });
  spin.addEventListener('pointermove', e => { if (x0 === null) return; const d = (e.clientX - x0) / spin.clientWidth * N * 1.1; x0 = e.clientX; pos += d; vel = d * .55; wake(); });
  for (const t of ['pointerup', 'pointercancel']) spin.addEventListener(t, () => { x0 = null; if (calm) vel = 0; wake(); });
  spin.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); pos += d; wake(); } });
}

/* ---- lens scrubber: 28 frames of one lens changing its curve ---- */
const scrub = $('.scrub');
if (scrub) {
  const N = 28, input = $('input', scrub), live = $('.live', scrub), film = reel($('canvas', scrub), 'curve', N, { first: 8, phone: 1.0 }); let touched = calm, t0 = 0;
  const say = () => { const v = +input.value; film.show(v < 50 ? v / 50 * 8 : 8 + (v - 50) / 50 * (N - 9)); live.textContent = v < 40 ? 'Thinner in the middle. Light spreads out, and the pattern behind looks smaller. This is the direction that corrects short sight.' : v < 61 ? 'Almost flat. Light passes nearly straight through, so there is little or no correction.' : 'Thicker in the middle. Light is pulled together, and the pattern behind looks larger. This is the direction that corrects long sight.'; };
  for (const e of ['pointerdown', 'keydown']) input.addEventListener(e, () => { touched = true; }); input.addEventListener('input', say); say();
  jobs.add(t => { if (touched) return false; t0 ||= t + 900; const k = clamp((t - t0) / 5200); input.value = 50 + Math.sin(k * Math.PI * 2) * 50 * Math.sin(k * Math.PI) ** .5; say(); if (k === 1) touched = true; return !touched; }); // one demonstration sweep, then it's yours
}

/* ---- the sentence that only reads through the lenses ---- */
const read = $('.read');
if (read) {
  const near = $('.near', read), far = $('.far', read), glass = $('.glass', read), hold = $('.hold', read), S = window.LENS_SHAPE; let x = 0, y = 0, held = false, own = false, words = [];
  split(far); words = $$('.w', far);
  const place = () => {
    const W = hold.clientWidth, w = clamp(W * .47, Math.min(W * .92, 420), 860), u = w / 15; glass.style.width = w + 'px'; glass.style.transform = `translate(${x - w / 2}px,${y - w * 12 / 26 / 2}px)`;
    near.style.clipPath = `path('${[1, -1].map(s => 'M' + S.lens.map(p => (x + s * (S.cx + p[0]) * u).toFixed(1) + ' ' + (y - p[1] * u).toFixed(1)).join('L') + 'Z').join('')}')`;
    const b = hold.getBoundingClientRect(); for (const s of words) if (!s.classList.contains('clear')) { const r = s.getBoundingClientRect(); if (Math.abs(r.left + r.width / 2 - b.left - x) < w * .40 && Math.abs(r.top + r.height / 2 - b.top - y) < w * .15) s.classList.add('clear'); }
  };
  const mid = s => { const b = hold.getBoundingClientRect(), r = s.getBoundingClientRect(); return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top]; };
  const along = p => { const q = clamp(p * 1.12 - .04) * (words.length - 1), i = Math.floor(q), f = q - i, A = mid(words[i]), B = mid(words[Math.min(i + 1, words.length - 1)]); x = A[0] + (B[0] - A[0]) * f; y = A[1] + (B[1] - A[1]) * f; for (let k = 0; k <= q; k++) words[k].classList.add('clear'); place(); };
  let last = 0; read.addEventListener('progress', e => { last = e.detail; if (!own) along(last); }); new ResizeObserver(() => along(last)).observe(hold); if (calm) words.forEach(s => s.classList.add('clear'));
  const move = e => { own = true; const b = hold.getBoundingClientRect(); x = clamp(e.clientX - b.left, 0, b.width); y = clamp(e.clientY - b.top, 0, b.height); place(); };
  hold.addEventListener('pointerdown', e => { held = true; move(e); }); hold.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || held) move(e); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => held = false); addEventListener('scroll', () => { if (!held) own = false; }, { passive: true });
  hold.addEventListener('keydown', e => { const d = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key]; if (d) { e.preventDefault(); own = true; x += d[0]; y += d[1]; place(); } });
}

/* ---- gallery viewer ---- */
const box = $('dialog');
if (box) {
  const tiles = $$('.wall button'), pic = $('img', box), cap = $('p', box); let at = 0;
  const put = i => { at = (i + tiles.length) % tiles.length; const im = $('img', tiles[at]); pic.src = im.getAttribute('src'); pic.alt = im.alt; cap.textContent = $('span', tiles[at]).textContent; pic.classList.remove('in'); void pic.offsetWidth; pic.classList.add('in'); };
  tiles.forEach((b, i) => b.addEventListener('click', () => { put(i); box.showModal(); }));
  $('.prev', box).addEventListener('click', () => put(at - 1)); $('.next', box).addEventListener('click', () => put(at + 1)); $('.shut', box).addEventListener('click', () => box.close());
  box.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') put(at - 1); if (e.key === 'ArrowRight') put(at + 1); }); box.addEventListener('click', e => { if (e.target === box) box.close(); });
  let sx = null; pic.addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true }); pic.addEventListener('touchend', e => { const d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 40) put(at + (d < 0 ? 1 : -1)); });
}
window.COPILIA = { jobs, wake, calm, clamp };
wake();
}
