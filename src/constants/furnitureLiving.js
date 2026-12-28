// Living room, dining and decor pieces.
// Pieces of the catalogue (see furniture.js for what each field means and furnitureFittings.js for how the 2D drawing and the 3D
// model are written), made in the sizes flat-pack furniture usually comes in. They are generic pieces, named for what they are:
// none is a particular maker's product, and none carries a brand name or logo.
//
// The order matters for searching (see utils/furnitureSearch.js): a name whose words are all inside another name ("Coffee table"
// inside "Round coffee table", "Rug" inside "Round rug") comes first, so typing a piece's own name finds that piece first.

import { fitting } from './furnitureFittings'

// ---- seats

const ARMCHAIR = fitting(
  {
    type: 'armchair',
    label: 'Armchair',
    width: 0.8,
    depth: 0.85,
    height: 0.85,
    color: '#7d9bb0',
    category: 'Living & dining',
    keywords: ['single seater', 'one seater', 'lounge chair', 'easy chair', 'recliner', 'sofa chair', 'seat', 'living room'],
  },
  (p) => [
    p.rect(0.05, 0.04, 0.7, 0.16, 'light'), // the back, from above
    p.rect(0.04, 0.2, 0.13, 0.61, 'light'), // an arm each side
    p.rect(0.63, 0.2, 0.13, 0.61, 'light'),
    p.rect(0.19, 0.22, 0.42, 0.55), // the seat cushion
  ],
  (m) => [
    m.box([-0.37, -0.33], [0, 0.12], [-0.395, -0.355], 'wood'), // four short legs
    m.box([0.33, 0.37], [0, 0.12], [-0.395, -0.355], 'wood'),
    m.box([-0.37, -0.33], [0, 0.12], [0.355, 0.395], 'wood'),
    m.box([0.33, 0.37], [0, 0.12], [0.355, 0.395], 'wood'),
    m.box([-0.4, 0.4], [0.12, 0.3], [-0.425, 0.425], 'dim'), // the base
    m.box([-0.28, 0.28], [0.3, 0.43], [-0.2, 0.42]), // the seat cushion
    m.box([-0.4, 0.4], [0.3, 0.85], [-0.425, -0.28]), // the back
    m.box([-0.26, 0.26], [0.43, 0.8], [-0.28, -0.14], 'pale'), // the back cushion
    m.box([-0.4, -0.28], [0.3, 0.6], [-0.28, 0.425], 'dim'), // an arm each side
    m.box([0.28, 0.4], [0.3, 0.6], [-0.28, 0.425], 'dim'),
  ]
)

// an L: a long seat along the back and a chaise along the right, so the front-left corner of the footprint is left open
const CORNER_SOFA = fitting(
  {
    type: 'corner-sofa',
    label: 'Corner sofa',
    width: 2.6,
    depth: 1.6,
    height: 0.85,
    color: '#8d99a6',
    category: 'Living & dining',
    keywords: ['l shaped sofa', 'l shape', 'sectional', 'chaise', 'couch', 'settee', 'seating', 'living room', 'hall'],
  },
  (p) => [
    p.rect(0, 0.95, 1.65, 0.65, 'light'), // the open corner, which is empty floor
    p.poly([0, 0, 2.6, 0, 2.6, 1.6, 1.65, 1.6, 1.65, 0.95, 0, 0.95]), // the L
    p.line([0.18, 0.95, 0.18, 0.28, 2.32, 0.28, 2.32, 1.55]), // the inside of the arm and the backs
    p.line([1.1, 0.28, 1.1, 0.95]), // where one seat cushion stops
    p.line([1.65, 0.95, 2.32, 0.95]), // and the chaise starts
  ],
  (m) => [
    m.box([-1.27, -1.19], [0, 0.12], [-0.77, -0.69], 'wood'), // four short legs, at the outer corners
    m.box([1.19, 1.27], [0, 0.12], [-0.77, -0.69], 'wood'),
    m.box([1.19, 1.27], [0, 0.12], [0.69, 0.77], 'wood'),
    m.box([-1.27, -1.19], [0, 0.12], [0.07, 0.15], 'wood'),
    m.box([-1.3, 1.3], [0.12, 0.4], [-0.8, 0.15], 'dim'), // the base along the back
    m.box([0.35, 1.3], [0.12, 0.4], [0.15, 0.8], 'dim'), // and along the right
    m.box([-1.3, 1.3], [0.4, 0.85], [-0.8, -0.62]), // the back along the back
    m.box([1.12, 1.3], [0.4, 0.85], [-0.62, 0.8]), // the back along the right
    m.box([-1.3, -1.12], [0.4, 0.65], [-0.62, 0.15]), // the arm on the open end
    m.box([-1.12, -0.01], [0.4, 0.53], [-0.62, 0.15]), // two seat cushions along the back
    m.box([0.01, 1.12], [0.4, 0.53], [-0.62, 0.15]),
    m.box([0.37, 1.12], [0.4, 0.53], [0.17, 0.8]), // and one on the chaise
    m.box([-1.1, -0.03], [0.53, 0.8], [-0.62, -0.46], 'pale'), // the back cushions
    m.box([0.03, 1.1], [0.53, 0.8], [-0.62, -0.46], 'pale'),
  ]
)

