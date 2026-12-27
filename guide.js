// Guided listening: a short note about what is happening now, following whoever is playing.
// guide-notes.js holds the notes for each piece and when each performer reaches them.
{
const KEY = 'shape-guide', panels = []; let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
// Joins a score panel, so both get the same performer and the same clock. seek(t): someone asked to jump there.
// The parts of the piece as this performer plays it: [{ t, name }]. A repeat brings its names back.
globalThis.partsOf = async function (piece, who) {
  const list = globalThis.SECTIONS?.[piece]; if (!list || !globalThis.HAS_SCORE?.includes(piece)) return [];
  const d = await scoreBook.open(piece), pts = d.who[who], from = list.map(([b]) => d.bars.indexOf(b)), out = []; let was = -1, at = -1;
  for (const [t, i] of pts || []) { const k = d.pos[i][2]; if (k === was) continue; was = k; let n = 0; from.forEach((b, j) => { if (b <= k) n = j; }); if (n === at) continue; at = n; if (out.at(-1)?.name !== list[n][1]) out.push({ t: out.length ? t : 0, name: list[n][1] }); }
  return out;
};
globalThis.withGuide = function (score, box, button, seek) {
  const me = { piece: null, list: null, t: 0, now: -1, via: null, back: null, parts: [], job: 0 };
  box.innerHTML = '<div class="in"><b></b><p></p><div class="nav"><button type="button" aria-label="Previous Note">‹</button><span></span><button type="button" aria-label="Next Note">›</button></div></div>';
  const [prev, next] = box.querySelectorAll('button'), text = box.querySelector('p'), count = box.querySelector('span'), part = box.querySelector('b');
  me.draw = () => {
    box.hidden = !on || !me.list; button.hidden = !me.list; button.setAttribute('aria-pressed', on); if (box.hidden) return;
    let here = ''; for (const q of me.parts) if (q.t <= me.t + .05) here = q.name; if (part.textContent !== here) part.textContent = here;
    let i = 0; while (i + 1 < me.list.length && me.list[i + 1][0] <= me.t + .05) i++;
    if (i === me.now) return; me.now = i; const all = GUIDE[me.piece].notes, k = me.list[i][1];
    text.textContent = all[k]; count.textContent = `${k + 1} of ${all.length}`; prev.disabled = i === 0; next.disabled = i === me.list.length - 1;
    if (!matchMedia('(prefers-reduced-motion:reduce)').matches) text.animate?.([{ opacity: 0 }, { opacity: 1 }], 350);
  };
  const go = i => { const t = me.list?.[i]?.[0]; if (t != null) seek(me.back ? me.back(t + .06) : t + .06); };
  prev.onclick = () => go(me.now - 1); next.onclick = () => go(me.now + 1);
  button.onclick = () => { on = !on; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {} document.body.classList.toggle('guided', on); for (const p of panels) { p.now = -1; p.draw(); } };
  document.body.classList.toggle('guided', on); panels.push(me);
  return {
    show(piece, who, via, back) { me.piece = piece; me.list = globalThis.GUIDE?.[piece]?.at[who] || null; me.via = via; me.back = back; me.now = -1; me.parts = []; const job = ++me.job; if (me.list) partsOf(piece, who).then(l => { if (job === me.job) { me.parts = l; me.draw(); } }).catch(console.warn); me.draw(); return score.show(piece, who, via, back); },
    bar: t => score.bar(me.via ? me.via(t) : t),
    at(t) { me.t = me.via ? me.via(t) : t; me.draw(); score.at(t); }
  };
};
}
