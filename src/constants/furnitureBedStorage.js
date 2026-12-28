// Bedroom pieces and storage: beds, wardrobes, drawers, bookcases and shelving.
// Pieces of the catalogue (see furniture.js for what each field means and furnitureFittings.js for how the 2D drawing and the 3D
// model are written), made in the sizes flat-pack furniture usually comes in. They are generic pieces, named for what they are:
// none is a particular maker's product, and none carries a brand name or logo.
// Sizes are width x depth x height in metres. In the 3D models x runs across the piece, y up from the floor and z towards the front
// (the side a drawer, a door or a sleeper's feet face); the back, and a bed's headboard, is at -z. In the 2D drawings the top is the back.

import { fitting } from './furnitureFittings'

// ---- beds

// a bed with a headboard at the back, a frame with a low footboard, a mattress, a cover over its lower part and one or two pillows
function bed({ type, label, width: W, depth: D, height: H, color, keywords, pillows, blanket, mattress }) {
  const hx = W / 2
  const back = -D / 2
  const front = D / 2
  const pillowWidth = pillows === 1 ? 0.55 : Math.min(0.7, W / 2 - 0.12)
  const pillowMiddles = pillows === 1 ? [0] : [-W / 4, W / 4]
  return fitting(
    { type, label, width: W, depth: D, height: H, color, category: 'Bedroom', keywords },
    (p) => [
      p.rect(0, 0, W, 0.06, 'dark'), // the headboard
      p.rect(0.04, 0.06, W - 0.08, D - 0.1), // the mattress
      ...pillowMiddles.map((x) => p.rect(W / 2 + x - pillowWidth / 2, 0.1, pillowWidth, 0.4, 'light')),
      p.line([0.035, D / 2 - 0.05, W - 0.035, D / 2 - 0.05]), // where the cover starts
    ],
    (m) => [
      m.box([-hx, hx], [0.16, H], [back, back + 0.06]), // the headboard
      m.box([-hx, hx], [0.16, 0.3], [back + 0.06, front]), // the frame
      m.box([-hx, hx], [0.3, 0.44], [front - 0.04, front]), // the low footboard
      m.box([-hx + 0.04, hx - 0.04], [0.3, 0.55], [back + 0.06, front - 0.04], mattress),
      m.box([-hx + 0.03, hx - 0.03], [0.3, 0.58], [-0.05, front - 0.05], blanket), // the cover, hanging over the sides
      ...pillowMiddles.map((x) => m.box([x - pillowWidth / 2, x + pillowWidth / 2], [0.55, 0.64], [back + 0.1, back + 0.5], 'white')),
      m.box([-hx, -hx + 0.06], [0, 0.16], [back, back + 0.06], 'dark'), // four legs
      m.box([hx - 0.06, hx], [0, 0.16], [back, back + 0.06], 'dark'),
      m.box([-hx, -hx + 0.06], [0, 0.3], [front - 0.06, front], 'dark'),
      m.box([hx - 0.06, hx], [0, 0.3], [front - 0.06, front], 'dark'),
    ]
  )
}

const SINGLE_BED = bed({
  type: 'single-bed',
  label: 'Single bed',
  width: 0.95,
  depth: 2.05,
  height: 0.9,
  color: '#d8b88a',
  keywords: ['palang', 'twin bed', 'kids bed', 'guest bed', 'narrow bed', 'mattress', 'bedroom'],
  pillows: 1,
  blanket: 'blue',
  mattress: 'cream',
})

const DOUBLE_BED = bed({
  type: 'double-bed',
  label: 'Double bed',
  width: 1.5,
  depth: 2.05,
  height: 0.95,
  color: '#8a6a4a',
  keywords: ['palang', 'queen bed', 'master bed', 'couple bed', 'mattress', 'bedroom'],
  pillows: 2,
  blanket: 'green',
  mattress: 'white',
})

const KING_BED = bed({
  type: 'king-bed',
  label: 'King bed',
  width: 1.8,
  depth: 2.1,
  height: 0.95,
  color: '#6d7078',
  keywords: ['palang', 'large bed', 'master bed', 'super king', 'mattress', 'bedroom'],
  pillows: 2,
  blanket: 'metal',
  mattress: 'white',
})

