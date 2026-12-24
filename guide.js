// Guided listening: a short note about what is happening now, following whoever is playing.
// guide-notes.js holds the notes for each piece and when each performer reaches them.
{
const KEY = 'shape-guide', panels = []; let on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch {}
// Joins a score panel, so both get the same performer and the same clock. seek(t): someone asked to jump there.
// play: the page's own play button, repeated here so it is always in view.
globalThis.withGuide = function (score, box, button, seek, play) {
  const me = { piece: null, list: null, t: 0, now: -1, via: null, back: null };
  box.innerHTML = '<div class="in"><button type="button" aria-label="Previous Note">‹</button><p></p><span></span><button type="button" aria-label="Next Note">›</button></div>';
  const [prev, next] = box.querySelectorAll('button'), text = box.querySelector('p'), count = box.querySelector('span');
  if (play) { const b = document.createElement('button'), same = () => { b.textContent = play.textContent; }; b.type = 'button'; b.className = 'go'; b.onclick = () => play.click(); same(); new MutationObserver(same).observe(play, { childList: true, characterData: true, subtree: true }); prev.before(b); }
  me.draw = () => {
    box.hidden = !on || !me.list; button.hidden = !me.list; button.setAttribute('aria-pressed', on); if (box.hidden) return;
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
    show(piece, who, via, back) { me.piece = piece; me.list = globalThis.GUIDE?.[piece]?.at[who] || null; me.via = via; me.back = back; me.now = -1; me.draw(); return score.show(piece, who, via, back); },
    bar: t => score.bar(me.via ? me.via(t) : t),
    at(t) { me.t = me.via ? me.via(t) : t; me.draw(); score.at(t); }
  };
};
}