const POUF = fitting(
  {
    type: 'pouf',
    label: 'Pouf',
    width: 0.5,
    depth: 0.5,
    height: 0.4,
    color: '#d08c60',
    category: 'Living & dining',
    keywords: ['ottoman', 'footstool', 'foot stool', 'puff', 'floor seat', 'cushion seat', 'living room'],
    round: true,
  },
  (p) => [p.circle(0.25, 0.25, 0.2), p.circle(0.25, 0.25, 0.03, 'dark')], // the seam, and the button on top
  (m) => [
    m.cyl([-0.17, 0.17], [0, 0.05], [-0.17, 0.17], 'wood'), // the foot
    m.cyl([-0.25, 0.25], [0.05, 0.32], [-0.25, 0.25]), // the soft body
    m.sph([-0.25, 0.25], [0.2, 0.4], [-0.25, 0.25], 'pale'), // its rounded top
    m.cyl([-0.03, 0.03], [0.385, 0.4], [-0.03, 0.03], 'dim'), // the button
  ]
)

// ---- tables

const COFFEE_TABLE = fitting(
  {
    type: 'coffee-table',
    label: 'Coffee table',
    width: 1.0,
    depth: 0.55,
    height: 0.42,
    color: '#b98b5e',
    category: 'Living & dining',
    keywords: ['centre table', 'center table', 'tea table', 'low table', 'living room', 'hall'],
  },
  (p) => [p.rect(0.04, 0.04, 0.92, 0.47), p.rect(0.12, 0.1, 0.76, 0.35, 'light')], // the top, and the shelf seen through it
  (m) => [
    m.box([-0.5, 0.5], [0.38, 0.42], [-0.275, 0.275]), // the top
    m.box([-0.46, -0.42], [0, 0.38], [-0.235, -0.195], 'wood'), // four legs
    m.box([0.42, 0.46], [0, 0.38], [-0.235, -0.195], 'wood'),
    m.box([-0.46, -0.42], [0, 0.38], [0.195, 0.235], 'wood'),
    m.box([0.42, 0.46], [0, 0.38], [0.195, 0.235], 'wood'),
    m.box([-0.44, 0.44], [0.12, 0.14], [-0.2, 0.2], 'dim'), // the low shelf
  ]
)

const ROUND_COFFEE_TABLE = fitting(
  {
    type: 'round-coffee-table',
    label: 'Round coffee table',
    width: 0.8,
    depth: 0.8,
    height: 0.42,
    color: '#a67c52',
    category: 'Living & dining',
    keywords: ['circular table', 'centre table', 'center table', 'tea table', 'low table', 'living room'],
    round: true,
  },
  (p) => [p.circle(0.4, 0.4, 0.34), p.circle(0.4, 0.4, 0.24, 'light')],
  (m) => [
    m.cyl([-0.4, 0.4], [0.38, 0.42], [-0.4, 0.4]), // the top
    m.cyl([-0.24, -0.2], [0, 0.38], [-0.24, -0.2], 'wood'), // four legs
    m.cyl([0.2, 0.24], [0, 0.38], [-0.24, -0.2], 'wood'),
    m.cyl([-0.24, -0.2], [0, 0.38], [0.2, 0.24], 'wood'),
    m.cyl([0.2, 0.24], [0, 0.38], [0.2, 0.24], 'wood'),
    m.cyl([-0.28, 0.28], [0.12, 0.14], [-0.28, 0.28], 'dim'), // the low shelf
  ]
)

