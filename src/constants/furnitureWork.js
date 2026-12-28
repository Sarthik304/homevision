// Flat-pack style pieces for the study, the kitchen, the utility room and the bathroom: generic pieces in the sizes such furniture
// usually comes in (a 60 cm kitchen cabinet, a 1.7 m bath), each written in real metres with its 2D drawing and 3D model beside it.
// What the entry fields mean is in furniture.js; the `fitting` helper and its `p.` (2D) and `m.` (3D) shapes are in furnitureFittings.js.
// Fronts (drawers, doors, the open side of a bath) face +z, towards the front; the kitchen island is the one exception, with its
// worktop overhanging at +z (for stools) and its cupboard doors on the other side.

import { fitting } from './furnitureFittings'

// ---- study and office

const DESK = fitting(
  {
    type: 'desk',
    label: 'Desk',
    width: 1.4,
    depth: 0.65,
    height: 0.75,
    color: '#c8a26b',
    category: 'Study & office',
    keywords: ['study table', 'writing desk', 'work desk', 'homework', 'study', 'office', 'laptop'],
  },
  (p) => [
    p.rect(1.02, 0.04, 0.34, 0.57, 'light'), // the drawer unit on the right, from above
    p.rect(1.1, 0.57, 0.18, 0.03, 'dark'), // a drawer pull
    p.line([0.03, 0.06, 1.02, 0.06]), // the panel at the back of the knee space
  ],
  (m) => [
    m.box([-0.7, 0.7], [0.72, 0.75], [-0.325, 0.325]), // the top
    m.box([-0.68, -0.655], [0, 0.72], [-0.3, 0.3], 'dim'), // the side panel on the left
    m.box([-0.655, 0.3], [0.36, 0.7], [-0.29, -0.27], 'dim'), // the panel at the back of the knee space
    m.box([0.3, 0.68], [0, 0.72], [-0.3, 0.28], 'dim'), // the drawer unit on the right
    m.box([0.31, 0.67], [0.5, 0.7], [0.28, 0.295]), // its three drawer fronts, and a handle on each
    m.box([0.31, 0.67], [0.27, 0.48], [0.28, 0.295]),
    m.box([0.31, 0.67], [0.04, 0.25], [0.28, 0.295]),
    m.box([0.44, 0.54], [0.58, 0.6], [0.295, 0.305], 'metal'),
    m.box([0.44, 0.54], [0.36, 0.38], [0.295, 0.305], 'metal'),
    m.box([0.44, 0.54], [0.13, 0.15], [0.295, 0.305], 'metal'),
  ]
)

const CORNER_DESK = fitting(
  {
    type: 'corner-desk',
    label: 'Corner desk',
    width: 1.6,
    depth: 1.4,
    height: 0.75,
    color: '#dcd5c6',
    category: 'Study & office',
    keywords: ['computer desk', 'computer table', 'corner table', 'workstation', 'home office', 'study', 'office'],
  },
  (p) => [
    p.poly([0, 0, 1.6, 0, 1.6, 0.65, 0.65, 0.65, 0.65, 1.4, 0, 1.4], 'light'), // the L-shaped top: the front-right corner is open
    p.poly([0.05, 0.05, 1.55, 0.05, 1.55, 0.6, 0.6, 0.6, 0.6, 1.35, 0.05, 1.35]),
  ],
  (m) => [
    m.box([-0.8, 0.8], [0.72, 0.75], [-0.7, -0.05]), // the top along the back
    m.box([-0.8, -0.15], [0.72, 0.75], [-0.05, 0.7]), // and down the left side
    m.box([-0.78, -0.755], [0, 0.72], [-0.68, 0.68], 'dim'), // the side panel on the left
    m.box([0.755, 0.78], [0, 0.72], [-0.68, -0.07], 'dim'), // the end panel on the right
    m.box([-0.755, 0.755], [0.4, 0.7], [-0.68, -0.66], 'dim'), // the panel at the back
    m.box([-0.2, -0.17], [0, 0.72], [0.65, 0.68], 'metal'), // a leg at the front end of the left arm
    m.box([-0.2, -0.17], [0, 0.72], [-0.1, -0.07], 'metal'), // and one where the two arms meet
  ]
)

