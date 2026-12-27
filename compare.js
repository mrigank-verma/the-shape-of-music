// Compare mode: two performances of one piece, side by side, lined up by align.js.
if (globalThis.Shape) {
const { $, T, W, D, H, clamp, mmss, still, decode, finish, surface, overall, oneCurve, line, free, axes, aim, place, player, read, group, CAMS } = Shape;
const PIECE = PIECES.map(p => [p.id, `${p.title}, ${p.by}`, ...p.vs]);
// a menu of pieces, grouped by composer
Shape.menu = () => [...new Set(PIECES.map(p => p.by))].map(by => { const g = document.createElement('optgroup'); g.label = by; g.append(...PIECES.filter(p => p.by === by).map(p => new Option(p.title, p.id))); return g; });
const COL = { a: '#a87400', b: '#2673c4' }, mine = [];
let gl, scene, sides, data, A, B, R, off = 0, range = [0, 1], diffs, level = true, linedUp = true, over = false, one = false, pos = 0, sel = null, side = 'a', job = 0, retry = null; // retry: a file that didn't fit the last piece
let yaw = -.42, tilt = .55, zoom = 1, lens = 28, dirty = true, open = false, size = [0, 0, false];
const camera = new T.PerspectiveCamera(28, 1, .5, 200);
const toB = t => R.at(t) + off, toA = t => R.back(t - off);          // a's clock <-> b's clock
const snd = p => !!(p.pcm || p.levels); // a sound recording, not notes
let extra = [];                          // performances added by visitors
const you = p => mine.includes(p), short = p => { const s = p.name.replace(/ \(.*\)$/, ''); return [A, B].some(q => q && q !== p && q.name && q.name.replace(/ \(.*\)$/, '') === s) ? p.name : s; };
const name = p => you(p) ? 'Your performance' : p.name, be = p => you(p) ? 'You are' : `${short(p)} is`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);

