// Each kind of place: its painting, how deep its floor runs, what moves in it, who lives there,
// what you can click, which side the text sits on, and the four camera stops
// (arrive, the answer, the numbers, the ways out). All positions are fractions of the painting
// (u across, v down from the top), read off the Gemini paintings in prototypes/art.
// horizon: eye level; wall: where the floor meets the back wall (everything above it stands at that depth).
// Hotspot "to": 'step:N' scrolls to that part of the place, 'next' opens the next lantern, 'map' goes back.
// Where project lanterns hang on the lake map's rope railings (the low point of each rope between two posts):
// image fractions and depth. The order fills the spans nothing stands in front of first (the tanuki and the
// lantern spirit cover the middle of the left rope); past the seventh, lanterns double up on the far spans.
export const ROPE_SLOTS = [
  // the first four zigzag up the bridge toward the door, two on each side, clear of the tanuki and the lantern spirit
  { u: 0.253, v: 0.735, d: 20, side: 'L' },   { u: 0.522, v: 0.803, d: 19, side: 'R' },
  { u: 0.396, v: 0.583, d: 36, side: 'L' },   { u: 0.574, v: 0.668, d: 33, side: 'R' },
  { u: 0.425, v: 0.653, d: 35, side: 'L' },   { u: 0.376, v: 0.690, d: 31, side: 'L' },
  { u: 0.305, v: 0.742, d: 24, side: 'L' },
];
// lantern k's spot; past the seventh they hang in pairs along the two far spans, each a little further on
export const slotFor = (k) => {
  if (k < ROPE_SLOTS.length) return ROPE_SLOTS[k];
  const s = ROPE_SLOTS[k % 2 ? 3 : 4], j = Math.floor((k - ROPE_SLOTS.length) / 2) + 1;
  return { ...s, u: s.u + (s.side === 'L' ? 0.012 : 0.006) * j, v: s.v - 0.004 * j, d: s.d + 0.3 * j };
};
export const slotSide = (k) => slotFor(k).side;

// the heads of the ten gates along the shrine's torii path, nearest first (where each left post meets its tie beam)
const TORII = [[0.4063, 0.3376], [0.4519, 0.3718], [0.4789, 0.391], [0.50, 0.406], [0.5168, 0.4167],
  [0.5301, 0.4252], [0.5409, 0.4317], [0.5505, 0.4359], [0.5589, 0.4402], [0.5661, 0.4423]];

