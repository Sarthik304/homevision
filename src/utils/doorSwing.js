// How a door swings in the walkthrough: shut until you open it (with E, see doorInteraction.js), then a leaf standing
// square to the wall, as the 3D view and the 2D plan show every door, until you shut it again. Pure maths, for testing;
// DoorLeaf does the drawing.
export const DOOR_SWING_RATE = 7 // per second: nine tenths of the way open in about a third of a second
export const DOOR_FLUSH = 0.02 // metres: shut, the leaf sits this much deeper in the doorway, flush with the wall face

// one frame of swinging from `open` (0 shut, 1 open) toward `target`: eased, and settling exactly on it
export function swingToward(open, target, dt) {
  const next = target + (open - target) * Math.exp(-DOOR_SWING_RATE * dt)
  return Math.abs(next - target) < 0.002 ? target : next
}

// the leaf's turn about its hinge, in radians: along the wall when shut, swung into the room (the side `insideSign` says) when open
export const leafAngle = (open, insideSign) => -insideSign * (Math.PI / 2) * open

// how far the hinge is moved across the wall's thickness (towards the wall's middle when shut)
export const leafSink = (open, insideSign) => -insideSign * DOOR_FLUSH * (1 - open)