// four posts, a bunk above a bunk, a guard board along the top one and a ladder at the foot end
const BUNK_BED = fitting(
  {
    type: 'bunk-bed',
    label: 'Bunk bed',
    width: 0.97,
    depth: 2.07,
    height: 1.7,
    color: '#d4a373',
    category: 'Bedroom',
    keywords: ['bunk', 'bunks', 'kids bed', 'children', 'two level', 'ladder', 'sleepover', 'bedroom'],
  },
  (p) => [
    p.rect(0.07, 0.07, 0.83, 1.93), // the mattress
    p.rect(0, 0, 0.06, 0.06, 'dark'), // the four posts
    p.rect(0.91, 0, 0.06, 0.06, 'dark'),
    p.rect(0, 2.01, 0.06, 0.06, 'dark'),
    p.rect(0.91, 2.01, 0.06, 0.06, 'dark'),
    p.rect(0.31, 2.02, 0.35, 0.04, 'dark'), // the ladder
  ],
  (m) => [
    m.box([-0.485, -0.425], [0, 1.7], [-1.035, -0.975]), // the four posts
    m.box([0.425, 0.485], [0, 1.7], [-1.035, -0.975]),
    m.box([-0.485, -0.425], [0, 1.7], [0.975, 1.035]),
    m.box([0.425, 0.485], [0, 1.7], [0.975, 1.035]),
    m.box([-0.425, 0.425], [0.28, 0.32], [-0.975, 0.975], 'dim'), // the lower bunk's base and mattress
    m.box([-0.425, 0.425], [0.32, 0.5], [-0.975, 0.975], 'cream'),
    m.box([-0.425, 0.425], [1.0, 1.04], [-0.975, 0.975], 'dim'), // the top bunk's
    m.box([-0.425, 0.425], [1.04, 1.22], [-0.975, 0.975], 'cream'),
    m.box([-0.47, -0.44], [1.3, 1.6], [-0.975, 0.975]), // a guard board along each side of the top bunk
    m.box([0.44, 0.47], [1.3, 1.6], [-0.975, 0.975]),
    m.box([-0.19, -0.16], [0, 1.35], [1.0, 1.03], 'dim'), // the ladder at the foot end: two uprights and two rungs
    m.box([0.16, 0.19], [0, 1.35], [1.0, 1.03], 'dim'),
    m.box([-0.16, 0.16], [0.34, 0.37], [1.0, 1.03], 'dim'),
    m.box([-0.16, 0.16], [0.68, 0.71], [1.0, 1.03], 'dim'),
  ]
)

// a baby cot: posts, a mattress, a rail round the top and a few thin bars
const COT = fitting(
  {
    type: 'cot',
    label: 'Cot',
    width: 0.7,
    depth: 1.3,
    height: 0.95,
    color: '#f1ece1',
    category: 'Bedroom',
    keywords: ['baby cot', 'crib', 'cradle', 'baby bed', 'nursery', 'infant', 'palna', 'jhula'],
  },
  (p) => [
    p.rect(0.02, 0.02, 0.66, 1.26), // the rails round the top
    p.rect(0.07, 0.07, 0.56, 1.16, 'light'), // the mattress
    p.line([0.04, 0.35, 0.04, 0.95]), // the bars along each side
    p.line([0.66, 0.35, 0.66, 0.95]),
  ],
  (m) => [
    m.box([-0.35, -0.31], [0, 0.95], [-0.65, -0.61]), // four corner posts
    m.box([0.31, 0.35], [0, 0.95], [-0.65, -0.61]),
    m.box([-0.35, -0.31], [0, 0.95], [0.61, 0.65]),
    m.box([0.31, 0.35], [0, 0.95], [0.61, 0.65]),
    m.box([-0.31, 0.31], [0.28, 0.4], [-0.61, 0.61], 'white'), // the mattress
    m.box([-0.35, -0.31], [0.87, 0.93], [-0.61, 0.61]), // a rail along each side, and across each end
    m.box([0.31, 0.35], [0.87, 0.93], [-0.61, 0.61]),
    m.box([-0.31, 0.31], [0.87, 0.93], [-0.65, -0.61]),
    m.box([-0.31, 0.31], [0.87, 0.93], [0.61, 0.65]),
    m.box([-0.34, -0.32], [0.4, 0.87], [-0.25, -0.23], 'dim'), // the bars: two in each side, one across the foot
    m.box([-0.34, -0.32], [0.4, 0.87], [0.23, 0.25], 'dim'),
    m.box([0.32, 0.34], [0.4, 0.87], [-0.25, -0.23], 'dim'),
    m.box([0.32, 0.34], [0.4, 0.87], [0.23, 0.25], 'dim'),
    m.box([-0.01, 0.01], [0.4, 0.87], [0.63, 0.65], 'dim'),
  ]
)

