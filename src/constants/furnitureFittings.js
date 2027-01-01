// The fittings an Indian home plan is missing next to beds and sofas: a pooja unit, curtains, lights, fans, an AC, a geyser, a
// washing machine, a chimney, and the everyday kitchen, bathroom and TV pieces. Each one is a catalogue entry (see furniture.js for
// what the fields mean) written in real metres, with how it is drawn in 2D and built in 3D right beside it.
//
// 2D: `plan` is a list of shapes drawn over the piece's coloured outline, from the top. Positions are fractions of the piece's
// footprint (0 to 1 across and down, the top edge being the back), so the drawing stretches when the piece is resized:
//   { k: 'rect', x, y, w, h, fill? }  { k: 'circle', x, y, r, fill? } (r is a fraction of the shorter side)  { k: 'line', pts, closed?, fill? }
//   `fill` is 'light' or 'dark' (a see-through white or black); without one the shape is just an outline.
// 3D: `model` is a list of simple boxes, cylinders, cones and spheres, again as fractions: x and z from -0.5 to 0.5 across the
//   footprint (z towards the front), y from 0 (the piece's underside) to 1 (its top), each part given by its centre and size:
//   { s: 'box' | 'cyl' | 'cone' | 'sph' | 'pad', x, y, z, w, h, d, c, ry? }  (a cylinder or cone stands upright, a cylinder lies along z when `ax`
//   is 'z', a sphere is stretched to fit its box; `ry` turns it, in degrees)
//   A 'pad' is a soft part, for a cushion, a mattress, a pillow or a padded arm: a box with rounded edges and a puffed surface, in a cloth.
//   It also has `mat` (its cloth: a key of SOFT_MATERIALS in utils/softMaterials.js), `r` (how round its edges are, metres) and `k` (how far its
//   faces puff out, metres, most in the middle), all three in real metres rather than fractions of the piece. With `rd: true` it is a round
//   drum (an oval if the piece is wider than deep) with a rounded rim, for a pouf, a round rug or a stool's seat.
//   `c` is 'body' (the piece's own colour), 'dim' (a shade darker), 'pale' (lighter), 'glow' (a lit surface) or a key of PART_COLORS.
// The helpers below let each piece be written in metres, from its default size (`entry` for its fields, `m.grid`, `m.doors` and `m.shelves`
// and `p.rects` and `p.circles` for legs, door pairs, boards and corner posts that repeat).

export const PART_COLORS = {
  white: '#f4f4f1',
  dark: '#2c2c30',
  metal: '#aeb4ba',
  wood: '#8a5a34',
  gold: '#d9a441',
  glass: '#a9cbe0',
  stone: '#3b3b3f',
  blue: '#3a86ff',
  red: '#d62828',
  cream: '#f2e3c4',
  green: '#4f8a3c',
  skin: '#e0b48f',
  brick: '#b5654a',
  tyre: '#1d1d20',
}
// every name a part's colour may be (the test walks the catalogue against this)
export const PART_COLOR_KEYS = ['body', 'dim', 'pale', 'glow', ...Object.keys(PART_COLORS)]

const fraction = (n) => Math.round(n * 10000) / 10000

