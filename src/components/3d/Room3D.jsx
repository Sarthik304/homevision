import { useEffect, useMemo, useRef, useState } from 'react'
import { Plane, Quaternion, SRGBColorSpace, Shape, TextureLoader, Vector3 } from 'three'
import { Edges, Html, Line } from '@react-three/drei'
import useHouseStore from '../../store/useHouseStore'
import { getColors, radius } from '../../theme'
import { getLPolygon } from '../../constants/lshape'
import { getQuadPolygon, quadCornersOf } from '../../constants/quad'
import { getLWallDefs, getQuadWallDefs, getRectWallDefs, wallInwardSign, WALL_THICKNESS } from '../../utils/wallGeometry'
import { findAdjacentWall } from '../../utils/roomAdjacency'
import { MIN_FURNITURE_SIZE } from '../../utils/furnitureGeometry'
import DimensionInput from '../ui/DimensionInput'
import {
  movePictureToPoint,
  pictureCenterX,
  pictureGrabOffset,
  pictureOppositeCorner,
  resizePictureToPoint,
} from '../../utils/pictureGeometry'

const WALL_HEIGHT = 3
const DOOR_HEIGHT = 2.1
const WINDOW_SILL = 0.9
const EPS = 0.001

const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }

// proportions for a sofa's seat/backrest/armrest breakdown, as fractions of its own bounding box
const SOFA_SEAT_HEIGHT_RATIO = 0.5
const SOFA_BACK_DEPTH_RATIO = 0.18
const SOFA_ARM_WIDTH_RATIO = 0.14
const SOFA_ARM_HEIGHT_RATIO = 0.8

