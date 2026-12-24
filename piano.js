// A concert grand built from recordings: the Salamander Grand Piano (Alexander Holm, CC BY 3.0), a Yamaha C5.
// Every third key at three strike strengths. piano/<key>-<strength>.js holds one shortened MP3 each, fetched when a piece first needs it.
globalThis.Piano = (() => {
const EVEN = {"21":[3.07,1.94,1.45],"24":[2.22,1.81,1.39],"27":[2.3,1.54,1.16],"30":[2.27,1.5,1.23],"33":[2.16,1.57,1.16],"36":[2.01,1.44,1.06],"39":[1.63,1.24,1],"42":[1.63,1.09,0.88],"45":[2.12,1.57,1.11],"48":[1.82,1.22,0.95],"51":[1.5,1.19,0.95],"54":[2.29,1.38,1.03],"57":[2.65,1.66,1.03],"60":[1.47,1,0.6],"63":[2.03,1.24,0.95],"66":[1.85,1.19,0.81],"69":[1.78,1.01,0.69],"72":[1.48,1.06,0.65],"75":[1.66,1.23,0.76],"78":[1.38,0.92,0.6],"81":[2.77,1.47,0.97],"84":[3.14,1.79,0.77],"87":[2.2,0.97,0.7],"90":[3.32,1.76,0.98],"93":[2.99,1.78,0.87],"96":[4.36,1.95,1.16],"99":[7.48,2.91,1.41],"102":[4.3,2.68,1.39],"105":[8.17,3.87,1.73],"108":[4.92,2.89,1.83]}; // evens out keys that were recorded quieter than their neighbours
const SHARP = { 105: .12, 108: .6 };  // the top two recordings are out of tune by this many semitones
const got = new Map(), ready = new Map();
const near = p => Math.min(108, 21 + 3 * Math.round((p - 21) / 3)), layer = v => v < 52 ? 0 : v < 78 ? 1 : 2, key = n => near(n.p) + '-' + layer(n.v);
const fetchOne = k => new Promise((ok, no) => { if (globalThis.PIANO?.[k]) return ok(); const s = document.createElement('script'); s.src = `piano/${k}.js`; s.onload = ok; s.onerror = () => { s.remove(); no(Error('Not loaded')); }; document.body.append(s); });
// phones have less memory: keep one channel there
const small = matchMedia('(pointer:coarse)').matches, mono = (ac, b) => { if (b.numberOfChannels < 2) return b; const m = ac.createBuffer(1, b.length, b.sampleRate), o = m.getChannelData(0), l = b.getChannelData(0), r = b.getChannelData(1); for (let i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) * .6; return m; };
function load(ac, k) {
  if (!got.has(k)) got.set(k, fetchOne(k).then(() => ac.decodeAudioData(Uint8Array.from(atob(PIANO[k]), c => c.charCodeAt(0)).buffer)).then(b => {
    const d = b.getChannelData(0); let top = 0, i = 0; for (const x of d) if (Math.abs(x) > top) top = Math.abs(x);
    while (Math.abs(d[i]) < top * .04) i++;                     // where the hammer lands: decoders add different silences
    delete PIANO[k]; if (small) b = mono(ac, b); ready.set(k, { b, from: Math.max(0, i / b.sampleRate - .003), gain: EVEN[k.split('-')[0]][k.split('-')[1]] });
  }).catch(e => { got.delete(k); throw e; }));
  return got.get(k);
}
// Fetch what the notes need, the soonest first. Resolves once those before `soon` are in; the rest keep arriving.
function prepare(ac, notes, soon) {
  const first = new Set(), rest = new Set(); for (const n of notes) (n.t < soon ? first : rest).add(key(n));
  const all = l => Promise.allSettled([...l].map(k => load(ac, k)));
  return all(first).then(r => { all([...rest].filter(k => !first.has(k))); return r.some(x => x.status === 'fulfilled') || !first.size; });
}
// the right recording, or the closest one that has arrived
function pick(n) {
  const L = layer(n.v), p = near(n.p); let best = ready.get(p + '-' + L), at = p, cost = 99; if (best) return [best, at];
  for (const [k, s] of ready) { const [q, m] = k.split('-').map(Number), c = Math.abs(q - n.p) + 2 * Math.abs(m - L); if (c < cost) { cost = c; best = s; at = q; } }
  return [best, at];
}
function voice(ac, bus, n, when) {
  const [s, at] = pick(n); if (!s) return false;
  const src = ac.createBufferSource(), g = ac.createGain(), rate = 2 ** ((n.p - at - (SHARP[at] || 0)) / 12), full = (s.b.duration - s.from) / rate;
  const open = n.p >= 90, held = open ? full : Math.max(n.d, n.ped, .06), end = when + Math.min(held, full - .5), tau = held < full - .5 ? (n.p < 45 ? .11 : .07) : .13; // the top keys have no dampers
  src.buffer = s.b; src.playbackRate.value = rate; g.gain.setValueAtTime((n.v / 127) ** 1.5 * s.gain, when); g.gain.setTargetAtTime(0, end, tau);
  src.connect(g).connect(bus); src.start(when, s.from); src.stop(end + tau * 7); return true;
}
// one output for everything: a set level, and a limiter that only catches the very loudest chords
function output(ac) {
  const g = ac.createGain(), l = ac.createDynamicsCompressor(); g.gain.value = .9;
  l.threshold.value = -4; l.knee.value = 3; l.ratio.value = 20; l.attack.value = .002; l.release.value = .12; g.connect(l).connect(ac.destination); return g;
}
return { prepare, voice, output, key };
})();
