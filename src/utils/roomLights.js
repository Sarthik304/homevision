// Which rooms have their light on in the Night view of the 3D view, and where each room's light shines from.
// Like the camera angles saved in Views (utils/savedViews.js) this is a choice of the browser, not part of a design: it is kept in
// this browser's localStorage for each design on its own, and never saved with a plan, put in a share link or sent anywhere. What is
// kept is the rooms that are switched OFF, so a room added later (or a plan never looked at in the Night view) starts with its light on.
// Storage can be blocked or full: then a choice still works until the page is closed, and `writeOff` says it was not kept.
// Framework-free, for testing.
import { labelBox } from './roomLabels'
import { roomArea } from './areas'
import { levelOf } from '../constants/levels'

const KEY = 'homevision:roomlights'
export const MAX_OFF = 200 // rooms kept switched off for one design
const MAX_DESIGNS = 40 // designs that have any: the oldest go first

// the pieces of furniture that are a light: the room's light shines from there, and they glow when it is on
export const LIGHT_FITTINGS = ['ceiling-light', 'pendant-light']
const lightFittingsOf = (room) => (Array.isArray(room.furniture) ? room.furniture : []).filter((item) => LIGHT_FITTINGS.includes(item.type))
export const hasCeilingLight = (room) => lightFittingsOf(room).length > 0

// a room's id: text (ones made by the app) or a number (the sample home's rooms)
const isRoomId = (id) => (typeof id === 'string' && id.length > 0 && id.length <= 80) || (typeof id === 'number' && Number.isFinite(id))

// anything kept earlier (or damaged) -> a list of room ids that is safe to use
export function cleanOff(raw) {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter(isRoomId))].slice(0, MAX_OFF)
}

function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(KEY))
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {}
  } catch {
    return {}
  }
}

export const readOff = (scope) => cleanOff(readAll()[scope])

// -> true when it was kept in this browser
export function writeOff(scope, off) {
  try {
    const all = readAll()
    delete all[scope] // (so the design just changed is the newest)
    const kept = cleanOff(off)
    if (kept.length > 0) all[scope] = kept
    const scopes = Object.keys(all)
    for (const old of scopes.slice(0, Math.max(0, scopes.length - MAX_DESIGNS))) delete all[old]
    localStorage.setItem(KEY, JSON.stringify(all))
    return true
  } catch {
    return false
  }
}

// the rooms on, as the list `off` is the other way round of: switching a room on takes it out, switching it off puts it in
export function withRoom(off, roomId, on) {
  const rest = off.filter((id) => id !== roomId)
  return on ? rest : [...rest, roomId]
}
// every room on, or every one of `roomIds` off (rooms that are no longer in the plan are forgotten)
export const withAll = (roomIds, on) => (on ? [] : cleanOff(roomIds))

// where a room's light shines from, in metres from the middle of the room (as the room's 3D group measures): from its ceiling light(s),
// or the middle of the part of it people use (the larger arm of an L, say) when it has none
export function lightSpot(room) {
  const fittings = lightFittingsOf(room)
  if (fittings.length > 0) {
    const x = fittings.reduce((sum, item) => sum + item.x + item.width / 2, 0) / fittings.length
    const y = fittings.reduce((sum, item) => sum + item.y + item.depth / 2, 0) / fittings.length
    return { x: x - room.width / 2, z: y - room.height / 2 }
  }
  const box = labelBox(room)
  return { x: box.x + box.width / 2 - room.width / 2, z: box.y + box.height / 2 - room.height / 2 }
}

// a point in a room's frame -> house metres on the plan (the room may be turned about its middle: its 3D group is)
export function toHouse(room, spot) {
  const turn = ((room.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  return { x: room.x + room.width / 2 + spot.x * cos - spot.z * sin, z: room.y + room.height / 2 + spot.x * sin + spot.z * cos }
}

// how many rooms may have a real light at once: 3 on a phone, 4 on a laptop (see RoomLights.jsx for why so few)
export const MAX_LAMPS = { phone: 3, laptop: 4 }

// how far a room's light reaches: across the room and a little beyond, which is as far as a light with no shadows should be allowed to go
export const reachOf = (room) => Math.hypot(room.width, room.height) / 2 + 1

// The few rooms that get a real light in the 3D scene (every light costs on every surface, every frame, so there is a small limit):
// the biggest rooms that are on, those on `level` first when it is given (during a walk, the floor being walked).
// -> [{ id, level, x, z, reach }] at most `cap` long. The rooms that are on beyond that still glow (their floor, fittings and windows).
export function pickLamps(rooms, off, cap, level = null) {
  const out = new Set(off)
  return rooms
    .map((room, order) => ({ room, order }))
    .filter(({ room }) => !out.has(room.id) && room.width > 0 && room.height > 0)
    .sort((a, b) => {
      if (level !== null) {
        const near = Number(levelOf(b.room) === level) - Number(levelOf(a.room) === level)
        if (near !== 0) return near
      }
      return roomArea(b.room) - roomArea(a.room) || a.order - b.order
    })
    .slice(0, Math.max(0, cap))
    .map(({ room }) => ({ id: room.id, level: levelOf(room), ...toHouse(room, lightSpot(room)), reach: reachOf(room) }))
}
