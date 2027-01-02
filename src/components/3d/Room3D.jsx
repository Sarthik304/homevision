import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Path, Plane, PlaneGeometry, Quaternion, SRGBColorSpace, Shape, TextureLoader, Vector3 } from 'three'
import { Edges, Html, Line } from '@react-three/drei'
import useHouseStore from '../../store/useHouseStore'
import { getColors } from '../../theme'
import { getLPolygon } from '../../constants/lshape'
import { getQuadPolygon, quadCornersOf } from '../../constants/quad'
import { faceDepthAt, faceStretch, facingStretches, farFaceDepth, getRoomWallLayout, pieceFace, wallInwardSign, wallsToDraw } from '../../utils/wallGeometry'
import { furnitureInTheWay, inTheWayText } from '../../utils/clearance'
import { furnitureKind } from '../../constants/furniture'
import { bottomOf, mountOf } from '../../utils/furnitureMount'
import { holdPiece, isFigure, isOutside } from '../../utils/furnitureOutside'
import usePeopleStore from '../../store/usePeopleStore'
import FurnitureParts from './FurnitureParts'
import RoomColumns3D from './RoomColumns3D'
import RoomBeams3D from './RoomBeams3D'
import { isBoundaryLoadBearing, isInteriorLoadBearing } from '../../utils/structure'
import { RoomLightContext } from './roomLightContext'
import { LIGHT_FITTINGS, hasCeilingLight, lightSpot } from '../../utils/roomLights'
import BoxLabel from './BoxLabel'
import { leftOver, wallTrimPieces } from '../../utils/wallTrim'
import { getContactShadowTexture } from '../../utils/contactShadow'
import { DOOR_LEAF_HEIGHT, NO_HINGE, leafPlacement, ownedDoors, ownedWindows } from '../../utils/doorLeaf'
import { doorHinges } from '../../utils/walkGeometry'
import DoorLeaf from './DoorLeaf'
import { openingRange } from '../../utils/wallPlan2d'
import { isPlannable, splitByFace } from '../../utils/wallPlan'
import { SLAB_THICKNESS, WALL_HEIGHT, levelElevation, levelOf } from '../../constants/levels'
import { cutPictures, cutTrim, cutWindows, wallTopFor } from '../../utils/cutaway'
import { boundaryHeight, interiorHeight, limitFor } from '../../utils/wallHeight'
import { buildSolidSegments } from '../../utils/wallSolids'
import { ceilingOutlines, stairwellOutlines } from '../../utils/stairs'
import Stairs from './Stairs3D'
import { boxesToGeometry, mergeGeometries } from '../../utils/mergeGeometries'
import { createFloorTexture } from '../../utils/floorTextures'
import { backColour, frontColour, wallColour } from '../../utils/wallFaces'
import { wallFinishOf } from '../../constants/wallFinishes'
import useWallTexture from './useWallTexture'
import usePaintTexture from './usePaintTexture'
import { paintFinishOf } from '../../constants/paintFinishes'
import { paintMaterialProps } from '../../utils/paintMaterial'
import NaturalMaterial from './NaturalMaterial'
import { useFloorLay, useNaturalLook } from './useNaturalLook'
import { doorTint, floorSpec, furnitureLook, roomTint, tintHex, wallSpec } from '../../utils/naturalLook'
import usePaperTexture from './usePaperTexture'
import { paperUVs, splitFace } from '../../utils/wallPaperGeometry'
import { boundaryPaper, interiorPaper } from '../../utils/wallPapers'
import { floorRoughness } from '../../constants/floors'
import { DEFAULT_SILL, DOOR_HEIGHT, isDoorless } from '../../constants/openings'
import { FurnitureSizeForm, PopupHeader } from '../ui/PopupParts'
import { popupCardStyle } from '../ui/uiStyles'
import {
  movePictureToPoint,
  pictureCenterX,
  pictureGrabOffset,
  pictureOppositeCorner,
  resizePictureToPoint,
} from '../../utils/pictureGeometry'

const EPS = 0.001
const INTERIOR_TOP_STEP = 0.003 // meters
const MARK_3D = '#e07b00' // a wall marked load-bearing wears a band of this on its top
const MARK_BAND = 0.06 // metres: how deep the band is
const SLAB_SINK = 0.003 // the slab's top sits this far under the room's floor, so the two surfaces don't flicker
// a rotated or four-sided room's walls overlap at its corners (they aren't planned like other rooms');
// each stops a fraction of a millimetre short of the last so their tops don't flicker against each other,
// and the steps differ from the interior walls' so those can't line up with them either
const CORNER_TOP_STEP = 0.0007 // meters
const FLOOR_SHADOW_DEPTH = 0.4 // meters the soft floor shadow reaches into the room from a wall
const PAPER_ROUGHNESS = 0.9 // wallpaper is matt

const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }

// proportions for a sofa's seat/backrest/armrest breakdown, as fractions of its own bounding box
const SOFA_SEAT_HEIGHT_RATIO = 0.5
const SOFA_BACK_DEPTH_RATIO = 0.18
const SOFA_ARM_WIDTH_RATIO = 0.14
const SOFA_ARM_HEIGHT_RATIO = 0.8

// a box of one colour that casts and catches shadows, `position` its middle
export function Block({ position, size, color, roughness }) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} {...(roughness === undefined ? {} : { roughness })} />
    </mesh>
  )
}

// a sofa built from 4 boxes (seat, backrest, 2 armrests) instead of one slab — the same
// base + backrest + arms breakdown a real sofa build uses, just boxes instead of bricks
export function SofaMesh({ width, height, depth, color }) {
  const armW = width * SOFA_ARM_WIDTH_RATIO
  const backD = depth * SOFA_BACK_DEPTH_RATIO
  const seatH = height * SOFA_SEAT_HEIGHT_RATIO
  const armH = height * SOFA_ARM_HEIGHT_RATIO

  return (
    <group>
      <Block position={[0, seatH / 2, backD / 2]} size={[width - armW * 2, seatH, depth - backD]} color={color} />
      <Block position={[0, height / 2, -depth / 2 + backD / 2]} size={[width, height, backD]} color={color} />
      <Block position={[-width / 2 + armW / 2, armH / 2, 0]} size={[armW, armH, depth]} color={color} />
      <Block position={[width / 2 - armW / 2, armH / 2, 0]} size={[armW, armH, depth]} color={color} />
    </group>
  )
}

// proportions for a LEGO-brick bed: a footboard and headboard strip flank a mattress zone, three
// courses stacked in height (base, mattress-level, and a headboard-only top course), each studded
// course topped with a grid of cylinders — the same layered brick+stud structure as a real LEGO
// build, adapted from a square toy footprint to a real rectangular bed size
const LEGO_BED_END_DEPTH_RATIO = 0.12 // fraction of depth each headboard/footboard strip occupies
const LEGO_BED_STUD_COLS = 8
const LEGO_BED_STUD_MATTRESS_ROWS = 6
const LEGO_BED_STUD_HEIGHT_RATIO = 1.8 / 9.5 // real brick's stud-height : course-height ratio
const LEGO_BED_WHITE = '#F2F3F2'

// a grid of cylindrical studs over one rectangular course, sitting at height `y`
function StudGrid({ cols, rows, xStart, xEnd, zStart, zEnd, y, radius, height, color }) {
  const colSpacing = (xEnd - xStart) / cols
  const rowSpacing = (zEnd - zStart) / rows
  const studs = []
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      studs.push(
        <mesh key={`${c}-${r}`} position={[xStart + colSpacing * (c + 0.5), y + height / 2, zStart + rowSpacing * (r + 0.5)]}>
          <cylinderGeometry args={[radius, radius, height, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
      )
    }
  }
  return <>{studs}</>
}

