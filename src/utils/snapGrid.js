// The grid: the round measurements a room clicks onto while it is dragged, and the lines drawn for them. Geometry is kept in
// metres whatever the plan shows, so a plan in feet or inches snaps to whole inches (1, 3 or 6) and a plan in metres to whole
// centimetres (1, 5 or 10, much the same sizes). Framework-free for unit testing.
import { METERS_PER_FOOT } from './units'

const INCH = METERS_PER_FOOT / 12
const TIDY = 1e4 // coordinates are cleaned to a tenth of a millimetre, which every step and line below is a whole number of

export const tidy = (value) => Math.round(value * TIDY) / TIDY + 0 // (+ 0: never a negative zero)

export const GRID_STEP_KEYS = ['fine', 'medium', 'coarse']
export const DEFAULT_GRID_STEP = 'medium'
export const isGridStep = (value) => GRID_STEP_KEYS.includes(value)

// the choices for a plan in `unit`: [{ key, label, spoken, metres }]. The key is what is remembered, so the choice stays put when
// the plan's unit is switched.
export function gridSteps(unit) {
  const sizes =
    unit === 'm'
      ? [[0.01, '1 cm', '1 centimetre'], [0.05, '5 cm', '5 centimetres'], [0.1, '10 cm', '10 centimetres']]
      : [[INCH, '1 in', '1 inch'], [3 * INCH, '3 in', '3 inches'], [6 * INCH, '6 in', '6 inches']]
  return GRID_STEP_KEYS.map((key, i) => ({ key, label: sizes[i][1], spoken: sizes[i][2], metres: tidy(sizes[i][0]) }))
}

export function gridStepMetres(unit, key) {
  const steps = gridSteps(unit)
  return (steps.find((step) => step.key === key) ?? steps.find((step) => step.key === DEFAULT_GRID_STEP)).metres
}

// how far to move a span [from, to] to put its start, or its end (whichever is nearer), on a line of the grid. A room that is
// not a whole number of steps wide still lands neatly: one of its two sides is always on the grid.
export function gridShift(from, to, step) {
  const toStart = Math.round(from / step) * step - from
  const toEnd = Math.round(to / step) * step - to
  return Math.abs(toStart) <= Math.abs(toEnd) ? toStart : toEnd
}

// the nearest line of the grid to a point
export const nearestGridLine = (at, step) => tidy(Math.round(at / step) * step)

// Lines drawn for the grid come from a ladder of round lengths, so that they are never packed closer than a few pixels
// however far the plan is zoomed out (the snapping itself keeps its own, finer step).
const LADDER = {
  m: [0.01, 0.05, 0.1, 0.5, 1, 5, 10, 50, 100],
  imperial: [1, 3, 6, 12, 24, 60, 120, 600, 1200].map((inches) => tidy(inches * INCH)), // 1 in .. 100 ft
}
export const MIN_LINE_GAP = 8 // pixels between two lines of the grid, at least

// -> { minor, major } in metres: the gap between the faint lines (the first rung of the ladder, from the snap step up, that
// is at least MIN_LINE_GAP pixels apart at this zoom) and between the stronger ones (a few times further apart)
export function gridSpacing(unit, step, pixelsPerMetre, minGap = MIN_LINE_GAP) {
  const rungs = LADDER[unit === 'm' ? 'm' : 'imperial'].filter((rung) => rung >= step - 1e-9)
  const last = rungs[rungs.length - 1]
  const minor = rungs.find((rung) => rung * pixelsPerMetre >= minGap) ?? last
  const major = rungs.find((rung) => rung >= minor * 4 - 1e-9 && isWhole(rung / minor)) ?? tidy(minor * 5)
  return { minor, major }
}

const isWhole = (value) => Math.abs(value - Math.round(value)) < 1e-6

// every line of a grid `spacing` apart that falls between `from` and `to` (metres)
export function gridLines(from, to, spacing) {
  const lines = []
  for (let k = Math.ceil(from / spacing - 1e-9); k * spacing <= to + 1e-9; k += 1) lines.push(tidy(k * spacing))
  return lines
}
