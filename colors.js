// The color of each piece, chosen to suit its name: [hue of the body, strength, hue of the brightest peaks, strength there].
// Hues are OKLCH degrees: 25 red, 60 orange, 85 gold, 150 green, 200 teal, 255 blue, 300 violet, 350 pink.
// Every ramp has the same steps from dark to light, so a color never makes a piece look louder than another.
const PIECE_COLOR = {
  'consolation-3': [330, 0.05, 260, 0.06],      // soft mauve evening light
  'evocacion': [8, 0.09, 295, 0.07],      // a Spanish garden at violet dusk
  'brahms-118-2': [48, 0.09, 25, 0.08],      // late autumn leaves by lamplight
  'june': [230, 0.09, 150, 0.07],      // a river on a northern summer night
  'gymnopedie': [215, 0.035, 75, 0.05],      // pale stone under a still gray sky
  'etude-25-7': [40, 0.1, 65, 0.1],      // varnished cello wood
  'tuileries': [135, 0.1, 85, 0.12],      // a sunny park in Paris
  'pagodes': [80, 0.1, 170, 0.07],      // gilded roofs among green trees
  'mozart-330-2': [20, 0.07, 85, 0.08],      // candlelight on rose silk
  'schubert-664': [190, 0.05, 70, 0.06],      // evening haze over a pond
  'bydlo': [55, 0.06, 70, 0.05],      // mud, oak and ox-hide
  'foreign-lands': [70, 0.09, 50, 0.08],      // an old map in warm sepia
  'voiles': [205, 0.035, 80, 0.04],      // pale sails in sea mist
  'anacapri': [245, 0.1, 90, 0.12],      // the blue sea off Capri under a hot sun
  'gradus': [165, 0.07, 95, 0.09],      // a green schoolroom with sun on the desk
  'rameau': [330, 0.05, 90, 0.08],      // faded velvet and old gilt
  'appassionata-2': [50, 0.09, 80, 0.09],      // glowing embers between two fires
  'prelude-7': [350, 0.08, 60, 0.07],      // a single pale rose
  'butterfly': [75, 0.13, 45, 0.13],      // orange and gold wings
  'fantaisie-49': [280, 0.08, 90, 0.09],      // dusk purple with torchlight
  'tempest-1': [245, 0.05, 190, 0.06],      // the sky just before a storm
  'prelude-6': [265, 0.06, 45, 0.05],      // rain-dark blue with a dim lamp
  'sonata-3-4': [10, 0.13, 70, 0.12],      // a galloping ember-red
  'scherzo-4': [125, 0.09, 95, 0.1],      // spring leaves with sun coming through
  'ballade-2': [150, 0.07, 85, 0.09],      // a green meadow before the storm
  'waldstein-3': [92, 0.12, 100, 0.09],      // full daylight, after the first movement’s sunrise
  'kreisleriana-1': [340, 0.14, 25, 0.13],      // fevered crimson-violet
  'soiree': [35, 0.12, 60, 0.1],      // red walls of the Alhambra at sunset
  'noc-15-2': [318, 0.09, 75, 0.07],      // mauve dusk with the first lamps lit
  'etude-10-1': [215, 0.08, 200, 0.04],      // falling water and spray
  'prelude-20': [60, 0.02, 60, 0.03],      // ash and stone
  'scherzo-1': [300, 0.05, 60, 0.09],      // winter night with one candle
  'mozart-310-3': [15, 0.09, 45, 0.07],      // restless rust
  'barque': [240, 0.1, 205, 0.07],      // open ocean under a pale sky
  'isle-joyeuse': [190, 0.11, 95, 0.12],      // a sunlit island in a blue-green sea
  'jardins': [165, 0.09, 220, 0.06],      // wet leaves and gray rain
  'mephisto': [28, 0.16, 60, 0.14],      // hellfire
  'mozart-k475': [305, 0.085, 285, 0.06],      // a dark violet theater curtain
  'waldstein-1': [80, 0.13, 95, 0.1],      // sunrise, building from a low hum
  'pathetique-1': [325, 0.13, 350, 0.11],      // the slow movement’s plum, at its most dramatic
  'appassionata-1': [12, 0.15, 40, 0.13],      // the finale’s crimson, still smoldering
  'prelude-24': [250, 0.045, 95, 0.05],      // storm-cloud slate with a lightning edge
  'noc-27-2': [262, 0.12, 330, 0.06],      // deep night blue with a blush at the top
  'scherzo-3': [18, 0.12, 95, 0.09],      // dark brick, with silver falling over it
  'ballade-3': [220, 0.1, 70, 0.08],      // clear water with sunlight on it
  'italian-2': [45, 0.09, 70, 0.07],      // terracotta in evening sun
  'arabeske': [150, 0.075, 130, 0.06],      // curling leaves, in soft garden green
  'waltz-18': [8, 0.15, 80, 0.12],      // ballroom rose and chandelier gold
  'berceuse': [275, 0.075, 60, 0.05],      // a dim blue nursery with a night light
  'barcarolle': [195, 0.1, 85, 0.09],      // a Venetian lagoon with gold on the water
  'cathedrale': [205, 0.085, 95, 0.075],      // sea green, with sunlight on stone
  'rach-gsharp': [232, 0.06, 215, 0.035],      // sleigh bells in falling snow
  'noc-csharp': [288, 0.1, 300, 0.05],      // candlelight on violet
  'pathetique-3': [345, 0.13, 15, 0.11],      // its slow movement’s plum, quickened
  'ballade-4': [62, 0.11, 82, 0.12],      // amber, slow and deep
  'moonlight-2': [318, 0.075, 345, 0.08],      // a small flower at dusk
  'moment-musical-3': [30, 0.12, 65, 0.12],      // a painted wooden toy
  'ocean': [222, 0.13, 200, 0.09],      // deep sea with foam on top
  'aeolian-harp': [185, 0.075, 170, 0.08],      // wind over grass
  'prelude-e-minor': [250, 0.045, 240, 0.03],      // rain on a gray day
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
