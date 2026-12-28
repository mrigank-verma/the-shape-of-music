{
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const LO = 21, HI = 108, W = 11, D = 5, H = 2.9;              // piano range; world size of time, pitch, volume
const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const pitchName = p => NAMES[p % 12] + (Math.floor(p / 12) - 1);
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const pz = p => D / 2 - (p - LO) / (HI - LO) * D;
const decode = s => {
  const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)), v = new DataView(b.buffer), out = [];
  for (let i = 0, t = 0; i < b.length; i += 8) { t += v.getUint16(i, true); out.push({ t: t / 100, d: v.getUint16(i + 2, true) / 100, ped: v.getUint16(i + 4, true) / 100, p: b[i + 6], v: b[i + 7] }); }
  return out;
};
const snd = p => !!(p.pcm || p.levels);                       // a sound recording, not notes
const pieces = PIECES.map(p => ({ ...p, ...sourceOf(p.id, ROSTER[p.id].def), perf: ROSTER[p.id].def, album: !!ROSTER[p.id].list.find(q => q[0] === ROSTER[p.id].def)[2], facts: '' })); // notes arrive when a piece is opened
function finish(p) {
  p.len = Math.max(...p.notes.map(n => n.t + n.d));
  const ps = p.notes.map(n => n.p), top = p.notes.reduce((a, n) => n.v > a.v ? n : a);
  p.facts = `${mmss(p.len)} long, ${p.notes.length.toLocaleString('en')} notes, ${pitchName(ps.reduce((a, b) => Math.min(a, b)))} to ${pitchName(ps.reduce((a, b) => Math.max(a, b)))}, loudest at ${mmss(top.t)}`;
  return p;
}

const { fft, N, win } = SoundTools;
// ---- the volume scale: height grows with the square of the key strike, up to the hardest strikes in the piece ----
const peakOf = p => snd(p) ? 1 : p.peak || PEAK[p.id] || (p.ownPeak ||= Math.max(40, p.notes.reduce((m, n) => Math.max(m, n.v), 0)));
const lift = (v, peak) => Math.min(1, (v / peak) ** 2), drop = (h, peak) => Math.sqrt(Math.max(0, h)) * peak;   // volume -> height and back
// ---- heights: a grid of volume (0-1) over time and pitch ----
function heights(p, a, b, nt, np) {
  const g = new Float32Array(nt * np);
  if (p.levels) return saved(p, a, b, nt, np, g);
  if (p.pcm) return spectrum(p, a, b, nt, np, g);
  const dt = (b - a) / (nt - 1), st = np > 100 ? .9 : 1.1;    // st: ridge half-width in semitones
  for (const n of p.notes) {
    if (n.t > b || n.t + n.d < a) continue;
    const i0 = (n.t - a) / dt, i1 = (n.t + n.d - a) / dt, c = (n.p - LO) / (HI - LO) * (np - 1), sr = st / (HI - LO) * (np - 1);
    for (let i = Math.max(0, Math.floor(i0 - 2)); i <= Math.min(nt - 1, Math.ceil(i1 + 2)); i++) {
      const u = i < i0 ? i0 - i : i > i1 ? i - i1 : 0, ft = Math.exp(-u * u / 1.1) * n.v / 127;
      for (let j = Math.max(0, Math.floor(c - 3 * sr)); j <= Math.min(np - 1, Math.ceil(c + 3 * sr)); j++) {
        const h = ft * Math.exp(-((j - c) ** 2) / (2 * sr * sr)); // max, not sum: a ridge tops out at the real volume
        if (h > g[i * np + j]) g[i * np + j] = h;
      }
    }
  }
  return g;
}
// a saved recording: strengths per semitone, 20 times a second
function saved(p, a, b, nt, np, g) {
  const n = p.levels.length / 88, amp = (i, k) => Math.expm1(p.levels[clamp(i, 0, n - 1) * 88 + Math.min(87, k)]);
  if (!p.top) { let m = 0; for (const v of p.levels) m = Math.max(m, v); p.top = Math.expm1(m); }
  for (let i = 0; i < nt; i++) {
    const t = a + (b - a) * i / (nt - 1), u = ((p.warp ? p.warp(t) : t) - p.start) / .05, f = Math.floor(u);
    for (let j = 0; j < np; j++) { const k = 87 * j / (np - 1), q = Math.floor(k), w = k - q, x = (1 - w) * amp(f, q) + w * amp(f, q + 1), y = (1 - w) * amp(f + 1, q) + w * amp(f + 1, q + 1); g[i * np + j] = clamp(1 + 20 * Math.log10((x + (y - x) * (u - f)) / p.top + 1e-9) / 60, 0, 1); }
  }
  return g;
}
function spectrum(p, a, b, nt, np, g) {
  const re = new Float32Array(N), im = new Float32Array(N), mag = new Float32Array(N / 2);
  let top = 1e-9;
  for (let i = 0; i < nt; i++) {
    const t = a + (b - a) * i / (nt - 1), s = Math.round((p.warp ? p.warp(t) : t) * p.rate) - N / 2;
    for (let k = 0; k < N; k++) { re[k] = (p.pcm[s + k] || 0) * win[k]; im[k] = 0; }
    fft(re, im);
    for (let k = 0; k < N / 2; k++) mag[k] = Math.hypot(re[k], im[k]);
    for (let j = 0; j < np; j++) {
      const f = m => 440 * 2 ** ((m - 69) / 12) * N / p.rate, m = LO + (HI - LO) * j / (np - 1), c = f(m), k = Math.floor(c);
      let v = mag[k] + (mag[k + 1] - mag[k]) * (c - k);
      for (let q = Math.ceil(f(m - .5)); q <= f(m + .5) && q < N / 2; q++) v = Math.max(v, mag[q]);
      g[i * np + j] = v; if (v > top) top = v;
    }
  }
  p.top ??= top;                                               // one reference level for every window of a piece
  for (let i = 0; i < g.length; i++) g[i] = clamp(1 + 20 * Math.log10(g[i] / p.top + 1e-9) / 60, 0, 1);
  return g;
}

