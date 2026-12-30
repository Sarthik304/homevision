// Living room, dining and decor pieces.
// Pieces of the catalogue (see furniture.js for what each field means and furnitureFittings.js for how the 2D drawing and the 3D
// model are written), made in the sizes flat-pack furniture usually comes in. They are generic pieces, named for what they are:
// none is a particular maker's product, and none carries a brand name or logo.
//
// The order matters for searching (see utils/furnitureSearch.js): a name whose words are all inside another name ("Coffee table"
// inside "Round coffee table", "Rug" inside "Round rug") comes first, so typing a piece's own name finds that piece first.

import { entry, fitting } from './furnitureFittings'

// ---- seats

const ARMCHAIR = fitting(
  entry('armchair', 'Armchair', [0.8, 0.85, 0.85], '#7d9bb0', 'Living & dining',
    ['single seater', 'one seater', 'lounge chair', 'easy chair', 'recliner', 'sofa chair', 'seat', 'living room']),
  (p) => [
    p.rect(0.05, 0.04, 0.7, 0.16, 'light'), // the back, from above
    ...p.rects([0.04, 0.63], [0.2], 0.13, 0.61, 'light'), // an arm each side
    p.rect(0.19, 0.22, 0.42, 0.55), // the seat cushion
  ],
  (m) => [
    ...m.grid([[-0.37, -0.33], [0.33, 0.37]], [0, 0.12], [[-0.395, -0.355], [0.355, 0.395]], 'wood'), // four short legs
    m.box([-0.4, 0.4], [0.12, 0.3], [-0.425, 0.425], 'dim'), // the base
    m.box([-0.28, 0.28], [0.3, 0.43], [-0.2, 0.42]), // the seat cushion
    m.box([-0.4, 0.4], [0.3, 0.85], [-0.425, -0.28]), // the back
    m.box([-0.26, 0.26], [0.43, 0.8], [-0.28, -0.14], 'pale'), // the back cushion
    ...m.grid([[-0.4, -0.28], [0.28, 0.4]], [0.3, 0.6], [[-0.28, 0.425]], 'dim'), // an arm each side
  ]
)

// an L: a long seat along the back and a chaise along the right, so the front-left corner of the footprint is left open
const CORNER_SOFA = fitting(
  entry('corner-sofa', 'Corner sofa', [2.6, 1.6, 0.85], '#8d99a6', 'Living & dining',
    ['l shaped sofa', 'l shape', 'sectional', 'chaise', 'couch', 'settee', 'seating', 'living room', 'hall']),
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
  entry('pouf', 'Pouf', [0.5, 0.5, 0.4], '#d08c60', 'Living & dining',
    ['ottoman', 'footstool', 'foot stool', 'puff', 'floor seat', 'cushion seat', 'living room'], { round: true }),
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
  entry('coffee-table', 'Coffee table', [1.0, 0.55, 0.42], '#b98b5e', 'Living & dining',
    ['centre table', 'center table', 'tea table', 'low table', 'living room', 'hall']),
  (p) => [p.rect(0.04, 0.04, 0.92, 0.47), p.rect(0.12, 0.1, 0.76, 0.35, 'light')], // the top, and the shelf seen through it
  (m) => [
    m.box([-0.5, 0.5], [0.38, 0.42], [-0.275, 0.275]), // the top
    ...m.grid([[-0.46, -0.42], [0.42, 0.46]], [0, 0.38], [[-0.235, -0.195], [0.195, 0.235]], 'wood'), // four legs
    m.box([-0.44, 0.44], [0.12, 0.14], [-0.2, 0.2], 'dim'), // the low shelf
  ]
)

const ROUND_COFFEE_TABLE = fitting(
  entry('round-coffee-table', 'Round coffee table', [0.8, 0.8, 0.42], '#a67c52', 'Living & dining',
    ['circular table', 'centre table', 'center table', 'tea table', 'low table', 'living room'], { round: true }),
  (p) => [p.circle(0.4, 0.4, 0.34), p.circle(0.4, 0.4, 0.24, 'light')],
  (m) => [
    m.cyl([-0.4, 0.4], [0.38, 0.42], [-0.4, 0.4]), // the top
    ...m.grid([[-0.24, -0.2], [0.2, 0.24]], [0, 0.38], [[-0.24, -0.2], [0.2, 0.24]], 'wood', m.cyl), // four legs
    m.cyl([-0.28, 0.28], [0.12, 0.14], [-0.28, 0.28], 'dim'), // the low shelf
  ]
)

const SIDE_TABLE = fitting(
  entry('side-table', 'Side table', [0.45, 0.45, 0.5], '#d4b483', 'Living & dining',
    ['end table', 'bedside', 'lamp stand', 'corner stand', 'stool', 'living room'], { round: true }),
  (p) => [p.circle(0.225, 0.225, 0.19), p.circle(0.225, 0.225, 0.11, 'light')],
  (m) => [
    m.cyl([-0.225, 0.225], [0.46, 0.5], [-0.225, 0.225]), // the top
    ...m.grid([[-0.15, -0.12], [0.12, 0.15]], [0, 0.46], [[-0.15, -0.12], [0.12, 0.15]], 'wood', m.cyl), // four thin legs
    m.cyl([-0.17, 0.17], [0.18, 0.2], [-0.17, 0.17], 'dim'), // the low shelf
  ]
)

