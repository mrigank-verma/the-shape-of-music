// Practice tools: slower playback, a loop between two points, and one hand at a time.
if (globalThis.Shape) {
const { $, mmss } = Shape, say = t => { $('pNote').textContent = t; };
let rate = 1, hand = 0, a = null, b = null, was = 0, seen = null;
const speeds = [[.5, '50%'], [.65, '65%'], [.8, '80%'], [1, 'Full Speed']], hands = [[0, 'Both Hands'], [1, 'Right Hand'], [2, 'Left Hand']];
const keys = (id, list, get, set) => { const kids = list.map(([v, t]) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = t; x.onclick = () => set(v); return x; }); $(id).append(...kids); return () => kids.forEach((x, i) => x.setAttribute('aria-pressed', get() === list[i][0])); };
const paintS = keys('pSpeed', speeds, () => rate, v => { rate = v; apply(); }), paintH = keys('pHand', hands, () => hand, pickHand);
const bar = t => { const r = Shape.barAt(t); return r && /^\d+$/.test(r.n) ? r : null; };
function apply() { Shape.tune(rate, hand); paint(); }
function paint() {
  paintS(); paintH(); const { cur } = Shape.state(), sound = !!(cur.pcm || cur.levels), split = !!cur.notes && HAS_HANDS.includes(cur.id) && !!cur.perf && !String(cur.perf).startsWith('add-');
  $('pSpeed').querySelectorAll('button').forEach(x => { x.disabled = sound; }); $('pHand').querySelectorAll('button').forEach((x, i) => { x.disabled = i > 0 && !split; });
  $('pTo').disabled = a == null; $('pClear').hidden = a == null;
  const span = b == null ? '' : bar(a) ? (bar(b - .05)?.n ?? bar(a).n) === bar(a).n ? `bar ${bar(a).n}` : `bars ${bar(a).n} to ${bar(b - .05).n}` : `${mmss(a)} to ${mmss(b)}`;
  say([b != null ? `Looping ${span}.` : a != null ? `The loop starts at ${bar(a) ? 'bar ' + bar(a).n : mmss(a)}. Go to where it should end, then choose End Loop Here.` : '',
    hand ? `You hear the ${hand === 1 ? 'right' : 'left'} hand on the piano version${cur.real || cur.tube && !cur.noTube ? ', because a recording can’t be split' : ''}. The hands come from the score’s two staves, so a few notes may land in the wrong one.` : '',
    sound ? 'Speed and hands don’t work for sound recordings you open.' : !split && !$('prac').hidden ? 'One hand isn’t available for this performance.' : ''].filter(Boolean).join(' '));
}
async function pickHand(v) {
  const { cur } = Shape.state();
  if (v && !cur.split) {
    try {
      if (!globalThis.HANDS?.[cur.id]) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = `hands/${cur.id}.js`; s.onload = ok; s.onerror = () => { s.remove(); no(Error('Not loaded')); }; document.body.append(s); });
      const [n, bits] = HANDS[cur.id][cur.perf]; if (n !== cur.notes.length) throw Error('Different notes'); const k = atob(bits); cur.notes.forEach((x, i) => { x.h = k.charCodeAt(i >> 3) >> (i & 7) & 1 ? 2 : 1; }); cur.split = true;
    } catch (e) { console.warn(e); say('Couldn’t load the hands for this performance. Try again.'); return; }
    if (Shape.state().cur !== cur) return;
  }
  hand = v; apply();
}
$('pFrom').onclick = () => { const { pos } = Shape.state(); a = bar(pos)?.from ?? pos; if (b != null && b <= a + .3) b = null; loop(); };
$('pTo').onclick = () => { const { pos, cur } = Shape.state(), e = Math.min(cur.len, bar(pos)?.to ?? pos); if (e <= a + .3) { say('The end has to come after the start. Move forward first.'); return; } b = e; loop(); Shape.leap(a); };
$('pClear').onclick = () => { a = b = null; loop(); };
function loop() { was = Shape.state().pos; paint(); }
$('pOpen').onclick = () => { const open = $('prac').hidden; $('prac').hidden = !open; $('pOpen').setAttribute('aria-expanded', open); $('pOpen').setAttribute('aria-pressed', open); if (!open) { a = b = null; if (rate !== 1 || hand) { rate = 1; hand = 0; apply(); } } paint(); };
Shape.watch(() => { const { cur } = Shape.state(); if (cur === seen) return; const same = seen?.id === cur.id; seen = cur; a = b = null; if (hand) { hand = 0; Shape.tune(rate, 0); } if (!same && (cur.pcm || cur.levels)) { rate = 1; Shape.tune(1, 0); } paint(); },
  () => { const { pos, on } = Shape.state(), before = was; was = pos; if (b != null && on && before < b && pos >= b && pos - before < 1) { was = a; Shape.hop(a); } });
paint();
}