// ---- scene: one renderer, two halves ----
function setup() {
  gl = new T.WebGLRenderer({ canvas: $('duoView'), antialias: true, alpha: true }); gl.autoClear = false; gl.setClearColor(0x000000, 0);
  sides = ['a', 'b'].map(k => {
    const scene = new T.Scene(), root = new T.Group(); scene.add(root, new T.HemisphereLight(0xffffff, 0x6a4038, .85));
    const sun = new T.DirectionalLight(0xfff1dc, .85); sun.position.set(-6, 7, 3); scene.add(sun);
    const slab = new T.Mesh(new T.BoxGeometry(W, .12, D), new T.MeshStandardMaterial({ color: 0x17100f, roughness: .5 })); slab.position.y = -.075;
    const post = line([[0, 0, 0], [0, H, 0]], 0x2a1a14, .8), head = new T.Group(), see = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, side: T.DoubleSide, depthWrite: false });
    const pane = new T.Mesh(new T.PlaneGeometry(D, H), see(COL[k], .28)); pane.rotation.y = Math.PI / 2; pane.position.y = H / 2;
    const c = [[0, -1], [H, -1], [H, 1], [0, 1]].map(([y, z]) => [0, y, z * D / 2]); head.add(pane, line(c.flatMap((p, i) => [p, c[(i + 1) % 4]]), COL[k], 1));
    const mark = new T.Mesh(new T.BoxGeometry(1, H, D), see(0x2a1a14, .3)); mark.position.y = H / 2; mark.visible = false;
    root.add(slab, post, head, mark);
    return { k, scene, root, post, head, mark, box: $(k === 'a' ? 'hA' : 'hB').querySelector('.lab') };
  });
}
// Superimposed: each shape gets its performer's colour, so the louder one shows on top.
const heightsOf = m => { const p = m.geometry.attributes.position, h = new Float32Array(p.count); for (let i = 0; i < h.length; i++) h[i] = p.getY(i); return h; };
function tint(mesh, k, least = 0) {
  mesh.children.forEach(m => m.isMesh && tint(m, k, .45));
  const h = heightsOf(mesh), col = mesh.geometry.attributes.color, dark = new T.Color(0x1a1210), full = new T.Color(k === 'a' ? 0xd69500 : 0x2673c4), pale = new T.Color(k === 'a' ? 0xffcb33 : 0x74b6f5), c = new T.Color();
  for (let i = 0; i < h.length; i++) { const v = Math.max(least, h[i] / H); if (v < .45) c.copy(dark).lerp(full, v / .45); else c.copy(full).lerp(pale, Math.min(1, (v - .45) / .5)); col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true;
}
// A recording's decibels and a piano's key speeds are different scales: give the recording the same spread of heights.
function matchHeights(mesh, like) {
  const h = heightsOf(mesh), want = heightsOf(like).sort(), order = Uint32Array.from(h, (_, i) => i).sort((p, q) => h[p] - h[q]), p = mesh.geometry.attributes.position;
  order.forEach((i, r) => p.setY(i, want[Math.round(r / (h.length - 1) * (want.length - 1))])); p.needsUpdate = true; mesh.geometry.computeVertexNormals();
}
// the same for a single curve
function matchCurve(pts, like) {
  if (like) { const want = like.map(o => o.h).sort((x, y) => x - y); [...pts].sort((x, y) => x.h - y.h).forEach((o, r) => { o.h = want[Math.round(r / (pts.length - 1) * (want.length - 1))]; }); }
  return pts;
}
function shapes() {
  const pts = [];
  const color = PIECE.find(p => PERFORMANCES[p[0]] === data)[0], peak = PEAK[color], span = [range, range.map(toB)], longest = Math.max(...span.map(([s, e]) => e - s));
  [A, B].forEach((p, i) => {
    const s = sides[i]; let q = p, [a, b] = span[i];
    if (linedUp && i) {
      [a, b] = range;
      const extra = R.skips.filter(k => k.who === 'b'); // a passage only b plays has no room on a's clock
      q = snd(p) ? { ...p, warp: toB } : { ...p, notes: p.notes.filter(n => !extra.some(k => n.t > k.bFrom + off && n.t < k.bTo + off)).map(n => { const t = toA(n.t); return { ...n, t, d: Math.max(.02, toA(n.t + n.d) - t) }; }) };
    } else if (!linedUp) b = a + longest;
    s.range = [a, b]; free(s.mesh); free(s.grid); s.mesh?.parent.remove(s.mesh); s.grid?.parent?.remove(s.grid);
    s.mesh = one ? oneCurve({ ...q, peak, color }, a, b, pts[i] = matchCurve(overall({ ...q, peak }, a, b), i && snd(p) && pts[0])) : surface({ ...q, peak, color }, a, b, 320, 220); ({ ticks: s.ticks, grid: s.grid } = axes(a, b, snd(p), size[0] < 760, s.box, snd(p) ? 1 : peak)); (over ? sides[0] : s).root.add(s.mesh); if (!over || !i) s.root.add(s.grid);
    (over && !linedUp ? sides[0] : s).root.add(s.head, s.mark);
  });
  if (over) { if (snd(B) && !one) matchHeights(sides[1].mesh, sides[0].mesh); tint(sides[0].mesh, 'a'); tint(sides[1].mesh, 'b'); }
  document.documentElement.style.setProperty('--pair', rampOf(color)[2]); dirty = true;
}
function fit() {
  $('duo').classList.toggle('over', over);
  const w = $('duoView').clientWidth, h = $('duoView').clientHeight; if (!w || !h || !gl) return;
  const stacked = !over && innerWidth <= 620; size = [stacked || over ? w : w / 2, stacked ? h / 2 : h, stacked];
  gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); dirty = true; if (R) strips();
}
const x3 = (s, t) => (clamp(t, ...s.range) - s.range[0]) / (s.range[1] - s.range[0]) * W - W / 2;
function frame() {
  if (!open) return; requestAnimationFrame(frame);
  if (sound.on) { const t = sound.now(); pos = clamp(side === 'a' ? t : toA(t), ...range); showPos(); const whole = range[0] === 0 && range[1] === A.len; if (sound.quiet() || (pos >= range[1] && !whole)) sound.stop(); }
  if (!dirty || !R) return; dirty = false;
  const [w, h, stacked] = size; gl.setScissorTest(false); gl.clear(); gl.setScissorTest(true);
  sides.map((s, i) => [s, i]).reverse().forEach(([s, i]) => { // the second one first: superimposed, it is drawn with the first
    const own = t => i && !linedUp ? toB(t) : t; s.head.position.x = x3(s, own(pos));
    s.mark.visible = !!sel; if (sel) { const l = x3(s, own(sel.from)), r = x3(s, own(sel.to)); s.mark.scale.x = Math.max(.04, r - l); s.mark.position.x = (l + r) / 2; }
    if (over && i) return;
    const v = [stacked || !i ? 0 : w, stacked && !i ? h : 0, w, h]; gl.setViewport(...v); gl.setScissor(...v);
    aim(camera, w / h, yaw, tilt, zoom, lens); place(w, h, { box: s.box, ticks: s.ticks, camera, yaw, post: s.post }); gl.render(s.scene, camera);
  });
}

