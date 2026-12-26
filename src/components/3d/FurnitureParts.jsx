import { useMemo } from 'react'
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, SphereGeometry } from 'three'
import { PART_COLORS } from '../../constants/furnitureFittings'

// A catalogue piece built from its list of simple parts (boxes, cylinders, cones and spheres, see constants/furnitureFittings.js):
// every part is one of a few shared unit shapes, moved and stretched to place, so a piece costs a handful of cheap meshes
// and nothing is loaded. The group's origin is the middle of the piece's footprint at its underside.

const UNIT_BOX = new BoxGeometry(1, 1, 1)
const UNIT_CYLINDER = new CylinderGeometry(0.5, 0.5, 1, 20)
const UNIT_CONE = new ConeGeometry(0.5, 1, 20)
const UNIT_SPHERE = new SphereGeometry(0.5, 16, 12)
const SHAPES = { cyl: UNIT_CYLINDER, cone: UNIT_CONE, sph: UNIT_SPHERE }
const QUARTER_TURN = Math.PI / 2

// what colour a part has: the piece's own colour (a shade darker or lighter on request), one of the stock colours, or a lit surface.
// `lamp`, for a light fitting in the Night view, says whether its room's light is on ({ on, color }): a lit surface then shines in the
// light's colour, and goes dull and dark when the light is off. Without it (by day) a lit surface is as it always was.
function paint(key, body, lamp) {
  if (key === 'body') return { color: body }
  if (key === 'dim') return { color: new Color(body).multiplyScalar(0.78) }
  if (key === 'pale') return { color: new Color(body).lerp(new Color('#ffffff'), 0.4) }
  if (key === 'glow') {
    if (!lamp) return { color: '#fff6d8', emissive: '#ffe9a8', emissiveIntensity: 0.9 }
    return lamp.on ? { color: '#fff6d8', emissive: lamp.color, emissiveIntensity: 2.4 } : { color: '#d8d4c8', emissive: '#000000', emissiveIntensity: 0 }
  }
  return { color: PART_COLORS[key] ?? body }
}

export default function FurnitureParts({ parts, width, height, depth, color, castShadow = true, lamp = null }) {
  const lampOn = lamp?.on
  const lampColor = lamp?.color
  const painted = useMemo(() => parts.map((part) => paint(part.c, color, lampColor === undefined ? null : { on: lampOn, color: lampColor })), [parts, color, lampOn, lampColor])
  return (
    <group>
      {parts.map((part, i) => {
        const lyingDown = part.ax === 'z' // (a cylinder along z: the round face is to the front, like a washing machine's door)
        const size = lyingDown ? [part.w * width, part.d * depth, part.h * height] : [part.w * width, part.h * height, part.d * depth]
        return (
          <mesh
            key={i}
            geometry={SHAPES[part.s] ?? UNIT_BOX}
            position={[part.x * width, part.y * height, part.z * depth]}
            rotation={[lyingDown ? QUARTER_TURN : 0, ((part.ry ?? 0) * Math.PI) / 180, 0]}
            scale={size}
            castShadow={castShadow}
            receiveShadow
          >
            <meshStandardMaterial {...painted[i]} />
          </mesh>
        )
      })}
    </group>
  )
}