// the five arms of a chair's base: [angle in degrees], each a flat bar from the middle outwards
const CHAIR_ARMS = [90, 162, 234, 306, 18]
const chairArm = (m, degrees) => {
  const turn = (degrees * Math.PI) / 180
  const x = 0.145 * Math.cos(turn)
  const z = 0.145 * Math.sin(turn)
  return m.box([x - 0.145, x + 0.145], [0.07, 0.1], [z - 0.025, z + 0.025], 'dark', -degrees)
}

const OFFICE_CHAIR = fitting(
  {
    type: 'office-chair',
    label: 'Office chair',
    width: 0.6,
    depth: 0.6,
    height: 1.0,
    color: '#3d4148',
    category: 'Study & office',
    keywords: ['swivel chair', 'revolving chair', 'computer chair', 'study chair', 'task chair', 'office', 'seat'],
    round: true,
  },
  (p) => [
    p.rect(0.11, 0.14, 0.38, 0.4, 'light'), // the seat
    p.rect(0.1, 0.05, 0.4, 0.07, 'dark'), // the back, behind it
    p.rect(0.04, 0.2, 0.05, 0.26, 'dark'), // an arm each side
    p.rect(0.51, 0.2, 0.05, 0.26, 'dark'),
  ],
  (m) => [
    ...CHAIR_ARMS.map((degrees) => chairArm(m, degrees)), // the five-star base
    m.cyl([-0.03, 0.03], [0.08, 0.44], [-0.03, 0.03], 'metal'), // the gas lift
    m.box([-0.22, 0.22], [0.44, 0.5], [-0.2, 0.22]), // the seat
    m.box([-0.2, 0.2], [0.54, 1.0], [-0.26, -0.21]), // the back
    m.box([-0.025, 0.025], [0.5, 0.6], [-0.22, -0.19], 'dark'), // what the back stands on
    m.box([-0.255, -0.225], [0.5, 0.62], [0, 0.04], 'dark'), // the arms: a post and a pad each side
    m.box([0.225, 0.255], [0.5, 0.62], [0, 0.04], 'dark'),
    m.box([-0.265, -0.205], [0.62, 0.65], [-0.1, 0.14], 'dark'),
    m.box([0.205, 0.265], [0.62, 0.65], [-0.1, 0.14], 'dark'),
  ]
)

const DRAWER_UNIT = fitting(
  {
    type: 'drawer-unit',
    label: 'Drawer unit',
    width: 0.4,
    depth: 0.5,
    height: 0.6,
    color: '#d8d2c4',
    category: 'Study & office',
    keywords: ['pedestal', 'drawers', 'chest of drawers', 'storage', 'trolley', 'small cabinet', 'office'],
  },
  (p) => [p.rect(0.03, 0.03, 0.34, 0.44, 'light'), p.rect(0.12, 0.455, 0.16, 0.025, 'dark')],
  (m) => [
    m.box([-0.2, 0.2], [0.06, 0.57], [-0.25, 0.23], 'dim'),
    m.box([-0.2, 0.2], [0.57, 0.6], [-0.25, 0.25]), // the top
    m.box([-0.185, 0.185], [0.39, 0.56], [0.23, 0.245]), // three drawer fronts, and a handle on each
    m.box([-0.185, 0.185], [0.23, 0.38], [0.23, 0.245]),
    m.box([-0.185, 0.185], [0.07, 0.22], [0.23, 0.245]),
    m.box([-0.05, 0.05], [0.5, 0.515], [0.245, 0.25], 'metal'),
    m.box([-0.05, 0.05], [0.34, 0.355], [0.245, 0.25], 'metal'),
    m.box([-0.05, 0.05], [0.18, 0.195], [0.245, 0.25], 'metal'),
    m.cyl([-0.18, -0.12], [0, 0.06], [-0.21, -0.18], 'dark', 'z'), // a small wheel at each corner
    m.cyl([0.12, 0.18], [0, 0.06], [-0.21, -0.18], 'dark', 'z'),
    m.cyl([-0.18, -0.12], [0, 0.06], [0.16, 0.19], 'dark', 'z'),
    m.cyl([0.12, 0.18], [0, 0.06], [0.16, 0.19], 'dark', 'z'),
  ]
)

