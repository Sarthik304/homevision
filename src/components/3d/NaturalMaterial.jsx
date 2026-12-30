import { useNaturalPatch } from './useNaturalLook'

// A <meshStandardMaterial> that wears the Natural look: `spec` (see utils/naturalLook.js) says how, and every other prop is the material's own.
// With the look switched off, or no `spec`, it is exactly the plain material it would have been, so the Off view is the view the 3D has always had.
export default function NaturalMaterial({ spec = null, ...props }) {
  const patch = useNaturalPatch(spec)
  return <meshStandardMaterial key={patch?.key} {...props} {...patch?.props} />
}