// ---- playing: switching sides keeps the place in the music ----
const sound = player(() => labels(), { box: $('cTube'), started: () => { side = sound.piece === A ? 'a' : 'b'; labels(); }, ask: () => say('Press play in the video to start the recording. To hear a piano version instead, press the Play button here again.'), lost: (p, was) => { say(`${short(p)}: ${Shape.noVideo(p).replace('The', 'the')}, so you hear a piano playing the same notes.`); if (was) play(p === A ? 'a' : 'b'); } });
function labels() {
  for (const [id, p, k] of [['pA', A, 'a'], ['pB', B, 'b']]) if (p) $(id).hidden = !!p.levels, $(id).textContent = `${sound.on && side === k ? 'Pause' : 'Play'} ${you(p) ? 'Mine' : short(p)}`;
}
async function play(k) {
  if ((k === 'a' ? A : B)?.levels) return; // only the shape was saved
  if (!R) return; Shape.passage?.stop(); const same = sound.on && side === k; sound.stop(); if (same) return;
  side = k; if (pos >= range[1] - .1) pos = range[0];
  $(k === 'a' ? 'pA' : 'pB').textContent = 'Loading…';
  try { await sound.start(k === 'a' ? A : B, Math.max(0, k === 'a' ? pos : toB(pos))); } catch { $('cClock').textContent = 'Sound unavailable'; } labels();
}
$('pA').onclick = () => play('a'); $('pB').onclick = () => play('b');
// follow the first performer, or the second when the first is a visitor's or your own
const score = withGuide(scorePanel($('cScore'), $('cScoreOn'), t => jump(t)), $('cGuide'), $('cGuideOn'), t => jump(t));
function follow() {
  const id = PIECE.find(p => PERFORMANCES[p[0]] === data)[0], own = p => data.list.includes(p);
  own(A) ? score.show(id, A.id) : own(B) ? score.show(id, B.id, toB, toA) : score.show(null); score.at(pos);
}
function showPos() {
  score.at(pos);
  $('cSeek').value = Math.round((pos - range[0]) / (range[1] - range[0]) * 1000); $('cClock').textContent = `${mmss(pos)} | ${mmss(Math.max(0, toB(pos)))}`;
  $('cSeek').setAttribute('aria-valuetext', `${mmss(pos)} in the first, ${mmss(Math.max(0, toB(pos)))} in the second`);
  for (const [id, p, t] of [['wA', A, pos], ['wB', B, toB(pos)]]) { $(id).hidden = !p?.yt; if (p?.yt) { $(id).href = `https://www.youtube.com/watch?v=${p.yt}&t=${Math.max(0, Math.floor(t + (p.ytAt || 0)))}s`; $(id).textContent = `${p.ytAt == null ? 'Watch' : p.tube && !p.noTube ? 'Open on YouTube:' : 'YouTube:'} ${short(p)} at ${mmss(Math.max(0, t))}`; } }
  for (const l of document.querySelectorAll('.strip .now')) l.setAttribute('transform', `translate(${sx(pos)} 0)`); dirty = true;
}
function jump(t) { const on = sound.active; sound.stop(); pos = clamp(t, ...range); showPos(); if (on) play(side); }
$('cSeek').oninput = e => jump(range[0] + e.target.value / 1000 * (range[1] - range[0]));