const SIDE_TABLE = fitting(
  {
    type: 'side-table',
    label: 'Side table',
    width: 0.45,
    depth: 0.45,
    height: 0.5,
    color: '#d4b483',
    category: 'Living & dining',
    keywords: ['end table', 'bedside', 'lamp stand', 'corner stand', 'stool', 'living room'],
    round: true,
  },
  (p) => [p.circle(0.225, 0.225, 0.19), p.circle(0.225, 0.225, 0.11, 'light')],
  (m) => [
    m.cyl([-0.225, 0.225], [0.46, 0.5], [-0.225, 0.225]), // the top
    m.cyl([-0.15, -0.12], [0, 0.46], [-0.15, -0.12], 'wood'), // four thin legs
    m.cyl([0.12, 0.15], [0, 0.46], [-0.15, -0.12], 'wood'),
    m.cyl([-0.15, -0.12], [0, 0.46], [0.12, 0.15], 'wood'),
    m.cyl([0.12, 0.15], [0, 0.46], [0.12, 0.15], 'wood'),
    m.cyl([-0.17, 0.17], [0.18, 0.2], [-0.17, 0.17], 'dim'), // the low shelf
  ]
)

const CONSOLE_TABLE = fitting(
  {
    type: 'console-table',
    label: 'Console table',
    width: 1.1,
    depth: 0.35,
    height: 0.8,
    color: '#a9805b',
    category: 'Living & dining',
    keywords: ['hall table', 'entryway table', 'entrance table', 'foyer', 'narrow table', 'sideboard', 'hallway'],
  },
  (p) => [p.rect(0.03, 0.03, 1.04, 0.29), p.rect(0.1, 0.07, 0.9, 0.21, 'light')],
  (m) => [
    m.box([-0.55, 0.55], [0.76, 0.8], [-0.175, 0.175]), // the top
    m.box([-0.51, -0.47], [0, 0.76], [-0.15, -0.11], 'wood'), // four legs
    m.box([0.47, 0.51], [0, 0.76], [-0.15, -0.11], 'wood'),
    m.box([-0.51, -0.47], [0, 0.76], [0.11, 0.15], 'wood'),
    m.box([0.47, 0.51], [0, 0.76], [0.11, 0.15], 'wood'),
    m.box([-0.49, 0.49], [0.2, 0.22], [-0.15, 0.15], 'dim'), // the shelf underneath
  ]
)

const ROUND_DINING_TABLE = fitting(
  {
    type: 'round-dining-table',
    label: 'Round dining table',
    width: 1.1,
    depth: 1.1,
    height: 0.75,
    color: '#c19a6b',
    category: 'Living & dining',
    keywords: ['circular table', 'round table', 'pedestal table', 'four seater', 'eating table', 'kitchen', 'dining room'],
    round: true,
  },
  (p) => [p.circle(0.55, 0.55, 0.5), p.circle(0.55, 0.55, 0.26, 'light'), p.circle(0.55, 0.55, 0.05, 'dark')], // the rim, the base seen through, the pedestal
  (m) => [
    m.cyl([-0.55, 0.55], [0.71, 0.75], [-0.55, 0.55]), // the top
    m.cyl([-0.38, 0.38], [0.66, 0.71], [-0.38, 0.38], 'dim'), // the rim underneath
    m.cyl([-0.05, 0.05], [0.05, 0.66], [-0.05, 0.05], 'wood'), // the pedestal
    m.cyl([-0.3, 0.3], [0, 0.05], [-0.3, 0.3], 'wood'), // and its foot
  ]
)

