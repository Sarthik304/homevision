// What a double-tap in the walkthrough means: the first thing the tap's ray meets, if it is something that can be edited. Things that can be
// edited carry a function at `userData.walkTap` (a wall, the floor, a piece of furniture: see Room3D.jsx); it is called with where and how the
// ray met it, and does what a double-click on that thing does in the 3D view. Whatever else the ray meets first (a ceiling, a stair, a lamp) is
// in the way, so it edits nothing rather than reaching through it to something the tap was not on. Framework-free: it only reads `.parent`,
// `.visible` and `.userData`, so it is tested with plain objects.

const hidden = (object) => {
  for (let o = object; o; o = o.parent) if (o.visible === false) return true
  return false
}

// the nearest thing in the way of the ray that can be seen, and the nearest thing that carries `walkTap` above it in the scene
function tappable(object) {
  for (let o = object; o; o = o.parent) if (typeof o.userData?.walkTap === 'function') return o.userData.walkTap
  return null
}

// `hits` are what a raycaster gives (nearest first, each { object, point, distance }) -> { act, hit } or null
export function pickWalkTarget(hits) {
  const seen = (hits ?? []).filter((hit) => hit?.object && !hidden(hit.object))
  const nearest = seen.reduce((best, hit) => (best === null || hit.distance < best.distance ? hit : best), null)
  if (!nearest) return null
  const act = tappable(nearest.object)
  return act ? { act, hit: nearest } : null
}
