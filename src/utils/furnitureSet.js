// A set of furniture going into a room (see utils/autoFurnish.js for where its pieces go and constants/furnitureSets.js for the sets).
// This is only what the store needs to take one in: which pieces may come in, and the words said when they have.

import { furnitureKind } from '../constants/furniture'
import { isCustom, isFigure, isOutside } from './furnitureOutside'

const finite = (n) => typeof n === 'number' && Number.isFinite(n)

// The pieces of `pieces` that a set may put in a room, as the plan keeps a piece (without an id: the store gives each its own). A set is only ever
// made of catalogue pieces that stand inside the room: nothing of a kind this version does not know, no people for scale, no custom item,
// nothing that stands outside the house, and nothing with a size or place that is not a number.
export function setPieces(pieces) {
  return (Array.isArray(pieces) ? pieces : [])
    .filter((p) => p && furnitureKind(p.type) && !isOutside(p.type) && !isFigure(p.type) && !isCustom(p.type))
    .filter((p) => [p.x, p.y, p.width, p.depth, p.height].every(finite) && p.width > 0 && p.depth > 0 && p.height > 0)
    .map((p) => ({ type: p.type, label: String(p.label ?? furnitureKind(p.type).label).slice(0, 60), x: p.x, y: p.y, width: p.width, depth: p.depth, height: p.height, color: typeof p.color === 'string' ? p.color : furnitureKind(p.type).color, rotation: finite(p.rotation) ? p.rotation : 0 }))
}

// "Added 5 pieces. Undo to take them back."
export const addedText = (count) => (count === 1 ? 'Added 1 piece. Undo to take it back.' : `Added ${count} pieces. Undo to take them back.`)