// three drawers of 0.393 m with 2 cm between, from the bottom up
const FILING_DRAWERS = [
  [0.06, 0.453],
  [0.473, 0.866],
  [0.886, 1.28],
]

const FILING_CABINET = fitting(
  {
    type: 'filing-cabinet',
    label: 'Filing cabinet',
    width: 0.42,
    depth: 0.6,
    height: 1.3,
    color: '#8f9aa3',
    category: 'Study & office',
    keywords: ['file cabinet', 'steel cabinet', 'metal cabinet', 'documents', 'file storage', 'drawers', 'office'],
  },
  (p) => [p.rect(0.03, 0.03, 0.36, 0.52, 'light'), p.line([0.03, 0.54, 0.39, 0.54]), p.rect(0.12, 0.555, 0.18, 0.025, 'dark')],
  (m) => [
    m.box([-0.19, 0.19], [0, 0.04], [-0.27, 0.25], 'dark'), // the plinth
    m.box([-0.21, 0.21], [0.04, 1.3], [-0.3, 0.28], 'dim'),
    ...FILING_DRAWERS.flatMap(([bottom, top]) => [
      m.box([-0.2, 0.2], [bottom, top], [0.28, 0.295]), // a drawer front
      m.box([-0.08, 0.08], [top - 0.1, top - 0.07], [0.295, 0.3], 'metal'), // its handle
      m.box([-0.05, 0.05], [top - 0.2, top - 0.15], [0.295, 0.3], 'white'), // and the card with what is inside
    ]),
  ]
)

// ---- kitchen and utility

const CABINET_COLOR = '#e8e3d9'

const KITCHEN_ISLAND = fitting(
  {
    type: 'kitchen-island',
    label: 'Kitchen island',
    width: 1.6,
    depth: 0.9,
    height: 0.9,
    color: CABINET_COLOR,
    category: 'Kitchen & utility',
    keywords: ['island', 'breakfast bar', 'worktop', 'center island', 'kitchen', 'cabinet', 'storage', 'modular kitchen'],
  },
  (p) => [
    p.rect(0.04, 0.04, 1.52, 0.82, 'light'), // the worktop
    p.line([0.04, 0.65, 1.56, 0.65]), // where the cupboards under it end: beyond that it overhangs, for stools
    p.rect(0.02, 0.84, 0.04, 0.04, 'dark'), // a leg at each end of the overhang
    p.rect(1.54, 0.84, 0.04, 0.04, 'dark'),
  ],
  (m) => [
    m.box([-0.8, 0.8], [0.86, 0.9], [-0.45, 0.45], 'wood'), // the worktop, overhanging at the front (+z)
    m.box([-0.78, 0.78], [0.08, 0.86], [-0.4, 0.2], 'dim'), // the cupboards, which open on the back side
    m.box([-0.76, 0.76], [0, 0.08], [-0.36, 0.16], 'dark'), // the plinth
    m.box([-0.775, -0.395], [0.1, 0.85], [-0.415, -0.4]), // four doors
    m.box([-0.385, -0.005], [0.1, 0.85], [-0.415, -0.4]),
    m.box([0.005, 0.385], [0.1, 0.85], [-0.415, -0.4]),
    m.box([0.395, 0.775], [0.1, 0.85], [-0.415, -0.4]),
    m.box([-0.42, -0.405], [0.6, 0.8], [-0.43, -0.415], 'metal'), // and a handle on each
    m.box([-0.025, -0.01], [0.6, 0.8], [-0.43, -0.415], 'metal'),
    m.box([0.01, 0.025], [0.6, 0.8], [-0.43, -0.415], 'metal'),
    m.box([0.405, 0.42], [0.6, 0.8], [-0.43, -0.415], 'metal'),
    m.box([-0.78, -0.74], [0, 0.86], [0.4, 0.44], 'metal'), // a leg under each end of the overhang
    m.box([0.74, 0.78], [0, 0.86], [0.4, 0.44], 'metal'),
  ]
)

