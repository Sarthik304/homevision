// The whole plan as a file you keep: a backup, a way to move to another computer, a plan to hand on. It is JSON, readable by
// a person, and says what its numbers mean. Opening it again goes through the same cleaning as a design from a link, so a
// file that has been edited by hand (or damaged) cannot break the editor.

import { sanitizeRooms } from './sanitizeRooms'
import { repairSharedOpenings } from './sharedOpenings'
import { cleanNorth } from './planKey'
import { cleanCutHeight } from './cutaway'
import { cleanPlot } from './plot'
import { cleanBrief } from './brief'
import { downloadBlob } from './downloadBlob'

export const PLAN_FILE_FORMAT = 'homevision-plan'
export const PLAN_FILE_VERSION = 1
const MAX_FILE_CHARS = 25_000_000 // a plan with a few big pictures on its walls is a few megabytes
const DEFAULT_NAME = 'My floor plan'
const UNITS = ['m', 'yd', 'ft', 'in']

// the plan as the file holds it: the plan, with units and scale written out. (`planFileText` is this as text; the file with all
// of an account's designs keeps one of these for each, see designsFile.js.)
export function planFileData({ name, rooms, unit, north = null, cutHeight = null, plot = null, brief = null }, now = new Date()) {
  return {
    format: PLAN_FILE_FORMAT,
    version: PLAN_FILE_VERSION,
    name: (name ?? '').trim() || DEFAULT_NAME,
    exportedAt: now.toISOString(),
    units: { geometry: 'metres', shownIn: unit },
    scale: '1 unit = 1 metre. In each room x runs left to right and y top to bottom from the room\'s own top-left corner; rotation is in degrees, clockwise. A room\'s x and y place it on the plan. north is the way north points, in degrees clockwise from the top of the plan (null when it was not set). cutHeight is how high the walls are cut in the 3D view (a dollhouse cutaway), in metres above each floor (null: full walls). plot is the land the house stands on, as a rectangle on the same plan as the rooms: x and y are its top-left corner and width and height its size, in metres (null when no plot was set). brief is what the person wrote for their architect (who will live here, must-haves, budget and so on, as plain text; null when nothing was written). Wall thickness is in metres: a room\'s wallThickness is how thick its outside walls are and innerWallThickness the stretches it shares with a neighbour (each absent when it is the usual 0.23, and innerWallThickness absent when it is the same as wallThickness); an interior wall\'s thickness is its own (usually 0.115). Walls are 3 m high unless set lower: a room\'s wallHeights gives the height in metres of each of its walls that is lower (by the wall\'s key: top, right, bottom, left, or notchV and notchH for an L-shaped room), and an interior wall\'s height is its own (both absent when the wall is the full 3 m). Structure: a room\'s columns are posts that stand from floor to ceiling, each with x and y (its middle, in metres from the room\'s top-left corner), size (its side, or its width across when round; absent when it is the usual 0.3 m) and round (true for a round column); a room\'s loadBearing lists the walls the person marked "load-bearing, do not move", by the wall\'s key, each true, and an interior wall\'s own loadBearing is true when it is marked (all absent when nothing is marked). These are the person\'s own notes, not an engineering check: an architect or structural engineer must confirm them. Wallpaper (shown in the 3D view only): a room\'s wallPapers puts a photo over one face of one of its walls, named by the wall and the face (for example top:inside, or left:outside), and an interior wall\'s papers does the same for its front and its back; each is { src (the photo, embedded in the file), mode (fill: one copy stretched over the whole face, or tile: copies repeated like tiles), size (how wide one repeated copy is, in metres) }. Both are absent when no wall has a wallpaper.',
    north,
    cutHeight,
    plot,
    brief,
    rooms,
  }
}

// the file's text
export function planFileText(plan, now = new Date()) {
  return JSON.stringify(planFileData(plan, now), null, 2)
}

// a name for the file on disk: "My floor plan" -> "my-floor-plan.homevision.json"
export function planFileName(name) {
  const slug = (name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  return `${slug || 'floor-plan'}.homevision.json`
}

// what a file holds: { name, rooms, unit, north, cutHeight, plot, brief } (unit: how the plan was being shown, or null; north: degrees, or null; cutHeight: metres, or null for full walls; plot: { x, y, width, height } in metres, or null; brief: what was written for the architect, or null), or throws an Error saying why not, in plain words
export function readPlanFile(text) {
  if (typeof text !== 'string' || text.length > MAX_FILE_CHARS) throw new Error('This file is too big to be a plan.')
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("This isn't a HomeVision plan file. Choose a file saved with \"Download the plan as a file\".")
  }
  const isList = Array.isArray(data)
  if (!isList && (data === null || typeof data !== 'object')) throw new Error("This isn't a HomeVision plan file.")
  if (!isList && data.format !== undefined && data.format !== PLAN_FILE_FORMAT) throw new Error("This isn't a HomeVision plan file.")
  if (!isList && Number.isFinite(data.version) && data.version > PLAN_FILE_VERSION) {
    throw new Error('This file was saved by a newer version of HomeVision. Reload the page to get the latest one, then open it again.')
  }
  const rooms = repairSharedOpenings(sanitizeRooms(isList ? data : data.rooms))
  if (!rooms) throw new Error("The plan in this file is damaged, so it can't be opened.")
  const name = !isList && typeof data.name === 'string' ? data.name.trim().slice(0, 80) : ''
  const unit = !isList && UNITS.includes(data.units?.shownIn) ? data.units.shownIn : null
  return { name: name || DEFAULT_NAME, rooms, unit, north: isList ? null : cleanNorth(data.north), cutHeight: isList ? null : cleanCutHeight(data.cutHeight), plot: isList ? null : cleanPlot(data.plot), brief: isList ? null : cleanBrief(data.brief) }
}

// hands the browser a file to save
export function downloadPlanFile({ name, rooms, unit, north, cutHeight, plot, brief }) {
  downloadBlob(new Blob([planFileText({ name, rooms, unit, north, cutHeight, plot, brief })], { type: 'application/json' }), planFileName(name))
}