// ---- scene ----
const T = window.THREE, view = $('view');
let gl;
try { gl = new T.WebGLRenderer({ canvas: view, antialias: true, alpha: true }); } catch { $('msg').textContent = 'This page needs WebGL to draw in 3D, and your browser could not start it.'; }
if (gl) {
const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, .5, 200), root = new T.Group();
scene.add(root, new T.HemisphereLight(0xffffff, 0x6a4038, .85));
const sun = new T.DirectionalLight(0xfff1dc, .85); sun.position.set(-6, 7, 3); scene.add(sun);
const inks = {}, stopsOf = id => inks[id] ||= rampOf(id).map((c, i) => [i / 4, new T.Color(c)]);   // see colors.js
const shade = (h, out, stops) => { let i = 1; while (i < 4 && h > stops[i][0]) i++; const [a, c] = stops[i - 1], [b, d] = stops[i]; return out.copy(c).lerp(d, clamp((h - a) / (b - a), 0, 1)); };
const slab = new T.Mesh(new T.BoxGeometry(W, .12, D), new T.MeshStandardMaterial({ color: 0x17100f, roughness: .5 })); slab.position.y = -.075; root.add(slab);
const line = (pts, color, opacity) => new T.LineSegments(new T.BufferGeometry().setFromPoints(pts.map(p => new T.Vector3(...p))), new T.LineBasicMaterial({ color, transparent: true, opacity }));
const head = new T.Group();
const pane = new T.Mesh(new T.PlaneGeometry(D, H), new T.MeshBasicMaterial({ color: 0xa87400, transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false }));
pane.rotation.y = Math.PI / 2; pane.position.y = H / 2;
head.add(pane, line([[0, 0, -D / 2], [0, H, -D / 2], [0, H, -D / 2], [0, H, D / 2], [0, H, D / 2], [0, 0, D / 2], [0, 0, D / 2], [0, 0, -D / 2]], 0xa87400, 1));
root.add(head);
const post = line([[0, 0, 0], [0, H, 0]], 0x2a1a14, .8); root.add(post);
const c0 = new T.Color();
function surface(p, a, b, nt, np) {
  const g = heights(p, a, b, nt, np), peak = peakOf(p) / (snd(p) ? 1 : 127), geo = new T.PlaneGeometry(1, 1, np - 1, nt - 1), pos = geo.attributes.position, ink = stopsOf(p.color || p.id), col = new Float32Array(nt * np * 3);
  for (let i = 0, k = 0; i < nt; i++) for (let j = 0; j < np; j++, k++) {
    g[k] = lift(g[k], peak); pos.setXYZ(k, -W / 2 + W * i / (nt - 1), g[k] * H, D / 2 - D * j / (np - 1));
    shade(g[k] ** .8, c0, ink); col.set([c0.r, c0.g, c0.b], k * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.computeVertexNormals();
  return new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide }));
}
function bars(p, a, b) {
  const ns = p.notes.filter(n => n.t < b && n.t + n.d > a), box = new T.BoxGeometry(1, 1, 1); box.translate(.5, .5, 0);
  const m = new T.InstancedMesh(box, new T.MeshStandardMaterial({ roughness: .55 }), ns.length), M = new T.Matrix4(), ink = stopsOf(p.id), s = W / (b - a), w = D / (HI - LO) * .72;
  ns.forEach((n, i) => {
    const x0 = Math.max(n.t, a), x1 = Math.min(n.t + n.d, b), h = lift(n.v, peakOf(p));
    M.makeScale(Math.max(.012, (x1 - x0) * s - .006), h * H, w); M.setPosition((x0 - a) * s - W / 2, 0, pz(n.p));
    m.setMatrixAt(i, M); m.setColorAt(i, shade(h ** .8, c0, ink));
  });
  m.userData.ns = ns; return m;
}
// ---- one curve for the whole texture: the combined volume, at the average pitch of what is being played ----
// Loud notes count most in both. h: height 0-1, z: across the pitch axis, v: volume 0-1, p: average pitch.
function overall(p, a, b, n = 420) {
  const peak = peakOf(p), wide = Math.max(.4, (b - a) / 220), c = Array.from({ length: n }, (_, i) => ({ t: a + (b - a) * i / (n - 1) })), at = t => (t - a) / (b - a) * (n - 1);
  const V = new Float64Array(n), K = new Float64Array(n), M = new Float64Array(n), Q = new Float64Array(n);
  if (snd(p)) {
    const np = 88, g = heights(p, a, b, n, np), s = wide / (b - a) * (n - 1);
    for (let i = 0; i < n; i++) for (let k = Math.max(0, Math.ceil(i - 3 * s)); k <= Math.min(n - 1, i + 3 * s); k++) {
      const w = Math.exp(-((k - i) ** 2) / (2 * s * s)); let top = 0;
      for (let j = 0; j < np; j++) { const x = g[k * np + j], y = w * x ** 8; if (x > top) top = x; M[i] += y * (LO + (HI - LO) * j / (np - 1)); Q[i] += y; }
      V[i] += w * top; K[i] += w;
    }
    c.forEach((o, i) => { o.v = V[i] / K[i]; });
  } else {
    const spread = (x, s, f) => { const i0 = at(x.t - 3 * s), i1 = at(x.t + 3 * s); for (let i = Math.max(0, Math.ceil(i0)); i <= Math.min(n - 1, i1); i++) f(i, Math.exp(-((c[i].t - x.t) ** 2) / (2 * s * s))); };
    for (const x of p.notes) { spread(x, wide, (i, w) => { V[i] += w * x.v ** 4; K[i] += w; }); spread(x, wide * 2.4, (i, w) => { w *= x.v ** 2; M[i] += w * x.p; Q[i] += w; }); }
    c.forEach((o, i) => { o.v = K[i] > 1e-9 ? (V[i] / K[i]) ** .25 / 127 : null; });
  }
  c.forEach((o, i) => { o.p = Q[i] > 1e-9 ? M[i] / Q[i] : null; });
  for (const k of ['v', 'p']) for (let i = 0; i < n; i++) if (c[i][k] == null) { // between notes: straight on to the next one
    let l = i - 1, r = i; while (r < n && c[r][k] == null) r++; const x = c[l]?.[k] ?? c[r]?.[k] ?? 0, y = c[r]?.[k] ?? x;
    for (let q = i; q < r; q++) c[q][k] = x + (y - x) * (q - l) / (r - l);
  }
  for (const o of c) { o.h = lift(snd(p) ? o.v : o.v * 127, peak); o.z = pz(o.p); }
  return c;
}
function curve(p, a, b, pts = overall(p, a, b)) {
  const ink = stopsOf(p.color || p.id), n = pts.length, v = pts.map((o, i) => new T.Vector3(-W / 2 + W * i / (n - 1), o.h * H, o.z)), path = new T.CatmullRomCurve3(v, false, 'centripetal'); path.arcLengthDivisions = 2000;
  const paint = (geo, least = 0) => { const y = geo.attributes.position, col = new Float32Array(y.count * 3); for (let i = 0; i < y.count; i++) { shade(Math.max(least, clamp(y.getY(i) / H, 0, 1) ** .6), c0, ink); col.set([c0.r, c0.g, c0.b], i * 3); } geo.setAttribute('color', new T.BufferAttribute(col, 3)); return geo; };
  const m = new T.Mesh(paint(new T.TubeGeometry(path, 1200, .055, 8)), new T.MeshStandardMaterial({ vertexColors: true, roughness: .45 }));
  const drop = new T.PlaneGeometry(1, 1, n - 1, 1), q = drop.attributes.position; v.forEach((o, i) => { q.setXYZ(i, o.x, o.y, o.z); q.setXYZ(n + i, o.x, 0, o.z); }); // a veil down to the floor, to show where the curve stands
  m.add(new T.Mesh(paint(drop, .55), new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .6, side: T.DoubleSide, depthWrite: false })));
  m.add(new T.Line(new T.BufferGeometry().setFromPoints(v.map(o => new T.Vector3(o.x, .012, o.z))), new T.LineBasicMaterial({ color: 0xffe6d0, transparent: true, opacity: .75 }))); // its path on the floor
  m.userData.pts = pts; return m;
}
const free = o => { if (o) { o.children.forEach(k => { k.geometry.dispose(); k.material.dispose(); }); root.remove(o); o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } };

