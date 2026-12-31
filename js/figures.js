/* Drawn figures. Each one only runs while it is on screen.
   Optics used throughout: a thin lens with one curved face has power P = (n - 1) / R,
   so a face of radius R rises by R - sqrt(R^2 - r^2) at distance r from the centre. */
{
const { calm, clamp } = window.COPILIA, INK = '#0b0b0c', OX = '#6b0a1c', LENS = '#c9cb8c', TAU = Math.PI * 2;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, signed = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(2);

function fig(canvas, draw, still = 2.2) {
  if (!canvas) return; const ctx = canvas.getContext('2d'); let W = 0, H = 0, seen = false, raf = 0, t0 = 0, spent = 0;
  const paint = t => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); const r = canvas.width / W; ctx.setTransform(r, 0, 0, r, 0, 0); ctx.lineCap = ctx.lineJoin = 'round'; draw(ctx, W, H, t); };
  const loop = now => { raf = 0; if (!seen) return; paint(spent + (now - t0) / 1000); raf = requestAnimationFrame(loop); };
  new ResizeObserver(() => { W = canvas.clientWidth; H = canvas.clientHeight; const r = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); if (W) paint(calm ? still : spent); }).observe(canvas);
  if (!calm) new IntersectionObserver(e => { const on = e[0].isIntersecting; if (on === seen) return; seen = on; const now = performance.now(); if (on) { t0 = now; raf ||= requestAnimationFrame(loop); } else spent += (now - t0) / 1000; }).observe(canvas);
  return { paint: () => W && paint(calm ? still : spent + (seen ? (performance.now() - t0) / 1000 : 0)) };
}
const line = (c, pts, w = 1.6, col = INK) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
const S = window.LENS_SHAPE.lens, outline = (c, x, y, u, s = 1) => { c.beginPath(); for (const p of S) c.lineTo(x + s * p[0] * u, y - p[1] * u); c.closePath(); };
const glasses = (c, x, y, u, col = INK, fill) => { for (const s of [1, -1]) { outline(c, x + s * 3.05 * u, y, u, s); if (fill) { c.fillStyle = fill; c.fill(); } c.lineWidth = u * .28; c.strokeStyle = col; c.stroke(); } c.beginPath(); c.moveTo(x - 1.05 * u, y - .6 * u); c.quadraticCurveTo(x, y - 1.1 * u, x + 1.05 * u, y - .6 * u); c.stroke(); };

/* ---- how far does the surface actually move? ---- */
const calc = $('#calc');
if (calc) {
  const P = $('#pw'), D = $('#dm'), out = i => $('#' + i); let shown = -3.25;
  const f = fig($('canvas', calc), (c, w, h) => {
    shown += (+P.value - shown) * (calm ? 1 : .14); const r = +D.value / 2, n = 1.5, phone = w < 520, cx = w * (phone ? .32 : .36), cy = h / 2, u = h * .40 / 12.5, ex = 15; // the curve is drawn 15 times deeper so it can be seen
    const z = y => shown ? (() => { const R = Math.abs((n - 1) / shown * 1000); return Math.sign(shown) * (R - Math.sqrt(Math.max(R * R - y * y, 0))) * ex; })() : 0, zr = z(r), base = 1.7 + Math.max(-0, shown < 0 ? 0 : zr / 2 * .35);
    const face = []; for (let i = -40; i <= 40; i++) { const y = i / 40 * r; face.push([cx + (base + (shown > 0 ? zr - z(y) : -z(y))) * u * .62, cy - y * u]); }
    // rays, bent by the lens and carried on to (or back from) the focus
    c.save(); for (let i = -4; i <= 4; i++) { const y = i / 4 * r * .86, px = cx + (base + (shown > 0 ? zr - z(y) : -z(y))) * u * .62, F = shown ? w * .19 * 6 / Math.abs(shown) + w * .10 : 1e6; line(c, [[0, cy - y * u], [px, cy - y * u]], 1.2, '#8f9294'); const slope = shown > 0 ? y * u / F : -y * u / F; line(c, [[px, cy - y * u], [w, cy - y * u + slope * (w - px)]], 1.6, shown > 0 ? OX : INK); } c.restore();
    c.beginPath(); c.moveTo(cx - 2.2 * u, cy + r * u); face.forEach(p => c.lineTo(...p)); c.lineTo(cx - 2.2 * u, cy - r * u); c.closePath(); c.fillStyle = LENS + 'e6'; c.fill(); line(c, face, 3, OX);
    c.setLineDash([4, 5]); line(c, [[cx + (base) * u * .62, cy - r * u - 14], [cx + (base) * u * .62, cy + r * u + 14]], 1.2, INK); c.setLineDash([]);
  });
  const say = () => { const p = +P.value, r = +D.value / 2, R = p ? 500 / Math.abs(p) : 0, sag = p ? R - Math.sqrt(R * R - r * r) : 0; out('o-p').textContent = signed(p) + ' D'; out('o-d').textContent = D.value + ' mm'; out('o-f').textContent = p ? Math.round(1000 / Math.abs(p)) + ' mm' : 'none'; out('o-r').textContent = p ? Math.round(R) + ' mm' : 'flat'; out('o-s').textContent = sag.toFixed(2) + ' mm'; if (calm) { shown = p; f.paint(); } };
  for (const i of [P, D]) i.addEventListener('input', say); say();
}

