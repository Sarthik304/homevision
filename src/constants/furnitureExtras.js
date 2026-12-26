// Three more kinds of catalogue entry (see furniture.js for what the fields mean, furnitureFittings.js for how the 2D drawing and
// the 3D model are written):
//   - the custom item: a plain box the person gives a name and a size to (a sofa they already own). Its size and name are typed in
//     (see utils/customItem.js), so the entry here is only what a piece of that kind is made from and how it looks.
//   - people for scale: a grown-up (two heights) and a child, to feel how big a room or a door is. `figure: true` (never in
//     the way of a door, never blocks a walk), and they stand inside their room like anything else.
//   - things outside the house: a car, a two-wheeler, trees, a gate and a compound wall. `outside: true` means the piece is not held
//     inside the room it is kept with (it may stand beyond the walls, on the ground whatever floor that room is on); see
//     utils/furnitureOutside.js. `blocks: false` is for what you can walk through (a gate, the shade of a tree).

import { fitting } from './furnitureFittings'

export const CUSTOM_TYPE = 'custom'
export const CUSTOM_COLOR = '#b8c0cc'

export const CUSTOM_ITEM = {
  type: CUSTOM_TYPE,
  label: 'Custom item',
  width: 1,
  depth: 0.6,
  height: 0.8,
  color: CUSTOM_COLOR,
  category: 'Your own',
  keywords: ['custom', 'own', 'box', 'size', 'sizes', 'measure', 'measurement', 'dimensions', 'exact', 'existing', 'my', 'specific', 'appliance', 'item', 'cot', 'sofa', 'sofa set', 'furniture'],
  plan: 'plain',
  model: 'box',
  custom: true, // (drawn with its name written on it, in 2D and in 3D)
}

// ---- people

// a standing person seen from above (the shoulders, then the head) and built from a few simple parts: legs, a body, arms, a head.
// `head` is how much of their height the head is (a child's is more).
function person({ type, label, width, depth, height, color, keywords, head }) {
  const headHeight = head * height
  const headHalf = headHeight * 0.36
  const headDepth = Math.min(headHalf * 1.1, depth * 0.4)
  const legTop = 0.45 * height
  const bodyTop = 0.8 * height
  const headRadius = Math.min(depth * 0.32, width * 0.2)
  return fitting(
    { type, label, width, depth, height, color, category: 'People for scale', keywords, round: true, figure: true, blocks: false },
    (p) => [p.circle(width / 2, depth / 2, headRadius, 'dark')],
    (m) => [
      m.cyl([-0.32 * width, -0.08 * width], [0, legTop], [-0.2 * depth, 0.2 * depth], 'dark'), // the legs
      m.cyl([0.08 * width, 0.32 * width], [0, legTop], [-0.2 * depth, 0.2 * depth], 'dark'),
      m.box([-0.4 * width, 0.4 * width], [legTop, bodyTop], [-0.36 * depth, 0.36 * depth]), // the body
      m.box([-0.5 * width, -0.4 * width], [0.5 * height, bodyTop - 0.02], [-0.17 * depth, 0.17 * depth]), // an arm each side
      m.box([0.4 * width, 0.5 * width], [0.5 * height, bodyTop - 0.02], [-0.17 * depth, 0.17 * depth]),
      m.cyl([-0.04 * width, 0.04 * width], [bodyTop, height - headHeight + 0.01], [-0.04 * width, 0.04 * width], 'skin'), // the neck
      m.sph([-headHalf, headHalf], [height - headHeight, height], [-headDepth, headDepth], 'skin'),
    ]
  )
}

const PEOPLE = [
  person({ type: 'person-adult', label: 'Adult', width: 0.5, depth: 0.3, height: 1.7, color: '#e07a5f', head: 0.14, keywords: ['person', 'people', 'man', 'woman', 'human', 'figure', 'scale', 'height', 'grown up'] }),
  person({ type: 'person-tall', label: 'Tall adult', width: 0.52, depth: 0.3, height: 1.85, color: '#81b29a', head: 0.13, keywords: ['person', 'people', 'man', 'human', 'figure', 'scale', 'height', 'tall', 'grown up'] }),
  person({ type: 'person-child', label: 'Child', width: 0.35, depth: 0.22, height: 1.1, color: '#f2cc8f', head: 0.19, keywords: ['person', 'people', 'kid', 'boy', 'girl', 'human', 'figure', 'scale', 'height', 'small'] }),
]

// ---- outside the house

const OUTSIDE = { category: 'Outside', outside: true }

