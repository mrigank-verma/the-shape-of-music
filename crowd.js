// "Every Performance at Once": the pace of all performances of a piece, and pieces whose loudness follows a similar outline.
if (globalThis.Shape) {
const { $, mmss, clamp } = Shape, box = $('crowdPlot'), tip = $('crowdTip');
let data, own = false, now = null, hot = null, wide = 0, job = 0;
const load = () => data ||= globalThis.CROWD ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'crowd-data.js'; s.onload = ok; s.onerror = () => { s.remove(); data = null; no(Error('Not loaded')); }; document.body.append(s); });
const middle = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }, mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const names = id => new Map(ROSTER[id].list.map(p => [p[0], p[1]]));
// pace: for each stretch of music, how much quicker (above 0) or slower than the average of all performances, in doublings
function study(id) {
  const c = CROWD[id], n = c.g.length - (c.even ? 1 : 0), who = [], call = names(id);
  for (const w in c.who) {
    const path = [], q = c.who[w], took = Array(n).fill(null), first = Array(n).fill(null); let t = 0, g = 0; for (let i = 0; i < q.length; i += 2) path.push([(t += q[i]) / 100, g += q[i + 1]]);
    path.forEach(([t, g], i) => { const e = path[i + 1]; if (g < 0 || g >= n || !e) return; first[g] ??= t; if (took[g] == null && (e[1] === g + 1 || e[1] < 0) && e[0] > t) took[g] = e[0] - t; });
    who.push({ id: w, name: call.get(w) || w, path, took, first });
  }
  const usual = Array.from({ length: n }, (_, g) => { const a = who.map(p => p.took[g]).filter(x => x); if (a.length < 2) return null; const m = middle(a), near = a.map(x => Math.log2(x / m)).filter(v => Math.abs(v) < 1.2); return m * 2 ** mean(near); }); // the average, leaving out anyone who skipped or added something
  for (const p of who) {
    const raw = p.took.map((x, g) => { const v = x && usual[g] ? Math.log2(usual[g] / x) : null; return v != null && Math.abs(v) < 1.2 ? v : null; }); // beyond that, someone skipped or added something
    p.pace = raw.map((x, g) => { if (x == null) return null; let s = 0, w = 0; for (const [k, m] of [[-1, 1], [0, 2], [1, 1]]) if (raw[g + k] != null) { s += raw[g + k] * m; w += m; } return s / w; });
    const ok = p.pace.map((x, g) => [x, g]).filter(x => x[0] != null && x[1] < n - 1), all = ok.map(x => x[0]); // the last stretch is only a held chord
    p.speed = all.length ? mean(all) : 0; p.odd = all.length ? Math.sqrt(mean(all.map(x => (x - p.speed) ** 2))) : 0;
  }
  return { id, n, labels: c.g, even: !!c.even, who: who.sort((a, b) => b.speed - a.speed) };
}
const pct = v => Math.round((2 ** Math.abs(v) - 1) * 100), said = v => pct(v) ? `${pct(v)}% ${v > 0 ? 'faster' : 'slower'}` : 'average tempo';
const val = (p, g) => p.pace[g] == null ? null : p.pace[g] - (own ? p.speed : 0);
let L = 108; const R = 12, TOP = 14, BOT = 34, HIGH = 320;
const gx = g => L + (wide - L - R) * g / Math.max(1, now.n - 1), gy = v => TOP + (HIGH - TOP - BOT) * (.5 - clamp(v / now.top, -1, 1) / 2);
const path = p => { let d = '', pen = false; for (let g = 0; g < now.n - 1; g++) { const v = val(p, g); if (v == null) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${gx(g).toFixed(1)} ${gy(v).toFixed(1)}`; pen = true; } return d; };
function draw() {
  if (!now) return; wide = box.clientWidth; if (!wide) return; L = wide < 600 ? 66 : 108;
  const all = now.who.flatMap(p => p.pace.slice(0, -1).map((_, g) => val(p, g)).filter(v => v != null).map(Math.abs)).sort((a, b) => a - b); now.top = Math.max(Math.log2(1.15), all[Math.floor(all.length * .996)] || 0) * 1.05;
  const mark = [.05, .1, .25, .5, 1].filter(x => Math.log2(1 + x) < now.top * .85).pop(), m = Math.log2(1 + mark), svg = box.querySelector('svg');
  const every = Math.max(1, Math.ceil(now.n / (wide < 600 ? 5 : 11))), xs = Array.from({ length: now.n - 1 }, (_, g) => g).filter(g => g % every === 0);
  svg.setAttribute('viewBox', `0 0 ${wide} ${HIGH}`);
  svg.innerHTML = [[m, `${mark * 100}% faster`], [0, 'average tempo'], [-m, `${mark * 100}% slower`]].map(([v, t]) => `${v ? `<line x1="${L}" x2="${wide - R}" y1="${gy(v)}" y2="${gy(v)}" stroke="#d9b99b"/>` : ''}<text${v ? '' : ' class="mid"'} x="${L - 8}" y="${gy(v) + 4}" text-anchor="end">${wide >= 600 ? t : v ? t.replace(/ .*/, '') : `<tspan x="${L - 8}" dy="-7">average</tspan><tspan x="${L - 8}" dy="15">tempo</tspan>`}</text>`).join('')
    + xs.map(g => `<text x="${gx(g)}" y="${HIGH - 12}" text-anchor="middle">${now.even ? '' : g ? '' : 'bar '}${now.labels[g]}</text>`).join('')
    + now.who.map(p => `<path class="all" d="${path(p)}"/>`).join('') + `<line class="avg" x1="${L}" x2="${wide - R}" y1="${gy(0)}" y2="${gy(0)}"/>` + '<path class="hot"/><path class="cur"/><line class="now" y1="' + TOP + '" y2="' + (HIGH - BOT) + '"/>';
  light(); at();
}
function light() { if (!now || !wide) return; const c = now.who.find(p => p.id === Shape.state().cur.perf); box.querySelector('.cur')?.setAttribute('d', c ? path(c) : ''); box.querySelector('.hot')?.setAttribute('d', hot && hot !== c ? path(hot) : ''); }
// where the music is now, on this performer's own path through the score
function at() {
  const line = box.querySelector('.now'); if (!line || !now) return; const { cur, pos } = Shape.state(), p = now.who.find(p => p.id === cur.perf); line.style.display = p ? '' : 'none'; if (!p) return;
  let i = 0; while (i + 1 < p.path.length && p.path[i + 1][0] <= pos) i++; const [t, g] = p.path[i], e = p.path[i + 1], x = gx(Math.min(now.n - 1, g < 0 ? now.n - 1 : g + (e ? (pos - t) / (e[0] - t || 1) : 0))); line.setAttribute('x1', x); line.setAttribute('x2', x);
}
function words() {
  const w = now.who, k = $('crowdSum'), few = w.length < 4, by = (f, d = 1) => [...w].sort((a, b) => d * (f(b) - f(a)))[0];
  const fast = w[0], slow = w.at(-1), odd = by(p => p.odd), calm = by(p => p.odd, -1);
  k.textContent = few ? `Only ${w.length} performances here, so the average is only of those.` : `${fast.name} is the quickest overall, ${said(fast.speed)} than the average tempo, and ${slow.name} the slowest, ${said(slow.speed)}. ${odd.name} strays furthest from the average pacing. ${calm.name} stays closest to it.`;
  $('crowdRows').replaceChildren(...w.map(p => { const tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('button'), c = document.createElement('td'), d = document.createElement('td'); b.type = 'button'; b.textContent = p.name; b.onclick = () => pick(p, null); a.append(b); c.textContent = said(p.speed); d.textContent = `${pct(p.odd)}%`; tr.append(a, c, d); tr.dataset.id = p.id; return tr; })); rows();
}
const rows = () => { const id = Shape.state().cur.perf; for (const r of $('crowdRows').children) r.classList.toggle('on', r.dataset.id === id); };
async function pick(p, g) { const t = g == null ? null : p.first[g]; if (Shape.state().cur.perf !== p.id) await Shape.perform(p.id); if (t != null && Shape.state().cur.perf === p.id) Shape.leap(t); }
function near(e) { const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, g = clamp(Math.round((x - L) / (wide - L - R) * (now.n - 1)), 0, now.n - 2); let best = null, gap = 1e9; for (const p of now.who) { const v = val(p, g); if (v == null) continue; const d = Math.abs(gy(v) - y); if (d < gap) { gap = d; best = p; } } return [best, g, x, y]; }
box.onpointermove = e => {
  if (!now) return; const [p, g, x, y] = near(e); if (!p) return; if (p !== hot) { hot = p; light(); }
  tip.replaceChildren(); const b = document.createElement('b'); b.textContent = p.name; tip.append(b, `${said(val(p, g))}${own ? ' than their own average' : ''}, ${now.even ? 'around' : 'bar'} ${now.labels[g]}`); tip.hidden = false;
  tip.style.left = clamp(x - tip.offsetWidth / 2, 0, Math.max(0, wide - tip.offsetWidth)) + 'px'; tip.style.top = (y > 90 ? y - tip.offsetHeight - 14 : y + 20) + 'px';
};
box.onpointerleave = () => { hot = null; tip.hidden = true; light(); };
box.onclick = e => { if (!now) return; const [p, g] = near(e); if (p) pick(p, g); };
$('crowdOwn').onclick = () => { own = !own; $('crowdOwn').setAttribute('aria-pressed', own); draw(); };
new ResizeObserver(() => { if (now && box.clientWidth !== wide) draw(); }).observe(box);
// ---- similar outlines ----
const score = (a, b) => { const x = OUTLINES[a], y = OUTLINES[b], p = mean(x), q = mean(y); let xy = 0, xx = 0, yy = 0; for (let i = 0; i < x.length; i++) { const u = x[i] - p, v = y[i] - q; xy += u * v; xx += u * u; yy += v * v; } return xy / Math.sqrt(xx * yy); };
function alike(id) {
  const hill = (a, k, p) => { const lo = Math.min(...a), up = Math.max(...a), pt = a.map((v, i) => `${(i / (a.length - 1) * 200).toFixed(1)} ${(66 - (v - lo) / (up - lo) * 58).toFixed(1)}`); return k ? `<path d="M0 70L${pt.join('L')}L200 70Z" fill="${rampOf(p.id)[2]}" opacity=".85"/>` : `<path d="M${pt.join('L')}" fill="none" stroke="#2a1a14" stroke-width="2" vector-effect="non-scaling-stroke"/>`; };
  const best = PIECES.filter(p => p.id !== id).map(p => [score(id, p.id), p]).sort((a, b) => b[0] - a[0]).slice(0, 3), me = PIECES.find(p => p.id === id);
  $('alikeNote').textContent = best[0][0] < .6 ? `Nothing here is a close match for ${me.title}. These come nearest.` : `These grow louder and softer in much the same places as ${me.title}.`;
  $('alike').replaceChildren(...best.map(([v, p]) => { const b = document.createElement('button'), h = document.createElement('h3'), s = document.createElement('p'); b.type = 'button'; b.innerHTML = `<svg viewBox="0 0 200 70" preserveAspectRatio="none" aria-hidden="true">${hill(OUTLINES[p.id], 1, p)}${hill(OUTLINES[id], 0)}</svg>`; h.textContent = p.title; s.textContent = `${p.by}, ${v > .85 ? 'very close' : v > .6 ? 'close' : 'loosely alike'}`; b.append(h, s); b.onclick = () => { location.hash = '#' + p.id; $('stage').scrollIntoView({ behavior: Shape.still ? 'auto' : 'smooth' }); }; return b; }));
}
// ---- follow the page ----
let last = null;
async function piece() {
  const id = Shape.state().cur.id, known = !!(id && ROSTER[id] && OUTLINES[id]); $('crowd').hidden = $('like').hidden = !known; hot = null; tip.hidden = true;
  if (!known) { now = last = null; return; } if (id === last) { light(); rows(); at(); return; } last = id; now = null; alike(id); const n = ++job; $('crowdSum').textContent = 'Loading the performances…';
  try { await load(); if (n !== job) return; now = study(id); $('crowdTitle').textContent = `${now.who.length} Performances at Once`; words(); draw(); } catch (e) { console.warn(e); if (n === job) { last = null; $('crowdSum').textContent = 'Couldn’t load the performances. Reload the page to try again.'; } }
}
Shape.watch(piece, at); piece(); Shape.study = async id => { await load(); return study(id); };
}
