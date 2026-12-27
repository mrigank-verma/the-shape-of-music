// "Compare a Passage": choose some bars on the score, see every pianist's tempo and volume there, and hear them in turn.
if (globalThis.Shape && globalThis.scoreBook) {
const { $, mmss, clamp } = Shape, box = $('pass'), M = PassageMath, MOST = 48, still = Shape.still;
const line = box.querySelector('.ln'), sheet = box.querySelector('.sheet'), mark = box.querySelector('.mark'), bead = box.querySelector('.now'), wrap = box.querySelector('.lines'), [back, on] = $('psTurn').querySelectorAll('button'), hint = $('psHint');
let id = null, near = false, D = null, people = null, a = 0, b = 0, at = 0, half = null, R = null, order = 'fast', job = 0, turn = 0, now = null, tick = 0; // now: {row, chain, stage} while something plays
const num = k => D.bars[k], real = k => /^\d+$/.test(num(k)), label = k => { for (let i = k; i >= 0; i--) if (real(i)) return num(i) === '0' ? 'the pickup' : num(i); return num(k); };
const range = (x, y) => label(x) === label(y) ? `bar ${label(x)}` : `bars ${label(x)} to ${label(y)}`, cap = s => s[0].toUpperCase() + s.slice(1);
const pct = v => Math.round((2 ** Math.abs(v) - 1) * 100), pace = v => pct(v) ? `${pct(v)}% ${v > 0 ? 'faster' : 'slower'} than average` : 'average tempo', loud = v => Math.abs(v) < .5 ? 'as loud as their average' : `${Math.abs(v).toFixed(1)} decibels ${v > 0 ? 'above' : 'below'} their average`;
// ---- the score ----
const fits = i => { const s = D.sys[i]; return Math.min(1, D.tall / (s[1] / s[0])); }, place = (i, x) => .5 + (x - .5) * fits(i);
function index() { // where each bar starts: [line, x]
  D.at = Array(D.bars.length).fill(null); for (const [l, x, k] of D.pos) { const c = D.at[k]; if (!c || l < c[0] || (l === c[0] && x < c[1])) D.at[k] = [l, x]; }
  D.first = D.sys.map((_, l) => D.at.findIndex(c => c?.[0] === l)); D.final = D.sys.map((_, l) => D.at.findLastIndex(c => c?.[0] === l));
}
const edge = (k, l) => { const c = D.at[k]; return c && c[0] === l ? c[1] : null; };
function show(l) {
  at = clamp(l, 0, D.sys.length - 1); const s = D.sys[at]; sheet.innerHTML = `<svg style="width:${fits(at) * 100}%" viewBox="0 0 ${s[0]} ${s[1]}" aria-hidden="true">${engrave(s[2])}</svg>`; back.disabled = !at; on.disabled = at === D.sys.length - 1; paint();
}
function paint() {
  const f = D.first[at], g = D.final[at], x = Math.max(half ?? a, f), y = Math.min(half ?? b, g); mark.hidden = f < 0 || x > y; bead.hidden = true;
  if (!mark.hidden) {
    let to = null; for (let k = y + 1; k <= g && to == null; k++) to = edge(k, at); const from = x === f ? 0 : (edge(x, at) ?? edge(f, at)) - .012, l = place(at, from), r = place(at, to == null ? 1 : to - .012); mark.style.left = l * 100 + '%'; mark.style.width = (r - l) * 100 + '%';
  }
  hint.textContent = half != null ? `Now choose the last bar. You started at ${range(half, half)}.` : `${f < 0 ? '' : cap(range(f, g)) + '. '}To choose your own passage, select its first bar, then its last.`;
}
line.onclick = e => {
  if (!D) return; const r = line.getBoundingClientRect(), x = .5 + ((e.clientX - r.left) / r.width - .5) / fits(at); let k = D.first[at]; for (let i = k; i <= D.final[at]; i++) { const s = edge(i, at); if (s != null && s - .014 <= x) k = i; } if (k < 0) return;
  if (half == null) { stop(); half = k; paint(); } else { const h = half; half = null; choose(Math.min(h, k), Math.max(h, k)); }
};
back.onclick = () => show(at - 1); on.onclick = () => show(at + 1);
// ---- choosing ----
function choose(x, y) {
  stop(); half = null; const long = y - x >= MOST; a = x; b = long ? x + MOST - 1 : y; const l = D.at.slice(a, b + 1).find(c => c); if (l) show(l[0]); else paint();
  if (wrap.scrollWidth > wrap.clientWidth) wrap.scrollLeft = Math.max(0, mark.offsetLeft - 30);
  $('psFrom').value = pickable(a); $('psTo').value = pickable(b); [...$('psIdeas').children].forEach(e => e.setAttribute('aria-pressed', e.span[0] === a && e.span[1] === b));
  R = M.study(people, a, b); words(long); rows();
}
const pickable = k => { while (k > 0 && !real(k)) k--; return k; };
$('psFrom').onchange = e => { const x = +e.target.value; choose(x, b < x || b - x >= MOST ? Math.min(x + 3, D.bars.length - 1) : b); }; $('psTo').onchange = e => { let y = +e.target.value; while (y + 1 < D.bars.length && !real(y + 1)) y++; choose(a > y ? Math.max(0, y - 3) : a, y); };
function words(long) {
  const s = $('psSum'), w = R.who; if (!w.length) { s.textContent = 'Nobody here plays these bars all the way through. Try other bars.'; return; }
  const by = f => w.reduce((x, y) => f(y) > f(x) ? y : x), fast = by(p => -p.sec), slow = by(p => p.sec), big = by(p => p.loud), soft = by(p => -p.loud), t = x => `${x.toFixed(1)} seconds`;
  s.textContent = `${long ? `You can compare up to ${MOST} bars at a time. ` : ''}${cap(range(a, b))} ${label(a) === label(b) ? 'takes' : 'take'} ${t(R.sec)} on average. ` + (w.length < 2 ? '' : `${fast.name} is the quickest at ${t(fast.sec)}, and ${slow.name} the slowest at ${t(slow.sec)}. Compared with the rest of their own performance, ${big.name} plays these bars loudest and ${soft.name} softest.`) + (R.apart.length ? ` ${R.apart.map(p => p.name).join(', ')} ${R.apart.length > 1 ? 'skip or change' : 'skips or changes'} some of these bars, so ${R.apart.length > 1 ? 'they’re' : 'that performance is'} left out.` : '');
}
// ---- one row for each pianist ----
const sorts = { fast: (x, y) => x.sec - y.sec, loud: (x, y) => y.loud - x.loud, name: (x, y) => x.rank - y.rank };
const top = f => Math.max(...R.who.flatMap(f).filter(v => v != null).map(Math.abs), .001);
function graph(vals, avg, lo, hi) {
  const n = vals.length, X = i => n === 1 ? i * 100 : (i + .5) / n * 100, Y = v => 43 - (v - lo) / (hi - lo || 1) * 40, path = l => { if (n === 1) return l[0] == null ? '' : `M0 ${Y(l[0])}L100 ${Y(l[0])}`; let d = '', pen = false; l.forEach((v, i) => { if (v == null) return; d += `${pen ? 'L' : 'M'}${X(i).toFixed(2)} ${Y(v).toFixed(1)}`; pen = true; }); const p = l.findIndex(v => v != null), q = l.findLastIndex(v => v != null); return p < 0 ? '' : `M${p / n * 100} ${Y(l[p]).toFixed(1)}L${d.slice(1)}L${(q + 1) / n * 100} ${Y(l[q]).toFixed(1)}`; };
  return `<svg viewBox="0 0 100 46" preserveAspectRatio="none" aria-hidden="true"><path class="avg" d="${path(avg)}"/><path d="${path(vals)}"/><line y1="0" y2="46" visibility="hidden"/></svg>`;
}
function rows() {
  const w = [...R.who].sort(sorts[order]), t = Math.max(Math.log2(1.12), top(p => p.pace)), v = [...R.who.flatMap(p => p.vol), ...R.volume].filter(x => x != null), lo = Math.min(...v), hi = Math.max(...v, lo + 6), flat = R.bars.map(() => 0); R.shown = w;
  $('psRows').replaceChildren(...w.map((p, i) => {
    const li = document.createElement('li'), go = document.createElement('button'), name = document.createElement('b'), from = document.createElement('small'); go.type = 'button'; name.textContent = p.name; from.textContent = p.sound ? 'Recording' : 'Piano Version'; go.append(document.createElement('i'), name, from); go.setAttribute('aria-label', `Play ${p.name}`); go.onclick = () => now?.row === i ? stop() : play(i, false);
    const cell = (of, svg, say, each) => { const c = document.createElement('div'), q = document.createElement('p'); c.className = 'cell'; c.dataset.of = of; c.innerHTML = svg; q.textContent = say; c.append(q);
      c.onpointermove = e => { const r = c.firstChild.getBoundingClientRect(), k = clamp(Math.floor((e.clientX - r.left) / r.width * R.bars.length), 0, R.bars.length - 1), x = each(k); q.textContent = `${cap(range(R.bars[k], R.bars[k]))}: ${x}`; }; c.onpointerleave = () => { q.textContent = say; }; return c; };
    li.append(go, cell('Tempo', graph(p.pace, flat, -t, t), `${p.sec.toFixed(1)} seconds, ${pace(p.speed)}`, k => p.pace[k] == null ? 'no new notes' : pace(p.pace[k])), cell('Volume', graph(p.vol, R.volume, lo, hi), cap(loud(p.loud)), k => p.vol[k] == null ? 'no new notes' : loud(p.vol[k])));
    p.li = li; p.beads = li.querySelectorAll('svg line'); return li;
  }));
  $('psAll').disabled = !w.length; fold();
}
const SHORT = 8; let full = false; const more = $('psMore'); function fold() { const n = R.shown.length; R.shown.forEach((p, i) => { p.li.hidden = !full && i >= SHORT; }); more.hidden = n <= SHORT; more.textContent = full ? 'Show Fewer' : `Show All ${n} Pianists`; more.setAttribute('aria-expanded', full); }
more.onclick = () => { full = !full; fold(); };
Shape.group('psOrder', [['fast', 'Fastest First'], ['loud', 'Loudest First'], ['name', 'Famous First']], () => order, k => { stop(); order = k; if (R) rows(); });
// ---- listening ----
const say = t => { $('psNow').textContent = t; };
let heard = false; // a video has played, so the browser allows it: one that asks for a press is only stuck
const me = Shape.player(() => {}, { box: $('psTube'), started: () => { if (now) { now.stage = 'on'; look(); } }, ask: () => { if (now && heard) { now.piece.noTube = 'slow'; begin(now.piece, Math.max(0, now.p.run.from - .1)); } else if (now) { now.stage = 'ask'; say('Press play in the video to start the recording.'); } }, lost: (p, was) => { if (now) { now.fell = p; if (was || now.stage === 'ask') begin(p, now.pos ?? now.p.run.from); } } });
function stop() { turn++; const was = now; now = null; cancelAnimationFrame(tick); me.eject(); if (was) { was.p.li?.classList.remove('on'); was.p.beads?.forEach(x => x.setAttribute('visibility', 'hidden')); bead.hidden = true; } $('psAll').textContent = 'Play Them All'; $('psNext').hidden = true; say(''); }
async function play(i, chain) {
  const p = R.shown[i]; if (!p) { stop(); return; }
  const mine = ++turn; cancelAnimationFrame(tick); if (now) { now.p.li.classList.remove('on'); now.p.beads.forEach(x => x.setAttribute('visibility', 'hidden')); } me.stop(); Shape.hush(me);
  now = { row: i, chain, p, stage: 'load', pos: null }; if (i >= SHORT && !full) { full = true; fold(); } p.li.classList.add('on'); $('psAll').textContent = 'Stop'; $('psNext').hidden = !chain || i + 1 >= R.shown.length; say(`Loading ${p.name}…`);
  try { const v = await Shape.version(id, p.id); if (mine !== turn) return; if (v.noTube === 'slow') v.noTube = null; v.asked = 0; await begin(v, Math.max(0, p.run.from - .1)); }
  catch (e) { console.warn(e); if (mine === turn) { stop(); say(`Couldn’t play ${p.name}. Check your connection and try again.`); } }
}
async function begin(piece, pos) { const mine = turn; now.piece = piece; const ok = await me.start(piece, pos); if (mine === turn && ok) { if (!$('psTube').hidden) heard = true; now.stage = 'on'; look(); } }
function look() {
  const w = now, k = w.row + 1, n = R.shown.length, v = w.piece; say(`${w.p.name}${w.chain ? `, ${k} of ${n}` : ''}.${w.fell || v.noTube ? ` ${Shape.noVideo(v)}, so you hear the piano version.` : ''}`); cancelAnimationFrame(tick); step();
}
function step() {
  if (!now || now.stage !== 'on') return; const p = now.p, r = p.run;
  if ($('solo').hidden) { stop(); return; }
  if (!me.on) { if (!me.active) { stop(); return; } tick = requestAnimationFrame(step); return; }           // paused in the video itself, or silenced by something else
  const t = now.pos = me.now(); if (t >= r.to + .12 || me.quiet()) { if (now.chain && now.row + 1 < R.shown.length) play(now.row + 1, true); else { const all = now.chain; stop(); if (all) say('That was everyone.'); } return; }
  let i = 0; while (i + 1 < r.bars.length && r.bars[i + 1][1] <= t) i++; const [bar, f, e] = r.bars[i], x = (R.bars.indexOf(bar) + clamp((t - f) / (e - f || 1), 0, 1)) / R.bars.length * 100;
  p.beads.forEach(q => { q.setAttribute('visibility', 'visible'); q.setAttribute('x1', x); q.setAttribute('x2', x); }); follow(p, t); tick = requestAnimationFrame(step);
}
function follow(p, t) {
  const q = p.pts; let l = 0, h = q.length - 1; while (h > l) { const m = (l + h + 1) >> 1; if (q[m][0] <= t + .01) l = m; else h = m - 1; } const c = D.pos[q[l][1]], d = q[l + 1] && D.pos[q[l + 1][1]]; let x = c[1];
  if (d) x += ((d[0] === c[0] && d[1] >= c[1] ? d[1] : d[0] === c[0] + 1 ? Math.max(x, .985) : x) - x) * clamp((t - q[l][0]) / (q[l + 1][0] - q[l][0] || 1), 0, 1);
  if (c[0] !== at) show(c[0]); bead.hidden = false; const s = place(at, x); bead.style.left = s * 100 + '%';
  if (wrap.scrollWidth > wrap.clientWidth + 2) { const want = s * line.offsetWidth - wrap.clientWidth * .35; if (Math.abs(want - wrap.scrollLeft) > wrap.clientWidth * .3) wrap.scrollLeft = want; }
}
$('psAll').onclick = () => now ? stop() : play(0, true); $('psNext').onclick = () => now && play(now.row + 1, true);
addEventListener('keydown', e => { if (e.key === ' ' && now && !e.target.closest?.('input,select,textarea,button,a,summary')) { e.preventDefault(); stop(); } }, true);
// ---- follow the page ----
async function load() {
  const n = ++job, want = id; box.classList.add('wait'); hint.textContent = 'Loading the score…'; $('psSum').textContent = '';
  try {
    const [d] = await Promise.all([scoreBook.open(want), Shape.roll(want)]); if (n !== job) return; scoreBook.glyphs(d); D = d; if (!D.at) index(); $('psScore').style.setProperty('--tall', D.tall);
    const list = Shape.kinds(want, ROSTER[want].list).flatMap(g => g[1]), got = new Map(PERFORMANCES[want].list.map(p => [p.id, p]));
    people = list.filter(p => D.who[p[0]] && got.has(p[0])).map((p, rank) => { const q = got.get(p[0]).notes, notes = typeof q === 'string' ? Shape.decode(q) : q, s = sourceOf(want, p[0]), pts = D.who[p[0]]; return { id: p[0], name: p[1], rank, notes, pts, sound: !!(s.real || s.tube), len: notes.reduce((m, x) => Math.max(m, x.t + x.d), 0), visits: M.visits(pts, D.pos) }; });
    const opts = () => D.bars.map((x, k) => real(k) ? new Option(x === '0' ? 'Pickup' : x, k) : null).filter(Boolean); $('psFrom').replaceChildren(...opts()); $('psTo').replaceChildren(...opts());
    const ideas = globalThis.PASSAGES?.[want] || []; $('psIdeas').replaceChildren(...ideas.map(([x, y, why]) => { const e = document.createElement('button'), s = document.createElement('small'); e.type = 'button'; e.span = [x, y]; e.textContent = why === 'tempo' ? 'Where Tempos Differ Most' : 'The Loudest Stretch'; s.textContent = cap(range(x, y)); e.append(s); e.onclick = () => choose(x, y); return e; }));
    box.classList.remove('wait'); const f = ideas.find(x => x[2] === 'tempo') || ideas[0] || [0, 3]; if (wish) { const [x, y] = wish; wish = null; choose(x, y); } else choose(f[0], f[1]);
  } catch (e) { console.warn(e); if (n === job) { id = null; hint.textContent = 'The passage tools didn’t load. Choose the piece again to retry.'; } }
}
let wish = null;
function piece() {
  const { cur } = Shape.state(), k = cur.id && globalThis.HAS_SCORE?.includes(cur.id) && ROSTER[cur.id] ? cur.id : null; box.hidden = !k; link.hidden = !k; if (k === id) return; stop(); job++; id = k; D = people = R = null; half = null; wish = null; full = false; more.hidden = true; $('psRows').replaceChildren(); $('psIdeas').replaceChildren(); sheet.innerHTML = ''; mark.hidden = bead.hidden = true; if (k && near) load();
}
// from the main score: take the line that is showing there
const link = document.createElement('button'); link.type = 'button'; link.textContent = 'Compare This Line'; $('score').querySelector('.cap').insertBefore(link, $('score').querySelector('.cap a'));
link.onclick = async e => { e.stopPropagation(); if (!id) return; const p = Shape.state().pos, n = Shape.barAt(p)?.n; near = true; box.scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); if (n == null) return; const d = await scoreBook.open(id).catch(() => null); if (!d) return; const k = d.bars.indexOf(n), was = D; if (!D) { D = d; index(); } const l = d.at?.[k]?.[0] ?? 0, w = [d.first[l], d.final[l]]; if (was && people) choose(w[0], w[1]); else { D = null; wish = w; load(); } };
new IntersectionObserver(l => { near = l.at(-1).isIntersecting; if (near && id && !D) load(); }, { rootMargin: '500px' }).observe(box);
Shape.watch(piece, () => { if (now && now.stage === 'on' && Shape.state().on) stop(); }); piece();
}
