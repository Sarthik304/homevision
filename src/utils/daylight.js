// Hints about light and air: for each room, which way its outside windows face, and a plain word where the room may be short of
// daylight or fresh air. They are rules of thumb and nothing more: hints to think about, never a verdict and never a building rule,
// and nothing is blocked or changed because of them. Worked out from the plan each time (nothing here is saved with it, printed
// or exported). Framework-free, for testing; LightAirCard.jsx shows it.
//
// The rules of thumb:
//   - a room people live in wants daylight: windows on outside walls of about a tenth of the floor area, or more (LIGHT_SHARE)
//   - air crosses a room best when it has windows on more than one side (opposite sides are best): one side is poor
//   - a kitchen, toilet or bathroom wants an outside window (or else an exhaust fan) to let out steam, smoke and smells
//   - sun from the west comes in hot in the afternoon; sun from the east is the gentle morning kind
// Which way a window faces needs north, which is only ever what the person set (see compass.js); without it the rest still works.
import { WALL_HEIGHT } from '../constants/levels'
import { roomArea } from './areas'
import { facingName, joinWords, pointOf } from './compass'
import { MIN_WINDOW_WALL, outsideOf } from './outsideOpenings'
import { HABITABLE, roomUseOf } from './roomUse'

export const LIGHT_SHARE = 0.1 // windows of about a tenth of the floor, or more
const DEFAULT_WINDOW_HEIGHT = 1.2 // metres: the height of a window that was saved without one

const sideOf = (angle) => pointOf(angle) // which of the eight directions on the plan a wall faces (does not need north)

// The hints for one room: `use` is what it is for (roomUse.js), `out` what outsideOf() says about it.
function hintsFor(room, use, out, north) {
  const windows = out.windows.map((w) => ({ ...w, area: w.width * Math.min(w.height ?? DEFAULT_WINDOW_HEIGHT, WALL_HEIGHT) }))
  const openSides = out.walls.filter((w) => !w.enabled && w.outerLength >= MIN_WINDOW_WALL)
  const outsideSides = new Set(out.walls.filter((w) => w.enabled && w.outerLength >= MIN_WINDOW_WALL).map((w) => sideOf(w.angle)))
  const sides = new Set([...windows.map((w) => sideOf(w.angle)), ...openSides.map((w) => sideOf(w.angle))])
  const floor = roomArea(room)
  const windowArea = windows.reduce((sum, w) => sum + w.area, 0)
  const share = floor > 0 ? windowArea / floor : 0
  const names = windows.map((w) => facingName(w.angle, north))
  const faces = north === null ? [] : [...new Set(names)].filter(Boolean)
  const hints = []
  const say = (code, text) => hints.push({ code, text })
  const kitchen = use === 'kitchen'
  const bathroom = use === 'bathroom'

  if (windows.length === 0 && openSides.length === 0) {
    const door = out.doors.length > 0
    if (outsideSides.size === 0) {
      say('no-outside-wall', bathroom ? 'No wall of this room faces outside. Without a window, a toilet or bathroom usually needs an exhaust fan or a vent shaft to stay fresh.' : 'No wall of this room faces outside, so it can only borrow light and air from the rooms around it.')
    } else if (bathroom) {
      say('no-window', 'No window on an outside wall. A toilet or bathroom stays fresher with a window or an exhaust fan.')
    } else if (kitchen) {
      say('no-window', 'No window on an outside wall. A kitchen with no outside window holds in heat, smoke and smells: a window or an exhaust fan helps.')
    } else if (door) {
      say('no-window', 'No window on an outside wall, only a door to the outside, so light and air come in only while it is open.')
    } else {
      say('no-window', 'No window on an outside wall. A room like this usually wants daylight and fresh air: a window on an outside wall would help.')
    }
    return { hints, windows, faces, share, floor, windowArea }
  }

  if (!bathroom && windows.length > 0 && sides.size === 1) {
    if (outsideSides.size >= 2) say('one-side', 'Windows on one side only: cross-ventilation is poor. A window on another outside wall (opposite is best) would let air pass through.')
    else say('one-side', 'Only one wall faces outside, so cross-ventilation is limited. Leaving the inner doors open can help.')
  }
  if (!bathroom && openSides.length === 0 && floor > 0 && share < LIGHT_SHARE) {
    say('small-windows', `Window area is about ${Math.floor(share * 100 + 1e-9)}% of the floor area. A common rule of thumb is a tenth or more, so a larger or extra window may help.`)
  }
  if (north !== null && HABITABLE.includes(use)) {
    if (faces.includes('west') || faces.includes('south-west')) {
      say('afternoon-sun', `Windows face ${joinWords(faces.filter((f) => f === 'west' || f === 'south-west'))}: strong afternoon sun, which can heat the room. A shade, a curtain or a smaller window on that side helps.`)
    }
    if (faces.includes('east') || faces.includes('north-east')) {
      say('morning-sun', `Windows face ${joinWords(faces.filter((f) => f === 'east' || f === 'north-east'))}: gentle morning sun.`)
    }
  }
  return { hints, windows, faces, share, floor, windowArea }
}

// -> { rooms: [{ room, use, level, faces, share, windowCount, hints: [{ code, text }] }], notSure: [room names] }
//   rooms:   every room the hints speak about, in plan order (rooms with an empty `hints` list have nothing to point out)
//   notSure: the names of rooms whose name is not one we recognise (they get no hint at all)
// `north` is degrees clockwise from the top of the plan, or null when it is not set (the windows' directions are then left out).
export function lightAndAir(rooms, northSetting = null) {
  const north = typeof northSetting === 'number' && Number.isFinite(northSetting) ? northSetting : null
  const outside = outsideOf(rooms)
  const result = []
  const notSure = []
  rooms.forEach((room) => {
    const use = roomUseOf(room)
    if (use === null) {
      if (typeof room.name === 'string' && room.name.trim()) notSure.push(room.name.trim())
      return
    }
    if (!HABITABLE.includes(use) && use !== 'bathroom') return // (a store, a passage, a balcony, the pooja room: nothing to say)
    const out = outside.get(room.id)
    if (!out || !out.walls.some((w) => w.enabled)) return // (an open area with no walls at all)
    const { hints, windows, faces, share } = hintsFor(room, use, out, north)
    result.push({ room, use, level: room.level ?? 0, faces, share, windowCount: windows.length, hints })
  })
  return { rooms: result, notSure }
}
