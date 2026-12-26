// Which rooms have their walls planned together with their neighbours (see wallPlan.js): plain and L-shaped rooms that are
// not turned. A turned room, or a four-sided one, keeps one slab per wall.
export function isPlannable(room) {
  return (room.shape ?? 'rect') !== 'quad' && !room.rotation
}