// ---- bedroom storage

const BEDSIDE_TABLE = fitting(
  {
    type: 'bedside-table',
    label: 'Bedside table',
    width: 0.4,
    depth: 0.4,
    height: 0.5,
    color: '#c9a77c',
    category: 'Bedroom',
    keywords: ['night table', 'nightstand', 'night stand', 'bed side', 'lamp table', 'drawer', 'bedroom'],
  },
  (p) => [p.rect(0.03, 0.03, 0.34, 0.34, 'light'), p.line([0.05, 0.36, 0.35, 0.36])],
  (m) => [
    m.box([-0.2, 0.2], [0.46, 0.5], [-0.2, 0.2], 'pale'), // the top
    m.box([-0.18, 0.18], [0.2, 0.46], [-0.18, 0.17], 'dim'),
    m.box([-0.16, 0.16], [0.31, 0.44], [0.17, 0.19]), // two drawer fronts, each with a knob
    m.box([-0.16, 0.16], [0.22, 0.3], [0.17, 0.19]),
    m.cyl([-0.02, 0.02], [0.365, 0.405], [0.19, 0.2], 'metal', 'z'),
    m.cyl([-0.02, 0.02], [0.24, 0.28], [0.19, 0.2], 'metal', 'z'),
    m.box([-0.18, -0.14], [0, 0.2], [-0.18, -0.14], 'wood'), // four short legs
    m.box([0.14, 0.18], [0, 0.2], [-0.18, -0.14], 'wood'),
    m.box([-0.18, -0.14], [0, 0.2], [0.13, 0.17], 'wood'),
    m.box([0.14, 0.18], [0, 0.2], [0.13, 0.17], 'wood'),
  ]
)

const CHEST_OF_DRAWERS = (() => {
  const row = (i) => [0.12 + i * 0.178, 0.12 + i * 0.178 + 0.166]
  const rows = [0, 1, 2, 3, 4]
  return fitting(
    {
      type: 'chest-of-drawers',
      label: 'Chest of drawers',
      width: 0.8,
      depth: 0.45,
      height: 1.05,
      color: '#d9c7a8',
      category: 'Bedroom',
      keywords: ['drawers', 'dresser', 'tallboy', 'chest', 'clothes storage', 'storage', 'bedroom'],
    },
    (p) => [p.rect(0.03, 0.03, 0.74, 0.39, 'light'), p.line([0.03, 0.4, 0.77, 0.4])],
    (m) => [
      m.box([-0.37, 0.37], [0, 0.1], [-0.2, 0.17], 'dim'), // the base
      m.box([-0.4, 0.4], [0.1, 1.01], [-0.225, 0.19], 'dim'),
      m.box([-0.4, 0.4], [1.01, 1.05], [-0.225, 0.225], 'pale'), // the top
      ...rows.map((i) => m.box([-0.38, 0.38], row(i), [0.19, 0.22])), // five drawer fronts
      ...rows.map((i) => m.box([-0.06, 0.06], [row(i)[0] + 0.076, row(i)[0] + 0.09], [0.22, 0.225], 'metal')), // and their handles
    ]
  )
})()

// a table top with a drawer, and a mirror standing at the back: the table top is at 0.75 m, the mirror rises above it
const DRESSING_TABLE = fitting(
  {
    type: 'dressing-table',
    label: 'Dressing table',
    width: 1.0,
    depth: 0.45,
    height: 1.5,
    color: '#ece6da',
    category: 'Bedroom',
    keywords: ['vanity', 'makeup table', 'make up', 'dresser', 'mirror', 'dressing mirror', 'bedroom'],
  },
  (p) => [
    p.rect(0.02, 0.02, 0.96, 0.41, 'light'), // the top
    p.rect(0.2, 0.02, 0.6, 0.04, 'dark'), // the mirror standing at the back
    p.circle(0.18, 0.28, 0.06), // something on the table
  ],
  (m) => [
    m.box([-0.5, 0.5], [0.72, 0.75], [-0.225, 0.225]), // the top
    m.box([-0.25, 0.25], [0.58, 0.72], [-0.2, 0.18], 'dim'),
    m.box([-0.24, 0.24], [0.6, 0.7], [0.18, 0.2], 'pale'), // the drawer
    m.cyl([-0.015, 0.015], [0.63, 0.67], [0.2, 0.21], 'metal', 'z'),
    m.box([-0.47, -0.43], [0, 0.72], [-0.2, -0.16], 'wood'), // four legs
    m.box([0.43, 0.47], [0, 0.72], [-0.2, -0.16], 'wood'),
    m.box([-0.47, -0.43], [0, 0.72], [0.16, 0.2], 'wood'),
    m.box([0.43, 0.47], [0, 0.72], [0.16, 0.2], 'wood'),
    m.box([-0.3, 0.3], [0.78, 1.5], [-0.22, -0.195], 'wood'), // the mirror and its frame
    m.box([-0.27, 0.27], [0.81, 1.47], [-0.195, -0.18], 'glass'),
  ]
)

