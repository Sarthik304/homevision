import { useEffect, useMemo } from 'react'
import { stairColumn } from '../../utils/stairs'
import { stairBodyGeometry, stairRailGeometry } from '../../utils/stairMeshes'
import { stairFinish } from '../../utils/stairStyle'
import { useStairMaterials } from './stairMaterials'

// frees a geometry when it is replaced or the stair goes
function useDisposed(geometry) {
  useEffect(() => () => geometry?.dispose(), [geometry])
}

// A stair drawn in its room, built in its own footprint, which sits at its place in the room: the steps (solid blocks, or open slabs on
// slim beams, in the stair's finish: wood, concrete, stone or steel), and along each open side its railing (thin bars, glass under a slim bar,
// a solid wall, or none). A stair with none of these set is drawn as stairs always were. The shapes are built in utils/stairMeshes.js and
// the materials are shared between stairs (stairMaterials.js).
export default function Stairs3D({ room, stair, color, railColor }) {
  const finish = stairFinish(stair)
  const body = useMemo(() => stairBodyGeometry(stair), [stair])
  const railing = useMemo(() => stairRailGeometry(stair), [stair])
  const column = useMemo(() => stairColumn(stair), [stair])
  useDisposed(body)
  useDisposed(railing.bars)
  useDisposed(railing.glass)
  useDisposed(railing.wall)
  const materials = useStairMaterials(finish, color, railColor)
  if (!materials) return null
  return (
    <group position={[stair.x - room.width / 2, 0, stair.y - room.height / 2]}>
      {body && <mesh geometry={body} material={materials.steps} castShadow receiveShadow />}
      {column && (
        <mesh position={[column.x, column.height / 2, column.y]} material={materials.bar} castShadow>
          <cylinderGeometry args={[column.radius, column.radius, column.height, 20]} />
        </mesh>
      )}
      {railing.bars && <mesh geometry={railing.bars} material={materials.bar} castShadow />}
      {railing.wall && <mesh geometry={railing.wall} material={materials.steps} castShadow receiveShadow />}
      {railing.glass && <mesh geometry={railing.glass} material={materials.glass} />}
    </group>
  )
}