/* ---- a prescription as one surface: a height map of the lens face ---- */
const surf = $('#surface');
if (surf) {
  const rx = [[-3, 0, 0], [-3, -2.5, 0], [-3, -2.5, 60]], tabs = $$('.trait'), read = $('#rxread'); let at = 0, own = false, cur = [0, 0, 0], since = 0;
  const pick = (i, mine) => { at = i; own ||= mine; since = performance.now(); tabs.forEach((b, k) => b.setAttribute('aria-pressed', k === i)); };
  tabs.forEach((b, i) => b.addEventListener('click', () => { pick(i, true); if (calm) { cur = rx[i].slice(); f.paint(); } })); pick(0);
  const buf = document.createElement('canvas'), N = 300; buf.width = buf.height = N; const bc = buf.getContext('2d', { willReadFrequently: true }), im = bc.createImageData(N, N);
  const stops = [[107, 10, 28], [176, 96, 74], [222, 196, 150], [201, 203, 140], [110, 122, 70], [44, 52, 30]];
  const f = fig($('canvas', surf), (c, w, h, t) => {
    if (!own && !calm && performance.now() - since > 3600) pick((at + 1) % 3); const g = rx[at]; if (calm && !cur[0]) cur = g.slice(); cur = cur.map((v, i) => v + (g[i] - v) * .07);
    const [s, cy, a] = cur, k = Math.sin(a * Math.PI / 180), q = Math.cos(a * Math.PI / 180), A = s + cy * k * k, B = -cy * k * q, C = s + cy * q * q;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i / N - .5) * 5.2, y = (.5 - j / N) * 5.2, z = -(A * x * x + 2 * B * x * y + C * y * y) / 2, v = clamp(z / 11, 0, .999) * 5, e = Math.floor(v), l = v - e, m = stops[e], n = stops[Math.min(e + 1, 5)], sl = Math.hypot(A * x + B * y, B * x + C * y) * 1.35 * 5.2 / N, band = 1 - .5 * clamp(1.5 - Math.abs(z * 1.35 - Math.round(z * 1.35)) / Math.max(sl, 1e-4)) * clamp(z * 2), o = (j * N + i) * 4; for (let r = 0; r < 3; r++) im.data[o + r] = (m[r] + (n[r] - m[r]) * l) * band; im.data[o + 3] = 255; }
    bc.putImageData(im, 0, 0); const u = Math.min(w / 5.1, h / 4.8), x = w / 2, y = h / 2; c.save(); outline(c, x, y, u); c.clip(); c.imageSmoothingQuality = 'high'; c.drawImage(buf, x - 2.6 * u, y - 2.6 * u, 5.2 * u, 5.2 * u); c.restore(); outline(c, x, y, u * 1.012); c.lineWidth = u * .11; c.strokeStyle = INK; c.stroke();
    if (Math.abs(cy) > .15) { const L = 2.5 * u, an = -a * Math.PI / 180; c.globalAlpha = clamp(Math.abs(cy) / 2); c.setLineDash([7, 7]); line(c, [[x - Math.cos(an) * L, y - Math.sin(an) * L], [x + Math.cos(an) * L, y + Math.sin(an) * L]], 2, '#fff'); c.setLineDash([]); c.globalAlpha = 1; }
    read.textContent = `${signed(s)}  /  ${signed(cy)}  /  ${Math.round(a)}°`;
  });
}

