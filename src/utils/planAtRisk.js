import { INITIAL_ROOMS } from '../constants/initialLayout'
import { levelCount } from '../constants/levels'
import { sameBrief } from './brief'
import { samePlot } from './plot'

// "14 rooms on 2 floors"
export const planSizeText = (rooms) => `${rooms.length} room${rooms.length === 1 ? '' : 's'}${levelCount(rooms) > 1 ? ` on ${levelCount(rooms)} floors` : ''}`

// Is the plan on screen one that only this browser has, or one with edits the account does not have? That is the plan something
// must ask about before it is replaced or left behind. Not counted: an empty plot, the sample home nobody has changed (it is
// always one click away), and somebody else's shared design (it is theirs, and its link still works).
// `savedRooms`, `savedNorth`, `savedCutHeight`, `savedPlot` and `savedBrief` are what the designs store holds from the last save or open (null: never).
export function planOnlyHere({ rooms, north, cutHeight, plot = null, brief = null, savedRooms, savedNorth, savedCutHeight, savedPlot = null, savedBrief = null, sharedDesign }) {
  if (sharedDesign) return false
  if (!Array.isArray(rooms) || rooms.length === 0) return false
  if (rooms === INITIAL_ROOMS) return false
  return savedRooms !== rooms || savedNorth !== north || savedCutHeight !== cutHeight || !samePlot(savedPlot, plot) || !sameBrief(savedBrief, brief)
}