const CAR = fitting(
  {
    ...OUTSIDE,
    type: 'car',
    label: 'Car',
    width: 4.4,
    depth: 1.8,
    height: 1.5,
    color: '#6c8ead',
    keywords: ['parking', 'park', 'vehicle', 'garage', 'porch', 'driveway', 'sedan', 'hatchback', 'suv', 'gaadi'],
  },
  // from above, the front to the right: the roof, the windscreen and rear window, and the headlights
  (p) => [
    p.rect(0.9, 0.12, 2.2, 1.56, 'light'),
    p.poly([3.15, 0.22, 3.6, 0.4, 3.6, 1.4, 3.15, 1.58], 'dark'),
    p.poly([0.85, 0.22, 0.45, 0.4, 0.45, 1.4, 0.85, 1.58], 'dark'),
    p.rect(4.28, 0.12, 0.1, 0.32, 'dark'),
    p.rect(4.28, 1.36, 0.1, 0.32, 'dark'),
  ],
  (m) => [
    m.box([-2.2, 2.2], [0.25, 0.85], [-0.9, 0.9]), // the body
    m.box([-1.2, 1.0], [0.85, 1.4], [-0.8, 0.8], 'glass'), // the windows
    m.box([-1.0, 0.7], [1.4, 1.5], [-0.8, 0.8], 'dim'), // the roof
    m.cyl([1.05, 1.65], [0, 0.6], [-0.9, -0.7], 'tyre', 'z'), // the wheels
    m.cyl([1.05, 1.65], [0, 0.6], [0.7, 0.9], 'tyre', 'z'),
    m.cyl([-1.65, -1.05], [0, 0.6], [-0.9, -0.7], 'tyre', 'z'),
    m.cyl([-1.65, -1.05], [0, 0.6], [0.7, 0.9], 'tyre', 'z'),
    m.box([2.18, 2.21], [0.55, 0.72], [-0.8, -0.5], 'glow'), // the headlights
    m.box([2.18, 2.21], [0.55, 0.72], [0.5, 0.8], 'glow'),
    m.box([-2.21, -2.18], [0.55, 0.72], [-0.8, -0.5], 'red'), // the tail lights
    m.box([-2.21, -2.18], [0.55, 0.72], [0.5, 0.8], 'red'),
  ]
)

const TWO_WHEELER = fitting(
  {
    ...OUTSIDE,
    type: 'two-wheeler',
    label: 'Two-wheeler',
    width: 1.9,
    depth: 0.7,
    height: 1.1,
    color: '#c44536',
    keywords: ['bike', 'motorcycle', 'motorbike', 'scooter', 'scooty', 'cycle', 'bicycle', 'parking', 'vehicle'],
  },
  (p) => [p.rect(0.05, 0.3, 0.65, 0.1, 'dark'), p.rect(1.2, 0.3, 0.65, 0.1, 'dark'), p.ellipse(0.95, 0.35, 0.45, 0.13, 'light'), p.line([1.35, 0.04, 1.35, 0.66])],
  (m) => [
    m.cyl([-0.95, -0.3], [0, 0.65], [-0.05, 0.05], 'tyre', 'z'), // the wheels
    m.cyl([0.3, 0.95], [0, 0.65], [-0.05, 0.05], 'tyre', 'z'),
    m.box([-0.5, 0.3], [0.3, 0.65], [-0.15, 0.15]), // the body
    m.box([-0.7, -0.1], [0.65, 0.78], [-0.13, 0.13], 'dark'), // the seat
    m.box([0.5, 0.58], [0.3, 1.0], [-0.05, 0.05], 'metal'), // the fork up to the handlebar
    m.box([0.5, 0.6], [0.98, 1.05], [-0.33, 0.33], 'dark'),
    m.box([0.6, 0.68], [0.85, 0.95], [-0.06, 0.06], 'glow'), // the headlamp
    m.box([-0.82, -0.78], [0.6, 0.66], [-0.04, 0.04], 'red'), // the tail light
  ]
)

const TREE = fitting(
  {
    ...OUTSIDE,
    type: 'tree',
    label: 'Tree',
    width: 3,
    depth: 3,
    height: 4.5,
    color: '#5b8e4c',
    keywords: ['plant', 'garden', 'neem', 'mango', 'coconut', 'greenery', 'shade', 'lawn', 'outdoor', 'ped'],
    round: true,
    blocks: false,
  },
  (p) => [p.circle(1.5, 1.5, 1.2, 'light'), p.circle(1.5, 1.5, 0.22, 'dark')],
  (m) => [
    m.cyl([-0.14, 0.14], [0, 2.1], [-0.14, 0.14], 'wood'), // the trunk
    m.sph([-1.5, 1.5], [1.5, 4.5], [-1.5, 1.5]), // the leaves, in one big ball with two smaller ones in front of it
    m.sph([-1.5, -0.1], [1.4, 3.2], [-0.2, 1.5], 'dim'),
    m.sph([0.1, 1.5], [1.7, 3.5], [-1.5, 0.2], 'pale'),
  ]
)