/* ---- three ways to make a lens adjustable ---- */
const wave = t => Math.sin(t * .9);
fig($('#m-fluid'), (c, w, h, t) => { // a membrane over liquid
  const k = wave(t), x = w / 2, r = w * .33, y = h * .62, b = k * h * .20 + h * .05; c.beginPath(); c.moveTo(x - r, y + h * .12); c.lineTo(x - r, y); c.quadraticCurveTo(x, y - b * 2, x + r, y); c.lineTo(x + r, y + h * .12); c.closePath(); c.fillStyle = LENS; c.fill(); c.beginPath(); c.moveTo(x - r, y); c.quadraticCurveTo(x, y - b * 2, x + r, y); c.lineWidth = 4; c.strokeStyle = OX; c.stroke(); line(c, [[x - r - 6, y + h * .12], [x + r + 6, y + h * .12]], 3);
  const px = x + r + 6, lv = (1 - k) / 2; line(c, [[px, y + h * .08], [px + w * .05, y + h * .08]], 5); c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(px + w * .05, y - h * .16, w * .06, h * .28); c.fillStyle = LENS; c.fillRect(px + w * .05 + 2, y + h * .12 - 2 - lv * h * .23, w * .06 - 4, lv * h * .23); });
fig($('#m-crystal'), (c, w, h, t) => { // molecules turning between two flat plates
  const k = (wave(t) + 1) / 2, x0 = w * .15, x1 = w * .85, y0 = h * .34, y1 = h * .72; c.fillStyle = LENS + '66'; c.fillRect(x0, y0, x1 - x0, y1 - y0); for (const y of [y0, y1]) line(c, [[x0, y], [x1, y]], 3);
  for (let i = 0; i < 15; i++) for (let j = 0; j < 4; j++) { const x = mix(x0 + 12, x1 - 12, i / 14), y = mix(y0 + 15, y1 - 15, j / 3), d = (i / 14 - .5) * 2, a = (1 - d * d) * k * Math.PI / 2, l = 7.5; line(c, [[x - Math.cos(a) * l, y - Math.sin(a) * l], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 3, a > .5 ? OX : INK); } });
fig($('#m-slide'), (c, w, h, t) => { // two matching wavy plates sliding across each other
  const k = wave(t) * w * .085, x = w / 2, r = w * .30, y = h * .52, pr = u => (u * u * u - u * .62) * h * .20; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x - r + s * k, y + s * h * .20); for (let i = -30; i <= 30; i++) { const u = i / 30; c.lineTo(x + u * r + s * k, y + s * h * .035 + pr(u)); } c.lineTo(x + r + s * k, y + s * h * .20); c.closePath(); c.fillStyle = s < 0 ? LENS : '#a9ad6c'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); }
  const a = Math.sign(k) || 1; for (const s of [-1, 1]) { const yy = y + s * h * .29, d = s * a; line(c, [[x - 16 * d, yy], [x + 16 * d, yy]], 2.4, OX); line(c, [[x + 9 * d, yy - 6], [x + 16 * d, yy], [x + 9 * d, yy + 6]], 2.4, OX); } });

