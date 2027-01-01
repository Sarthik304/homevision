import { FITTINGS } from './furnitureFittings'
import { EXTRAS } from './furnitureExtras'
import { LIVING } from './furnitureLiving'
import { BED_STORAGE } from './furnitureBedStorage'
import { WORK_KITCHEN_BATH } from './furnitureWork'
import { BED_MODEL } from './furnitureBasicBed'
import { SOFA_MODEL } from './furnitureBasicSofa'

// The furniture catalogue: each preset is what the sidebar and the 3D view's "add furniture" picker offer.
//   type, label, width, depth, height, color  what a placed piece is made from (metres)
//   category                                  the group it is listed under (one of FURNITURE_CATEGORIES)
//   keywords                                  other names for it, so that searching "almirah" finds the wardrobe
//   mount, elevation                          (optional) 'wall' or 'ceiling' for a piece that does not stand on the floor, and for a
//                                             wall piece how high above the floor its underside is (see utils/furnitureMount.js)
//   plan, model                               how it is drawn in 2D and built in 3D: 'plain' / 'box' (and 'sofa', 'lego-bed')
//                                             for the first pieces, which are one coloured box, or a list of shapes
//                                             (see furnitureFittings.js for the vocabulary)
//   outside, figure, blocks, custom           (optional, see furnitureExtras.js) `outside`: a car, tree or gate that is not held inside its
//                                             room and stands on the ground; `figure`: a person for scale; `blocks: false`: something you
//                                             can walk through, which is never in the way of a door; `custom`: the box you give a name and
//                                             a size to
// Pieces already in a saved design only keep type, label and size: what else they are is looked up here by `type`.
export const FURNITURE_CATEGORIES = ['Your own', 'Living & dining', 'Bedroom', 'Storage & shelves', 'Study & office', 'Kitchen & utility', 'Bathroom', 'Pooja & decor', 'Lights, fans & AC', 'Outside', 'People for scale']

// the first pieces: plain coloured boxes, just enough to preview room layout/scale (the sample home and the ready-made homes use these)
const BASIC = [
  { type: 'bed', label: 'Bed', width: 1.6, depth: 2.0, height: 0.6, color: '#8ecae6', category: 'Bedroom', keywords: ['cot', 'palang', 'mattress', 'double bed', 'bedroom'], plan: 'plain', model: BED_MODEL },
  { type: 'lego-bed', label: 'Red Bed', width: 1.6, depth: 2.0, height: 0.6, color: '#C4131C', category: 'Bedroom', keywords: ['toy', 'brick', 'lego', 'cot', 'bedroom'], plan: 'plain', model: 'lego-bed' },
  { type: 'sofa', label: 'Sofa', width: 2.0, depth: 0.9, height: 0.8, color: '#c77dff', category: 'Living & dining', keywords: ['couch', 'settee', 'seating', 'living room', 'hall'], plan: 'plain', model: SOFA_MODEL },
  { type: 'lego-sofa', label: 'Red Sofa', width: 2.0, depth: 1.0, height: 0.6, color: '#c91a09', category: 'Living & dining', keywords: ['couch', 'toy', 'brick', 'lego', 'settee', 'living room'], plan: 'plain', model: 'sofa' },
  { type: 'table', label: 'Table', width: 1.2, depth: 0.8, height: 0.75, color: '#dda15e', category: 'Living & dining', keywords: ['dining table', 'coffee table', 'desk', 'study table', 'living room'], plan: 'plain', model: 'box' },
  { type: 'chair', label: 'Chair', width: 0.5, depth: 0.5, height: 0.9, color: '#606c38', category: 'Living & dining', keywords: ['seat', 'stool', 'dining chair'], plan: 'plain', model: 'box' },
  { type: 'wardrobe', label: 'Wardrobe', width: 1.2, depth: 0.6, height: 2.0, color: '#6d6875', category: 'Bedroom', keywords: ['almirah', 'cupboard', 'closet', 'cabinet', 'storage', 'bedroom'], plan: 'plain', model: 'box' },
]

export const FURNITURE_PRESETS = [...BASIC, ...FITTINGS, ...LIVING, ...BED_STORAGE, ...WORK_KITCHEN_BATH, ...EXTRAS]

const BY_TYPE = new Map(FURNITURE_PRESETS.map((preset) => [preset.type, preset]))

// the catalogue entry for a piece's `type`, or undefined for a kind this version does not know (a design saved by a
// newer version, say): such a piece is still drawn, as a plain box standing on the floor
export const furnitureKind = (type) => BY_TYPE.get(type)
