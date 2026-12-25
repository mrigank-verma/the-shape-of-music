// Suggest a piece, on the public website. There is no database there, so a suggestion becomes a public
// post on the project's GitHub page. See make-website.cjs.
{
const $ = id => document.getElementById(id), HOME = 'https://github.com/mrigank-verma/the-shape-of-music/issues';
const tidy = (id, n) => $(id).value.trim().replace(/\s+/g, ' ').slice(0, n);
$('sOpen').onclick = () => { const on = $('sug').hidden; $('sug').hidden = !on; $('sOpen').setAttribute('aria-expanded', on); if (on) $('sPiece').focus(); };
$('sForm').onsubmit = e => {
  e.preventDefault(); const piece = tidy('sPiece', 120), by = tidy('sBy', 80), who = tidy('sWho', 80), note = $('sNote');
  if (!piece || !by) { note.textContent = 'Enter the piece and its composer.'; return; }
  const url = `${HOME}/new?` + new URLSearchParams({ title: `Suggestion: ${piece}, ${by}`, body: `Piece: ${piece}\nComposer: ${by}\n${who ? `Performer: ${who}\n` : ''}\nSuggested from The Shape of Music.` });
  window.open(url, '_blank', 'noopener');
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open it here';
  note.replaceChildren('One step left: press the green button on the GitHub page to send it. No new tab? ', a, '.');
};
}
