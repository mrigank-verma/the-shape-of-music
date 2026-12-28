// Suggest a piece, on the public website, which has no database. Each suggestion is emailed to the site's
// owner through Web3Forms (the access key is meant to be public; the address stays with them).
{
const KEY = '856c6ef2-8bd2-4a94-8bad-596c0e21df7d';
const $ = id => document.getElementById(id), note = $('sNote');
const tidy = (id, n) => $(id).value.trim().replace(/\s+/g, ' ').slice(0, n);
$('sGo').textContent = 'Send Suggestion';
$('sHow').textContent = 'Your suggestion is emailed to the person who runs this site. You don’t need an account. It is sent through Web3Forms, which keeps a copy and may record your IP address.';
$('sSeen').hidden = true;
$('sOpen').onclick = () => { const on = $('sug').hidden; $('sug').hidden = !on; $('sOpen').setAttribute('aria-expanded', on); if (on) $('sPiece').focus(); };
$('sForm').onsubmit = async e => {
  e.preventDefault(); const piece = tidy('sPiece', 120), by = tidy('sBy', 80), who = tidy('sWho', 80);
  if (!piece || !by) { note.textContent = 'Enter the piece and its composer.'; return; }
  $('sGo').disabled = true; note.textContent = 'Sending…';
  const mail = new FormData(), put = { access_key: KEY, subject: `Piece suggestion: ${piece}, ${by}`, from_name: 'The Shape of Music', Piece: piece, Composer: by, Performer: who || 'No preference' };
  for (const k in put) mail.append(k, put[k]);
  try {
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout?.(15000), body: mail });
    if (!r.ok || !(await r.json()).success) throw Error('Web3Forms ' + r.status);
    $('sForm').reset(); note.textContent = `Suggested ${piece}. Thank you!`;
  } catch (x) { console.warn(x); note.textContent = 'Couldn’t send it. Try again in a minute.'; }
  finally { $('sGo').disabled = false; }
};
}
