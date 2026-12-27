// The mark the 2D plan puts beside a wall that is set lower than the rest (a half wall, a counter-height wall: see wallHeight.js): a dotted line
// along the wall and "Low 1.2 m" by it, on the side of the wall away from the "Load-bearing" stripes and words (see StructureMarks.jsx), so a wall
// that is both is not drawn over itself. It is part of the drawing, not an editing aid. Framework-free, for testing.
import { darkColors } from '../theme'
import { toDisplayLength } from './units'

// the colour the mark is drawn in: a clear blue that reads on the light plan and on the dark one (and is not the orange of the load-bearing mark)
export const lowMarkColour = (color) => (color === darkColors ? '#6CC4E8' : '#0B6E99')

// a height in metres as short words in the plan's unit, with no trailing zeros: "1.2 m", "4 ft", "47.2 in"
export function lowHeightText(metres, unit) {
  const decimals = unit === 'in' ? 1 : 2
  return `${Number(toDisplayLength(metres, unit).toFixed(decimals))} ${unit}`
}

// what is written by a lowered wall: "Low 1.2 m"
export const lowWallText = (metres, unit) => `Low ${lowHeightText(metres, unit)}`

export const LOW_LINE_WIDTH = 1.8 // how thick the dotted line is, in the plan's pixels
export const LOW_GAP = 3.5 // from the wall's face to the dotted line
export const LOW_LABEL_THICKNESS = 14
export const LOW_LABEL_LENGTH = 72
export const LOW_MIN_LABEL_ROOM = 44 // a stretch of wall shorter than this has no room for the words

// Where the mark goes, in the plan's pixels. `from` is where the wall starts and `u` the unit vector along it, `n` the unit vector at right angles
// that the load-bearing words are put on the side of (this mark goes the other way), `shift` how far the wall's middle is along `n` from `from`,
// `width` how thick the wall is drawn and `stretches` the parts of it with no door in them, as [start, end] along the wall.
// -> { lines: [[x1, y1, x2, y2], …], label: { x, y, width, height, rotation } | null }
export function lowWallLayout({ from, u, n, shift = 0, width, stretches }) {
  const away = shift - width / 2 - LOW_GAP // (along -n: the far side of the wall from its load-bearing words)
  const at = (along, across) => [from.x + u[0] * along + n[0] * across, from.y + u[1] * along + n[1] * across]
  const lines = stretches.map(([start, end]) => [...at(start, away), ...at(end, away)])
  const longest = stretches.reduce((best, stretch) => (stretch[1] - stretch[0] > best[1] - best[0] ? stretch : best), [0, 0])
  const room = longest[1] - longest[0]
  if (room < LOW_MIN_LABEL_ROOM) return { lines, label: null }
  const angle = (Math.atan2(u[1], u[0]) * 180) / Math.PI
  const [x, y] = at((longest[0] + longest[1]) / 2, away - LOW_LINE_WIDTH / 2 - LOW_LABEL_THICKNESS / 2 - 1)
  return { lines, label: { x, y, width: Math.min(LOW_LABEL_LENGTH, room - 6), height: LOW_LABEL_THICKNESS, rotation: angle > 90 ? angle - 180 : angle <= -90 ? angle + 180 : angle } } // (the words are never upside down: always within a quarter turn either way)
}
