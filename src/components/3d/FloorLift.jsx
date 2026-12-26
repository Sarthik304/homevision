import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { levelElevation, levelName } from '../../constants/levels'
import { LABEL_HEIGHT_PX, drawFloorLabel } from '../../utils/floorLabel'
import { liftOf } from '../../utils/floorSpread'
import { prefersReducedMotion } from '../../utils/reducedMotion'

const noRaycast = () => null // a name tag is only to look at: a click goes through it
const NEAR = 0.003 // metres: close enough to be there
const EASE_PER_SECOND = 9 // how fast the floors close in on where they are going
const STAGGER = 1.2 // metres each floor's name tag is moved along the edge from the one below

// Eases the gap between floors (a ref, `gapRef`, in metres) towards `target`. During a walk (`snap`) the floors are back together at
// once: a walk is always through the real, stacked house, so it must never see them apart.
export function SpreadDriver({ gapRef, target, snap }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    invalidate() // (a view that only draws when something changed needs a nudge to start)
  }, [target, snap, invalidate])
  useFrame((_, delta) => {
    const before = gapRef.current
    if (before === target) return
    const jump = snap || prefersReducedMotion()
    const next = jump || Math.abs(target - before) < NEAR ? target : before + (target - before) * (1 - Math.exp(-Math.min(delta, 0.1) * EASE_PER_SECOND))
    gapRef.current = next
    invalidate() // (and once more after the last step, so every floor is drawn where it ended up)
  })
  return null
}

// A floor of the house, lifted by `level` gaps: it stands where it always does when the floors are together.
export function FloorLift({ level, gapRef, children }) {
  const group = useRef(null)
  useFrame(() => {
    if (group.current) group.current.position.y = liftOf(level, gapRef.current)
  })
  return (
    <group ref={group} position={[0, liftOf(level, gapRef.current), 0]}>
      {children}
    </group>
  )
}

// Holds what belongs only to the house with its floors together (the roof): it is out of sight while they are apart.
export function WhileTogether({ gapRef, children }) {
  const group = useRef(null)
  useFrame(() => {
    if (group.current) group.current.visible = gapRef.current < NEAR
  })
  return (
    <group ref={group} visible={gapRef.current < NEAR}>
      {children}
    </group>
  )
}

// A name tag beside a floor, at the corner nearest the way the 3D view opens (each one a little further along the edge than the one
// below, so looking straight down they do not sit on each other); it rides up with its floor and is there only while the floors are
// apart. A picture in the scene that keeps the same size on screen at any zoom.
export function FloorLabel({ level, gapRef, corner, color }) {
  const sprite = useRef(null)
  const name = levelName(level)
  const { background, border, ink } = { background: color.bg, border: color.text, ink: color.text }
  const label = useMemo(() => drawFloorLabel(name, { background, border, ink }), [name, background, border, ink])
  const texture = useMemo(() => {
    if (!label) return null
    const made = new CanvasTexture(label.canvas)
    made.colorSpace = SRGBColorSpace
    return made
  }, [label])
  useEffect(() => () => texture?.dispose(), [texture])
  const viewHeight = useThree((s) => s.size.height)
  const fov = useThree((s) => s.camera.fov)
  const tall = (LABEL_HEIGHT_PX / Math.max(1, viewHeight)) * 2 * Math.tan((fov * Math.PI) / 360) // (what a sprite's scale means without perspective)
  const heightNow = () => levelElevation(level) + liftOf(level, gapRef.current) + 0.4 // (a little above the floor it names)
  useFrame(() => {
    if (!sprite.current) return
    sprite.current.visible = gapRef.current > NEAR
    sprite.current.position.y = heightNow()
  })
  if (!texture) return null
  return (
    <sprite ref={sprite} visible={gapRef.current > NEAR} position={[corner[0], heightNow(), corner[1] - level * STAGGER]} scale={[tall * label.aspect, tall, 1]} center={[0, 0.5]} renderOrder={20} raycast={noRaycast}>
      <spriteMaterial map={texture} sizeAttenuation={false} depthTest={false} transparent toneMapped={false} />
    </sprite>
  )
}