// two doors sliding side by side, with a gap line between them and a mirror on one
const SLIDING_WARDROBE = fitting(
  {
    type: 'sliding-wardrobe',
    label: 'Sliding-door wardrobe',
    width: 2.0,
    depth: 0.62,
    height: 2.3,
    color: '#d9d3c7',
    category: 'Bedroom',
    keywords: ['sliding wardrobe', 'sliding door', 'closet', 'built in', 'big cupboard', 'two door', 'bedroom'],
  },
  (p) => [
    p.rect(0.02, 0.02, 1.96, 0.58, 'light'), // the top
    p.line([0.03, 0.55, 1.97, 0.55]), // the doors, sliding in front
    p.rect(0.98, 0.5, 0.04, 0.1, 'dark'), // the gap where they meet
  ],
  (m) => [
    m.box([-0.97, 0.97], [0, 0.08], [-0.29, 0.25], 'dark'), // the base
    m.box([-1, 1], [0.08, 2.3], [-0.31, 0.27], 'dim'),
    m.box([-0.012, 0.012], [0.1, 2.28], [0.27, 0.28], 'dark'), // the gap between the doors
    m.box([-0.995, -0.006], [0.1, 2.28], [0.275, 0.298]), // the two doors
    m.box([0.006, 0.995], [0.1, 2.28], [0.275, 0.298]),
    m.box([0.1, 0.9], [0.3, 2.1], [0.298, 0.306], 'glass'), // a mirror on one
    m.box([-0.05, -0.035], [0.95, 1.35], [0.298, 0.308], 'metal'), // a handle on each, at the gap
    m.box([0.035, 0.05], [0.95, 1.35], [0.298, 0.308], 'metal'),
  ]
)

// an open rail on two uprights, with a few clothes hanging and a shelf at the bottom
const CLOTHES_RAIL = fitting(
  {
    type: 'clothes-rail',
    label: 'Clothes rail',
    width: 1.0,
    depth: 0.5,
    height: 1.7,
    color: '#3d3d42',
    category: 'Bedroom',
    keywords: ['garment rail', 'hanging rail', 'clothes stand', 'coat rack', 'hanger', 'open closet', 'dressing', 'bedroom'],
  },
  (p) => [
    p.rect(0, 0.03, 0.04, 0.44, 'dark'), // the two feet
    p.rect(0.96, 0.03, 0.04, 0.44, 'dark'),
    p.line([0.04, 0.25, 0.96, 0.25]), // the rail
    p.rect(0.2, 0.11, 0.1, 0.28, 'light'), // clothes hanging on it
    p.rect(0.45, 0.11, 0.1, 0.28, 'light'),
    p.rect(0.7, 0.11, 0.1, 0.28, 'light'),
  ],
  (m) => [
    m.box([-0.5, -0.46], [0, 0.03], [-0.22, 0.22]), // a foot and an upright each side
    m.box([0.46, 0.5], [0, 0.03], [-0.22, 0.22]),
    m.box([-0.5, -0.46], [0.03, 1.7], [-0.02, 0.02]),
    m.box([0.46, 0.5], [0.03, 1.7], [-0.02, 0.02]),
    m.box([-0.46, 0.46], [1.62, 1.65], [-0.015, 0.015], 'metal'), // the rail
    m.box([-0.46, 0.46], [0.2, 0.23], [-0.2, 0.2], 'wood'), // the shelf at the bottom
    m.box([-0.4, -0.31], [0.8, 1.6], [-0.14, 0.14], 'blue'), // clothes, seen from the side
    m.box([-0.27, -0.18], [0.7, 1.6], [-0.14, 0.14], 'cream'),
    m.box([-0.14, -0.05], [1.0, 1.6], [-0.14, 0.14], 'red'),
    m.box([-0.01, 0.08], [0.9, 1.6], [-0.14, 0.14], 'pale'),
    m.box([0.12, 0.23], [0.85, 1.6], [-0.14, 0.14], 'green'),
  ]
)

