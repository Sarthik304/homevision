import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { MIN_BOX_SIDE, drawBoxLabel } from '../../utils/furnitureLabel'

// A custom item's name written on top of its box, so you can tell what the box is: one flat plane lying just above the top, with the
// name drawn on a small canvas (no font file and no page elements to keep in step with the camera, and walls hide it as they hide the
// box). The name runs along the longer side of the box. A box too small to read a name on has none.

export default function BoxLabel({ text, width, depth, height }) {
  const long = Math.max(width, depth)
  const short = Math.min(width, depth)
  const along = depth > width // (the name runs along the depth of a box that is deeper than it is wide)
  const texture = useMemo(() => {
    if (short < MIN_BOX_SIDE || !text) return null
    const canvas = document.createElement('canvas')
    drawBoxLabel(canvas, text, long, short)
    const made = new CanvasTexture(canvas)
    made.colorSpace = SRGBColorSpace
    return made
  }, [text, long, short])
  useEffect(() => () => texture?.dispose(), [texture])
  if (!texture) return null
  return (
    <mesh position={[0, height + 0.004, 0]} rotation={[-Math.PI / 2, 0, along ? Math.PI / 2 : 0]} raycast={() => null}>
      <planeGeometry args={[long, short]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  )
}
