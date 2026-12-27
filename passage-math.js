// The sums behind "Compare a Passage": who takes how long over a run of bars, and how loudly, compared with the others.
globalThis.PassageMath = (() => {
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, dB = v => 40 * Math.log10(Math.max(10, v)); // the same rule as Compare Performers
// the bars one performer goes through, in order: [seconds, bar]. pts: [seconds, index into pos]
const visits = (pts, pos) => { const v = []; for (const [t, i] of pts) if (!v.length || v.at(-1)[1] !== pos[i][2]) v.push([t, pos[i][2]]); return v; };
// their fullest time through bars a to b; the first one, when repeats are played alike
function through(v, a, b, len) {
  let best = null;
  for (let i = 0; i < v.length; i++) {
    if (v[i][1] < a || v[i][1] > b || (i && v[i - 1][1] >= a && v[i - 1][1] < v[i][1])) continue;
    let j = i; while (j + 1 < v.length && v[j + 1][1] > v[j][1] && v[j + 1][1] <= b) j++;
    const run = { from: v[i][0], to: v[j + 1]?.[0] ?? len, n: j - i + 1, bars: v.slice(i, j + 1).map(([t, bar], k) => [bar, t, v[i + k + 1]?.[0] ?? len]) };
    if (!best || run.n > best.n) best = run;
  }
  return best;
}
// people: {id, name, notes, len, visits}. Anyone who skips some of these bars, or leaves out many of the notes, is listed apart and left out of the averages.
function study(people, a, b) {
  const all = people.map(p => ({ ...p, run: through(p.visits, a, b, p.len) })), tally = {}, key = r => r ? `${r.bars[0][0]}-${r.bars.at(-1)[0]}` : '';
  for (const p of all) if (p.run) tally[key(p.run)] = (tally[key(p.run)] || 0) + 1;
  const usual = Object.entries(tally).sort((x, y) => y[1] - x[1])[0]?.[0], size = Math.max(0, ...all.filter(p => key(p.run) === usual && usual).map(p => p.run.n));
  const count = r => { let c = 0; for (const n of r.notes) if (n.t >= r.run.from - .04 && n.t < r.run.to - .04) c++; return c; }, typical = all.filter(p => key(p.run) === usual && usual).map(count).sort((x, y) => x - y), few = (typical[typical.length >> 1] || 0) * .6;
  const who = [], apart = []; for (const p of all) (p.run && key(p.run) === usual && p.run.n >= size - Math.floor(size * .1) && p.run.to > p.run.from && count(p) >= few ? who : apart).push(p);
  const bars = [...new Set(who.flatMap(p => p.run.bars.map(x => x[0])))].sort((x, y) => x - y);
  for (const p of who) {
    p.own ??= mean(p.notes.map(n => dB(n.v))); p.sec = p.run.to - p.run.from; const at = new Map(p.run.bars.map(x => [x[0], x]));
    const loud = (f, t) => { const l = []; for (const n of p.notes) if (n.t >= f - .04 && n.t < t - .04) l.push(dB(n.v)); return l.length ? mean(l) - p.own : null; };
    p.took = bars.map(k => at.has(k) ? Math.max(.02, at.get(k)[2] - at.get(k)[1]) : null); p.vol = bars.map(k => at.has(k) ? loud(at.get(k)[1], at.get(k)[2]) : null); p.loud = loud(p.run.from, p.run.to) ?? 0;
  }
  const avg = f => { const l = who.map(f).filter(x => x != null); return l.length ? mean(l) : null; };
  const usualBar = bars.map((_, i) => avg(p => p.took[i] && Math.log2(p.took[i]))), sec = who.length ? 2 ** avg(p => Math.log2(p.sec)) : 0;
  for (const p of who) { p.pace = p.took.map((x, i) => x ? usualBar[i] - Math.log2(x) : null); p.speed = Math.log2(sec / p.sec); }
  return { bars, who, apart, sec, volume: bars.map((_, i) => avg(p => p.vol[i])) };
}
return { visits, through, study, mean };
})();