export function LegoBedMesh({ width, height, depth, color }) {
  const courseH = height / 3
  const endDepth = depth * LEGO_BED_END_DEPTH_RATIO
  const mattressDepth = depth - endDepth * 2
  const headZStart = -depth / 2
  const headZEnd = headZStart + endDepth
  const footZEnd = depth / 2
  const footZStart = footZEnd - endDepth
  const mattressZStart = headZEnd
  const mattressZEnd = footZStart

  const studHeight = courseH * LEGO_BED_STUD_HEIGHT_RATIO
  const studRadius = Math.min(width / LEGO_BED_STUD_COLS, mattressDepth / LEGO_BED_STUD_MATTRESS_ROWS, endDepth) * 0.3

  // a grid of studs, `rows` of them between z `from` and `to`, on top of the course whose top is `course` courses up
  const studs = (rows, from, to, fill, course = 2) => (
    <StudGrid
      cols={LEGO_BED_STUD_COLS}
      rows={rows}
      xStart={-width / 2}
      xEnd={width / 2}
      zStart={from}
      zEnd={to}
      y={courseH * course}
      radius={studRadius}
      height={studHeight}
      color={fill}
    />
  )
  const headZ = (headZStart + headZEnd) / 2

  return (
    <group>
      {/* base frame — full footprint, no studs (the course above just rests on it) */}
      <Block position={[0, courseH / 2, 0]} size={[width, courseH, depth]} color={color} />

      {/* headboard's lower course — no studs, the upper headboard course sits directly on it */}
      <Block position={[0, courseH * 1.5, headZ]} size={[width, courseH, endDepth]} color={color} />

      {/* footboard — studded */}
      <Block position={[0, courseH * 1.5, (footZStart + footZEnd) / 2]} size={[width, courseH, endDepth]} color={color} />
      {studs(1, footZStart, footZEnd, color)}

      {/* mattress plate — studded, always white regardless of the bed's chosen color */}
      <Block position={[0, courseH * 1.5, (mattressZStart + mattressZEnd) / 2]} size={[width, courseH, mattressDepth]} color={LEGO_BED_WHITE} />
      {studs(LEGO_BED_STUD_MATTRESS_ROWS, mattressZStart, mattressZEnd, LEGO_BED_WHITE)}

      {/* headboard's upper course — only over the head end, what makes it taller than the footboard */}
      <Block position={[0, courseH * 2.5, headZ]} size={[width, courseH, endDepth]} color={color} />
      {studs(1, headZStart, headZEnd, color, 3)}
    </group>
  )
}

// How strongly a lit room glows in the Night view (see RoomLights.jsx): its floor and ceiling take a little of the light's colour, its
// window glass a lot, so a lit house reads from outside
const FLOOR_GLOW = 0.3
const CEILING_GLOW = 0.2
const WINDOW_GLOW = 1.1

// the stand-in for a room's light when it has no fitting: a small disc, lit, just under the ceiling
function CeilingGlow({ spot, color }) {
  return (
    <mesh position={[spot.x, WALL_HEIGHT - 0.02, spot.z]} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
      <circleGeometry args={[0.28, 24]} />
      <meshStandardMaterial color="#fff6d8" emissive={color} emissiveIntensity={2} />
    </mesh>
  )
}

// shared, stateless horizontal plane at y=0 — every room's floor sits here, used to turn a
// pointer ray into a world-space point while dragging furniture
const FLOOR_PLANE = new Plane(new Vector3(0, 1, 0), 0)