// parts written in metres: x and z from the footprint's middle, y up from the underside
function modeler(w, h, d) {
  const part = (s, [x0, x1], [y0, y1], [z0, z1], c, extra) => ({
    s,
    x: fraction((x0 + x1) / 2 / w),
    y: fraction((y0 + y1) / 2 / h),
    z: fraction((z0 + z1) / 2 / d),
    w: fraction((x1 - x0) / w),
    h: fraction((y1 - y0) / h),
    d: fraction((z1 - z0) / d),
    c,
    ...extra,
  })
  const box = (x, y, z, c = 'body', ry = 0) => part('box', x, y, z, c, ry ? { ry } : {})
  const cyl = (x, y, z, c = 'body', ax = 'y') => part('cyl', x, y, z, c, ax === 'y' ? {} : { ax })
  return {
    box,
    cyl,
    cone: (x, y, z, c = 'body') => part('cone', x, y, z, c, {}),
    sph: (x, y, z, c = 'body') => part('sph', x, y, z, c, {}),
    // a soft part: `mat` its cloth ('fabric', 'velvet', 'cotton', 'quilt' or 'pile'), `r` the rounding of its edges and `k` the puff of its faces, in metres; `round` makes it a drum
    pad: (x, y, z, c = 'body', { mat = 'fabric', r = 0.04, k = 0, ry = 0, round = false } = {}) => part('pad', x, y, z, c, { mat, r, k, ...(ry ? { ry } : {}), ...(round ? { rd: true } : {}) }),
    // one box (or `make`, e.g. m.cyl, with its extra arguments) at each of the `xs` and `zs` ranges, a row of z at a time (a table's four legs, a pair of sides)
    grid: (xs, y, zs, c, make = box, ...rest) => zs.flatMap((z) => xs.map((x) => make(x, y, z, c, ...rest))),
    // a stack of boards: the one `x` and `z` range, a board `thick` thick starting at each of the `bottoms`
    shelves: (x, bottoms, thick, z, c) => bottoms.map((bottom) => box(x, [bottom, bottom + thick], z, c)),
    // a pair of doors meeting at the middle (a 1 cm gap), each with a handle beside the gap. `edge` is how far out they reach and each
    // row is [the doors' height range, the handles']: all the doors come first in the list, then all the handles
    doors: (edge, z, handleZ, ...rows) => [
      ...rows.flatMap(([y]) => [box([-edge, -0.005], y, z), box([0.005, edge], y, z)]),
      ...rows.flatMap(([, y]) => [box([-0.04, -0.025], y, handleZ, 'metal'), box([0.025, 0.04], y, handleZ, 'metal')]),
    ],
  }
}

// shapes written in metres, from the footprint's top-left corner
function planner(w, d) {
  const fx = (x) => fraction(x / w)
  const fy = (y) => fraction(y / d)
  const flat = (pts) => pts.map((n, i) => (i % 2 === 0 ? fx(n) : fy(n)))
  const withFill = (shape, fill) => (fill ? { ...shape, fill } : shape)
  const rect = (x, y, rw, rh, fill) => withFill({ k: 'rect', x: fx(x), y: fy(y), w: fx(rw), h: fy(rh) }, fill)
  const circle = (x, y, r, fill) => withFill({ k: 'circle', x: fx(x), y: fy(y), r: fraction(r / Math.min(w, d)) }, fill)
  // one shape at each of the `xs` and `ys`, a row of y at a time: the four posts or legs at a piece's corners
  const grid = (make) => (xs, ys, ...rest) => ys.flatMap((y) => xs.map((x) => make(x, y, ...rest)))
  return {
    rect,
    circle,
    rects: grid(rect),
    circles: grid(circle),
    line: (pts) => ({ k: 'line', pts: flat(pts) }),
    poly: (pts, fill) => withFill({ k: 'line', pts: flat(pts), closed: true }, fill),
    // an oval, as a many-sided shape (so it stretches with the piece)
    ellipse: (x, y, rx, ry, fill, sides = 20) =>
      withFill({ k: 'line', pts: flat(Array.from({ length: sides }, (_, i) => [x + rx * Math.cos((2 * Math.PI * i) / sides), y + ry * Math.sin((2 * Math.PI * i) / sides)]).flat()), closed: true }, fill),
  }
}

// the fields of a catalogue entry: `size` is [width, depth, height] in metres, `more` the optional ones (mount, elevation, round, blocks)
export const entry = (type, label, [width, depth, height], color, category, keywords, more) =>
  ({ type, label, width, depth, height, color, category, keywords, ...more })

// a 3D model written in metres for a piece that is not built with `fitting` (the first pieces, whose 2D drawing is plain): `fields` gives its size
export const model3d = ({ width, height, depth }, build) => build(modeler(width, height, depth))

