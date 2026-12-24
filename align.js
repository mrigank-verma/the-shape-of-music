// Lines up two performances of the same piece and measures where they differ.
// "a" is always the reference: every time in the result is on a's clock, and at(t) gives the matching time in b.
{
const LOW = 21, DIM = 88;
const unit = f => { for (let i = 0; i < f.length; i += DIM) { let s = 0; for (let k = 0; k < DIM; k++) s += f[i + k] ** 2; if (s > 1e-9) { s = 1 / Math.sqrt(s); for (let k = 0; k < DIM; k++) f[i + k] *= s; } } return f; };
// Count how often each note's pitch is struck within a second either way. Trills say little about where we are,
// so repeated notes weigh less and are not used as timing landmarks.
function countRepeats(notes) {
  if (notes.counted) return; notes.counted = true;
  const by = {}; for (const n of notes) (by[n.p] ||= []).push(n);
  for (const l of Object.values(by)) for (let i = 0, s = 0, e = 0; i < l.length; i++) { while (l[s].t < l[i].t - 1) s++; while (e < l.length && l[e].t <= l[i].t + 1) e++; l[i].rep = e - s; }
}
const TRILL = 6;
// What is being struck in each time frame. "over" adds overtones, to resemble a sound recording.
function noteFrames(notes, hop, len, over) {
  const n = Math.max(2, Math.ceil(len / hop) + 1), f = new Float32Array(n * DIM), tail = Math.max(1, Math.round(.25 / hop));
  for (const x of notes) {
    const c = Math.round(x.t / hop);
    for (let i = 0; i <= tail && c + i < n; i++) for (const [up, w] of over ? [[0, 1], [12, .6], [19, .35], [24, .25]] : [[0, 1]]) {
      const k = x.p - LOW + up; if (k >= 0 && k < DIM) f[(c + i) * DIM + k] += w * (1 - i / (tail + 1)) * (over ? .3 + x.v / 127 : 1 / x.rep);
    }
  }
  return unit(f);
}
// Same time resolution change for recordings: average neighbouring frames.
function pool(f, by) {
  if (by === 1) return f;
  const n = f.length / DIM, m = Math.ceil(n / by), g = new Float32Array(m * DIM);
  for (let i = 0; i < n; i++) for (let k = 0; k < DIM; k++) g[Math.floor(i / by) * DIM + k] += f[i * DIM + k];
  return unit(g);
}
// Dynamic time warping. free: y may start or finish partway through x (an excerpt).
// centre/half: only search near an earlier, rougher path. Returns y-frame -> x-frame.
function dtw(X, Y, free, centre, half) {
  const n = X.length / DIM, m = Y.length / DIM, w = centre ? 2 * half + 1 : n, lo = new Int32Array(m), back = new Uint8Array(m * w), slip = .12;
  let prev = new Float64Array(w).fill(1e12), cur = new Float64Array(w), pl = 0;
  for (let j = 0; j < m; j++) {
    const l = lo[j] = centre ? Math.round(centre[j]) - half : 0;
    for (let q = 0; q < w; q++) {
      const i = l + q;
      if (i < 0 || i >= n) { cur[q] = 1e12; continue; }
      let dot = 0; for (let k = 0, a = i * DIM, b = j * DIM; k < DIM; k++) dot += X[a + k] * Y[b + k];
      const c = 1 - dot, p = i - pl;
      const d = p >= 1 && p <= w ? prev[p - 1] : 1e12, stay = p >= 0 && p < w ? prev[p] + slip : 1e12, skip = q ? cur[q - 1] + slip : 1e12;
      if (j === 0) { if (free || i === 0) { cur[q] = c; continue; } cur[q] = skip + c; back[q] = 2; continue; }
      let best = d, s = 0; if (stay < best) { best = stay; s = 1; } if (skip < best) { best = skip; s = 2; }
      cur[q] = best + c; back[j * w + q] = s;
    }
    [prev, cur] = [cur, prev]; pl = l;
  }
  let i = n - 1;
  if (free) { let b = Infinity; for (let q = 0; q < w; q++) if (prev[q] < b) { b = prev[q]; i = pl + q; } }
  i = Math.max(lo[m - 1], Math.min(lo[m - 1] + w - 1, i));
  const cost = prev[i - pl] / m, out = new Float64Array(m); let j = m - 1, sum = 0, c = 0;
  for (; ;) {
    if (i < 0) i = 0;
    sum += i; c++;
    const s = back[j * w + i - lo[j]], first = j === 0 && (free || i === 0 || s !== 2);
    if (first) { out[j] = sum / c; break; }
    if (s === 2 && i > 0) { i--; continue; }
    out[j] = sum / c; sum = c = 0; j--; if (s !== 1) i--;
  }
  return { map: out, cost };
}
// ---- sound recordings ----
const N = 8192, cosT = new Float32Array(N / 2), sinT = new Float32Array(N / 2), win = new Float32Array(N);
for (let i = 0; i < N; i++) { win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / N); if (i < N / 2) { cosT[i] = Math.cos(2 * Math.PI * i / N); sinT[i] = Math.sin(2 * Math.PI * i / N); } }
function fft(re, im) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; } }
  for (let s = 2; s <= N; s *= 2) for (let k = 0; k < N; k += s) for (let i = 0, h = s / 2, q = N / s; i < h; i++) {
    const c = cosT[i * q], n = sinT[i * q], x = k + i, y = x + h, r = re[y] * c + im[y] * n, m = im[y] * c - re[y] * n;
    re[y] = re[x] - r; im[y] = im[x] - m; re[x] += r; im[x] += m;
  }
}
globalThis.SoundTools = { fft, N, win };
// How much each pitch grows from one moment to the next, plus a little of how strong it already is.
const growth = lv => { const f = new Float32Array(lv.length); for (let i = 0; i < lv.length; i++) f[i] = Math.max(0, lv[i] - (i < DIM ? 0 : lv[i - DIM])) + .12 * lv[i]; return unit(f); };
// Turn a recording into the same kind of frames as notes: how much each pitch grows from one moment to the next.
globalThis.listen = async function (pcm, rate, progress) {
  const hop = .05, n = Math.ceil(pcm.length / rate / hop) + 1, levels = new Float32Array(n * DIM), loud = new Float32Array(n);
  const re = new Float32Array(N), im = new Float32Array(N); let wait = Date.now();
  const edge = Array.from({ length: DIM }, (_, k) => [-.5, 0, .5].map(d => 440 * 2 ** ((k + LOW + d - 69) / 12) * N / rate));
  for (let f = 0; f < n; f++) {
    const s = Math.round(f * hop * rate), r = Math.round(rate * .05); let e = 0;
    for (let k = -r; k < r; k++) e += (pcm[s + k] || 0) ** 2;
    loud[f] = 10 * Math.log10(e / (2 * r) + 1e-7);
    // the window sits just after the moment, so a note shows up when it is struck, not before
    for (let k = 0; k < N; k++) { re[k] = (pcm[s + k - 5700] || 0) * win[k]; im[k] = 0; }
    fft(re, im);
    for (let k = 0; k < DIM; k++) {
      const [a, c, b] = edge[k], q = Math.floor(c), m = i => Math.hypot(re[i], im[i]); let v = m(q) + (m(q + 1) - m(q)) * (c - q);
      for (let i = Math.ceil(a); i <= b; i++) v = Math.max(v, m(i));
      levels[f * DIM + k] = Math.log1p(v * 8);
    }
    if (progress && Date.now() - wait > 60) { progress(f / n); await new Promise(r => setTimeout(r)); wait = Date.now(); }
  }
  // leave out the silence before and after the playing
  const quiet = Math.max(...loud) - 38; let p = 0, q = n - 1; while (p < q && loud[p] < quiet) p++; while (q > p && loud[q] < quiet) q--;
  p = Math.max(0, p - 2);
  const kept = levels.slice(p * DIM, (q + 1) * DIM);
  return { levels: kept, frames: growth(kept), hop, loud: loud.slice(p, q + 1), start: p * hop, len: (q - p) * hop };
};
// Save and restore what was heard: 64 steps per pitch, changes over time only, compressed. The sound cannot be rebuilt from it.
const COLS = DIM + 1, squash = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
globalThis.packHeard = async function (h) {
  const n = h.loud.length, out = new Uint8Array(n * COLS); let top = 0; for (const v of h.levels) top = Math.max(top, v);
  for (let k = 0; k < COLS; k++) for (let i = 0, was = 0; i < n; i++) {
    const v = k < DIM ? Math.round(h.levels[i * DIM + k] / top * 63) : Math.round(Math.max(0, Math.min(127, (h.loud[i] + 70) * 1.6)));
    out[k * n + i] = v - was; was = v;
  }
  return { bytes: await squash(out, new CompressionStream('gzip')), n, top, start: h.start };
};
globalThis.unpackHeard = async function ({ bytes, n, top, start }) {
  const d = await squash(bytes, new DecompressionStream('gzip')); if (d.length !== n * COLS) throw Error('Damaged performance');
  const levels = new Float32Array(n * DIM), loud = new Float32Array(n);
  for (let k = 0; k < COLS; k++) for (let i = 0, v = 0; i < n; i++) { v = (v + d[k * n + i]) & 255; if (k < DIM) levels[i * DIM + k] = v / 63 * top; else loud[i] = v / 1.6 - 70; }
  return { levels, frames: growth(levels), loud, hop: .05, start, len: (n - 1) * .05 };
};
const median = a => { const s = Float64Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };
// Piecewise-linear lookup through [x, y] pairs, continuing past the ends at the overall rate.
function lookup(pts, rate = 1) {
  return t => {
    const n = pts.length; if (t <= pts[0][0]) return pts[0][1] + (t - pts[0][0]) * rate; if (t >= pts[n - 1][0]) return pts[n - 1][1] + (t - pts[n - 1][0]) * rate;
    let l = 0, h = n - 1; while (h - l > 1) { const m = (l + h) >> 1; if (pts[m][0] <= t) l = m; else h = m; }
    const [x0, y0] = pts[l], [x1, y1] = pts[h]; return y0 + (y1 - y0) * (t - x0) / (x1 - x0);
  };
}
const rising = pts => { const o = []; for (const p of pts) { const q = o[o.length - 1]; if (!q || (p[0] > q[0] + 1e-6 && p[1] > q[1] + 1e-6)) o.push(p); } return o; };
// Pair up equal pitches that fall near each other once b is warped onto a.
function pair(a, b, at, tol) {
  const by = {}, all = [], ua = new Uint8Array(a.length), ub = new Uint8Array(b.length), out = [];
  b.forEach((n, j) => (by[n.p] ||= []).push(j));
  a.forEach((n, i) => { const e = at(n.t); for (const j of by[n.p] || []) { const d = Math.abs(b[j].t - e); if (d <= tol) all.push([d, i, j]); else if (b[j].t > e) break; } });
  all.sort((x, y) => x[0] - y[0]);
  for (const [, i, j] of all) if (!ua[i] && !ub[j]) { ua[i] = ub[j] = 1; out.push([a[i], b[j]]); }
  return out.sort((x, y) => x[0].t - y[0].t);
}
// Correct a rough warp by the typical error of the notes around each moment.
function tighten(pairs, at, span) {
  const pts = []; let l = 0, h = 0;
  for (let i = 0; i < pairs.length; i++) {
    const t = pairs[i][0].t; if (pts.length && t - pts[pts.length - 1][0] < .04) continue;
    while (pairs[l][0].t < t - span) l++; while (h < pairs.length && pairs[h][0].t <= t + span) h++;
    pts.push([t, at(t) + median(pairs.slice(l, h).map(([x, y]) => y.t - at(x.t)))]);
  }
  return rising(pts);
}
const HOP = .25, FINE = .05;
function rough(FA, FB, free) {   // functions giving frames at a hop; returns a-time -> b-time points
  // assume a complete performance unless an excerpt fits clearly better
  const X = FA(HOP), Y = FB(HOP); let c = dtw(X, Y, false); free &&= true;
  if (free) { const e = dtw(X, Y, true); const cover = (Math.max(...e.map) - Math.min(...e.map)) / e.map.length; if (e.cost < c.cost * .85 && cover > .4) c = e; else free = false; }
  const k = HOP / FINE, B = FB(FINE), m = B.length / DIM, near = new Float64Array(m);
  for (let j = 0; j < m; j++) { const u = Math.min(c.map.length - 1, j / k), i = Math.floor(u), v = c.map[Math.min(i + 1, c.map.length - 1)]; near[j] = (c.map[i] + (v - c.map[i]) * (u - i)) * k; }
  // keep both ends reachable, and widen the search where the rough path jumps
  const A = FA(FINE), last = A.length / DIM - 1; let half = 26;
  for (let j = 1; j < m; j++) half = Math.max(half, Math.min(240, 26 + Math.ceil(near[j] - near[j - 1])));
  if (!free) { near[0] = Math.min(near[0], half - 1); near[m - 1] = Math.max(near[m - 1], last - half + 1); }
  const f = dtw(A, B, free, near, half), pts = [];
  for (let j = 0; j < m; j++) pts.push([f.map[j] * FINE, j * FINE]);
  return { pts: rising(pts), cost: c.cost };
}
// a: notes. b: {notes, len} or, for a recording, {frames, hop, loud, len} (loud = dB per frame).
globalThis.alignPerformances = function (a, b) {
  countRepeats(a.notes); if (b.notes) countRepeats(b.notes);
  const clear = l => { const k = l.filter(([x, y]) => x.rep < TRILL && y.rep < TRILL); return k.length > l.length / 5 ? k : l; };
  const FA = h => noteFrames(a.notes, h, a.len, !b.notes), FB = b.notes ? h => noteFrames(b.notes, h, b.len) : h => pool(b.frames, Math.round(h / b.hop));
  const r = rough(FA, FB, b.free);
  let pts = r.pts, pairs = [], matched = 1;
  if (b.notes) {
    for (const [tol, span] of [[.6, .5], [.35, .3], [.25, .2]]) { const at = lookup(pts); pairs = pair(a.notes, b.notes, at, tol); if (pairs.length < 20) break; pts = tighten(clear(pairs), at, span); }
    if (pairs.length >= 20) pairs = pair(a.notes, b.notes, lookup(pts), .25);
    const chord = []; // one point per onset: the middle note of each matched chord
    for (const p of clear(pairs)) { const c = chord[chord.length - 1]; if (c && p[0].t - c[0][0].t < .04) c.push(p); else chord.push([p]); }
    if (chord.length > 10) pts = rising(chord.map(c => [median(c.map(p => p[0].t)), median(c.map(p => p[1].t))]));
  } else {
    // a held note says nothing about timing: trust the path only where the reference strikes a note
    const at = lookup(pts), lo = pts[0][0], hi = pts[pts.length - 1][0], hits = []; let last = -1;
    for (const n of a.notes) if (n.t - last >= .08 && n.t >= lo && n.t <= hi) { hits.push([n.t, (at(n.t - .05) + at(n.t) + at(n.t + .05)) / 3]); last = n.t; }
    if (hits.length > 10) pts = rising(hits);
  }
  const from = pts[0][0], to = pts[pts.length - 1][0];
  // for a recording: how much more often the expected pitch is heard at the lined-up moment than a few seconds away
  if (!b.notes) {
    const at = lookup(pts), m = b.frames.length / DIM, heard = (n, late) => { const j = Math.round((at(n.t) + late) / b.hop); let v = 0; for (let i = Math.max(0, j - 2); i <= Math.min(m - 1, j + 2); i++) v = Math.max(v, b.frames[i * DIM + n.p - LOW]); return v > .15; };
    let hit = 0, chance = 0; const l = a.notes.filter(n => n.t >= from && n.t <= to);
    for (const n of l) { hit += heard(n, 0); chance += (heard(n, 3.1) + heard(n, -3.1) + heard(n, 5.3) + heard(n, -5.3)) / 4; }
    r.heard = (hit - chance) / Math.max(1, l.length);
  }
  matched = b.notes ? pairs.length / Math.max(1, a.notes.filter(n => n.t >= from - .1 && n.t <= to + .1).length) : null;
  return measure(a, b, { all: a.notes, pts, pairs, from, to, matched, cost: r.cost, heard: r.heard });
};
const STEP = .1;
const gauss = (n, sigma, f) => { const o = new Float64Array(n), r = Math.ceil(3 * sigma / STEP); for (let i = 0; i < n; i++) { let s = 0, w = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { const g = Math.exp(-(((j - i) * STEP / sigma) ** 2) / 2), [v, q] = f(j); s += g * v * q; w += g * q; } o[i] = w > 1e-9 ? s / w : NaN; } return o; };
// Repeats and cuts: where one clock nearly stops while the other runs on for six seconds or more.
function oneSided(r, at, T, n) {
  const out = new Uint8Array(n), runs = [], w = 10;
  for (let i = 0; i < n; i++) {
    const s = Math.max(0, i - w / 2), e = Math.min(n - 1, i + w / 2), k = (at(T(e)) - at(T(s))) / ((e - s) * STEP) / r.tempo, who = k > 3.5 ? 'b' : k < .28 ? 'a' : ''; if (!who) continue;
    const l = runs[runs.length - 1]; if (l && l.who === who && (T(i) - T(l.e) < 1.6 || (who === 'a' && T(i) - T(l.e) < 5))) l.e = i; else runs.push({ who, s: i, e: i });
  }
  r.skips = runs.map(({ who, s, e }) => ({ who, s, e, from: T(s), to: T(e), bFrom: at(T(s)), bTo: at(T(e)) })).filter(k => Math.abs((k.bTo - k.bFrom) / r.tempo - (k.to - k.from)) >= 6);
  if (r.skips.length && r.matched != null) { // count only the music both play
    const both = t => !r.skips.some(k => t >= k.from && t <= k.to); r.matched = r.pairs.filter(p => both(p[0].t)).length / Math.max(1, r.all.filter(x => x.t >= r.from - .1 && x.t <= r.to + .1 && both(x.t)).length);
  }
  for (const k of r.skips) for (let i = Math.max(0, k.s - 5); i <= Math.min(n - 1, k.e + 5); i++) out[i] = 1;
  return out;
}
// Key speed to decibels: sound pressure grows roughly with the square of MIDI velocity, the same rule playback uses.
// The very softest notes are held at 10, where the rule stops being meaningful.
const louder = (x, y) => 40 * Math.log10(Math.max(10, y.v) / Math.max(10, x.v));
function measure(a, b, r) {
  const at = r.at = lookup(r.pts, (r.pts[r.pts.length - 1][1] - r.pts[0][1]) / Math.max(1e-6, r.to - r.from)), n = Math.max(2, Math.floor((r.to - r.from) / STEP) + 1), T = i => r.from + i * STEP;
  r.back = lookup(r.pts.map(([x, y]) => [y, x]), Math.max(1e-6, r.to - r.from) / (r.pts[r.pts.length - 1][1] - r.pts[0][1]));
  // local speed: seconds of b per second of a, averaged over about two seconds
  const inc = new Float64Array(n); for (let i = 0; i < n; i++) inc[i] = Math.max(.02, (at(T(i) + STEP / 2) - at(T(i) - STEP / 2)) / STEP);
  let slow = gauss(n, b.notes ? .7 : 1, i => [inc[i], 1]);
  r.tempo = median(slow);
  const out = oneSided(r, at, T, n); // passages only one of them plays: not a difference in timing or volume
  if (r.skips.length) { slow = gauss(n, b.notes ? .7 : 1, i => [inc[i], out[i] ? 0 : 1]); r.tempo = median(slow.filter((v, i) => !out[i])); for (let i = 0; i < n; i++) if (out[i]) slow[i] = r.tempo; }
  let vol;
  if (b.notes) {
    const s = new Float64Array(n), w = new Float64Array(n);
    for (const [x, y] of r.pairs) { const i = Math.round((x.t - r.from) / STEP); if (i >= 0 && i < n) { s[i] += louder(x, y); w[i]++; } }
    vol = gauss(n, .8, i => [w[i] ? s[i] / w[i] : 0, w[i]]);
    r.loud = r.pairs.reduce((q, [x, y]) => q + louder(x, y), 0) / Math.max(1, r.pairs.length);
  } else {
    // recordings carry loudness, not key speed: compare rises and falls in dB around each performer's own average
    const e = new Float64Array(n);
    for (const x of a.notes) for (let i = Math.max(0, Math.ceil((x.t - r.from) / STEP)); i < n && T(i) - x.t < 1.5; i++) e[i] += (x.v / 127) ** 4 * Math.exp(-(T(i) - x.t) / .5);
    const A = gauss(n, .8, i => [10 * Math.log10(e[i] + 1e-4), 1]), B = gauss(n, .8, i => [b.loud[Math.max(0, Math.min(b.loud.length - 1, Math.round(at(T(i)) / b.hop)))], 1]);
    const stat = z => { const m = z.reduce((p, q) => p + q, 0) / n; return [m, Math.sqrt(z.reduce((p, q) => p + (q - m) ** 2, 0) / n) || 1]; }, [ma, sa] = stat(A), [mb, sb] = stat(B);
    vol = A.map((x, i) => (B[i] - mb) - (x - ma) * sb / sa); r.loud = 0; r.db = true;
  }
  for (let i = 0; i < n; i++) if (Number.isNaN(vol[i]) || out[i]) vol[i] = r.loud;
  Object.assign(r, { step: STEP, slow, vol, n });
  return r;
}
// Biggest separate differences. level: ignore the overall tempo and loudness gap.
globalThis.biggestDifferences = function (r, level, count = 6) {
  const k = level ? r.tempo : 1, base = level ? r.loud : 0, T = i => r.from + i * r.step, maxLen = Math.round(8 / r.step);
  const regions = (x, floor, size) => {
    const used = new Uint8Array(r.n), order = [...x.keys()].filter(i => Math.abs(x[i]) > floor).sort((p, q) => Math.abs(x[q]) - Math.abs(x[p])), out = [];
    for (const p of order) {
      if (used[p] || used[p - 1] || used[p + 1]) continue; // the edge of a difference already found
      const same = i => i >= 0 && i < r.n && !used[i] && x[i] * x[p] > 0 && Math.abs(x[i]) > Math.max(floor * .7, Math.abs(x[p]) * .4);
      let s = p, e = p; while (e - s < maxLen) { const L = same(s - 1), R = same(e + 1); if (!L && !R) break; if (R && (!L || Math.abs(x[e + 1]) >= Math.abs(x[s - 1]))) e++; else s--; }
      for (let i = s; i <= e; i++) used[i] = 1;
      if (e - s >= 3) { const d = size(s, e); if (d.kind === 'vol' || Math.abs(d.sec) >= .12) out.push(d); }
      if (out.length > 200) break;
    }
    return out.sort((p, q) => q.rank - p.rank).slice(0, count);
  };
  const time = regions(r.slow.map(v => Math.log2(v / k)), .1, (s, e) => { const d = r.at(T(e)) - r.at(T(s)), own = (T(e) - T(s)) * k; return { kind: 'time', from: T(s), to: T(e), sec: d - own, pct: (d / own - 1) * 100, rank: Math.abs(d - own) }; });
  const vol = regions(r.vol.map(v => v - base), r.db ? 1.5 : 1, (s, e) => { let m = 0; for (let i = s; i <= e; i++) m += r.vol[i] - base; m /= e - s + 1; return { kind: 'vol', from: T(s), to: T(e), diff: m, rank: Math.abs(m) * Math.sqrt(Math.min(6, T(e) - T(s))) }; });
  return { time, vol };
};
}