// ---- the difference charts ----
let sw = 600; const sx = t => (t - range[0]) / (range[1] - range[0]) * sw;
const curve = kind => kind === 'time' ? i => Math.log2(R.slow[i] / (level ? R.tempo : 1)) : i => R.vol[i] - (level ? R.loud : 0);
function strips() {
  sw = $('sT').clientWidth; if (!sw) return;
  for (const [id, kind, up, down] of [['sT', 'time', 'slower', 'slower'], ['sV', 'vol', 'louder', 'louder']]) {
    const f = curve(kind), h = 150, mid = 80, ys = Array.from({ length: R.n }, (_, i) => f(i)), abs = ys.map(Math.abs).sort((p, q) => p - q), top = Math.max(kind === 'time' ? .3 : 4, abs[Math.floor(abs.length * .985)]);
    const y = v => mid - clamp(v / top, -1, 1) * 52, X = i => sx(R.from + i * R.step).toFixed(1), skip = Math.max(1, Math.floor(R.n / sw));
    const area = sign => { let d = `M${X(0)} ${mid}`; for (let i = 0; i < R.n; i += skip) { let v = 0; for (let j = i; j < Math.min(R.n, i + skip); j++) if (ys[j] * sign > v * sign) v = ys[j]; d += `L${X(i)} ${y(v).toFixed(1)}`; } return d + `L${X(R.n - 1)} ${mid}Z`; };
    // scale line: a round value either side of the middle
    const unit = kind === 'time' ? [[Math.log2(1.1), '10%'], [Math.log2(1.25), '25%'], [1, 'twice as slow']].filter(u => u[0] < top * .95).pop() : [[1, '1'], [2, '2'], [5, '5'], [10, '10'], [20, '20'], [40, '40']].filter(u => u[0] < top * .95).pop();
    const lines = [1, -1].map(s => `<line x2="${sw}" y1="${y(unit[0] * s)}" y2="${y(unit[0] * s)}" stroke="#d9b99b"/>`).join(''), scale = [1, -1].map(s => `<text x="${sw - 4}" y="${y(unit[0] * s) - 4}" text-anchor="end">${unit[1]}${kind === 'vol' ? ' dB' : ''}</text>`).join('');
    const taken = { u: [], d: [] }, spots = {}; // keep the number badges from overlapping
    diffs[kind].map((d, i) => [d, i]).sort((p, q) => p[0].from - q[0].from).forEach(([d, i]) => { const v = f(clamp(Math.round(((d.from + d.to) / 2 - R.from) / R.step), 0, R.n - 1)), l = taken[v > 0 ? 'd' : 'u'], c = Math.max(clamp(sx((d.from + d.to) / 2), 10, sw - 10), (l[l.length - 1] ?? -99) + 22); l.push(c); spots[i] = [c, v]; });
    const nums = diffs[kind].map((d, i) => { const l = sx(d.from), r = sx(d.to), [c, v] = spots[i]; return `<rect x="${l}" y="28" width="${Math.max(2, r - l)}" height="104" fill="#2a1a14" opacity="${sel === d ? .3 : .1}"/><circle cx="${c}" cy="${v > 0 ? 139 : 21}" r="10" fill="#2a1a14"/><text class="n" x="${c}" y="${v > 0 ? 143.5 : 25.5}">${i + 1}</text>`; }).join('');
    const gaps = R.skips.map(k => `<rect x="${sx(k.from)}" y="28" width="${Math.max(3, sx(k.to) - sx(k.from))}" height="104" fill="url(#hatch-${id})"/>`).join('');
    $(id).innerHTML = `<svg role="img" aria-label="${kind === 'time' ? 'Timing' : 'Volume'} difference over time; the biggest are listed below"><defs><pattern id="hatch-${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line y2="7" stroke="#5a463c" stroke-width="2" opacity=".5"/></pattern></defs>${lines}<path d="${area(1)}" fill="${COL.b}"/><path d="${area(-1)}" fill="${COL.a}"/><line x2="${sw}" y1="${mid}" y2="${mid}" stroke="#5a463c"/>${gaps}${scale}${nums}<line class="now" y1="14" y2="136" stroke="#2a1a14" stroke-width="2"/></svg>`;
    $(id + 'k').innerHTML = `<span><i class="sw b"></i>Up: ${esc(you(B) ? 'you' : short(B))} ${up}</span><span><i class="sw a"></i>Down: ${esc(short(A))} ${down}</span>`;
    const s = $(id).firstChild, at = e => clamp(range[0] + (e.clientX - s.getBoundingClientRect().left) / sw * (range[1] - range[0]), R.from, R.to);
    s.onclick = e => jump(at(e)); s.onpointerleave = () => { $('sTip').hidden = true; };
    s.onpointermove = e => {
      const t = at(e), i = clamp(Math.round((t - R.from) / R.step), 0, R.n - 1), p = Math.round((2 ** curve('time')(i) - 1) * 100), v = +curve('vol')(i).toFixed(1), tip = $('sTip'), box = $('strips').getBoundingClientRect();
      tip.textContent = ''; const b = document.createElement('b'); b.textContent = `${mmss(t)} in ${short(A)}, ${mmss(Math.max(0, toB(t)))} in ${you(B) ? 'yours' : short(B)}`;
      tip.append(b, document.createElement('br'), `${be(B)} ${p ? Math.abs(p) + (p > 0 ? '% slower' : '% faster') : 'at the same speed'}, ${v ? `${Math.abs(v)} decibels ${v > 0 ? 'louder' : 'softer'}` : 'just as loud'}`);
      tip.hidden = false; tip.style.left = clamp(e.clientX - box.left - tip.offsetWidth / 2, 0, Math.max(0, box.width - tip.offsetWidth)) + 'px'; tip.style.top = s.getBoundingClientRect().top - box.top - tip.offsetHeight + 14 + 'px';
    };
  }
  showPos();
}
function lists() {
  for (const [id, kind] of [['lT', 'time'], ['lV', 'vol']]) {
    $(id).replaceChildren(...diffs[kind].map((d, i) => {
      const li = document.createElement('li'), b = document.createElement('button'), n = document.createElement('b'), s = document.createElement('span'), w = document.createElement('small');
      n.textContent = i + 1;
      s.textContent = kind === 'time' ? `${be(B)} ${Math.abs(d.sec).toFixed(1)} s ${d.sec > 0 ? 'slower' : 'faster'} through here (${Math.abs(Math.round(d.pct))}%)` : `${be(B)} ${Math.abs(d.diff).toFixed(1)} decibels ${d.diff > 0 ? 'louder' : 'softer'} for ${(d.to - d.from).toFixed(1)} s`;
      const part = (x, y) => mmss(x) === mmss(y) ? mmss(x) : `${mmss(x)} to ${mmss(y)}`; w.textContent = `${part(d.from, d.to)} in ${short(A)}, ${part(Math.max(0, toB(d.from)), Math.max(0, toB(d.to)))} in ${you(B) ? 'yours' : short(B)}`;
      b.append(n, s, w); b.setAttribute('aria-pressed', sel === d);
      b.onclick = () => { sel = sel === d ? null : d; if (sel) jump(Math.max(range[0], d.from - 1)); strips(); lists(); dirty = true; document.querySelectorAll('#' + id + ' button')[i].focus({ preventScroll: true }); };
      li.append(b); return li;
    }));
    if (!diffs[kind].length) { const li = document.createElement('li'); li.textContent = 'No clear differences.'; $(id).append(li); }
  }
}
function judge() {
  sel = null; diffs = biggestDifferences(R, level);
  const a = range[1] - range[0], b = toB(range[1]) - toB(range[0]), p = Math.round((R.tempo - 1) * 100), v = +R.loud.toFixed(1), whole = range[0] === 0;
  const poss = you(B) ? 'Your' : `${short(B)}’s`;
  $('dSum').textContent = `${whole ? '' : `${name(B)} covers ${mmss(range[0])} to ${mmss(range[1])} of the piece. `}${short(A)} takes ${mmss(a)}, ${you(B) ? 'you take' : `${short(B)} takes`} ${mmss(b)}. ${poss} usual tempo is ${p ? `${Math.abs(p)}% ${p > 0 ? 'slower' : 'faster'}` : 'the same'}`
    + (R.db ? '. Volume is approximate for a sound recording: it compares rises and falls around each performance’s own average.' : `, and ${v ? `${poss.toLowerCase() === 'your' ? 'your' : poss} notes are ${Math.abs(v)} decibels ${v > 0 ? 'louder' : 'softer'} on average` : 'the average volume is the same'}. ${Math.round(R.matched * 100)}% of ${short(A)}’s notes were matched.`);
  const len = s => s < 60 ? `${Math.round(s)} seconds` : `${mmss(s)} long`, cut = R.skips.map(k => k.who === 'b' ? [B, A, toB(k.from), toB(k.to)] : [A, B, k.from, k.to]);
  $('dSkip').hidden = !cut.length;
  const say2 = [A, B].map(p => [p, cut.filter(k => k[0] === p)]).filter(k => k[1].length).map(([p, l]) => `${you(p) ? 'You play' : `${short(p)} plays`} extra music at ${l.map(([, , s, e]) => `${mmss(Math.max(0, s))} (${len(e - s)})`).join(', ').replace(/, ([^,]*)$/, ' and $1')}`);
  $('dSkip').textContent = cut.length ? `${say2.join('. ')}. ${cut.length > 1 ? 'These are probably repeats' : 'It’s probably a repeat'} the other leaves out, so timing and volume aren’t compared there.` : '';
  const id = PIECE.find(p => PERFORMANCES[p[0]] === data)[0], soft = [A, B].filter(p => ROSTER[id]?.list.some(q => q[0] === p.id && q[2])).map(short);
  $('dAbout').textContent = data.about || (soft.length ? `Software worked out the notes and volume of ${soft.join(' and ')} from album recordings, so treat small differences as estimates.` : 'Volume is measured key speed, recorded on a computer-equipped piano. Performer names are as shortened in the ASAP dataset.');
  strips(); lists(); dirty = true;
}
$('level').onclick = () => { level = !level; $('level').setAttribute('aria-pressed', level); if (R) judge(); };

