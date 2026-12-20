// A doorway is only a gap in the wall; this is the door itself — a leaf hinged at the start of the
// opening, standing open square to the wall and swung into the room (the same swing the 2D plan draws).
// Two rooms sharing a doorway both list the door, but there is one door: the first room that lists it owns
// it (draws it, and it is solid in the walkthrough).
export const DOOR_LEAF_THICKNESS = 0.04 // meters
export const DOOR_LEAF_HEIGHT = 2.06 // a hair under the 2.1 m opening
export const DOOR_LEAF_HOLD = 0.02 // how far the leaf's hinge edge sits in from the opening's edge: clear of the frame

// Where a door's leaf hangs. It is hinged at the start of its opening and shuts along it; `hinge` says otherwise for a door
// at the very end of a wall, where the open leaf would stand inside the wall it meets: { end: true } hinges it at the
// far end instead, and `inset` moves the hinge that far in from the end it is at (the leaf is that much shorter), so the
// open leaf rests against the wall with a little room to spare instead of in it.
export const NO_HINGE = { end: false, inset: 0 }
// -> { edge: where the hinge is along the wall, reach: the leaf's length, along: which way the shut leaf runs from it (1 or -1) }
export function leafPlacement(start, end, hinge = NO_HINGE) {
  const reach = end - start - DOOR_LEAF_HOLD - hinge.inset
  return hinge.end
    ? { edge: end - DOOR_LEAF_HOLD - hinge.inset, reach, along: -1 }
    : { edge: start + DOOR_LEAF_HOLD + hinge.inset, reach, along: 1 }
}

// the id of the room that owns door `doorId`, or undefined when no room lists it
export function doorOwnerId(rooms, doorId) {
  return rooms.find((room) => (room.doors ?? []).some((d) => d.id === doorId))?.id
}

// The doors of `room` that it draws (every door, when it isn't one of `rooms`). A doorway two rooms share is one
// door: by default the first room that lists it draws it, swinging into itself. One set to open the other way is
// drawn by the other room instead, as an ordinary swing into that room, so the leaf always lies in the room it
// swings into. A door nobody shares that opens the other way swings out of its room (and keeps its `flip`).
export function ownedDoors(room, rooms) {
  return (room.doors ?? []).flatMap((door) => {
    const listers = rooms.filter((r) => (r.doors ?? []).some((d) => d.id === door.id))
    if (listers.length < 2 || !listers.some((r) => r.id === room.id)) return [door]
    const flipped = Boolean(listers[0].doors.find((d) => d.id === door.id).flip) // (both halves say the same; the first one decides)
    const drawer = flipped ? listers[1] : listers[0]
    return drawer.id === room.id ? [{ ...door, flip: false }] : []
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
