// Reads a standard MIDI file into notes: {t, d, ped, p, v}
// t = start (s), d = key held (s), ped = sounding length including sustain pedal (s), p = pitch 0-127, v = velocity 1-127
globalThis.parseMidi = function (buf) {
  const d = new DataView(buf), str = o => String.fromCharCode(...new Uint8Array(buf, o, 4));
  if (d.byteLength < 14 || str(0) !== 'MThd') throw Error('Not a MIDI file');
  const div = d.getUint16(12), events = [];
  let o = 8 + d.getUint32(4), order = 0;
  while (o + 8 <= d.byteLength) {
    const id = str(o), end = Math.min(o + 8 + d.getUint32(o + 4), d.byteLength);
    o += 8;
    if (id === 'MTrk') {
      let tick = 0, run = 0;
      const vlq = () => { let v = 0, b; do { b = d.getUint8(o++); v = v * 128 + (b & 127); } while (b & 128); return v; };
      while (o < end) {
        tick += vlq();
        let s = d.getUint8(o);
        if (s & 128) o++; else s = run;
        if (s === 0xff) {
          const type = d.getUint8(o++), len = vlq();
          if (type === 0x51) events.push([tick, order++, 'tempo', d.getUint8(o) * 65536 + d.getUint16(o + 1)]);
          o += len;
        } else if (s === 0xf0 || s === 0xf7) { const len = vlq(); o += len; }
        else if (s < 0x80) throw Error('Damaged MIDI track');
        else {
          run = s;
          const k = s >> 4, ch = s & 15, a = d.getUint8(o++), b = k === 12 || k === 13 ? 0 : d.getUint8(o++);
          if (ch === 9) continue; // drums have no pitch
          if (k === 9 && b) events.push([tick, order++, 'on', a, b, ch]);
          else if (k === 8 || k === 9) events.push([tick, order++, 'off', a, 0, ch]);
          else if (k === 11 && a === 64) events.push([tick, order++, 'pedal', b, 0, ch]);
        }
      }
    }
    o = end;
  }
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const smpte = div & 0x8000, perTick = smpte ? 1 / ((256 - (div >> 8)) * (div & 255)) : 0;
  let tempo = 500000, last = 0, now = 0;
  const notes = [], held = new Map(), down = {}, wait = {};
  const end = n => { n.ped = Math.max(n.d, now - n.t); };
  for (const [tick, , type, a, b, ch] of events) {
    now += (tick - last) * (smpte ? perTick : tempo / 1e6 / div); last = tick;
    const key = ch * 128 + a;
    if (type === 'tempo') tempo = a;
    else if (type === 'pedal') {
      const was = down[ch]; down[ch] = a >= 64;
      if (was && !down[ch]) { (wait[ch] || []).forEach(end); wait[ch] = []; }
    } else {
      const n = held.get(key);
      if (n) { n.d = now - n.t; n.ped = n.d; held.delete(key); if (down[ch]) (wait[ch] ||= []).push(n); }
      if (type === 'on') { const m = { t: now, d: 0, ped: 0, p: a, v: b }; notes.push(m); held.set(key, m); }
    }
  }
  held.forEach(n => { n.d = n.ped = now - n.t; });
  Object.values(wait).flat().forEach(end);
  if (!notes.length) throw Error('No notes in this file');
  return notes.sort((a, b) => a.t - b.t);
};
