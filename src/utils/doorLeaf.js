// A doorway is only a gap in the wall; this is the door itself — a leaf hinged at the start of the
// opening, standing open square to the wall and swung into the room (the same swing the 2D plan draws).
// Two rooms sharing a doorway both list the door, but there is one door: the first room that lists it owns
// it (draws it, and it is solid in the walkthrough).
export const DOOR_LEAF_THICKNESS = 0.04 // meters
export const DOOR_LEAF_HEIGHT = 2.06 // a hair under the 2.1 m opening
export const DOOR_LEAF_HOLD = 0.02 // how far the leaf's hinge edge sits in from the opening's edge: clear of the frame

// the id of the room that owns door `doorId`, or undefined when no room lists it
export function doorOwnerId(rooms, doorId) {
  return rooms.find((room) => (room.doors ?? []).some((d) => d.id === doorId))?.id
}

// the doors of `room` that it owns (every door, when it isn't one of `rooms`)
export function ownedDoors(room, rooms) {
  return (room.doors ?? []).filter((door) => {
    const owner = doorOwnerId(rooms, door.id)
    return owner === undefined || owner === room.id
  })
}

// A window in a wall two rooms share is listed by both and is one window: the first room that lists it owns it
// (draws its glass and its symbol on the plan); both rooms still cut the opening through their half of the wall.
export function ownedWindows(room, rooms) {
  return (room.windows ?? []).filter((win) => {
    const owner = rooms.find((r) => (r.windows ?? []).some((w) => w.id === win.id))?.id
    return owner === undefined || owner === room.id
  })
}