// one catalogue entry: its sizes, and the 2D drawing and 3D model written from them
export function fitting(fields, plan, model) {
  const { width, height, depth } = fields
  return { ...fields, plan: plan(planner(width, depth)), model: model(modeler(width, height, depth)) }
}

// ---- pooja

const POOJA_UNIT = fitting(
  entry('pooja-unit', 'Pooja unit', [0.9, 0.4, 1.8], '#b9772e', 'Pooja & decor',
    ['mandir', 'temple', 'puja', 'pooja', 'prayer', 'shrine', 'god', 'worship', 'pooja room', 'मंदिर', 'पूजा']),
  (p) => [
    p.rect(0.06, 0.06, 0.78, 0.28, 'light'), // the roof, from above
    p.line([0.06, 0.06, 0.45, 0.2, 0.84, 0.06]),
    p.line([0.06, 0.34, 0.45, 0.2, 0.84, 0.34]),
    p.circle(0.45, 0.2, 0.06, 'light'), // the top ornament
  ],
  (m) => [
    m.box([-0.45, 0.45], [0, 0.7], [-0.2, 0.19]), // the cabinet underneath
    m.box([-0.008, 0.008], [0.04, 0.66], [0.19, 0.2], 'dark'), // where its two doors meet
    m.box([-0.45, 0.45], [0.7, 0.74], [-0.2, 0.2], 'wood'), // the shelf the idols stand on
    m.box([-0.38, 0.38], [0.74, 1.4], [-0.2, -0.16], 'gold'), // the back of the niche
    ...m.grid([[-0.45, -0.36], [0.36, 0.45]], [0.74, 1.4], [[-0.2, 0.2]]), // a post each side
    m.box([-0.45, 0.45], [1.4, 1.48], [-0.2, 0.2]), // the beam over the niche
    m.box([-0.45, 0.45], [1.48, 1.56], [-0.2, 0.2], 'wood'), // the stepped roof
    m.box([-0.33, 0.33], [1.56, 1.64], [-0.15, 0.15]),
    m.box([-0.2, 0.2], [1.64, 1.72], [-0.1, 0.1], 'wood'),
    m.cyl([-0.05, 0.05], [1.72, 1.8], [-0.05, 0.05], 'gold'), // the top ornament
    m.cyl([-0.07, 0.07], [0.74, 1.05], [-0.1, 0.04], 'cream'), // an idol
    ...m.grid([[-0.3, -0.22], [0.22, 0.3]], [0.74, 0.8], [[0, 0.08]], 'gold', m.cyl), // a lamp each side
  ]
)

// ---- curtains: a pleated drop on a rod, standing on the wall (it is 2.6 m tall and starts a hand above the floor)

const CURTAIN_PLEATS = 10
const CURTAIN = fitting(
  entry('curtain', 'Curtain', [2.0, 0.15, 2.6], '#c98f7a', 'Pooja & decor',
    ['curtains', 'drapes', 'drapery', 'parda', 'window', 'blinds', 'bedroom', 'living room', 'पर्दा'], { mount: 'wall', elevation: 0.1 }),
  (p) => [p.line(Array.from({ length: 17 }, (_, i) => [(2.0 * i) / 16, i % 2 ? 0.13 : 0.02]).flat())], // the folds, seen from above
  (m) => [
    // soft folds in woven cloth: every other fold is in front, the rest behind (darker), each wide enough to overlap its neighbours, so the
    // drop ripples like a real curtain
    ...Array.from({ length: CURTAIN_PLEATS }, (_, i) => {
      const width = 2.0 / CURTAIN_PLEATS
      const middle = -1 + width * (i + 0.5)
      const front = i % 2
      const puff = 0.022
      // where the fold reaches, inside the 2 m and the 15 cm: the part itself is drawn `puff` smaller all round, as the cloth puffs out by that much
      const left = Math.max(-1, middle - 0.16)
      const right = Math.min(1, middle + 0.16)
      return m.pad([left + puff, right - puff], [puff, 2.5 - puff], front ? [-0.035 + puff, 0.075 - puff] : [-0.075 + puff, 0.035 - puff], 'body', { mat: 'fabric', r: 0.02, k: puff })
    }),
    m.pad([-0.988, 0.988], [2.412, 2.538], [-0.038, 0.038], 'dim', { mat: 'fabric', r: 0.03, k: 0.012 }), // the gathered heading along the top
    m.box([-0.98, 0.98], [2.56, 2.6], [-0.02, 0.02], 'dark'), // the rod, with a round end each side
    m.sph([0.94, 1.0], [2.54, 2.6], [-0.035, 0.035], 'gold'),
    m.sph([-1.0, -0.94], [2.54, 2.6], [-0.035, 0.035], 'gold'),
  ]
)