const BASE_CABINET = fitting(
  {
    type: 'base-cabinet',
    label: 'Base cabinet',
    width: 0.6,
    depth: 0.6,
    height: 0.9,
    color: CABINET_COLOR,
    category: 'Kitchen & utility',
    keywords: ['kitchen cabinet', 'floor cabinet', 'lower cabinet', 'cupboard', 'drawers', 'storage', 'modular kitchen', 'kitchen'],
  },
  (p) => [p.rect(0.03, 0.03, 0.54, 0.51, 'light'), p.line([0.03, 0.54, 0.57, 0.54]), p.line([0.3, 0.54, 0.3, 0.6])],
  (m) => [
    m.box([-0.28, 0.28], [0, 0.1], [-0.28, 0.24], 'dark'), // the plinth
    m.box([-0.3, 0.3], [0.1, 0.86], [-0.3, 0.27], 'dim'),
    m.box([-0.3, 0.3], [0.86, 0.9], [-0.3, 0.3], 'stone'), // the worktop
    m.box([-0.295, -0.005], [0.11, 0.85], [0.27, 0.285]), // two doors
    m.box([0.005, 0.295], [0.11, 0.85], [0.27, 0.285]),
    m.box([-0.04, -0.025], [0.65, 0.8], [0.285, 0.295], 'metal'), // and their handles
    m.box([0.025, 0.04], [0.65, 0.8], [0.285, 0.295], 'metal'),
  ]
)

const WALL_CABINET = fitting(
  {
    type: 'wall-cabinet',
    label: 'Wall cabinet',
    width: 0.8,
    depth: 0.35,
    height: 0.7,
    color: CABINET_COLOR,
    category: 'Kitchen & utility',
    keywords: ['kitchen cabinet', 'upper cabinet', 'overhead cabinet', 'hanging cabinet', 'cupboard', 'storage', 'kitchen'],
    mount: 'wall',
    elevation: 1.4,
  },
  (p) => [p.rect(0.03, 0.03, 0.74, 0.29, 'light'), p.line([0.4, 0.03, 0.4, 0.32])],
  (m) => [
    m.box([-0.4, 0.4], [0, 0.7], [-0.175, 0.15], 'dim'),
    m.box([-0.395, -0.005], [0.01, 0.69], [0.15, 0.165]), // two doors
    m.box([0.005, 0.395], [0.01, 0.69], [0.15, 0.165]),
    m.box([-0.04, -0.025], [0.05, 0.25], [0.165, 0.175], 'metal'), // and a handle at the lower edge of each
    m.box([0.025, 0.04], [0.05, 0.25], [0.165, 0.175], 'metal'),
  ]
)

const TALL_CABINET = fitting(
  {
    type: 'tall-cabinet',
    label: 'Tall kitchen cabinet',
    width: 0.6,
    depth: 0.6,
    height: 2.1,
    color: CABINET_COLOR,
    category: 'Kitchen & utility',
    keywords: ['pantry', 'oven housing', 'tall unit', 'larder', 'cupboard', 'storage', 'kitchen', 'modular kitchen'],
  },
  (p) => [p.rect(0.03, 0.03, 0.54, 0.51, 'light'), p.line([0.03, 0.03, 0.57, 0.54]), p.line([0.57, 0.03, 0.03, 0.54]), p.line([0.03, 0.54, 0.57, 0.54])],
  (m) => [
    m.box([-0.28, 0.28], [0, 0.1], [-0.28, 0.24], 'dark'), // the plinth
    m.box([-0.3, 0.3], [0.1, 2.1], [-0.3, 0.27], 'dim'),
    m.box([-0.295, -0.005], [0.11, 1.0], [0.27, 0.285]), // lower doors, a gap line, then upper doors
    m.box([0.005, 0.295], [0.11, 1.0], [0.27, 0.285]),
    m.box([-0.295, -0.005], [1.02, 2.09], [0.27, 0.285]),
    m.box([0.005, 0.295], [1.02, 2.09], [0.27, 0.285]),
    m.box([-0.04, -0.025], [0.7, 0.95], [0.285, 0.295], 'metal'), // and a handle on each, near the gap
    m.box([0.025, 0.04], [0.7, 0.95], [0.285, 0.295], 'metal'),
    m.box([-0.04, -0.025], [1.07, 1.32], [0.285, 0.295], 'metal'),
    m.box([0.025, 0.04], [1.07, 1.32], [0.285, 0.295], 'metal'),
  ]
)

