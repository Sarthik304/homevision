import { useNaturalPatch } from './useNaturalLook'

// A <meshStandardMaterial> that wears the Natural look: `spec` (see utils/naturalLook.js) says how, and every other prop is the material's own.
// With the look switched off, or no `spec`, it is exactly the plain material it would have been, so the Off view is the view the 3D has always had.
// `physical` makes it a <meshPhysicalMaterial> instead, for a paint finish that needs a clear coat, a sheen or a pearly shine (utils/paintMaterial.js).
export default function NaturalMaterial({ spec = null, physical = false, ...props }) {
  const patch = useNaturalPatch(spec)
  return physical ? <meshPhysicalMaterial key={patch?.key} {...props} {...patch?.props} /> : <meshStandardMaterial key={patch?.key} {...props} {...patch?.props} />
}
