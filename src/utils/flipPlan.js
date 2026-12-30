// What belongs to the whole plan and not to a room, flipped the way the rooms are (flipLayout.js), so that the picture stays true when the
// whole plan is flipped: the plot (the land the house stands on) and the north arrow. Framework-free, for testing.
import { cleanPlot } from './plot'
import { cleanNorth } from './planKey'
import { FLIP_AXES } from './flipRoom'

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

// The plot reflected across the vertical (axis 'x') or horizontal (axis 'y') line at `about` (a coordinate on that axis, in metres: the same one
// the rooms were flipped about). Its size is not touched; it is kept to the millimetre like every plot. No plot (null) stays none, and a
// plot that cannot be flipped (a bad axis or line) comes back as it was.
export function flipPlot(plot, axis, about) {
  const kept = cleanPlot(plot)
  if (!kept || !FLIP_AXES.includes(axis) || !isNumber(about)) return kept
  return cleanPlot(axis === 'x' ? { ...kept, x: 2 * about - kept.x - kept.width } : { ...kept, y: 2 * about - kept.y - kept.height })
}

// Where north points once the plan is flipped. North is whole degrees clockwise from the top of the plan, so a mirror turns it the way it
// turns every direction: flipping left to right makes 90 (right) into 270 (left) and leaves up and down alone (n -> -n), flipping top to
// bottom makes up into down and leaves right and left alone (n -> 180 - n). "Not set" (null) stays not set.
export function flipNorth(north, axis) {
  const kept = cleanNorth(north)
  if (kept === null || !FLIP_AXES.includes(axis)) return kept
  return cleanNorth(axis === 'x' ? -kept : 180 - kept)
}
