import { useEffect, useMemo } from 'react'
import { ROOF_COLORS } from '../../constants/roof'
import { STOREY_HEIGHT } from '../../constants/levels'
import { parapetSpec, roofSpec } from '../../utils/naturalLook'
import NaturalMaterial from './NaturalMaterial'
import { createFloorTexture } from '../../utils/floorTextures'
import { roofGeometry } from '../../utils/roofGeometry'
import { roofInputs, roofPlan } from '../../utils/roofPlan'

const noRaycast = () => null // the roof is only to look at: a click goes through it to the room beneath, as it does with no roof

// the Natural look (see utils/naturalLook.js; NaturalMaterial leaves it out when it is off): the surface is mottled like gravelly screed, and the wall
// round the edge has a damp stain at its foot where the rain runs down onto the roof (it repeats every storey, so it sits on every level's roof)
const SURFACE_LOOK = roofSpec('roof')
const EDGE_LOOK = parapetSpec('roof', { period: STOREY_HEIGHT, offset: 0.003 })

// The roof over the house: its surface (a screed for 'roof', tiles for 'terrace') and the wall that goes up round its edge, from the
// walls below to the top of the parapet (low on a roof, tall on a terrace), painted like the rooms' outside walls. Drawn inside
// the house's group, in plan coordinates. Only the parts of the house that have no room above get a roof (see utils/roofPlan.js).
// The roof's surface casts no shadow into the rooms (its edge wall's shadow falls on the roof), so switching it on does not make
// the inside darker; on a walk (`shadows` off) nothing of it casts a shadow at all, and the rooms are lit just as they were.
export default function Roof3D({ rooms, mode, shadows = true }) {
  // only what the roof depends on, as text, so moving a chair does not rebuild it
  const key = JSON.stringify(roofInputs(rooms))
  const plan = useMemo(() => {
    try {
      return roofPlan(JSON.parse(key))
    } catch {
      return [] // a plan the roof cannot be worked out for just has no roof, rather than taking the whole 3D view down with it
    }
  }, [key])
  const shapes = useMemo(() => roofGeometry(plan, mode), [plan, mode])
  useEffect(
    () => () => {
      shapes.surface?.dispose()
      shapes.edges.forEach(({ geometry }) => geometry?.dispose())
    },
    [shapes]
  )
  // the tile pattern, one metre to a repeat (the roof's texture coordinates are in metres)
  const tiles = useMemo(() => (mode === 'terrace' ? createFloorTexture('tile', 1, 1) : null), [mode])
  useEffect(() => () => tiles?.dispose(), [tiles])

  return (
    <group>
      {shapes.surface && (
        <mesh geometry={shapes.surface} receiveShadow raycast={noRaycast}>
          <NaturalMaterial key={mode} spec={SURFACE_LOOK} color={mode === 'terrace' ? ROOF_COLORS.terrace : ROOF_COLORS.roof} map={tiles} roughness={mode === 'terrace' ? 0.7 : 0.95} />
        </mesh>
      )}
      {shapes.edges.map(({ color, geometry }) => (
        <mesh key={color} geometry={geometry} castShadow={shadows} receiveShadow raycast={noRaycast}>
          <NaturalMaterial spec={EDGE_LOOK} color={color} roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}
