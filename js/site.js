/* Copilia: frame reels, scenes that play once, the turntable, menu and gallery.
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
function reel(canvas, name, count, { loop = false, first = 0, contain = false, phone = 1.5, blend = false, pan = .5, poster } = {}) {
  const ctx = canvas.getContext('2d'), imgs = Array(count); let want = first, W = 0, H = 0, box = null;
  const idx = i => loop ? (i % count + count) % count : clamp(i, 0, count - 1);
  const near = i => { for (let d = 0; d < count; d++) for (const k of [i + d, i - d]) { const im = imgs[idx(k)]; if (im) return im; } };
  const place = im => {
    const cover = Math.max(W / im.width, H / im.height); let s = cover;
    if (contain) s = Math.min(W * (W < H * 1.1 ? 1.3 : 1.04) / im.width, H * 1.16 / im.height); else if (W < H) s = Math.min(cover, W * phone / im.width);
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
  let done; const ready = new Promise(ok => done = ok);
  const load = async () => {
    if (poster) { const im = new Image(); im.src = poster; try { await im.decode(); imgs[first] = im; draw(); } catch {} }
    const src = await pack(name), get = async i => { const im = new Image(); im.src = src[i]; try { await im.decode(); } catch { return; } imgs[i] = im; if (Math.abs(i - want) < 6 || imgs.filter(Boolean).length < 6) draw(); };
    if (!imgs[first]) await get(first); canvas.classList.add('ready'); wake();
    const order = [...Array(count).keys()].filter(i => i !== first).sort((a, b) => (a % 4 ? 1 : 0) - (b % 4 ? 1 : 0)); for (let i = 0; i < order.length; i += 5) await Promise.all(order.slice(i, i + 5).map(get)); draw(); done();
  };
  const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); load().catch(() => {}); } }, { rootMargin: '140% 0px' }); io.observe(canvas);
  return { ready, look(x) { if (Math.abs(x - pan) > .0004) { pan = x; draw(); } }, show(i) { const n = blend ? i : Math.round(i); if (n === want) return; want = loop ? idx(n) : n; draw(); }, box: () => box && { x: box.x / (devicePixelRatio > 2 ? 2 : devicePixelRatio || 1), y: box.y / Math.min(devicePixelRatio || 1, 2), w: box.w / Math.min(devicePixelRatio || 1, 2), h: box.h / Math.min(devicePixelRatio || 1, 2) } };
}

/* ---- scenes: each one plays once, slowly, when you reach it. Nothing is tied to the scroll. ---- */
for (const scene of $$('.scene')) {
  const c = $('canvas[data-reel]', scene); if (!c) continue;
  const n = +c.dataset.n, secs = +(c.dataset.secs || 5), film = reel(c, c.dataset.reel, n, { phone: +(c.dataset.phone || 1.5), pan: +(c.dataset.pan || .5), blend: true, first: calm ? n - 1 : 0 });
  const parts = $('.parts', scene), tops = parts && JSON.parse(parts.dataset.tops), dots = [];
  if (parts) for (const [i, li] of $$('li', parts).entries()) {
    const d = document.createElement('i'); d.className = 'dot'; c.parentElement.append(d); dots.push(d);
    const pick = () => { $$('li', parts).forEach((x, k) => { x.classList.toggle('on', k === i); dots[k].classList.toggle('on', k === i); }); };
    $('button', li).addEventListener('click', pick); li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(); });
  }
  if (parts) $('li:nth-child(4) button', parts).click();
  const label = f => { const b = film.box(); if (!parts || !b) return; const t = tops[Math.round(f)]; dots.forEach((d, i) => d.style.transform = `translate(${(b.x + t[i][0] * b.w).toFixed(1)}px,${(b.y + (1 - t[i][1]) * b.h - 14).toFixed(1)}px)`); };
  new ResizeObserver(() => requestAnimationFrame(() => label(at))).observe(c);
  let at = calm ? n - 1 : 0, t0 = 0, going = calm;
  if (calm) { film.show(at); film.ready.then(() => label(at)); if (parts) scene.classList.add('open'); continue; }
  const io = new IntersectionObserver(e => { if (!e.some(x => x.isIntersecting)) return; io.disconnect(); film.ready.then(() => { going = true; wake(); }); }, { threshold: .45 }); io.observe(c);
  jobs.add(t => { if (!going || at >= n - 1) return false; t0 ||= t; const k = clamp((t - t0) / 1000 / secs); at = k * k * (3 - 2 * k) * (n - 1); film.show(at); label(at); if (k === 1) scene.classList.add('open'); return k < 1; });
}

/* ---- full-screen menu on phones ---- */
const menu = $('.menu');
menu?.addEventListener('click', () => { const open = root.classList.toggle('open'); menu.setAttribute('aria-expanded', open); menu.textContent = open ? 'Close' : 'Menu'; });
addEventListener('keydown', e => { if (e.key === 'Escape' && root.classList.contains('open')) menu.click(); });

/* ---- turntable: still until you drag it ---- */
const spin = $('.spin');
if (spin) {
  const N = 72, film = reel($('canvas', spin), 'turn', N, { loop: true, contain: true, poster: 'img/opening.webp' }); let pos = 0, vel = 0, x0 = null;
  jobs.add(() => { if (x0 === null) { pos += vel; vel *= .93; if (Math.abs(vel) < .01) vel = 0; } film.show(pos); return vel !== 0; });
  spin.addEventListener('pointerdown', e => { x0 = e.clientX; vel = 0; spin.setPointerCapture(e.pointerId); });
  spin.addEventListener('pointermove', e => { if (x0 === null) return; const d = (e.clientX - x0) / spin.clientWidth * N * .8; x0 = e.clientX; pos += d; vel = calm ? 0 : d * .4; wake(); });
  for (const t of ['pointerup', 'pointercancel']) spin.addEventListener(t, () => { x0 = null; wake(); });
  spin.addEventListener('keydown', e => { const d = { ArrowLeft: -2, ArrowRight: 2 }[e.key]; if (d) { e.preventDefault(); pos += d; wake(); } });
}

/* ---- lens scrubber: 28 frames of one lens changing its curve ---- */
const scrub = $('.scrub');
if (scrub) {
  const N = 28, input = $('input', scrub), live = $('.live', scrub), film = reel($('canvas', scrub), 'curve', N, { first: 8, phone: 1.0 }); let touched = calm, t0 = 0;
  const say = () => { const v = +input.value; film.show(v < 50 ? v / 50 * 8 : 8 + (v - 50) / 50 * (N - 9)); live.textContent = v < 40 ? 'Thinner in the middle. Light spreads out, and the pattern behind looks smaller. This is the direction that corrects short sight.' : v < 61 ? 'Almost flat. Light passes nearly straight through, so there is little or no correction.' : 'Thicker in the middle. Light is pulled together, and the pattern behind looks larger. This is the direction that corrects long sight.'; };
  for (const e of ['pointerdown', 'keydown']) input.addEventListener(e, () => { touched = true; }); input.addEventListener('input', say); say();
  jobs.add(t => { if (touched) return false; t0 ||= t + 900; const k = clamp((t - t0) / 5200); input.value = 50 + Math.sin(k * Math.PI * 2) * 50 * Math.sin(k * Math.PI) ** .5; say(); if (k === 1) touched = true; return !touched; }); // one demonstration sweep, then it's yours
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