const STORAGE_BENCH = fitting(
  {
    type: 'storage-bench',
    label: 'Storage bench',
    width: 1.0,
    depth: 0.4,
    height: 0.45,
    color: '#b08968',
    category: 'Bedroom',
    keywords: ['bench', 'blanket box', 'bed end bench', 'trunk', 'hallway bench', 'storage seat', 'seat', 'bedroom'],
  },
  (p) => [p.rect(0.03, 0.03, 0.94, 0.34, 'light'), p.line([0.05, 0.08, 0.95, 0.08])], // the lid, and where it hinges
  (m) => [
    m.box([-0.48, -0.44], [0, 0.06], [-0.17, -0.13], 'dark'), // four short feet
    m.box([0.44, 0.48], [0, 0.06], [-0.17, -0.13], 'dark'),
    m.box([-0.48, -0.44], [0, 0.06], [0.13, 0.17], 'dark'),
    m.box([0.44, 0.48], [0, 0.06], [0.13, 0.17], 'dark'),
    m.box([-0.48, 0.48], [0.06, 0.4], [-0.18, 0.18]),
    m.box([-0.44, 0.44], [0.1, 0.34], [0.18, 0.195], 'dim'), // the front panel
    m.box([-0.05, 0.05], [0.3, 0.32], [0.195, 0.2], 'metal'), // a pull for the lid
    m.box([-0.5, 0.5], [0.4, 0.45], [-0.2, 0.2], 'cream'), // the cushioned lid
  ]
)

// a low unit for the playroom: two rows of three open bins in red, blue and green
const TOY_BOX = fitting(
  {
    type: 'toy-box',
    label: 'Toy storage',
    width: 1.0,
    depth: 0.35,
    height: 0.65,
    color: '#f0e6d2',
    category: 'Bedroom',
    keywords: ['toys', 'toy box', 'toy chest', 'kids storage', 'nursery', 'play room', 'children', 'bins', 'kids room'],
  },
  (p) => [p.rect(0.03, 0.03, 0.94, 0.29, 'light'), p.line([0.34, 0.06, 0.34, 0.3]), p.line([0.66, 0.06, 0.66, 0.3])],
  (m) => [
    m.box([-0.5, -0.48], [0, 0.65], [-0.175, 0.175]), // the two sides
    m.box([0.48, 0.5], [0, 0.65], [-0.175, 0.175]),
    m.box([-0.48, 0.48], [0, 0.04], [-0.175, 0.175]),
    m.box([-0.48, 0.48], [0.3, 0.33], [-0.175, 0.175]), // the shelf between the two rows
    m.box([-0.5, 0.5], [0.6, 0.65], [-0.175, 0.175]),
    m.box([-0.48, 0.48], [0.04, 0.6], [-0.175, -0.16], 'dim'), // the back
    m.box([-0.465, -0.165], [0.05, 0.28], [-0.14, 0.16], 'red'), // the bins
    m.box([-0.15, 0.15], [0.05, 0.28], [-0.14, 0.16], 'blue'),
    m.box([0.165, 0.465], [0.05, 0.28], [-0.14, 0.16], 'green'),
    m.box([-0.465, -0.165], [0.35, 0.58], [-0.14, 0.16], 'green'),
    m.box([-0.15, 0.15], [0.35, 0.58], [-0.14, 0.16], 'red'),
    m.box([0.165, 0.465], [0.35, 0.58], [-0.14, 0.16], 'blue'),
  ]
)

// ---- storage and shelves