const CONSOLE_TABLE = fitting(
  entry('console-table', 'Console table', [1.1, 0.35, 0.8], '#a9805b', 'Living & dining',
    ['hall table', 'entryway table', 'entrance table', 'foyer', 'narrow table', 'sideboard', 'hallway']),
  (p) => [p.rect(0.03, 0.03, 1.04, 0.29), p.rect(0.1, 0.07, 0.9, 0.21, 'light')],
  (m) => [
    m.box([-0.55, 0.55], [0.76, 0.8], [-0.175, 0.175]), // the top
    ...m.grid([[-0.51, -0.47], [0.47, 0.51]], [0, 0.76], [[-0.15, -0.11], [0.11, 0.15]], 'wood'), // four legs
    m.box([-0.49, 0.49], [0.2, 0.22], [-0.15, 0.15], 'dim'), // the shelf underneath
  ]
)

const ROUND_DINING_TABLE = fitting(
  entry('round-dining-table', 'Round dining table', [1.1, 1.1, 0.75], '#c19a6b', 'Living & dining',
    ['circular table', 'round table', 'pedestal table', 'four seater', 'eating table', 'kitchen', 'dining room'], { round: true }),
  (p) => [p.circle(0.55, 0.55, 0.5), p.circle(0.55, 0.55, 0.26, 'light'), p.circle(0.55, 0.55, 0.05, 'dark')], // the rim, the base seen through, the pedestal
  (m) => [
    m.cyl([-0.55, 0.55], [0.71, 0.75], [-0.55, 0.55]), // the top
    m.cyl([-0.38, 0.38], [0.66, 0.71], [-0.38, 0.38], 'dim'), // the rim underneath
    m.cyl([-0.05, 0.05], [0.05, 0.66], [-0.05, 0.05], 'wood'), // the pedestal
    m.cyl([-0.3, 0.3], [0, 0.05], [-0.3, 0.3], 'wood'), // and its foot
  ]
)

const LARGE_DINING_TABLE = fitting(
  entry('large-dining-table', 'Large dining table', [1.8, 0.9, 0.75], '#c8a27a', 'Living & dining',
    ['six seater', 'eight seater', 'long table', 'eating table', 'family table', 'kitchen', 'dining room']),
  (p) => [
    p.rect(0.04, 0.04, 1.72, 0.82), // the top
    ...p.rects([0.06, 1.66], [0.06, 0.76], 0.08, 0.08, 'dark'), // the four legs, seen through it
  ],
  (m) => [
    m.box([-0.9, 0.9], [0.71, 0.75], [-0.45, 0.45]), // the top
    ...m.grid([[-0.84, -0.78], [0.78, 0.84]], [0, 0.71], [[-0.39, -0.33], [0.33, 0.39]], 'wood'), // four legs
    ...m.grid([[-0.78, 0.78]], [0.64, 0.71], [[-0.37, -0.35], [0.35, 0.37]], 'dim'), // the rails between the legs
    ...m.grid([[-0.82, -0.8], [0.8, 0.82]], [0.64, 0.71], [[-0.33, 0.33]], 'dim'),
  ]
)

// ---- dining seats

const DINING_CHAIR = fitting(
  entry('dining-chair', 'Dining chair', [0.45, 0.5, 0.85], '#c9a27a', 'Living & dining',
    ['kitchen chair', 'eating chair', 'wooden chair', 'seat', 'kursi', 'dining room']),
  (p) => [p.rect(0.04, 0.02, 0.37, 0.06, 'dark'), p.rect(0.05, 0.1, 0.35, 0.37, 'light')], // the back from above, then the seat
  (m) => [
    m.box([-0.225, 0.225], [0.42, 0.46], [-0.21, 0.25]), // the seat
    ...m.grid([[-0.225, -0.185], [0.185, 0.225]], [0, 0.42], [[0.21, 0.25]], 'wood'), // the front legs
    ...m.grid([[-0.225, -0.185], [0.185, 0.225]], [0, 0.85], [[-0.25, -0.21]], 'wood'), // the back legs, which go on up as the sides of the back
    m.box([-0.185, 0.185], [0.5, 0.8], [-0.245, -0.215], 'dim'), // the back
  ]
)