const LARGE_DINING_TABLE = fitting(
  {
    type: 'large-dining-table',
    label: 'Large dining table',
    width: 1.8,
    depth: 0.9,
    height: 0.75,
    color: '#c8a27a',
    category: 'Living & dining',
    keywords: ['six seater', 'eight seater', 'long table', 'eating table', 'family table', 'kitchen', 'dining room'],
  },
  (p) => [
    p.rect(0.04, 0.04, 1.72, 0.82), // the top
    p.rect(0.06, 0.06, 0.08, 0.08, 'dark'), // the four legs, seen through it
    p.rect(1.66, 0.06, 0.08, 0.08, 'dark'),
    p.rect(0.06, 0.76, 0.08, 0.08, 'dark'),
    p.rect(1.66, 0.76, 0.08, 0.08, 'dark'),
  ],
  (m) => [
    m.box([-0.9, 0.9], [0.71, 0.75], [-0.45, 0.45]), // the top
    m.box([-0.84, -0.78], [0, 0.71], [-0.39, -0.33], 'wood'), // four legs
    m.box([0.78, 0.84], [0, 0.71], [-0.39, -0.33], 'wood'),
    m.box([-0.84, -0.78], [0, 0.71], [0.33, 0.39], 'wood'),
    m.box([0.78, 0.84], [0, 0.71], [0.33, 0.39], 'wood'),
    m.box([-0.78, 0.78], [0.64, 0.71], [-0.37, -0.35], 'dim'), // the rails between the legs
    m.box([-0.78, 0.78], [0.64, 0.71], [0.35, 0.37], 'dim'),
    m.box([-0.82, -0.8], [0.64, 0.71], [-0.33, 0.33], 'dim'),
    m.box([0.8, 0.82], [0.64, 0.71], [-0.33, 0.33], 'dim'),
  ]
)

// ---- dining seats

const DINING_CHAIR = fitting(
  {
    type: 'dining-chair',
    label: 'Dining chair',
    width: 0.45,
    depth: 0.5,
    height: 0.85,
    color: '#c9a27a',
    category: 'Living & dining',
    keywords: ['kitchen chair', 'eating chair', 'wooden chair', 'seat', 'kursi', 'dining room'],
  },
  (p) => [p.rect(0.04, 0.02, 0.37, 0.06, 'dark'), p.rect(0.05, 0.1, 0.35, 0.37, 'light')], // the back from above, then the seat
  (m) => [
    m.box([-0.225, 0.225], [0.42, 0.46], [-0.21, 0.25]), // the seat
    m.box([-0.225, -0.185], [0, 0.42], [0.21, 0.25], 'wood'), // the front legs
    m.box([0.185, 0.225], [0, 0.42], [0.21, 0.25], 'wood'),
    m.box([-0.225, -0.185], [0, 0.85], [-0.25, -0.21], 'wood'), // the back legs, which go on up as the sides of the back
    m.box([0.185, 0.225], [0, 0.85], [-0.25, -0.21], 'wood'),
    m.box([-0.185, 0.185], [0.5, 0.8], [-0.245, -0.215], 'dim'), // the back
  ]
)

const BAR_STOOL = fitting(
  {
    type: 'bar-stool',
    label: 'Bar stool',
    width: 0.4,
    depth: 0.4,
    height: 0.75,
    color: '#c97b63',
    category: 'Living & dining',
    keywords: ['high stool', 'counter stool', 'kitchen stool', 'breakfast bar', 'tall stool', 'seat'],
    round: true,
  },
  (p) => [p.circle(0.2, 0.2, 0.17, 'light'), p.circle(0.2, 0.2, 0.1)],
  (m) => [
    m.cyl([-0.14, -0.11], [0, 0.68], [-0.14, -0.11], 'metal'), // four thin legs
    m.cyl([0.11, 0.14], [0, 0.68], [-0.14, -0.11], 'metal'),
    m.cyl([-0.14, -0.11], [0, 0.68], [0.11, 0.14], 'metal'),
    m.cyl([0.11, 0.14], [0, 0.68], [0.11, 0.14], 'metal'),
    m.box([-0.13, 0.13], [0.27, 0.3], [-0.01, 0.01], 'metal'), // two rails across, to rest the feet on
    m.box([-0.01, 0.01], [0.27, 0.3], [-0.13, 0.13], 'metal'),
    m.cyl([-0.2, 0.2], [0.68, 0.75], [-0.2, 0.2]), // the round seat
  ]
)

