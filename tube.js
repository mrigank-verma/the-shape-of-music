// The small YouTube player: plays an album recording's own video, with a clock the graph can follow.
// Used on the public site, where sources.js gives a performance `tube: true` (claude.ai doesn't allow videos from other sites).
let tubeReady;
const tubeScript = () => tubeReady ||= new Promise((ok, no) => {
  const s = document.createElement('script'), t = setTimeout(() => no(Error('YouTube did not load')), 12000), before = globalThis.onYouTubeIframeAPIReady;
  globalThis.onYouTubeIframeAPIReady = () => { clearTimeout(t); before?.(); ok(); };
  s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { clearTimeout(t); s.remove(); no(Error('YouTube did not load')); }; document.head.append(s);
}).catch(e => { tubeReady = null; throw e; });
// soft: true marks trouble that may pass, such as a slow connection.
// box: where the video goes. resumed(piece): someone pressed play in the video itself. stopped(ended): it was paused there, or finished. failed(piece): it can't be played
function tubePlayer(box, { resumed, stopped, failed }) {
  let yt, piece = null, loaded = null, wait = null, going = false, rate = 1, at = 0, stamp = 0, raw = -1, moved = 0, goal = null, goalAt = 0, sent = 0, stall, again = 0;
  const lead = () => piece.ytAt || 0, ms = () => performance.now();
  const settle = (how, v) => { const w = wait; wait = null; if (w) { clearTimeout(w.t); w[how](v); } };
  function state(e) {
    const s = e.data; clearTimeout(stall); if (s === 3 && going) stall = setTimeout(() => { if (going) { going = false; yt.pauseVideo(); failed(piece, true, true); } }, 10000); // stuck loading
    if (s === 1) {
      if (box.hidden || !piece) { yt.pauseVideo(); return; }
      moved = ms(); if (wait) { going = true; anchor(true); settle('ok', true); } else if (!going) { going = true; anchor(true); resumed(piece); }
    } else if (s === 0) { if (going) { going = false; stopped(true); } }
    else if (s === 2) { if (going && ms() - sent > 700) { going = false; stopped(false); } }   // the pause that comes with a jump is not a pause
    else if (s === 3) anchor(true);
  }
  function error(e) { console.warn('YouTube', e.data, loaded); const p = piece, was = going, soft = e.data === 5 || e.data === 2; if (!p) return;
    if (soft && (was || wait) && !again) { again = 1; yt.loadVideoById({ videoId: p.yt, startSeconds: goal ?? Math.max(0, at) }); yt.setPlaybackRate(rate); return; } // a hiccup: load it afresh, once
    going = false; if (wait) settle('no', Object.assign(Error('YouTube ' + e.data), { soft })); else failed(p, was, soft);
  }
  function make(id, from) {
    return new Promise((ok, no) => {
      const t = setTimeout(() => { yt = null; no(Object.assign(Error('YouTube did not answer'), { soft: true })); }, 12000); box.replaceChildren(document.createElement('div'));
      const y = new YT.Player(box.firstChild, { host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%', videoId: id, playerVars: { playsinline: 1, rel: 0, start: Math.floor(from), origin: location.origin }, events: { onReady: () => { clearTimeout(t); yt = y; loaded = id; ok(); }, onStateChange: state, onError: e => { if (!yt) { clearTimeout(t); yt = y; loaded = id; no(Error('YouTube ' + e.data)); } else error(e); } } });
    });
  }
  // the video reports its place a few times a second: run smoothly in between, never far ahead of it
  function anchor(now) { const t = yt?.getCurrentTime?.(); if (t == null) return; if (now || t !== raw) { const guess = at + (ms() - stamp) / 1e3 * rate; at = !now && Math.abs(guess - t) < .15 ? guess + (t - guess) * .2 : t; raw = t; stamp = moved = ms(); } }
  return {
    async play(p, pos, speed, current) {
      piece = p; rate = speed; going = false; again = 0; clearTimeout(stall); await new Promise(r => setTimeout(r, 120)); if (!current()) return false; // dragging the slider asks many times
      box.hidden = false; const from = Math.max(0, lead() + pos); await tubeScript(); if (!current()) return false;
      if (!yt) await make(p.yt, from); if (!current()) return false;
      const playing = new Promise((ok, no) => { wait = { ok, no, t: setTimeout(() => { wait = null; if (yt.getPlayerState() === 3) { yt.pauseVideo(); no(Object.assign(Error('The video is stuck loading'), { soft: true })); } else ok(false); }, 9000) }; });
      goal = from; goalAt = sent = ms();
      if (loaded !== p.yt) { loaded = p.yt; yt.loadVideoById({ videoId: p.yt, startSeconds: from }); } else { yt.seekTo(from, true); yt.playVideo(); }
      yt.setPlaybackRate(rate); const ok = await playing; if (!current()) return false;
      if (ok) { rate = yt.getPlaybackRate() || 1; if (Math.abs(yt.getCurrentTime() - from) > 1.5) { sent = goalAt = ms(); yt.seekTo(from, true); } }
      return ok;                                             // false: the browser wants a press on the video itself
    },
    pause() { settle('ok', false); going = false; clearTimeout(stall); yt?.pauseVideo?.(); },
    hide() { this.pause(); piece = null; box.hidden = true; },
    seek(pos) { goal = Math.max(0, lead() + pos); goalAt = sent = ms(); yt.seekTo(goal, true); },
    speed(r) { yt.setPlaybackRate(r); rate = r; setTimeout(() => { if (yt?.getPlaybackRate) rate = yt.getPlaybackRate(); }, 600); anchor(true); return r; },
    get rate() { return yt?.getPlaybackRate?.() || 1; },
    // place in the music
    now() {
      anchor(false); let t = yt.getPlayerState() === 1 ? at + Math.min(1, (ms() - stamp) / 1e3) * rate : raw;
      if (goal != null) { if (Math.abs(t - goal) < 1.2 || ms() - goalAt > 4000) goal = null; else t = goal; }             // still jumping
      return t - lead();
    }
  };
}
