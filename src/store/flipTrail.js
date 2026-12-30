// Undo and redo only swap the rooms (see useHouseStore.js), but flipping the whole plan also flips the plot and the north arrow. So that going back
// over such a flip puts them back too, each flip is remembered here: which list of rooms it came from, which it made, and what the plot and north
// were on each side. Undo or redo across that very step then restores them; any other step leaves the plot and north alone (the plot is not part
// of history, so something done to it in between is not lost by an undo that has nothing to do with it).
import { flipNorth, flipPlot } from '../utils/flipPlan'
import { samePlot } from '../utils/plot'

const links = new WeakMap() // a list of rooms -> [{ other, axis, about, plan: { plot, north } as they were with this list of rooms }]

const link = (rooms, entry) => links.set(rooms, [...(links.get(rooms) ?? []), entry])

// the whole plan was flipped: `before` became `after`. `flipped` is what planFlip gives: { axis, about, from: { plot, north }, to: { plot, north } }.
export function rememberFlip(before, after, { axis, about, from, to }) {
  link(before, { other: after, axis, about, plan: from })
  link(after, { other: before, axis, about, plan: to })
}

// What to put in `plot` and `north` when undo or redo takes the plan from the rooms `current` to the rooms `target`: nothing ({}) unless that is a step
// across a whole-plan flip. Where the plot and north are still as that step left them they are put back exactly as they were; if they were changed
// since, they are flipped the same way the rooms were, so they follow.
export function planAcrossFlip(current, target, { plot, north }) {
  const here = (links.get(current) ?? []).find((entry) => entry.other === target)
  const there = (links.get(target) ?? []).find((entry) => entry.other === current)
  if (!here || !there) return {}
  return {
    plot: samePlot(plot, here.plan.plot) ? there.plan.plot : flipPlot(plot, here.axis, here.about),
    north: north === here.plan.north ? there.plan.north : flipNorth(north, here.axis),
  }
}