const BENCH = fitting(
  {
    type: 'bench',
    label: 'Bench',
    width: 1.1,
    depth: 0.35,
    height: 0.45,
    color: '#b08968',
    category: 'Living & dining',
    keywords: ['shoe bench', 'hall bench', 'entryway bench', 'seat', 'wooden bench', 'hallway'],
  },
  (p) => [p.rect(0.03, 0.03, 1.04, 0.29), p.line([0.08, 0.175, 1.02, 0.175])], // the seat, and the gap between its two boards
  (m) => [
    m.box([-0.55, 0.55], [0.41, 0.45], [-0.175, 0.175]), // the seat
    m.box([-0.5, -0.46], [0, 0.41], [-0.15, -0.11], 'wood'), // four legs
    m.box([0.46, 0.5], [0, 0.41], [-0.15, -0.11], 'wood'),
    m.box([-0.5, -0.46], [0, 0.41], [0.11, 0.15], 'wood'),
    m.box([0.46, 0.5], [0, 0.41], [0.11, 0.15], 'wood'),
    m.box([-0.48, 0.48], [0.12, 0.14], [-0.14, 0.14], 'dim'), // the shelf underneath
  ]
)

// ---- decor (rugs lie flat and can be walked over)

const RUG = fitting(
  {
    type: 'rug',
    label: 'Rug',
    width: 2.0,
    depth: 1.4,
    height: 0.02,
    color: '#a37c63',
    category: 'Pooja & decor',
    keywords: ['carpet', 'mat', 'floor mat', 'dari', 'living room', 'bedroom'],
    blocks: false,
  },
  (p) => [p.rect(0.08, 0.08, 1.84, 1.24), p.rect(0.22, 0.22, 1.56, 0.96, 'light')], // the border, and the pattern inside it
  (m) => [
    m.box([-1, 1], [0, 0.014], [-0.7, 0.7], 'dim'),
    m.box([-0.9, 0.9], [0.014, 0.017], [-0.6, 0.6]),
    m.box([-0.6, 0.6], [0.017, 0.02], [-0.35, 0.35], 'pale'),
  ]
)

const ROUND_RUG = fitting(
  {
    type: 'round-rug',
    label: 'Round rug',
    width: 1.6,
    depth: 1.6,
    height: 0.02,
    color: '#8f9e8b',
    category: 'Pooja & decor',
    keywords: ['circular carpet', 'circle rug', 'mat', 'floor mat', 'living room', 'bedroom'],
    blocks: false,
    round: true,
  },
  (p) => [p.circle(0.8, 0.8, 0.72), p.circle(0.8, 0.8, 0.42, 'light')],
  (m) => [
    m.cyl([-0.8, 0.8], [0, 0.014], [-0.8, 0.8], 'dim'),
    m.cyl([-0.72, 0.72], [0.014, 0.017], [-0.72, 0.72]),
    m.cyl([-0.42, 0.42], [0.017, 0.02], [-0.42, 0.42], 'pale'),
  ]
)

const INDOOR_PLANT = fitting(
  {
    type: 'indoor-plant',
    label: 'Indoor plant',
    width: 0.4,
    depth: 0.4,
    height: 1.2,
    color: '#5b8c4a',
    category: 'Pooja & decor',
    keywords: ['plant', 'house plant', 'potted plant', 'pot', 'greenery', 'money plant', 'gamla', 'palm', 'leaves'],
    round: true,
  },
  (p) => [p.circle(0.2, 0.2, 0.17, 'light'), p.circle(0.16, 0.17, 0.1), p.circle(0.25, 0.23, 0.09)], // the pot, and the leaves above it
  (m) => [
    m.cyl([-0.16, 0.16], [0, 0.26], [-0.16, 0.16], 'brick'), // the pot
    m.cyl([-0.2, 0.2], [0.26, 0.3], [-0.2, 0.2], 'brick'), // its rim
    m.cyl([-0.17, 0.17], [0.3, 0.31], [-0.17, 0.17], 'dark'), // the soil
    m.box([-0.05, -0.03], [0.31, 0.62], [-0.02, 0], 'dim'), // two stems
    m.box([0.04, 0.06], [0.31, 0.7], [0.02, 0.04], 'dim'),
    m.sph([-0.2, 0.2], [0.5, 0.95], [-0.2, 0.2], 'dim'), // the leaves, in thick bunches
    m.sph([-0.16, 0.16], [0.82, 1.2], [-0.16, 0.16]),
    m.sph([0.02, 0.2], [0.62, 0.95], [-0.04, 0.2], 'green'),
    m.sph([-0.2, -0.02], [0.68, 1.0], [-0.2, 0.02], 'green'),
  ]
)