// a sofa built from 4 boxes (seat, backrest, 2 armrests) instead of one slab — the same
// base + backrest + arms breakdown a real sofa build uses, just boxes instead of bricks
function SofaMesh({ width, height, depth, color }) {
  const armW = width * SOFA_ARM_WIDTH_RATIO
  const backD = depth * SOFA_BACK_DEPTH_RATIO
  const seatH = height * SOFA_SEAT_HEIGHT_RATIO
  const armH = height * SOFA_ARM_HEIGHT_RATIO
  const seatW = width - armW * 2
  const seatD = depth - backD

  return (
    <group>
      <mesh position={[0, seatH / 2, backD / 2]} castShadow receiveShadow>
        <boxGeometry args={[seatW, seatH, seatD]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, height / 2, -depth / 2 + backD / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, height, backD]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[-width / 2 + armW / 2, armH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[armW, armH, depth]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[width / 2 - armW / 2, armH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[armW, armH, depth]} />
        <meshStandardMaterial color={color} />
      </mesh>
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

function LegoBedMesh({ width, height, depth, color }) {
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

  return (
    <group>
      {/* base frame — full footprint, no studs (the course above just rests on it) */}
      <mesh position={[0, courseH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, courseH, depth]} />
        <meshStandardMaterial color={color} />
      </mesh>

      {/* headboard's lower course — no studs, the upper headboard course sits directly on it */}
      <mesh position={[0, courseH * 1.5, (headZStart + headZEnd) / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, courseH, endDepth]} />
        <meshStandardMaterial color={color} />
      </mesh>

      {/* footboard — studded */}
      <mesh position={[0, courseH * 1.5, (footZStart + footZEnd) / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, courseH, endDepth]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <StudGrid
        cols={LEGO_BED_STUD_COLS}
        rows={1}
        xStart={-width / 2}
        xEnd={width / 2}
        zStart={footZStart}
        zEnd={footZEnd}
        y={courseH * 2}
        radius={studRadius}
        height={studHeight}
        color={color}
      />

      {/* mattress plate — studded, always white regardless of the bed's chosen color */}
      <mesh position={[0, courseH * 1.5, (mattressZStart + mattressZEnd) / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, courseH, mattressDepth]} />
        <meshStandardMaterial color={LEGO_BED_WHITE} />
      </mesh>
      <StudGrid
        cols={LEGO_BED_STUD_COLS}
        rows={LEGO_BED_STUD_MATTRESS_ROWS}
        xStart={-width / 2}
        xEnd={width / 2}
        zStart={mattressZStart}
        zEnd={mattressZEnd}
        y={courseH * 2}
        radius={studRadius}
        height={studHeight}
        color={LEGO_BED_WHITE}
      />

      {/* headboard's upper course — only over the head end, what makes it taller than the footboard */}
      <mesh position={[0, courseH * 2.5, (headZStart + headZEnd) / 2]} castShadow receiveShadow>
        <boxGeometry args={[width, courseH, endDepth]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <StudGrid
        cols={LEGO_BED_STUD_COLS}
        rows={1}
        xStart={-width / 2}
        xEnd={width / 2}
        zStart={headZStart}
        zEnd={headZEnd}
        y={courseH * 3}
        radius={studRadius}
        height={studHeight}
        color={color}
      />
    </group>
  )
}

// shared, stateless horizontal plane at y=0 — every room's floor sits here, used to turn a
// pointer ray into a world-space point while dragging furniture
const FLOOR_PLANE = new Plane(new Vector3(0, 1, 0), 0)

// a furniture item you can pick up and move in the 3D view: click (or tap) it, drag to
// reposition, release to drop. A fresh click/tap is needed to start moving it again afterward —
// there's no "carry" mode, this is a plain press-drag-release like the 2D editor's furniture.
function FurnitureItem({ item, room, isSelected, highlightColor, onRoomSelect, onDragChange }) {
  const selectFurniture = useHouseStore((s) => s.selectFurniture)
  const updateFurniture = useHouseStore((s) => s.updateFurniture)
  const removeFurniture = useHouseStore((s) => s.removeFurniture)
  const unit = useHouseStore((s) => s.unit)
  const darkMode = useHouseStore((s) => s.darkMode)
  const color = getColors(darkMode)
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
  function pointerToRoomLocal(e, plane = FLOOR_PLANE) {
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
    const x = Math.min(Math.max(0, rawX), Math.max(0, room.width - item.width))
    const y = Math.min(Math.max(0, rawY), Math.max(0, room.height - item.depth))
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
  const rotatePlane = new Plane(new Vector3(0, 1, 0), -item.height / 2)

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

  return (
    <group
      ref={groupRef}
      position={[baseX, 0, baseZ]}
      rotation={[0, -((item.rotation ?? 0) * Math.PI) / 180, 0]}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {isSofa ? (
        <SofaMesh width={item.width} height={item.height} depth={item.depth} color={item.color} />
      ) : isLegoBed ? (
        <LegoBedMesh width={item.width} height={item.height} depth={item.depth} color={item.color} />
      ) : (
        <mesh position={[0, item.height / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[item.width, item.height, item.depth]} />
          <meshStandardMaterial color={item.color} />
        </mesh>
      )}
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
            style={{
              width: 180,
              background: color.bg,
              border: `1.5px solid ${color.text}`,
              borderRadius: radius.md,
              '--pixel-shadow-color': color.text,
              padding: 10,
              cursor: 'default',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
                gap: 6,
              }}
            >
              <span style={{ fontSize: 12, fontWeight: 700, color: color.text }}>{item.label} size</span>
              <button
                onClick={() => setShowDimensionPopup(false)}
                aria-label="Close"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: color.muted,
                  cursor: 'pointer',
                  fontSize: 15,
                  lineHeight: 1,
                  padding: '2px 4px',
                }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                ['width', 'Width'],
                ['depth', 'Depth'],
                ['height', 'Height'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label style={{ fontSize: 11, color: color.muted, display: 'block', marginBottom: 4 }}>
                    {label} ({unit})
                  </label>
                  <DimensionInput
                    valueMeters={item[key]}
                    unit={unit}
                    min={MIN_FURNITURE_SIZE}
                    onCommit={(meters) => updateFurniture(room.id, item.id, { [key]: meters })}
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      fontSize: 12,
                      border: `1px solid ${color.borderInput}`,
                      borderRadius: radius.sm,
                      background: color.surface,
                      color: color.text,
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              ))}

              <div>
                <label style={{ fontSize: 11, color: color.muted, display: 'block', marginBottom: 4 }}>Rotation (°)</label>
                <input
                  type="number"
                  step={1}
                  value={Math.round(item.rotation ?? 0)}
                  onChange={(e) => {
                    const deg = Number(e.target.value)
                    if (Number.isFinite(deg)) updateFurniture(room.id, item.id, { rotation: ((deg % 360) + 360) % 360 })
                  }}
                  style={{
                    width: '100%',
                    padding: '6px 8px',
                    fontSize: 12,
                    border: `1px solid ${color.borderInput}`,
                    borderRadius: radius.sm,
                    background: color.surface,
                    color: color.text,
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <button
                className="pixel-btn"
                onClick={() => removeFurniture(room.id, item.id)}
                style={{
                  padding: '7px 0',
                  borderRadius: radius.sm,
                  border: `1px solid ${color.danger}`,
                  background: 'transparent',
                  color: color.danger,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                Delete {item.label}
              </button>
            </div>
          </div>
        </Html>
      )}
    </group>
  )
}

// manual double-click detection (Safari/touch don't reliably fire native dblclick on canvas)
const DOUBLE_CLICK_MS = 350

function computeOpenings(length, doors, windows) {
  const openings = []

  doors.forEach((d) => {
    const w = Math.min(d.width, length)
    const start = Math.max(0, d.offset * length - w / 2)
    const end = Math.min(length, start + w)
    openings.push({ start, end, bottom: 0, top: DOOR_HEIGHT, type: 'door' })
  })

  windows.forEach((win) => {
    const w = Math.min(win.width, length)
    const start = Math.max(0, win.offset * length - w / 2)
    const end = Math.min(length, start + w)
    // tall windows push the sill down rather than getting truncated
    const requestedHeight = Math.min(win.height, WALL_HEIGHT)
    const top = Math.min(WALL_HEIGHT, WINDOW_SILL + requestedHeight)
    const bottom = Math.max(0, top - requestedHeight)
    openings.push({ start, end, bottom, top, type: 'window' })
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

// splits a wall rectangle into solid boxes around its door/window openings
function buildSolidSegments(length, openings) {
  const bounds = new Set([0, length])
  openings.forEach((o) => {
    bounds.add(Math.max(0, Math.min(length, o.start)))
    bounds.add(Math.max(0, Math.min(length, o.end)))
  })
  const sorted = Array.from(bounds).sort((a, b) => a - b)

  const segments = []
  for (let i = 0; i < sorted.length - 1; i++) {
    const xa = sorted[i]
    const xb = sorted[i + 1]
    if (xb - xa < EPS) continue
    const mid = (xa + xb) / 2

    const blocked = openings
      .filter((o) => o.start <= mid && o.end >= mid)
      .map((o) => [o.bottom, o.top])
      .sort((a, b) => a[0] - b[0])

    const merged = []
    blocked.forEach(([b, t]) => {
      const last = merged[merged.length - 1]
      if (last && b <= last[1] + EPS) {
        last[1] = Math.max(last[1], t)
      } else {
        merged.push([b, t])
      }
    })

    let cursor = 0
    merged.forEach(([b, t]) => {
      if (b - cursor > EPS) segments.push({ x: xa, w: xb - xa, y: cursor, h: b - cursor })
      cursor = Math.max(cursor, t)
    })
    if (WALL_HEIGHT - cursor > EPS) {
      segments.push({ x: xa, w: xb - xa, y: cursor, h: WALL_HEIGHT - cursor })
    }
  }
  return segments
}

// flat non-rectangular mesh for floor/ceiling — any ordered polygon works (flipY handles their opposite X rotations)
function buildPolygonShape(points, width, height, flipY) {
  const shape = new Shape()
  points.forEach(({ x, y }, i) => {
    const sx = x - width / 2
    const sy = flipY ? height / 2 - y : y - height / 2
    if (i === 0) shape.moveTo(sx, sy)
    else shape.lineTo(sx, sy)
  })
  shape.closePath()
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
function PictureFrame({ picture, length, thickness, insideSign, wallGroupRef, roomId, wallKind, wallKey, onDragChange }) {
  const texture = usePictureTexture(picture.src)
  const updatePicture = useHouseStore((s) => s.updatePicture)
  const updateInteriorPicture = useHouseStore((s) => s.updateInteriorPicture)
  const resizeRef = useRef(null)
  const moveRef = useRef(null)

  const centerX = pictureCenterX(picture, length)
  const centerY = picture.bottom + picture.height / 2
  const localZ = insideSign * (thickness / 2 + PICTURE_FRAME_DEPTH / 2)
  const handleZ = insideSign * (thickness / 2 + PICTURE_FRAME_DEPTH + 0.02)

  const commitUpdate = (updates) => {
    if (wallKind === 'boundary') updatePicture(roomId, picture.id, updates)
    else updateInteriorPicture(roomId, wallKey, picture.id, updates)
  }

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

  const endResize = (e) => {
    if (!resizeRef.current) return
    e.stopPropagation()
    resizeRef.current = null
    onDragChange(false)
  }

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

  const endMove = (e) => {
    if (!moveRef.current) return
    e.stopPropagation()
    moveRef.current = null
    onDragChange(false)
  }

  const corners = ['tl', 'tr', 'bl', 'br'].map((key) => ({
    key,
    x: key.endsWith('l') ? centerX - picture.width / 2 : centerX + picture.width / 2,
    y: key.startsWith('t') ? picture.bottom + picture.height : picture.bottom,
  }))

  return (
    <>
      <group
        position={[centerX, centerY, localZ]}
        rotation={[0, insideSign > 0 ? 0 : Math.PI, 0]}
        onClick={(e) => e.stopPropagation()}
      >
        <mesh onPointerDown={startMove} onPointerMove={moveMove} onPointerUp={endMove} onPointerCancel={endMove}>
          <boxGeometry args={[picture.width + PICTURE_FRAME_MARGIN, picture.height + PICTURE_FRAME_MARGIN, PICTURE_FRAME_DEPTH]} />
          <meshStandardMaterial color={PICTURE_FRAME_COLOR} />
        </mesh>
        {texture && (
          <mesh
            position={[0, 0, PICTURE_FRAME_DEPTH / 2 + 0.001]}
            onPointerDown={startMove}
            onPointerMove={moveMove}
            onPointerUp={endMove}
            onPointerCancel={endMove}
          >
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

function WallWithOpenings({ length, position, rotation, thickness = WALL_THICKNESS, trimStart = 0, trimEnd = 0, color, glassColor, roomId, wallKind, wallKey, onClick, onSelectWall, onWallDoubleClick, pickMode, onWallColorPick, doors, windows, pictures, onPictureDragChange }) {
  const wallGroupRef = useRef(null)
  const openings = useMemo(() => computeOpenings(length, doors, windows), [length, doors, windows])
  const segments = useMemo(
    () => clipSegments(buildSolidSegments(length, openings), trimStart, trimEnd, length),
    [length, openings, trimStart, trimEnd]
  )
  const windowOpenings = openings.filter((o) => o.type === 'window')
  const insideSign = useMemo(() => wallInwardSign(position, rotation[1]), [position, rotation])
  const lastClickRef = useRef(0)

  const handleClick = (e) => {
    e.stopPropagation()

    if (pickMode) {
      onWallColorPick(roomId, wallKind, wallKey)
      return
    }

    onClick(roomId)
    onSelectWall(wallKind, wallKey)

    const now = performance.now()
    if (now - lastClickRef.current < DOUBLE_CLICK_MS) {
      lastClickRef.current = 0
      onWallDoubleClick(roomId, wallKind, wallKey, e.nativeEvent)
    } else {
      lastClickRef.current = now
    }
  }

  return (
    <group ref={wallGroupRef} position={position} rotation={rotation}>
      {segments.map((seg, i) => (
        <mesh
          key={i}
          position={[seg.x + seg.w / 2 - length / 2, seg.y + seg.h / 2, 0]}
          castShadow
          receiveShadow
          onClick={handleClick}
        >
          <boxGeometry args={[seg.w, seg.h, thickness]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}

      {windowOpenings.map((win, i) => (
        <mesh
          key={`glass-${i}`}
          position={[(win.start + win.end) / 2 - length / 2, (win.bottom + win.top) / 2, 0]}
          onClick={handleClick}
        >
          <boxGeometry args={[win.end - win.start, win.top - win.bottom, thickness * 0.4]} />
          <meshStandardMaterial color={glassColor} transparent opacity={0.35} />
        </mesh>
      ))}

      {pictures.map((pic) => (
        <PictureFrame
          key={pic.id}
          picture={pic}
          length={length}
          thickness={thickness}
          insideSign={insideSign}
          wallGroupRef={wallGroupRef}
          roomId={roomId}
          wallKind={wallKind}
          wallKey={wallKey}
          onDragChange={onPictureDragChange}
        />
      ))}
    </group>
  )
}

export default function Room3D({ room, rooms = [], isSelected, onClick, onSelectWall, onWallDoubleClick, onFloorDoubleClick, pickMode, onWallColorPick, onFurnitureDragChange, onPictureDragChange }) {
  const lastFloorClickRef = useRef(0)
  const darkMode = useHouseStore((s) => s.darkMode)
  const selectedFurnitureId = useHouseStore((s) => s.selectedFurnitureId)
  const palette = getColors(darkMode)
  const { width, height, x, y, wallColor, floorColor } = room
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

  const polygonPoints = isL
    ? getLPolygon(width, height, notchWidth, notchHeight)
    : isQuad
      ? getQuadPolygon(corners)
      : null

  const floorShape = useMemo(
    () => (polygonPoints ? buildPolygonShape(polygonPoints, width, height, true) : null),
    [polygonPoints, width, height]
  )
  const ceilingShape = useMemo(
    () => (polygonPoints ? buildPolygonShape(polygonPoints, width, height, false) : null),
    [polygonPoints, width, height]
  )

  // every boundary wall on a room shares one thickness so their corners miter without a gap —
  // real houses build their exterior walls uniformly too, unlike interior partition walls, which
  // do carry their own individual thickness (see room.interiorWalls[].thickness below)
  const boundaryThickness = room.wallThickness ?? WALL_THICKNESS
  // halve a side's thickness where it sits flush against another room, so the two rooms' own
  // halves — each still independently colored/decorated — read as one shared wall instead of two
  // full-thickness walls stacked back to back. findAdjacentWall only matches plain, unrotated
  // rects, so L-shape/quad/rotated rooms fall through to their unchanged, uniform thickness.
  const wallThicknessByKey = {
    top: findAdjacentWall(rooms, room, 'top') ? boundaryThickness / 2 : boundaryThickness,
    bottom: findAdjacentWall(rooms, room, 'bottom') ? boundaryThickness / 2 : boundaryThickness,
    left: findAdjacentWall(rooms, room, 'left') ? boundaryThickness / 2 : boundaryThickness,
    right: findAdjacentWall(rooms, room, 'right') ? boundaryThickness / 2 : boundaryThickness,
  }
  const wallDefs = isL
    ? getLWallDefs(width, height, notchWidth, notchHeight, boundaryThickness)
    : isQuad
      ? getQuadWallDefs(corners, width, height, boundaryThickness)
      : getRectWallDefs(width, height, wallThicknessByKey)

  return (
    <group position={[posX, 0, posZ]} rotation={[0, -((room.rotation ?? 0) * Math.PI) / 180, 0]}>
      <mesh
        position={[0, 0, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation()
          if (pickMode) return
          onClick(room.id)

          const now = performance.now()
          if (now - lastFloorClickRef.current < DOUBLE_CLICK_MS) {
            lastFloorClickRef.current = 0
            // undo the room group's own position/rotation to land back in item.x/item.y's
            // room-local, top-left-origin frame — same convention pointerToRoomLocal uses below
            const rotationRad = ((room.rotation ?? 0) * Math.PI) / 180
            const cos = Math.cos(rotationRad)
            const sin = Math.sin(rotationRad)
            const dx = e.point.x - posX
            const dz = e.point.z - posZ
            const localX = dx * cos + dz * sin + width / 2
            const localY = -dx * sin + dz * cos + height / 2
            onFloorDoubleClick(room.id, localX, localY, e.nativeEvent)
          } else {
            lastFloorClickRef.current = now
          }
        }}
      >
        {polygonPoints ? <shapeGeometry args={[floorShape]} /> : <planeGeometry args={[width, height]} />}
        <meshStandardMaterial color={floorColor} />
      </mesh>

      {anyWalls && (
        <mesh position={[0, WALL_HEIGHT, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          {polygonPoints ? <shapeGeometry args={[ceilingShape]} /> : <planeGeometry args={[width, height]} />}
          <meshStandardMaterial color={palette.ceiling} />
        </mesh>
      )}

      {wallDefs
        .filter((w) => walls[w.key])
        .map((w) => (
          <WallWithOpenings
            key={w.key}
            length={w.length}
            position={w.position}
            rotation={w.rotation}
            thickness={wallThicknessByKey[w.key] ?? boundaryThickness}
            trimStart={w.trimStart}
            trimEnd={w.trimEnd}
            color={(room.wallColors ?? {})[w.key] ?? wallColor}
            glassColor={palette.glass}
            roomId={room.id}
            wallKind="boundary"
            wallKey={w.key}
            onClick={onClick}
            onSelectWall={onSelectWall}
            onWallDoubleClick={onWallDoubleClick}
            pickMode={pickMode}
            onWallColorPick={onWallColorPick}
            doors={doors.filter((d) => d.wall === w.key)}
            windows={windows.filter((win) => win.wall === w.key)}
            pictures={pictures.filter((p) => p.wall === w.key)}
            onPictureDragChange={onPictureDragChange}
          />
        ))}

      {(room.interiorWalls ?? []).map((wall) => {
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
            length={wallLength}
            position={[midX, 0, midZ]}
            rotation={[0, angle, 0]}
            thickness={wall.thickness}
            color={wall.color ?? wallColor}
            glassColor={palette.glass}
            roomId={room.id}
            wallKind="interior"
            wallKey={wall.id}
            onClick={onClick}
            onSelectWall={onSelectWall}
            onWallDoubleClick={onWallDoubleClick}
            pickMode={pickMode}
            onWallColorPick={onWallColorPick}
            doors={wall.doors ?? []}
            windows={wall.windows ?? []}
            pictures={wall.pictures ?? []}
            onPictureDragChange={onPictureDragChange}
          />
        )
      })}

      {(room.furniture ?? []).map((item) => (
        <FurnitureItem
          key={item.id}
          item={item}
          room={room}
          isSelected={item.id === selectedFurnitureId}
          highlightColor={palette.brand}
          onRoomSelect={onClick}
          onDragChange={onFurnitureDragChange}
        />
      ))}

      {isSelected && (
        <mesh position={[0, WALL_HEIGHT / 2, 0]} raycast={() => null}>
          <boxGeometry args={[width, WALL_HEIGHT, height]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          <Edges color={palette.brand} lineWidth={2} />
        </mesh>
      )}
    </group>
  )
}
