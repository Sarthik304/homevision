// Which door the person walking through the house is at, for opening and shutting it with the E key (or the button on a
// touch screen). Pure maths, for testing.
export const DOOR_REACH = 1.4 // metres: how far from the edge of a doorway you can be and still open it
export const FACING_AT_LEAST = 0.45 // cosine of how far to one side of straight ahead a door can be (about 63 degrees)
export const RIGHT_AT_IT = 0.6 // metres: this close to the middle of a doorway, it counts whichever way you are facing
export const SAME_FLOOR = 1.5 // metres: a door more than this above or below your feet is on another floor

// The doorway in `spots` (see doorSpots) that E would open or shut for a walker { x, z, yaw, ground } in house
// coordinates (yaw 0 faces -Z, as in the walkthrough): the nearest one within reach, on this floor, that they are facing
// — or standing right at. null when there is none.
export function pickDoor(spots, walker) {
  const ahead = { x: -Math.sin(walker.yaw), z: -Math.cos(walker.yaw) }
  let best = null
  let bestDistance = Infinity
  for (const spot of spots) {
    if (Math.abs(spot.y - walker.ground) >= SAME_FLOOR) continue
    const dx = spot.x - walker.x
    const dz = spot.z - walker.z
    const distance = Math.hypot(dx, dz)
    if (distance > spot.width / 2 + DOOR_REACH) continue
    const facing = distance < 1e-6 ? 1 : (dx * ahead.x + dz * ahead.z) / distance
    if (distance > RIGHT_AT_IT && facing < FACING_AT_LEAST) continue
    if (distance < bestDistance) {
      best = spot
      bestDistance = distance
    }
  }
  return best
}
