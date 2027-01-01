import { useLayoutEffect, useMemo, useRef } from 'react'
import { Object3D } from 'three'
import { boxMiddle, liftOf, lightRig, patchBox, pieceBox, pieceKind } from '../../utils/previewFrame'
import FurnitureParts from './FurnitureParts'
import { fadeTexture } from './previewFadeTexture'
import { Block, LegoBedMesh, SofaMesh } from './Room3D'

// One piece of furniture on a small stage, for the picture the furniture picker shows of it (see furniturePreviewRenderer.jsx): the piece itself,
// built by the same components the 3D view uses, a soft shadow under it (or, for a piece on the wall or the ceiling, a patch of wall or ceiling
// that fades out at its edges), and three lights: a main one from the front-left and above, a fill from the other side and a rim from behind.
// The lights and the backdrop are the same for every piece so the graphics card keeps its compiled programs from one picture to the next.

// what the piece is made of, as in the 3D view: a list of simple parts, the two toys drawn by hand, or a plain box
function Piece({ preset }) {
  const { width, height, depth, color } = preset
  const kind = pieceKind(preset)
  const mounted = Boolean(preset.mount)
  if (kind === 'parts') return <FurnitureParts parts={preset.model} width={width} height={height} depth={depth} color={color} castShadow={!mounted || preset.mount === 'wall'} type={preset.type} />
  if (kind === 'lego-sofa') return <SofaMesh width={width} height={height} depth={depth} color={color} />
  if (kind === 'lego-bed') return <LegoBedMesh width={width} height={height} depth={depth} color={color} />
  return <Block position={[0, height / 2, 0]} size={[width, height, depth]} color={color} />
}

export default function PreviewScene({ preset }) {
  const box = useMemo(() => pieceBox(preset), [preset])
  const rig = useMemo(() => lightRig(preset), [preset])
  const middle = boxMiddle(box)
  const radius = Math.hypot(box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]) / 2
  const lift = liftOf(preset)
  const mount = preset.mount === 'wall' || preset.mount === 'ceiling' ? preset.mount : null
  const patch = mount ? patchBox(box, mount) : null

  const key = useRef(null)
  const target = useMemo(() => new Object3D(), [])
  const reach = radius * 3 + 2
  // the main light's shadow only has to cover the piece and the ground round it: a tight box keeps the shadow sharp in a small picture
  useLayoutEffect(() => {
    const light = key.current
    if (!light) return
    const camera = light.shadow.camera
    const span = radius * 1.7
    camera.left = -span
    camera.right = span
    camera.top = span
    camera.bottom = -span
    camera.near = reach - radius * 2.5
    camera.far = reach + radius * 2.5
    camera.updateProjectionMatrix()
    light.shadow.needsUpdate = true
  }, [radius, reach])

  const at = (direction, distance) => direction.map((n, k) => middle[k] + n * distance)
  const footprint = Math.max(preset.width, preset.depth)
  return (
    <>
      <hemisphereLight args={['#ffffff', '#b8a896', 0.7]} />
      <directionalLight ref={key} position={at(rig.key, reach)} target={target} intensity={2.0} color="#fff4e6" castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={4} />
      <directionalLight position={at(rig.fill, reach)} target={target} intensity={0.55} color="#dfe9ff" />
      <directionalLight position={at(rig.rim, reach)} target={target} intensity={0.6} color="#ffffff" />
      <primitive object={target} position={middle} />

      <group position={[0, lift, 0]}>
        <Piece preset={preset} />
      </group>

      {!mount && (
        <>
          {/* the shadow the main light throws on the ground, and a soft dark patch where the piece stands so it is not floating */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow raycast={() => null}>
            <planeGeometry args={[radius * 4, radius * 4]} />
            <shadowMaterial transparent opacity={0.3} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} raycast={() => null}>
            <planeGeometry args={[preset.width + footprint * 0.5, preset.depth + footprint * 0.5]} />
            <meshBasicMaterial color="#000000" transparent opacity={0.3} alphaMap={fadeTexture(0.5)} depthWrite={false} />
          </mesh>
        </>
      )}
      {mount === 'wall' && (
        <mesh position={[patch.x, patch.y, patch.z]} receiveShadow raycast={() => null}>
          <planeGeometry args={[patch.width, patch.height]} />
          <meshStandardMaterial color="#9a9388" roughness={1} transparent opacity={0.5} alphaMap={fadeTexture(0.4)} depthWrite={false} />
        </mesh>
      )}
      {mount === 'ceiling' && (
        <mesh position={[patch.x, patch.y, patch.z]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[patch.width, patch.depth]} />
          <meshBasicMaterial color="#9a9388" transparent opacity={0.5} alphaMap={fadeTexture(0.4)} depthWrite={false} />
        </mesh>
      )}
    </>
  )
}