// ---- choosing performances ----
const load = id => Shape.roll(id);
const say = t => { $('cNote').textContent = t; }, rest = () => new Promise(r => setTimeout(r, 30));
function options(a, b) {
  const id = PIECE.find(p => PERFORMANCES[p[0]] === data)[0];
  for (const s of ['cA', 'cB']) $(s).replaceChildren(...Shape.kinds(id, ROSTER[id].list).map(([t, l]) => { const g = document.createElement('optgroup'); g.label = t; g.append(...l.map(p => new Option(p[1], p[0]))); return g; }));
  const here = extra.filter(p => PERFORMANCES[p.piece] === data);
  for (const [id, list] of [['cA', here.filter(p => p.kind === 'notes')], ['cB', here]]) if (list.length) { const g = document.createElement('optgroup'); g.label = 'Added by Visitors'; g.append(...list.map(p => new Option(p.name, p.id))); $(id).append(g); }
  if (mine.length) { const g = document.createElement('optgroup'); g.label = 'Yours'; mine.forEach((p, i) => g.append(new Option(p.title, 'mine' + i))); $('cB').prepend(g); }
  const d = PIECE.find(p => PERFORMANCES[p[0]] === data);
  $('cA').value = a; $('cB').value = b; if (!$('cA').value) $('cA').value = d[2]; if (!$('cB').value) $('cB').value = d[3];
}
const find = v => v.startsWith('mine') ? mine[+v.slice(4)] : v.startsWith('add-') ? extra.find(p => p.id === v) : (p => { if (!p.len) finish(Object.assign(p, { notes: decode(p.notes) }, sourceOf(PIECE.find(q => PERFORMANCES[q[0]] === data)[0], p.id))); return p; })(data.list.find(p => p.id === v));
async function piece(id, a, b) {
  const n = ++job; sound.stop(); say('Loading the performances…');
  try { await load(id); } catch { say('Couldn’t load the performances. Check your connection and choose the piece again.'); return; }
  if (n !== job) return; const d = PIECE.find(p => p[0] === id); data = PERFORMANCES[id]; data.title ||= d[1]; $('cPiece').value = id; Shape.picked?.(id); options(a || d[2], b || d[3]); await compare(); Shape.passage?.follow();
}
async function compare() {
  const n = ++job; sound.eject(); say('Lining up the two performances…'); await rest(); if (n !== job) return;
  const a = find($('cA').value), b = find($('cB').value); for (const p of [a, b]) if (p.noTube === 'slow') p.noTube = null;
  try { for (const p of [a, b]) if (p.fetch && !p.ready) { say(`Loading ${p.name}…`); await p.fetch(); p.ready = true; if (n !== job) return; } }
  catch (e) { console.warn(e); say('Couldn’t load that performance. Check your connection and try again.'); return; }
  try {
    if (b.pcm && !b.heard) { const h = await listen(b.pcm, b.rate, f => { if (n === job) say(`Listening to your recording… ${Math.round(f * 100)}%`); }); b.heard = h; if (n !== job) return; await rest(); }
    const r = alignPerformances(a, snd(b) ? { ...b.heard, free: true } : { notes: b.notes, len: b.len, free: you(b) || !!b.fetch });
    if (snd(b) ? r.heard < .22 || r.to - r.from < b.heard.len * .4 : r.matched < .65) { say(`${name(b)} doesn’t seem to be ${data.title}. Choose the matching piece, or open another file.${R ? ' Still showing the last comparison.' : ''}`); if (you(b)) retry = 'mine' + mine.indexOf(b); if (R) options(A.id, you(B) ? 'mine' + mine.indexOf(B) : B.id); return; }
    if (you(b)) retry = null; A = a; B = b; R = r; off = snd(b) ? b.heard.start : 0;
  } catch (e) { console.warn(e); say('Couldn’t line these two up. Try another pair.'); return; }
  range = R.from < 3 && R.to > a.len - 8 ? [0, a.len] : [R.from, R.to]; pos = range[0];
  heads();
  $('cSwap').disabled = you(B) || snd(B); $('duoView').setAttribute('aria-label', `3D graphs of ${name(A)} and ${name(B)}`);
  say(you(B) ? `Your performance is lined up with ${short(A).replace(/\.$/, '')}.` : ''); labels(); judge(); shapes(); follow(); showPos();
}
$('cPiece').append(...Shape.menu()); $('cPiece').onchange = e => piece(e.target.value, null, retry || (you(B) ? 'mine' + mine.indexOf(B) : null));
const pick = (me, other, was) => () => { if ($(me).value === $(other).value) $(other).value = was(); compare(); };
$('cA').onchange = pick('cA', 'cB', () => A.id); $('cB').onchange = pick('cB', 'cA', () => B.id && !you(B) && !snd(B) ? B.id : data.list.find(p => p.id !== $('cB').value).id);
$('cSwap').onclick = () => { if (!you(B) && !snd(B)) { [$('cA').value, $('cB').value] = [$('cB').value, $('cA').value]; compare(); } };
Shape.compareFile = async f => {
  say(`Reading ${f.name}…`); await rest();
  try { mine.push(await read(f)); } catch (e) { console.warn(e); say(`Couldn’t read ${f.name}. Try a MIDI, MP3 or WAV file.`); return; }
  options($('cA').value, 'mine' + (mine.length - 1)); await compare();
};
$('cFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) Shape.compareFile(f); };

// ---- used by contribute.js ----
Shape.titles = Object.fromEntries(PIECE.map(p => [p[0], p[1]]));
Shape.setAdded = list => {
  extra = list; if (!data) return; const a = $('cA').value, b = $('cB').value; options(a, b);
  if ($('cA').value !== a || $('cB').value !== b) compare(); // the one on screen was removed
};
Shape.showAdded = (id, v) => piece(id, null, v);
// Does this recording fit the piece? Lines it up with that piece's first performer.
Shape.fits = async (id, p, tell) => {
  await load(id); const l = PERFORMANCES[id].list, a = l.find(q => q.id === PIECE.find(x => x[0] === id)[2]); if (!a.len) finish(Object.assign(a, { notes: decode(a.notes) }, sourceOf(id, a.id)));
  if (p.pcm && !p.heard) p.heard = await listen(p.pcm, p.rate, tell);
  await rest(); const r = alignPerformances(a, p.pcm ? { ...p.heard, free: true } : { notes: p.notes, len: p.len, free: true });
  return p.pcm ? r.heard >= .22 && r.to - r.from >= p.heard.len * .4 : r.matched >= .65;
};

function heads() {
  const tag = (p, k) => { const s = document.createElement('span'), i = document.createElement('i'); i.className = 'sw ' + k; s.append(i, you(p) ? 'Your Performance' : p.name); return s; };
  $('hA').querySelector('h2').replaceChildren(tag(A, 'a'), ...over ? [tag(B, 'b')] : []); $('hB').querySelector('h2').replaceChildren(tag(B, 'b'));
  $('overNote').textContent = (linedUp ? 'The higher color is the louder performer at that moment.' : 'Each shape keeps its own pace, so the same music drifts apart.') + (snd(B) ? ' A sound recording’s volume is matched approximately.' : '');
  $('overNote').hidden = !over;
}

// ---- view controls ----
group('cLay', [['two', 'Side by Side'], ['over', 'Superimpose']], () => over ? 'over' : 'two', k => { over = k === 'over'; if (!R) return; heads(); fit(); shapes(); });
group('cForm', [['land', 'Landscape'], ['line', 'One Curve']], () => one ? 'line' : 'land', k => { one = k === 'line'; if (R) shapes(); });
group('cClockMode', [['line', 'Lined Up'], ['own', 'Own Clocks']], () => linedUp ? 'line' : 'own', k => { linedUp = k === 'line'; if (R) { heads(); shapes(); } });
let camKey = 'angle';
const markCam = group('cCam', [['angle', 'An Angle'], ['above', 'Above'], ['side', 'The Side']], () => camKey, k => { camKey = k; [yaw, tilt] = CAMS[k]; zoom = 1; lens = k === 'angle' ? 28 : 5; dirty = true; });
const turn = (y, e) => { yaw += y; tilt = clamp(tilt + e, .03, 1.57); camKey = ''; markCam(); dirty = true; }, scale = f => { zoom = clamp(zoom * f, .6, 4); dirty = true; };
$('cIn').onclick = () => scale(1.25); $('cOut').onclick = () => scale(.8);
const view = $('duoView'); let drag = null;
view.onpointerdown = e => { drag = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId); };
view.onpointermove = e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; if (dx || dy) { drag = [e.clientX, e.clientY]; turn(-dx * .007, e.pointerType === 'mouse' ? dy * .006 : 0); } };
view.onpointerup = view.onpointercancel = () => { drag = null; };
view.onkeydown = e => { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) turn(...k); else if (e.key === '+' || e.key === '=') scale(1.25); else if (e.key === '-') scale(.8); else return; e.preventDefault(); };

