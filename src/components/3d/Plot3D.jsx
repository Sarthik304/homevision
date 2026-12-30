import { PLOT_COLORS } from '../../utils/plot'
import { groundSpec, kerbSpec, kerbTint, toned } from '../../utils/naturalLook'
import NaturalMaterial from './NaturalMaterial'
import { useNaturalLook } from './useNaturalLook'

const noRaycast = () => null // the ground is only to look at: a click goes through it, as it does with no plot

const GROUND_Y = -0.03 // metres: just under the ground floor's slab, so rooms stand on it and nothing flickers where they meet
const KERB_WIDTH = 0.14 // metres: how wide the line round the plot is
const KERB_HEIGHT = 0.08 // ...and how high (a low kerb, not a wall)

// The plot in 3D: the land as a flat patch of ground and a low kerb round its edge, drawn inside the house's group in plan coordinates
// (x across, z down the plan). It sits at ground level and below every floor, so the roof or terrace and the Walls slider never meet
// it, and it never takes a click.
export default function Plot3D({ plot, darkMode = false, shadows = true }) {
  const natural = useNaturalLook() // (the Natural look: a lawn of several greens instead of one flat one, and a kerb whose sides differ a little)
  if (!plot) return null
  const colors = darkMode ? PLOT_COLORS.dark : PLOT_COLORS.light
  const { x, y, width, height } = plot
  const middle = [x + width / 2, y + height / 2]
  const edges = [
    { key: 'top', position: [middle[0], KERB_HEIGHT / 2, y], size: [width + KERB_WIDTH, KERB_HEIGHT, KERB_WIDTH] },
    { key: 'bottom', position: [middle[0], KERB_HEIGHT / 2, y + height], size: [width + KERB_WIDTH, KERB_HEIGHT, KERB_WIDTH] },
    { key: 'left', position: [x, KERB_HEIGHT / 2, middle[1]], size: [KERB_WIDTH, KERB_HEIGHT, height - KERB_WIDTH] },
    { key: 'right', position: [x + width, KERB_HEIGHT / 2, middle[1]], size: [KERB_WIDTH, KERB_HEIGHT, height - KERB_WIDTH] },
  ]
  return (
    <group name="plot-3d">
      <mesh position={[middle[0], GROUND_Y, middle[1]]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={shadows} raycast={noRaycast}>
        <planeGeometry args={[width, height]} />
        <NaturalMaterial spec={groundSpec('lawn', middle)} color={colors.ground} roughness={1} />
      </mesh>
      {edges.map(({ key, position, size }) => (
        <mesh key={key} position={position} receiveShadow={shadows} raycast={noRaycast}>
          <boxGeometry args={size} />
          <NaturalMaterial spec={kerbSpec(key)} color={toned(natural, colors.kerb, kerbTint(key))} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}
