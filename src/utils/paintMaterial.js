import { Color } from 'three'

// What a paint finish (constants/paintFinishes.js) does to a wall's material, as the props to put on it. `hex` is the colour the wall is painted:
// a finish never changes which colour that is (the metallic paint, which loses some of its colour to the metal in it, is lifted to make up for it),
// `bump` is the finish's shared bumps texture (utils/paintTextures.js), or null while it is not ready. Matt paint (null) gives no props at all, so a
// wall with none is the plain material it has always been. `physical` is not a material prop: it says the material must be a MeshPhysicalMaterial
// (see NaturalMaterial).
const WHITE = new Color('#ffffff')
const lighter = (hex, by) => `#${new Color(hex).lerp(WHITE, by).getHexString()}`

// the metal in a metallic paint takes a little of its colour, so the paint is made this much lighter to make up for it
export const METALLIC_LIFT = 1.12

export function paintMaterialProps(finish, hex, bump = null) {
  if (!finish) return {}
  const props = { roughness: finish.roughness }
  if (finish.physical) props.physical = true
  if (finish.clearcoat !== undefined) Object.assign(props, { clearcoat: finish.clearcoat, clearcoatRoughness: finish.clearcoatRoughness })
  if (finish.metalness !== undefined) props.metalness = finish.metalness
  if (finish.sheen !== undefined) Object.assign(props, { sheen: finish.sheen, sheenRoughness: finish.sheenRoughness, sheenColor: lighter(hex, 0.3) })
  if (finish.pearl) {
    // a pearly shine: its reflection is a lighter shade of the paint, and the paint itself is lifted a little to make up for the metal in it
    Object.assign(props, { specularColor: lighter(hex, 0.6), specularIntensity: 1, ior: 1.9 })
    props.color = `#${new Color(hex).multiplyScalar(METALLIC_LIFT).getHexString()}`
  }
  if (finish.bump && bump) Object.assign(props, { normalMap: bump, normalScale: [finish.bumpScale ?? 1, finish.bumpScale ?? 1] })
  return props
}
