// A small player that stays in view, links to an exact moment, keyboard shortcuts and full screen.
if (globalThis.Shape) {
const { $, clamp } = Shape, box = $('mini'), both = () => $('solo').hidden, press = (id, v) => { const e = $(id); e.value = v; e.dispatchEvent(new Event('input')); };
// ---- the small player: a copy of the main one, shown whenever that is out of view ----
const seen = { play: true, pA: true }, [m1, m2] = box.querySelectorAll('button'), name = box.querySelector('b'), bar = box.querySelector('input'), clock = box.querySelector('span'); let held = false;
const copy = (to, from) => { if (to.textContent !== from.textContent) to.textContent = from.textContent; };
function sync() {
  const c = both(), hide = c ? seen.pA || $('pA').hidden && $('pB').hidden : seen.play || $('play').hidden; if (box.hidden !== hide) { box.hidden = hide; document.body.classList.toggle('withMini', !hide); } if (hide) return;
  copy(m1, $(c ? 'pA' : 'play')); m1.hidden = c && $('pA').hidden; m2.hidden = !c || $('pB').hidden; if (c) copy(m2, $('pB')); m1.className = c ? 'a' : ''; name.hidden = c; copy(name, $('name')); copy(clock, $(c ? 'cClock' : 'clock')); if (!held) bar.value = $(c ? 'cSeek' : 'seek').value;
}
const eye = new IntersectionObserver(l => { for (const e of l) seen[e.target.id] = e.isIntersecting; sync(); }, { threshold: .6 }); eye.observe($('play')); eye.observe($('pA')); setInterval(sync, 200);
m1.onclick = () => { $(both() ? 'pA' : 'play').click(); sync(); }; m2.onclick = () => { $('pB').click(); sync(); };
bar.oninput = () => press(both() ? 'cSeek' : 'seek', bar.value); bar.onpointerdown = () => { held = true; }; addEventListener('pointerup', () => { held = false; });
// ---- links to a moment: #piece?who=performer&t=seconds and #compare?p=piece&a=performer&b=performer&t=seconds ----
const web = /^https?:/.test(location.protocol) && !globalThis.claude; // inside claude.ai the page's own address can't be shared
function link() {
  const q = new URLSearchParams(); let h;
  if (both()) { const c = Shape.compared(); if (!c) return null; h = 'compare'; for (const k in c) q.set(k, c[k]); }
  else { const { cur, pos } = Shape.state(); if (!cur.id || String(cur.perf).startsWith('add-')) return null; h = cur.id; q.set('who', cur.perf); if (pos >= 1) q.set('t', Math.floor(pos)); }
  return `${location.origin}${location.pathname}#${h}?${q}`;
}
for (const id of ['share', 'cShare']) {
  const b = $(id); b.hidden = !web; let timer;
  b.onclick = async () => { const u = link(), was = 'Copy Link'; if (!u) b.textContent = 'Only for Pieces Here'; else try { await navigator.clipboard.writeText(u); b.textContent = 'Link Copied'; } catch { prompt('Copy this link:', u); } clearTimeout(timer); timer = setTimeout(() => { b.textContent = was; }, 2200); };
}
// ---- full screen ----
const full = $('full'); full.hidden = !document.fullscreenEnabled; full.onclick = () => { document.fullscreenElement ? document.exitFullscreen() : $('solo').requestFullscreen().catch(e => console.warn(e)); };
document.addEventListener('fullscreenchange', () => { const on = !!document.fullscreenElement; full.setAttribute('aria-pressed', on); full.textContent = on ? 'Leave Full Screen' : 'Full Screen'; (on ? $('solo') : document.querySelector('main')).append(box); if (on) $('solo').scrollTop = 0; }); // only what is inside the full-screen part can be seen
// ---- keys ----
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,select,textarea')) return; const c = both(), on = e.target.closest?.('button,a,summary');
  if (e.key === ' ' && !on) { (c ? [$('pA'), $('pB')].find(b => /Pause/.test(b.textContent)) || $('pA') : $('play')).click(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const d = e.key === 'ArrowLeft' ? -5 : 5; c ? Shape.compareStep(d) : Shape.leap(Shape.state().pos + d); }
  else if (e.key === '[' || e.key === ']') { const b = [...$(c ? 'cGuide' : 'guide').querySelectorAll('button')][e.key === '[' ? 0 : 1]; if (!b || b.disabled) return; b.click(); }
  else if (e.key === 'f' && !c && !full.hidden) full.click();
  else return; e.preventDefault();
});
}