/* ---- closed loop: ask, move, measure, correct ---- */
const loop = $('#loop');
if (loop) {
  let y = -3.25, v = 0, goal = -3.25, was = 0, bump = 0, hist = []; const say = $('#loopsay'), btns = $$('button', loop);
  const f = fig($('canvas', loop), (c, w, h, t) => {
    const dt = clamp(t - was, 0, .05); was = t; for (let i = 0; i < 4; i++) { v += ((goal - y) * 26 - v * 5.6 + bump) * dt / 4; y += v * dt / 4; } bump *= .90; hist.push([t, y, goal]); while (hist.length && hist[0][0] < t - 7) hist.shift();
    const X = q => w - 14 - (t - q) / 7 * (w - 28), Y = q => h * .5 - q / 5.2 * h * .42; for (const q of [-4, -2, 0, 2, 4]) { line(c, [[0, Y(q)], [w, Y(q)]], 1, '#ffffff1f'); c.fillStyle = '#ffffffa0'; c.font = '300 13px Lexend, sans-serif'; c.fillText(q ? signed(q).slice(0, 2) + ' D' : '0', 4, Y(q) - 6); }
    c.setLineDash([5, 6]); line(c, hist.map(p => [X(p[0]), Y(p[2])]), 1.6, '#fff'); c.setLineDash([]); line(c, hist.map(p => [X(p[0]), Y(p[1])]), 4, LENS); c.beginPath(); c.arc(X(t), Y(y), 8, 0, TAU); c.fillStyle = LENS; c.fill();
    const e = Math.abs(goal - y); say.textContent = `Target ${signed(goal)} D.  Measured ${signed(y)} D.  ${e < .06 && Math.abs(v) < .4 ? 'Holding.' : 'Correcting.'}`;
  });
  btns.forEach(b => b.addEventListener('click', () => { if (b.dataset.goal) { goal = +b.dataset.goal; for (const k of btns) if (k.dataset.goal) k.setAttribute('aria-pressed', k === b); if (calm) { y = goal; f.paint(); } } else bump = (Math.random() < .5 ? -1 : 1) * 260; }));
}

/* ---- enter, adjust, swap ---- */
fig($('#u-enter'), (c, w, h, t) => { const s = '\u22123.25', k = Math.min(Math.floor((t % 4.2) * 2.6), 5), u = Math.min(w, 420); c.fillStyle = '#fff'; c.beginPath(); c.roundRect(w / 2 - u * .36, h * .28, u * .72, h * .44, 18); c.fill(); c.fillStyle = INK; c.font = `200 ${u * .17}px Lexend, sans-serif`; c.textBaseline = 'middle'; const tx = w / 2 - u * .29; c.fillText(s.slice(0, k), tx, h * .515); const tw = c.measureText(s.slice(0, k)).width; if (t % 1 < .55) line(c, [[tx + tw + 5, h * .39], [tx + tw + 5, h * .62]], 2.5, OX); }, 3);
fig($('#u-adjust'), (c, w, h, t) => { const k = ease(clamp((Math.sin(t * 1.1) + .8) / 1.6)), x = w / 2, r = h * .32, e = mix(3, 26, k), m = mix(9, 5, k); for (let i = -3; i <= 3; i++) { const y = h / 2 + i * r * .27; line(c, [[w * .06, y], [x, y], [w * .94, y + i * r * .27 * k * 1.5]], 1.4, '#7b7e80'); } c.beginPath(); c.moveTo(x - m - e, h / 2 - r); c.quadraticCurveTo(x - m + e * .55, h / 2, x - m - e, h / 2 + r); c.lineTo(x + m + e, h / 2 + r); c.quadraticCurveTo(x + m - e * .55, h / 2, x + m + e, h / 2 - r); c.closePath(); c.fillStyle = LENS; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); }, 1.4);
fig($('#u-swap'), (c, w, h, t) => { const q = (t * .32) % 2, k = ease(clamp(q < 1 ? q * 2 - .5 : 2.5 - (q - 1) * 2 - 1.5 + 0, 0, 1)), R = Math.min(h * .30, w * .17), xs = [w * .27, w * .73], cols = [LENS, '#d9a99a']; xs.forEach((x, i) => { c.beginPath(); c.arc(x, h * .52, R, 0, TAU); c.fillStyle = cols[i]; c.fill(); const wear = i ? k : 1 - k; for (const s of [-1, 1]) { c.save(); c.globalAlpha = mix(.25, 1, wear); c.beginPath(); c.arc(x + s * R * .36, h * .50, mix(R * .15, R * .075, wear), 0, TAU); c.fillStyle = INK; c.fill(); c.restore(); } }); glasses(c, mix(xs[0], xs[1], k), h * .50 - Math.sin(k * Math.PI) * h * .20, R * .125, INK, 'rgba(255,255,255,.35)'); }, 1);