// sides, a thin back, five shelves and a top; a few rows of books on some
const TALL_BOOKCASE = fitting(
  {
    type: 'tall-bookcase',
    label: 'Tall bookcase',
    width: 0.8,
    depth: 0.28,
    height: 2.0,
    color: '#a47551',
    category: 'Storage & shelves',
    keywords: ['bookshelf', 'book shelf', 'books', 'library', 'shelves', 'rack', 'study'],
  },
  (p) => [p.rect(0.02, 0.02, 0.76, 0.24, 'light'), p.rect(0.02, 0.02, 0.76, 0.02, 'dark')],
  (m) => [
    m.box([-0.4, -0.38], [0, 2.0], [-0.14, 0.14]), // the two sides
    m.box([0.38, 0.4], [0, 2.0], [-0.14, 0.14]),
    m.box([-0.38, 0.38], [0.05, 1.97], [-0.14, -0.125], 'dim'), // the back
    m.box([-0.4, 0.4], [1.97, 2.0], [-0.14, 0.14], 'pale'), // the top
    m.box([-0.38, 0.38], [0.08, 0.11], [-0.125, 0.14], 'pale'), // five shelves
    m.box([-0.38, 0.38], [0.5, 0.53], [-0.125, 0.14], 'pale'),
    m.box([-0.38, 0.38], [0.92, 0.95], [-0.125, 0.14], 'pale'),
    m.box([-0.38, 0.38], [1.34, 1.37], [-0.125, 0.14], 'pale'),
    m.box([-0.38, 0.38], [1.76, 1.79], [-0.125, 0.14], 'pale'),
    m.box([-0.33, -0.17], [0.11, 0.4], [-0.1, 0.1], 'red'), // books
    m.box([0.05, 0.3], [0.53, 0.8], [-0.1, 0.1], 'blue'),
    m.box([-0.3, -0.05], [0.95, 1.2], [-0.1, 0.1], 'green'),
    m.box([0.1, 0.33], [1.37, 1.62], [-0.1, 0.1], 'dark'),
  ]
)

const LOW_BOOKCASE = fitting(
  {
    type: 'low-bookcase',
    label: 'Low bookcase',
    width: 0.8,
    depth: 0.28,
    height: 1.05,
    color: '#b58863',
    category: 'Storage & shelves',
    keywords: ['bookshelf', 'book shelf', 'books', 'low shelf', 'shelves', 'rack', 'study'],
  },
  (p) => [p.rect(0.02, 0.02, 0.76, 0.24, 'light'), p.rect(0.02, 0.02, 0.76, 0.02, 'dark')],
  (m) => [
    m.box([-0.4, -0.38], [0, 1.05], [-0.14, 0.14]),
    m.box([0.38, 0.4], [0, 1.05], [-0.14, 0.14]),
    m.box([-0.38, 0.38], [0.04, 1.02], [-0.14, -0.125], 'dim'),
    m.box([-0.4, 0.4], [1.02, 1.05], [-0.14, 0.14], 'pale'),
    m.box([-0.38, 0.38], [0.06, 0.09], [-0.125, 0.14], 'pale'), // three shelves
    m.box([-0.38, 0.38], [0.4, 0.43], [-0.125, 0.14], 'pale'),
    m.box([-0.38, 0.38], [0.72, 0.75], [-0.125, 0.14], 'pale'),
    m.box([-0.33, -0.12], [0.09, 0.36], [-0.1, 0.1], 'red'), // books
    m.box([0.0, 0.28], [0.43, 0.7], [-0.1, 0.1], 'blue'),
    m.box([-0.3, -0.1], [0.75, 1.0], [-0.1, 0.1], 'green'),
  ]
)

// a grid of open cubes, two across and four high, with a few fabric boxes in some of them
const CUBE_SHELF = (() => {
  const level = (i) => i * 0.3625 // where each of the five horizontal boards starts (2 cm thick)
  const bin = (x, row, colour) => ({ x, row, colour })
  const bins = [bin(-0.1875, 0, 'blue'), bin(0.1875, 1, 'red'), bin(-0.1875, 2, 'cream'), bin(0.1875, 3, 'green')]
  return fitting(
    {
      type: 'cube-shelf',
      label: 'Cube shelf',
      width: 0.77,
      depth: 0.39,
      height: 1.47,
      color: '#f2efe9',
      category: 'Storage & shelves',
      keywords: ['cubes', 'cubby', 'storage cubes', 'square shelf', 'bookshelf', 'shelves', 'toys', 'kids room'],
    },
    (p) => [p.rect(0.02, 0.02, 0.73, 0.35, 'light'), p.line([0.385, 0.02, 0.385, 0.37]), p.rect(0.02, 0.02, 0.73, 0.02, 'dark')],
    (m) => [
      m.box([-0.385, -0.365], [0, 1.47], [-0.195, 0.195]), // the two sides and the board between the columns
      m.box([-0.01, 0.01], [0, 1.47], [-0.195, 0.195]),
      m.box([0.365, 0.385], [0, 1.47], [-0.195, 0.195]),
      m.box([-0.365, 0.365], [0.02, 1.45], [-0.195, -0.18], 'dim'), // the back
      ...[0, 1, 2, 3, 4].map((i) => m.box([-0.385, 0.385], [level(i), level(i) + 0.02], [-0.195, 0.195])), // the five horizontal boards
      ...bins.map(({ x, row, colour }) => m.box([x - 0.14, x + 0.14], [level(row) + 0.02, level(row) + 0.27], [-0.17, 0.17], colour)),
    ]
  )
})()

