// Choosing a piece: the panel of shapes compare mode opens, and Surprise Me.
if (globalThis.Shape) {
const $ = id => document.getElementById(id), box = $('pick'), text = $('pkText'), rows = $('pkRows'), tabs = $('pkBy'), sel = $('cPiece');
const flat = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const make = (tag, words, cls) => { const e = document.createElement(tag); if (words) e.textContent = words; if (cls) e.className = cls; return e; };
const picture = id => { const i = make('img'); i.src = `thumbs/${id}.webp`; i.alt = ''; i.loading = 'lazy'; i.width = 640; i.height = 360; return i; };
let by = '', cards = [], groups = [];
const face = id => { const p = PIECES.find(p => p.id === id); if (!p) return; $('cPick').replaceChildren(picture(id), make('span', `${p.title}, ${p.by}`)); $('cPick').setAttribute('aria-label', `Piece: ${p.title}, ${p.by}. Change it`); };
const choose = id => { sel.value = id; face(id); sel.dispatchEvent(new Event('change')); };
function build() {
  const names = [...new Set(PIECES.map(p => p.by))], count = n => PIECES.filter(p => p.by === n).length;
  names.sort((a, b) => count(b) - count(a));
  for (const n of ['', ...names]) { const b = make('button', n || 'All'); b.type = 'button'; b.onclick = () => { by = n; sift(); rows.scrollTop = 0; }; b.dataset.by = n; tabs.append(b); }
  for (const n of names) {
    const g = make('section'), h = make('h3', n), d = make('div', '', 'pkGrid');
    for (const p of PIECES.filter(p => p.by === n)) {
      const b = make('button'), who = ROSTER[p.id].list; b.type = 'button'; b.dataset.id = p.id;
      b.append(picture(p.id), make('b', p.title), make('small', `${who.length} performers`)); b.onclick = () => { box.close(); if (sel.value !== p.id) choose(p.id); };
      d.append(b); cards.push({ b, by: n, words: ' ' + flat(`${p.title} ${p.by} ${p.aka || ''} ${who.map(q => q[1]).join(' ')}`) });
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
$('cPick').onclick = () => {
  if (!cards.length) build(); text.value = by = ''; sift();
  for (const c of cards) c.b.setAttribute('aria-pressed', c.b.dataset.id === sel.value);
  box.showModal(); rows.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
  if (matchMedia('(pointer:fine)').matches) text.focus(); else $('pkClose').focus(); // no keyboard popping up on phones
};
text.oninput = () => { sift(); rows.scrollTop = 0; };
$('pkForm').onsubmit = e => { e.preventDefault(); const f = cards.filter(c => !c.b.hidden); if (text.value.trim() && f.length) f[0].b.click(); };
$('pkClose').onclick = () => box.close(); box.onclick = e => { if (e.target === box) box.close(); };
box.onkeydown = e => { if (e.key !== 'Escape') e.stopPropagation(); }; // the page's own shortcuts wait while the panel is open
Shape.picked = face; if (sel.value) face(sel.value);

// every piece comes up once before any comes up again
let deck = [];
$('luck').onclick = () => {
  const both = $('solo').hidden, now = both ? sel.value : Shape.soloId();
  if (!deck.length) { deck = PIECES.map(p => p.id); for (let i = deck.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; } }
  let id = deck.pop(); if (id === now) { const next = deck.pop() || PIECES.find(p => p.id !== now).id; deck.unshift(id); id = next; }
  if (both) choose(id); else location.hash = '#' + id;
};
}
