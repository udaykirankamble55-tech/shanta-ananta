// Scroll choreography (units = viewport heights) and hologram data.

export const SEGMENTS = [
  { id: 'hero',      len: 70,  kind: 'hold',  A: ['drone', 0], hud: 'alt' },
  { id: 'descent',   len: 440, kind: 'seq',   clip: 'drone', hud: 'alt' },
  { id: 'scan',      len: 170, kind: 'hold',  A: ['drone', -1], holo: 'estate', explore: true, hud: 'scan' },
  { id: 't-mist',    len: 80,  kind: 'trans', mode: 1, A: ['drone', -1], B: ['court', 0] },
  { id: 'arrival',   len: 230, kind: 'seq',   clip: 'court', hud: 'Courtyard · arrival' },
  { id: 'arrival-h', len: 70,  kind: 'hold',  A: ['court', -1], targets: 'court', explore: true, hud: 'Courtyard · arrival' },
  { id: 't-door',    len: 90,  kind: 'trans', mode: 2, A: ['court', -1], B: ['atrium'], c: [0.505, 0.47], zoomA: [1.06, 1.5] },
  { id: 'atrium',    len: 220, kind: 'still', A: 'atrium', zoom: [1.3, 1.04], targets: 'atrium', explore: true, targetsFrom: 0.58, hud: 'Atrium · open to the sky' },
  { id: 't-glass',   len: 80,  kind: 'trans', mode: 3, A: ['atrium'], B: ['living', 0] },
  { id: 'living',    len: 230, kind: 'seq',   clip: 'living', hud: 'Living · east glazing' },
  { id: 'living-h',  len: 70,  kind: 'hold',  A: ['living', -1], targets: 'living', explore: true, hud: 'Living · east glazing' },
  { id: 't-push',    len: 80,  kind: 'trans', mode: 5, A: ['living', -1], B: ['dining', 0] },
  { id: 'dining',    len: 230, kind: 'seq',   clip: 'dining', hud: 'Dining · kitchen' },
  { id: 'dining-h',  len: 70,  kind: 'hold',  A: ['dining', -1], targets: 'dining', explore: true, hud: 'Dining · kitchen' },
  { id: 't-iris',    len: 80,  kind: 'trans', mode: 4, A: ['dining', -1], B: ['suite', 0], c: [0.5, 0.45] },
  { id: 'suite',     len: 230, kind: 'seq',   clip: 'suite', hud: 'Master suite · upper floor' },
  { id: 'suite-h',   len: 70,  kind: 'hold',  A: ['suite', -1], targets: 'suite', explore: true, hud: 'Master suite · upper floor' },
  { id: 't-fog',     len: 100, kind: 'trans', mode: 1, A: ['suite', -1], B: ['ridge'] },
  { id: 'finale',    len: 150, kind: 'still', A: 'ridge', zoom: [1.18, 1.06], dim: 0.12, hud: 'Private viewing' },
];

// chapter copy windows, relative to a segment: [in-start, in-end, out-start, out-end] as fractions of that segment
export const CHAPTERS = {
  hero:    { seg: 'hero',      win: [0, 0, 0.35, 1.25] },
  ridge:   { seg: 'descent',   win: [0.16, 0.27, 0.42, 0.52] },
  rock:    { seg: 'descent',   win: [0.6, 0.72, 0.9, 1.0] },
  scan:    { seg: 'scan',      win: [0.08, 0.2, 0.88, 1.0] },
  arrival: { seg: 'arrival',   win: [0.12, 0.3, 0.72, 0.9] },
  atrium:  { seg: 'atrium',    win: [0.06, 0.24, 0.5, 0.64] },
  living:  { seg: 'living',    win: [0.12, 0.3, 0.72, 0.9] },
  dining:  { seg: 'dining',    win: [0.12, 0.3, 0.72, 0.9] },
  suite:   { seg: 'suite',     win: [0.12, 0.3, 0.72, 0.9] },
  finale:  { seg: 'finale',    win: [0.1, 0.4, 99, 99] },
};

export const RAIL = [
  ['Ridge', 'hero'], ['Arrival', 'arrival'], ['Atrium', 'atrium'], ['Living', 'living'],
  ['Dining', 'dining'], ['Suite', 'suite'], ['Viewing', 'finale'],
];

const P = (x, y) => [x / 1920, y / 1080];
export const ESTATE = {
  polys: {
    ground: [[P(868, 410), P(1585, 338), P(1585, 615), P(868, 612)], [P(205, 452), P(505, 410), P(505, 612), P(205, 614)]],
    upper: [[P(875, 288), P(1510, 134), P(1886, 80), P(1886, 272), P(1815, 372), P(1588, 336), P(868, 410)]],
    atrium: [[P(505, 300), P(560, 281), P(697, 268), P(840, 272), P(888, 285), P(888, 612), P(505, 612)]],
    pool: [[P(30, 645), P(1615, 768), P(1830, 1080), P(0, 1080), P(0, 652)]],
  },
};

export const TARGETS = {
  estate: [
    { at: P(760, 228), t: 'Boulder atrium', s: 'Granite · 14 m tall' },
    { at: P(1330, 540), t: 'Living pavilion', s: '18 m of glass' },
    { at: P(1720, 190), t: 'Cantilevered suite', s: '9 m overhang', left: true },
    { at: P(1060, 880), t: 'Infinity pool', s: '32 m edge' },
  ],
  court: [
    { at: [0.505, 0.42], t: 'Bronze pivot doors', s: '5 m tall' },
    { at: [0.66, 0.84], t: 'Reflecting pools', s: 'Still water' },
    { at: [0.93, 0.5], t: 'Boulder, left in place', s: 'Pre-existing granite', left: true },
  ],
  atrium: [
    { at: [0.52, 0.12], t: 'Open oculus', s: 'Rain falls on the rock' },
    { at: [0.45, 0.52], t: 'Deccan granite', s: 'About 2.5 billion years old' },
    { at: [0.63, 0.9], t: 'Fern garden', s: 'Fed by rainwater', left: true },
  ],
  living: [
    { at: [0.47, 0.3], t: 'East glazing', s: '18 m, floor to ceiling' },
    { at: [0.36, 0.55], t: 'Infinity pool', s: 'Level with the lawn' },
    { at: [0.05, 0.42], t: 'Atrium boulder', s: 'Seen through the glass ring' },
  ],
  dining: [
    { at: [0.33, 0.34], t: 'Linear pendant', s: 'Bronze, 3.6 m' },
    { at: [0.2, 0.6], t: 'Walnut table', s: 'Seats twelve' },
    { at: [0.74, 0.62], t: 'Kitchen island', s: 'Leathered granite', left: true },
  ],
  suite: [
    { at: [0.5, 0.5], t: 'The valley', s: 'Mist until about eight' },
    { at: [0.66, 0.2], t: 'Frameless corner', s: 'No mullion at the corner' },
    { at: [0.88, 0.74], t: 'Reading corner', s: 'Morning sun', left: true },
  ],
};