const SINK_UNIT = fitting(
  {
    type: 'sink-unit',
    label: 'Sink unit',
    width: 1.2,
    depth: 0.6,
    height: 1.0, // (the worktop is at 0.9 like the other kitchen units; the tap stands up to 1.0)
    color: CABINET_COLOR,
    category: 'Kitchen & utility',
    keywords: ['kitchen sink', 'sink cabinet', 'utensil sink', 'kitchen', 'modular kitchen', 'cabinet'],
  },
  (p) => [
    p.rect(0.08, 0.08, 0.48, 0.42, 'light'), // the sink let into the worktop
    p.rect(0.12, 0.12, 0.4, 0.34, 'dark'), // its bowl
    p.circle(0.32, 0.3, 0.025, 'light'), // the plug hole
    p.circle(0.32, 0.04, 0.02, 'dark'), // the tap
  ],
  (m) => [
    m.box([-0.58, 0.58], [0, 0.1], [-0.28, 0.24], 'dark'), // the plinth
    m.box([-0.6, 0.6], [0.1, 0.86], [-0.3, 0.27], 'dim'),
    m.box([-0.6, 0.6], [0.86, 0.9], [-0.3, 0.3], 'stone'), // the worktop
    m.box([-0.52, -0.04], [0.9, 0.912], [-0.22, 0.2], 'metal'), // the sink's rim and its bowl
    m.box([-0.48, -0.08], [0.912, 0.914], [-0.18, 0.16], 'dark'),
    m.cyl([-0.3, -0.26], [0.9, 0.98], [-0.28, -0.24], 'metal'), // the tap, and its spout over the bowl
    m.box([-0.29, -0.27], [0.96, 0.98], [-0.28, -0.12], 'metal'),
    m.box([-0.595, -0.005], [0.11, 0.85], [0.27, 0.285]), // two doors under it
    m.box([0.005, 0.595], [0.11, 0.85], [0.27, 0.285]),
    m.box([-0.04, -0.025], [0.65, 0.8], [0.285, 0.295], 'metal'),
    m.box([0.025, 0.04], [0.65, 0.8], [0.285, 0.295], 'metal'),
  ]
)

// the control knobs of a cooker, from the left
const COOKER_KNOBS = [-0.15, -0.05, 0.05, 0.15]

const COOKER = fitting(
  {
    type: 'cooker',
    label: 'Cooker',
    width: 0.6,
    depth: 0.6,
    height: 0.9,
    color: '#d5d9dd',
    category: 'Kitchen & utility',
    keywords: ['stove', 'gas stove', 'hob', 'oven', 'gas range', 'burner', 'kitchen', 'cooking'],
  },
  (p) => [
    p.rect(0.03, 0.03, 0.54, 0.5, 'dark'), // the hob
    p.circle(0.15, 0.18, 0.075, 'light'), // its four burners
    p.circle(0.45, 0.18, 0.075, 'light'),
    p.circle(0.15, 0.38, 0.065, 'light'),
    p.circle(0.45, 0.38, 0.065, 'light'),
    p.line([0.03, 0.54, 0.57, 0.54]), // the oven door and the knobs, in front
  ],
  (m) => [
    m.box([-0.3, 0.3], [0, 0.85], [-0.3, 0.25]),
    m.box([-0.3, 0.3], [0.85, 0.88], [-0.3, 0.28], 'dark'), // the hob, with a burner at each corner
    m.cyl([-0.225, -0.075], [0.88, 0.9], [-0.195, -0.045], 'metal'),
    m.cyl([0.075, 0.225], [0.88, 0.9], [-0.195, -0.045], 'metal'),
    m.cyl([-0.215, -0.085], [0.88, 0.9], [0.015, 0.145], 'metal'),
    m.cyl([0.085, 0.215], [0.88, 0.9], [0.015, 0.145], 'metal'),
    m.box([-0.28, 0.28], [0.06, 0.68], [0.25, 0.275]), // the oven door, its window and its handle
    m.box([-0.2, 0.2], [0.12, 0.5], [0.275, 0.283], 'dark'),
    m.box([-0.22, 0.22], [0.6, 0.62], [0.275, 0.3], 'metal'),
    ...COOKER_KNOBS.map((x) => m.cyl([x - 0.02, x + 0.02], [0.76, 0.8], [0.25, 0.27], 'dark', 'z')), // a knob each, above the door
  ]
)