let cur, mesh, grid, pos = 0, form = 'land', span = 0, range = [0, 1], yaw = -.42, tilt = .55, zoom = 1, lens = 28, grow = 1, dirty = true, ticks = [];
const step = (len, n) => [1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find(s => len / s <= n) || 1200;
function build(animate) {
  if (!cur.notes && !snd(cur)) return;                         // still loading
  free(mesh);
  const a = span ? Math.min(Math.floor(pos / span) * span, Math.max(0, cur.len - span)) : 0, b = span ? Math.min(cur.len, a + span) : cur.len;
  range = [a, b];
  mesh = form === 'line' ? curve(cur, a, b) : form === 'bars' && cur.notes ? bars(cur, a, b) : surface(cur, a, b, 420, 262);
  root.add(mesh);
  free(grid); ({ ticks, grid } = axes(a, b, snd(cur), innerWidth < 600, $('labels'), peakOf(cur))); root.add(grid);
  grow = animate && !still ? 0 : 1; dirty = true;
}
function axes(a, b, db, small, box, peak) {
  const pts = [], X = W / 2, Z = D / 2, ticks = [];
  for (let s = step(b - a, small ? 4 : 8), t = Math.ceil(a / s) * s; t <= b; t += s) { const x = (t - a) / (b - a) * W - X; pts.push([x, .004, -Z], [x, .004, Z]); ticks.push(['x', x, mmss(t)]); }
  for (let p = 24; p <= HI; p += 12) { pts.push([-X, .004, pz(p)], [X, .004, pz(p)]); if (p > 24 && (!small || p % 24 === 0)) ticks.push(['z', pz(p), pitchName(p)]); }
  for (const [h, l] of db ? [[1 / 3, '−40 dB'], [2 / 3, '−20 dB'], [1, '0 dB']] : (small ? [40, 80, 120] : [40, 60, 80, 100, 120]).filter(v => v <= peak * 1.03).map(v => [v, v])) ticks.push(['y', lift(h, peak) * H, l]);
  ticks.push(['x', 0, 'Time', 1], ['z', small ? -Z - .9 : 0, 'Pitch', 1], ['y', small ? H + .75 : db ? H * .72 : H / 2, 'Volume', 1]);
  box.innerHTML = ticks.map(t => `<span${t[3] ? ' class="t"' : ''}>${t[2]}</span>`).join('');
  return { ticks, grid: line(pts, 0xffe6d0, .2) };
}
function aim(cam, aspect, y, e, z, fov = 28) {
  // a narrow lens from further away keeps straight-on views flat, like a plan
  const r = 15.4 * Math.max(1, 1.95 / aspect) / z * Math.tan(14 * Math.PI / 180) / Math.tan(fov * Math.PI / 360);
  const mid = .3 - .3 * Math.max(0, Math.cos(e)) * Math.min(1, e * 2); // leave room under the front corner
  cam.fov = fov;
  cam.aspect = aspect; cam.position.set(Math.sin(y) * Math.cos(e) * r, mid + Math.sin(e) * r, Math.cos(y) * Math.cos(e) * r);
  cam.up.set(0, 1, 0); cam.lookAt(0, mid, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
const v3 = new T.Vector3();
function place(w, h, { box, ticks, camera, yaw, post }) {
  const at = (x, y, z) => { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * w, (1 - v3.y) / 2 * h]; };
  const sx = Math.sin(yaw) >= 0 ? 1 : -1, sz = Math.cos(yaw) >= 0 ? 1 : -1, X = W / 2, Z = D / 2, mid = at(0, 0, 0);
  // each axis is labelled on the edge nearest the viewer; the volume axis stands on the outer corner
  const edge = { x: k => [k, 0, sz * Z], z: k => [sx * X, 0, k], y: k => [-sx * X, k, sz * Z] };
  const ends = { x: [-X, X], z: [-Z, Z], y: [0, H] }, info = {};
  for (const a in edge) {
    const p = at(...edge[a](ends[a][0])), q = at(...edge[a](ends[a][1])), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let nx = -(q[1] - p[1]) / (l || 1), ny = (q[0] - p[0]) / (l || 1);
    if (nx * ((p[0] + q[0]) / 2 - mid[0]) + ny * ((p[1] + q[1]) / 2 - (a === 'y' ? (p[1] + q[1]) / 2 : mid[1])) < 0) { nx = -nx; ny = -ny; }
    info[a] = { nx, ny, hide: l < 17 * ticks.filter(t => t[0] === a && !t[3]).length }; // edge-on: labels would pile up
  }
  post.position.set(-sx * X, 0, sz * Z); post.visible = !info.y.hide;
  const els = box.children;
  ticks.forEach(([a, k, , title], i) => {
    const e = info[a], el = els[i], p = at(...edge[a](k)), off = !title || (w < 600 && a !== 'x') ? (a === 'x' && !title ? Math.max(15, h * .034) : 15) : a === 'x' ? Math.max(40, h * .034 + 26) : a === 'z' ? 58 : 48;
    el.hidden = e.hide;
    const x = p[0] + e.nx * off, y = p[1] + e.ny * off, ax = Math.abs(e.nx) < .35 ? -50 : e.nx > 0 ? 0 : -100;
    if (el.hidden) return;
    const ew = el.offsetWidth, left = clamp(x + ax / 100 * ew, 6, w - ew - 6);
    el.style.transform = `translate(${left}px,${clamp(y, 10, h - 12)}px) translateY(-50%)`;
  });
}
let size = [0, 0];
function fit() { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (w && h) { size = [w, h]; gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); dirty = true; } }
function frame() {
  requestAnimationFrame(frame);
  if (solo.on) advance();
  if ($('solo').hidden || !dirty || !mesh || thumbing) return;
  if (grow < 1) grow = Math.min(1, grow + .045);
  mesh.scale.y = Math.max(.001, 1 - (1 - grow) ** 3);
  head.position.x = (clamp(pos, ...range) - range[0]) / (range[1] - range[0]) * W - W / 2;
  aim(camera, size[0] / size[1], yaw, tilt, zoom, lens); place(...size, { box: $('labels'), ticks, camera, yaw, post }); gl.render(scene, camera);
  marks(); dirty = grow < 1;
}
// ---- the parts of the piece, named along the far edge of the graph ----
let parts = [], partsFor = null;
async function sections() {
  const p = cur; parts = []; partsFor = p; $('parts').replaceChildren(); $('parts').hidden = true; dirty = true;
  try { const l = await partsOf(p.id, p.perf); if (partsFor !== p || !l.length) return; parts = l; $('parts').hidden = false;
    $('parts').replaceChildren(...parts.map(q => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q.name; b.title = 'Jump to ' + mmss(q.t); b.onclick = () => leap(q.t + .01); return q.el = b; })); dirty = true;
  } catch (e) { console.warn(e); }
}
// One row, each name above its place in the shape. Names that would collide slide apart; if they can't all fit, the shortest parts step aside.
function marks() {
  if (!parts.length) return; const [w] = size, small = w < 700, [a, b] = range, sz = Math.cos(yaw) >= 0 ? -1 : 1, flat = Math.abs(Math.cos(yaw)) <= .5, gap = 4; let now = 0; parts.forEach((q, i) => { if (q.t <= pos + .02) now = i; });
  let row = []; parts.forEach((q, i) => { const end = parts[i + 1]?.t ?? cur.len; q.el.hidden = !(end > a && q.t < b && (!small || i === now)); q.el.classList.toggle('on', i === now); if (q.el.hidden) return;
    const f = (clamp(q.t, a, b) - a) / (b - a); v3.set(f * W - W / 2, H * 1.02, sz * D / 2).project(camera); row.push({ el: q.el, wide: q.el.offsetWidth, x: small ? 0 : flat ? f * w : (v3.x + 1) / 2 * w, keep: i === now ? 1e9 : Math.min(end, b) - Math.max(q.t, a) }); });
  const room = () => row.reduce((s, q) => s + q.wide + gap, 0) > w - 12;
  while (row.length > 1 && room()) { const q = row.reduce((m, q) => q.keep < m.keep ? q : m); q.el.hidden = true; row = row.filter(x => x !== q);
    for (let i = 1; i < row.length; i++) if (row[i].el.textContent === row[i - 1].el.textContent) { const q = row[i].keep < row[i - 1].keep ? row[i] : row[i - 1]; q.el.hidden = true; row = row.filter(x => x !== q); i--; } }
  row.sort((p, q) => p.x - q.x); let edge = 6; for (const q of row) { q.x = Math.max(q.x, edge); edge = q.x + q.wide + gap; }
  edge = w - 6; for (const q of [...row].reverse()) { q.x = Math.min(q.x, edge - q.wide); edge = q.x - gap; q.el.style.transform = `translateX(${q.x}px)`; }
}

