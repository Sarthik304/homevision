const DEAD_ZONE = 0.15 // fraction of the stick's travel that does nothing, so a resting thumb doesn't drift
const FULL_SPEED_AT = 0.9 // pushing this far (not necessarily all the way) is already top speed

// Turns where a thumb is relative to the stick's centre into walking input.
// dx/dy are pixels from the centre (y grows downward, as on screen) and `travel` is how far the
// knob can move. Returns forward/strafe in -1…1 — pushed halfway means half speed — plus the offset
// to draw the knob at, held inside the stick's circle.
export function joystickInput(dx, dy, travel) {
  const distance = Math.hypot(dx, dy)
  if (distance === 0) return { forward: 0, strafe: 0, knobX: 0, knobY: 0 }

  const reach = Math.min(1, distance / travel)
  const ux = dx / distance
  const uy = dy / distance
  const knob = { knobX: ux * reach * travel, knobY: uy * reach * travel }
  if (reach < DEAD_ZONE) return { forward: 0, strafe: 0, ...knob }

  // eases in from the edge of the dead zone, so speed grows smoothly instead of jumping
  const strength = Math.min(1, (reach - DEAD_ZONE) / (FULL_SPEED_AT - DEAD_ZONE))
  return { forward: -uy * strength, strafe: ux * strength, ...knob }
}