// ---- lights, fans and AC

const CEILING_LIGHT = fitting(
  entry('ceiling-light', 'Ceiling light', [0.4, 0.4, 0.08], '#f3efe6', 'Lights, fans & AC',
    ['light', 'lamp', 'led', 'downlight', 'panel light', 'bulb', 'lighting'], { mount: 'ceiling', round: true }),
  (p) => [p.circle(0.2, 0.2, 0.14, 'light'), p.circle(0.2, 0.2, 0.05, 'dark')],
  (m) => [
    m.cyl([-0.2, 0.2], [0.05, 0.08], [-0.2, 0.2], 'white'),
    m.cyl([-0.17, 0.17], [0, 0.05], [-0.17, 0.17], 'glow'),
  ]
)

const PENDANT_LIGHT = fitting(
  entry('pendant-light', 'Pendant light', [0.4, 0.4, 0.7], '#e9c46a', 'Lights, fans & AC',
    ['hanging light', 'hanging lamp', 'chandelier', 'jhumar', 'light', 'lamp', 'lighting'], { mount: 'ceiling', round: true }),
  (p) => [p.circle(0.2, 0.2, 0.18, 'light'), p.circle(0.2, 0.2, 0.1), p.circle(0.2, 0.2, 0.03, 'dark')],
  (m) => [
    m.cyl([-0.05, 0.05], [0.66, 0.7], [-0.05, 0.05], 'dark'), // where it meets the ceiling
    m.box([-0.008, 0.008], [0.34, 0.66], [-0.008, 0.008], 'dark'), // the cord
    m.cyl([-0.08, 0.08], [0.34, 0.4], [-0.08, 0.08]), // the shade, narrower towards the top
    m.cyl([-0.14, 0.14], [0.24, 0.34], [-0.14, 0.14]),
    m.cyl([-0.2, 0.2], [0.1, 0.24], [-0.2, 0.2]),
    m.cyl([-0.07, 0.07], [0.04, 0.1], [-0.07, 0.07], 'glow'), // the bulb
  ]
)

// three blades turned round the middle of a ceiling fan: [angle, along-the-blade middle, length, width] in metres
const FAN_BLADES = [90, 210, 330]
const FAN_BLADE_MIDDLE = 0.33
const FAN_BLADE_LENGTH = 0.45
const FAN_BLADE_WIDTH = 0.12
const bladeAt = (degrees) => {
  const turn = (degrees * Math.PI) / 180
  return { x: FAN_BLADE_MIDDLE * Math.cos(turn), z: FAN_BLADE_MIDDLE * Math.sin(turn), turn }
}