// ---- small graphs ----
let thumbing = false;
function thumb(p, canvas) {
  const keep = [mesh, grid], [w, h] = [640, 360];
  thumbing = true; keep.forEach(o => o && (o.visible = false)); head.visible = post.visible = false;
  const m = surface(p, 0, p.len, 200, 132); root.add(m);
  gl.setPixelRatio(1); gl.setSize(w, h, false); aim(camera, w / h, -.42, .6, .96); gl.render(scene, camera);
  canvas.width = w; canvas.height = h; canvas.getContext('2d').drawImage(view, 0, 0);
  free(m); keep.forEach(o => o && (o.visible = true)); head.visible = post.visible = true; thumbing = false; fit();
  aim(camera, size[0] / size[1], yaw, tilt, zoom, lens); gl.render(scene, camera);
}
const own = document.createElement('div'); own.id = 'own';
own.innerHTML = '<h3>See the Shape of Your Own Music</h3><p id="note">Open a MIDI, MP3 or WAV file, or drop one here. It stays in your browser.</p><label class="file">Choose a File<input type="file" id="file" accept=".mid,.midi,audio/*"></label>';
$('list').append(own);
function card(p) { // a music file someone opened
  const b = document.createElement('button'), c = document.createElement('canvas'), h = document.createElement('h3'), s = document.createElement('p');
  h.textContent = p.title; s.textContent = `${p.by}, ${mmss(p.len)}`; b.append(c, h, s); b.setAttribute('aria-pressed', false);
  b.onclick = () => { go(p); $('stage').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); };
  p.card = b; own.before(b); return c;
}

// ---- playback ----
let ac, wave;
const players = [];
// Opening a YouTube video silences this page, however the link is opened: the press is caught before anything else can handle it.
for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click', 'auxclick', 'keydown'])
  addEventListener(type, e => { if ((type !== 'keydown' || e.key === 'Enter') && e.target.closest?.('a[href*="youtube.com"]')) players.forEach(p => p.stop()); }, { capture: true, passive: true });