const FULL_LENGTH_MIRROR = fitting(
  {
    type: 'full-length-mirror',
    label: 'Full-length mirror',
    width: 0.5,
    depth: 0.05,
    height: 1.6,
    color: '#5a4a3f',
    category: 'Pooja & decor',
    keywords: ['standing mirror', 'wall mirror', 'dressing mirror', 'long mirror', 'floor mirror', 'glass', 'aaina', 'bedroom'],
    mount: 'wall',
    elevation: 0.1,
  },
  (p) => [p.rect(0.03, 0.012, 0.44, 0.026, 'light')], // the glass
  (m) => [
    m.box([-0.25, 0.25], [0, 1.6], [-0.025, 0.02]), // the frame
    m.box([-0.22, 0.22], [0.03, 1.57], [0.02, 0.025], 'glass'), // the pale glass, on the front
  ]
)

const WALL_SHELF = fitting(
  {
    type: 'wall-shelf',
    label: 'Wall shelf',
    width: 0.8,
    depth: 0.2,
    height: 0.12, // (the board is 3 cm thick, and its brackets hang a hand below it)
    color: '#c9a27a',
    category: 'Pooja & decor',
    keywords: ['floating shelf', 'shelf', 'bracket shelf', 'display shelf', 'book shelf', 'rack', 'wall rack'],
    mount: 'wall',
    elevation: 1.4,
  },
  (p) => [
    p.rect(0.02, 0.02, 0.76, 0.16, 'light'), // the board
    p.rect(0.105, 0.02, 0.03, 0.14, 'dark'), // a bracket each side, seen through it
    p.rect(0.665, 0.02, 0.03, 0.14, 'dark'),
  ],
  (m) => [
    m.box([-0.4, 0.4], [0.09, 0.12], [-0.1, 0.1]), // the board
    m.box([-0.29, -0.27], [0, 0.09], [-0.1, -0.085], 'dark'), // a bracket each side: the plate on the wall
    m.box([-0.29, -0.27], [0.06, 0.09], [-0.1, 0.08], 'dark'), // and the arm under the board
    m.box([0.27, 0.29], [0, 0.09], [-0.1, -0.085], 'dark'),
    m.box([0.27, 0.29], [0.06, 0.09], [-0.1, 0.08], 'dark'),
  ]
)

// ---- lighting that stands on the floor

const FLOOR_LAMP = fitting(
  {
    type: 'floor-lamp',
    label: 'Floor lamp',
    width: 0.35,
    depth: 0.35,
    height: 1.6,
    color: '#e6d6b2',
    category: 'Lights, fans & AC',
    keywords: ['standing lamp', 'lamp', 'tall lamp', 'corner lamp', 'reading lamp', 'lamp stand'],
    round: true,
  },
  (p) => [p.circle(0.175, 0.175, 0.15, 'light'), p.circle(0.175, 0.175, 0.025, 'dark')], // the shade, and the pole inside it
  (m) => [
    m.cyl([-0.15, 0.15], [0, 0.03], [-0.15, 0.15], 'dark'), // the round base
    m.cyl([-0.012, 0.012], [0.03, 1.3], [-0.012, 0.012], 'metal'), // the pole
    m.cyl([-0.17, 0.17], [1.3, 1.58], [-0.17, 0.17], 'cream'), // the shade
    m.cyl([-0.012, 0.012], [1.58, 1.6], [-0.012, 0.012], 'metal'), // the top of the pole
  ]
)

export const LIVING = [
  ARMCHAIR,
  CORNER_SOFA,
  POUF,
  COFFEE_TABLE,
  ROUND_COFFEE_TABLE,
  SIDE_TABLE,
  CONSOLE_TABLE,
  ROUND_DINING_TABLE,
  LARGE_DINING_TABLE,
  DINING_CHAIR,
  BAR_STOOL,
  BENCH,
  RUG,
  ROUND_RUG,
  INDOOR_PLANT,
  FULL_LENGTH_MIRROR,
  WALL_SHELF,
  FLOOR_LAMP,
]