const CEILING_FAN = fitting(
  entry('ceiling-fan', 'Ceiling fan', [1.2, 1.2, 0.5], '#e8e2d6', 'Lights, fans & AC',
    ['fan', 'pankha', 'cooling', 'air', 'ventilation', 'पंखा'], { mount: 'ceiling', round: true }),
  (p) => [
    ...FAN_BLADES.map((degrees) => {
      const { turn } = bladeAt(degrees)
      const corner = (along, across) => [0.6 + along * Math.cos(turn) - across * Math.sin(turn), 0.6 + along * Math.sin(turn) + across * Math.cos(turn)]
      const half = FAN_BLADE_WIDTH / 2
      return p.poly([...corner(0.1, -half), ...corner(0.55, -half * 1.3), ...corner(0.55, half * 1.3), ...corner(0.1, half)], 'light')
    }),
    p.circle(0.6, 0.6, 0.09, 'dark'),
  ],
  (m) => [
    m.cyl([-0.06, 0.06], [0.45, 0.5], [-0.06, 0.06], 'white'), // the cap on the ceiling
    m.cyl([-0.013, 0.013], [0.25, 0.45], [-0.013, 0.013], 'metal'), // the rod it hangs from
    m.cyl([-0.09, 0.09], [0.14, 0.26], [-0.09, 0.09]), // the motor
    m.cyl([-0.05, 0.05], [0.1, 0.14], [-0.05, 0.05], 'white'),
    ...FAN_BLADES.map((degrees) => {
      const { x, z, turn } = bladeAt(degrees)
      return m.box([x - FAN_BLADE_LENGTH / 2, x + FAN_BLADE_LENGTH / 2], [0.16, 0.19], [z - FAN_BLADE_WIDTH / 2, z + FAN_BLADE_WIDTH / 2], 'wood', Math.round((-turn * 180) / Math.PI))
    }),
  ]
)

const SPLIT_AC = fitting(
  entry('split-ac', 'Split AC', [0.9, 0.25, 0.3], '#dbe8f0', 'Lights, fans & AC',
    ['ac', 'air conditioner', 'air conditioning', 'aircon', 'cooler', 'cooling', 'split'], { mount: 'wall', elevation: 2.3 }),
  (p) => [p.line([0.05, 0.18, 0.85, 0.18]), p.rect(0.7, 0.06, 0.1, 0.04, 'dark')],
  (m) => [
    m.box([-0.45, 0.45], [0.07, 0.3], [-0.125, 0.12]), // the unit
    m.box([-0.43, 0.43], [0, 0.08], [-0.1, 0.125], 'dim'), // the flap the air blows out of
    m.box([-0.4, 0.4], [0.11, 0.14], [0.115, 0.125], 'dark'), // the slot above it
    m.box([0.28, 0.38], [0.2, 0.25], [0.12, 0.125], 'dark'), // the display
  ]
)

// ---- kitchen and utility

const CHIMNEY = fitting(
  entry('chimney', 'Chimney', [0.9, 0.5, 1.0], '#9aa0a6', 'Kitchen & utility',
    ['hood', 'cooker hood', 'exhaust', 'extractor', 'kitchen hood', 'smoke', 'kitchen'], { mount: 'wall', elevation: 2.0 }),
  (p) => [p.rect(0.3, 0.02, 0.3, 0.2, 'light'), p.line([0, 0, 0.9, 0.5]), p.line([0.9, 0, 0, 0.5])],
  (m) => [
    m.box([-0.45, 0.45], [0, 0.14], [-0.25, 0.245]), // the hood over the hob
    m.box([-0.2, 0.2], [0.03, 0.09], [0.245, 0.25], 'dark'), // its controls
    m.box([-0.34, 0.34], [0.14, 0.3], [-0.2, 0.2]),
    m.box([-0.14, 0.14], [0.3, 1.0], [-0.25, -0.05], 'dim'), // the pipe up to the wall
  ]
)