const BAR_STOOL = fitting(
  entry('bar-stool', 'Bar stool', [0.4, 0.4, 0.75], '#c97b63', 'Living & dining',
    ['high stool', 'counter stool', 'kitchen stool', 'breakfast bar', 'tall stool', 'seat'], { round: true }),
  (p) => [p.circle(0.2, 0.2, 0.17, 'light'), p.circle(0.2, 0.2, 0.1)],
  (m) => [
    ...m.grid([[-0.14, -0.11], [0.11, 0.14]], [0, 0.68], [[-0.14, -0.11], [0.11, 0.14]], 'metal', m.cyl), // four thin legs
    m.box([-0.13, 0.13], [0.27, 0.3], [-0.01, 0.01], 'metal'), // two rails across, to rest the feet on
    m.box([-0.01, 0.01], [0.27, 0.3], [-0.13, 0.13], 'metal'),
    m.cyl([-0.2, 0.2], [0.68, 0.75], [-0.2, 0.2]), // the round seat
  ]
)

const BENCH = fitting(
  entry('bench', 'Bench', [1.1, 0.35, 0.45], '#b08968', 'Living & dining',
    ['shoe bench', 'hall bench', 'entryway bench', 'seat', 'wooden bench', 'hallway']),
  (p) => [p.rect(0.03, 0.03, 1.04, 0.29), p.line([0.08, 0.175, 1.02, 0.175])], // the seat, and the gap between its two boards
  (m) => [
    m.box([-0.55, 0.55], [0.41, 0.45], [-0.175, 0.175]), // the seat
    ...m.grid([[-0.5, -0.46], [0.46, 0.5]], [0, 0.41], [[-0.15, -0.11], [0.11, 0.15]], 'wood'), // four legs
    m.box([-0.48, 0.48], [0.12, 0.14], [-0.14, 0.14], 'dim'), // the shelf underneath
  ]
)

// ---- decor (rugs lie flat and can be walked over)

const RUG = fitting(
  entry('rug', 'Rug', [2.0, 1.4, 0.02], '#a37c63', 'Pooja & decor',
    ['carpet', 'mat', 'floor mat', 'dari', 'living room', 'bedroom'], { blocks: false }),
  (p) => [p.rect(0.08, 0.08, 1.84, 1.24), p.rect(0.22, 0.22, 1.56, 0.96, 'light')], // the border, and the pattern inside it
  (m) => [
    m.box([-1, 1], [0, 0.014], [-0.7, 0.7], 'dim'),
    m.box([-0.9, 0.9], [0.014, 0.017], [-0.6, 0.6]),
    m.box([-0.6, 0.6], [0.017, 0.02], [-0.35, 0.35], 'pale'),
  ]
)

const ROUND_RUG = fitting(
  entry('round-rug', 'Round rug', [1.6, 1.6, 0.02], '#8f9e8b', 'Pooja & decor',
    ['circular carpet', 'circle rug', 'mat', 'floor mat', 'living room', 'bedroom'], { blocks: false, round: true }),
  (p) => [p.circle(0.8, 0.8, 0.72), p.circle(0.8, 0.8, 0.42, 'light')],
  (m) => [
    m.cyl([-0.8, 0.8], [0, 0.014], [-0.8, 0.8], 'dim'),
    m.cyl([-0.72, 0.72], [0.014, 0.017], [-0.72, 0.72]),
    m.cyl([-0.42, 0.42], [0.017, 0.02], [-0.42, 0.42], 'pale'),
  ]
)

const INDOOR_PLANT = fitting(
  entry('indoor-plant', 'Indoor plant', [0.4, 0.4, 1.2], '#5b8c4a', 'Pooja & decor',
    ['plant', 'house plant', 'potted plant', 'pot', 'greenery', 'money plant', 'gamla', 'palm', 'leaves'], { round: true }),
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
  entry('full-length-mirror', 'Full-length mirror', [0.5, 0.05, 1.6], '#5a4a3f', 'Pooja & decor',
    ['standing mirror', 'wall mirror', 'dressing mirror', 'long mirror', 'floor mirror', 'glass', 'aaina', 'bedroom'], { mount: 'wall', elevation: 0.1 }),
  (p) => [p.rect(0.03, 0.012, 0.44, 0.026, 'light')], // the glass
  (m) => [
    m.box([-0.25, 0.25], [0, 1.6], [-0.025, 0.02]), // the frame
    m.box([-0.22, 0.22], [0.03, 1.57], [0.02, 0.025], 'glass'), // the pale glass, on the front
  ]
)

const WALL_SHELF = fitting(
  // (the height is 0.12: the board is 3 cm thick, and its brackets hang a hand below it)
  entry('wall-shelf', 'Wall shelf', [0.8, 0.2, 0.12], '#c9a27a', 'Pooja & decor',
    ['floating shelf', 'shelf', 'bracket shelf', 'display shelf', 'book shelf', 'rack', 'wall rack'], { mount: 'wall', elevation: 1.4 }),
  (p) => [
    p.rect(0.02, 0.02, 0.76, 0.16, 'light'), // the board
    ...p.rects([0.105, 0.665], [0.02], 0.03, 0.14, 'dark'), // a bracket each side, seen through it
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
  entry('floor-lamp', 'Floor lamp', [0.35, 0.35, 1.6], '#e6d6b2', 'Lights, fans & AC',
    ['standing lamp', 'lamp', 'tall lamp', 'corner lamp', 'reading lamp', 'lamp stand'], { round: true }),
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