const DISHWASHER = fitting(
  {
    type: 'dishwasher',
    label: 'Dishwasher',
    width: 0.6,
    depth: 0.6,
    height: 0.85,
    color: '#e3e6e8',
    category: 'Kitchen & utility',
    keywords: ['dish washer', 'dishes', 'plates', 'utensils', 'crockery', 'kitchen', 'appliance'],
  },
  (p) => [p.rect(0.03, 0.03, 0.54, 0.5, 'light'), p.circle(0.3, 0.28, 0.14), p.line([0.03, 0.54, 0.57, 0.54]), p.rect(0.15, 0.565, 0.3, 0.02, 'dark')],
  (m) => [
    m.box([-0.28, 0.28], [0, 0.05], [-0.28, 0.24], 'dark'), // the kick plate
    m.box([-0.3, 0.3], [0.05, 0.85], [-0.3, 0.26], 'dim'),
    m.box([-0.295, 0.295], [0.06, 0.73], [0.26, 0.285]), // the door panel and its handle
    m.box([-0.2, 0.2], [0.66, 0.68], [0.285, 0.3], 'metal'),
    m.box([-0.295, 0.295], [0.74, 0.84], [0.26, 0.285], 'dark'), // the control strip, with a display and three buttons
    m.box([-0.2, -0.05], [0.78, 0.8], [0.285, 0.29], 'blue'),
    m.box([0.05, 0.1], [0.77, 0.81], [0.285, 0.29], 'metal'),
    m.box([0.13, 0.18], [0.77, 0.81], [0.285, 0.29], 'metal'),
    m.box([0.21, 0.26], [0.77, 0.81], [0.285, 0.29], 'metal'),
  ]
)

// the four shelves of the rack, from the bottom up
const RACK_SHELVES = [0.08, 0.63, 1.18, 1.73]

const UTILITY_SHELVING = fitting(
  {
    type: 'utility-shelving',
    label: 'Utility shelving',
    width: 0.9,
    depth: 0.4,
    height: 1.8,
    color: '#aeb4ba',
    category: 'Kitchen & utility',
    keywords: ['rack', 'storage rack', 'shelf', 'shelves', 'steel shelf', 'store room', 'laundry', 'storage'],
  },
  (p) => [
    p.rect(0.03, 0.03, 0.84, 0.34, 'light'), // the top shelf
    p.rect(0, 0, 0.04, 0.04, 'dark'), // an upright at each corner
    p.rect(0.86, 0, 0.04, 0.04, 'dark'),
    p.rect(0, 0.36, 0.04, 0.04, 'dark'),
    p.rect(0.86, 0.36, 0.04, 0.04, 'dark'),
  ],
  (m) => [
    m.box([-0.45, -0.41], [0, 1.8], [-0.2, -0.16], 'metal'), // four uprights
    m.box([0.41, 0.45], [0, 1.8], [-0.2, -0.16], 'metal'),
    m.box([-0.45, -0.41], [0, 1.8], [0.16, 0.2], 'metal'),
    m.box([0.41, 0.45], [0, 1.8], [0.16, 0.2], 'metal'),
    ...RACK_SHELVES.map((bottom) => m.box([-0.45, 0.45], [bottom, bottom + 0.025], [-0.2, 0.2], 'metal')), // four shelves
    m.box([-0.38, -0.03], [0.655, 0.86], [-0.15, 0.15], 'blue'), // a crate and a box to show it is for storing things
    m.box([0.05, 0.36], [1.205, 1.42], [-0.14, 0.14], 'cream'),
  ]
)

// ---- bathroom