const WASHING_MACHINE = fitting(
  entry('washing-machine', 'Washing machine', [0.6, 0.6, 0.85], '#e6e9ec', 'Kitchen & utility',
    ['washer', 'laundry', 'clothes', 'washing', 'dryer', 'utility', 'bathroom']),
  (p) => [p.circle(0.3, 0.28, 0.2, 'light'), p.circle(0.3, 0.28, 0.12, 'dark'), p.rect(0.06, 0.5, 0.48, 0.05, 'dark')],
  (m) => [
    m.box([-0.3, 0.3], [0, 0.85], [-0.3, 0.28]),
    m.box([-0.27, 0.27], [0.7, 0.8], [0.28, 0.3], 'dark'), // the panel with the dial
    m.cyl([-0.05, 0.05], [0.72, 0.78], [0.29, 0.31], 'metal', 'z'),
    m.cyl([-0.19, 0.19], [0.14, 0.52], [0.28, 0.3], 'metal', 'z'), // the door
    m.cyl([-0.15, 0.15], [0.18, 0.48], [0.28, 0.3], 'glass', 'z'),
  ]
)

const FRIDGE = fitting(
  entry('fridge', 'Fridge', [0.7, 0.7, 1.7], '#cfd8dc', 'Kitchen & utility', ['refrigerator', 'freezer', 'cooling', 'double door', 'kitchen']),
  (p) => [p.rect(0.05, 0.05, 0.6, 0.5, 'light'), p.line([0.18, 0.62, 0.52, 0.62])],
  (m) => [
    m.box([-0.35, 0.35], [0, 1.7], [-0.35, 0.31]),
    m.box([-0.35, 0.35], [1.1, 1.12], [0.31, 0.35], 'dark'), // the freezer door above, the fridge door below
    m.box([0.26, 0.29], [1.14, 1.5], [0.31, 0.35], 'metal'), // a handle on each
    m.box([0.26, 0.29], [0.6, 1.0], [0.31, 0.35], 'metal'),
  ]
)

const KITCHEN_COUNTER = fitting(
  entry('kitchen-counter', 'Kitchen counter', [1.8, 0.6, 0.9], '#b8a89a', 'Kitchen & utility',
    ['platform', 'slab', 'hob', 'stove', 'gas', 'sink', 'cooktop', 'kitchen platform', 'cabinet']),
  (p) => [
    p.rect(0.1, 0.1, 0.55, 0.4, 'light'), // the sink
    p.circle(0.375, 0.3, 0.04, 'dark'),
    p.rect(1.0, 0.08, 0.65, 0.44, 'dark'), // the hob
    ...p.circles([1.2, 1.45], [0.3], 0.1, 'light'),
  ],
  (m) => [
    m.box([-0.9, 0.9], [0, 0.82], [-0.3, 0.3]),
    m.box([-0.9, 0.9], [0.82, 0.86], [-0.3, 0.3], 'stone'), // the slab on top
    m.box([-0.8, -0.25], [0.86, 0.875], [-0.2, 0.2], 'metal'), // the sink
    m.cyl([-0.53, -0.47], [0.875, 0.9], [-0.18, -0.12], 'metal'), // its tap
    m.box([0.1, 0.75], [0.86, 0.88], [-0.2, 0.2], 'dark'), // the hob
    ...m.grid([[0.2, 0.38], [0.46, 0.64]], [0.88, 0.9], [[-0.09, 0.09]], 'metal', m.cyl),
  ]
)

// ---- bathroom

const GEYSER = fitting(
  entry('geyser', 'Geyser', [0.4, 0.4, 0.55], '#e9ecef', 'Bathroom',
    ['water heater', 'heater', 'hot water', 'boiler', 'bathroom', 'washroom', 'गीजर'], { mount: 'wall', elevation: 1.85, round: true }),
  (p) => [p.circle(0.2, 0.2, 0.14, 'light'), p.circle(0.2, 0.2, 0.05, 'dark')],
  (m) => [
    m.cyl([-0.2, 0.2], [0.06, 0.52], [-0.2, 0.2]),
    m.cyl([-0.18, 0.18], [0.52, 0.55], [-0.18, 0.18], 'dim'),
    m.cyl([-0.18, 0.18], [0.03, 0.06], [-0.18, 0.18], 'dim'),
    m.cyl([-0.12, -0.06], [0, 0.04], [0, 0.06], 'blue'), // the cold pipe in, the hot pipe out
    m.cyl([0.06, 0.12], [0, 0.04], [0, 0.06], 'red'),
    m.box([-0.03, 0.03], [0.28, 0.3], [0.19, 0.2], 'glow'), // the light that shows it is heating
  ]
)