/* ---- what we are building towards ---- */
const aims = {
  range(c, w, h, t) { const k = Math.sin(t * .8), x = w / 2, r = h * .34, e = k * 22; c.beginPath(); c.moveTo(x - 15 + e * .4, h / 2 - r); c.quadraticCurveTo(x - 15 - e * 1.4, h / 2, x - 15 + e * .4, h / 2 + r); c.lineTo(x + 15 - e * .4, h / 2 + r); c.quadraticCurveTo(x + 15 + e * 1.4, h / 2, x + 15 - e * .4, h / 2 - r); c.closePath(); c.fillStyle = LENS; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); },
  clear(c, w, h, t) { const u = h * .20, x = w / 2, y = h / 2; c.save(); outline(c, x, y, u); c.clip(); for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) { const X = x + i * u * .34, Y = y + j * u * .34, d = Math.hypot(X - x, Y - y) / u, on = d < (t * 1.1) % 4; c.globalAlpha = on ? 1 : .22; c.beginPath(); c.arc(X, Y, on ? 2.6 : 5.5, 0, TAU); c.fillStyle = INK; c.fill(); } c.restore(); outline(c, x, y, u); c.lineWidth = 4; c.strokeStyle = INK; c.stroke(); },
  fit(c, w, h, t) { const k = ease(clamp(1.35 - Math.abs(((t * .4) % 2) - 1) * 1.7)), u = h * .19, x = w / 2, y = h / 2; for (let i = 0; i < 4; i++) { const d = (1 - k) * (i - 1.5) * w * .15; outline(c, x + d, y, u * (.90 + (i % 2) * .05)); c.lineWidth = 2; c.strokeStyle = [INK, OX, '#7f8446', INK][i]; if (i === 1) { c.fillStyle = LENS + '99'; c.fill(); } c.stroke(); } },
  hold(c, w, h, t) { const l = 1 - (t * .22) % 1, x = w / 2, y = h * .5, bw = Math.min(w * .5, 170), bh = h * .34; c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.roundRect(x - bw / 2, y - bh / 2, bw, bh, 12); c.stroke(); c.fillStyle = INK; c.fillRect(x + bw / 2 + 4, y - bh * .18, 6, bh * .36); c.fillStyle = l < .22 ? OX : LENS; c.beginPath(); c.roundRect(x - bw / 2 + 7, y - bh / 2 + 7, Math.max((bw - 14) * l, 3), bh - 14, 7); c.fill(); glasses(c, x, y, bh * .135); },
  prove(c, w, h, t) { const k = Math.floor((t * 1.3) % 6), rows = ['E', 'F P', 'T O Z', 'L P E D']; c.textAlign = 'center'; c.textBaseline = 'middle'; rows.forEach((r, i) => { const s = h * [.26, .17, .12, .085][i], y = h * [.20, .43, .61, .76][i]; c.font = `400 ${s}px Lexend, sans-serif`; c.fillStyle = i < k ? INK : '#0b0b0c2e'; c.fillText(r, w / 2, y); if (i < k) line(c, [[w / 2 + h * .48, y], [w / 2 + h * .52, y + 6], [w / 2 + h * .60, y - 7]], 3, OX); }); },
  astig(c, w, h, t) { const x = w / 2, y = h / 2, r = h * .38, s = (Math.cos(t * .7) + 1) / 2; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI, d = Math.abs(Math.cos(a - .9)) * s, n = 5; for (let j = 0; j < n; j++) { const o = (j - (n - 1) / 2) * d * 3.4; c.globalAlpha = mix(1, .24, d); const X = -Math.sin(a) * o, Y = Math.cos(a) * o; line(c, [[x - Math.cos(a) * r + X, y - Math.sin(a) * r + Y], [x + Math.cos(a) * r + X, y + Math.sin(a) * r + Y]], 2.2); } } c.globalAlpha = 1; },
};
for (const k in aims) fig($('#a-' + k), aims[k]);