// a furniture item you can pick up and move in the 3D view: click (or tap) it, drag to
// reposition, release to drop. A fresh click/tap is needed to start moving it again afterward —
// there's no "carry" mode, this is a plain press-drag-release like the 2D editor's furniture.
function FurnitureItem({ item, room, floorLift = 0, cut = null, isSelected, highlightColor, onRoomSelect, onDragChange, lamp = null }) {
  const { selectFurniture, updateFurniture, removeFurniture, duplicateFurniture } = useHouseStore.getState() // (the store's actions never change)
  const unit = useHouseStore((s) => s.unit)
  const darkMode = useHouseStore((s) => s.darkMode)
  const showPeople = usePeopleStore((s) => s.showPeople)
  const color = getColors(darkMode)
  // the Natural look: this piece a hair lighter or darker, and shinier, than the next of its kind (never its size or place); null when it is off
  const natural = useNaturalLook()
  const look = useMemo(() => (natural ? furnitureLook(item.id) : null), [natural, item.id])
  const shownColor = useMemo(() => (look && typeof item.color === 'string' ? tintHex(item.color, look.lum, look.hue) : item.color), [look, item.color])
  const groupRef = useRef(null)
  const dragRef = useRef(null)
  const lastPointerDownRef = useRef(0)
  const [showDimensionPopup, setShowDimensionPopup] = useState(false)

  // deselecting the item (e.g. clicking elsewhere) closes the popup along with it
  useEffect(() => {
    if (!isSelected) setShowDimensionPopup(false)
  }, [isSelected])

  const isSofa = item.type === 'sofa' || item.type === 'lego-sofa'
  const isLegoBed = item.type === 'lego-bed'
  const kind = furnitureKind(item.type)
  const parts = kind?.model // (a catalogue piece built from simple parts; the first pieces are drawn by hand below)
  // a piece fixed to a wall or hung from the ceiling is lifted this far off the floor (0 for one standing on it)
  const mounted = mountOf(item.type) !== 'floor'
  const lift = bottomOf(item.type, item.height)
  // a car or a tree stands on the ground, whichever floor the room it is kept with is on
  const ground = isOutside(item.type) ? -(levelElevation(levelOf(room)) + floorLift) : 0
  const baseX = item.x + item.width / 2 - room.width / 2
  const baseZ = item.y + item.depth / 2 - room.height / 2

  // this room's own position + rotation, so a world-space drag point can be converted into the
  // room's local (unrotated) frame that item.x/item.y are stored in — see the outer group below
  const posX = room.x + room.width / 2
  const posZ = room.y + room.height / 2
  const rotationRad = ((room.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(rotationRad)
  const sin = Math.sin(rotationRad)

  // null when the pointer ray never reaches the plane (e.g. aimed at the sky), so callers can skip
  // that event instead of snapping to the world origin
  const dragPlane = lift > 0 ? new Plane(new Vector3(0, 1, 0), -lift) : FLOOR_PLANE // (a lifted piece is dragged on the level it hangs at)
  function pointerToRoomLocal(e, plane = dragPlane) {
    const point = new Vector3()
    if (!e.ray.intersectPlane(plane, point)) return null
    const dx = point.x - posX
    const dz = point.z - posZ
    return { x: dx * cos + dz * sin, z: -dx * sin + dz * cos }
  }

  const handlePointerDown = (e) => {
    e.stopPropagation()
    onRoomSelect(room.id)
    selectFurniture(item.id)

    const now = performance.now()
    const isDoubleClick = now - lastPointerDownRef.current < DOUBLE_CLICK_MS
    lastPointerDownRef.current = now
    if (isDoubleClick) {
      setShowDimensionPopup(true)
      return
    }

    const local = pointerToRoomLocal(e)
    if (!local) return
    e.target.setPointerCapture(e.pointerId)
    dragRef.current = { grabX: local.x, grabZ: local.z, startX: item.x, startY: item.y, currentX: item.x, currentY: item.y }
    onDragChange(true)
  }

  const handlePointerMove = (e) => {
    if (!dragRef.current) return
    e.stopPropagation()
    const local = pointerToRoomLocal(e)
    if (!local) return
    const rawX = dragRef.current.startX + (local.x - dragRef.current.grabX)
    const rawY = dragRef.current.startY + (local.z - dragRef.current.grabZ)
    const { x, y } = holdPiece(item.type, room, rawX, rawY, item.width, item.depth) // (kept inside the room, unless it is a car or a tree)
    if (groupRef.current) {
      groupRef.current.position.x = x + item.width / 2 - room.width / 2
      groupRef.current.position.z = y + item.depth / 2 - room.height / 2
    }
    dragRef.current.currentX = x
    dragRef.current.currentY = y
  }

  const endDrag = (e) => {
    if (!dragRef.current) return
    e.stopPropagation()
    const { currentX, currentY } = dragRef.current
    updateFurniture(room.id, item.id, {
      x: Math.round(currentX * 10) / 10,
      y: Math.round(currentY * 10) / 10,
    })
    dragRef.current = null
    onDragChange(false)
  }

  // free-angle rotation: drag the small handle floating in front of the item and it tracks the
  // pointer exactly, same live-mutate-then-commit approach as the position drag above. The angle
  // math inverts this item's own [0, -rotationRad, 0] group rotation — a local point at (0, z>0),
  // the handle's own rest position, maps to room-local (sin θ, cos θ) where θ = -rotationRad, so
  // rotation = -atan2(dx, dz) for a pointer at room-local offset (dx, dz) from the item's center.
  const rotateRef = useRef(null) // { deg } while actively rotating
  const rotateHandleReach = Math.max(item.width, item.depth) / 2 + 0.3
  // the handle floats at half the item's height, so the pointer is read on that plane — reading it
  // on the floor instead skews the angle (and offsets it from the cursor) at any oblique camera angle
  const rotatePlane = new Plane(new Vector3(0, 1, 0), -(lift + item.height / 2))

  const handleRotateStart = (e) => {
    e.stopPropagation()
    onRoomSelect(room.id)
    selectFurniture(item.id)
    e.target.setPointerCapture(e.pointerId)
    rotateRef.current = { deg: item.rotation ?? 0 }
    onDragChange(true)
  }

  const handleRotateMove = (e) => {
    if (!rotateRef.current) return
    e.stopPropagation()
    const local = pointerToRoomLocal(e, rotatePlane)
    if (!local) return
    const dx = local.x - baseX
    const dz = local.z - baseZ
    const deg = ((-Math.atan2(dx, dz) * 180) / Math.PI % 360 + 360) % 360
    if (groupRef.current) groupRef.current.rotation.y = -((deg * Math.PI) / 180)
    rotateRef.current.deg = deg
  }

  const endRotate = (e) => {
    if (!rotateRef.current) return
    e.stopPropagation()
    updateFurniture(room.id, item.id, { rotation: Math.round(rotateRef.current.deg * 10) / 10 })
    rotateRef.current = null
    onDragChange(false)
  }

  // with the walls cut down to see in, what is fixed up above the cut would hang in mid-air, so it is left out
  if (mounted && lift + item.height > wallTopFor(cut) + 0.001) return null
  if (!showPeople && isFigure(item.type)) return null // (people for scale are switched off)

  return (
    <group
      ref={groupRef}
      position={[baseX, lift + ground, baseZ]}
      rotation={[0, -((item.rotation ?? 0) * Math.PI) / 180, 0]}
      userData={{
        // (a double-tap in the walkthrough: selects the piece and opens its size panel, as a double-click does in the 3D view)
        walkTap: () => {
          onRoomSelect(room.id)
          selectFurniture(item.id)
          setShowDimensionPopup(true)
        },
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {Array.isArray(parts) ? (
        <FurnitureParts parts={parts} width={item.width} height={item.height} depth={item.depth} color={shownColor} castShadow={!mounted} lamp={LIGHT_FITTINGS.includes(item.type) ? lamp : null} look={look} seed={item.id} type={item.type} />
      ) : isSofa ? (
        <SofaMesh width={item.width} height={item.height} depth={item.depth} color={shownColor} />
      ) : isLegoBed ? (
        <LegoBedMesh width={item.width} height={item.height} depth={item.depth} color={shownColor} />
      ) : (
        <Block position={[0, item.height / 2, 0]} size={[item.width, item.height, item.depth]} color={shownColor} roughness={look?.roughness} />
      )}
      {kind?.custom && <BoxLabel text={item.label} width={item.width} depth={item.depth} height={item.height} />}
      {isSelected && (
        <mesh position={[0, item.height / 2, 0]} raycast={() => null}>
          <boxGeometry args={[item.width, item.height, item.depth]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color={highlightColor} lineWidth={2} />
        </mesh>
      )}
      {isSelected && (
        <>
          <Line
            points={[
              [0, item.height / 2, 0],
              [0, item.height / 2, rotateHandleReach],
            ]}
            color={highlightColor}
            lineWidth={1}
            raycast={() => null}
          />
          <mesh
            position={[0, item.height / 2, rotateHandleReach]}
            onPointerDown={handleRotateStart}
            onPointerMove={handleRotateMove}
            onPointerUp={endRotate}
            onPointerCancel={endRotate}
          >
            <sphereGeometry args={[0.08, 16, 16]} />
            <meshStandardMaterial color={highlightColor} />
          </mesh>
        </>
      )}
      {showDimensionPopup && (
        <Html position={[0, item.height + 0.3, 0]} center>
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pixel-shadow"
            style={{ width: 180, ...popupCardStyle(color), cursor: 'default' }}
          >
            <PopupHeader title={`${item.label} size`} onClose={() => setShowDimensionPopup(false)} color={color} />
            <FurnitureSizeForm
              item={item}
              room={room}
              unit={unit}
              color={color}
              onChange={(updates) => updateFurniture(room.id, item.id, updates)}
              warning={furnitureInTheWay(room).has(item.id) ? inTheWayText(furnitureInTheWay(room).get(item.id)) : null}
              onDuplicate={() => {
                if (duplicateFurniture(room.id, item.id)) setShowDimensionPopup(false)
              }}
              onDelete={() => removeFurniture(room.id, item.id)}
            />
          </div>
        </Html>
      )}
    </group>
  )
}

// manual double-click detection (Safari/touch don't reliably fire native dblclick on canvas)
const DOUBLE_CLICK_MS = 350

// whether this click is the second within DOUBLE_CLICK_MS of the last (kept in `ref`, as a time; a second click starts over)
function isSecondClick(ref) {
  const now = performance.now()
  const second = now - ref.current < DOUBLE_CLICK_MS
  ref.current = second ? 0 : now
  return second
}

function computeOpenings(length, doors, windows) {
  const openings = []

  doors.forEach((d) => {
    const [start, end] = openingRange(length, d)
    openings.push({ start, end, bottom: 0, top: DOOR_HEIGHT, type: 'door' })
  })

  windows.forEach((win) => {
    const [start, end] = openingRange(length, win)
    // tall windows push the sill down rather than getting truncated
    const requestedHeight = Math.min(win.height, WALL_HEIGHT)
    const top = Math.min(WALL_HEIGHT, (win.sill ?? DEFAULT_SILL) + requestedHeight)
    const bottom = Math.max(0, top - requestedHeight)
    openings.push({ start, end, bottom, top, type: 'window', id: win.id })
  })

  return openings
}

// trims segment ends so adjacent walls butt-join instead of overlapping/z-fighting
function clipSegments(segments, trimStart, trimEnd, length) {
  const lo = trimStart
  const hi = length - trimEnd
  if (lo <= 0 && hi >= length) return segments
  return segments
    .map((seg) => {
      const xa = Math.max(seg.x, lo)
      const xb = Math.min(seg.x + seg.w, hi)
      if (xb - xa < EPS) return null
      return { ...seg, x: xa, w: xb - xa }
    })
    .filter(Boolean)
}

// flat non-rectangular mesh for floor/ceiling — any ordered polygon works (flipY handles their opposite X rotations)
function buildPolygonShape(points, width, height, flipY, holes = []) {
  const toShape = (list) => {
    const path = new Path()
    list.forEach(({ x, y }, i) => {
      const sx = x - width / 2
      const sy = flipY ? height / 2 - y : y - height / 2
      if (i === 0) path.moveTo(sx, sy)
      else path.lineTo(sx, sy)
    })
    path.closePath()
    return path
  }
  const shape = new Shape(toShape(points).getPoints())
  // openings cut through it (outlines in metres from the room's top-left): where stairs come through
  holes.forEach((outline) => shape.holes.push(toShape(outline)))
  return shape
}

// loads an uploaded image (a data URL) as a texture; manual instead of drei's useTexture since
// the Canvas here isn't wrapped in a Suspense boundary
function usePictureTexture(src) {
  const [texture, setTexture] = useState(null)

  useEffect(() => {
    if (!src) {
      setTexture(null)
      return undefined
    }
    let cancelled = false
    new TextureLoader().load(src, (tex) => {
      if (cancelled) return
      tex.colorSpace = SRGBColorSpace
      setTexture(tex)
    })
    return () => {
      cancelled = true
    }
  }, [src])

  return texture
}

const PICTURE_FRAME_MARGIN = 0.04 // meters, how far the frame border extends past the image on each side
const PICTURE_FRAME_DEPTH = 0.03
const PICTURE_FRAME_COLOR = '#4a3524'
const PICTURE_HANDLE_RADIUS = 0.05

// a framed picture hung flush against a wall's room-facing surface, at `offset` along its length
// (same 0-1 convention as doors/windows) and `bottom` meters up from the floor. Drag the frame
// itself to reposition it, or one of its 4 corners to resize it (keeping the opposite corner
// fixed) — same conventions furniture's own move/corner-resize already use, just projected into
// the wall's own plane instead of the floor plane.
function PictureFrame({ picture, length, thickness, insideSign, wallGroupRef, roomId, onDragChange }) {
  const texture = usePictureTexture(picture.src)
  const updatePicture = useHouseStore((s) => s.updatePicture)
  const resizeRef = useRef(null)
  const moveRef = useRef(null)

  const centerX = pictureCenterX(picture, length)
  const centerY = picture.bottom + picture.height / 2
  const localZ = insideSign * (thickness / 2 + PICTURE_FRAME_DEPTH / 2)
  const handleZ = insideSign * (thickness / 2 + PICTURE_FRAME_DEPTH + 0.02)

  const commitUpdate = (updates) => updatePicture(roomId, picture.id, updates)

  // the wall's own plane in world space, used to turn pointer rays into points on it
  const wallPlane = () => {
    const worldPos = new Vector3()
    wallGroupRef.current.getWorldPosition(worldPos)
    const worldQuat = new Quaternion()
    wallGroupRef.current.getWorldQuaternion(worldQuat)
    const normal = new Vector3(0, 0, 1).applyQuaternion(worldQuat)
    return new Plane().setFromNormalAndCoplanarPoint(normal, worldPos)
  }

  const pointerToWallLocal = (e, plane) => {
    const point = new Vector3()
    if (!e.ray.intersectPlane(plane, point)) return null
    return wallGroupRef.current.worldToLocal(point.clone())
  }

  const startResize = (cornerKey) => (e) => {
    e.stopPropagation()
    e.target.setPointerCapture(e.pointerId)
    resizeRef.current = { plane: wallPlane(), anchor: pictureOppositeCorner(picture, centerX, cornerKey) }
    onDragChange(true)
  }

  const moveResize = (e) => {
    if (!resizeRef.current) return
    e.stopPropagation()
    const local = pointerToWallLocal(e, resizeRef.current.plane)
    if (!local) return
    commitUpdate(resizePictureToPoint(resizeRef.current.anchor, local, length))
  }

  const endDrag = (ref) => (e) => {
    if (!ref.current) return
    e.stopPropagation()
    ref.current = null
    onDragChange(false)
  }
  const endResize = endDrag(resizeRef)

  const startMove = (e) => {
    e.stopPropagation()
    e.target.setPointerCapture(e.pointerId)
    const plane = wallPlane()
    const local = pointerToWallLocal(e, plane)
    if (!local) return
    moveRef.current = { plane, grabOffset: pictureGrabOffset(picture, centerX, local) }
    onDragChange(true)
  }

  const moveMove = (e) => {
    if (!moveRef.current) return
    e.stopPropagation()
    const local = pointerToWallLocal(e, moveRef.current.plane)
    if (!local) return
    commitUpdate(movePictureToPoint(local, moveRef.current.grabOffset, picture, length))
  }

  const endMove = endDrag(moveRef)
  const moveEvents = { onPointerDown: startMove, onPointerMove: moveMove, onPointerUp: endMove, onPointerCancel: endMove }

  const corners = ['tl', 'tr', 'bl', 'br'].map((key) => ({
    key,
    x: key.endsWith('l') ? centerX - picture.width / 2 : centerX + picture.width / 2,
    y: key.startsWith('t') ? picture.bottom + picture.height : picture.bottom,
  }))

  return (
    <>
      <group
        name="picture-frame"
        position={[centerX, centerY, localZ]}
        rotation={[0, insideSign > 0 ? 0 : Math.PI, 0]}
        onClick={(e) => e.stopPropagation()}
      >
        <mesh {...moveEvents}>
          <boxGeometry args={[picture.width + PICTURE_FRAME_MARGIN, picture.height + PICTURE_FRAME_MARGIN, PICTURE_FRAME_DEPTH]} />
          <meshStandardMaterial color={PICTURE_FRAME_COLOR} />
        </mesh>
        {texture && (
          <mesh position={[0, 0, PICTURE_FRAME_DEPTH / 2 + 0.001]} {...moveEvents}>
            <planeGeometry args={[picture.width, picture.height]} />
            <meshStandardMaterial map={texture} />
          </mesh>
        )}
      </group>

      {corners.map(({ key, x, y }) => (
        <mesh
          key={key}
          position={[x, y, handleZ]}
          onPointerDown={startResize(key)}
          onPointerMove={moveResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
        >
          <sphereGeometry args={[PICTURE_HANDLE_RADIUS, 12, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
    </>
  )
}

// One wall: its centre line sits at `position`/`rotation`, and it is built from `layers` — boxes spanning
// `s0..s1` along the wall (0 = its start; may run past either end to close a corner) and `d0..d1` across
// it (0 = the centre line). A wall with no plan (an interior wall) is one slab of `thickness`.
function WallWithOpenings({ length, position, rotation, layers: plannedLayers, stepped = false, loadBearing = false, thickness, topTrim = 0, cut: viewCut = null, wallHeight = WALL_HEIGHT, ground = true, selected = false, highlightColor, color, exteriorColor, finish = null, outerFinish = null, paintLook = null, outerPaintLook = null, paper = null, outerPaper = null, glassColor, windowGlow = null, trimColor, doorColor, leafDoors = [], hinges = {}, glassIds = null, farDepthAt = null, roomId, wallKind, wallKey, onClick, onSelectWall, onWallDoubleClick, pickMode, onWallColorPick, doors, windows, pictures, onPictureDragChange }) {
  const wallGroupRef = useRef(null)
  // a wall set lower than the rest is, to everything fitted to it (doors, windows, trim, pictures), a wall cut down to its height; the 3D
  // view's cut lowers it further only where the cut is lower than the wall
  const cut = useMemo(() => limitFor(viewCut, wallHeight), [viewCut, wallHeight])
  const openings = useMemo(() => computeOpenings(length, doors, windows), [length, doors, windows])
  const layers = useMemo(
    () => plannedLayers ?? [{ s0: 0, s1: length, d0: -thickness / 2, d1: thickness / 2 }],
    [plannedLayers, length, thickness]
  )
  const insideSign = useMemo(() => wallInwardSign(position, rotation[1]), [position, rotation])
  // the wall finish (see constants/wallFinishes.js) on the faces that look into the room and on the ones that look out, null for plain paint; a wall
  // drawn inside a room is given the same for both
  const insideFinish = wallFinishOf(finish)
  const outsideFinish = wallFinishOf(outerFinish)
  const insideTexture = useWallTexture(insideFinish?.key)
  const outsideTexture = useWallTexture(outsideFinish?.key)
  // the paint finish (matt, satin, glossy, textured...: constants/paintFinishes.js) of a face with paint: a wall finish takes its place, and a textured one
  // has its shared bumps texture
  const insidePaint = insideFinish ? null : paintFinishOf(paintLook)
  const outsidePaint = outsideFinish ? null : paintFinishOf(outerPaintLook)
  const insideBumps = usePaintTexture(insidePaint?.bump)
  const outsideBumps = usePaintTexture(outsidePaint?.bump)
  // (what the picture's coordinates are laid out from, in metres: the wall finish's size, or the bumps'; matt and the shiny paints have none to set)
  const insideKind = insideFinish ?? (insidePaint?.bump ? insidePaint : null)
  const outsideKind = outsideFinish ?? (outsidePaint?.bump ? outsidePaint : null)
  // a wallpaper (see utils/wallPapers.js) on the face that looks into the room and on the one that looks out: its photo's texture once that is read
  // (until then the face shows its paint), and what the geometry is built from
  const insideLook = usePaperTexture(paper?.src)
  const outsideLook = usePaperTexture(outerPaper?.src)
  const [insideMode, insideSize] = [paper?.mode, paper?.size]
  const [outsideMode, outsideSize] = [outerPaper?.mode, outerPaper?.size]
  const insideSpec = useMemo(() => (insideLook && insideMode ? { mode: insideMode, size: insideSize, aspect: insideLook.aspect } : null), [insideLook, insideMode, insideSize])
  const outsideSpec = useMemo(() => (outsideLook && outsideMode ? { mode: outsideMode, size: outsideSize, aspect: outsideLook.aspect } : null), [outsideLook, outsideMode, outsideSize])
  // with a separate outside finish, paint finish or wallpaper (or, for a wall inside a room, a back of another colour), each box is cut at the wall's
  // centre so the two faces can differ (a wall inside a room has its front on +z, and its back, the far face, is what `exteriorColor`, `outerFinish` and `outerPaper` cover)
  const faceColor = exteriorColor ?? color
  const splitFaces = faceColor !== color || insideFinish !== outsideFinish || insidePaint !== outsidePaint || Boolean(paper) || Boolean(outerPaper)
  const frontSign = wallKind === 'interior' ? 1 : insideSign
  const faces = useMemo(() => (splitFaces ? splitByFace(layers, frontSign) : layers.map((layer) => ({ ...layer, outside: false }))), [layers, frontSign, splitFaces])
  // where the wall ends: its full height, or the cut height when the 3D view is cut away like a dollhouse
  const wallTop = wallTopFor(cut)
  const builtLayers = useMemo(() => {
    const solid = buildSolidSegments(length, openings, wallTop - topTrim)
    return faces.map((layer) => {
      const boxes = clipSegments(solid, Math.max(0, layer.s0), Math.max(0, length - layer.s1), length)
      // the part of a layer that runs past the wall's ends is plain masonry (a corner), no openings
      if (layer.i0 === undefined && layer.s0 < -EPS) boxes.push({ x: layer.s0, w: -layer.s0, y: 0, h: wallTop - topTrim })
      if (layer.i0 === undefined && layer.s1 > length + EPS) boxes.push({ x: length, w: layer.s1 - length, y: 0, h: wallTop - topTrim })
      return { ...layer, boxes }
    })
  }, [length, openings, faces, topTrim, wallTop])
  // (a wall with nothing built of its own, where a neighbour builds the shared wall, still has its middle as a surface)
  const depthLow = layers.length > 0 ? Math.min(...layers.map((l) => l.d0)) : 0
  const depthHigh = layers.length > 0 ? Math.max(...layers.map((l) => l.d1)) : 0
  // (a window two rooms share is cut through both halves of the wall, but has one pane of glass: the owner's)
  // (a lowered wall has only the part of a window that is still below its top)
  const windowOpenings = cutWindows(openings.filter((o) => o.type === 'window' && (!glassIds || glassIds.has(o.id))), cut)
  // the Natural look (see utils/naturalLook.js): a spec for each face of the wall, null when it is off. A wall inside a room has two room-facing
  // faces; a room's own wall has its outside as the second one, with the rain splash at its foot and drip streaks under its windows. Each room's
  // paint is a shade lighter or darker than the next room's, and each door a shade from the next.
  const natural = useNaturalLook()
  const faceSpec = (i, finish) =>
    natural
      ? wallSpec({
          seed: `${roomId}:${wallKey}:${i}`,
          finish: Boolean(finish),
          side: wallKind === 'interior' ? 0 : insideSign,
          ground,
          windows: windowOpenings.map((o) => ({ start: o.start, end: o.end, sill: o.bottom })),
          length,
        })
      : null
  const faceTint = (hex, i) => (natural ? tintHex(hex, roomTint(roomId, i === 1 && wallKind !== 'interior' ? 'out' : 'in')) : hex)
  // how far the room-facing surface is from the centre line (pictures hang on it)
  const pictureDepth = layers.length === 0 ? 0 : insideSign > 0 ? Math.max(...layers.map((l) => l.d1)) : -Math.min(...layers.map((l) => l.d0))
  // the surfaces of the wall that face a room on one side, each with how far it is from the centre line: the layers
  // that reach the room-facing surface, and the ones that stop short of it where a neighbour shares the wall
  const facing = (sign) =>
    stepped
      ? facingStretches(layers, sign) // (a wall that is thicker along some stretches than others has a room-facing surface at a different depth along each)
      : layers
          .filter((l) => l.roomFacing || Math.abs((sign > 0 ? l.d1 : -l.d0) - pictureDepth) < EPS)
          .map((l) => ({ extent: sign > 0 ? faceStretch(l) : [l.s0, l.s1], depth: sign > 0 ? l.d1 : -l.d0 }))
  // skirting, door and window frames and sills go on each surface that faces a room: a boundary wall has
  // one (the stretches of it that are room-facing), an interior wall has both
  const trims = useMemo(() => {
    const faces = plannedLayers ? [{ sign: insideSign, extents: facing(insideSign) }] : [{ sign: 1, extents: facing(1) }, { sign: -1, extents: facing(-1) }]
    return faces.flatMap(({ sign, extents }) =>
      extents.flatMap(({ extent, depth }) => wallTrimPieces(length, openings, extent).map((piece) => ({ ...piece, sign, depth })))
    ).flatMap((piece) => cutTrim(piece, cut))
  }, [plannedLayers, layers, insideSign, pictureDepth, length, openings, cut]) // eslint-disable-line react-hooks/exhaustive-deps
  // a soft shadow on the floor where it meets each room-facing wall (ambient occlusion, drawn flat): without
  // it walls look pasted onto the floor. Not across doorways.
  const floorShadows = useMemo(() => {
    const faces = plannedLayers ? [{ sign: insideSign, extents: facing(insideSign) }] : [{ sign: 1, extents: facing(1) }, { sign: -1, extents: facing(-1) }]
    const doorGaps = openings.filter((o) => o.type === 'door').map((o) => [o.start, o.end])
    return faces.flatMap(({ sign, extents }) =>
      extents.flatMap(({ extent: [from, to], depth }) =>
        leftOver(Math.max(0, from), Math.min(length, to), doorGaps).map(([a, b]) => ({ sign, x: a, w: b - a, depth }))
      )
    )
  }, [plannedLayers, layers, insideSign, pictureDepth, length, openings]) // eslint-disable-line react-hooks/exhaustive-deps
  // Each wall's boxes are joined into one geometry per colour (and its trim and floor shadow into one
  // each): a wall is then a handful of draw calls instead of dozens, which is most of what a phone
  // spends its time on. The geometries are ours, so we free them when they are replaced or the wall goes.
  const wallGeometries = useMemo(() => {
    const inside = []
    const outside = []
    builtLayers.forEach((layer) =>
      layer.boxes.forEach((seg) => {
        // a mitred layer's pieces at the ends of the wall have a room-facing face that stops short of the outer one
        const face = layer.i0 === undefined ? undefined : pieceFace(layer, seg.x, seg.x + seg.w, length).map((v) => v - (seg.x + seg.w / 2))
        ;(layer.outside ? outside : inside).push({ x: seg.x + seg.w / 2 - length / 2, y: seg.y + seg.h / 2, z: (layer.d0 + layer.d1) / 2, w: seg.w, h: seg.h, d: layer.d1 - layer.d0, face })
      })
    )
    // (a finish's picture is laid out in metres along and up the wall, so it is the same size on every wall; plain paint has no coordinates to set)
    const metres = (kind) => (kind ? { length, tile: kind.tile } : undefined)
    // (a face with a wallpaper is cut out of its boxes as a geometry of its own, with the photo's coordinates: the rest of the boxes keep their paint)
    const made = (boxes, finish, spec, sign) => {
      const all = boxesToGeometry(boxes, metres(finish))
      if (!all || !spec) return { paint: all, papered: null }
      const { face, rest } = splitFace(all, sign)
      all.dispose()
      return { paint: rest, papered: face && paperUVs(face, { ...spec, height: wallHeight }) }
    }
    const [one, other] = [made(inside, insideKind, insideSpec, frontSign), made(outside, outsideKind, outsideSpec, -frontSign)]
    return { inside: one.paint, outside: other.paint, insidePaper: one.papered, outsidePaper: other.papered }
  }, [builtLayers, length, wallHeight, frontSign, insideKind, outsideKind, insideSpec, outsideSpec])
  const trimGeometry = useMemo(
    () => boxesToGeometry(trims.map((piece) => ({ x: piece.x + piece.w / 2 - length / 2, y: piece.y + piece.h / 2, z: piece.sign * (piece.depth + piece.proud / 2), w: piece.w, h: piece.h, d: piece.proud }))),
    [trims, length]
  )
  const shadowGeometry = useMemo(
    () =>
      mergeGeometries(
        floorShadows.map((strip) =>
          new PlaneGeometry(strip.w, FLOOR_SHADOW_DEPTH)
            .rotateZ(strip.sign > 0 ? 0 : Math.PI)
            .rotateX(-Math.PI / 2)
            .translate(strip.x + strip.w / 2 - length / 2, 0.004, strip.sign * (strip.depth + FLOOR_SHADOW_DEPTH / 2))
        )
      ),
    [floorShadows, length]
  )
  useEffect(() => () => wallGeometries.inside?.dispose(), [wallGeometries.inside])
  useEffect(() => () => wallGeometries.outside?.dispose(), [wallGeometries.outside])
  useEffect(() => () => wallGeometries.insidePaper?.dispose(), [wallGeometries.insidePaper])
  useEffect(() => () => wallGeometries.outsidePaper?.dispose(), [wallGeometries.outsidePaper])
  useEffect(() => () => trimGeometry?.dispose(), [trimGeometry])
  useEffect(() => () => shadowGeometry?.dispose(), [shadowGeometry])
  const lastClickRef = useRef(0)

  // which face of the wall a click landed on: the inside or the outside of a room's own wall, the front or the back of one inside a room. It is the
  // side the click came from, so a click on the top edge of a wall counts for the side it is seen from
  const faceOf = (e) => {
    const front = (wallGroupRef.current?.worldToLocal(e.ray.origin.clone()).z ?? 0) >= 0
    return wallKind === 'interior' ? (front ? 'front' : 'back') : front === (insideSign > 0) ? 'inside' : 'outside'
  }

  const handleClick = (e) => {
    e.stopPropagation()

    if (pickMode) {
      onWallColorPick(roomId, wallKind, wallKey, faceOf(e))
      return
    }

    onClick(roomId)
    onSelectWall(wallKind, wallKey)

    if (isSecondClick(lastClickRef)) onWallDoubleClick(roomId, wallKind, wallKey, e.nativeEvent, faceOf(e))
  }

  // a double-tap in the walkthrough does what a double-click does here (selects the wall and opens its panel, on the side the ray came from);
  // its doors, windows and pictures are part of this group, so a tap on any of them edits the wall they are in (see utils/walkTapTarget.js)
  const walkTap = ({ ray, clientX, clientY }) => {
    onClick(roomId)
    onSelectWall(wallKind, wallKey)
    onWallDoubleClick(roomId, wallKind, wallKey, { clientX, clientY }, faceOf({ ray }))
  }

  return (
    <group ref={wallGroupRef} userData={{ walkTap }} position={position} rotation={rotation}>
      {selected && (
        // the wall picked in the plan or here: a tinted box round it, there only while editing (left out of saved pictures)
        <mesh name="editing-aid" position={[0, wallTop / 2, (depthLow + depthHigh) / 2]} raycast={() => null} renderOrder={3}>
          <boxGeometry args={[length + 0.06, wallTop + 0.06, depthHigh - depthLow + 0.06]} />
          <meshBasicMaterial color={highlightColor} transparent opacity={0.22} depthWrite={false} />
          <Edges color={highlightColor} raycast={() => null} />
        </mesh>
      )}
      {loadBearing && layers.length > 0 && wallTop > MARK_BAND && (
        // a wall marked load-bearing: an orange band round its top (part of the model, so it is in the saved picture; it follows the cut)
        <mesh position={[0, wallTop - topTrim - MARK_BAND / 2 + 0.002, (depthLow + depthHigh) / 2]} raycast={() => null}>
          <boxGeometry args={[length, MARK_BAND + 0.004, depthHigh - depthLow + 0.02]} />
          <meshStandardMaterial color={MARK_3D} />
        </mesh>
      )}
      {[
        [wallGeometries.inside, color, insideFinish, insideTexture, insidePaint, insideBumps],
        [wallGeometries.outside, faceColor, outsideFinish, outsideTexture, outsidePaint, outsideBumps],
      ].map(
        ([geometry, fill, kind, texture, paint, bumps], i) =>
          geometry && (
            <mesh key={`mass-${i}`} geometry={geometry} castShadow receiveShadow onClick={handleClick}>
              {kind && texture ? <NaturalMaterial key={kind.key} spec={faceSpec(i, kind)} color={faceTint(fill, i)} map={texture} roughness={kind.roughness} /> : <NaturalMaterial key={paint?.key} spec={faceSpec(i, null)} color={faceTint(fill, i)} {...paintMaterialProps(paint, faceTint(fill, i), bumps)} />}
            </mesh>
          )
      )}

      {[
        [wallGeometries.insidePaper, insideLook],
        [wallGeometries.outsidePaper, outsideLook],
      ].map(
        ([geometry, look], i) =>
          geometry &&
          look && (
            // (white, so the photo is shown as it is: the paint under it does not tint it)
            <mesh key={`paper-${i}`} name="wall-paper" geometry={geometry} castShadow receiveShadow onClick={handleClick}>
              <meshStandardMaterial color="#ffffff" map={look.texture} roughness={PAPER_ROUGHNESS} />
            </mesh>
          )
      )}

      {trimGeometry && (
        <mesh geometry={trimGeometry} receiveShadow onClick={handleClick}>
          <meshStandardMaterial color={trimColor} />
        </mesh>
      )}

      {shadowGeometry && (
        <mesh geometry={shadowGeometry} raycast={() => null} renderOrder={1}>
          <meshBasicMaterial map={getContactShadowTexture()} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
      )}

      {leafDoors.filter((door) => !isDoorless(door)).map((door) => {
        const [start, end] = openingRange(length, door)
        const hinge = hinges[door.id] ?? NO_HINGE // (a door at the very end of its wall is hung a little further in, or at its other end, clear of the wall it meets)
        const { edge, reach } = leafPlacement(start, end, hinge)
        // hinged at the start of the opening; swings open into the room (see DoorLeaf). A wall inside a room
        // has no "into the room" side, so it swings to the wall's left-hand side as drawn, where the plan puts the door.
        // A door set to open the other way hangs on the far face of the wall and swings out of the room instead
        const homeSide = wallKind === 'interior' ? 1 : insideSign
        const leafSide = door.flip ? -homeSide : homeSide
        const middle = (start + end) / 2
        const hingeDepth = door.flip ? (farDepthAt ? farDepthAt(middle) : pictureDepth) : faceDepthAt(layers, middle, leafSide)
        return (
          <DoorLeaf
            key={`leaf-${door.id}`}
            doorId={door.id}
            position={[edge - length / 2, 0, leafSide * hingeDepth]}
            reach={reach}
            height={Math.min(DOOR_LEAF_HEIGHT, wallTop)}
            insideSign={leafSide}
            hingeEnd={hinge.end}
            color={natural ? tintHex(doorColor, doorTint(door.id)) : doorColor}
            onClick={handleClick}
          />
        )
      })}

      {windowOpenings.map((win, i) => {
        // (the wall's thickness where this window is, which differs along a wall that is thicker in some places)
        const here = stepped ? layers.filter((l) => l.s0 < win.end - EPS && l.s1 > win.start + EPS) : layers
        const low = here.length > 0 ? Math.min(...here.map((l) => l.d0)) : depthLow
        const high = here.length > 0 ? Math.max(...here.map((l) => l.d1)) : depthHigh
        return (
          <mesh
            key={`glass-${i}`}
            position={[(win.start + win.end) / 2 - length / 2, (win.bottom + win.top) / 2, (low + high) / 2]}
            onClick={handleClick}
          >
            <boxGeometry args={[win.end - win.start, win.top - win.bottom, Math.max(0.02, (high - low) * 0.4)]} />
            <meshStandardMaterial color={glassColor} transparent opacity={windowGlow ? 0.6 : 0.35} emissive={windowGlow ?? '#000000'} emissiveIntensity={windowGlow ? WINDOW_GLOW : 0} />
          </mesh>
        )
      })}

      {cutPictures(pictures, cut).map((pic) => (
        <PictureFrame
          key={pic.id}
          picture={pic}
          length={length}
          thickness={faceDepthAt(layers, pic.offset * length, insideSign) * 2}
          insideSign={insideSign}
          wallGroupRef={wallGroupRef}
          roomId={roomId}
          onDragChange={onPictureDragChange}
        />
      ))}
    </group>
  )
}

// the floor's pattern at one tile per metre; a plain floor has none. Rebuilt only when the finish or
// the room's size changes, and released when it does.
function useFloorTexture(kind, repeatX, repeatY) {
  const texture = useMemo(() => createFloorTexture(kind, repeatX, repeatY), [kind, repeatX, repeatY])
  useEffect(() => () => texture?.dispose(), [texture])
  return texture
}

export default function Room3D({ room, rooms = [], floorLift = 0, cut = null, ceiling = true, isSelected, onClick, onSelectWall, onWallDoubleClick, onFloorDoubleClick, pickMode, onWallColorPick, onFurnitureDragChange, onPictureDragChange }) {
  const lastFloorClickRef = useRef(0)
  const darkMode = useHouseStore((s) => s.darkMode)
  const selectedFurnitureId = useHouseStore((s) => s.selectedFurnitureId)
  // the wall picked in the plan or in this view, if it is one of this room's (a room re-draws only when its own pick changes)
  const pickedSide = useHouseStore((s) => (s.selectedRoomId === room.id ? s.selectedBoundaryWallKey : null))
  const pickedInner = useHouseStore((s) => (s.selectedRoomId === room.id ? s.selectedInteriorWallId : null))
  const palette = getColors(darkMode)
  // the Night view (see RoomLights.jsx): whether this room's light is on, and so whether it glows
  const { night, off, lamp, ceilingShadows } = useContext(RoomLightContext)
  const lit = night && !off.has(room.id)
  const { width, height, x, y, floorColor } = room
  const floorMaterial = room.floorMaterial ?? 'plain'
  const isL = room.shape === 'L'
  const isQuad = room.shape === 'quad'
  const notchWidth = isL ? room.notchWidth : 0
  const notchHeight = isL ? room.notchHeight : 0
  const corners = isQuad ? quadCornersOf(room) : null
  const walls = room.walls ?? DEFAULT_WALLS
  const doors = room.doors ?? []
  const windows = room.windows ?? []
  const pictures = room.pictures ?? []
  const anyWalls = Object.values(walls).some(Boolean)

  const posX = x + width / 2
  const posZ = y + height / 2

  // a point in the world -> where it is on this room's floor, in the room's own (turned) metres
  const floorSpot = (point) => {
    const rotationRad = ((room.rotation ?? 0) * Math.PI) / 180
    const cos = Math.cos(rotationRad)
    const sin = Math.sin(rotationRad)
    const dx = point.x - posX
    const dz = point.z - posZ
    return { localX: dx * cos + dz * sin + width / 2, localY: -dx * sin + dz * cos + height / 2 }
  }

  const polygonPoints = isL
    ? getLPolygon(width, height, notchWidth, notchHeight)
    : isQuad
      ? getQuadPolygon(corners)
      : null

  // where stairs pass through: the floor of a room above them has an opening, and so does the ceiling
  // of the room they start in (both in metres from the room's top-left)
  const ownStairs = room.stairs ?? []
  const floorHoles = stairwellOutlines(rooms, room)
  const ceilingHoles = ownStairs.length > 0 ? ceilingOutlines(room) : []
  const floorUsesShape = Boolean(polygonPoints) || floorHoles.length > 0
  const ceilingUsesShape = Boolean(polygonPoints) || ceilingHoles.length > 0

  // flat plane UVs run 0-1 over the room, shape (L / quad / with an opening) UVs run in metres
  const floorTexture = useFloorTexture(floorMaterial, floorUsesShape ? 1 : width, floorUsesShape ? 1 : height)
  useFloorLay(floorTexture, room.id) // (the Natural look: each room's boards or tiles are laid from a place of their own)
  const natural = useNaturalLook()

  const outline = polygonPoints ?? [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]
  const outlineKey = JSON.stringify(outline)
  const floorHoleKey = JSON.stringify(floorHoles)
  const ceilingHoleKey = JSON.stringify(ceilingHoles)
  const floorShape = useMemo(
    () => (floorUsesShape || levelOf(room) > 0 ? buildPolygonShape(outline, width, height, true, floorHoles) : null),
    [outlineKey, floorHoleKey, width, height] // eslint-disable-line react-hooks/exhaustive-deps
  )
  const ceilingShape = useMemo(
    () => (ceilingUsesShape ? buildPolygonShape(outline, width, height, false, ceilingHoles) : null),
    [outlineKey, ceilingHoleKey, width, height] // eslint-disable-line react-hooks/exhaustive-deps
  )

  // the room's boundary walls, planned together with its neighbours — see getRoomWallLayout
  const { defs: wallDefs } = getRoomWallLayout(room, rooms)
  const leafDoors = ownedDoors(room, rooms) // a doorway shared with a neighbour has one door, not two
  const hinges = doorHinges(rooms) // which end each door is hinged at
  const glassIds = new Set(ownedWindows(room, rooms).map((w) => w.id)) // and one window

  // what every wall of this room is given the same
  const wallProps = {
    cut,
    highlightColor: palette.brand,
    glassColor: palette.glass,
    windowGlow: lit ? lamp : null,
    trimColor: palette.trim,
    doorColor: palette.door,
    hinges,
    roomId: room.id,
    ground: levelOf(room) === 0, // (the rain splashes only the walls that stand on the ground)
    finish: room.wallFinish,
    paintLook: room.wallPaint,
    onClick,
    onSelectWall,
    onWallDoubleClick,
    pickMode,
    onWallColorPick,
    onPictureDragChange,
  }

  return (
    <group position={[posX, levelElevation(levelOf(room)) + floorLift, posZ]} rotation={[0, -((room.rotation ?? 0) * Math.PI) / 180, 0]}>
      {/* the floor a room above sits on: a slab under it, which is also the ceiling of whatever is below */}
      {levelOf(room) > 0 &&
        (floorUsesShape ? (
          <mesh position={[0, -SLAB_THICKNESS - SLAB_SINK, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <extrudeGeometry args={[floorShape, { depth: SLAB_THICKNESS, bevelEnabled: false }]} />
            <meshStandardMaterial color={palette.ceiling} />
          </mesh>
        ) : (
          <Block position={[0, -SLAB_THICKNESS / 2 - SLAB_SINK, 0]} size={[width, SLAB_THICKNESS, height]} color={palette.ceiling} />
        ))}
      <mesh
        position={[0, 0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          if (pickMode) return
          onClick(room.id)

          if (isSecondClick(lastFloorClickRef)) {
            const { localX, localY } = floorSpot(e.point)
            onFloorDoubleClick(room.id, localX, localY, e.nativeEvent)
          }
        }}
        userData={{
          // (a double-tap in the walkthrough: the same as the double-click above)
          walkTap: ({ point, clientX, clientY }) => {
            onClick(room.id)
            const { localX, localY } = floorSpot(point)
            onFloorDoubleClick(room.id, localX, localY, { clientX, clientY })
          },
        }}
      >
        {floorUsesShape ? <shapeGeometry args={[floorShape]} /> : <planeGeometry args={[width, height]} />}
        <NaturalMaterial key={floorMaterial} spec={natural && floorMaterial === 'plain' ? floorSpec(room.id) : null} color={floorColor} map={floorTexture} roughness={floorRoughness(floorMaterial)} emissive={lit ? lamp : '#000000'} emissiveIntensity={lit ? FLOOR_GLOW : 0} />
      </mesh>

      {/* the ceiling goes with the roof: it is left out when the roof is off, and in the dollhouse cut */}
      {anyWalls && cut === null && ceiling && (
        <mesh position={[0, WALL_HEIGHT - 0.003, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow castShadow={ceilingShadows}>
          {ceilingUsesShape ? <shapeGeometry args={[ceilingShape]} /> : <planeGeometry args={[width, height]} />}
          <meshStandardMaterial color={palette.ceiling} emissive={lit ? lamp : '#000000'} emissiveIntensity={lit ? CEILING_GLOW : 0} />
        </mesh>
      )}
      {/* a room that is lit but has no light fitting of its own: a small glowing disc in the ceiling stands for its light */}
      {lit && anyWalls && cut === null && ceiling && !hasCeilingLight(room) && <CeilingGlow spot={lightSpot(room)} color={lamp} />}

      {wallsToDraw(wallDefs, walls, { doors: leafDoors, windows: ownedWindows(room, rooms), pictures })
        .map((w, index) => (
          <WallWithOpenings
            key={w.key}
            {...wallProps}
            topTrim={isPlannable(room) ? 0 : CORNER_TOP_STEP * (index + 1)}
            length={w.length}
            position={w.position}
            rotation={w.rotation}
            layers={w.layers}
            stepped={Boolean(w.halves)}
            wallHeight={boundaryHeight(room, w.key)}
            loadBearing={isBoundaryLoadBearing(room, w.key)}
            selected={pickedSide === w.key}
            exteriorColor={wallColour(room, w.key)}
            outerFinish={room.outerFinish}
            outerPaintLook={room.outerPaint}
            paper={boundaryPaper(room, w.key, 'inside')}
            outerPaper={boundaryPaper(room, w.key, 'outside')}
            color={wallColour(room, w.key)}
            leafDoors={leafDoors.filter((d) => d.wall === w.key)}
            glassIds={glassIds}
            farDepthAt={(s) => farFaceDepth(w, s)}
            wallKind="boundary"
            wallKey={w.key}
            doors={doors.filter((d) => d.wall === w.key)}
            windows={windows.filter((win) => win.wall === w.key)}
            pictures={pictures.filter((p) => p.wall === w.key)}
          />
        ))}

      {(room.interiorWalls ?? []).map((wall, index) => {
        const dx = wall.x2 - wall.x1
        const dy = wall.y2 - wall.y1
        const wallLength = Math.hypot(dx, dy)
        if (wallLength < 0.01) return null
        const midX = (wall.x1 + wall.x2) / 2 - width / 2
        const midZ = (wall.y1 + wall.y2) / 2 - height / 2
        const angle = Math.atan2(-dy, dx)
        return (
          <WallWithOpenings
            key={wall.id}
            {...wallProps}
            length={wallLength}
            position={[midX, 0, midZ]}
            rotation={[0, angle, 0]}
            thickness={wall.thickness}
            // where interior walls cross each other or meet a room wall their tops would sit in exactly the
            // same plane and flicker; each stops a different couple of millimetres short, which nobody can see
            topTrim={INTERIOR_TOP_STEP * (index + 1)}
            wallHeight={interiorHeight(wall)}
            loadBearing={isInteriorLoadBearing(wall)}
            selected={pickedInner === wall.id}
            color={frontColour(room, wall)}
            exteriorColor={backColour(room, wall)}
            outerFinish={room.wallFinish}
            outerPaintLook={room.wallPaint}
            paper={interiorPaper(wall, 'front')}
            outerPaper={interiorPaper(wall, 'back')}
            wallKind="interior"
            wallKey={wall.id}
            leafDoors={wall.doors ?? []}
            doors={wall.doors ?? []}
            windows={wall.windows ?? []}
            pictures={wall.pictures ?? []}
          />
        )
      })}

      {ownStairs.map((stair) => (
        <Stairs key={stair.id} room={room} stair={stair} color={palette.door} railColor={palette.trim} />
      ))}

      {(room.furniture ?? []).map((item) => (
        <FurnitureItem
          key={item.id}
          item={item}
          room={room}
          floorLift={floorLift}
          cut={cut}
          isSelected={item.id === selectedFurnitureId}
          highlightColor={palette.brand}
          onRoomSelect={onClick}
          onDragChange={onFurnitureDragChange}
          lamp={night ? { on: lit, color: lamp } : null}
        />
      ))}

      <RoomColumns3D room={room} cut={cut} onClick={onClick} />
      <RoomBeams3D room={room} cut={cut} onClick={onClick} />

      {isSelected && (
        <mesh position={[0, wallTopFor(cut) / 2, 0]} raycast={() => null}>
          <boxGeometry args={[width, wallTopFor(cut), height]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color={palette.brand} lineWidth={2} />
        </mesh>
      )}
    </group>
  )
}