const BATHTUB = fitting(
  {
    type: 'bathtub',
    label: 'Bathtub',
    width: 1.7,
    depth: 0.75,
    height: 0.55,
    color: '#f1f3f5',
    category: 'Bathroom',
    keywords: ['bath', 'tub', 'bath tub', 'bathing', 'soaking tub', 'washroom', 'bathroom'],
  },
  (p) => [
    p.rect(0.07, 0.07, 1.56, 0.61, 'light'), // the hollow of the tub
    p.circle(0.16, 0.375, 0.03, 'dark'), // the drain
    p.circle(0.04, 0.375, 0.025, 'dark'), // the tap, on the rim at the left end
  ],
  (m) => [
    m.box([-0.78, 0.78], [0, 0.15], [-0.3, 0.3], 'dim'), // the floor of the tub, low down
    m.box([-0.85, 0.85], [0, 0.5], [-0.375, -0.3]), // four walls round it
    m.box([-0.85, 0.85], [0, 0.5], [0.3, 0.375]),
    m.box([-0.85, -0.78], [0, 0.5], [-0.3, 0.3]),
    m.box([0.78, 0.85], [0, 0.5], [-0.3, 0.3]),
    m.cyl([-0.83, -0.79], [0.5, 0.55], [-0.02, 0.02], 'metal'), // the tap on the rim at the left (-x) end, its spout over the tub
    m.box([-0.81, -0.66], [0.53, 0.55], [-0.015, 0.015], 'metal'),
    m.cyl([-0.83, -0.79], [0.5, 0.53], [0.07, 0.11], 'metal'), // and a knob each side
    m.cyl([-0.83, -0.79], [0.5, 0.53], [-0.11, -0.07], 'metal'),
    m.cyl([-0.72, -0.66], [0.15, 0.158], [-0.03, 0.03], 'metal'), // the drain
  ]
)

const SHOWER_ENCLOSURE = fitting(
  {
    type: 'shower-enclosure',
    label: 'Shower enclosure',
    width: 0.9,
    depth: 0.9,
    height: 2.0,
    color: '#cfe3ee',
    category: 'Bathroom',
    keywords: ['shower', 'shower cubicle', 'shower cabin', 'shower stall', 'glass shower', 'washroom', 'bathing', 'bathroom'],
  },
  (p) => [
    p.rect(0.04, 0.04, 0.82, 0.82, 'light'), // the tray
    p.circle(0.45, 0.45, 0.04, 'dark'), // its drain
    p.rect(0.86, 0, 0.04, 0.55, 'dark'), // the glass on the right and at the front, with the way in at the corner between them
    p.rect(0, 0.86, 0.55, 0.04, 'dark'),
    p.circle(0.15, 0.21, 0.09), // the shower head, high up in the back corner
  ],
  (m) => [
    m.box([-0.45, 0.45], [0, 0.08], [-0.45, 0.45], 'white'), // the low tray
    m.cyl([-0.04, 0.04], [0.08, 0.085], [-0.04, 0.04], 'metal'),
    m.box([-0.45, 0.1], [0.08, 1.98], [0.425, 0.44], 'glass'), // a glass panel at the front (+z) and one on the right (+x): the way in is the corner between them
    m.box([0.425, 0.44], [0.08, 1.98], [-0.45, 0.1], 'glass'),
    m.box([0.1, 0.13], [0.08, 2.0], [0.41, 0.45], 'metal'), // a post at the open end of each, and a rail along the top
    m.box([0.41, 0.45], [0.08, 2.0], [0.1, 0.13], 'metal'),
    m.box([-0.45, 0.13], [1.98, 2.0], [0.41, 0.45], 'metal'),
    m.box([0.41, 0.45], [1.98, 2.0], [-0.45, 0.1], 'metal'),
    m.cyl([-0.32, -0.28], [1.0, 1.9], [-0.45, -0.41], 'metal'), // the pipe up the back wall, the tap on it, the arm and the head
    m.box([-0.34, -0.26], [1.0, 1.08], [-0.45, -0.4], 'dark'),
    m.box([-0.32, -0.28], [1.88, 1.9], [-0.41, -0.22], 'metal'),
    m.cyl([-0.4, -0.2], [1.84, 1.88], [-0.34, -0.14], 'metal'),
  ]
)

