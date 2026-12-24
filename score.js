// The sheet music, one line at a time, following whoever is playing.
// scores/<piece>.js holds the engraved lines, where each moment sits on them, and when each performer reaches it.
{
const el = id => document.getElementById(id), cache = {};
const KEY = 'shape-score'; let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(Error('Not loaded')); }; document.body.append(s); });
const open = id => cache[id] ||= (async () => {
  if (!globalThis.SCORES?.[id]) await script(`scores/${id}.js`);
  const bytes = Uint8Array.from(atob(SCORES[id]), c => c.charCodeAt(0)); delete SCORES[id];
  const d = JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  for (const w in d.who) { let t = 0, i = 0; d.who[w] = d.who[w].map(([a, b]) => [(t += a) / 100, i += b]); } // stored as steps
  const tall = d.sys.map(s => s[1] / s[0]).sort((a, b) => a - b); d.tall = Math.min(.19, tall[Math.floor(tall.length * .85)]); if (tall.at(-1) > .4) d.tall = .27; // one height for the whole piece, so nothing below jumps; taller lines are drawn smaller
  d.last = d.bars.filter(b => /^\d+$/.test(b)).at(-1);
  return d;
})().catch(e => { delete cache[id]; throw e; });
// note heads, clefs and so on are shared by every piece: add the ones not on the page yet
let shelf; const glyphs = d => {
  if (!shelf) { shelf = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); shelf.setAttribute('class', 'glyphs'); shelf.setAttribute('aria-hidden', 'true'); document.body.append(shelf); }
  const fresh = (d.defs.match(/<symbol[\s\S]*?<\/symbol>/g) || []).filter(g => !el(g.match(/id="([^"]+)"/)[1])); if (fresh.length) shelf.insertAdjacentHTML('beforeend', fresh.join('').replace(/overflow="inherit"/g, 'overflow="visible"'));
};
const panels = [];
// seek(t): called with a time on the performer's clock when someone clicks the music
globalThis.scorePanel = function (box, button, seek) {
  const me = { data: null, pts: null, line: -1, t: 0, job: 0 };
  box.innerHTML = `<div class="lines"><div class="ln"><div class="sheet"></div><i class="now"></i></div><div class="ln next"><div class="sheet"></div></div></div><p class="cap"><span class="bar-no"></span><a target="_blank" rel="noopener">Editions on IMSLP</a></p>`;
  const wrap = box.querySelector('.lines'), [cur, next] = box.querySelectorAll('.sheet'), now = box.querySelector('.now'), no = box.querySelector('.bar-no'), link = box.querySelector('a');
  const fits = i => { const s = me.data.sys[i]; return s ? Math.min(1, me.data.tall / (s[1] / s[0])) : 1; };
  const svg = i => { const s = me.data.sys[i]; return s ? `<svg style="width:${fits(i) * 100}%" viewBox="0 0 ${s[0]} ${s[1]}" aria-hidden="true">${s[2]}</svg>` : ''; };
  const find = t => { const p = me.pts; let l = 0, h = p.length - 1; if (t < p[0][0]) return 0; while (h > l) { const m = (l + h + 1) >> 1; if (p[m][0] <= t) l = m; else h = m - 1; } return l; };
  me.draw = () => {
    box.hidden = !on || !me.id; button.setAttribute('aria-pressed', on); button.hidden = !me.id; if (box.hidden || !me.pts) return;
    const p = me.pts, k = find(me.t), a = me.data.pos[p[k][1]], b = p[k + 1] && me.data.pos[p[k + 1][1]]; let x = a[1];
    if (b) { // glide to the next note, or to the end of the line when the music turns to a new one
      const f = Math.max(0, Math.min(1, (me.t - p[k][0]) / (p[k + 1][0] - p[k][0]))), to = b[0] === a[0] && b[1] >= a[1] ? b[1] : b[0] === a[0] + 1 ? Math.max(a[1], .985) : a[1]; x += (to - x) * f;
    }
    x = .5 + (x - .5) * fits(a[0]);
    if (a[0] !== me.line) { me.line = a[0]; cur.innerHTML = svg(a[0]); next.innerHTML = svg(a[0] + 1); }
    now.style.left = x * 100 + '%'; const n = me.data.bars[a[2]]; const words = n === '0' ? 'Pickup to Bar 1' : /^\d+$/.test(n) ? `Bar ${n} of ${me.data.last}` : ''; if (no.textContent !== words) no.textContent = words;
    if (wrap.scrollWidth > wrap.clientWidth + 2) { const w = cur.offsetWidth, want = x * w - wrap.clientWidth * .35; if (Math.abs(want - wrap.scrollLeft) > wrap.clientWidth * .3 || me.jumped) wrap.scrollLeft = want; } me.jumped = false;
  };
  // piece and performer; via(t) turns another performer's clock into this one's
  me.show = async (piece, who, via, back) => {
    const n = ++me.job; const none = !globalThis.HAS_SCORE?.includes(piece); box.classList.toggle('none', none);
    if (none) { me.pts = null; me.id = piece && globalThis.IMSLP?.[piece] ? piece : null; link.href = globalThis.IMSLP?.[piece] || ''; link.hidden = !me.id; no.textContent = 'No score can follow this piece yet.'; me.draw(); return; }
    const same = me.id === piece; me.id = piece; me.via = via; me.back = back; me.pts = null; box.classList.add('wait'); if (!same) { cur.innerHTML = next.innerHTML = ''; me.line = -1; } link.hidden = !(link.href = globalThis.IMSLP?.[piece] || ''); no.textContent = 'Loading the score…'; me.draw(); if (!on) return;
    try { const d = await open(piece); if (n !== me.job) return; glyphs(d);
      me.data = d; box.style.setProperty('--tall', d.tall); me.pts = d.who[who]; me.line = -1; box.classList.remove('wait'); if (!me.pts) { me.id = null; } me.jumped = true; me.draw(); }
    catch (e) { console.warn(e); if (n === me.job) no.textContent = 'The score didn’t load. Choose the piece again to retry.'; }
  };
  me.at = t => { me.t = me.via ? me.via(t) : t; me.draw(); };
  // the bar being played at a time: its number, and when this performer starts and leaves it
  me.bar = t => { if (!me.pts || me.via) return null; const p = me.pts, k = find(t), b = i => me.data.pos[p[i][1]][2]; let i = k, j = k; while (i && b(i - 1) === b(k)) i--; while (j < p.length && b(j) === b(k)) j++; return { n: me.data.bars[b(k)], from: p[i][0], to: p[j]?.[0] ?? Infinity }; };
  me.again = () => { if (me.id) me.show(me.id, me.who, me.via, me.back); };
  const show = me.show; me.show = (p, w, v, b) => { me.who = w; return show(p, w, v, b); };
  box.onclick = e => {
    const ln = e.target.closest('.ln'); if (!ln || !me.pts) return; const r = ln.getBoundingClientRect(), line = me.line + (ln.classList.contains('next') ? 1 : 0), x = .5 + ((e.clientX - r.left) / r.width - .5) / fits(line); let best = null, gap = 9e9;
    // the nearest note; when the line is played twice, the time through that is closest to now
    for (const [t, i] of me.pts) { const [l, q] = me.data.pos[i]; if (l !== line) continue; const d = Math.abs(q - x) * 1000 + Math.min(20, Math.abs(t - me.t) / 60); if (d < gap) { gap = d; best = t; } }
    if (best != null) { me.jumped = true; seek(me.back ? me.back(best) : best); }
  };
  button.onclick = () => { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} document.body.classList.toggle('scored', on); for (const p of panels) on && !p.pts ? p.again() : p.draw(); };
  document.body.classList.toggle('scored', on); panels.push(me); return me;
};
}
