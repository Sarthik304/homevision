import { useEffect, useState } from 'react'
import { DoubleSide, MeshStandardMaterial } from 'three'
import { FINISH_LOOK, GLASS_LOOK } from '../../utils/stairStyle'
import { acquireStairTexture, releaseStairTexture } from '../../utils/stairTextures'

// The materials stairs are drawn in: one for each finish and colour, shared by every stair that looks that way (not one for each stair, and
// not made again at each render), counted, and freed when the last stair using one goes. A material that has a picture holds the finish's shared
// picture (see utils/stairTextures.js) for as long as it lives.
const materials = new Map() // key -> { material, users, finish }

// takes hold of the material under `key`, made by `make()` (as { material, finish }, `finish` the picture it holds) if nobody has made it yet
function hold(key, make) {
  let entry = materials.get(key)
  if (!entry) {
    entry = { ...make(), users: 0 }
    materials.set(key, entry)
  }
  entry.users += 1
  return entry.material
}

function release(key) {
  const entry = materials.get(key)
  if (!entry) return
  entry.users -= 1
  if (entry.users > 0) return
  entry.material.dispose()
  if (entry.finish) releaseStairTexture(entry.finish)
  materials.delete(key)
}

// the steps (and a solid railing) of a finish: its colour, or the theme's own stair colour for wood, with the finish's picture over it
function stepsMaterial(finish, themeColour) {
  const look = FINISH_LOOK[finish]
  const material = new MeshStandardMaterial({ color: look.color ?? themeColour, roughness: look.roughness, metalness: look.metalness })
  const map = acquireStairTexture(finish)
  if (map) material.map = map
  return { material, finish: map ? finish : null }
}

// thin bar railings: the theme's trim colour as ever for wood, a darker steel for the other finishes
function barMaterial(finish, trimColour) {
  const look = FINISH_LOOK[finish]
  return { material: look.bar === null ? new MeshStandardMaterial({ color: trimColour }) : new MeshStandardMaterial({ color: look.bar, roughness: 0.5, metalness: 0.35 }) }
}

const glassMaterial = () => ({
  material: new MeshStandardMaterial({ color: GLASS_LOOK.color, transparent: true, opacity: GLASS_LOOK.opacity, side: DoubleSide, depthWrite: false, roughness: 0.15 }),
})

// Takes hold of the materials a stair of `finish` is drawn in: { steps, bar, glass }. Give back what you take with `releaseStairMaterials`.
export function holdStairMaterials(finish, themeColour, trimColour) {
  const stepsKey = `steps|${finish}|${FINISH_LOOK[finish].color ?? themeColour}`
  const barKey = `bar|${finish}|${FINISH_LOOK[finish].bar ?? trimColour}`
  const steps = hold(stepsKey, () => stepsMaterial(finish, themeColour))
  const bar = hold(barKey, () => barMaterial(finish, trimColour))
  const glass = hold('glass', glassMaterial)
  return { steps, bar, glass, keys: [stepsKey, barKey, 'glass'] }
}

export const releaseStairMaterials = ({ keys }) => keys.forEach(release)

// how many materials are held right now (for tests)
export const heldStairMaterials = () => materials.size

// The materials for a stair of `finish`, or null for the instant before they are ready. They are taken hold of when the stair appears (or its
// finish or the theme's colours change) and let go of when it goes.
export function useStairMaterials(finish, themeColour, trimColour) {
  const [held, setHeld] = useState(null)
  useEffect(() => {
    const taken = holdStairMaterials(finish, themeColour, trimColour)
    setHeld(taken)
    return () => releaseStairMaterials(taken)
  }, [finish, themeColour, trimColour])
  return held
}
