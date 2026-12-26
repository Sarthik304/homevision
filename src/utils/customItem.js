// A custom item: a box the person gives a name and a size to (a sofa or a cot they already own, an appliance), to see if it fits.
// The sizes are typed in the plan's own unit (see typedLength.js), kept to what a piece of furniture can be, and checked here so
// the form can say what is wrong in plain words. Framework-free, in metres, for testing.

import { CUSTOM_COLOR, CUSTOM_TYPE } from '../constants/furnitureExtras'
import { MIN_FURNITURE_SIZE } from './furnitureGeometry'
import { parseTypedLength } from './typedLength'
import { formatLength } from './units'

export const MAX_CUSTOM_NAME = 40
// how small and how big each size may be, in metres (the smallest is what the plan lets any piece be resized to)
export const CUSTOM_LIMITS = {
  width: { min: MIN_FURNITURE_SIZE, max: 10 },
  depth: { min: MIN_FURNITURE_SIZE, max: 10 },
  height: { min: MIN_FURNITURE_SIZE, max: 4 },
}
export const CUSTOM_SIZE_KEYS = ['width', 'depth', 'height']
const WORDS = { width: 'width', depth: 'depth', height: 'height' }
const EXAMPLE = { m: '1.8', yd: '2', ft: '6', in: '72' } // a size to show as an example, in each unit

// what was typed as a name: spare spaces gone, and not longer than a name is allowed to be
export const cleanCustomName = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_CUSTOM_NAME)

// -> { ok: true, item } with the piece ready to add (metres), or { ok: false, errors } with a sentence for each field that is wrong
// (`errors` has name, width, depth and height keys, only for those that are wrong). `values` are the texts typed in the fields.
export function checkCustomItem(values, unit) {
  const errors = {}
  const label = cleanCustomName(values.name)
  if (label === '') errors.name = 'Give it a name, like “Our sofa”.'
  const sizes = {}
  CUSTOM_SIZE_KEYS.forEach((key) => {
    const text = String(values[key] ?? '').trim()
    const { min, max } = CUSTOM_LIMITS[key]
    if (text === '') {
      errors[key] = `Type its ${WORDS[key]} in ${unit}, like ${EXAMPLE[unit] ?? '2'}.`
      return
    }
    const meters = parseTypedLength(text, unit)
    if (meters === null) errors[key] = `“${text.slice(0, 12)}” is not a number. Type the ${WORDS[key]} like ${EXAMPLE[unit] ?? '2'}.`
    else if (meters < min - 1e-9 || meters > max + 1e-9) errors[key] = `The ${WORDS[key]} has to be between ${formatLength(min, unit)} and ${formatLength(max, unit)}.`
    else sizes[key] = meters
  })
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, item: { type: CUSTOM_TYPE, label, ...sizes, color: CUSTOM_COLOR } }
}

// whether a piece of this size cannot be put in a room, even turned the other way round (a piece that is too big still goes in,
// poking out of a wall: that is what the person wants to see)
export function tooBigForRoom(item, room) {
  const [small, large] = [item.width, item.depth].sort((a, b) => a - b)
  const [roomSmall, roomLarge] = [room.width, room.height].sort((a, b) => a - b)
  return small > roomSmall + 1e-9 || large > roomLarge + 1e-9
}