// a low cabinet on legs: four doors, each with a handle
const SIDEBOARD = (() => {
  const doors = [0, 1, 2, 3].map((i) => [-0.78 + 0.39 * i + 0.004, -0.78 + 0.39 * i + 0.386])
  const handleAt = [doors[0][1] - 0.035, doors[1][0] + 0.035, doors[2][1] - 0.035, doors[3][0] + 0.035]
  return fitting(
    {
      type: 'sideboard',
      label: 'Sideboard',
      width: 1.6,
      depth: 0.4,
      height: 0.8,
      color: '#c9b79c',
      category: 'Storage & shelves',
      keywords: ['buffet', 'credenza', 'console', 'cabinet', 'crockery', 'dining storage', 'hall', 'storage'],
    },
    (p) => [p.rect(0.02, 0.02, 1.56, 0.36, 'light'), p.line([0.41, 0.3, 0.41, 0.38]), p.line([0.8, 0.3, 0.8, 0.38]), p.line([1.19, 0.3, 1.19, 0.38])],
    (m) => [
      m.box([-0.76, -0.72], [0, 0.15], [-0.17, -0.13], 'wood'), // four legs
      m.box([0.72, 0.76], [0, 0.15], [-0.17, -0.13], 'wood'),
      m.box([-0.76, -0.72], [0, 0.15], [0.13, 0.17], 'wood'),
      m.box([0.72, 0.76], [0, 0.15], [0.13, 0.17], 'wood'),
      m.box([-0.78, 0.78], [0.15, 0.78], [-0.2, 0.18], 'dim'),
      m.box([-0.8, 0.8], [0.78, 0.8], [-0.2, 0.2], 'pale'), // the top
      ...doors.map((x) => m.box(x, [0.17, 0.76], [0.18, 0.2])), // four doors
      ...handleAt.map((x) => m.box([x - 0.006, x + 0.006], [0.4, 0.6], [0.2, 0.205], 'dark')), // and a handle on each
    ]
  )
})()

// a tall frame: lower doors, and above them glass shelves seen through the front (a thin bar down the middle)
const DISPLAY_CABINET = fitting(
  {
    type: 'display-cabinet',
    label: 'Display cabinet',
    width: 0.8,
    depth: 0.4,
    height: 1.8,
    color: '#5b4636',
    category: 'Storage & shelves',
    keywords: ['glass cabinet', 'showcase', 'china cabinet', 'crockery unit', 'curio', 'vitrine', 'trophy', 'cabinet'],
  },
  (p) => [p.rect(0.02, 0.02, 0.76, 0.36, 'light'), p.line([0.4, 0.2, 0.4, 0.38]), p.rect(0.05, 0.3, 0.7, 0.06, 'light')],
  (m) => [
    m.box([-0.38, 0.38], [0, 0.1], [-0.18, 0.16], 'dark'), // the base
    m.box([-0.4, -0.38], [0.1, 1.8], [-0.2, 0.18]), // the two sides
    m.box([0.38, 0.4], [0.1, 1.8], [-0.2, 0.18]),
    m.box([-0.38, 0.38], [0.1, 1.78], [-0.2, -0.18], 'dim'), // the back
    m.box([-0.4, 0.4], [1.78, 1.8], [-0.2, 0.2]), // the top
    m.box([-0.38, -0.004], [0.12, 0.68], [0.18, 0.2]), // two solid doors below
    m.box([0.004, 0.38], [0.12, 0.68], [0.18, 0.2]),
    m.box([-0.02, 0.02], [0.3, 0.5], [0.2, 0.205], 'metal'), // their handles, at the gap
    m.box([-0.38, 0.38], [0.7, 0.72], [-0.17, 0.17], 'glass'), // glass shelves behind the glass front
    m.box([-0.38, 0.38], [1.04, 1.06], [-0.17, 0.17], 'glass'),
    m.box([-0.38, 0.38], [1.38, 1.4], [-0.17, 0.17], 'glass'),
    m.box([-0.012, 0.012], [0.72, 1.78], [0.18, 0.2]), // the bar between the two glass doors
    m.cyl([-0.22, -0.1], [0.72, 0.96], [-0.1, 0.1], 'gold'), // a vase
    m.cyl([0.08, 0.28], [1.06, 1.14], [-0.1, 0.1], 'cream'), // a bowl
  ]
)