// what a link to this comparison needs; your own files can't be linked to
Shape.compared = () => { const id = $('cPiece').value, ok = p => p && data?.list.includes(p); return ok(A) && ok(B) ? { p: id, a: A.id, b: B.id, ...(pos >= 1 && { t: Math.floor(pos) }) } : null; };
Shape.compareStep = d => { if (R) jump(pos + d); };
Shape.openCompare = q => {
  const ask = q?.get('p'), t = +q?.get('t'); if (ask && PIECE.some(p => p[0] === ask)) { if (!open) { open = true; if (!gl) setup(); fit(); requestAnimationFrame(frame); } piece(ask, q.get('a'), q.get('b')).then(() => { if (t > 0 && R && $('cPiece').value === ask) jump(t); }); return; }
  if (open) return; open = true; if (!gl) setup(); fit(); requestAnimationFrame(frame); if (!data) { const at = globalThis.Shape.soloId?.(); piece(PIECE.some(p => p[0] === at) ? at : 'la-campanella'); } };
const hot = globalThis.claude?.hot; hot?.snapshot?.(() => ({ form: { aUrl: $('aUrl').value, aWho: $('aWho').value, sPiece: $('sPiece').value, sBy: $('sBy').value, sWho: $('sWho').value }, p: $('cPiece').value, a: A?.id, b: B && !you(B) ? B.id : null }));
hot?.ready?.(s => { if (open && s?.p && data !== globalThis.PERFORMANCES?.[s.p]) piece(s.p, s.a, s.b); });
Shape.closeCompare = () => { open = false; sound.stop(); Shape.passage?.stop(); };
// for passage.js: the piece on show, and the bar being played
Shape.comparing = () => ({ id: open && data ? $('cPiece').value : null, bar: R ? score.bar(pos)?.n : null });
const watch = new ResizeObserver(fit); watch.observe($('duo'));
if (/^#compare(\?|$)/.test(location.hash)) dispatchEvent(new Event('hashchange'));
}
