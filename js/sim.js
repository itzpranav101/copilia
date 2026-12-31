/* What an eye sees, and what the lenses do about it.
   Eye and lens are 2x2 power matrices in dioptres. Whatever power is left over
   smears each point of the scene into an ellipse, which is what defocus and
   astigmatism do on a real retina. It is an illustration, not an eye test. */
{
for (const root of document.querySelectorAll('.sim')) {
const find = i => root.querySelector('#' + i), hero = root.classList.contains('hero');
const S = window.LENS_SHAPE, canvas = root.querySelector('canvas'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
const mat = ([s, c, a]) => { const t = a * Math.PI / 180, k = Math.sin(t), q = Math.cos(t); return [s + c * k * k, -c * k * q, s + c * q * q]; };
let eye = [0, 0, 0], lens = [0, 0, 0], aim = [0, 0, 0], on = true, px = .5, py = .55, held = false, dirty = true, zoom = 0, prog, U = {}, ready = 0;

const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0,1); }`;
const FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D view,frame,mask; uniform vec2 size,at; uniform vec3 eye,lens; uniform float wide,ar; uniform int count;
vec3 look(vec2 uv,vec3 m){ if(dot(m,m)<.0004) return texture(view,uv).rgb;
  float k=.0050; mat2 A=mat2(m.x,m.y,m.y,m.z); vec3 sum=vec3(0.); float w=0.;
  float r=max(length(A[0]),length(A[1]))*k*1100.; float lod=max(0.,log2(r/5.));
  for(int i=0;i<count;i++){ float f=float(i)+.5, q=sqrt(f/float(count)), t=f*2.39996; vec2 d=A*(q*vec2(cos(t),sin(t)))*k; d.y*=ar;
    vec3 c=textureLod(view,uv+d,lod).rgb; c*=c; float b=max(c.r,max(c.g,c.b)); b*=b*b; float g=1.+3.*b*b; sum+=c*g; w+=g; }
  return sqrt(sum/w); }
void main(){
  float sa=size.x/size.y; vec2 uv=v; if(sa>ar) { float h=.5*ar/sa; uv.y=(v.y-.5)*ar/sa+clamp(.44,h,1.-h); } else uv.x=(v.x-.5)*sa/ar+.5;
  uv.y=clamp(uv.y,.001,.999);
  vec2 f=(v-at)*vec2(size.x,size.y)/(wide*size.x); f=vec2(f.x+.5,f.y*26./12.+.5);
  float in_=step(0.,f.x)*step(f.x,1.)*step(0.,f.y)*step(f.y,1.);
  float m=texture(mask,f).r*in_; vec4 g=texture(frame,f)*in_;
  vec3 c=m<.99?look(uv,eye):vec3(0.); if(m>.01){ vec3 n=look(uv,eye-lens); c=mix(c,n*vec3(.985,1.,.985),m); }
  o=vec4(g.rgb+c*(1.-g.a),1.); }`;

function fail() { canvas.replaceWith(Object.assign(new Image(), { src: 'img/town.jpg', alt: canvas.getAttribute('aria-label') || '', style: 'width:100%' })); }
function tex(unit, src, name, mip, pre) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!pre);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE);
  gl.uniform1i(gl.getUniformLocation(prog, name), unit); ready++; dirty = true;
}
const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function start() {
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  for (const n of ['size', 'at', 'eye', 'lens', 'wide', 'ar', 'count']) U[n] = gl.getUniformLocation(prog, n);
  const m = document.createElement('canvas'); m.width = 1300; m.height = 600; const c = m.getContext('2d'), u = 1300 / 15; c.fillStyle = '#000'; c.fillRect(0, 0, 1300, 600); c.fillStyle = '#fff';
  for (const s of [1, -1]) { c.beginPath(); for (const q of S.lens) c.lineTo(650 + s * (S.cx + q[0]) * u, 300 - q[1] * u); c.fill(); }
  tex(2, m, 'mask');
  image('img/town.jpg').then(i => { tex(0, i, 'view'); gl.uniform1f(U.ar, i.width / i.height); }).catch(fail);
  image('img/frame.webp').then(i => tex(1, i, 'frame', false, true)).catch(fail);
  // Full detail when still; drops detail while moving if the device can't keep up.
  let speed = 1, moving = false, rest = 0, still = false;
  const fit = () => { const r = Math.min(devicePixelRatio || 1, 1.5) * (moving ? speed : 1), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  new ResizeObserver(() => { dirty = true; }).observe(canvas);
  let seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(canvas);
  let last = performance.now(), prev = last;
  const loop = t => {
    const dt = Math.min((t - last) / 1000, .5); last = t; const goal = on ? aim : [0, 0, 0]; let gap = 0;
    lens = lens.map((v, i) => { const d = goal[i] - v; gap = Math.max(gap, Math.abs(d)); return calm || Math.abs(d) < .004 ? goal[i] : v + d * (1 - Math.exp(-dt * 2.6)); });
    if (gap > .004) dirty = true;
    root.dispatchEvent(new CustomEvent('focuschange', { detail: gap < .12 }));
    if (dirty && !still) { if (moving && t - prev > 34) speed = Math.max(.35, speed * .82); moving = true; rest = t; } else if (moving && t - rest > 160) { moving = false; still = true; dirty = true; }
    prev = t;
    if (seen && dirty && ready >= 3) { dirty = still = false; fit(); gl.uniform1i(U.count, moving ? 48 : 90); gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(U.size, canvas.width, canvas.height); const wd = (canvas.clientWidth < 700 ? 1.06 : hero ? .56 : .60) * Math.pow(20, zoom); const z = Math.min(zoom * 1.7, 1), e = z * z * (3 - 2 * z); gl.uniform2f(U.at, px * (1 - e) + (.5 - .2033 * wd) * e, (1 - py) * (1 - e) + .5 * e); gl.uniform1f(U.wide, wd); gl.uniform3fv(U.eye, eye); gl.uniform3fv(U.lens, lens); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
if (gl) { try { start(); } catch (e) { console.error(e); fail(); } } else fail();

if (hero) {
  const you = [-3.25, -.75, 95]; eye = mat(you); setTimeout(() => { aim = mat(you); dirty = true; }, calm ? 0 : 1300); py = innerWidth < 700 ? .40 : .43;
  if (!calm) root.addEventListener('progress', e => { const z = Math.min(Math.max((e.detail - .12) / .52, 0), 1); if (z !== zoom) { zoom = z; dirty = true; } });
}
const move = e => { const b = canvas.getBoundingClientRect(); px = Math.min(Math.max((e.clientX - b.left) / b.width, .1), .9); py = Math.min(Math.max((e.clientY - b.top) / b.height, .15), .85); dirty = true; };
canvas.addEventListener('pointerdown', e => { held = true; move(e); }); canvas.addEventListener('pointermove', e => { if (held) move(e); });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => held = false);
canvas.addEventListener('keydown', e => { const d = { ArrowLeft: [-.04, 0], ArrowRight: [.04, 0], ArrowUp: [0, -.05], ArrowDown: [0, .05] }[e.key]; if (d) { e.preventDefault(); px = Math.min(Math.max(px + d[0], .1), .9); py = Math.min(Math.max(py + d[1], .15), .85); dirty = true; } });

const sign = v => (v > 0 ? '+' : v < 0 ? '\u2212' : '') + Math.abs(v).toFixed(2), set = (id, t) => { const e = find(id); if (e) e.textContent = t; };
const state = find('state'); let was = null;
root.addEventListener('focuschange', e => { const t = !on ? 'Lenses off' : e.detail ? 'In focus' : 'Adjusting'; if (t !== was) { was = t; if (state) state.textContent = t; } });
const write = r => { set('sph', sign(r[0])); set('cyl', sign(r[1])); set('axis', r[1] ? r[2] + '°' : 'none'); };

// Two people, one pair of glasses (home page)
const people = { you: [-3.25, -.75, 95], friend: [2.25, -1.25, 170] };
const who = [...root.querySelectorAll('[data-who]')];
const wear = n => { const r = people[n]; eye = mat(r); aim = mat(r); dirty = true; write(r); for (const b of who) b.setAttribute('aria-pressed', b.dataset.who === n); };
if (who.length) { for (const b of who) b.addEventListener('click', () => wear(b.dataset.who)); wear('you'); lens = [0, 0, 0];
  if (!calm) { let timer; const stop = () => { clearTimeout(timer); io.disconnect(); }; const io = new IntersectionObserver(e => { clearTimeout(timer); if (e[0].isIntersecting) timer = setTimeout(() => { stop(); wear('friend'); }, 4200); }, { threshold: .7 }); io.observe(canvas); root.addEventListener('pointerdown', stop); root.addEventListener('click', stop); root.addEventListener('keydown', stop); } }

// Your own numbers (try page)
const dial = ['s', 'c', 'a'].map(i => find(i));
if (dial[0]) {
  const power = find('power'), read = () => { const r = dial.map(d => +d.value); eye = mat(r); aim = mat(r); dirty = true; write(r); };
  for (const d of dial) d.addEventListener('input', read);
  for (const b of root.querySelectorAll('[data-rx]')) b.addEventListener('click', () => { const to = b.dataset.rx.split(',').map(Number), from = dial.map(d => +d.value), t0 = performance.now();
    const go = t => { const k = calm ? 1 : Math.min((t - t0) / 700, 1), e = 1 - (1 - k) ** 3; dial.forEach((d, i) => d.value = from[i] + (to[i] - from[i]) * e); if (k === 1) dial.forEach((d, i) => d.value = to[i]); read(); if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); });
  power.addEventListener('click', () => { on = !on; power.setAttribute('aria-pressed', on); power.textContent = on ? 'Turn lenses off' : 'Turn lenses on'; });
  read();
}
}
}