// opts, for performances whose sound is a YouTube video: box to show it in, started() when play was pressed in the video, ask() when that is needed, lost(piece, was playing) when it can't be played
function player(onStop, opts = {}) {
  let bus, src, timer, t0 = 0, p0 = 0, next = 0, p, turn = 0, el, real = false, fresh = 0, rate = 1, hand = 0, pace = 1; // pace: the speed in use now
  const once = (type, s) => new Promise((ok, no) => { const done = f => () => { clearTimeout(t); el.removeEventListener(type, a); el.removeEventListener('error', b); f(); }, a = done(ok), b = done(() => no(Error('Recording not loaded'))), t = setTimeout(b, s * 1e3); el.addEventListener(type, a); el.addEventListener('error', b); });
  // the real recording: each file starts LEAD seconds before the first note
  async function tape(piece, pos, mine) {
    const want = pos + LEAD, open = async url => { el.src = url; el.preservesPitch = true; el.defaultPlaybackRate = el.playbackRate = pace; el.volume = pos > .3 ? 0 : 1; const ready = once('loadedmetadata', 20); el.play().catch(() => {}); await ready; if (mine !== turn || pos <= .3) return; const there = once('seeked', 8); el.currentTime = want; await there.catch(() => {}); };
    if (!el) { el = new Audio(); el.onpause = () => { if (!me.on || !real || !el.paused || el.ended) return; if (fresh && Date.now() - fresh < 1000) { fresh = 0; el.play().catch(() => me.stop()); } else me.stop(); }; } // paused from outside, such as a headset button; browsers also sometimes pause by themselves just after a jump: carry on once
    const whole = async () => { const r = await fetch(piece.real); if (!r.ok) throw Error('Recording not loaded'); piece.blob ||= URL.createObjectURL(await r.blob()); };
    try { await open(piece.blob || piece.real); } catch (e) { // some browsers won't play from a server that can't send parts of a file
      if (mine !== turn) return false; if (piece.blob) throw e;
      await whole(); if (mine !== turn) return false; await open(piece.blob);
    }
    if (mine !== turn) return false;
    if (pos > .3 && Math.abs(el.currentTime - want) > 1.5) { // the server can't jump ahead: fetch the whole file first
      await whole(); if (mine !== turn) return false; await open(piece.blob); if (mine !== turn) return false;
    }
    el.volume = 1; await el.play(); return mine === turn;
  }
  const beat = () => p0 + (ac.currentTime - t0) * pace, now = () => clamp(real ? el.currentTime - LEAD : beat(), 0, p.len);
  // when the last sound has died away: past the last key, for as long as the pedal is held and a moment for the strings to stop
  const quiet = () => real ? el.ended : p.pcm ? beat() >= p.len : beat() >= (p.rings ||= p.notes.reduce((m, n) => Math.max(m, n.t + Math.max(n.d, n.ped || 0)), 0) + .8);
  function voice(n, when) {
    if (pace !== 1) n = { ...n, d: n.d / pace, ped: n.ped / pace };
    if (Piano.voice(ac, bus, n, when)) return;                  // below: a plain tone, only if the piano couldn't load
    const o = ac.createOscillator(), g = ac.createGain(), tau = clamp(1.5 * 2 ** ((60 - n.p) / 24), .2, 3), end = when + clamp(Math.max(n.d, n.ped), .08, 4);
    o.setPeriodicWave(wave); o.frequency.value = 440 * 2 ** ((n.p - 69) / 12);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime((n.v / 127) ** 2 * .3, when + .005);
    g.gain.setTargetAtTime(0, when + .006, tau); g.gain.setTargetAtTime(0, end, .07);
    o.connect(g).connect(bus); o.start(when); o.stop(end + .45);
  }
  function pump() { const lim = beat() + 1.4 * pace; while (next < p.notes.length && p.notes[next].t < lim) { const n = p.notes[next++]; if (!hand || n.h === hand) voice(n, Math.max(ac.currentTime, t0 + (n.t - p0) / pace)); } }
  let onTube = false, over = false;
  const video = opts.box && tubePlayer(opts.box, {
    resumed(piece) { turn++; el?.pause(); p = piece; piece.asked = 0; real = over = false; onTube = me.on = true; opts.started(); },
    stopped(ended) { if (!me.on || !onTube) return; if (ended) over = true; else me.stop(); },
    failed(piece, was, soft) { piece.noTube = soft ? 'slow' : 'gone'; me.stop(); video.hide(); opts.lost(piece, was); }
  });
  let busy = 0;
  const me = {
    get active() { return me.on || busy > 0; },               // playing, or about to
    async start(piece, pos) { const id = busy = turn + 1; try { return await me.begin(piece, pos); } finally { if (busy === id) busy = 0; } },
    on: false, now: () => onTube ? clamp(video.now(), 0, p.len) : now(), quiet: () => onTube ? over || video.now() > p.len + (p.ytTail ?? 6) : quiet(),
    get piece() { return p; },
    eject() { me.stop(); video?.hide(); },                      // another piece or performer: put the video away
    live(r, h) { if (!me.on || !onTube || h || hand) return false; rate = r; video.speed(r); return true; }, // change speed without stopping
    stop() {
      turn++; busy = 0; el?.pause(); if (!me.on) { video?.pause(); return; } me.on = false; clearInterval(timer);
      if (onTube) { onTube = false; video.pause(); onStop(); return; }
      if (real) { onStop(); return; }
      const b = bus; b.gain.setTargetAtTime(0, ac.currentTime, .02); setTimeout(() => b.disconnect(), 200);
      if (src) { src.stop(ac.currentTime + .15); src = null; }
      onStop();
    },
    async begin(piece, pos) {
      const mine = ++turn; el?.pause(); pace = piece.pcm ? 1 : rate; onTube = over = false;
      if (video && piece.tube && !piece.noTube && !hand) {
        try {
          const ok = await video.play(piece, pos, rate, () => mine === turn); if (mine !== turn) return false; p = piece;
          if (ok) { piece.asked = 0; real = false; onTube = me.on = true; return true; }
          if (!piece.asked) { piece.asked = 1; opts.ask(); return false; }
          throw Error('The video did not start');
        } catch (e) { if (mine !== turn) return false; console.warn(e); piece.noTube = e.soft ? 'slow' : 'gone'; opts.lost(piece, false); } // fall back to the piano
      }
      video?.hide();
      if (piece.real && !piece.lost && !hand) {
        try { if (!await tape(piece, pos, mine)) return false; p = piece; real = me.on = true; fresh = Date.now(); if (el.paused && !el.ended) el.play().catch(() => me.stop()); return true; }
        catch (e) { if (mine !== turn) return false; console.warn(e); el.pause(); piece.lost = true; } // fall back to the piano
      }
      ac ||= new AudioContext(); await ac.resume();
      if (piece.notes) await Piano.prepare(ac, piece.notes.filter(n => n.t >= pos - .01), pos + 12);
      if (mine !== turn) return false;                          // paused or changed while loading
      wave ||= ac.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, .42, .22, .12, .06, .04, .02, .01]));
      p = piece; bus = ac.createGain(); bus.connect(p.pcm ? ac.destination : Piano.output(ac));
      t0 = ac.currentTime + .06; p0 = pos; real = false; me.on = true;
      if (p.pcm) { src = ac.createBufferSource(); src.buffer = p.buffer; src.connect(bus); src.start(t0, pos); }
      else { next = p.notes.findIndex(n => n.t >= pos); if (next < 0) next = p.notes.length; pump(); timer = setInterval(pump, 150); }
      return true;
    },
    tune(r, h) { rate = r; hand = h; },                         // speed and hand from the next start on
    hop(t) {                                                    // jump without a gap, for loops
      if (!me.on || p.pcm) return false;
      if (onTube) { video.seek(t); return true; }
      if (real) { const s = el.seekable; if (!s.length || s.end(s.length - 1) < t + LEAD) return false; fresh = Date.now(); el.currentTime = t + LEAD; return true; }
      const b = bus; b.gain.setTargetAtTime(0, ac.currentTime, .03); setTimeout(() => b.disconnect(), 250); bus = ac.createGain(); bus.connect(Piano.output(ac));
      t0 = ac.currentTime + .03; p0 = t; next = p.notes.findIndex(n => n.t >= t - .02); if (next < 0) next = p.notes.length; pump(); return true;
    }
  };
  players.push(me); return me;
}
const LEAD = .15;
const solo = player(() => { $('play').textContent = 'Play'; }, { box: $('tube'), started: () => { $('play').textContent = 'Pause'; tell(); shift(); }, ask: () => { $('facts').textContent = 'Press play in the video to start the recording. To hear a piano version instead, press the Play button here again.'; }, lost: (p, was) => { tell(); if (was && p === cur) start(); } }), halt = solo.stop;
async function start() {
  if (!cur.notes && !cur.pcm) return;
  if (pos >= cur.len - .05) pos = 0;
  $('play').textContent = 'Loading…';
  try { if (!await solo.start(cur, pos)) { if (!solo.on) $('play').textContent = 'Play'; return; } } catch { $('clock').textContent = 'Sound unavailable'; $('play').textContent = 'Play'; return; }
  $('play').textContent = 'Pause'; tell(); shift();
}
function advance() { pos = solo.now(); show(); shift(); dirty = true; if (solo.quiet()) { pos = cur.len; show(); halt(); } }
function shift() { if (span && (pos < range[0] || (pos >= range[1] && range[1] < cur.len - .01))) build(false); }
const leap = t => { const was = solo.active; halt(); pos = clamp(t, 0, cur.len); show(); shift(); dirty = true; if (was) start(); };
const score = withGuide(scorePanel($('score'), $('scoreOn'), leap), $('guide'), $('guideOn'), leap);
// a visitor's performance has no score timing of its own: line it up with the piece's first performer and borrow theirs
function follow() {
  const r = ROSTER[cur.id]; if (!r) { score.show(null); return; }
  if (!String(cur.perf).startsWith('add-')) { score.show(cur.id, cur.perf); return; }
  const me = cur, base = pieces.find(p => p.id === cur.id); if (!base?.notes) { score.show(null); return; }
  setTimeout(() => { if (cur !== me) return; try {
    const src = added.find(p => p.id === me.perf), heard = src?.heard, m = me.line ||= alignPerformances({ notes: base.notes, len: base.len }, heard ? { ...heard, free: true } : { notes: me.notes, len: me.len, free: true }), off = heard ? heard.start : 0;
    score.show(me.id, base.perf, t => m.back(t - off), t => m.at(t) + off); score.at(pos);
  } catch (e) { console.warn(e); score.show(null); } }, 60);
}
const watchers = []; function show() { score.at(pos); for (const w of watchers) w[1](); $('seek').value = Math.round(pos / cur.len * 1000); $('seek').setAttribute('aria-valuetext', mmss(pos)); $('clock').textContent = `${mmss(pos)} / ${mmss(cur.len)}`; const w = $('wS'); w.hidden = !cur.yt; if (cur.yt) { w.href = `https://www.youtube.com/watch?v=${cur.yt}&t=${Math.floor(pos + (cur.ytAt || 0))}s`; w.textContent = cur.ytAt == null ? `Watch at ${mmss(pos)}` : cur.tube && !cur.noTube ? `Open on YouTube at ${mmss(pos)}` : `Hear the Real Recording on YouTube at ${mmss(pos)}`; } }
const noVideo = p => p.noTube === 'slow' ? 'The YouTube video didn’t load' : 'The YouTube video isn’t available here';
// what you will hear, in words
function tell() {
  const how = cur.pcm || cur.levels ? '' : cur.real && !cur.lost ? '. You hear the real recording' : cur.lost ? '. The real recording didn’t load, so you hear a piano playing the same notes' : cur.tube && !cur.noTube ? '. You hear the real recording, played from YouTube' : cur.noTube ? `. ${noVideo(cur)}, so you hear a piano playing the same notes` : cur.ytAt != null ? '. Play uses a piano playing the same notes. The real recording is on YouTube' : '. You hear a piano playing the same notes';
  $('facts').textContent = `${cur.by}. ${cur.facts}${cur.album ? ', volume estimated from a recording' : ''}${how}.`;
}
$('play').onclick = () => solo.on ? halt() : start();
$('seek').oninput = e => { const was = solo.active; halt(); pos = e.target.value / 1000 * cur.len; show(); shift(); dirty = true; if (was) start(); };

