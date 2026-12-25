// The color of each piece, chosen to suit its name: [hue of the body, strength, hue of the brightest peaks, strength there].
// Hues are OKLCH degrees: 25 red, 60 orange, 85 gold, 150 green, 200 teal, 255 blue, 300 violet, 350 pink.
// Every ramp has the same steps from dark to light, so a color never makes a piece look louder than another.
const PIECE_COLOR = {
  'bach-prelude': [82, .115, 92, .12],          // morning light through a window
  'bach-c-minor': [55, .075, 72, .09],          // organ wood
  'turkish-march': [198, .1, 190, .1],          // turquoise, the Turkish stone
  'k545-1': [132, .13, 122, .15],               // spring green, for beginners
  'moonlight-1': [270, .085, 262, .035],        // night, with silver on top
  'moonlight-finale': [278, .19, 268, .13],     // the same night, electric
  'fur-elise': [2, .13, 12, .1],                // a rose for Elise
  'pathetique-2': [328, .085, 340, .08],        // soft plum
  'tempest-3': [232, .065, 215, .05],           // storm clouds and spray
  'appassionata-3': [20, .19, 48, .17],         // crimson into flame
  'schubert-impromptu': [306, .1, 312, .09],    // lavender
  'schubert-90-2': [165, .105, 168, .11],       // a green stream
  'schubert-90-4': [52, .125, 68, .12],         // apricot
  'revolutionary': [27, .2, 32, .17],           // the red flag
  'funeral-march': [305, .028, 300, .02],       // ash and mourning
  'fantaisie-impromptu': [318, .18, 325, .15],  // fantastical violet
  'ballade-1': [10, .13, 45, .11],              // old wine, with a glow
  'noc-9-2': [288, .125, 298, .08],             // velvet evening
  'scherzo-2': [42, .155, 60, .14],             // embers
  'polonaise-53': [70, .13, 88, .14],           // a hero's gold
  'raindrop': [242, .06, 232, .05],             // rain on glass
  'etude-10-3': [218, .07, 210, .055],          // faded blue, for sadness
  'etude-10-4': [35, .19, 42, .16],             // vermilion
  'black-key': [75, .012, 85, .035],            // ebony and ivory
  'winter-wind': [222, .1, 215, .045],          // ice
  'minute': [66, .145, 82, .15],                // marigold
  'waltz-64-2': [350, .085, 0, .075],           // dusky mauve
  'traumerei': [298, .13, 345, .09],            // lilac dreaming into pink
  'la-campanella': [60, .1, 86, .13],           // a bronze bell, ringing brass
  'liebestraum': [5, .185, 355, .12],           // red roses, for love
  'un-sospiro': [178, .05, 170, .045],          // pale sage, a breath
  'gr-wedding': [150, .1, 100, .13],            // Norwegian spruce and wedding gold
  'reflets': [205, .1, 165, .09],               // light on water
  'clair': [255, .11, 95, .06],                 // blue night, cream moonlight
  'scri-8-12': [352, .19, 20, .15],             // feverish magenta
  'rach-prelude': [112, .085, 100, .1],         // a soldier's olive
  'rach-csharp': [38, .085, 50, .09],           // iron and rust, for the great bells
  'ondine': [182, .115, 200, .08],              // a water spirit's sea-green
  'jeux-deau': [230, .135, 210, .08],           // fountains
  'pavane': [18, .07, 40, .06]                  // faded rose, an old Spanish court
};
const rampOf = (() => {
  const made = {}, bytes = (L, C, h) => {
    const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  };
  const hex = (L, C, h) => { let c = bytes(L, C, h); while (C > .001 && c.some(v => v < -.0005 || v > 1.0005)) c = bytes(L, C *= .97, h); return '#' + c.map(v => Math.round(255 * (v <= .0031308 ? 12.92 * Math.max(0, v) : 1.055 * Math.min(1, v) ** (1 / 2.4) - .055)).toString(16).padStart(2, '0')).join(''); };
  return id => made[id] ||= (([h, c, h2, c2]) => {
    const turn = ((h2 - h + 540) % 360) - 180, far = Math.abs(turn) > 90; // blue to cream: fade, rather than pass through green
    return ['#1a1210', hex(.3, c * .62, h), hex(.46, c, h), far ? hex(.62, c * .75, h) : hex(.61, Math.max(c, c2), h + turn * .35), hex(.78, c2, h2)];
  })(PIECE_COLOR[id] || PIECE_COLOR.revolutionary);
})();
