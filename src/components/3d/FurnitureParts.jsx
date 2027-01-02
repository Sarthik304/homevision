import { useMemo } from 'react'
import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, SphereGeometry } from 'three'
import { PART_COLORS } from '../../constants/furnitureFittings'
import { naturalExtras, naturalPaint } from '../../utils/naturalParts'
import { separateParts } from '../../utils/partSeparation'
import NaturalMaterial from './NaturalMaterial'
import SoftPart from './SoftPart'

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

// With the Natural look (`look`, from utils/naturalLook.js furnitureLook, is null when it is off) each piece is a hair lighter or darker, shinier,
// than the next of its kind; the leaves of a tree are each their own green and a little irregular (never beyond the footprint), its trunk is barked,
// and a compound wall or a gate's pillars are stained like a wall (see utils/naturalParts.js). `seed` is the piece's id, `type` its catalogue type.
export default function FurnitureParts({ parts, width, height, depth, color, castShadow = true, lamp = null, look = null, seed = '', type = '' }) {
  const lampOn = lamp?.on
  const lampColor = lamp?.color
  const painted = useMemo(
    () => parts.map((part, i) => naturalPaint(paint(part.c, color, lampColor === undefined ? null : { on: lampOn, color: lampColor }), part, i, { look, seed, type })),
    [parts, color, lampOn, lampColor, look, seed, type]
  )
  const extras = useMemo(() => parts.map((part, i) => naturalExtras(part, i, { look, seed, type, width, height, depth })), [parts, look, seed, type, width, height, depth])
  // two faces in one plane flicker (the graphics card cannot tell which is in front): the later part's is put a hair proud of the earlier's
  const placed = useMemo(() => separateParts(parts, width, height, depth), [parts, width, height, depth])
  return (
    <group>
      {placed.map((part, i) => {
        const lyingDown = part.ax === 'z' // (a cylinder along z: the round face is to the front, like a washing machine's door)
        const size = lyingDown ? [part.w * width, part.d * depth, part.h * height] : [part.w * width, part.h * height, part.d * depth]
        const { spec, scale } = extras[i]
        if (part.s === 'pad') {
          // a cushion, a mattress, a pillow: soft, rounded and in cloth (it takes the piece's colour, and the Natural look's tint of it, not its shine)
          return (
            <SoftPart
              key={i}
              size={size}
              radius={part.r}
              puff={part.k}
              round={part.rd === true}
              mat={part.mat}
              color={painted[i].color}
              castShadow={castShadow}
              position={[part.x * width, part.y * height, part.z * depth]}
              rotation={[0, ((part.ry ?? 0) * Math.PI) / 180, 0]}
            />
          )
        }
        return (
          <mesh
            key={i}
            geometry={SHAPES[part.s] ?? UNIT_BOX}
            position={[part.x * width, part.y * height, part.z * depth]}
            rotation={[lyingDown ? QUARTER_TURN : 0, ((part.ry ?? 0) * Math.PI) / 180, 0]}
            scale={scale ? size.map((v, k) => v * scale[k]) : size}
            castShadow={castShadow}
            receiveShadow
          >
            <NaturalMaterial spec={spec} {...painted[i]} />
          </mesh>
        )
      })}
    </group>
  )
}