// ---- controls ----
function group(id, opts, get, set) {
  $(id).innerHTML = opts.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('');
  const mark = () => { for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.k === String(get())); };
  $(id).onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) { set(b.dataset.k); mark(); } }; mark(); return mark;
}
const markForm = group('form', [['land', 'Landscape'], ['bars', 'Single Notes'], ['line', 'One Curve']], () => form, k => { form = k; build(true); });
group('span', [[0, 'Whole Piece'], [30, '30 Seconds']], () => span, k => { span = +k; build(true); });
const CAMS = { angle: [-.42, .55], above: [0, 1.57], side: [0, .03], end: [Math.PI / 2, .05] };
let camKey = 'angle';
const markCam = group('cam', [['angle', 'An Angle'], ['above', 'Above'], ['side', 'The Side'], ['end', 'The End']], () => camKey, k => { camKey = k; [yaw, tilt] = CAMS[k]; zoom = k === 'end' ? 1.6 : 1; lens = k === 'angle' ? 28 : 5; dirty = true; });
const turn = (y, e) => { yaw += y; tilt = clamp(tilt + e, .03, 1.57); camKey = ''; markCam(); $('tip').hidden = true; dirty = true; };
const scale = f => { zoom = clamp(zoom * f, .6, 4); dirty = true; };
$('inn').onclick = () => scale(1.25); $('out').onclick = () => scale(.8);
view.onkeydown = e => { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) turn(...k); else if (e.key === '+' || e.key === '=') scale(1.25); else if (e.key === '-') scale(.8); else return; e.preventDefault(); };
let drag = null, hoverAt = null;
view.onpointerdown = e => { drag = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); hover(e); };
view.onpointermove = e => {
  if (drag) { const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (dx || dy) { drag = [e.clientX, e.clientY]; turn(-dx * .007, e.pointerType === 'mouse' ? dy * .006 : 0); } }
  else { if (!hoverAt) requestAnimationFrame(() => { const h = hoverAt; hoverAt = null; if (h && !drag) hover(h); }); hoverAt = e; }
};
view.onpointerup = view.onpointercancel = () => { drag = null; };
view.onpointerleave = () => { hoverAt = null; $('tip').hidden = true; };
const ray = new T.Raycaster();
function hover(e) {
  const r = view.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, tip = $('tip');
  if (!mesh || grow < 1) return;
  ray.setFromCamera({ x: x / r.width * 2 - 1, y: 1 - y / r.height * 2 }, camera);
  const hit = ray.intersectObjects([mesh, ...mesh.children.filter(m => m.isMesh)])[0];
  if (!hit || hit.point.y < .06) { tip.hidden = true; return; }
  let t = range[0] + (hit.point.x + W / 2) / W * (range[1] - range[0]), p = Math.round(LO + (D / 2 - hit.point.z) / D * (HI - LO)), v = drop(hit.point.y / H, peakOf(cur)) / (snd(cur) ? 1 : 127);
  if (mesh.userData.ns) { const n = mesh.userData.ns[hit.instanceId]; t = n.t; p = n.p; v = n.v / 127; }
  const pts = mesh.userData.pts; if (pts) { const o = pts[clamp(Math.round((t - range[0]) / (range[1] - range[0]) * (pts.length - 1)), 0, pts.length - 1)]; p = Math.round(o.p); v = o.v; }
  tip.innerHTML = `<b>${pts ? 'Around ' : ''}${pitchName(p)}</b>${mmss(t)}, ${pts ? 'overall volume' : 'volume'} ${snd(cur) ? Math.round((v - 1) * 60) + ' dB' : Math.round(v * 127)}`;
  tip.hidden = false;
  tip.style.left = clamp(x + 16, 4, r.width - tip.offsetWidth - 4) + 'px'; tip.style.top = clamp(y - tip.offsetHeight - 12, 4, r.height) + 'px';
}

