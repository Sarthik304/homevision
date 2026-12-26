import { sanitizeRooms } from './sanitizeRooms'
import { repairSharedOpenings } from './sharedOpenings'
import { UNIT_OPTIONS } from './units'
import { DEFAULT_LIGHT_TONE, isLightTone } from './lighting'
import { cleanNorth } from './planKey'
import { cleanCutHeight } from './cutaway'
import { cleanPlot } from './plot'
import { cleanBrief } from './brief'

// The house you're working on is kept in the browser (localStorage) as you edit, so a refresh, a
// closed tab or a phone that reclaims the page doesn't throw it away. Storage can be blocked
// (private window, site data off) or full (large pictures), so every access is guarded: the app just
// carries on without saving.
const KEY = 'homevision:autosave'

// -> { rooms, unit, darkMode, lightTone, roomLabels, dimensionLines, north, cutHeight, plot, brief } as last saved, or null when there is nothing usable
export function readAutosave() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY))
    const rooms = repairSharedOpenings(sanitizeRooms(data?.rooms)) // same checks as a design loaded from the database
    if (!rooms) return null
    return {
      rooms,
      unit: UNIT_OPTIONS.some((option) => option.key === data.unit) ? data.unit : undefined,
      darkMode: data.darkMode === true,
      lightTone: isLightTone(data.lightTone) ? data.lightTone : DEFAULT_LIGHT_TONE,
      roomLabels: data.roomLabels !== false,
      dimensionLines: data.dimensionLines === true,
      north: cleanNorth(data.north),
      cutHeight: cleanCutHeight(data.cutHeight),
      plot: cleanPlot(data.plot),
      brief: cleanBrief(data.brief),
    }
  } catch {
    return null
  }
}

export function writeAutosave({ rooms, unit, darkMode, lightTone, roomLabels, dimensionLines, north, cutHeight, plot, brief }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: 1, rooms, unit, darkMode, lightTone, roomLabels, dimensionLines, north: north ?? null, cutHeight: cutHeight ?? null, plot: plot ?? null, brief: brief ?? null }))
    return true
  } catch {
    return false
  }
}

export function clearAutosave() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // nothing to clear
  }
}
