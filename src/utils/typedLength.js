// A length typed into a field of the plan's own unit, and how it is shown again. Geometry is kept in metres (see units.js).
import { fromDisplayLength, roundDisplayLength } from './units'
import { tidy } from './snapGrid'

// decimals worth showing for a position: finer than the unit's usual, so a nudge of an inch or a centimetre can be seen
export const POSITION_DECIMALS = { m: 3, yd: 3, ft: 3, in: 2 }

// "12.5", "12,5", " -3 " -> metres; null for anything that is not a plain number
export function parseTypedLength(text, unit) {
  const cleaned = String(text ?? '').trim().replace(',', '.')
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null
  return tidy(fromDisplayLength(parseFloat(cleaned), unit))
}

// metres -> what the field shows: the number in the plan's unit, without trailing zeros
export function showPosition(meters, unit) {
  return String(roundDisplayLength(meters, unit, POSITION_DECIMALS[unit] ?? 2))
}