// ---- choosing and opening pieces ----
function choose(p, at = 0) {
  turnNo++; solo.eject(); if (p.noTube === 'slow') p.noTube = null; cur = p; pos = at * p.len; $('tip').hidden = true;
  if (snd(p) && form === 'bars') form = 'land';
  $('form').children[1].disabled = snd(p); markForm();
  document.documentElement.style.setProperty('--piece', rampOf(p.id)[2]);
  $('name').textContent = p.title; tell();
  $('play').hidden = !!p.levels; whoList(); follow();
  document.querySelectorAll('#list button').forEach(b => b.setAttribute('aria-pressed', b === p.card));
  show(); build(true); sections(); for (const w of watchers) w[0]();
}
// open a piece from the list: fetch its notes the first time
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(Error('Not loaded')); }; document.body.append(s); });
async function go(p, plain) {
  const s = !plain && p.id && star(p); if (s && p.notes) { const mine = ++turnNo; halt(); try { const v = await variant(p, s); if (mine === turnNo) choose(v); return; } catch (e) { console.warn(e); if (mine !== turnNo) return; } }
  if (p.notes || snd(p)) { choose(p); return; }
  const mine = ++turnNo; halt(); $('facts').textContent = `Loading ${p.title}…`;
  try { if (!globalThis.NOTES?.[p.id]) await script(`notes/${p.id}.js`); p.notes = decode(NOTES[p.id]); finish(p); }
  catch (e) { console.warn(e); if (mine === turnNo) { $('msg').hidden = true; $('facts').textContent = `Couldn’t load ${p.title}. Check your connection and choose it again.`; } return; }
  if (mine !== turnNo) return; let v = p; if (s) try { v = await variant(p, s); } catch (e) { console.warn(e); } // couldn't load: the first performer will do
  if (mine === turnNo) { choose(v); $('msg').hidden = true; }
}
// ---- choosing who plays ----
let turnNo = 0, added = [];
// famous pianists first, led by these, then by what you can hear
const LEAD_NAMES = ['Yuja Wang', 'Evgeny Kissin', 'Lang Lang', 'Martha Argerich', 'Krystian Zimerman', 'Arthur Rubinstein', 'Daniil Trifonov'], rank = p => (LEAD_NAMES.indexOf(p[1]) + 1) || 99;
const kinds = (piece, list) => { const k = p => { const s = sourceOf(piece, p[0]); return p[2] === 1 ? s.real || s.yt ? 0 : 1 : s.real ? 2 : 3; }; return ['Famous Pianists', 'Famous Pianists, Piano Version Only', 'Competition and Student Recordings', 'Others, Piano Version Only'].map((t, i) => [t, list.filter(p => k(p) === i).sort((a, b) => rank(a) - rank(b))]).filter(g => g[1].length); };
// who a piece opens with where videos play on the page
const star = p => { const s = STARS[p.id]; return s && s !== p.perf && sourceOf(p.id, s).tube ? s : null; };
const variants = new Map();
function whoList() {
  const r = ROSTER[cur.id], sel = $('who'); $('whoBox').hidden = !r; if (!r) return;
  const group = (label, list) => { const g = document.createElement('optgroup'); g.label = label; g.append(...list.map(p => new Option(p[1], p[0]))); return g; };
  const extra = added.filter(p => p.piece === cur.id);
  sel.replaceChildren(...kinds(cur.id, r.list).map(([t, l]) => group(t, l)));
  if (extra.length) sel.append(group('Added by Visitors', extra.map(p => [p.id, p.name])));
  sel.value = cur.perf;
}
// one load per piece, shared with the compare view: a second copy would replace the first while it is in use
const rolls = {}, roll = id => rolls[id] ||= script(`performers/${id}.js`).catch(e => { delete rolls[id]; throw e; });
async function variant(base, id) {
  const key = base.id + '/' + id; if (variants.has(key)) return variants.get(key);
  const v = { id: base.id, title: base.title, by: base.by, perf: id }, a = added.find(p => p.id === id);
  if (a) { if (!a.ready) { await a.fetch(); a.ready = true; } Object.assign(v, { yt: a.yt, len: a.len }, a.levels ? { levels: a.levels, start: a.start, facts: `${mmss(a.len)} long, drawn from a sound recording` } : { notes: a.notes }); }
  else { await roll(base.id); const q = PERFORMANCES[base.id].list.find(p => p.id === id); v.notes = typeof q.notes === 'string' ? decode(q.notes) : q.notes; v.album = !!ROSTER[base.id].list.find(p => p[0] === id)[2]; Object.assign(v, sourceOf(base.id, id)); }
  variants.set(key, v.notes ? finish(v) : v); return v;
}
async function perform(id) {
  const base = pieces.find(p => p.id === cur.id), at = pos / cur.len, key = base.id + '/' + id, mine = ++turnNo;
  if (id === base.perf) { choose(base, at); return; }
  if (!variants.has(key)) {
    halt(); $('facts').textContent = `Loading ${$('who').selectedOptions[0].text}…`;
    try { await variant(base, id); }
    catch (e) { console.warn(e); if (mine === turnNo) { choose(cur, at); $('facts').textContent = 'Couldn’t load that performance. Check your connection and try again.'; } return; }
  }
  if (mine === turnNo) choose(variants.get(key), at);
}
$('who').onchange = e => perform(e.target.value);
async function read(f) {
  const buf = await f.arrayBuffer(), title = f.name.replace(/\.[^.]+$/, '');
  if (/\.midi?$/i.test(f.name)) return finish({ title, by: 'Your MIDI File', notes: parseMidi(buf).filter(n => n.p >= LO && n.p <= HI) });
  const rate = 32000, a = await new OfflineAudioContext(1, 1, rate).decodeAudioData(buf), pcm = new Float32Array(a.length);
  for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < d.length; i++) pcm[i] += d[i] / a.numberOfChannels; }
  return { title, by: 'Your Recording', pcm, rate, buffer: a, len: a.duration, facts: `${mmss(a.duration)} long` };
}
async function open(f) {
  if (!f) return;
  const note = $('note'); note.textContent = `Reading ${f.name}…`;
  await new Promise(r => setTimeout(r, 40));
  try {
    const p = await read(f), c = card(p); $('span').children[0].click();
    choose(p); thumb(p, c);
    note.textContent = 'Added. Open another MIDI, MP3 or WAV file, or drop one here.';
    $('stage').scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
  } catch (e) { note.textContent = `Couldn’t read ${f.name}. Try a MIDI, MP3 or WAV file.`; console.warn(e); }
}
$('file').onchange = e => { open(e.target.files[0]); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); own.classList.add('over'); });
addEventListener('dragleave', () => own.classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); own.classList.remove('over'); const f = e.dataTransfer.files[0]; if (f) $('solo').hidden ? Shape.compareFile(f) : open(f); });

