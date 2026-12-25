// Suggest a piece, on the public website, which has no database. With a Web3Forms access key here, each
// suggestion is emailed to the site's owner (the key is meant to be public; the address stays with them).
// Without a key, or if sending fails, it becomes a public post on the project's GitHub page. See make-website.cjs.
{
const KEY = '856c6ef2-8bd2-4a94-8bad-596c0e21df7d';
const $ = id => document.getElementById(id), HOME = 'https://github.com/mrigank-verma/the-shape-of-music/issues', note = $('sNote');
const tidy = (id, n) => $(id).value.trim().replace(/\s+/g, ' ').slice(0, n);
if (KEY) {
  $('sGo').textContent = 'Send Suggestion';
  $('sHow').textContent = 'Your suggestion is emailed to the person who runs this site. You don’t need an account. It is sent through Web3Forms, which keeps a copy and may record your IP address.';
  $('sSeen').hidden = true;
}
$('sOpen').onclick = () => { const on = $('sug').hidden; $('sug').hidden = !on; $('sOpen').setAttribute('aria-expanded', on); if (on) $('sPiece').focus(); };
const github = (piece, by, who) => `${HOME}/new?` + new URLSearchParams({ title: `Suggestion: ${piece}, ${by}`, body: `Piece: ${piece}\nComposer: ${by}\n${who ? `Performer: ${who}\n` : ''}\nSuggested from The Shape of Music.` });
const link = (url, text) => { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text; return a; };
$('sForm').onsubmit = async e => {
  e.preventDefault(); const piece = tidy('sPiece', 120), by = tidy('sBy', 80), who = tidy('sWho', 80);
  if (!piece || !by) { note.textContent = 'Enter the piece and its composer.'; return; }
  const url = github(piece, by, who);
  if (!KEY) {
    window.open(url, '_blank', 'noopener');
    note.replaceChildren('One step left: press the green button on the GitHub page to send it. No new tab? ', link(url, 'Open it here'), '.'); return;
  }
  $('sGo').disabled = true; note.textContent = 'Sending…';
  const mail = new FormData(), put = { access_key: KEY, subject: `Piece suggestion: ${piece}, ${by}`, from_name: 'The Shape of Music', Piece: piece, Composer: by, Performer: who || 'No preference' };
  for (const k in put) mail.append(k, put[k]);
  try {
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(15000), body: mail });
    if (!r.ok || !(await r.json()).success) throw Error('Web3Forms ' + r.status);
    $('sForm').reset(); note.textContent = `Suggested ${piece}. Thank you!`;
  } catch (x) { console.warn(x); note.replaceChildren('Couldn’t send it. Try again in a minute, or ', link(url, 'post it on GitHub'), ' if you have an account.'); }
  finally { $('sGo').disabled = false; }
};
}