const VANITY_UNIT = fitting(
  {
    type: 'vanity-unit',
    label: 'Vanity unit',
    width: 0.8,
    depth: 0.46,
    height: 0.85,
    color: '#c9b79c',
    category: 'Bathroom',
    keywords: ['vanity', 'wash basin', 'basin cabinet', 'basin unit', 'sink', 'washroom', 'bathroom', 'cabinet'],
  },
  (p) => [
    p.rect(0.03, 0.03, 0.74, 0.4), // the top
    p.ellipse(0.4, 0.22, 0.17, 0.13, 'light'), // the basin let into it
    p.circle(0.4, 0.04, 0.02, 'dark'), // the tap
  ],
  (m) => [
    m.box([-0.37, 0.37], [0, 0.06], [-0.2, 0.17], 'dark'), // the plinth
    m.box([-0.4, 0.4], [0.06, 0.76], [-0.23, 0.19], 'dim'),
    m.box([-0.4, 0.4], [0.76, 0.8], [-0.23, 0.23], 'stone'), // the top
    m.box([-0.19, 0.19], [0.8, 0.815], [-0.16, 0.14], 'white'), // the basin and its bowl
    m.box([-0.15, 0.15], [0.815, 0.818], [-0.12, 0.1], 'glass'),
    m.cyl([-0.02, 0.02], [0.8, 0.85], [-0.21, -0.17], 'metal'), // the tap
    m.box([-0.01, 0.01], [0.83, 0.85], [-0.2, -0.07], 'metal'),
    m.box([-0.395, -0.005], [0.07, 0.75], [0.19, 0.205]), // two doors
    m.box([0.005, 0.395], [0.07, 0.75], [0.19, 0.205]),
    m.box([-0.04, -0.025], [0.5, 0.68], [0.205, 0.215], 'metal'),
    m.box([0.025, 0.04], [0.5, 0.68], [0.205, 0.215], 'metal'),
  ]
)

const MIRROR_CABINET = fitting(
  {
    type: 'mirror-cabinet',
    label: 'Mirror cabinet',
    width: 0.6,
    depth: 0.15,
    height: 0.7,
    color: '#eef0f2',
    category: 'Bathroom',
    keywords: ['mirror', 'medicine cabinet', 'mirrored cabinet', 'shaving mirror', 'washroom', 'bathroom', 'storage'],
    mount: 'wall',
    elevation: 1.3,
  },
  (p) => [p.rect(0.03, 0.02, 0.54, 0.1, 'light'), p.line([0.04, 0.135, 0.56, 0.135])],
  (m) => [
    m.box([-0.3, 0.3], [0, 0.7], [-0.075, 0.06]),
    m.box([-0.27, 0.27], [0.04, 0.66], [0.06, 0.073], 'glass'), // the mirror door
    m.box([-0.3, 0.3], [0, 0.03], [-0.075, 0.075], 'dim'), // a trim along the bottom
  ]
)

const LAUNDRY_BASKET = fitting(
  {
    type: 'laundry-basket',
    label: 'Laundry basket',
    width: 0.4,
    depth: 0.4,
    height: 0.6,
    color: '#c9a56a',
    category: 'Bathroom',
    keywords: ['laundry', 'hamper', 'clothes basket', 'dirty clothes', 'washing basket', 'linen', 'storage'],
    round: true,
  },
  (p) => [p.circle(0.2, 0.2, 0.17, 'light'), p.circle(0.2, 0.2, 0.04, 'dark')],
  (m) => [
    m.cyl([-0.16, 0.16], [0, 0.2], [-0.16, 0.16]), // the basket, wider towards the top
    m.cyl([-0.18, 0.18], [0.2, 0.4], [-0.18, 0.18]),
    m.cyl([-0.2, 0.2], [0.4, 0.54], [-0.2, 0.2]),
    m.cyl([-0.2, 0.2], [0.54, 0.58], [-0.2, 0.2], 'pale'), // the lid and its knob
    m.cyl([-0.04, 0.04], [0.58, 0.6], [-0.04, 0.04], 'dark'),
    m.box([-0.07, 0.07], [0.44, 0.48], [0.19, 0.205], 'dark'), // a hand hole at the front and one at the back
    m.box([-0.07, 0.07], [0.44, 0.48], [-0.205, -0.19], 'dark'),
  ]
)

export const WORK_KITCHEN_BATH = [
  DESK,
  CORNER_DESK,
  OFFICE_CHAIR,
  DRAWER_UNIT,
  FILING_CABINET,
  KITCHEN_ISLAND,
  BASE_CABINET,
  WALL_CABINET,
  TALL_CABINET,
  SINK_UNIT,
  COOKER,
  DISHWASHER,
  UTILITY_SHELVING,
  BATHTUB,
  SHOWER_ENCLOSURE,
  VANITY_UNIT,
  MIRROR_CABINET,
  LAUNDRY_BASKET,
]