const TOILET = fitting(
  entry('toilet', 'Toilet', [0.4, 0.7, 0.8], '#f1f3f5', 'Bathroom',
    ['wc', 'commode', 'western toilet', 'toilet seat', 'latrine', 'water closet', 'bathroom', 'washroom']),
  (p) => [p.rect(0.02, 0.02, 0.36, 0.15, 'light'), p.ellipse(0.2, 0.45, 0.16, 0.22, 'light'), p.ellipse(0.2, 0.47, 0.09, 0.14, 'dark')],
  (m) => [
    m.box([-0.19, 0.19], [0.35, 0.78], [-0.35, -0.2]), // the cistern
    m.cyl([-0.04, 0.04], [0.78, 0.8], [-0.31, -0.24], 'metal'), // its flush button
    m.cyl([-0.19, 0.19], [0, 0.4], [-0.2, 0.35]), // the bowl
    m.cyl([-0.18, 0.18], [0.4, 0.43], [-0.18, 0.33], 'white'), // the seat
  ]
)

const WASH_BASIN = fitting(
  entry('wash-basin', 'Wash basin', [0.55, 0.45, 0.85], '#f1f3f5', 'Bathroom',
    ['basin', 'washbasin', 'sink', 'hand wash', 'pedestal', 'bathroom', 'washroom']),
  (p) => [p.ellipse(0.275, 0.25, 0.2, 0.15, 'light'), p.circle(0.275, 0.07, 0.025, 'dark'), p.circle(0.275, 0.25, 0.02, 'dark')],
  (m) => [
    m.box([-0.07, 0.07], [0, 0.68], [-0.12, 0.05]), // the pedestal
    m.box([-0.275, 0.275], [0.68, 0.83], [-0.225, 0.225]), // the basin
    m.box([-0.2, 0.2], [0.83, 0.85], [-0.15, 0.17], 'glass'), // its bowl
    m.cyl([-0.02, 0.02], [0.83, 0.85], [-0.2, -0.16], 'metal'), // the tap
  ]
)

// ---- living room

const TV_UNIT = fitting(
  entry('tv-unit', 'TV unit', [1.6, 0.4, 1.1], '#8d6e63', 'Living & dining',
    ['television', 'tv', 'tv stand', 'tv cabinet', 'entertainment', 'media unit', 'living room', 'hall']),
  (p) => [p.rect(0.25, 0.06, 1.1, 0.06, 'dark'), p.line([0.53, 0.2, 0.53, 0.36]), p.line([1.07, 0.2, 1.07, 0.36])],
  (m) => [
    m.box([-0.8, 0.8], [0, 0.45], [-0.2, 0.19]), // the low cabinet
    ...m.grid([[-0.275, -0.265], [0.265, 0.275]], [0.03, 0.42], [[0.19, 0.2]], 'dark'), // the gaps between its drawers
    m.box([-0.1, 0.1], [0.45, 0.58], [-0.13, -0.06], 'dark'), // the TV and its stand
    m.box([-0.55, 0.55], [0.58, 1.08], [-0.12, -0.07], 'dark'),
  ]
)

export const FITTINGS = [
  TV_UNIT,
  KITCHEN_COUNTER,
  FRIDGE,
  CHIMNEY,
  WASHING_MACHINE,
  TOILET,
  WASH_BASIN,
  GEYSER,
  POOJA_UNIT,
  CURTAIN,
  CEILING_LIGHT,
  PENDANT_LIGHT,
  CEILING_FAN,
  SPLIT_AC,
]