const PINE_TREE = fitting(
  {
    ...OUTSIDE,
    type: 'pine-tree',
    label: 'Pine tree',
    width: 2,
    depth: 2,
    height: 4.5,
    color: '#3f7d4e',
    keywords: ['conifer', 'christmas tree', 'ashoka', 'tall tree', 'tree', 'plant', 'garden', 'greenery', 'outdoor'],
    round: true,
    blocks: false,
  },
  (p) => [p.circle(1, 1, 0.95, 'light'), p.circle(1, 1, 0.6), p.circle(1, 1, 0.22, 'dark')],
  (m) => [
    m.cyl([-0.12, 0.12], [0, 1.1], [-0.12, 0.12], 'wood'), // the trunk
    m.cone([-1, 1], [0.8, 2.5], [-1, 1]), // three cones, narrower going up
    m.cone([-0.8, 0.8], [1.8, 3.5], [-0.8, 0.8]),
    m.cone([-0.55, 0.55], [2.9, 4.5], [-0.55, 0.55], 'dim'),
  ]
)

const SHRUB = fitting(
  {
    ...OUTSIDE,
    type: 'shrub',
    label: 'Shrub',
    width: 1,
    depth: 1,
    height: 0.9,
    color: '#6a994e',
    keywords: ['bush', 'hedge', 'plant', 'planter', 'pot', 'flower', 'garden', 'greenery', 'tulsi', 'outdoor'],
    round: true,
  },
  (p) => [p.circle(0.5, 0.5, 0.4, 'light'), p.circle(0.5, 0.5, 0.14, 'dark')],
  (m) => [
    m.cyl([-0.3, 0.3], [0, 0.3], [-0.3, 0.3], 'brick'), // the pot
    m.sph([-0.5, 0.5], [0.25, 0.9], [-0.5, 0.5]),
  ]
)

// the gate: two pillars with a pair of gate leaves between them (bars, three rails)
const GATE_BARS = Array.from({ length: 9 }, (_, i) => -1 + i * 0.25)
const GATE = fitting(
  {
    ...OUTSIDE,
    type: 'gate',
    label: 'Gate',
    width: 3,
    depth: 0.3,
    height: 1.8,
    color: '#3d405b',
    keywords: ['main gate', 'entrance', 'gateway', 'driveway', 'fence', 'grill', 'compound', 'darwaza', 'iron gate'],
    blocks: false,
  },
  (p) => [p.rect(0, 0, 0.3, 0.3, 'dark'), p.rect(2.7, 0, 0.3, 0.3, 'dark'), p.line([0.3, 0.15, 1.5, 0.15]), p.line([1.5, 0.15, 2.7, 0.15])],
  (m) => [
    m.box([-1.5, -1.2], [0, 1.8], [-0.15, 0.15], 'brick'), // a pillar each side
    m.box([1.2, 1.5], [0, 1.8], [-0.15, 0.15], 'brick'),
    m.box([-1.2, 1.2], [0.2, 0.28], [-0.03, 0.03]), // the rails
    m.box([-1.2, 1.2], [0.8, 0.86], [-0.03, 0.03]),
    m.box([-1.2, 1.2], [1.4, 1.48], [-0.03, 0.03]),
    ...GATE_BARS.map((x) => m.box([x - 0.02, x + 0.02], [0.2, 1.48], [-0.025, 0.025], 'dim')),
  ]
)

// a stretch of wall: made as long as it is needed by typing its width (or pulling a corner)
const COMPOUND_WALL = fitting(
  {
    ...OUTSIDE,
    type: 'compound-wall',
    label: 'Compound wall',
    width: 3,
    depth: 0.2,
    height: 1.5,
    color: '#b8a99a',
    keywords: ['boundary', 'boundary wall', 'fence', 'plot wall', 'parapet', 'gate wall', 'compound', 'outer wall', 'wall'],
  },
  (p) => [p.line([0.02, 0.1, 2.98, 0.1])],
  (m) => [
    m.box([-1.5, 1.5], [0, 1.4], [-0.1, 0.1]), // the wall
    m.box([-1.5, 1.5], [1.4, 1.5], [-0.1, 0.1], 'dim'), // its top
  ]
)

export const OUTSIDE_PIECES = [CAR, TWO_WHEELER, TREE, PINE_TREE, SHRUB, GATE, COMPOUND_WALL]

export const EXTRAS = [CUSTOM_ITEM, ...PEOPLE, ...OUTSIDE_PIECES]