// bg: the painting with its cut-out's objects painted out (clean: true), so nothing is left behind the cut-out to show double
export const PLACE_SCENES = {
  archive: {
    bg: 'place-archive-clean.jpg', clean: true, fg: 'place-archive-fg.png', fgRect: [0.5103, 0.5176, 0.6985, 0.8784],
    horizon: 0.42, wall: 0.66, near: 11, far: 30, panel: 'left',
    beams: [   // moonlight through the shoji, with dust turning in it
      { from: [0.13, 0.22], to: [0.30, 0.90], w: 0.09, color: 0xa8c0ff, strength: 0.16 },
      { from: [0.22, 0.26], to: [0.42, 0.80], w: 0.06, color: 0xa8c0ff, strength: 0.12 },
    ],
    dust: 70,
    sway: [[0.0, 0.08, 0.27, 0.74]], swayAmp: 0.0015,   // maple shadows on the shoji
    lights: [[0.548, 0.565, 0.14, 0xffc06a, 0.55], [0.413, 0.37, 0.05, 0xffb060, 0.4], [0.445, 0.405, 0.035, 0xffb060, 0.35]],
    spirits: [
      { id: 'tanuki', path: [[0.14, 0.93], [0.26, 0.84], [0.40, 0.90]], w: 0.12, speed: 0.02 },
      { id: 'wisp', path: [[0.82, 0.36]], w: 0.06, float: true, roam: 0.05 },
    ],
    // a shy scroll spirit in the hallway, hiding behind the edge of the open shoji door and leaning out to look
    extras: [{ file: 'scroll-spirit.png', kind: 'peek', at: [0.40, 0.643], clipU: 0.3955, w: 0.075, reach: 0.62, period: 11 }],
    hotspots: [
      { rect: [0.53, 0.27, 0.71, 0.60], label: 'The scroll shelves', sub: 'What testing showed', to: 'step:1' },
      { rect: [0.72, 0.12, 0.99, 0.80], label: 'The tasselled scrolls', sub: 'The key numbers, explained', to: 'step:2' },
      { rect: [0.52, 0.62, 0.70, 0.78], label: 'The unrolled scroll', sub: 'What one case costs', to: 'step:2', metric: 2 },
      { rect: [0.40, 0.31, 0.50, 0.64], to: 'next', sub: 'Down the hallway' },
      { rect: [0.01, 0.10, 0.26, 0.72], to: 'map', sub: 'Out through the shoji' },
    ],
    stops: [
      { u: 0.50, v: 0.52, z: 1.1, side: -1 }, { u: 0.62, v: 0.46, z: 1.55, side: -1 },
      { u: 0.80, v: 0.45, z: 1.5, side: -1 }, { u: 0.46, v: 0.47, z: 1.4, side: -1 },
    ],
    // the words told with the picture: see story on the shrine
    story: {
      arrive: { say: 'Like an archivist with one request, it sorts the scrolls into three piles: this exact change, something close, and not this patient.',
        aim: [0.615, 0.69, 0], show: { kind: 'glow', at: [[0.615, 0.69, 0.06]], color: [255, 214, 150] } },
      verdict: { say: 'Given ten messy notes, the AI version reads about nine right (top row). The fixed rules alone read six (bottom row).',
        aim: [0.62, 0.45, 0],
        show: [
          { kind: 'count', lit: 9, off: 'faint', color: [255, 206, 120], size: 0.011, step: 0.12,
            at: [[0.5373, 0.4124], [0.5509, 0.4124], [0.5645, 0.4124], [0.5782, 0.4124], [0.5918, 0.4124], [0.604, 0.4124], [0.6287, 0.4124], [0.6409, 0.4124], [0.6524, 0.4124], [0.6645, 0.4124]] },
          { kind: 'count', lit: 6, off: 'faint', color: [130, 225, 210], size: 0.011, step: 0.12, delay: 1.4,
            at: [[0.5373, 0.4878], [0.55, 0.4878], [0.5633, 0.4878], [0.5745, 0.4878], [0.5873, 0.4878], [0.5982, 0.4878], [0.6087, 0.4878], [0.6287, 0.4878], [0.6409, 0.4878], [0.6524, 0.4878]] },
        ] },
      numbers: [
        { say: 'Every light on these shelves is one chance to hand over the wrong scroll: 366 chances, and it never did.',
          aim: null, show: { kind: 'swarm', rects: [[0.535, 0.28, 0.70, 0.58], [0.715, 0.30, 0.78, 0.62], [0.89, 0.12, 1.0, 0.72]], n: 366, dot: 1.1, color: [190, 240, 225], wander: 0.004 } },
        { say: 'Each claim keeps a tag back to its study, like the tassel on every scroll. 2,351 of 2,353 tags were exact.',
          aim: [0.93, 0.39, 0], show: { kind: 'count', size: 0.009, step: 0.08,
            at: [[0.8958, 0.244], [0.9127, 0.244], [0.928, 0.244], [0.9441, 0.244], [0.9635, 0.244], [0.9825, 0.244],
                 [0.8958, 0.389], [0.9136, 0.389], [0.9299, 0.389], [0.964, 0.389], [0.9831, 0.389],
                 [0.8947, 0.542], [0.9291, 0.542], [0.9468, 0.542], [0.9659, 0.542], [0.985, 0.542]],
            colors: [[255, 120, 90], [120, 230, 210], [255, 210, 110], [120, 230, 210], [150, 175, 255], [255, 120, 90],
                     [255, 120, 90], [150, 175, 255], [255, 210, 110], [120, 230, 210], [120, 230, 210],
                     [120, 230, 210], [120, 230, 210], [255, 210, 110], [255, 120, 90], [150, 175, 255]] } },
        { say: 'One case costs less than a single sheet of the paper on that desk.',
          aim: [0.585, 0.66, 0], show: { kind: 'glow', at: [[0.60, 0.67, 0.05]], color: [255, 214, 150] } },
      ],
    },
  },

  apothecary: {
    bg: 'place-apothecary-clean.jpg', clean: true, fg: 'place-apothecary-fg.png', fgRect: [0.2735, 0.3111, 0.7647, 0.949],
    horizon: 0.45, wall: 0.78, near: 10, far: 20, panel: 'left',
    sway: [[0.08, 0.02, 0.80, 0.30]], swayAmp: 0.003,    // herb bundles hanging from the beams
    lights: [
      [0.262, 0.235, 0.12, 0xffc06a, 0.5], [0.656, 0.28, 0.12, 0xffc06a, 0.5], [0.37, 0.66, 0.10, 0xff8a30, 0.55],
      [0.506, 0.66, 0.07, 0xffb347, 0.5], [0.566, 0.66, 0.07, 0x6fe0a0, 0.5], [0.625, 0.66, 0.07, 0xff6a80, 0.5], [0.681, 0.66, 0.07, 0x9fd8ff, 0.5],
    ],
    bubbles: [
      { rect: [0.492, 0.615, 0.52, 0.695], color: 0xffe2a0 }, { rect: [0.552, 0.615, 0.58, 0.695], color: 0xb8ffd8 },
      { rect: [0.611, 0.615, 0.639, 0.695], color: 0xffd0dc }, { rect: [0.667, 0.615, 0.695, 0.695], color: 0xd8f0ff },
    ],
    steam: [
      { at: [0.355, 0.53], size: 0.05, n: 9, rise: 2.6, life: 4.5, opacity: 0.45 },          // the kettle
      { at: [0.50, 0.70], size: 0.10, n: 5, rise: 1.2, life: 7, opacity: 0.12, spread: 1.8 }, // haze over the counter
    ],
    water: [[0.80, 0.515, 0.93, 0.60]],                    // the lake through the round window (its surface only, not the sky)
    spirits: [
      { id: 'kappa', path: [[0.80, 0.93], [0.88, 0.89], [0.95, 0.93]], w: 0.09, speed: 0.016 },
      { id: 'lantern', path: [[0.13, 0.42]], w: 0.07, float: true, roam: 0.04 },
    ],
    // a herb moth hovering behind the jars, now and then sinking out of sight behind them
    extras: [{ file: 'moth-spirit.png', kind: 'hover', at: [0.59, 0.565], w: 0.065, roam: 0.09, speed: 0.22, dip: 0.075, period: 13, glow: 0xffe2a0, glowStrength: 0.3 }],
    hotspots: [
      { rect: [0.48, 0.58, 0.71, 0.72], label: 'The four jars', sub: 'The key numbers, explained', to: 'step:2' },
      { rect: [0.29, 0.50, 0.44, 0.71], label: 'The kettle', sub: 'What testing showed', to: 'step:1' },
      { rect: [0.77, 0.28, 0.94, 0.60], to: 'map', sub: 'Out through the round window' },
      { rect: [0.09, 0.36, 0.28, 0.74], to: 'next', sub: 'A drawer marked for the next lantern' },
    ],
    stops: [
      { u: 0.60, v: 0.50, z: 1.1, side: -1 }, { u: 0.42, v: 0.58, z: 1.6, side: -1 },
      { u: 0.60, v: 0.64, z: 1.8, side: -1 }, { u: 0.74, v: 0.48, z: 1.4, side: -1 },
    ],
    story: {
      arrive: { say: 'Like an apothecary who only measures out what is in a labelled drawer: no label, no dose.',
        aim: [0.48, 0.489, 0], show: { kind: 'count', size: 0.009, step: 0.07, color: [255, 214, 140],
          at: [[0.325, 0.425], [0.376, 0.425], [0.429, 0.425], [0.48, 0.425], [0.549, 0.434], [0.593, 0.434], [0.638, 0.434],
               [0.325, 0.489], [0.376, 0.489], [0.429, 0.489], [0.48, 0.489], [0.549, 0.505], [0.593, 0.505], [0.638, 0.505]] } },
      verdict: { say: 'The AI was the slow kettle: it got there, but a plain recipe gave the same answers about 3,000 times faster, for free.',
        aim: [0.382, 0.60, 0], show: { kind: 'glow', at: [[0.382, 0.60, 0.07]], color: [255, 190, 120] } },
      numbers: [
        { say: 'Four jars, four chemical families: 82 compounds, each one checked by hand.',
          aim: [0.506, 0.655, 0], show: { kind: 'count', size: 0.016, step: 0.3,
            at: [[0.506, 0.655], [0.566, 0.655], [0.625, 0.655], [0.681, 0.655]],
            colors: [[255, 200, 110], [140, 240, 190], [255, 130, 120], [150, 210, 255]] } },
        { say: 'Think of a fill line on each jar: a compound less than 0.70 alike gets no estimate.',
          aim: [0.546, 0.63, 0], show: { kind: 'line', step: 0.3, width: 4.5, ink: [70, 40, 30],
            lines: [[0.486, 0.63, 0.526, 0.63], [0.546, 0.63, 0.586, 0.63], [0.605, 0.63, 0.645, 0.63], [0.661, 0.63, 0.701, 0.63]],
            colors: [[255, 220, 150], [170, 250, 210], [255, 170, 160], [180, 225, 255]] } },
        { say: 'No two jars are close enough to share an answer: 0 of 2,420 pairs across families.',
          aim: [0.594, 0.60, 0], show: { kind: 'pairs', size: 0.012, step: 0.22, color: [235, 225, 200],
            at: [[0.506, 0.655], [0.566, 0.655], [0.625, 0.655], [0.681, 0.655]],
            colors: [[255, 200, 110], [140, 240, 190], [255, 130, 120], [150, 210, 255]] } },
      ],
    },
  },

  roof: {
    bg: 'place-roof-cloudy.jpg', fg: null,   // Gemini's cut-out of the pool came with a stone floor over the water, so the painted pool stands alone
    horizon: 0.40, wall: 0.64, near: 12, far: 30, panel: 'left',
    // the same cloudy moonlit night as the lake: clouds billow, the painted stars between them twinkle
    sky: { rect: [0.0, 0.0, 1.0, 0.36], moon: [0.625, 0.165, 0.04] },
    water: [[0.45, 0.70, 0.80, 0.86], [0.38, 0.48, 0.80, 0.60, 105]],   // the bath, and the lake far below (lighter than the hills)
    steam: [
      { at: [0.54, 0.79], size: 0.09, n: 7, rise: 1.6, life: 6, opacity: 0.32, spread: 1.4 },
      { at: [0.66, 0.77], size: 0.09, n: 7, rise: 1.6, life: 6.5, opacity: 0.3, spread: 1.4 },
      { at: [0.72, 0.70], size: 0.06, n: 5, rise: 1.8, life: 5, opacity: 0.3 },               // the spout
    ],
    lights: [[0.246, 0.655, 0.08, 0xffb060, 0.5], [0.444, 0.58, 0.06, 0xffb060, 0.45], [0.89, 0.64, 0.07, 0xffb060, 0.5], [0.34, 0.59, 0.04, 0xff6040, 0.4]],
    fireflies: { n: 14, rect: [0.15, 0.48, 0.95, 0.70], color: 0xffe3a3 },
    spirits: [
      { id: 'yuzu', path: [[0.58, 0.81]], w: 0.09, mode: 'water' },
      { id: 'bucket', path: [[0.12, 0.92], [0.22, 0.86], [0.32, 0.90]], w: 0.06, speed: 0.014 },
    ],
    // a pair of cranes crossing the night sky, as over the lake: [start delay s, height v, width, depth]
    // (the painted sky stands at depth ~28 here, so they fly just in front of it)
    cranes: { flock: [[8, 0.13, 0.075, 26], [9.6, 0.175, 0.06, 26.5]], period: 40 },
    // a sleepy little cloud spirit drifting across the sky
    extras: [{ file: 'cloud-spirit.png', kind: 'drift', at: [0.0, 0.32], order: 3, w: 0.085, speed: 0.008, glow: 0xcfe0ff, glowStrength: 0.18, tint: 0.85 }],
    hotspots: [
      { rect: [0.42, 0.68, 0.82, 0.92], label: 'The hot spring', sub: 'What testing showed', to: 'step:1' },
      { rect: [0.40, 0.03, 0.85, 0.33], label: '1,793 stars', sub: 'One for every patient studied', to: 'step:2' },
      { rect: [0.0, 0.58, 0.20, 0.78], to: 'map', sub: 'Down the stairs to the lake' },
      { rect: [0.86, 0.46, 1.0, 0.64], to: 'next', sub: 'Across to the next roof' },
    ],
    stops: [
      { u: 0.52, v: 0.52, z: 1.1, side: -1 }, { u: 0.62, v: 0.74, z: 1.6, side: -1 },
      { u: 0.62, v: 0.22, z: 1.5, side: -1 }, { u: 0.56, v: 0.50, z: 1.3, side: -1 },
    ],
    story: {
      arrive: { say: 'The standard score is the moon everyone can see. The genetic test is a costly telescope. Does it see any further?',
        aim: [0.62, 0.152, 0], show: { kind: 'glow', at: [[0.62, 0.152, 0.07]], color: [220, 230, 255] } },
      verdict: { say: 'Like pouring one cup into this spring: the level rose from 0.699 to 0.712, too little to tell from no change.',
        aim: [0.585, 0.775, 0], show: { kind: 'line', step: 1.1,
          width: 3.4, lines: [[0.47, 0.792, 0.70, 0.792], [0.47, 0.781, 0.70, 0.781]], colors: [[190, 210, 245], [255, 214, 140]] } },
      numbers: [
        { say: 'Every star here is one patient: 1,793 in all.',
          aim: null, show: { kind: 'swarm', rects: [[0.0, 0.0, 1.0, 0.33]], n: 1793, dot: 0.7, color: [235, 240, 255], wander: 0.002 } },
        { say: 'Adding all 19,850 genes at once was like haze over the sky: the view got worse, not better.',
          aim: [0.70, 0.17, 0], show: { kind: 'glow', at: [[0.62, 0.16, 0.3], [0.78, 0.2, 0.26], [0.45, 0.2, 0.24]], color: [205, 212, 230], noSpot: true } },
        { say: 'Like the moon on the lake: a signal that looked real was only the patients’ age, reflected back.',
          aim: [0.62, 0.53, 0], show: { kind: 'count', size: 0.03, step: 0.6, at: [[0.62, 0.152], [0.62, 0.53]], colors: [[220, 230, 255], [255, 190, 140]] } },
      ],
    },
  },

  shrine: {
    bg: 'place-shrine-clean.jpg', clean: true, fg: 'place-shrine-fg.png', fgRect: [0.2897, 0.4523, 0.6765, 0.7294],
    horizon: 0.45, wall: 0.56, near: 12, far: 45, panel: 'left',
    sway: [[0.0, 0.0, 1.0, 0.18], [0.79, 0.40, 0.95, 0.62]], swayAmp: 0.0025,   // cedar boughs, and the ema on their cords
    water: [[0.0, 0.74, 1.0, 1.0]],                        // the stream
    waterFlow: [[0.035, 0.004]],                           // running left to right, away from the little falls
    beams: [
      { from: [0.30, 0.0], to: [0.40, 0.50], w: 0.06, color: 0xb8d0ff, strength: 0.12 },
      { from: [0.40, 0.0], to: [0.48, 0.42], w: 0.04, color: 0xb8d0ff, strength: 0.1 },
    ],
    foxfire: { n: 20, rect: [0.12, 0.42, 0.88, 0.72] },
    fireflies: { n: 18, rect: [0.0, 0.30, 1.0, 0.85], color: 0xd8ffb0 },
    leaves: { n: 8, rect: [0.05, 0.0, 0.95, 0.95], colors: [0xc8743a, 0xa85a2a, 0x8a9a4a] },
    steam: [   // low mist along the stream and between the gates
      { at: [0.30, 0.80], size: 0.22, n: 5, rise: 0.25, life: 10, opacity: 0.16, spread: 2, color: 0xc8d4e8 },
      { at: [0.75, 0.80], size: 0.22, n: 5, rise: 0.25, life: 11, opacity: 0.16, spread: 2, color: 0xc8d4e8 },
      { at: [0.50, 0.62], size: 0.12, n: 4, rise: 0.3, life: 9, opacity: 0.12, spread: 2, color: 0xc8d4e8 },
    ],
    lights: [[0.25, 0.52, 0.07, 0xffc06a, 0.5], [0.71, 0.52, 0.07, 0xffc06a, 0.5], [0.425, 0.49, 0.04, 0xffc06a, 0.4], [0.675, 0.41, 0.06, 0xffb060, 0.4]],
    spirits: [
      { id: 'fox', path: [[0.40, 0.80], [0.48, 0.75], [0.57, 0.79]], w: 0.10, speed: 0.016 },
      { id: 'wisp', path: [[0.86, 0.22]], w: 0.05, float: true, roam: 0.04 },
    ],
    // a one-legged paper umbrella spirit hopping back and forth across the path under the gates
    // and, deeper in the cedars, two fox spirit kits peeking out from behind the trunks, and a little owl on a bough
    extras: [
      { file: 'umbrella-spirit.png', kind: 'hop', at: [0.50, 0.655], path: [[0.435, 0.662], [0.465, 0.657], [0.495, 0.654], [0.525, 0.657], [0.555, 0.662]], w: 0.06, hopTime: 0.5, hopHeight: 0.3, tint: 0.85 },
      { file: 'fox-peek.png', kind: 'peek', at: [0.751, 0.664], clipU: 0.751, clipSide: -1, soft: 0.12, w: 0.042, reach: 0.42, period: 13, phase: 2, tint: 0.7, glow: 0x9ee6ff, glowStrength: 0.14 },   // the cedar between the stone lantern and the ema board
      { file: 'fox-peek.png', kind: 'peek', at: [0.834, 0.676], clipU: 0.834, clipSide: -1, w: 0.044, reach: 0.42, period: 17, phase: 9, tint: 0.72, glow: 0x9ee6ff, glowStrength: 0.14 },   // the roots of the big cedar, under the ema board
      { file: 'owl-spirit.png', blink: 'owl-spirit-blink.png', kind: 'perch', at: [0.682, 0.303], w: 0.024, period: 8, tint: 0.8, glow: 0xcfe0ff, glowStrength: 0.12 },   // on the ridge of the little shrine's roof
    ],
    hotspots: [
      { rect: [0.77, 0.32, 0.96, 0.72], label: 'The ema tablets', sub: 'What testing showed', to: 'step:1' },
      { rect: [0.40, 0.20, 0.60, 0.62], markAt: [0.50, 0.19], label: 'The torii path', sub: 'The key numbers, explained', to: 'step:2' },
      { rect: [0.62, 0.29, 0.74, 0.50], to: 'next', sub: 'Up the steps to the shrine' },
      { rect: [0.0, 0.78, 0.26, 1.0], to: 'map', sub: 'Back along the stream' },
    ],
    stops: [
      { u: 0.54, v: 0.52, z: 1.1, side: -1 }, { u: 0.84, v: 0.50, z: 1.6, side: -1 },
      { u: 0.52, v: 0.42, z: 1.5, side: -1 }, { u: 0.66, v: 0.44, z: 1.5, side: -1 },
    ],
    // The words, told with the picture. Each part of the page has a one-line analogy (say) under its heading, a
    // thread to the thing it is about (aim: [u, v, ring radius in px; 0 for none]), and the picture acting it out
    // (show) while you read: see drawShow in ink.js. numbers has one entry per key number, in order.
    story: {
      arrive: { say: 'Like the fox messengers of this shrine, Folio only carries back what it truly found.',
        aim: [0.627, 0.52, 0], show: { kind: 'glow', at: [[0.627, 0.53, 0.075]] } },
      verdict: { say: 'Eleven wish tablets each asked about one exact change. Seven were answered; four got an honest “not found”.',
        aim: [0.86, 0.515, 0],
        // the first 11 of the 18 tablets, row by row: 7 answered (gold), then the 4 it declined (a vermilion mark)
        show: { kind: 'count', lit: 7, off: 'cross', color: [255, 214, 140], offColor: [255, 96, 60], step: 0.22, size: 0.012,
          at: [[0.8078, 0.4528], [0.8266, 0.4528], [0.8463, 0.4528], [0.8663, 0.4528], [0.8875, 0.4528], [0.9109, 0.4528],
               [0.8078, 0.5139], [0.8266, 0.5139], [0.8463, 0.5139], [0.8663, 0.5139], [0.8875, 0.5139]] } },
      numbers: [
        { say: 'Picture every firefly in these cedars as one research summary.',
          aim: null, show: { kind: 'swarm', rects: [[0.68, 0.03, 0.97, 0.46], [0.30, 0.0, 0.68, 0.10], [0.03, 0.03, 0.30, 0.42]], n: 420, color: [255, 222, 150] } },
        { say: 'Nine of every ten gates on the path carry the gene’s name.',
          aim: [0.50, 0.40, 0], show: { kind: 'count', lit: 9, off: 'faint', color: [255, 200, 120], step: 0.16, size: 0.014, at: TORII } },
        { say: 'Only the last two gates, at the top of the path, name the patient’s exact change.',
          aim: [0.563, 0.44, 0], show: { kind: 'count', lit: 2, off: 'faint', color: [255, 150, 90], step: 0.2, size: 0.016, at: [...TORII].reverse() } },
      ],
    },
  },

  // The resting hall: a tatami room, its shoji door open onto the steaming baths. Three futons are laid out
  // and two more stand folded (the cut-out). The futons are the story, and they are on the left, so the
  // words sit on the right here and every stop frames its subject in the clear left of the screen.
  bath: {
    bg: 'place-bath-clean.jpg', clean: true, fg: 'place-bath-fg.png', fgRect: [0.1815, 0.621, 0.3344, 0.7566],
    horizon: 0.42, wall: 0.74, near: 10, far: 20, panel: 'right',
    sway: [[0.355, 0.31, 0.515, 0.44], [0.915, 0.35, 0.965, 0.48]], swayAmp: 0.003,   // the lanterns beyond the door, the one on the veranda
    lights: [
      [0.53, 0.60, 0.13, 0x5fc4b0, 0.5],                  // the pool, lit from under the water
      [0.368, 0.358, 0.035, 0xff7a40, 0.5], [0.422, 0.399, 0.03, 0xff7a40, 0.45], [0.499, 0.382, 0.035, 0xff7a40, 0.5],   // red lanterns through the door
      [0.94, 0.44, 0.06, 0xffc06a, 0.5],                  // the seed-pod lantern on the veranda
      [0.155, 0.73, 0.07, 0xffb347, 0.55],                // the paper floor lantern by the futons
      [0.10, 0.40, 0.12, 0xffd9a0, 0.25],                 // the shoji lit from behind, far left
      [0.55, 0.82, 0.18, 0xf6bf4e, 0.3],                  // gold spilling through the door across the tatami
    ],
    steam: [
      { at: [0.55, 0.57], size: 0.10, n: 10, rise: 1.9, life: 6, opacity: 0.35 },              // off the pool
      { at: [0.53, 0.45], size: 0.12, n: 5, rise: 1.0, life: 8, opacity: 0.12, spread: 2.0 },  // haze in the doorway
      { at: [0.43, 0.86], size: 0.02, n: 5, rise: 1.4, life: 3.5, opacity: 0.3 },              // the teapot on the tray
    ],
    water: [[0.425, 0.57, 0.64, 0.635]],                  // the pool surface only
    spirits: [
      { id: 'lantern', path: [[0.25, 0.57]], w: 0.07, float: true, roam: 0.04 },               // just over the folded futons, against the bare wall
      { id: 'makura', path: [[0.50, 0.90]], w: 0.075, float: true, roam: 0.03 },                // on the lit tatami, between the tea tray and the door
    ],
    // a moth come in to the paper floor lantern
    extras: [{ file: 'moth-spirit.png', kind: 'hover', at: [0.17, 0.63], w: 0.05, roam: 0.05, speed: 0.2, dip: 0.03, period: 14, glow: 0xc9bdf5, glowStrength: 0.3 }],
    hotspots: [
      { rect: [0.0, 0.77, 0.48, 1.0], label: 'The laid-out futons', sub: 'What testing showed', to: 'step:1' },
      { rect: [0.18, 0.62, 0.335, 0.757], label: 'The folded futons', sub: 'The key numbers, explained', to: 'step:2' },
      { rect: [0.355, 0.22, 0.648, 0.70], to: 'map', sub: 'Out through the baths to the lake' },
      { rect: [0.05, 0.12, 0.15, 0.66], to: 'next', sub: 'A paper screen lit for the next lantern' },
    ],
    stops: [
      { u: 0.40, v: 0.53, z: 1.1, side: 1 }, { u: 0.30, v: 0.76, z: 1.5, side: 1 },
      { u: 0.34, v: 0.74, z: 1.4, side: 1 }, { u: 0.22, v: 0.48, z: 1.3, side: 1 },
    ],
    story: {
      arrive: { say: 'Like a night nurse counting beds: knowing roughly when each guest will leave is not the same as knowing how many beds to keep.',
        aim: [0.53, 0.58, 0], show: { kind: 'glow', at: [[0.53, 0.60, 0.12]], color: [120, 220, 200] } },
      verdict: { say: 'Planning from one predicted number per patient asks for 13.81 beds. The same patients really fill 19.88.',
        aim: [0.30, 0.80, 0], show: { kind: 'glow', at: [[0.28, 0.84, 0.17]], color: [246, 191, 78] } },
      numbers: [
        // two marks on the door's threshold: guessing the usual stay (lilac) and the model (gold), 4.3% shorter
        { say: 'Two hours closer than guessing the usual stay, across 1,595 stays. Real, and small.',
          aim: [0.43, 0.712, 0], show: { kind: 'line', step: 0.3, width: 4.5,
            lines: [[0.36, 0.712, 0.50, 0.712], [0.36, 0.737, 0.494, 0.737]],
            colors: [[201, 189, 245], [246, 191, 78]] } },
        // six lights on the folded futons: the beds that were never in the prediction
        { say: 'Six beds were never in the prediction. They were in the spread around it.',
          aim: [0.26, 0.69, 0], show: { kind: 'count', size: 0.013, step: 0.12, color: [169, 154, 232],
            at: [[0.215, 0.665], [0.255, 0.665], [0.295, 0.665], [0.225, 0.715], [0.265, 0.715], [0.305, 0.715]] } },
        // the same two marks at true scale: the spread moves the bed count 6.55, the model 0.46
        { say: 'Drop the spread and the bed count moves 6.55. Swap the whole model and it moves 0.46.',
          aim: [0.43, 0.712, 0], show: { kind: 'line', step: 0.3, width: 4.5,
            lines: [[0.36, 0.712, 0.50, 0.712], [0.36, 0.737, 0.3698, 0.737]],
            colors: [[201, 189, 245], [246, 191, 78]] } },
      ],
    },
  },

  corridor: {
    bg: 'place-corridor.jpg', fg: null, panel: 'right',
    near: 10, far: 40,
    depth: (u, v) => { const c = Math.max(Math.abs(u - 0.5) * 0.95, Math.abs(v - 0.445)); return Math.min(40, Math.max(10, 5.5 / (c + 0.01))); },
    lights: [[0.5, 0.135, 0.07, 0xff6a30, 0.5], [0.5, 0.29, 0.04, 0xff6a30, 0.45], [0.5, 0.356, 0.03, 0xff6a30, 0.4], [0.5, 0.455, 0.05, 0xffd9a0, 0.4]],
    steam: [
      { at: [0.20, 0.72], size: 0.07, n: 6, rise: 0.5, life: 7, opacity: 0.22, spread: 1.8 },
      { at: [0.36, 0.74], size: 0.06, n: 5, rise: 0.5, life: 8, opacity: 0.18, spread: 1.8 },
    ],
    dust: 0,
    spirits: [
      { id: 'lantern', path: [[0.30, 0.50]], w: 0.06, float: true, roam: 0.04 },
      { id: 'tanuki', path: [[0.14, 0.92], [0.26, 0.84], [0.38, 0.91]], w: 0.11, speed: 0.02 },
    ],
    hotspots: [
      { rect: [0.46, 0.40, 0.54, 0.51], to: 'next', sub: 'The far door' },
      { rect: [0.46, 0.06, 0.54, 0.24], label: 'The red lantern', sub: 'What testing showed', to: 'step:1' },
      { rect: [0.0, 0.08, 0.10, 0.80], to: 'map', sub: 'Back out to the lake' },
    ],
    stops: [
      { u: 0.50, v: 0.50, z: 1.1, side: 1 }, { u: 0.48, v: 0.40, z: 1.45, side: 1 },
      { u: 0.48, v: 0.46, z: 1.75, side: 1 }, { u: 0.48, v: 0.46, z: 2.0, side: 1 },
    ],
  },
};