// a narrow cabinet with flaps that tip down, drawn as a stack of front panels
const SHOE_CABINET = (() => {
  const flaps = [0, 1, 2].map((i) => [0.12 + i * 0.32, 0.12 + i * 0.32 + 0.3])
  return fitting(
    {
      type: 'shoe-cabinet',
      label: 'Shoe cabinet',
      width: 0.8,
      depth: 0.3,
      height: 1.1,
      color: '#e4dccf',
      category: 'Storage & shelves',
      keywords: ['shoe rack', 'shoes', 'shoe storage', 'shoe stand', 'footwear', 'entrance', 'hallway', 'rack'],
    },
    (p) => [p.rect(0.02, 0.02, 0.76, 0.26, 'light'), p.rect(0.04, 0.22, 0.72, 0.05, 'dark')],
    (m) => [
      m.box([-0.38, 0.38], [0, 0.1], [-0.13, 0.1], 'dark'), // the base
      m.box([-0.4, 0.4], [0.1, 1.08], [-0.15, 0.12], 'dim'),
      m.box([-0.4, 0.4], [1.08, 1.1], [-0.15, 0.15], 'pale'), // the top
      ...flaps.map(([bottom, top]) => m.box([-0.38, 0.38], [bottom, top], [0.12, 0.15])), // three flaps
      ...flaps.map(([, top]) => m.box([-0.3, 0.3], [top - 0.05, top - 0.03], [0.15, 0.155], 'dark')), // and the grip along the top of each
    ]
  )
})()

// four metal posts and four wooden shelves, with a few things on them
const OPEN_SHELVING = fitting(
  {
    type: 'open-shelving',
    label: 'Open shelving',
    width: 0.9,
    depth: 0.4,
    height: 1.8,
    color: '#c19a6b',
    category: 'Storage & shelves',
    keywords: ['shelf', 'shelves', 'shelving unit', 'storage rack', 'metal shelf', 'utility', 'garage shelf', 'rack'],
  },
  (p) => [
    p.rect(0.02, 0.02, 0.86, 0.36, 'light'),
    p.circle(0.035, 0.035, 0.015, 'dark'), // the four posts
    p.circle(0.865, 0.035, 0.015, 'dark'),
    p.circle(0.035, 0.365, 0.015, 'dark'),
    p.circle(0.865, 0.365, 0.015, 'dark'),
  ],
  (m) => [
    m.box([-0.43, -0.4], [0, 1.8], [-0.18, -0.15], 'metal'), // four posts
    m.box([0.4, 0.43], [0, 1.8], [-0.18, -0.15], 'metal'),
    m.box([-0.43, -0.4], [0, 1.8], [0.15, 0.18], 'metal'),
    m.box([0.4, 0.43], [0, 1.8], [0.15, 0.18], 'metal'),
    m.box([-0.45, 0.45], [0.1, 0.13], [-0.2, 0.2]), // four shelves
    m.box([-0.45, 0.45], [0.6, 0.63], [-0.2, 0.2]),
    m.box([-0.45, 0.45], [1.1, 1.13], [-0.2, 0.2]),
    m.box([-0.45, 0.45], [1.6, 1.63], [-0.2, 0.2]),
    m.box([0.05, 0.35], [0.13, 0.4], [-0.12, 0.12], 'blue'), // a box, another box and a plant
    m.box([-0.35, -0.05], [0.63, 0.88], [-0.12, 0.12], 'cream'),
    m.sph([0.15, 0.35], [1.13, 1.33], [-0.1, 0.1], 'green'),
  ]
)

export const BED_STORAGE = [
  SINGLE_BED,
  DOUBLE_BED,
  KING_BED,
  BUNK_BED,
  COT,
  BEDSIDE_TABLE,
  CHEST_OF_DRAWERS,
  DRESSING_TABLE,
  SLIDING_WARDROBE,
  CLOTHES_RAIL,
  STORAGE_BENCH,
  TOY_BOX,
  TALL_BOOKCASE,
  LOW_BOOKCASE,
  CUBE_SHELF,
  SIDEBOARD,
  DISPLAY_CABINET,
  SHOE_CABINET,
  OPEN_SHELVING,
]
