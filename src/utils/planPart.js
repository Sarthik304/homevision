// Sharing only part of a plan: one room, a few rooms, or one floor, for a quick opinion ("does this kitchen look right?") without
// sending the whole house. The part is the plan with the other rooms taken out, so it is made of the same rooms, with the same ids
// and floors, and travels the same ways as a whole plan (a link, a file: see planLink.js and planFile.js).
//   - a door or window in a wall that the part shares with a room that is left out is one opening in two rooms (same id in both);
//     with one of them gone it is simply the wall's own opening, still where it was
//   - rooms keep their floor (`level`), so a part from the first floor is still on the first floor
//   - the plot and the brief are not part of it: the land is the whole house's, and the brief is private
// Framework-free, for testing.
import { levelCount, levelName, levelOf } from '../constants/levels'

const MAX_NAME_LENGTH = 80 // (what a link or file keeps of a name)

// the rooms of `rooms` whose ids are in `roomIds`, in their own order
export function planPart(rooms, roomIds) {
  const keep = new Set(roomIds)
  return rooms.filter((room) => keep.has(room.id))
}

// how many doors and windows of the part are in a wall it shares with a room that is left out (each is now just an opening in the wall)
export function openingsToLeftOutRooms(rooms, roomIds) {
  const keep = new Set(roomIds)
  const ids = new Set()
  ;['doors', 'windows'].forEach((key) => {
    const leftOut = new Set(rooms.filter((room) => !keep.has(room.id)).flatMap((room) => (room[key] ?? []).map((item) => item.id)))
    rooms.filter((room) => keep.has(room.id)).forEach((room) => (room[key] ?? []).forEach((item) => leftOut.has(item.id) && ids.add(`${key}:${item.id}`)))
  })
  return ids.size
}

// the floor to open a plan on: the lowest one that has a room (the ground floor, unless the plan is only a part from a higher floor)
export const firstFloorWithRooms = (rooms) => (rooms.length === 0 ? 0 : Math.min(...rooms.map(levelOf)))

const roomsWord = (n) => `${n} ${n === 1 ? 'room' : 'rooms'}`

// The parts that can be offered right now, as [{ key, label, name, roomIds }]: the rooms that are selected, and the floor on
// screen when the house has more than one. `label` is for the list, `what` finishes the sentence "This shares …", `name` is what the part
// is called in the link and the file.
export function partChoices({ rooms, selectedRoomIds = [], activeLevel = 0 }) {
  const choices = []
  const picked = rooms.filter((room) => selectedRoomIds.includes(room.id))
  if (picked.length > 0) {
    choices.push({
      key: 'selected',
      label: picked.length === 1 ? `Just ${picked[0].name}` : `Just the ${picked.length} rooms I picked`,
      what: picked.length === 1 ? `just "${picked[0].name}"` : `just the ${picked.length} rooms you picked`,
      name: picked.length === 1 ? picked[0].name : roomsWord(picked.length),
      roomIds: picked.map((room) => room.id),
    })
  }
  const onFloor = rooms.filter((room) => levelOf(room) === activeLevel)
  if (levelCount(rooms) > 1 && onFloor.length > 0) {
    choices.push({ key: 'floor', label: `Just the floor I'm looking at (${levelName(activeLevel)})`, what: activeLevel === 0 ? 'just the ground floor' : `just level ${activeLevel}`, name: levelName(activeLevel), roomIds: onFloor.map((room) => room.id) })
  }
  return choices
}

// what to call the part: it starts with "Part of", so whoever opens it can see at once that it is not the whole plan
export function partName(planName, part) {
  const base = (planName ?? '').trim() || 'my floor plan'
  const tail = `: ${part.trim()}`.slice(0, 32)
  return `Part of ${base.slice(0, MAX_NAME_LENGTH - 8 - tail.length)}${tail}`
}
