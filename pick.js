// Choosing a piece: the panel of shapes both views open, and Surprise Me.
if (globalThis.Shape) {
const $ = id => document.getElementById(id), box = $('pick'), text = $('pkText'), rows = $('pkRows'), tabs = $('pkBy'), sel = $('cPiece');
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const make = (tag, words, cls) => { const e = document.createElement(tag); if (words) e.textContent = words; if (cls) e.className = cls; return e; };
const picture = id => { const i = make('img'); i.src = `thumbs/${id}.webp`; i.alt = ''; i.loading = 'lazy'; i.width = 640; i.height = 360; return i; };
const both = () => $('solo').hidden, time = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let by = '', cards = [], groups = [];
const show = (b, p) => { const t = p.by ? `${p.title}, ${p.by}` : p.title; b.replaceChildren(...(p.id ? [picture(p.id)] : []), make('span', t)); b.setAttribute('aria-label', `Piece: ${t}. Change it`); };
const face = id => { const p = PIECES.find(p => p.id === id); if (p) show($('cPick'), p); };
const choose = (id, who) => {
  if (!both()) { if (id !== Shape.soloId() || who) location.hash = '#' + id + (who ? '?who=' + who : ''); return; }
  if (sel.value === id) return; sel.value = id; face(id); sel.dispatchEvent(new Event('change'));
};
// searched by performer: open the piece with that performer
const player = c => { const left = flat(text.value).split(' ').filter(w => w && !c.name.includes(' ' + w)); return left.length ? c.who.find(q => left.every(w => (' ' + flat(q[1])).includes(' ' + w)))?.[0] : null; };
function build() {
  const names = [...new Set(PIECES.map(p => p.by))], count = n => PIECES.filter(p => p.by === n).length;
  names.sort((a, b) => count(b) - count(a));
  for (const n of ['', ...names]) { const b = make('button', n || 'All'); b.type = 'button'; b.onclick = () => { by = n; sift(); rows.scrollTop = 0; }; b.dataset.by = n; tabs.append(b); }
  for (const n of names) {
    const g = make('section'), h = make('h3', n), d = make('div', '', 'pkGrid');
    for (const p of PIECES.filter(p => p.by === n)) {
      const b = make('button'), who = ROSTER[p.id].list; b.type = 'button'; b.dataset.id = p.id;
      b.append(picture(p.id), make('b', p.title), make('small', `${time(p.len)}, ${who.length} performers`));
      d.append(b); const name = ' ' + flat(`${p.title} ${p.by} ${p.aka || ''}`), c = { b, by: n, who, name, words: name + ' ' + flat(who.map(q => q[1]).join(' ')) }; cards.push(c);
      b.onclick = () => { const w = player(c); box.close(); choose(p.id, w); };
    }
    g.append(h, d); rows.append(g); groups.push(g);
  }
}
function sift() {
  const words = flat(text.value).split(' ').filter(Boolean); let n = 0;
  for (const c of cards) { c.b.hidden = !((!by || c.by === by) && words.every(w => c.words.includes(' ' + w))); if (!c.b.hidden) n++; }
  for (const g of groups) g.hidden = !g.querySelector('.pkGrid>:not([hidden])');
  for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.by === by);
  $('pkNote').textContent = n ? `${n} ${n === 1 ? 'piece' : 'pieces'}` : 'No pieces match. Try fewer words, or choose All.';
}
$('sPick').onclick = $('cPick').onclick = () => {
  const now = both() ? sel.value : Shape.soloId();
  if (!cards.length) build(); text.value = by = ''; sift();
  for (const c of cards) c.b.setAttribute('aria-pressed', c.b.dataset.id === now);
  box.showModal(); rows.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
  if (matchMedia('(pointer:fine)').matches) text.focus(); else $('pkClose').focus(); // no keyboard popping up on phones
};
text.oninput = () => { sift(); rows.scrollTop = 0; };
$('pkForm').onsubmit = e => { e.preventDefault(); const f = cards.filter(c => !c.b.hidden); if (text.value.trim() && f.length) f[0].b.click(); };
$('pkClose').onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); };
box.onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); }; // the page's own shortcuts wait while the panel is open
Shape.picked = face; if (sel.value) face(sel.value);
const solo = () => { const { cur } = Shape.state(); show($('sPick'), cur); }; Shape.watch(solo, () => {}); solo();
const which = () => { $('sPick').hidden = both(); }; new MutationObserver(which).observe($('solo'), { attributes: true, attributeFilter: ['hidden'] }); which();

// every piece comes up once before any comes up again
let deck = [];
$('luck').onclick = () => {
  const now = both() ? sel.value : Shape.soloId();
  if (!deck.length) { deck = PIECES.map(p => p.id); for (let i = deck.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; } }
  let id = deck.pop(); if (id === now) { const next = deck.pop() || PIECES.find(p => p.id !== now).id; deck.unshift(id); id = next; }
  choose(id);
};
}