// the address: #piece or #compare, and after a ? who plays and from when (see mini.js)
const address = () => { const [id, q] = location.hash.slice(1).split('?'); return [id, new URLSearchParams(q || '')]; };
const byHash = () => pieces.find(p => p.id === address()[0]);
async function visit(p, q) {
  const who = q.get('who'), t = +q.get('t'); if (cur.id !== p.id || !cur.notes) await go(p, !!who); if (cur.id !== p.id) return;
  if (q.size ?? [...q].length) history.replaceState(null, '', '#' + p.id);
  if (who && who !== cur.perf && ROSTER[p.id].list.some(x => x[0] === who)) { $('who').value = who; await perform(who); }
  if (t > 0 && cur.id === p.id && t < cur.len) leap(t);
}
function mode() {
  const [id, q] = address(), both = id === 'compare', was = $('solo').hidden;
  $('solo').hidden = both; $('cmp').hidden = !both;
  for (const [id, on] of [['toSolo', !both], ['toCmp', both]]) $(id).setAttribute('aria-pressed', on);
  if (both) { halt(); Shape.openCompare(q); if (q.get('p')) history.replaceState(null, '', '#compare'); } else { Shape.closeCompare(); if (was) fit(); }
}
$('toCmp').onclick = () => { history.replaceState(null, '', '#compare'); mode(); };
$('toSolo').onclick = () => { history.replaceState(null, '', cur.id ? '#' + cur.id : location.pathname + location.search); mode(); };
globalThis.Shape = { version: (id, who) => variant(pieces.find(p => p.id === id), who), hush: but => players.forEach(p => { if (p !== but) p.stop(); }), roll, noVideo, watch: (piece, time) => watchers.push([piece, time]), state: () => ({ cur, pos, on: solo.on }), leap, perform, barAt: t => score.bar(t), hop: t => { if (solo.hop(t)) { pos = t; show(); shift(); dirty = true; } else leap(t); }, tune: (r, h) => { if (solo.live(r, h)) return; const was = solo.active; halt(); solo.tune(r, h); if (was) start(); }, thumb, kinds, soloId: () => cur.id, soloAdded: list => { added = list; if (String(cur.perf).startsWith('add-') && !added.some(p => p.id === cur.perf)) go(pieces.find(p => p.id === cur.id)); else whoList(); }, still, $, T, W, D, H, LO, HI, clamp, mmss, pitchName, decode, finish, surface, overall, oneCurve: curve, line, free, axes, aim, place, player, read, group, CAMS };
addEventListener('hashchange', () => { const p = byHash(), q = address()[1]; if (p && (p.id !== cur.id || q.get('who') || q.get('t'))) visit(p, q); mode(); });
const stageSize = new ResizeObserver(fit); stageSize.observe($('stage')); fit();
cur = byHash() || pieces.find(p => p.id === 'ballade-1'); visit(cur, byHash() ? address()[1] : new URLSearchParams()); requestAnimationFrame(frame);
}
}