/* ---- the animal: two big lenses, and a small eye behind each that slides from side to side to look ---- */
fig($('#animal'), (c, w, h, t) => {
  const phone = w < h * 1.1 || w < 700, x = w * (phone ? .5 : .70), y = h * (phone ? .24 : .50) + Math.sin(t * .7) * 9, u = Math.min(w * (phone ? .17 : .155), h * (phone ? .145 : .20)); 
  for (let i = 0; i < 70; i++) { const a = i * 127.1 % 1, b = (i * .6180339) % 1, z = .3 + (i * .377 % 1) * .7, px = ((b + t * .006 * z) % 1) * w, py = ((i * .7548 + t * .012 * z) % 1) * h; c.beginPath(); c.arc(px, py, z * 2.2, 0, TAU); c.fillStyle = `rgba(201,203,140,${.10 + .22 * z * (.6 + .4 * Math.sin(t + i))})`; c.fill(); }
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * .5) * .05); const glow = c.createRadialGradient(0, u, 0, 0, u, u * 4); glow.addColorStop(0, 'rgba(201,203,140,.16)'); glow.addColorStop(1, 'rgba(201,203,140,0)'); c.fillStyle = glow; c.fillRect(-u * 5, -u * 4, u * 10, u * 10);
  const body = new Path2D(); body.moveTo(-u * 1.55, 0); body.bezierCurveTo(-u * 1.7, u * 1.2, -u * 1.0, u * 2.0, -u * .55, u * 2.7); body.bezierCurveTo(-u * .35, u * 3.1, -u * .3, u * 3.4, -u * .22, u * 3.8); body.lineTo(u * .22, u * 3.8); body.bezierCurveTo(u * .3, u * 3.4, u * .35, u * 3.1, u * .55, u * 2.7); body.bezierCurveTo(u * 1.0, u * 2.0, u * 1.7, u * 1.2, u * 1.55, 0); body.bezierCurveTo(u * 1.2, -u * .5, -u * 1.2, -u * .5, -u * 1.55, 0); c.fillStyle = 'rgba(225,230,205,.07)'; c.fill(body); c.lineWidth = 1.6; c.strokeStyle = 'rgba(232,236,214,.75)'; c.stroke(body);
  for (let i = 1; i < 6; i++) { const q = i / 6, yy = u * (.7 + q * 2.6), ww = u * mix(1.40, .3, q ** .8); c.beginPath(); c.moveTo(-ww, yy); c.quadraticCurveTo(0, yy + u * .16, ww, yy); c.lineWidth = 1; c.strokeStyle = 'rgba(232,236,214,.30)'; c.stroke(); }
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const a = Math.sin(t * 2.1 + i * .7) * .16; c.beginPath(); c.moveTo(s * u * mix(1.3, .7, i / 3), u * (1.1 + i * .42)); c.quadraticCurveTo(s * u * (1.9 - i * .15), u * (1.2 + i * .45 + a), s * u * (2.1 - i * .22), u * (1.75 + i * .42 + a * 2)); c.lineWidth = 1.4; c.strokeStyle = 'rgba(232,236,214,.45)'; c.stroke(); }
    c.beginPath(); c.moveTo(s * u * .16, u * 3.8); c.quadraticCurveTo(s * u * .3, u * 4.6, s * u * (.55 + .06 * Math.sin(t * 1.3)), u * 5.4); c.stroke();
    const sc = Math.sin(t * 1.9) * u * .20, bx = s * u * .52 - s * sc, by = u * 1.45; // the inner eyes move together, towards each other and apart
    c.beginPath(); c.moveTo(s * u * .85 - u * .52, u * .1); c.lineTo(bx, by); c.lineTo(s * u * .85 + u * .52, u * .1); c.fillStyle = 'rgba(201,203,140,.13)'; c.fill(); c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx + s * u * .05, u * 2.0, s * u * .18, u * 2.5); c.lineWidth = 3; c.strokeStyle = '#a8283c'; c.stroke(); c.beginPath(); c.ellipse(bx, by, u * .11, u * .17, 0, 0, TAU); c.fillStyle = '#d94a58'; c.fill();
    const g = c.createRadialGradient(s * u * .85 - u * .25, -u * .3, u * .05, s * u * .85, 0, u * .78); g.addColorStop(0, 'rgba(255,255,244,.95)'); g.addColorStop(.35, 'rgba(201,203,140,.65)'); g.addColorStop(1, 'rgba(120,128,70,.35)'); c.beginPath(); c.arc(s * u * .85, 0, u * .72, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(245,246,230,.95)'; c.stroke(); }
  c.restore();
});

/* ---- finish: wipe between the two frames ---- */
const wipe = $('.wipe'); if (wipe) { const i = $('input', wipe), set = v => wipe.style.setProperty('--w', v + '%'); let own = false; i.addEventListener('input', () => { own = true; set(i.value); }); wipe.closest('.pin')?.addEventListener('progress', e => { if (own) return; const v = clamp((e.detail - .12) / .7) * 100; i.value = v; set(v); }); if (calm) set(50); }
}
