// The dollhouse cutaway: in the 3D view the walls can be lowered to a "cut height" (metres above each floor) so the
// whole inside of the house shows from above, like a dollhouse. The plan remembers it with the design, like north:
// `null` means full walls (no cut) and is what every plan made before this existed has.
import { WALL_HEIGHT } from '../constants/levels'

export const MIN_CUT_HEIGHT = 0.3 // metres: the lowest the walls go (a low wall still marks each room out)
export const CUT_STEP = 0.05 // metres: what the slider moves by

// a number of metres from MIN_CUT_HEIGHT up to just under a full wall, in centimetres; null for "no cut": no number, or
// a cut as high as the walls themselves (that is full walls, so there is nothing to remember)
export function cleanCutHeight(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const metres = Math.round(value * 100) / 100
  return metres >= WALL_HEIGHT ? null : Math.max(MIN_CUT_HEIGHT, metres)
}

// where a wall ends when it is cut at `cut` (null: not cut) — never above the wall's own height, which is the full wall unless
// that wall was set lower (see wallHeight.js)
export const wallTopFor = (cut, height = WALL_HEIGHT) => (cut === null || cut === undefined ? height : Math.min(height, cut))

// What a wall's fittings do when it is cut low. `cut` is null for full walls, which change nothing.

// a piece of trim (skirting, a frame, a sill: { y, h, ... } up from the floor) -> [the piece] cut off at the wall's top, or [] if it is above it
export function cutTrim(piece, cut) {
  if (cut === null || cut === undefined) return [piece]
  const top = wallTopFor(cut)
  return piece.y >= top - 1e-3 ? [] : [{ ...piece, h: Math.min(piece.h, top - piece.y) }]
}

// window openings ({ bottom, top, ... }) as far as they still show: cut off at the wall's top, and gone when almost none is left
export function cutWindows(windows, cut) {
  if (cut === null || cut === undefined) return windows
  const top = wallTopFor(cut)
  return windows.map((win) => ({ ...win, top: Math.min(win.top, top) })).filter((win) => win.top - win.bottom > 0.02)
}

// the pictures that hang wholly below the top of a lowered wall (one reaching above it would float in the air)
export function cutPictures(pictures, cut) {
  if (cut === null || cut === undefined) return pictures
  return pictures.filter((picture) => picture.bottom + picture.height <= cut + 1e-3)
}
