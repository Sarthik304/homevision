import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Konva from 'konva'
import { Stage, Layer, Rect, Group, Line, Circle, Arc, Arrow } from 'react-konva'
import { useShallow } from 'zustand/react/shallow'
import useHouseStore from '../../store/useHouseStore'
import useDesignsStore from '../../store/useDesignsStore'
import useToastStore from '../../store/useToastStore'
import useGridStore from '../../store/useGridStore'
import { paintAnnotations, planAnnotations, roomSummary, sheetHtml } from '../../utils/planSheet'
import { getColors, radius } from '../../theme'
import { SCALE, PADDING, MIN_ROOM_SIZE } from '../../constants/floorPlan'
import { getLEdges, getLPolygon, isLShape, MIN_NOTCH, L_WALL_KEYS, DEFAULT_L_WALLS } from '../../constants/lshape'
import { QUAD_CORNER_KEYS, getQuadEdges, getQuadPolygon, quadCornersOf } from '../../constants/quad'
import { rotateAround, getRoomAABB } from '../../utils/roomGeometry'
import {
  MIN_INTERIOR_WALL_LENGTH,
  SNAP_ANGLE_THRESHOLD_DEG,
  computeWallBodyTranslate,
  computeWallEndpointMove,
  roomsInMarquee,
} from '../../utils/interiorWallGeometry'
import { getRoomWallAngles, snapQuadCorner, snapToOtherRooms } from '../../utils/quadGeometry'
import { MIN_BOUNDARY_WALL_LENGTH, getBoundaryWallLength, resizeQuadWall, resizeRectOrLWall } from '../../utils/boundaryWallGeometry'
import { resizeFurnitureCorner } from '../../utils/furnitureGeometry'
import { furnitureInTheWay, inTheWayText } from '../../utils/clearance'
import { furnitureKind } from '../../constants/furniture'
import { isOverhead, thinPieceHitStroke } from '../../utils/furnitureMount'
import { OUTSIDE_REACH, holdPiece, isFigure, isOutside } from '../../utils/furnitureOutside'
import usePeopleStore from '../../store/usePeopleStore'
import FurniturePlanArt from './FurniturePlanArt'
import FurnitureLabel from './FurnitureLabel'
import { LoadBearingMark, RoomBeams, RoomColumns } from './StructureMarks'
import LowWallMark from './LowWallMark'
import { cleanWallHeight } from '../../utils/wallHeight'
import useColumnStore from '../../store/useColumnStore'
import { confirmMove } from '../../utils/structure'
import { eventClientXY } from '../../utils/pointerPosition'
import { DRAG_STARTS_AFTER, isDoubleTap } from '../../utils/doubleTap'
import { fitView, maxZoomFor, viewAfterResize } from '../../utils/viewFit'
import { gridStepMetres, tidy } from '../../utils/snapGrid'
import { NO_GUIDES, alignThreshold, findGuides, nearbyBoxes, sameGuides, snapEdge, snapMove } from '../../utils/snapRooms'
import { DIMENSION_REACH, houseExtent } from '../../utils/dimensionLines'
import { holdAtFit, wheelZoomFactor } from '../../utils/wheelZoom'
import DimensionInput from '../ui/DimensionInput'
import RoomLabels from './RoomLabels'
import DimensionLines from './DimensionLines'
import EmptyPlanCard from './EmptyPlanCard'
import PlanHint from './PlanHint'
import PlanKey from './PlanKey'
import PlotBoundary, { PLOT_BOUNDARY, PLOT_LABEL } from './PlotBoundary'
import PlanContextMenu from './PlanContextMenu'
import ShortcutsHelp from './ShortcutsHelp'
import { HoverAid } from './HoverAid'
import { outOfRoom, overFurniture, overRoom, overWall } from '../../utils/hoverAid'
import Tooltip from '../ui/Tooltip'
import useShortcutsHelp from '../../store/useShortcutsHelp'
import { menuTargetOf, planMenuItems, selectForMenu } from '../../utils/planMenu'
import './planKeyboard.css'
import RoomFlash from './RoomFlash'
import GridOptions, { GridIcon } from './GridOptions'
import { GridLines, GuideLines, SNAP_AID } from './SnapAids'
import useIsMobile from '../../hooks/useIsMobile'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import useIsTouchScreen from '../../hooks/useIsTouchScreen'
import { placePopup } from '../../utils/popupPosition'
import { WALL_THICKNESS, getRoomWallLayout, halfAt } from '../../utils/wallGeometry'
import { isPlannable } from '../../utils/wallPlan'
import { ownedDoors, ownedWindows } from '../../utils/doorLeaf'
import { doorHinges, withHinges } from '../../utils/walkGeometry'
import { roomPointToHouse } from '../../utils/sharedWalls'
import { levelCount, levelName, roomsOnLevel } from '../../constants/levels'
import { placeStair, snapBoxes, stairColumn, stairOutline, stairParts, stairPath, stairTreadLines, stairsReachOutside } from '../../utils/stairs'
import { doorSwingPoints, openingRange, slidOffset, wallMasonryPolygons, wallMasonryRects } from '../../utils/wallPlan2d'
import { FurnitureSizeForm, PopupCard, PopupHeader } from '../ui/PopupParts'
import { popupFieldLabel, popupInputStyle } from '../ui/uiStyles'
import { DISCLAIMER } from '../../constants/disclaimer'
import { addFootnote } from '../../utils/footnote'
import { addPlanKey } from '../../utils/planKey'
import { konvaToSvg } from '../../utils/konvaSvg'
import { planSvg, planSvgName } from '../../utils/planSvg'
import { registerSvgSaver } from '../../utils/planExport'
import { registerFloorPictures } from '../../utils/planPictures'
import { qrPng } from '../../utils/qrCode'
import { PLOT_COLORS, paintPlotLabel, plotLabelOnPicture, plotSummary } from '../../utils/plot'
import { isDoorless } from '../../constants/openings'
import { linkState } from '../../utils/shareExpiry'
import { shareLinkFor } from '../../utils/shareLink'

// phones report a pixel ratio of 3, which makes every redraw push nine times the pixels of a plain
// screen; 2 still looks sharp at phone size and redraws far faster
if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
  Konva.pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
}

const PICTURE_RATIO = 2 // saved and printed pictures are drawn at twice the screen's detail
const PACK_PICTURE_SIZE = { width: 1400, height: 700 } // the plan pack's floor pictures are all this shape and detail (before the doubling), on any screen
const MIN_ZOOM = 0.25
const MAX_ZOOM = 3
const FIRST_ROOM_ZOOM = 1.5 // how close the first room of an empty plot is shown
const FIT_OPTIONS = { sceneScale: SCALE, padding: PADDING, minZoom: MIN_ZOOM, maxZoom: MAX_ZOOM }
// a phone has little room to spare, so the plan gets a thin margin instead of the roomy desktop one
const PHONE_FIT_OPTIONS = { ...FIT_OPTIONS, margin: 12 }
// `size`: the canvas it is for, which sets how close the plan may be framed (a monitor-sized canvas gets a closer limit than a laptop's: see maxZoomFor)
const fitOptions = (size) => {
  const base = window.matchMedia?.('(pointer: coarse)').matches ? PHONE_FIT_OPTIONS : FIT_OPTIONS
  const sized = { ...base, maxZoom: maxZoomFor(size, base.maxZoom) }
  // with the dimension lines showing, the plan keeps clear of them
  return useHouseStore.getState().dimensionLines ? { ...sized, margin: Math.max(sized.margin ?? 40, DIMENSION_REACH + 12) } : sized
}
const ZOOM_STEP = 1.15
const HANDLE_SIZE = 9 // px, edge resize handle size
const EDGE_CURSORS = { top: 'ns-resize', bottom: 'ns-resize', left: 'ew-resize', right: 'ew-resize' }
const L_EDGE_CURSORS = { top: 'ns-resize', bottom: 'ns-resize', notchH: 'ns-resize', left: 'ew-resize', right: 'ew-resize', notchV: 'ew-resize' }
const INTERIOR_HANDLE_RADIUS = 7 // px, interior wall endpoint handle
const OPENING_HANDLE_RADIUS = 7 // px, the grab handle on a door or window of a selected wall
const OPENING_HANDLE_LIFT = 15 // px, how far into the room it sits from a room's own wall, clear of the room's resize handle
const PICTURE_MARKER_DEPTH = 10 // px, how far a picture's 2D marker sits in from the wall line
const ROTATE_SNAP_DEG = 45 // degrees per rotation handle "click"
const ROTATE_HANDLE_DIST = 24 // px above the room's top edge for its rotation handle
const ROTATE_HANDLE_RADIUS = 6 // px
const ROTATE_NEIGHBOR_PROXIMITY = 3 // meters, how close a room's bounding box must be to count as a rotation-snap neighbor

const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }
const WALL_KEYS = ['top', 'bottom', 'left', 'right']
const FURNITURE_CORNERS = ['tl', 'tr', 'bl', 'br']
const FURNITURE_CORNER_CURSORS = { tl: 'nwse-resize', br: 'nwse-resize', tr: 'nesw-resize', bl: 'nesw-resize' }
const MOBILE_POPUP_WIDTH = 240 // wide enough for 16px inputs, which phones need to avoid zooming in on focus
const DIMENSION_POPUP_WIDTH = 180
const DIMENSION_POPUP_HEIGHT = 345 // (with the two fields for where it stands)
const WALL_LENGTH_POPUP_WIDTH = 170
const WALL_LENGTH_POPUP_HEIGHT = 100
// manual double-click detection (Konva's dblclick is unreliable on draggable shapes)
const DOUBLE_CLICK_MS = 350

// true if two rooms' bounding boxes are within margin meters of each other (approximate, for rotation-snap gating)
// A door's leaf on the plan, in pixels: where its hinge is along the wall, how long the leaf is, and the way the shut leaf runs
// from the hinge (`u`: along the wall). The same hanging the 3D view uses (see leafPlacement), without the small gap at the hinge.
function planLeaf(start, width, lengthPx, hinge, u) {
  const inset = (hinge?.inset ?? 0) * SCALE
  const reach = Math.max(0, width - inset)
  if (hinge?.end) return { edge: Math.min(lengthPx, start + width) - inset, reach, shut: [-u[0], -u[1]] }
  return { edge: start + inset, reach, shut: u }
}

function roomsAreNear(a, b, margin) {
  const within1D = (aMin, aMax, bMin, bMax) => aMin - margin <= bMax && bMin - margin <= aMax
  return (
    within1D(a.x, a.x + a.width, b.x, b.x + b.width) &&
    within1D(a.y, a.y + a.height, b.y, b.y + b.height)
  )
}

// cuts door gaps out of a wall, returns remaining [start, end] solid stretches
function solidWallStretches(lengthPx, doors) {
  const gaps = doors
    .map((d) => {
      const w = Math.min(d.width * SCALE, lengthPx)
      const start = Math.max(0, d.offset * lengthPx - w / 2)
      return [start, Math.min(lengthPx, start + w)]
    })
    .sort((a, b) => a[0] - b[0])

  const solids = []
  let cursor = 0
  gaps.forEach(([s, e]) => {
    if (s - cursor > 0.5) solids.push([cursor, s])
    cursor = Math.max(cursor, e)
  })
  if (lengthPx - cursor > 0.5) solids.push([cursor, lengthPx])
  return solids
}

// the mouse pointer's shape while it is over a shape on the plan: spread it onto the shape (`{...hoverCursor('move')}`)
const hoverCursor = (cursor) => ({
  onMouseEnter: (e) => {
    e.target.getStage().container().style.cursor = cursor
  },
  onMouseLeave: (e) => {
    e.target.getStage().container().style.cursor = 'default'
  },
})

// where each door and window of a wall `lengthPx` long is along it, in pixels, for the hover highlight
const openingSpans = (lengthPx, openings) =>
  openings.map((o) => {
    const start = Math.max(0, o.offset * lengthPx - Math.min(o.width * SCALE, lengthPx) / 2)
    return { id: o.id, start, end: Math.min(lengthPx, start + Math.min(o.width * SCALE, lengthPx)) }
  })

// A stair drawn on the plan the way an architect does: the outline of each flight and landing, a line for every
// step and an arrow showing the way up (bending round a landing). Drag it to move it — anywhere: into the next room or
// outside the house — and it settles flush against any wall on the floor that it is brought up to. It stays with its room.
function StairsDrawing({ room, stair, color, snapTo, onMove, onSelect }) {
  const parts = stairParts(stair)
  const column = stairColumn(stair)
  const path = stairPath(stair).flatMap((p) => [p.x * SCALE, p.y * SCALE])
  const grab = (e) => {
    e.cancelBubble = true // moving the stairs must not move the room behind them
  }
  const settled = (e) => placeStair(room, stair, e.target.x() / SCALE, e.target.y() / SCALE, { boxes: snapTo })
  return (
    <Group
      name="stairs"
      x={stair.x * SCALE}
      y={stair.y * SCALE}
      draggable
      onMouseDown={grab}
      onTouchStart={grab}
      onDragStart={grab}
      onDragMove={(e) => {
        e.cancelBubble = true
        const at = settled(e)
        e.target.x(at.x * SCALE)
        e.target.y(at.y * SCALE)
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true
        const at = settled(e)
        onMove(at.x, at.y)
        onSelect() // so the panel shows the room these stairs belong to, wherever they were put
      }}
      {...hoverCursor('move')}
    >
      {parts.map((part, i) =>
        part.kind === 'spiral' ? (
          <Line key={i} points={stairOutline(stair).flatMap((p) => [p.x * SCALE, p.y * SCALE])} closed fill={color.bg} opacity={0.55} stroke={color.text} strokeWidth={1.4} />
        ) : (
          <Rect key={i} x={part.x0 * SCALE} y={part.y0 * SCALE} width={(part.x1 - part.x0) * SCALE} height={(part.y1 - part.y0) * SCALE} fill={color.bg} opacity={0.55} stroke={color.text} strokeWidth={1.4} />
        )
      )}
      {column && <Circle x={column.x * SCALE} y={column.y * SCALE} radius={column.radius * SCALE} fill={color.text} listening={false} />}
      {stairTreadLines(stair).map((line, i) => (
        <Line key={i} points={line.map((v) => v * SCALE)} stroke={color.text} strokeWidth={0.8} opacity={0.7} listening={false} />
      ))}
      <Arrow
        points={path}
        stroke={color.brand}
        fill={color.brand}
        strokeWidth={1.6}
        lineJoin="round"
        pointerLength={7}
        pointerWidth={7}
        listening={false}
      />
    </Group>
  )
}

// each wall's planned masonry (the same boxes the 3D view builds), cut for its doors and windows, in plan pixels.
// A four-sided room's corners are mitres, so its walls come as outlines (`polygons`) instead of rectangles. `centre`
// is how far the wall's centre line is inside the room's outline: nothing for walls planned with their neighbours,
// which are centred on it, half a thickness for the rest, which are built just inside it.
function plannedMasonry(room, rooms) {
  const openings = [...(room.doors ?? []), ...(room.windows ?? [])]
  const centre = isPlannable(room) ? 0 : ((room.wallThickness ?? WALL_THICKNESS) / 2) * SCALE
  return Object.fromEntries(
    getRoomWallLayout(room, rooms).defs.map((def) => {
      const cut = openings.filter((o) => o.wall === def.key)
      return [
        def.key,
        {
          rects: room.shape === 'quad' ? [] : wallMasonryRects(room, def, cut).map((r) => ({ x: r.x * SCALE, y: r.y * SCALE, w: r.w * SCALE, h: r.h * SCALE })),
          polygons: room.shape === 'quad' ? wallMasonryPolygons(room, def, cut).map((polygon) => polygon.flatMap((p) => [p.x * SCALE, p.y * SCALE])) : [],
          half: def.pictureDepth * SCALE,
          halfAtPx: (px) => halfAt(def, px / SCALE) * SCALE, // (half the wall's thickness `px` along it: it can be thicker in some places than others)
          centre,
        },
      ]
    })
  )
}

// a room's walls, doors and windows on the plan, whatever its shape: the edges of a rectangle, of an L (`pixelNW` x
// `pixelNH` notch) or of a four-sided room (`pixelCorners`)
function roomEdges(room, pixelW, pixelH, pixelNW, pixelNH, pixelCorners) {
  return room.shape === 'L'
    ? getLEdges(pixelW, pixelH, pixelNW, pixelNH)
    : room.shape === 'quad'
      ? getQuadEdges(pixelCorners)
      : [
          { key: 'top', from: { x: 0, y: 0 }, to: { x: pixelW, y: 0 }, inward: 1 },
          { key: 'bottom', from: { x: 0, y: pixelH }, to: { x: pixelW, y: pixelH }, inward: -1 },
          { key: 'left', from: { x: 0, y: 0 }, to: { x: 0, y: pixelH }, inward: -1 },
          { key: 'right', from: { x: pixelW, y: 0 }, to: { x: pixelW, y: pixelH }, inward: 1 },
        ]
}

function RoomWalls({ room, rooms, pixelW, pixelH, pixelNW, pixelNH, pixelCorners, isSelected, color, unit, selectedWallKey, onSelectWall }) {
  const edges = roomEdges(room, pixelW, pixelH, pixelNW, pixelNH, pixelCorners)
  return (
    <EdgeWalls
      edges={edges}
      walls={room.walls ?? (room.shape === 'L' ? DEFAULT_L_WALLS : DEFAULT_WALLS)}
      doors={withHinges(ownedDoors(room, rooms), doorHinges(rooms))} // a shared doorway swings once, in the room that owns it
      windows={ownedWindows(room, rooms)} // a window two rooms share is drawn once, in the room that owns it
      pictures={room.pictures ?? []}
      masonry={plannedMasonry(room, rooms)}
      marked={room.loadBearing}
      heights={room.wallHeights}
      unit={unit}
      isSelected={isSelected}
      color={color}
      selectedWallKey={selectedWallKey}
      onSelectWall={onSelectWall}
    />
  )
}

// A round grab handle for each door and window of the selected wall: drag it along the wall to slide the opening there (the
// same `offset` the position slider sets), kept wholly on the wall. `from` is where the wall starts and `u` the unit vector along
// it; `lift` holds the handle that far off the wall (into the room, on a short stem) so it is not lost under the room's own
// resize handle, which sits in the middle of each side. `openings` is the room's own doors and windows on the wall, so a doorway
// two rooms share can be moved from either.
function OpeningHandles({ roomId, openings, from, u, lift = [0, 0], lengthPx, color }) {
  const touch = useIsTouchScreen()
  return openings.map(({ kind, item }) => {
    const width = Math.min(item.width * SCALE, lengthPx)
    const [start, end] = openingRange(lengthPx, { offset: item.offset, width })
    const middle = (start + end) / 2
    const onWall = (t) => [from.x + u[0] * t, from.y + u[1] * t]
    const [wallX, wallY] = onWall(middle)
    const slide = (e) => {
      const along = (e.target.x() - lift[0] - from.x) * u[0] + (e.target.y() - lift[1] - from.y) * u[1]
      const offset = slidOffset(lengthPx, width, along)
      const [x, y] = onWall(offset * lengthPx)
      e.target.position({ x: x + lift[0], y: y + lift[1] }) // (it stays beside the wall)
      const { updateDoor, updateWindow } = useHouseStore.getState()
      ;(kind === 'doors' ? updateDoor : updateWindow)(roomId, item.id, { offset })
    }
    const keepSelection = (e) => {
      e.cancelBubble = true // (a tap on the handle is not a click on the room behind it)
    }
    return (
      <Group key={`${kind}-${item.id}`}>
        {(lift[0] !== 0 || lift[1] !== 0) && <Line points={[wallX, wallY, wallX + lift[0], wallY + lift[1]]} stroke={color.brand} strokeWidth={1.5} listening={false} />}
        <Circle
          x={wallX + lift[0]}
          y={wallY + lift[1]}
          radius={touch ? 10 : OPENING_HANDLE_RADIUS}
          fill={color.bg}
          stroke={color.brand}
          strokeWidth={2.5}
          draggable
          hitStrokeWidth={touch ? 36 : 20}
          onDragMove={slide}
          onDragEnd={slide}
          onClick={keepSelection}
          onTap={keepSelection}
          {...hoverCursor('grab')}
        />
      </Group>
    )
  })
}

// The grab handles of the doors and windows on the room's selected wall (a side of the room, or one of its interior walls).
// Drawn last, over the furniture, so a sofa against the wall cannot cover them.
function RoomOpeningHandles({ room, pixelW, pixelH, pixelNW, pixelNH, pixelCorners, isSelected, selectedWallKey, selectedInteriorWallId, color }) {
  const withKind = (list, kind) => (list ?? []).map((item) => ({ kind, item }))
  const edge = isSelected && selectedWallKey ? roomEdges(room, pixelW, pixelH, pixelNW, pixelNH, pixelCorners).find((e) => e.key === selectedWallKey) : null
  const edgeLength = edge ? Math.hypot(edge.to.x - edge.from.x, edge.to.y - edge.from.y) : 0
  const inner = selectedInteriorWallId ? (room.interiorWalls ?? []).find((w) => w.id === selectedInteriorWallId) : null
  const innerLength = inner ? Math.hypot((inner.x2 - inner.x1) * SCALE, (inner.y2 - inner.y1) * SCALE) : 0
  return (
    <>
      {edge && (room.walls ?? (room.shape === 'L' ? DEFAULT_L_WALLS : DEFAULT_WALLS))[edge.key] && edgeLength >= 1 && (
        <OpeningHandles
          roomId={room.id}
          openings={[...withKind(room.doors, 'doors'), ...withKind(room.windows, 'windows')].filter((o) => o.item.wall === edge.key)}
          from={edge.from}
          u={[(edge.to.x - edge.from.x) / edgeLength, (edge.to.y - edge.from.y) / edgeLength]}
          lift={[(-(edge.to.y - edge.from.y) / edgeLength) * (edge.inward ?? 1) * OPENING_HANDLE_LIFT, (((edge.to.x - edge.from.x) / edgeLength) * (edge.inward ?? 1)) * OPENING_HANDLE_LIFT]} // (into the room)
          lengthPx={edgeLength}
          color={color}
        />
      )}
      {inner && innerLength >= 1 && (
        <OpeningHandles
          roomId={room.id}
          openings={[...withKind(inner.doors, 'doors'), ...withKind(inner.windows, 'windows')]}
          from={{ x: inner.x1 * SCALE, y: inner.y1 * SCALE }}
          u={[((inner.x2 - inner.x1) * SCALE) / innerLength, ((inner.y2 - inner.y1) * SCALE) / innerLength]}
          lengthPx={innerLength}
          color={color}
        />
      )}
    </>
  )
}

// wall/door/window rendering for any room whose boundary is a list of straight edges, at any angle. An edge's
// normal (the way a door swings, and picture markers hang) is its left-hand side as drawn; `edge.inward: -1`
// flips it for an edge drawn the other way round.
function EdgeWalls({ edges, walls, doors, windows, pictures, masonry, marked, heights, unit, isSelected, color, selectedWallKey, onSelectWall }) {
  return edges.filter((edge) => walls[edge.key]).map((edge) => {
    const dx = edge.to.x - edge.from.x
    const dy = edge.to.y - edge.from.y
    const lengthPx = Math.hypot(dx, dy)
    if (lengthPx < 1) return null
    const ux = dx / lengthPx
    const uy = dy / lengthPx
    const side = edge.inward ?? 1
    const nx = -uy * side // unit normal pointing into the room
    const ny = ux * side
    const toPoint = (t) => [edge.from.x + ux * t, edge.from.y + uy * t]
    const wallHighlighted = isSelected && edge.key === selectedWallKey

    const wallDoors = doors.filter((d) => d.wall === edge.key)
    const wallWindows = windows.filter((w) => w.wall === edge.key)
    const wallPictures = pictures.filter((p) => p.wall === edge.key)
    const solids = solidWallStretches(lengthPx, wallDoors)
    const built = masonry?.[edge.key] // the wall drawn at its real thickness, when the room's walls are planned
    const wallFill = wallHighlighted || isSelected ? color.brand : color.text
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI

    return (
      <Group key={edge.key}>
        {built?.rects.map((r, i) => (
          <Rect key={`masonry-${i}`} x={r.x} y={r.y} width={r.w} height={r.h} fill={wallFill} stroke={wallFill} strokeWidth={0.4} listening={false} />
        ))}
        {built?.polygons.map((points, i) => (
          <Line key={`mitred-${i}`} points={points} closed fill={wallFill} stroke={wallFill} strokeWidth={0.4} lineJoin="round" listening={false} />
        ))}

        {!built && solids.map(([s, e2], i) => {
          const [sx, sy] = toPoint(s)
          const [ex, ey] = toPoint(e2)
          return (
            <Line
              key={`wall-${i}`}
              points={[sx, sy, ex, ey]}
              stroke={wallHighlighted ? color.brand : isSelected ? color.brand : color.text}
              strokeWidth={wallHighlighted || isSelected ? 3.5 : 2.5}
              lineCap="square"
              listening={false}
            />
          )
        })}

        {marked?.[edge.key] === true && (
          <LoadBearingMark from={edge.from} u={[ux, uy]} n={[nx, ny]} shift={built ? built.centre : 0} width={built ? built.halfAtPx(lengthPx / 2) * 2 : 5} stretches={solids} color={color} />
        )}

        {cleanWallHeight(heights?.[edge.key]) !== null && (
          <LowWallMark from={edge.from} u={[ux, uy]} n={[nx, ny]} shift={built ? built.centre : 0} width={built ? built.halfAtPx(lengthPx / 2) * 2 : 3} stretches={solids} metres={cleanWallHeight(heights[edge.key])} unit={unit} color={color} />
        )}

        {/* wide click target so the wall's own length can be typed, same pattern as interior walls */}
        <Line
          points={[edge.from.x, edge.from.y, edge.to.x, edge.to.y]}
          stroke={color.brand}
          opacity={wallHighlighted ? 0.18 : 0.001}
          strokeWidth={14}
          lineCap="round"
          hitStrokeWidth={14}
          planKind="wall"
          wallKey={edge.key}
          onMouseMove={(e) => overWall(e, { key: edge.key, from: edge.from, to: edge.to, openings: openingSpans(lengthPx, [...wallDoors, ...wallWindows]) }, { selected: wallHighlighted })}
          onClick={(e) => {
            e.cancelBubble = true
            onSelectWall(edge.key, e.evt)
          }}
          onTap={(e) => {
            e.cancelBubble = true
            onSelectWall(edge.key, e.evt)
          }}
          {...hoverCursor('pointer')}
        />

        {wallWindows.map((win) => {
          const w = Math.min(win.width * SCALE, lengthPx)
          const start = Math.max(0, win.offset * lengthPx - w / 2)
          const end = Math.min(lengthPx, start + w)
          const [sx, sy] = toPoint(start)
          const [ex, ey] = toPoint(end)
          // drawn as an architect would: three thin lines across the gap (both faces and the glass between)
          const wallHalf = built ? built.halfAtPx((start + end) / 2) : 0
          return built ? (
            [-1, 0, 1].map((k) => (
              <Line
                key={`${win.id}-${k}`}
                points={[sx + nx * (built.centre + k * wallHalf), sy + ny * (built.centre + k * wallHalf), ex + nx * (built.centre + k * wallHalf), ey + ny * (built.centre + k * wallHalf)]}
                stroke={color.window}
                strokeWidth={k === 0 ? 1.6 : 1}
                listening={false}
              />
            ))
          ) : (
            <Line key={win.id} points={[sx, sy, ex, ey]} stroke={color.window} strokeWidth={5} lineCap="square" />
          )
        })}

        {wallDoors.map((d) => {
          if (isDoorless(d)) return null // (an opening with no door has no swing to draw)
          const w = Math.min(d.width * SCALE, lengthPx)
          const start = Math.max(0, d.offset * lengthPx - w / 2)
          const mid = start + w / 2
          const [cx, cy] = toPoint(mid)
          if (built) {
            // the leaf, opened square to the wall into the room, and the arc it sweeps
            const { edge, reach, shut } = planLeaf(start, w, lengthPx, d.hinge, [ux, uy]) // (hung further in, or at the far end, when the near one is up against a wall)
            const [edgeX, edgeY] = toPoint(edge)
            const hx = edgeX + nx * built.centre // (from the wall's centre line, which is inside the outline of a room not planned with its neighbours)
            const hy = edgeY + ny * built.centre
            const swing = d.flip ? -1 : 1 // a door set to open the other way swings out of the room
            return (
              <Group key={d.id} listening={false}>
                <Line points={[hx, hy, hx + nx * swing * reach, hy + ny * swing * reach]} stroke={color.muted} strokeWidth={1.2} />
                <Line points={doorSwingPoints([hx, hy], shut, [nx * swing, ny * swing], reach)} stroke={color.muted} strokeWidth={1} dash={[3, 3]} />
              </Group>
            )
          }
          return (
            <Line
              key={d.id}
              points={[cx, cy, cx + nx * w * 0.7, cy + ny * w * 0.7]}
              stroke={color.muted}
              strokeWidth={1.5}
              dash={[3, 3]}
            />
          )
        })}

        {wallPictures.map((pic) => {
          const w = Math.min(pic.width * SCALE, lengthPx)
          const start = Math.max(0, pic.offset * lengthPx - w / 2)
          const [sx, sy] = toPoint(start)
          // a Rect grows toward the edge's left-hand side, so on a flipped edge it starts a depth in from the wall
          const back = side < 0 ? PICTURE_MARKER_DEPTH : 0
          return (
            <Rect
              key={pic.id}
              x={sx + nx * back}
              y={sy + ny * back}
              width={Math.min(w, lengthPx - start)} // a picture hung near a wall's end doesn't overhang it
              height={PICTURE_MARKER_DEPTH}
              rotation={angleDeg}
              fill={color.picture}
              stroke={color.text}
              strokeWidth={1}
              listening={false}
            />
          )
        })}
      </Group>
    )
  })
}

function InteriorWalls({ room, hinges, selectedWallId, color, unit, onSelectWall, onBodyStart, onBodyMove, onBodyEnd, onEndpointStart, onEndpointMove, onEndpointEnd }) {
  const wallsList = room.interiorWalls ?? []
  const locked = room.locked === true // (a locked room's walls can still be picked, but not dragged about)

  return wallsList.map((wall) => {
    const x1px = wall.x1 * SCALE
    const y1px = wall.y1 * SCALE
    const x2px = wall.x2 * SCALE
    const y2px = wall.y2 * SCALE
    const dx = x2px - x1px
    const dy = y2px - y1px
    const lengthPx = Math.hypot(dx, dy)
    if (lengthPx < 1) return null

    const ux = dx / lengthPx
    const uy = dy / lengthPx
    const nx = -uy
    const ny = ux
    const toPoint = (t) => [x1px + ux * t, y1px + uy * t]

    const doors = wall.doors ?? []
    const windows = wall.windows ?? []
    const solids = solidWallStretches(lengthPx, doors)
    const strokeW = Math.max(wall.thickness * SCALE, 3)
    const wallSelected = wall.id === selectedWallId

    const handleSelect = (e) => {
      e.cancelBubble = true
      onSelectWall(wall.id, e.evt)
    }

    return (
      <Group key={wall.id}>
        {solids.map(([s, e], i) => {
          const [sx, sy] = toPoint(s)
          const [ex, ey] = toPoint(e)
          return (
            <Line
              key={`solid-${i}`}
              points={[sx, sy, ex, ey]}
              stroke={wallSelected ? color.brand : color.text}
              strokeWidth={strokeW}
              lineCap="square"
              listening={false}
            />
          )
        })}

        {wall.loadBearing === true && <LoadBearingMark from={{ x: x1px, y: y1px }} u={[ux, uy]} n={[nx, ny]} width={strokeW} stretches={solids} color={color} />}

        {cleanWallHeight(wall.height) !== null && <LowWallMark from={{ x: x1px, y: y1px }} u={[ux, uy]} n={[nx, ny]} width={strokeW} stretches={solids} metres={cleanWallHeight(wall.height)} unit={unit} color={color} />}

        {windows.map((win) => {
          const w = Math.min(win.width * SCALE, lengthPx)
          const start = Math.max(0, win.offset * lengthPx - w / 2)
          const end = Math.min(lengthPx, start + w)
          const [sx, sy] = toPoint(start)
          const [ex, ey] = toPoint(end)
          return (
            <Line
              key={win.id}
              points={[sx, sy, ex, ey]}
              stroke={color.window}
              strokeWidth={5}
              lineCap="square"
              listening={false}
            />
          )
        })}

        {doors.map((d) => {
          if (isDoorless(d)) return null
          // the leaf opened square to the wall, to its left-hand side, and the arc it sweeps (as in the 3D view)
          const w = Math.min(d.width * SCALE, lengthPx)
          const { edge, reach, shut } = planLeaf(Math.max(0, d.offset * lengthPx - w / 2), w, lengthPx, hinges[d.id], [ux, uy]) // (hung further in, or at the far end, when the near one is up against a wall)
          const [hx, hy] = toPoint(edge)
          const swing = d.flip ? -1 : 1
          return (
            <Group key={d.id} listening={false}>
              <Line points={[hx, hy, hx + nx * swing * reach, hy + ny * swing * reach]} stroke={color.muted} strokeWidth={1.2} />
              <Line points={doorSwingPoints([hx, hy], shut, [nx * swing, ny * swing], reach)} stroke={color.muted} strokeWidth={1} dash={[3, 3]} />
            </Group>
          )
        })}

        {(wall.pictures ?? []).map((pic) => {
          const w = Math.min(pic.width * SCALE, lengthPx)
          const start = Math.max(0, pic.offset * lengthPx - w / 2)
          const [sx, sy] = toPoint(start)
          return (
            <Rect
              key={pic.id}
              x={sx}
              y={sy}
              width={w}
              height={PICTURE_MARKER_DEPTH}
              rotation={(Math.atan2(dy, dx) * 180) / Math.PI}
              fill={color.picture}
              stroke={color.text}
              strokeWidth={1}
              listening={false}
            />
          )
        })}

        {/* click target + drag rail for the whole wall */}
        <Line
          points={[x1px, y1px, x2px, y2px]}
          stroke={color.brand}
          opacity={wallSelected ? 0.18 : 0.001}
          strokeWidth={Math.max(strokeW * 1.8, 14)}
          lineCap="round"
          hitStrokeWidth={Math.max(strokeW * 1.8, 14)}
          planKind="interior-wall"
          wallId={wall.id}
          onMouseMove={(e) => overWall(e, { key: wall.id, from: { x: x1px, y: y1px }, to: { x: x2px, y: y2px }, openings: openingSpans(lengthPx, [...doors, ...windows]) }, { selected: wallSelected })}
          draggable={!locked}
          onClick={handleSelect}
          onTap={handleSelect}
          onDragStart={() => onBodyStart(room.id, wall.id)}
          onDragMove={(e) => onBodyMove(e, room.id, wall.id)}
          onDragEnd={(e) => onBodyEnd(e, room.id, wall.id)}
          {...hoverCursor('move')}
        />

        {wallSelected && !locked &&
          [
            ['a', x1px, y1px],
            ['b', x2px, y2px],
          ].map(([endpoint, ex, ey]) => (
            <Circle
              key={endpoint}
              x={ex}
              y={ey}
              radius={INTERIOR_HANDLE_RADIUS}
              fill={color.brand}
              stroke={color.bg}
              strokeWidth={2}
              draggable
              hitStrokeWidth={20}
              onDragStart={() => onEndpointStart(room.id, wall.id)}
              onDragMove={(e) => onEndpointMove(e, room.id, wall.id, endpoint)}
              onDragEnd={(e) => onEndpointEnd(e, room.id, wall.id, endpoint)}
              {...hoverCursor('crosshair')}
            />
          ))}
      </Group>
    )
  })
}

// dummy furniture: a draggable + corner-resizable box per item, clamped to the room's own footprint
function RoomFurniture({
  room,
  color,
  selectedFurnitureId,
  onSelect,
  updateFurniture,
  onResizeMove,
  onResizeEnd,
  onRotateMove,
  onRotateEnd,
}) {
  const showPeople = usePeopleStore((s) => s.showPeople)
  // (what hangs from the ceiling or is fixed high on a wall is drawn last, over the rest, and dashed, the way a plan shows what is above the cut;
  // so are the people for scale, which are only there to judge sizes by, and are left out when they are switched off)
  const onTop = (item) => isOverhead(item.type, item.height) || isFigure(item.type)
  const items = (room.furniture ?? []).filter((item) => showPeople || !isFigure(item.type)).sort((a, b) => Number(onTop(a)) - Number(onTop(b)))
  const inTheWay = furnitureInTheWay(room) // (pieces standing in front of a door are outlined in red, dashed)

  return items.map((item) => {
    const kind = furnitureKind(item.type)
    const art = Array.isArray(kind?.plan) ? kind.plan : null
    const overhead = onTop(item)
    const isSelected = item.id === selectedFurnitureId
    const blocksDoor = inTheWay.has(item.id)
    const pixelX = item.x * SCALE
    const pixelY = item.y * SCALE
    const pixelW = item.width * SCALE
    const pixelD = item.depth * SCALE
    const centerX = pixelX + pixelW / 2
    const centerY = pixelY + pixelD / 2
    const rotationDeg = item.rotation ?? 0
    // corner handles sit outside the furniture's own rotation, so their rest positions are
    // computed by hand — dragging them is un-rotated the same way in resizeFurnitureForCorner
    const rawCorners = {
      tl: [pixelX, pixelY],
      tr: [pixelX + pixelW, pixelY],
      bl: [pixelX, pixelY + pixelD],
      br: [pixelX + pixelW, pixelY + pixelD],
    }

    const clampToRoom = (e) => {
      // the Rect's own x/y is now its center (see the offsetX/offsetY below), so convert to/from
      // the top-left item.x/y this store field and every other consumer expects
      const rawX = e.target.x() / SCALE - item.width / 2
      const rawY = e.target.y() / SCALE - item.depth / 2
      const { x, y } = holdPiece(item.type, room, rawX, rawY, item.width, item.depth) // (inside the room, unless it is a car, a tree, a gate…)
      e.target.x(x * SCALE + pixelW / 2)
      e.target.y(y * SCALE + pixelD / 2)
      e.target.getParent()?.findOne('.furniture-art')?.position({ x: x * SCALE + pixelW / 2, y: y * SCALE + pixelD / 2 }) // (its drawing goes along with it)
      return { x, y }
    }

    const rotateHandleRest = rotateAround(centerX, pixelY - ROTATE_HANDLE_DIST, centerX, centerY, rotationDeg)

    return (
      <Group key={item.id}>
        <Rect
          x={centerX}
          y={centerY}
          offsetX={pixelW / 2}
          offsetY={pixelD / 2}
          rotation={rotationDeg}
          width={pixelW}
          height={pixelD}
          fill={item.color}
          opacity={overhead ? 0.6 : 0.85}
          stroke={blocksDoor ? color.danger : isSelected ? color.brand : color.text}
          strokeWidth={isSelected || blocksDoor ? 2 : 1}
          dash={blocksDoor ? [6, 3] : overhead ? [4, 3] : undefined}
          cornerRadius={kind?.round ? Math.min(pixelW, pixelD) / 2 : 3}
          hitStrokeWidth={thinPieceHitStroke(pixelW, pixelD)} // (a thin piece such as a curtain or an AC is still easy to pick up, an ordinary one gets no extra reach)
          draggable
          planKind="furniture" // (what a right-click or the hover highlight is on: see HoverAid and utils/planMenu.js)
          furnitureId={item.id}
          onMouseOver={(e) => overFurniture(e, item.id, isSelected)}
          onClick={(e) => {
            e.cancelBubble = true
            onSelect(room.id, item.id, e.evt)
          }}
          onTap={(e) => {
            e.cancelBubble = true
            onSelect(room.id, item.id, e.evt)
          }}
          onDragMove={clampToRoom}
          onDragEnd={(e) => {
            const { x, y } = clampToRoom(e)
            updateFurniture(room.id, item.id, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 })
          }}
          {...hoverCursor('move')}
        />

        {art && <FurniturePlanArt plan={art} x={centerX} y={centerY} width={pixelW} height={pixelD} rotation={rotationDeg} stroke={color.text} />}
        {kind?.custom && <FurnitureLabel text={item.label} x={centerX} y={centerY} width={pixelW} height={pixelD} rotation={rotationDeg} fill={color.text} halo={color.bg} />}

        {isSelected &&
          FURNITURE_CORNERS.map((corner) => {
            const [rawX, rawY] = rawCorners[corner]
            const { x: hx, y: hy } = rotateAround(rawX, rawY, centerX, centerY, rotationDeg)
            return (
              <Rect
                key={corner}
                x={hx - HANDLE_SIZE / 2}
                y={hy - HANDLE_SIZE / 2}
                width={HANDLE_SIZE}
                height={HANDLE_SIZE}
                fill={color.bg}
                stroke={color.brand}
                strokeWidth={1.5}
                cornerRadius={2}
                draggable
                hitStrokeWidth={6}
                onDragMove={(e) => onResizeMove(e, room.id, item.id, corner)}
                onDragEnd={(e) => onResizeEnd(e, room.id, item.id, corner)}
                {...hoverCursor(FURNITURE_CORNER_CURSORS[corner])}
              />
            )
          })}

        {isSelected && (
          <>
            <Line
              points={[0, -pixelD / 2, 0, -pixelD / 2 - ROTATE_HANDLE_DIST]}
              x={centerX}
              y={centerY}
              rotation={rotationDeg}
              stroke={color.brand}
              strokeWidth={1}
              listening={false}
            />
            <Circle
              x={rotateHandleRest.x}
              y={rotateHandleRest.y}
              radius={ROTATE_HANDLE_RADIUS}
              fill={color.bg}
              stroke={color.brand}
              strokeWidth={1.5}
              draggable
              hitStrokeWidth={16}
              onDragMove={(e) => onRotateMove(e, room.id, item.id)}
              onDragEnd={(e) => onRotateEnd(e, room.id, item.id)}
              {...hoverCursor('grab')}
            />
          </>
        )}
      </Group>
    )
  })
}

// dumb node; x/y is the handle's target midpoint in stage-pixel space
// sits right on top of the same edge's click target once selected, so it also needs to hand plain
// clicks (not drags) to onSelectWall or a click here would silently swallow the wall-length popup
function ResizeHandle({ roomId, edge, x, y, cursor, color, onResizeStart, onResizeMove, onResizeEnd, onSelectWall }) {
  return (
    <Rect
      x={x - HANDLE_SIZE / 2}
      y={y - HANDLE_SIZE / 2}
      width={HANDLE_SIZE}
      height={HANDLE_SIZE}
      fill={color.bg}
      stroke={color.brand}
      strokeWidth={1.5}
      cornerRadius={2}
      draggable
      hitStrokeWidth={16}
      onDragStart={() => onResizeStart(roomId, edge)}
      onDragMove={(e) => onResizeMove(e, roomId, edge)}
      onDragEnd={(e) => onResizeEnd(e, roomId, edge)}
      onClick={(e) => {
        e.cancelBubble = true
        onSelectWall(edge, e.evt)
      }}
      onTap={(e) => {
        e.cancelBubble = true
        onSelectWall(edge, e.evt)
      }}
      {...hoverCursor(cursor)}
    />
  )
}

// midpoint of one of an L-shaped room's 6 edges, offset by pixelX/pixelY
function lEdgeMidpoint(pixelX, pixelY, pixelW, pixelH, pixelNW, pixelNH, edgeKey) {
  const edge = getLEdges(pixelW, pixelH, pixelNW, pixelNH).find((e) => e.key === edgeKey)
  return [pixelX + (edge.from.x + edge.to.x) / 2, pixelY + (edge.from.y + edge.to.y) / 2]
}

// a small padlock at a locked room's top-left corner, the same size on the screen at any zoom (the saved picture leaves it out)
function LockBadge({ zoom, color }) {
  const s = 1 / zoom
  return (
    <Group name="lock-badge" x={14 * s} y={14 * s} scaleX={s} scaleY={s} listening={false}>
      <Circle radius={10} fill={color.bg} stroke={color.text} strokeWidth={1.5} />
      <Rect x={-4.5} y={-1} width={9} height={7} cornerRadius={1.5} fill={color.text} />
      <Arc x={0} y={-1} innerRadius={2.4} outerRadius={4} angle={180} rotation={180} fill={color.text} />
    </Group>
  )
}

// a quad room's corner-drag handle — solid brand-colored; uses plain mousedown/touchstart (see startQuadCornerDrag) rather than Konva's own draggable, which real browsers didn't reliably fire
function QuadCornerHandle({ roomId, cornerKey, x, y, color, onDragStart }) {
  const start = (e) => {
    e.cancelBubble = true
    onDragStart(e.target.getStage(), roomId, cornerKey)
  }
  return (
    <Circle
      x={x}
      y={y}
      radius={INTERIOR_HANDLE_RADIUS + 2}
      fill={color.brand}
      stroke={color.bg}
      strokeWidth={2}
      hitStrokeWidth={30}
      onMouseDown={start}
      onTouchStart={start}
      {...hoverCursor('crosshair')}
    />
  )
}

// one of the small square buttons over the plan; its label (with its shortcut `keys`, when it has one) shows beside it for a mouse
// resting on it or the keyboard, and `hint` replaces that label when it has something more to say (why it is switched off)
function ZoomButton({ children, onClick, title, hint, keys, color, pressed, disabled }) {
  return (
    <Tooltip text={hint ?? title} keys={keys} side="left" color={color}>
      <button
        className="pixel-btn zoom-btn"
        onClick={onClick}
        aria-label={title}
        aria-description={hint}
        aria-keyshortcuts={keys}
        aria-pressed={pressed}
        disabled={disabled}
        style={{
          width: 30,
          height: 30,
          borderRadius: radius.sm,
          border: `1px solid ${pressed ? color.brand : color.border}`,
          background: pressed ? color.brand : color.bg,
          color: pressed ? color.onBrand : color.text,
          cursor: disabled ? 'default' : 'pointer',
          opacity: disabled ? 0.4 : 1, // at the end of the zoom range: nothing more for the button to do
          fontSize: 15,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {children}
      </button>
    </Tooltip>
  )
}

// state selector for useShallow
const selectFloorPlanState = (s) => ({
  allRooms: s.rooms,
  activeLevel: s.activeLevel,
  selectedRoomId: s.selectedRoomId,
  selectedRoomIds: s.selectedRoomIds,
  selectedInteriorWallId: s.selectedInteriorWallId,
  selectedBoundaryWallKey: s.selectedBoundaryWallKey,
  selectedFurnitureId: s.selectedFurnitureId,
  darkMode: s.darkMode,
  unit: s.unit,
  roomLabels: s.roomLabels,
  dimensionLines: s.dimensionLines,
  north: s.north,
  plot: s.plot,
})

export default function FloorPlanEditor() {
  const { allRooms, activeLevel, selectedRoomId, selectedRoomIds, selectedInteriorWallId, selectedBoundaryWallKey, selectedFurnitureId, darkMode, unit, roomLabels, dimensionLines, north, plot } = useHouseStore(useShallow(selectFloorPlanState))
  // the store's actions never change, so they are read once here rather than selected (and listed again) above
  const {
    updateStairs, selectRoom, updateRoom, moveRoomsTo, toggleRoomSelection, setSelectedRoomIds, selectInteriorWall,
    updateInteriorWall, selectBoundaryWall, selectFurniture, updateFurniture, removeFurniture, updateQuadCorner,
    setViewCenter, toggleRoomLabels, toggleDimensionLines, addRoomOfKind, setNorth,
  } = useHouseStore.getState()
  // the 2D plan edits one floor at a time: `rooms` is that floor's rooms (every room on another floor is
  // out of reach here — it can't be dragged, snapped to or selected), and the floor below shows as a faint guide
  const rooms = useMemo(() => roomsOnLevel(allRooms, activeLevel), [allRooms, activeLevel])
  const selectedColumnId = useColumnStore((s) => s.selectedColumnId) // the column picked in the plan or the side panel, if any
  const selectedBeamId = useColumnStore((s) => s.selectedBeamId) // and the beam picked in the side panel, if any
  // rooms whose stairs reach outside them are drawn last, so those stairs are not hidden under a neighbouring room
  const lockedSelected = selectedRoomIds.map((id) => rooms.find((r) => r.id === id)).find((r) => r?.locked) ?? null // (a locked room among those selected)
  const pinnedPressRef = useRef(null) // what to say if the plan starts panning from a press on a room that cannot be dragged
  const drawOrder = useMemo(() => [...rooms].sort((a, b) => Number(stairsReachOutside(a)) - Number(stairsReachOutside(b))), [rooms])
  const guideRooms = useMemo(() => (activeLevel > 0 ? roomsOnLevel(allRooms, activeLevel - 1) : []), [allRooms, activeLevel])
  const color = getColors(darkMode)
  const containerRef = useRef(null)
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 })
  const [stageScale, setStageScale] = useState(1)
  const maxZoom = maxZoomFor(stageSize, MAX_ZOOM) // (300% on a laptop; more on a bigger canvas)
  const maxZoomRef = useRef(maxZoom) // (for the native touch listeners' stable closures)
  maxZoomRef.current = maxZoom
  const atMaxZoom = stageScale >= maxZoom - 1e-9 // the ends of the zoom range, for the buttons and the readout
  const atMinZoom = stageScale <= MIN_ZOOM + 1e-9
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 })
  const [isShiftHeld, setIsShiftHeld] = useState(false)
  const [marquee, setMarquee] = useState(null) // rubber-band selection box, world-pixel space
  const [dimensionPopup, setDimensionPopup] = useState(null) // { roomId, furnitureId, x, y } | null
  const [wallLengthPopup, setWallLengthPopup] = useState(null) // { roomId, kind, wallKey, x, y } | null
  const groupDragRef = useRef(null) // group-drag start snapshot (see handleGroupDragMove)
  const wallBodyDragRef = useRef(null) // interior wall drag start snapshot (see startInteriorWallBodyDrag)
  const wallEndpointStartRef = useRef(null) // where an interior wall was when one of its ends was picked up (see startInteriorWallEndpointDrag)
  const resizeStartRef = useRef(null) // a room's box when one of its edges was picked up (see startResize)
  const furnitureClickRef = useRef({ id: null, time: 0 }) // last furniture click, for double-click detection
  const wallClickRef = useRef({ id: null, time: 0 }) // last interior wall click, for double-click detection
  const boundaryWallClickRef = useRef({ id: null, time: 0 }) // last boundary wall click, for double-click detection
  const pinchRef = useRef(null) // two-finger pinch-zoom start snapshot (see the touchmove listener below)
  const lastEmptyTapRef = useRef(null) // the last tap on empty canvas, { time, x, y }: a second one soon after starts a selection box
  const boxSelectRef = useRef(null) // the selection box being dragged out by double-tap-and-drag (see beginBoxSelect), else null
  const ignoreClicksUntilRef = useRef(0) // a box just dragged out ends in a click on the canvas, which must not clear what it selected
  const shiftHeldRef = useRef(false)
  shiftHeldRef.current = isShiftHeld
  const stageRef = useRef(null)
  const labelsRef = useRef(null)
  const plotLabelRef = useRef(null) // the plot's size written on it (the pictures paint their own)
  // where a room being dragged is right now: the room itself only moves in the store when it is let go (so that it
  // can snap and tidy its doorways first), but its name and measurements follow it as it goes
  const [dragPreview, setDragPreview] = useState(null)
  // the grid (a view preference, kept by the browser): shown and snapped to while on. `gridMetres` is its step, null when it is off
  const gridOn = useGridStore((s) => s.on)
  const gridStep = useGridStore((s) => s.step)
  const { toggleGrid, setGridStep } = useGridStore.getState()
  const gridMetres = gridOn ? gridStepMetres(unit, gridStep) : null
  // the lines showing what a room being dragged (or an edge being stretched) has lined up with, until it is let go
  const [guides, setGuides] = useState(NO_GUIDES)
  const showGuides = (next) => setGuides((previous) => (sameGuides(previous, next) ? previous : next))
  const previewRooms = useMemo(() => (dragPreview ? rooms.map((r) => (r.id === dragPreview.id ? { ...r, x: dragPreview.x, y: dragPreview.y } : r)) : rooms), [rooms, dragPreview])
  const dimensionsRef = useRef(null)
  const stageScaleRef = useRef(stageScale) // mirrors state for the native touch listeners' stable closures
  const stagePosRef = useRef(stagePos)
  stageScaleRef.current = stageScale
  stagePosRef.current = stagePos
  const isMobile = useIsMobile()
  const landscapePhone = useIsLandscapePhone()
  const touchScreen = useIsTouchScreen() // pinching zooms, so zoom buttons would only take up space
  const dimensionPopupWidth = isMobile ? MOBILE_POPUP_WIDTH : DIMENSION_POPUP_WIDTH
  const wallLengthPopupWidth = isMobile ? MOBILE_POPUP_WIDTH : WALL_LENGTH_POPUP_WIDTH

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Shift') setIsShiftHeld(true)
      if (e.key === 'Escape') {
        if (dimensionPopup) setDimensionPopup(null)
        else if (wallLengthPopup) setWallLengthPopup(null)
        else setSelectedRoomIds([])
      }
    }
    const handleKeyUp = (e) => {
      if (e.key === 'Shift') setIsShiftHeld(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [setSelectedRoomIds, dimensionPopup, wallLengthPopup])

  useEffect(() => () => boxSelectRef.current?.stop(), []) // (a selection box still being dragged when the editor goes away)

  // the right-click menu (see PlanContextMenu and utils/planMenu.js): { x, y, title, items } while it is open
  const [planMenu, setPlanMenu] = useState(null)
  const closePlanMenu = useCallback(() => setPlanMenu(null), [])

  function openPlanMenu(target, x, y) {
    selectForMenu(target)
    const { title, items } = planMenuItems(target, { editFurniture: () => openDimensionPopup(target.roomId, target.furnitureId, { clientX: x, clientY: y }) })
    if (items.length === 0) return
    outOfRoom()
    setDimensionPopup(null)
    setWallLengthPopup(null)
    setPlanMenu({ x, y, title, items })
  }

  // a right-click on a room, or something in it. Only for a mouse: a long press on a touch screen is left to do what it did before.
  function handleRoomContextMenu(e, roomId) {
    const press = e.evt
    if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches || press.pointerType === 'touch' || press.pointerType === 'pen') return
    press.preventDefault() // (instead of the browser's own menu)
    e.cancelBubble = true
    openPlanMenu(menuTargetOf(e.target, roomId, e.target.getRelativePointerPosition()), press.clientX, press.clientY)
  }

  // Enter, or the menu key, with the plan focused: the same menu for what is selected, where it sits on the screen
  function openMenuFromKeyboard() {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const house = useHouseStore.getState()
    const toScreen = (point) => ({ x: rect.left + (point.x * SCALE + PADDING) * stageScale + stagePos.x, y: rect.top + (point.y * SCALE + PADDING) * stageScale + stagePos.y })
    const owner = house.selectedFurnitureId == null ? null : rooms.find((r) => (r.furniture ?? []).some((f) => f.id === house.selectedFurnitureId))
    const piece = owner?.furniture.find((f) => f.id === house.selectedFurnitureId)
    const room = owner ?? rooms.find((r) => r.id === (house.selectedRoomIds[0] ?? house.selectedRoomId))
    if (!room) return
    const centre = piece ? roomPointToHouse(room, piece.x + piece.width / 2, piece.y + piece.depth / 2) : { x: room.x + room.width / 2, y: room.y + room.height / 2 }
    const at = toScreen(centre)
    const keep = (value, low, high) => Math.min(Math.max(value, low), high)
    openPlanMenu(piece ? { kind: 'furniture', roomId: room.id, furnitureId: piece.id } : { kind: 'room', roomId: room.id }, keep(at.x, rect.left + 24, rect.right - 24), keep(at.y, rect.top + 24, rect.bottom - 24))
  }

  // syncs viewCenter so new rooms spawn where the user is looking
  useEffect(() => {
    const worldCenterX = (stageSize.width / 2 - stagePos.x) / stageScale
    const worldCenterY = (stageSize.height / 2 - stagePos.y) / stageScale
    setViewCenter((worldCenterX - PADDING) / SCALE, (worldCenterY - PADDING) / SCALE)
  }, [stageSize, stageScale, stagePos, setViewCenter])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    let lastSize = null
    // the canvas changed size (the window was resized, the phone turned, the panel went wider): a plan nobody has zoomed or
    // moved is framed again for the new size; one that has been keeps its zoom and what is in the middle (see viewAfterResize)
    const updateSize = () => {
      const size = { width: el.clientWidth, height: el.clientHeight }
      setStageSize(size)
      const before = lastSize
      lastSize = size
      if (!before || before.width <= 0 || before.height <= 0 || size.width <= 0 || size.height <= 0) return
      if (before.width === size.width && before.height === size.height) return
      const { rooms: all, activeLevel: level, plot: plotNow } = useHouseStore.getState()
      const here = roomsOnLevel(all, level)
      const fitFor = (box) => fitView(here, box, { ...fitOptions(box), plot: plotNow })
      const next = viewAfterResize({
        view: { scale: stageScaleRef.current, x: stagePosRef.current.x, y: stagePosRef.current.y },
        from: before,
        to: size,
        fitFrom: fitFor(before),
        fitTo: fitFor(size),
        maxZoom: maxZoomFor(size, MAX_ZOOM),
      })
      setStageScale(next.scale)
      setStagePos({ x: next.x, y: next.y })
    }
    updateSize()
    // frame the whole house whenever the editor opens, instead of dropping it in the top-left corner
    const first = { width: el.clientWidth, height: el.clientHeight }
    const fit = fitView(roomsOnLevel(useHouseStore.getState().rooms, useHouseStore.getState().activeLevel), first, { ...fitOptions(first), plot: useHouseStore.getState().plot })
    setStageScale(fit.scale)
    setStagePos({ x: fit.x, y: fit.y })
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // how a drag snaps: to the grid when it is on, and to the lines of other rooms that come within a few pixels (see utils/snapRooms.js)
  const snapOptions = (e) => ({ step: gridMetres, threshold: alignThreshold(e.target.getStage().scaleX()) })

  // drags/snaps a room; works in AABB terms since rooms off the 90° grid skip axis-aligned snapping
  function handleDragMove(e, roomId) {
    if (e.target !== e.currentTarget) return // ignore bubbled drags from a nested interior wall
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return
    const selfAABB = getRoomAABB(room)
    const centerX = (e.target.x() - PADDING) / SCALE
    const centerY = (e.target.y() - PADDING) / SCALE
    if (!selfAABB) {
      showDragged(room, centerX - room.width / 2, centerY - room.height / 2) // turned off the grid: no snapping
      return
    }
    const rawX = centerX - selfAABB.width / 2
    const rawY = centerY - selfAABB.height / 2
    const others = rooms.filter((r) => r.id !== roomId).map(getRoomAABB).filter(Boolean)
    const snapped = snapMove(selfAABB, { x: rawX, y: rawY }, others, snapOptions(e))
    e.target.x((snapped.x + selfAABB.width / 2) * SCALE + PADDING)
    e.target.y((snapped.y + selfAABB.height / 2) * SCALE + PADDING)
    showGuides(snapped.guides)
    showDragged(room, snapped.x + selfAABB.width / 2 - room.width / 2, snapped.y + selfAABB.height / 2 - room.height / 2)
  }

  function showDragged(room, x, y) {
    setDragPreview((previous) => (previous && previous.id === room.id && previous.x === x && previous.y === y ? previous : { id: room.id, x, y }))
  }

  function handleDragEnd(e, roomId) {
    if (e.target !== e.currentTarget) return
    setDragPreview(null)
    showGuides(NO_GUIDES)
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return
    const selfAABB = getRoomAABB(room)
    if (!selfAABB) {
      const rawX = (e.target.x() - PADDING) / SCALE - room.width / 2
      const rawY = (e.target.y() - PADDING) / SCALE - room.height / 2
      updateRoom(roomId, { x: Math.round(rawX * 10) / 10, y: Math.round(rawY * 10) / 10 })
      return
    }
    const centerX = (e.target.x() - PADDING) / SCALE
    const centerY = (e.target.y() - PADDING) / SCALE
    const rawX = centerX - selfAABB.width / 2
    const rawY = centerY - selfAABB.height / 2
    const others = rooms.filter((r) => r.id !== roomId).map(getRoomAABB).filter(Boolean)
    const snapped = snapMove(selfAABB, { x: rawX, y: rawY }, others, snapOptions(e))
    const aabbX = snapped.xSnapped ? snapped.x : Math.round(snapped.x)
    const aabbY = snapped.ySnapped ? snapped.y : Math.round(snapped.y)
    updateRoom(roomId, {
      x: aabbX + selfAABB.width / 2 - room.width / 2,
      y: aabbY + selfAABB.height / 2 - room.height / 2,
    })
  }

  // starts a group drag: multi-selected rooms translate together. The room grabbed is the one that snaps (to the grid, and to the
  // rooms that stay where they are), and the rest keep their places around it; `box` and `others` are what it snaps with
  function startGroupDrag(e, roomId) {
    if (e.target !== e.currentTarget) return
    if (selectedRoomIds.length < 2 || !selectedRoomIds.includes(roomId)) {
      groupDragRef.current = null
      return
    }
    const grabbed = rooms.find((r) => r.id === roomId)
    const box = grabbed ? getRoomAABB(grabbed) : null // (null for a room turned off the 90° grid: it does not snap, as alone)
    groupDragRef.current = {
      originId: roomId,
      startX: e.target.x(),
      startY: e.target.y(),
      box,
      others: box ? rooms.filter((r) => !selectedRoomIds.includes(r.id)).map(getRoomAABB).filter(Boolean) : [],
      origins: selectedRoomIds
        .map((id) => rooms.find((r) => r.id === id))
        .filter(Boolean)
        .map((r) => ({ id: r.id, x: r.x, y: r.y })),
    }
  }

  // how far the group has been dragged, after the room grabbed has snapped; `snapped` says what it clicked onto (null when it did not snap)
  function groupDragDelta(e) {
    const gd = groupDragRef.current
    let dx = (e.target.x() - gd.startX) / SCALE
    let dy = (e.target.y() - gd.startY) / SCALE
    if (!gd.box) return { dx, dy, snapped: null }
    const snapped = snapMove(gd.box, { x: gd.box.x + dx, y: gd.box.y + dy }, gd.others, snapOptions(e))
    dx = snapped.x - gd.box.x
    dy = snapped.y - gd.box.y
    return { dx, dy, snapped }
  }

  function handleGroupDragMove(e, roomId) {
    if (e.target !== e.currentTarget) return
    const gd = groupDragRef.current
    if (!gd || gd.originId !== roomId) {
      handleDragMove(e, roomId)
      return
    }
    const { dx, dy, snapped } = groupDragDelta(e)
    if (snapped) {
      e.target.x(gd.startX + dx * SCALE) // (the grabbed room sits where it snapped, and the others follow)
      e.target.y(gd.startY + dy * SCALE)
      showGuides(snapped.guides)
    }
    moveRoomsTo(gd.origins.map((o) => ({ id: o.id, x: o.x + dx, y: o.y + dy })))
  }

  function handleGroupDragEnd(e, roomId) {
    if (e.target !== e.currentTarget) return
    const gd = groupDragRef.current
    if (!gd || gd.originId !== roomId) {
      handleDragEnd(e, roomId)
      return
    }
    const { dx, dy, snapped } = groupDragDelta(e)
    showGuides(NO_GUIDES)
    // along an axis where the room grabbed clicked onto the grid or another room the group keeps its exact place; otherwise a tenth of a metre, as ever
    const place = (value, clicked) => (clicked ? tidy(value) : Math.round(value * 10) / 10)
    moveRoomsTo(gd.origins.map((o) => ({ id: o.id, x: place(o.x + dx, snapped?.xSnapped), y: place(o.y + dy, snapped?.ySnapped) })))
    groupDragRef.current = null
  }

  // converts a screen pointer position to world-pixel space, undoing pan/zoom
  function stagePointerToWorld(stage) {
    const pointer = stage.getPointerPosition()
    if (!pointer) return null
    return { x: (pointer.x - stagePos.x) / stageScale, y: (pointer.y - stagePos.y) / stageScale }
  }

  // shift+drag on empty canvas starts a marquee selection box instead of panning
  function handleStageMouseDown(e) {
    if (!isShiftHeld) return
    const stage = e.target.getStage()
    if (e.target !== stage) return
    const world = stagePointerToWorld(stage)
    if (!world) return
    setMarquee({ x1: world.x, y1: world.y, x2: world.x, y2: world.y })
  }

  function handleStageMouseMove(e) {
    if (!marquee || boxSelectRef.current) return
    const world = stagePointerToWorld(e.target.getStage())
    if (!world) return
    setMarquee((m) => (m ? { ...m, x2: world.x, y2: world.y } : m))
  }

  function handleStageMouseUp() {
    if (!marquee || boxSelectRef.current) return
    const dragDist = Math.hypot(marquee.x2 - marquee.x1, marquee.y2 - marquee.y1)
    if (dragDist > 3) setSelectedRoomIds(roomsInMarquee(rooms, marquee, SCALE, PADDING))
    setMarquee(null)
  }

  // plain click on empty canvas clears the selection (and is remembered, in case a second one follows: see handleStagePointerDown)
  function handleStageClick(e) {
    if (isShiftHeld || performance.now() < ignoreClicksUntilRef.current) return
    const stage = e.target.getStage()
    if (e.target !== stage) return
    const pointer = stage.getPointerPosition()
    if (pointer) lastEmptyTapRef.current = { time: e.evt.timeStamp, x: pointer.x, y: pointer.y } // (when it happened, not when this ran: a slow frame must not make two taps look far apart)
    selectRoom(null)
    setDimensionPopup(null)
    setWallLengthPopup(null)
  }

  // Double-tap (or double-click) on empty canvas, then drag: a selection box without the Shift key, which a touch screen
  // doesn't have. Pressed the second time and dragged, it stretches a box and selects the rooms the box touches; lifted
  // again without being dragged, the double-tap selects every room on the floor.
  // the plan starts to pan: if that began on a room that cannot be dragged, say why it did not move
  function handleStageDragStart(e) {
    if (e.target !== e.currentTarget) return
    const message = pinnedPressRef.current
    pinnedPressRef.current = null
    if (message) useToastStore.getState().show(message)
  }

  function handleStagePointerDown(e) {
    const stage = e.target.getStage()
    const press = e.evt
    pinnedPressRef.current = e.target.findAncestor('.pinned-room', true)?.getAttr('pinnedMessage') ?? null
    if (e.target !== stage || isShiftHeld || !press.isPrimary || press.button !== 0) return
    const pointer = stage.getPointerPosition()
    if (!pointer) return
    if (!isDoubleTap(lastEmptyTapRef.current, { time: press.timeStamp, x: pointer.x, y: pointer.y })) return
    lastEmptyTapRef.current = null
    beginBoxSelect(stage, press)
  }

  function beginBoxSelect(stage, press) {
    const toWorld = (ev) => {
      const rect = stage.container().getBoundingClientRect()
      return { x: (ev.clientX - rect.left - stage.x()) / stage.scaleX(), y: (ev.clientY - rect.top - stage.y()) / stage.scaleY() }
    }
    const start = toWorld(press)
    const box = { pointerId: press.pointerId, x1: start.x, y1: start.y, x2: start.x, y2: start.y, moved: false }
    // the press is for selecting now, so the plan must not pan under the finger (it is given back when the press ends)
    stage.draggable(false)
    const onMove = (ev) => {
      if (ev.pointerId !== box.pointerId) return
      const at = toWorld(ev)
      box.x2 = at.x
      box.y2 = at.y
      if (!box.moved && Math.hypot(ev.clientX - press.clientX, ev.clientY - press.clientY) > DRAG_STARTS_AFTER) box.moved = true
      if (box.moved) setMarquee({ x1: box.x1, y1: box.y1, x2: box.x2, y2: box.y2 })
    }
    const onUp = (ev) => ev.pointerId === box.pointerId && endBoxSelect(false)
    const onCancel = (ev) => ev.pointerId === box.pointerId && endBoxSelect(true)
    const onOtherPointer = (ev) => ev.pointerId !== box.pointerId && endBoxSelect(true) // a second finger: that is a pinch
    const onGiveUp = (ev) => (ev.type === 'blur' || ev.key === 'Escape') && endBoxSelect(true) // (the window lost focus, or Escape)
    const listeners = { pointermove: onMove, pointerup: onUp, pointercancel: onCancel, pointerdown: onOtherPointer, keydown: onGiveUp, blur: onGiveUp }
    Object.entries(listeners).forEach(([type, listener]) => window.addEventListener(type, listener))
    box.stop = () => Object.entries(listeners).forEach(([type, listener]) => window.removeEventListener(type, listener))
    box.rooms = rooms
    boxSelectRef.current = box
  }

  function endBoxSelect(cancelled) {
    const box = boxSelectRef.current
    if (!box) return
    box.stop()
    boxSelectRef.current = null
    stageRef.current?.draggable(!shiftHeldRef.current)
    setMarquee(null)
    ignoreClicksUntilRef.current = performance.now() + 400
    if (!cancelled) setSelectedRoomIds(box.moved ? roomsInMarquee(box.rooms, box, SCALE, PADDING) : box.rooms.map((room) => room.id))
  }

  // selects furniture; two clicks on the same item within DOUBLE_CLICK_MS open the dimensions popup
  function handleFurnitureClick(roomId, furnitureId, nativeEvent) {
    selectFurniture(furnitureId)

    const now = performance.now()
    const last = furnitureClickRef.current
    if (last.id === furnitureId && now - last.time < DOUBLE_CLICK_MS) {
      furnitureClickRef.current = { id: null, time: 0 }
      openDimensionPopup(roomId, furnitureId, nativeEvent)
    } else {
      furnitureClickRef.current = { id: furnitureId, time: now }
      setDimensionPopup(null)
    }
  }

  // opens a popup to type a furniture item's exact width/depth/height
  function openDimensionPopup(roomId, furnitureId, nativeEvent) {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const { clientX, clientY } = eventClientXY(nativeEvent)
    const rawX = clientX - rect.left
    const rawY = clientY - rect.top
    setDimensionPopup({
      roomId,
      furnitureId,
      ...placePopup({ x: rawX, y: rawY }, { width: dimensionPopupWidth, height: DIMENSION_POPUP_HEIGHT }, rect),
    })
  }

  // selects an interior wall; two clicks on the same wall within DOUBLE_CLICK_MS open a popup to
  // type its exact length, the same pattern handleFurnitureClick/openDimensionPopup use above
  function handleInteriorWallClick(roomId, wallId, nativeEvent) {
    selectInteriorWall(wallId)

    const now = performance.now()
    const last = wallClickRef.current
    if (last.id === wallId && now - last.time < DOUBLE_CLICK_MS) {
      wallClickRef.current = { id: null, time: 0 }
      openWallLengthPopup(roomId, 'interior', wallId, nativeEvent)
    } else {
      wallClickRef.current = { id: wallId, time: now }
      setWallLengthPopup(null)
    }
  }

  // selects one of a room's own boundary/edge walls (rect/L/quad); same double-click-to-type-length
  // pattern as interior walls, now also driving the wall highlight (shared with the 3D wall picker)
  function handleBoundaryWallClick(roomId, wallKey, nativeEvent) {
    selectRoom(roomId)
    selectBoundaryWall(wallKey)

    const clickId = `${roomId}:${wallKey}`
    const now = performance.now()
    const last = boundaryWallClickRef.current
    if (last.id === clickId && now - last.time < DOUBLE_CLICK_MS) {
      boundaryWallClickRef.current = { id: null, time: 0 }
      openWallLengthPopup(roomId, 'boundary', wallKey, nativeEvent)
    } else {
      boundaryWallClickRef.current = { id: clickId, time: now }
      setWallLengthPopup(null)
    }
  }

  // opens a popup to type a wall's exact length — kind 'interior' (wallKey = interior wall id) or
  // 'boundary' (wallKey = edge key like 'top'/'notchV'/etc.)
  function openWallLengthPopup(roomId, kind, wallKey, nativeEvent) {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const { clientX, clientY } = eventClientXY(nativeEvent)
    const rawX = clientX - rect.left
    const rawY = clientY - rect.top
    setWallLengthPopup({
      roomId,
      kind,
      wallKey,
      ...placePopup({ x: rawX, y: rawY }, { width: wallLengthPopupWidth, height: WALL_LENGTH_POPUP_HEIGHT }, rect),
    })
  }

  // sets a wall's exact length by moving its second endpoint out along the wall's current angle,
  // keeping the first endpoint fixed — the same convention furniture's corner-resize uses (one
  // point stays put). Not clamped to the room, matching how a typed furniture dimension isn't
  // either — only interactive dragging enforces that.
  function commitWallLength(roomId, wall, newLengthMeters) {
    const dx = wall.x2 - wall.x1
    const dy = wall.y2 - wall.y1
    const angle = Math.hypot(dx, dy) > 0 ? Math.atan2(dy, dx) : 0
    const length = Math.max(MIN_INTERIOR_WALL_LENGTH, newLengthMeters)
    updateInteriorWall(roomId, wall.id, {
      x2: Math.round((wall.x1 + length * Math.cos(angle)) * 10) / 10,
      y2: Math.round((wall.y1 + length * Math.sin(angle)) * 10) / 10,
    })
  }

  // sets one of a room's own boundary walls to an exact length: a quad wall slides its far corner
  // out along the wall's current angle (same convention as above); a rect/L wall resizes the room
  // itself, always anchored at the room's own (x, y) so it can never shove the room into a neighbor
  function commitBoundaryWallLength(roomId, wallKey, newLengthMeters) {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return
    if (room.shape === 'quad') {
      const { cornerKey, point } = resizeQuadWall(room, wallKey, newLengthMeters)
      updateQuadCorner(roomId, cornerKey, point)
    } else {
      const patch = resizeRectOrLWall(room, wallKey, newLengthMeters)
      updateRoom(roomId, Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, Math.round(v * 10) / 10])))
    }
  }

  // Where a room's edge handle was dragged to, as the room's new box (and notch, for an L): outer edges
  // resize the bounding box, an L's notchV/notchH resize its notch. A plain rectangle is an L whose notch
  // is zero, so one routine serves both — it also snaps the handle back onto the edge it controls.
  // -> { rect, clicked, guides }: the new box, whether the edge being pulled clicked onto the grid or another room's edge, and the
  // lines to show for that.
  function resizeRoomForEdge(e, roomId, edge) {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return null

    const isL = isLShape(room)
    const rotation = room.rotation ?? 0
    const centerX = (room.x + room.width / 2) * SCALE + PADDING
    const centerY = (room.y + room.height / 2) * SCALE + PADDING
    const rawHandle = { x: e.target.x() + HANDLE_SIZE / 2, y: e.target.y() + HANDLE_SIZE / 2 }
    const local = rotation ? rotateAround(rawHandle.x, rawHandle.y, centerX, centerY, -rotation) : rawHandle // undo rotation
    let pointerX = (local.x - PADDING) / SCALE
    let pointerY = (local.y - PADDING) / SCALE

    // an outer edge being pulled clicks onto the grid, and onto the edges of the other rooms (not for a room turned off the plan's own lines)
    const axis = { left: 'x', right: 'x', top: 'y', bottom: 'y' }[edge]
    const others = axis && !rotation ? rooms.filter((r) => r.id !== roomId).map(getRoomAABB).filter(Boolean) : []
    let clicked = false
    if (axis && !rotation) {
      const snap = snapEdge(axis, axis === 'x' ? pointerX : pointerY, room, others, snapOptions(e))
      if (axis === 'x') pointerX = snap.at
      else pointerY = snap.at
      clicked = snap.snapped
    }

    let { x, y, width, height } = room
    let notchWidth = isL ? room.notchWidth : 0
    let notchHeight = isL ? room.notchHeight : 0

    if (edge === 'top') {
      const newY = Math.min(pointerY, room.y + room.height - (MIN_ROOM_SIZE + notchHeight))
      height = room.y + room.height - newY
      y = newY
    } else if (edge === 'bottom') {
      height = Math.max(MIN_ROOM_SIZE + notchHeight, pointerY - room.y)
    } else if (edge === 'left') {
      const newX = Math.min(pointerX, room.x + room.width - (MIN_ROOM_SIZE + notchWidth))
      width = room.x + room.width - newX
      x = newX
    } else if (edge === 'right') {
      width = Math.max(MIN_ROOM_SIZE + notchWidth, pointerX - room.x)
    } else if (edge === 'notchV') {
      notchWidth = Math.min(width - MIN_ROOM_SIZE, Math.max(MIN_NOTCH, width - (pointerX - room.x)))
    } else if (edge === 'notchH') {
      notchHeight = Math.min(height - MIN_ROOM_SIZE, Math.max(MIN_NOTCH, pointerY - room.y))
    }

    const pixelX = x * SCALE + PADDING
    const pixelY = y * SCALE + PADDING
    const [rawHx, rawHy] = lEdgeMidpoint(pixelX, pixelY, width * SCALE, height * SCALE, notchWidth * SCALE, notchHeight * SCALE, edge)
    // re-apply rotation around the room's new center so the handle lands on the visual edge
    const newCenterX = pixelX + (width * SCALE) / 2
    const newCenterY = pixelY + (height * SCALE) / 2
    const { x: hx, y: hy } = rotation
      ? rotateAround(rawHx, rawHy, newCenterX, newCenterY, rotation)
      : { x: rawHx, y: rawHy }
    e.target.x(hx - HANDLE_SIZE / 2)
    e.target.y(hy - HANDLE_SIZE / 2)

    const rect = { x, y, width, height, ...(isL ? { notchWidth, notchHeight } : {}) }
    const pulled = { left: { axis: 'x', at: x }, right: { axis: 'x', at: x + width }, top: { axis: 'y', at: y }, bottom: { axis: 'y', at: y + height } }[edge]
    const box = { x, y, width, height }
    const guides = clicked ? findGuides(box, nearbyBoxes(box, others), [{ ...pulled, kind: 'edge' }]) : NO_GUIDES
    return { rect, clicked, guides }
  }

  // the room's box (and notch) as it was when one of its edges was picked up, so a pull the person turns down can be undone
  function startResize(roomId, edge) {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return
    const { x, y, width, height, notchWidth, notchHeight } = room
    resizeStartRef.current = { roomId, edge, box: { x, y, width, height, ...(room.shape === 'L' ? { notchWidth, notchHeight } : {}) } }
  }

  function handleResizeMove(e, roomId, edge) {
    const resized = resizeRoomForEdge(e, roomId, edge)
    if (!resized) return
    updateRoom(roomId, resized.rect)
    showGuides(resized.guides)
  }

  // on release the new size snaps to a tenth of a meter (an edge that clicked onto the grid or another room, or any size with the grid on, keeps its exact place)
  function handleResizeEnd(e, roomId, edge) {
    showGuides(NO_GUIDES)
    const resized = resizeRoomForEdge(e, roomId, edge)
    if (!resized) return
    const exact = resized.clicked || gridMetres !== null
    updateRoom(roomId, Object.fromEntries(Object.entries(resized.rect).map(([key, value]) => [key, exact ? tidy(value) : Math.round(value * 10) / 10])))
    // pulling out a wall marked load-bearing asks first, and puts the room back as it was when the answer is no
    const start = resizeStartRef.current
    resizeStartRef.current = null
    const room = rooms.find((r) => r.id === roomId)
    if (room && start?.roomId === roomId && start.edge === edge) {
      const moved = Object.keys(start.box).some((key) => Math.abs((resized.rect[key] ?? start.box[key]) - start.box[key]) > 0.04)
      if (moved && !confirmMove(room, { kind: 'boundary', key: edge })) updateRoom(roomId, start.box)
    }
  }

  // resizes a furniture item by dragging one of its corners, keeping the opposite corner fixed.
  // Corner handles sit outside the furniture's own rotation (unlike the room pattern, where
  // resize handles are children of the rotated room Group and get this for free), so the drag
  // point is un-rotated by hand here before it reaches resizeFurnitureCorner's plain axis-aligned
  // math, and the result is re-rotated when snapping the handle back to its corner.
  function resizeFurnitureForCorner(e, roomId, furnitureId, corner) {
    const room = rooms.find((r) => r.id === roomId)
    const item = room?.furniture?.find((f) => f.id === furnitureId)
    if (!room || !item) return null

    const rotationDeg = item.rotation ?? 0
    const centerX = (item.x + item.width / 2) * SCALE
    const centerY = (item.y + item.depth / 2) * SCALE
    const raw = rotateAround(e.target.x() + HANDLE_SIZE / 2, e.target.y() + HANDLE_SIZE / 2, centerX, centerY, -rotationDeg)
    const pointerX = raw.x / SCALE
    const pointerY = raw.y / SCALE
    const outside = isOutside(item.type) // (a car or a tree is not held inside the room)
    const rect = resizeFurnitureCorner(item, corner, pointerX, pointerY, room.width, room.height, outside ? { left: -OUTSIDE_REACH, top: -OUTSIDE_REACH, right: room.width + OUTSIDE_REACH, bottom: room.height + OUTSIDE_REACH } : undefined)

    const newCenterX = (rect.x + rect.width / 2) * SCALE
    const newCenterY = (rect.y + rect.depth / 2) * SCALE
    const cornerPixel = {
      tl: [rect.x * SCALE, rect.y * SCALE],
      tr: [(rect.x + rect.width) * SCALE, rect.y * SCALE],
      bl: [rect.x * SCALE, (rect.y + rect.depth) * SCALE],
      br: [(rect.x + rect.width) * SCALE, (rect.y + rect.depth) * SCALE],
    }[corner]
    const snapped = rotateAround(cornerPixel[0], cornerPixel[1], newCenterX, newCenterY, rotationDeg)
    e.target.x(snapped.x - HANDLE_SIZE / 2)
    e.target.y(snapped.y - HANDLE_SIZE / 2)

    return rect
  }

  function handleFurnitureResizeMove(e, roomId, furnitureId, corner) {
    const rect = resizeFurnitureForCorner(e, roomId, furnitureId, corner)
    if (rect) updateFurniture(roomId, furnitureId, rect)
  }

  function handleFurnitureResizeEnd(e, roomId, furnitureId, corner) {
    const rect = resizeFurnitureForCorner(e, roomId, furnitureId, corner)
    if (!rect) return
    updateFurniture(roomId, furnitureId, {
      x: Math.round(rect.x * 10) / 10,
      y: Math.round(rect.y * 10) / 10,
      width: Math.round(rect.width * 10) / 10,
      depth: Math.round(rect.depth * 10) / 10,
    })
  }

  // angle of the furniture's rotate handle around its own center, snapped to the nearest 45° —
  // unlike room rotation, furniture has no neighbor-wall alignment (it lives inside one room)
  function computeFurnitureRotation(e, roomId, furnitureId) {
    const room = rooms.find((r) => r.id === roomId)
    const item = room?.furniture?.find((f) => f.id === furnitureId)
    if (!room || !item) return null

    const centerX = (item.x + item.width / 2) * SCALE
    const centerY = (item.y + item.depth / 2) * SCALE
    const angleRad = Math.atan2(e.target.x() - centerX, -(e.target.y() - centerY))
    let deg = (angleRad * 180) / Math.PI
    if (deg < 0) deg += 360

    let finalDeg = deg
    let bestDiff = SNAP_ANGLE_THRESHOLD_DEG
    for (let a = 0; a < 360; a += ROTATE_SNAP_DEG) {
      const diff = Math.min(Math.abs(deg - a), 360 - Math.abs(deg - a))
      if (diff < bestDiff) {
        bestDiff = diff
        finalDeg = a
      }
    }

    const restY = centerY - (item.depth * SCALE) / 2 - ROTATE_HANDLE_DIST
    const { x: hx, y: hy } = rotateAround(centerX, restY, centerX, centerY, finalDeg)
    e.target.x(hx)
    e.target.y(hy)
    return finalDeg
  }

  function handleFurnitureRotateMove(e, roomId, furnitureId) {
    const deg = computeFurnitureRotation(e, roomId, furnitureId)
    if (deg != null) updateFurniture(roomId, furnitureId, { rotation: deg })
  }

  function handleFurnitureRotateEnd(e, roomId, furnitureId) {
    const deg = computeFurnitureRotation(e, roomId, furnitureId)
    if (deg != null) updateFurniture(roomId, furnitureId, { rotation: Math.round(deg * 10) / 10 })
  }

  // angle of the drag handle around the room's center, snapped to the nearest 45° or to whatever rotation aligns one of this room's walls with a nearby room's wall, any shape combination
  function computeRoomRotation(e, roomId) {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return null

    const centerX = (room.x + room.width / 2) * SCALE + PADDING
    const centerY = (room.y + room.height / 2) * SCALE + PADDING
    const angleRad = Math.atan2(e.target.x() - centerX, -(e.target.y() - centerY))
    let deg = (angleRad * 180) / Math.PI
    if (deg < 0) deg += 360

    const candidates = []
    for (let a = 0; a < 360; a += ROTATE_SNAP_DEG) candidates.push(a)

    const ownLocalAngles = getRoomWallAngles({ ...room, rotation: 0 })
    rooms.forEach((other) => {
      if (other.id === roomId) return
      if (!roomsAreNear(room, other, ROTATE_NEIGHBOR_PROXIMITY)) return
      getRoomWallAngles(other).forEach((targetAngle) => {
        ownLocalAngles.forEach((ownAngle) => {
          const aligned = ((targetAngle - ownAngle) % 360 + 360) % 360
          candidates.push(aligned, (aligned + 180) % 360)
        })
      })
    })

    let finalDeg = deg
    let bestDiff = SNAP_ANGLE_THRESHOLD_DEG
    candidates.forEach((candidate) => {
      const diff = Math.min(Math.abs(deg - candidate), 360 - Math.abs(deg - candidate))
      if (diff < bestDiff) {
        bestDiff = diff
        finalDeg = candidate
      }
    })

    const restY = centerY - (room.height * SCALE) / 2 - ROTATE_HANDLE_DIST
    const { x: hx, y: hy } = rotateAround(centerX, restY, centerX, centerY, finalDeg)
    e.target.x(hx)
    e.target.y(hy)

    return finalDeg
  }

  function handleRotateMove(e, roomId) {
    const deg = computeRoomRotation(e, roomId)
    if (deg != null) updateRoom(roomId, { rotation: deg })
  }

  function handleRotateEnd(e, roomId) {
    const deg = computeRoomRotation(e, roomId)
    if (deg != null) updateRoom(roomId, { rotation: Math.round(deg * 10) / 10 })
  }

  // converts a world-pixel point to a quad corner's local-space point, snapped to whichever is closer: a nearby room's corner/side, or this room's own box corners/edge-midpoints/center
  function computeQuadCornerPoint(point, roomId) {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return null

    const rotation = room.rotation ?? 0
    const centerX = (room.x + room.width / 2) * SCALE + PADDING
    const centerY = (room.y + room.height / 2) * SCALE + PADDING
    const local = rotation ? rotateAround(point.x, point.y, centerX, centerY, -rotation) : point
    const pointerX = (local.x - PADDING) / SCALE - room.x
    const pointerY = (local.y - PADDING) / SCALE - room.y

    const worldCenterX = room.x + room.width / 2
    const worldCenterY = room.y + room.height / 2
    const rawWorldX = room.x + pointerX
    const rawWorldY = room.y + pointerY
    const rawWorld = rotation
      ? rotateAround(rawWorldX, rawWorldY, worldCenterX, worldCenterY, rotation)
      : { x: rawWorldX, y: rawWorldY }
    const roomSnap = snapToOtherRooms(rooms, roomId, rawWorld)
    const ownSnap = snapQuadCorner(room.width, room.height, pointerX, pointerY)

    const roomSnapToLocal = (p) => {
      const unrotated = rotation ? rotateAround(p.x, p.y, worldCenterX, worldCenterY, -rotation) : p
      return { x: unrotated.x - room.x, y: unrotated.y - room.y }
    }

    if (roomSnap && ownSnap) {
      const roomDist = Math.hypot(rawWorld.x - roomSnap.x, rawWorld.y - roomSnap.y)
      const ownDist = Math.hypot(pointerX - ownSnap.x, pointerY - ownSnap.y)
      return ownDist <= roomDist ? ownSnap : roomSnapToLocal(roomSnap)
    }
    if (ownSnap) return ownSnap
    if (roomSnap) return roomSnapToLocal(roomSnap)
    return { x: pointerX, y: pointerY }
  }

  // drives quad corner-dragging via plain mousedown/touchstart + window listeners, bypassing Konva's own draggable entirely
  function startQuadCornerDrag(stage, roomId, cornerKey) {
    const container = containerRef.current
    if (!container) return
    stage.container().style.cursor = 'crosshair'

    function pointFromEvent(nativeEvent) {
      const rect = container.getBoundingClientRect()
      const { clientX, clientY } = eventClientXY(nativeEvent)
      return {
        x: (clientX - rect.left - stagePosRef.current.x) / stageScaleRef.current,
        y: (clientY - rect.top - stagePosRef.current.y) / stageScaleRef.current,
      }
    }

    function handleMove(nativeEvent) {
      nativeEvent.preventDefault()
      const snapped = computeQuadCornerPoint(pointFromEvent(nativeEvent), roomId)
      if (snapped) updateQuadCorner(roomId, cornerKey, snapped)
    }

    function handleEnd(nativeEvent) {
      const snapped = computeQuadCornerPoint(pointFromEvent(nativeEvent), roomId)
      if (snapped) {
        updateQuadCorner(roomId, cornerKey, {
          x: Math.round(snapped.x * 10) / 10,
          y: Math.round(snapped.y * 10) / 10,
        })
      }
      stage.container().style.cursor = 'default'
      window.removeEventListener('mousemove', handleMove)
      window.removeEventListener('mouseup', handleEnd)
      window.removeEventListener('touchmove', handleMove)
      window.removeEventListener('touchend', handleEnd)
    }

    window.addEventListener('mousemove', handleMove)
    window.addEventListener('mouseup', handleEnd)
    window.addEventListener('touchmove', handleMove, { passive: false })
    window.addEventListener('touchend', handleEnd)
  }

  function findInteriorWall(roomId, wallId) {
    const room = rooms.find((r) => r.id === roomId)
    if (!room) return null
    const wall = (room.interiorWalls ?? []).find((w) => w.id === wallId)
    if (!wall) return null
    return { room, wall }
  }

  // snapshots the wall's start position — Konva's drag offset is total-since-start, not per-frame
  function startInteriorWallBodyDrag(roomId, wallId) {
    const found = findInteriorWall(roomId, wallId)
    if (!found) return
    const { room, wall } = found
    wallBodyDragRef.current = {
      roomId,
      wallId,
      x1: wall.x1,
      y1: wall.y1,
      x2: wall.x2,
      y2: wall.y2,
      roomWidth: room.width,
      roomHeight: room.height,
    }
  }

  function computeInteriorWallBodyMove(e, roomId, wallId) {
    const gd = wallBodyDragRef.current
    if (!gd || gd.roomId !== roomId || gd.wallId !== wallId) return null

    const dxM = e.target.x() / SCALE
    const dyM = e.target.y() / SCALE
    return computeWallBodyTranslate(gd, gd.roomWidth, gd.roomHeight, dxM, dyM)
  }

  function handleInteriorWallBodyMove(e, roomId, wallId) {
    const rect = computeInteriorWallBodyMove(e, roomId, wallId)
    if (rect) updateInteriorWall(roomId, wallId, rect)
  }

  // A wall marked load-bearing is only moved when the person says so: the move is shown as it is made, and when it is let go the plan asks and, if
  // the answer is no, puts the wall back where it was. `start` is where the wall was, { x1, y1, x2, y2 }.
  function keepMarkedWallPut(roomId, wallId, start) {
    const room = useHouseStore.getState().rooms.find((r) => r.id === roomId) // (as it is now: the move that was just made is in it)
    const wall = room?.interiorWalls?.find((w) => w.id === wallId)
    if (!wall || !start) return
    const moved = ['x1', 'y1', 'x2', 'y2'].some((key) => Math.abs(wall[key] - start[key]) > 0.04)
    if (moved && !confirmMove(room, { kind: 'interior', wall })) updateInteriorWall(roomId, wallId, { x1: start.x1, y1: start.y1, x2: start.x2, y2: start.y2 })
  }

  function handleInteriorWallBodyEnd(e, roomId, wallId) {
    const rect = computeInteriorWallBodyMove(e, roomId, wallId)
    const start = wallBodyDragRef.current
    wallBodyDragRef.current = null
    e.target.x(0)
    e.target.y(0)
    if (!rect) return
    updateInteriorWall(roomId, wallId, {
      x1: Math.round(rect.x1 * 10) / 10,
      y1: Math.round(rect.y1 * 10) / 10,
      x2: Math.round(rect.x2 * 10) / 10,
      y2: Math.round(rect.y2 * 10) / 10,
    })
    keepMarkedWallPut(roomId, wallId, start)
  }

  function startInteriorWallEndpointDrag(roomId, wallId) {
    const found = findInteriorWall(roomId, wallId)
    if (!found) return
    const { x1, y1, x2, y2 } = found.wall
    wallEndpointStartRef.current = { roomId, wallId, x1, y1, x2, y2 }
  }

  function moveInteriorWallEndpoint(e, roomId, wallId, endpoint) {
    const found = findInteriorWall(roomId, wallId)
    if (!found) return null
    const { room, wall } = found

    const rawX = e.target.x() / SCALE
    const rawY = e.target.y() / SCALE
    const { x, y, updates } = computeWallEndpointMove(room, wall, endpoint, rawX, rawY)

    e.target.x(x * SCALE)
    e.target.y(y * SCALE)

    return updates
  }

  function handleInteriorWallEndpointMove(e, roomId, wallId, endpoint) {
    const updates = moveInteriorWallEndpoint(e, roomId, wallId, endpoint)
    if (updates) updateInteriorWall(roomId, wallId, updates)
  }

  function handleInteriorWallEndpointEnd(e, roomId, wallId, endpoint) {
    const updates = moveInteriorWallEndpoint(e, roomId, wallId, endpoint)
    if (!updates) return
    const rounded = Object.fromEntries(
      Object.entries(updates).map(([key, value]) => [key, Math.round(value * 10) / 10])
    )
    updateInteriorWall(roomId, wallId, rounded)
    const start = wallEndpointStartRef.current
    wallEndpointStartRef.current = null
    if (start?.roomId === roomId && start.wallId === wallId) keepMarkedWallPut(roomId, wallId, start)
  }

  // a column picked on the plan: its room is picked with it
  function handleColumnClick(roomId, columnId) {
    selectRoom(roomId)
    useColumnStore.getState().selectColumn(columnId)
  }

  function handleColumnMove(roomId, columnId, at) {
    useHouseStore.getState().updateColumn(roomId, columnId, at)
  }

  function zoomAtCenter(nextScale) {
    const clamped = Math.min(maxZoom, Math.max(MIN_ZOOM, nextScale))
    const center = { x: stageSize.width / 2, y: stageSize.height / 2 }
    const focus = {
      x: (center.x - stagePos.x) / stageScale,
      y: (center.y - stagePos.y) / stageScale,
    }
    setStageScale(clamped)
    setStagePos({
      x: center.x - focus.x * clamped,
      y: center.y - focus.y * clamped,
    })
  }

  const wheelGesture = useRef(null) // { at, side }: the wheel gesture going on (see utils/wheelZoom.js)

  function handleWheel(e) {
    e.evt.preventDefault()
    const stage = e.target.getStage()
    const pointer = stage.getPointerPosition()
    if (!pointer) return
    const oldScale = stageScale

    const focus = {
      x: (pointer.x - stagePos.x) / oldScale,
      y: (pointer.y - stagePos.y) / oldScale,
    }

    // the zoom follows how far the wheel turned, anchored on the pointer, and one gesture never goes past the zoom that fits the whole plan
    const rawScale = Math.min(maxZoom, Math.max(MIN_ZOOM, oldScale * wheelZoomFactor(e.evt)))
    let newScale = rawScale
    if (rooms.length > 0 || plot) {
      const held = holdAtFit({ scale: rawScale, from: oldScale, fit: fitView(rooms, stageSize, { ...fitOptions(stageSize), plot }).scale, gesture: wheelGesture.current, now: Date.now() })
      wheelGesture.current = held.gesture
      newScale = held.scale
    }
    if (newScale === oldScale) return

    setStageScale(newScale)
    setStagePos({
      x: pointer.x - focus.x * newScale,
      y: pointer.y - focus.y * newScale,
    })
  }

  // two-finger pinch to zoom/pan via capture-phase native listeners, since Konva's own touch handling swallows a second finger mid-drag
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    function onTouchStart(e) {
      if (e.touches.length < 2) return
      e.stopPropagation()
      const stage = stageRef.current
      if (stage?.isDragging()) stage.stopDrag()
    }

    function onTouchMove(e) {
      if (e.touches.length < 2) return
      e.preventDefault()
      e.stopPropagation()

      const rect = el.getBoundingClientRect()
      const [touch1, touch2] = e.touches
      const p1 = { x: touch1.clientX - rect.left, y: touch1.clientY - rect.top }
      const p2 = { x: touch2.clientX - rect.left, y: touch2.clientY - rect.top }
      const center = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y)

      const last = pinchRef.current
      if (!last) {
        pinchRef.current = { center, dist, scale: stageScaleRef.current, pos: stagePosRef.current, moved: false }
        return
      }

      // the pinch keeps its own running scale/position and moves the stage directly: going through
      // React state on every touch move would re-render the whole editor dozens of times a second
      const oldScale = last.scale
      const oldPos = last.pos
      const focus = { x: (center.x - oldPos.x) / oldScale, y: (center.y - oldPos.y) / oldScale }
      const newScale = Math.min(maxZoomRef.current, Math.max(MIN_ZOOM, oldScale * (dist / last.dist)))

      const newPos = {
        x: center.x - focus.x * newScale + (center.x - last.center.x),
        y: center.y - focus.y * newScale + (center.y - last.center.y),
      }
      const stage = stageRef.current
      stage?.scale({ x: newScale, y: newScale })
      stage?.position(newPos)
      stage?.batchDraw()
      pinchRef.current = { center, dist, scale: newScale, pos: newPos, moved: true }
    }

    // fingers lifted: let React catch up with where the pinch ended (zoom %, popups, the next pan…)
    function onTouchEnd(e) {
      if (e.touches.length >= 2) return
      const done = pinchRef.current
      pinchRef.current = null
      if (!done?.moved) return
      setStageScale(done.scale)
      setStagePos(done.pos)
    }

    el.addEventListener('touchstart', onTouchStart, { capture: true })
    el.addEventListener('touchmove', onTouchMove, { capture: true, passive: false })
    el.addEventListener('touchend', onTouchEnd, { capture: true })
    el.addEventListener('touchcancel', onTouchEnd, { capture: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart, { capture: true })
      el.removeEventListener('touchmove', onTouchMove, { capture: true })
      el.removeEventListener('touchend', onTouchEnd, { capture: true })
      el.removeEventListener('touchcancel', onTouchEnd, { capture: true })
    }
  }, [])

  // a whole new layout (opened from your designs, or started over) may sit anywhere: frame it
  // a room just added is brought into sight if it landed off-screen (the plan is re-framed to hold every room)
  const revealRoomId = useHouseStore((s) => s.revealRoomId)
  const [flashRoomId, setFlashRoomId] = useState(null) // the room that is fading in its brief highlight
  useEffect(() => {
    if (!revealRoomId) return
    useHouseStore.setState({ revealRoomId: null })
    const room = rooms.find((r) => r.id === revealRoomId)
    if (!room) return
    setFlashRoomId(revealRoomId)
    if (allRooms.length === 1) {
      // the first room of an empty plot: framed at a comfortable size (not the full close-up a lone room would get)
      const fit = fitView(rooms, stageSize, { ...fitOptions(stageSize), maxZoom: FIRST_ROOM_ZOOM })
      setStageScale(fit.scale)
      setStagePos({ x: fit.x, y: fit.y })
      return
    }
    const box = getRoomAABB(room) ?? room
    const left = (box.x * SCALE + PADDING) * stageScale + stagePos.x
    const top = (box.y * SCALE + PADDING) * stageScale + stagePos.y
    const inSight = left >= 0 && top >= 0 && left + box.width * SCALE * stageScale <= stageSize.width && top + box.height * SCALE * stageScale <= stageSize.height
    if (!inSight) resetView()
  }, [revealRoomId]) // eslint-disable-line react-hooks/exhaustive-deps

  // turning the dimension lines on brings them into sight when they would sit off the edge of the canvas
  const framedDimensions = useRef(dimensionLines)
  useEffect(() => {
    if (framedDimensions.current === dimensionLines) return
    framedDimensions.current = dimensionLines
    if (!dimensionLines || rooms.length === 0) return
    const house = houseExtent(rooms)
    const left = (house.left * SCALE + PADDING) * stageScale + stagePos.x - DIMENSION_REACH
    const top = (house.top * SCALE + PADDING) * stageScale + stagePos.y - DIMENSION_REACH
    if (left < 0 || top < 0) resetView()
  }, [dimensionLines]) // eslint-disable-line react-hooks/exhaustive-deps

  const layoutVersion = useHouseStore((s) => s.layoutVersion)
  const framedLayout = useRef(layoutVersion)
  useEffect(() => {
    if (framedLayout.current === layoutVersion) return
    framedLayout.current = layoutVersion
    resetView()
  }, [layoutVersion]) // eslint-disable-line react-hooks/exhaustive-deps

  // The whole plan drawn onto a picture, framed to fit with `margin` pixels around it whatever the current
  // pan and zoom (which are put back afterwards), at twice the screen's detail, on the page colour. `size` is how big the picture is
  // before that doubling: the screen's own size, unless the stage is briefly made another (the plan pack's pictures are all alike,
  // however small the phone they are made on; nothing is drawn to the screen at that size).
  function renderPlanPicture(margin, size = stageSize) {
    const stage = stageRef.current
    const fit = fitView(rooms, size, { ...FIT_OPTIONS, margin, plot })
    const before = { scale: stage.scaleX(), x: stage.x(), y: stage.y(), width: stage.width(), height: stage.height() }
    const resized = size.width !== before.width || size.height !== before.height
    if (resized) stage.size(size)
    stage.scale({ x: fit.scale, y: fit.scale })
    stage.position({ x: fit.x, y: fit.y })
    const badges = stage.find('.lock-badge') // (an editing aid, not part of the picture)
    badges.forEach((badge) => badge.visible(false))
    const aids = stage.find(`.${SNAP_AID}`) // (so are the grid and the alignment guides)
    aids.forEach((aid) => aid.visible(false))
    labelsRef.current?.visible(false) // sized for the screen's zoom, not the picture's: the picture's labels are painted on after
    dimensionsRef.current?.visible(false)
    plotLabelRef.current?.visible(false)
    stage.draw()
    const plan = stage.toCanvas({ pixelRatio: PICTURE_RATIO })
    labelsRef.current?.visible(true)
    dimensionsRef.current?.visible(true)
    plotLabelRef.current?.visible(true)
    badges.forEach((badge) => badge.visible(true))
    aids.forEach((aid) => aid.visible(true))
    if (resized) stage.size({ width: before.width, height: before.height })
    stage.scale({ x: before.scale, y: before.scale })
    stage.position({ x: before.x, y: before.y })
    stage.draw()

    const picture = document.createElement('canvas')
    picture.width = plan.width
    picture.height = plan.height
    const ctx = picture.getContext('2d')
    ctx.fillStyle = color.workspace // the canvas itself is see-through
    ctx.fillRect(0, 0, picture.width, picture.height)
    ctx.drawImage(plan, 0, 0)
    return { picture, ctx, fit }
  }

  // the picture with a strip under it carrying the scale bar (and north, when it is set)
  function withPlanKey(picture, fit) {
    return addPlanKey(picture, { pxPerMetre: fit.scale * SCALE * PICTURE_RATIO, unit, north }, { text: color.text, muted: color.muted, background: color.workspace })
  }

  // the plot's size, written under its bottom edge on a picture made by renderPlanPicture
  function paintPlot(ctx, fit) {
    const label = plotLabelOnPicture(plot, { scale: fit.scale, x: fit.x, y: fit.y, pixelRatio: PICTURE_RATIO, sceneScale: SCALE, padding: PADDING }, unit)
    paintPlotLabel(ctx, label, { background: color.workspace, line: (darkMode ? PLOT_COLORS.dark : PLOT_COLORS.light).line }, PICTURE_RATIO)
  }

  // downloads the whole plan as a PNG (with each room's name and size on it, and the house's width and depth,
  // when those are showing on the plan)
  function savePlanImage() {
    if (!stageRef.current || rooms.length === 0) return
    const { picture, ctx, fit } = renderPlanPicture(48)
    if (roomLabels || dimensionLines) {
      const view = { scale: fit.scale, x: fit.x, y: fit.y, pixelRatio: PICTURE_RATIO, sceneScale: SCALE, padding: PADDING }
      const { labels, dimensions } = planAnnotations(rooms, view, unit)
      paintAnnotations(ctx, { labels: roomLabels ? labels : [], dimensions: dimensionLines ? dimensions : [] }, { text: color.text, muted: color.muted, background: color.workspace }, PICTURE_RATIO)
    }
    paintPlot(ctx, fit)
    const link = document.createElement('a')
    link.href = addFootnote(withPlanKey(picture, fit), DISCLAIMER, { background: color.workspace, color: color.muted }).toDataURL('image/png')
    link.download = 'homevision-plan.png'
    link.click()
  }

  // the floor on screen as an SVG drawing (see utils/planSvg.js), handed to the browser. Made with nothing selected, so the
  // drawing has no handles or highlights in it: the selection is put back as soon as it is made.
  async function savePlanSvg() {
    const stage = stageRef.current
    if (!stage || rooms.length === 0) return { ok: false, reason: 'empty' }
    const { selectedRoomId: room, selectedRoomIds: group, selectedInteriorWallId: wall, selectedBoundaryWallKey: side, selectedFurnitureId: furniture } = useHouseStore.getState()
    useHouseStore.setState({ selectedRoomId: null, selectedRoomIds: [], selectedInteriorWallId: null, selectedBoundaryWallKey: null, selectedFurnitureId: null })
    await new Promise((resolve) => {
      const giveUp = setTimeout(resolve, 150) // (a frame never comes in a hidden tab)
      requestAnimationFrame(() => requestAnimationFrame(() => (clearTimeout(giveUp), resolve())))
    })
    try {
      const writtenOnTheDrawing = [labelsRef.current, dimensionsRef.current, plotLabelRef.current].filter(Boolean) // (their text is set properly for a drawing, not sized for the screen)
      writtenOnTheDrawing.forEach((node) => node.visible(false))
      let shapes
      try {
        shapes = stage.getLayers().flatMap((layer) => konvaToSvg(layer, { skip: ['lock-badge', 'editing-aid', PLOT_BOUNDARY, PLOT_LABEL] }))
      } finally {
        writtenOnTheDrawing.forEach((node) => node.visible(true))
      }
      const name = useDesignsStore.getState().activeDesignName ?? 'My floor plan'
      const title = `${name}${levelCount(allRooms) > 1 ? ` — ${levelName(activeLevel)}` : ''}`
      const { svg } = planSvg({ rooms, shapes, unit, north, plot, darkMode, title, colors: { text: color.text, muted: color.muted, background: color.workspace } })
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      const link = document.createElement('a')
      link.href = url
      link.download = planSvgName(name)
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      return { ok: true, name: link.download }
    } finally {
      useHouseStore.setState({ selectedRoomId: room, selectedRoomIds: group, selectedInteriorWallId: wall, selectedBoundaryWallKey: side, selectedFurnitureId: furniture })
    }
  }
  const svgSaverRef = useRef(null)
  svgSaverRef.current = savePlanSvg
  useEffect(() => registerSvgSaver(() => svgSaverRef.current()), [])

  // the floor on screen as a picture for the plan pack (see utils/planPack.js): each room's name, size and area, the overall dimensions,
  // the scale bar and north, as the printed sheet has them
  function paintFloorPicture() {
    const { picture, ctx, fit } = renderPlanPicture(70, PACK_PICTURE_SIZE)
    const view = { scale: fit.scale, x: fit.x, y: fit.y, pixelRatio: PICTURE_RATIO, sceneScale: SCALE, padding: PADDING }
    paintAnnotations(ctx, planAnnotations(rooms, view, unit), { text: color.text, muted: color.muted, background: color.workspace }, PICTURE_RATIO)
    return withPlanKey(picture, fit).toDataURL('image/png')
  }
  const floorPictureRef = useRef(null)
  floorPictureRef.current = paintFloorPicture
  // a floor that is not the one on screen is brought up first; once it is drawn, the latest paintFloorPicture is the one that sees it
  useEffect(
    () =>
      registerFloorPictures(async (level) => {
        const { activeLevel: shown, setActiveLevel } = useHouseStore.getState()
        if (shown !== level) {
          setActiveLevel(level)
          await new Promise((resolve) => {
            const giveUp = setTimeout(resolve, 200) // (a frame never comes in a hidden tab)
            requestAnimationFrame(() => requestAnimationFrame(() => (clearTimeout(giveUp), resolve())))
          })
        }
        return stageRef.current && useHouseStore.getState().activeLevel === level ? floorPictureRef.current() : null
      }),
    []
  )

  // a QR code for the link of the design being edited, for the printed sheet: only when it is a saved design whose link
  // is switched on and has not run out (there is no link to point to otherwise). Null when there is none, or it fails.
  async function sharedDesignQr() {
    const { activeDesignId, designs } = useDesignsStore.getState()
    const design = designs.find((d) => d.id === activeDesignId)
    if (!design?.is_public || linkState(design) === 'expired') return null
    const link = shareLinkFor(design.id)
    try {
      const imageUrl = await qrPng(link, { cell: 6 })
      return imageUrl ? { imageUrl, link } : null
    } catch {
      return null
    }
  }

  // opens a printable sheet — the plan with each room's name, size and area on it, the overall dimensions
  // along two edges, and a table of rooms — and the browser's print dialog (which can "Save as PDF")
  async function printPlanSheet() {
    if (!stageRef.current || rooms.length === 0) return
    const sheet = window.open('', '_blank') // opened first, while this is still the click that asked for it
    if (!sheet) {
      // (a toast, not an alert box: it says what to do, and what to use meanwhile)
      useToastStore.getState().show('Your browser blocked the print window. Allow pop-ups for this site and try again, or use the arrow button to save the plan as a picture.')
      return
    }
    const { picture, ctx, fit } = renderPlanPicture(96)
    const view = { scale: fit.scale, x: fit.x, y: fit.y, pixelRatio: PICTURE_RATIO, sceneScale: SCALE, padding: PADDING }
    paintAnnotations(ctx, planAnnotations(rooms, view, unit), { text: color.text, muted: color.muted, background: color.workspace }, PICTURE_RATIO)
    paintPlot(ctx, fit)
    const qr = await sharedDesignQr()
    sheet.document.write(
      sheetHtml({
        title: `${useDesignsStore.getState().activeDesignName ?? 'My floor plan'}${levelCount(allRooms) > 1 ? ` — ${levelName(activeLevel)}` : ''}`,
        dateText: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }),
        imageUrl: withPlanKey(picture, fit).toDataURL('image/png'),
        summary: roomSummary(rooms, unit),
        plot: plotSummary(allRooms, plot, unit),
        background: color.workspace,
        text: color.text,
        qr,
      })
    )
    // the sheet prints itself once its picture is in (done from here, not by a script inside the page, which a
    // strict Content-Security-Policy would not allow)
    sheet.addEventListener('load', () => {
      sheet.document.getElementById('sheet-print')?.addEventListener('click', () => sheet.print()) // (for a phone or browser that does not open the print window by itself)
      setTimeout(() => sheet.print(), 300)
    })
    sheet.document.close()
  }

  // frames every room in the canvas
  function resetView() {
    const fit = fitView(rooms, stageSize, { ...fitOptions(stageSize), plot })
    setStageScale(fit.scale)
    setStagePos({ x: fit.x, y: fit.y })
  }

  const dimensionPopupRoom = dimensionPopup ? rooms.find((r) => r.id === dimensionPopup.roomId) : null
  const dimensionPopupItem = dimensionPopupRoom?.furniture?.find((f) => f.id === dimensionPopup?.furnitureId)
  const dimensionPopupBlocks = dimensionPopupRoom && dimensionPopupItem ? furnitureInTheWay(dimensionPopupRoom).get(dimensionPopupItem.id) : null
  const dimensionPopupWarning = dimensionPopupBlocks ? inTheWayText(dimensionPopupBlocks) : null

  const wallLengthPopupRoom = wallLengthPopup ? rooms.find((r) => r.id === wallLengthPopup.roomId) : null
  const wallLengthPopupWall =
    wallLengthPopup?.kind === 'interior'
      ? wallLengthPopupRoom?.interiorWalls?.find((w) => w.id === wallLengthPopup?.wallKey)
      : null
  const wallLengthPopupLengthMeters =
    wallLengthPopup?.kind === 'boundary' && wallLengthPopupRoom
      ? getBoundaryWallLength(wallLengthPopupRoom, wallLengthPopup.wallKey)
      : wallLengthPopupWall
        ? Math.hypot(wallLengthPopupWall.x2 - wallLengthPopupWall.x1, wallLengthPopupWall.y2 - wallLengthPopupWall.y1)
        : null
  const wallLengthPopupMin = wallLengthPopup?.kind === 'boundary' ? MIN_BOUNDARY_WALL_LENGTH : MIN_INTERIOR_WALL_LENGTH
  const wallLengthPopupOnCommit =
    wallLengthPopup?.kind === 'boundary'
      ? (meters) => commitBoundaryWallLength(wallLengthPopup.roomId, wallLengthPopup.wallKey, meters)
      : wallLengthPopupWall
        ? (meters) => commitWallLength(wallLengthPopup.roomId, wallLengthPopupWall, meters)
        : null

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        background: color.workspace,
        overflow: 'hidden',
        position: 'relative',
        touchAction: 'none', // let Konva own pinch/pan on the canvas instead of the browser
      }}
      // the plan can take the keyboard: Tab goes through its rooms, the arrow keys move the selected one, Enter (or the menu key) opens its menu
      tabIndex={0}
      data-plan="true"
      role="group"
      aria-label="Floor plan. Tab goes through the rooms, the arrow keys move the selected one, and the question mark lists the shortcuts."
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return
        if (e.key === 'Enter' || e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
          e.preventDefault()
          openMenuFromKeyboard()
        }
      }}
    >
      <Stage
        ref={stageRef}
        role="img"
        title={`Floor plan with ${rooms.length} ${rooms.length === 1 ? 'room' : 'rooms'}. Rooms can be chosen and edited from the list in the side panel.`}
        width={stageSize.width}
        height={stageSize.height}
        scaleX={stageScale}
        scaleY={stageScale}
        x={stagePos.x}
        y={stagePos.y}
        draggable={!isShiftHeld}
        onDragStart={handleStageDragStart}
        onDragEnd={(e) => {
          if (e.target !== e.currentTarget) return // ignore bubbled drags from a room/wall
          setStagePos({ x: e.target.x(), y: e.target.y() })
        }}
        onWheel={handleWheel}
        onPointerDown={handleStagePointerDown}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onClick={handleStageClick}
        onTap={handleStageClick}
      >
        <Layer>
          {/* the floor below, faintly, so what you draw lines up with it */}
          {guideRooms.map((room) => {
            const box = getRoomAABB(room) ?? { x: room.x, y: room.y, width: room.width, height: room.height }
            return (
              <Group key={`guide-${room.id}`} name="editing-aid" listening={false} opacity={0.55}>
                <Rect x={box.x * SCALE + PADDING} y={box.y * SCALE + PADDING} width={box.width * SCALE} height={box.height * SCALE} stroke={color.muted} strokeWidth={1.5} dash={[6, 5]} />
              </Group>
            )
          })}

          <PlotBoundary ref={plotLabelRef} plot={plot} unit={unit} zoom={stageScale} color={color} darkMode={darkMode} />

          {drawOrder.map((room) => {
            const isSelected = selectedRoomIds.includes(room.id)
            const pixelX = room.x * SCALE + PADDING
            const pixelY = room.y * SCALE + PADDING
            const pixelW = room.width * SCALE
            const pixelH = room.height * SCALE
            const isL = room.shape === 'L'
            const isQuad = room.shape === 'quad'
            const pixelNW = isL ? room.notchWidth * SCALE : 0
            const pixelNH = isL ? room.notchHeight * SCALE : 0
            const pixelCorners = isQuad
              ? Object.fromEntries(
                  QUAD_CORNER_KEYS.map((key) => {
                    const c = quadCornersOf(room)[key]
                    return [key, { x: c.x * SCALE, y: c.y * SCALE }]
                  })
                )
              : null
            const hasAnyWall = Object.values(room.walls ?? DEFAULT_WALLS).some(Boolean)
            // a locked room does not move, and nor does a group with a locked room in it (a drag there pans the plan, and says why)
            const lockedInGroup = isSelected && selectedRoomIds.length > 1 ? lockedSelected : null
            const pinnedMessage = room.locked ? `“${room.name}” is locked — unlock it to move it.` : lockedInGroup ? `“${lockedInGroup.name}” is locked, so the group can’t be moved — unlock it first.` : null

            return (
              <Group
                key={room.id}
                x={pixelX + pixelW / 2}
                y={pixelY + pixelH / 2}
                offsetX={pixelW / 2}
                offsetY={pixelH / 2}
                rotation={room.rotation ?? 0}
                draggable={!pinnedMessage}
                name={pinnedMessage ? 'pinned-room' : undefined}
                pinnedMessage={pinnedMessage ?? undefined}
                onDragStart={(e) => {
                  outOfRoom() // (nothing is highlighted while a room is carried about)
                  startGroupDrag(e, room.id)
                }}
                onDragMove={(e) => handleGroupDragMove(e, room.id)}
                onDragEnd={(e) => handleGroupDragEnd(e, room.id)}
                onMouseOver={(e) => overRoom(e, room.id, isSelected)}
                onMouseOut={outOfRoom}
                onContextMenu={(e) => handleRoomContextMenu(e, room.id)}
                onClick={(e) => (e.evt.shiftKey ? toggleRoomSelection(room.id) : selectRoom(room.id))}
                onTap={() => selectRoom(room.id)}
              >
                {isL || isQuad ? (
                  <Line
                    points={(isL
                      ? getLPolygon(pixelW, pixelH, pixelNW, pixelNH)
                      : getQuadPolygon(pixelCorners)
                    ).flatMap((p) => [p.x, p.y])}
                    closed
                    fill={room.floorColor}
                    stroke={isSelected && !hasAnyWall ? color.brand : 'transparent'}
                    strokeWidth={1.5}
                    dash={hasAnyWall ? undefined : [5, 4]}
                  />
                ) : (
                  <Rect
                    width={pixelW}
                    height={pixelH}
                    fill={room.floorColor}
                    stroke={isSelected && !hasAnyWall ? color.brand : 'transparent'}
                    strokeWidth={1.5}
                    dash={hasAnyWall ? undefined : [5, 4]}
                  />
                )}

                <RoomWalls
                  room={room}
                  rooms={rooms}
                  pixelW={pixelW}
                  pixelH={pixelH}
                  pixelNW={pixelNW}
                  pixelNH={pixelNH}
                  pixelCorners={pixelCorners}
                  isSelected={isSelected}
                  color={color}
                  unit={unit}
                  selectedWallKey={selectedBoundaryWallKey}
                  onSelectWall={(wallKey, nativeEvent) => handleBoundaryWallClick(room.id, wallKey, nativeEvent)}
                />

                <InteriorWalls
                  room={room}
                  hinges={doorHinges(rooms)}
                  selectedWallId={selectedInteriorWallId}
                  color={color}
                  unit={unit}
                  onSelectWall={(wallId, nativeEvent) => handleInteriorWallClick(room.id, wallId, nativeEvent)}
                  onBodyStart={startInteriorWallBodyDrag}
                  onBodyMove={handleInteriorWallBodyMove}
                  onBodyEnd={handleInteriorWallBodyEnd}
                  onEndpointStart={startInteriorWallEndpointDrag}
                  onEndpointMove={handleInteriorWallEndpointMove}
                  onEndpointEnd={handleInteriorWallEndpointEnd}
                />

                {(room.stairs ?? []).map((stair) => (
                  <StairsDrawing key={stair.id} room={room} stair={stair} color={color} snapTo={snapBoxes(room, rooms)} onMove={(x, y) => updateStairs(room.id, stair.id, { x, y })} onSelect={() => selectRoom(room.id)} />
                ))}

                <RoomFurniture
                  room={room}
                  color={color}
                  selectedFurnitureId={selectedFurnitureId}
                  onSelect={handleFurnitureClick}
                  updateFurniture={updateFurniture}
                  onResizeMove={handleFurnitureResizeMove}
                  onResizeEnd={handleFurnitureResizeEnd}
                  onRotateMove={handleFurnitureRotateMove}
                  onRotateEnd={handleFurnitureRotateEnd}
                />

                <RoomColumns room={room} selectedColumnId={selectedColumnId} color={color} onSelect={handleColumnClick} onMove={handleColumnMove} cursor={hoverCursor('move')} />
                <RoomBeams room={room} selectedBeamId={selectedBeamId} color={color} />

                <RoomOpeningHandles
                  room={room}
                  pixelW={pixelW}
                  pixelH={pixelH}
                  pixelNW={pixelNW}
                  pixelNH={pixelNH}
                  pixelCorners={pixelCorners}
                  isSelected={isSelected}
                  selectedWallKey={selectedBoundaryWallKey}
                  selectedInteriorWallId={selectedInteriorWallId}
                  color={color}
                />

                {flashRoomId === room.id && (
                  <RoomFlash
                    points={(isL
                      ? getLPolygon(pixelW, pixelH, pixelNW, pixelNH)
                      : isQuad
                        ? getQuadPolygon(pixelCorners)
                        : [{ x: 0, y: 0 }, { x: pixelW, y: 0 }, { x: pixelW, y: pixelH }, { x: 0, y: pixelH }]
                    ).flatMap((p) => [p.x, p.y])}
                    color={color.brand}
                    onDone={() => setFlashRoomId(null)}
                  />
                )}

                {isSelected && !room.locked && (
                  <Line
                    points={[pixelW / 2, 0, pixelW / 2, -ROTATE_HANDLE_DIST]}
                    stroke={color.brand}
                    strokeWidth={1.5}
                    listening={false}
                  />
                )}

                {room.locked && <LockBadge zoom={stageScale} color={color} />}
              </Group>
            )
          })}

          <HoverAid color={color} />

          {gridOn && <GridLines unit={unit} step={gridMetres} color={color} />}
          <GuideLines guides={guides} color={color} />

          {roomLabels && <RoomLabels ref={labelsRef} rooms={previewRooms} unit={unit} zoom={stageScale} color={color} />}
          {dimensionLines && <DimensionLines ref={dimensionsRef} rooms={previewRooms} selectedRoomIds={selectedRoomIds} unit={unit} zoom={stageScale} color={color} showRoomLabels={roomLabels} />}

          {/* where the stairs below come up through this floor, drawn over the rooms so the opening can be left clear */}
          {guideRooms.flatMap((room) =>
            (room.stairs ?? []).map((stair) => (
              <Line
                key={`opening-${stair.id}`}
                points={stairOutline(stair).flatMap((p) => {
                  const at = roomPointToHouse(room, stair.x + p.x, stair.y + p.y) // (a turned room's stairs are carried into the house)
                  return [at.x * SCALE + PADDING, at.y * SCALE + PADDING]
                })}
                closed
                fill={color.brand}
                opacity={0.18}
                stroke={color.brand}
                strokeWidth={1.5}
                dash={[5, 4]}
                listening={false}
              />
            ))
          )}

          {rooms
            .filter((room) => room.id === selectedRoomId && !room.locked) // (a locked room has no handles to grab)
            .map((room) => {
              const pixelX = room.x * SCALE + PADDING
              const pixelY = room.y * SCALE + PADDING
              const pixelW = room.width * SCALE
              const pixelH = room.height * SCALE
              const rotation = room.rotation ?? 0
              const centerX = pixelX + pixelW / 2
              const centerY = pixelY + pixelH / 2
              const rotated = (px, py) =>
                rotation ? rotateAround(px, py, centerX, centerY, rotation) : { x: px, y: py }

              const resizeHandles = (() => {
                if (room.shape === 'L') {
                  const pixelNW = room.notchWidth * SCALE
                  const pixelNH = room.notchHeight * SCALE
                  return L_WALL_KEYS.map((edge) => {
                    const [rawX, rawY] = lEdgeMidpoint(pixelX, pixelY, pixelW, pixelH, pixelNW, pixelNH, edge)
                    const { x: hx, y: hy } = rotated(rawX, rawY)
                    return (
                      <ResizeHandle
                        key={`${room.id}-${edge}`}
                        roomId={room.id}
                        edge={edge}
                        x={hx}
                        y={hy}
                        cursor={L_EDGE_CURSORS[edge]}
                        color={color}
                        onResizeStart={startResize}
                      onResizeMove={handleResizeMove}
                        onResizeEnd={handleResizeEnd}
                        onSelectWall={(wallKey, nativeEvent) => handleBoundaryWallClick(room.id, wallKey, nativeEvent)}
                      />
                    )
                  })
                }

                const positions = {
                  top: [pixelX + pixelW / 2, pixelY],
                  bottom: [pixelX + pixelW / 2, pixelY + pixelH],
                  left: [pixelX, pixelY + pixelH / 2],
                  right: [pixelX + pixelW, pixelY + pixelH / 2],
                }
                const boxHandles = WALL_KEYS.map((edge) => {
                  const [rawX, rawY] = positions[edge]
                  const { x: hx, y: hy } = rotated(rawX, rawY)
                  return (
                    <ResizeHandle
                      key={`${room.id}-${edge}`}
                      roomId={room.id}
                      edge={edge}
                      x={hx}
                      y={hy}
                      cursor={EDGE_CURSORS[edge]}
                      color={color}
                      onResizeStart={startResize}
                      onResizeMove={handleResizeMove}
                      onResizeEnd={handleResizeEnd}
                      onSelectWall={(wallKey, nativeEvent) => handleBoundaryWallClick(room.id, wallKey, nativeEvent)}
                    />
                  )
                })

                if (room.shape !== 'quad') return boxHandles

                // corner-drag handles let a quad's 4 corners move independently, alongside the box-resize handles above
                const corners = quadCornersOf(room)
                const cornerHandles = QUAD_CORNER_KEYS.map((key) => {
                  const corner = corners[key]
                  const rawX = pixelX + corner.x * SCALE
                  const rawY = pixelY + corner.y * SCALE
                  const { x: hx, y: hy } = rotated(rawX, rawY)
                  return (
                    <QuadCornerHandle
                      key={`${room.id}-corner-${key}`}
                      roomId={room.id}
                      cornerKey={key}
                      x={hx}
                      y={hy}
                      color={color}
                      onDragStart={startQuadCornerDrag}
                    />
                  )
                })
                return [...boxHandles, ...cornerHandles]
              })()

              const { x: rotateX, y: rotateY } = rotated(centerX, pixelY - ROTATE_HANDLE_DIST)

              return (
                <Group key={`${room.id}-handles`}>
                  {resizeHandles}
                  <Circle
                    x={rotateX}
                    y={rotateY}
                    radius={ROTATE_HANDLE_RADIUS}
                    fill={color.bg}
                    stroke={color.brand}
                    strokeWidth={1.5}
                    draggable
                    hitStrokeWidth={16}
                    onDragMove={(e) => handleRotateMove(e, room.id)}
                    onDragEnd={(e) => handleRotateEnd(e, room.id)}
                    {...hoverCursor('grab')}
                  />
                </Group>
              )
            })}

          {marquee && (
            <Rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill={color.brand}
              opacity={0.12}
              stroke={color.brand}
              strokeWidth={1}
              dash={[4, 4]}
              listening={false}
            />
          )}
        </Layer>
      </Stage>

      {allRooms.length === 0 && (
        <EmptyPlanCard
          unit={unit}
          color={color}
          onAdd={addRoomOfKind}
          onUseSample={() => {
            useHouseStore.getState().startOver()
            useDesignsStore.getState().startNewDesign()
          }}
        />
      )}

      {dimensionPopup && dimensionPopupItem && (
        <PopupCard x={dimensionPopup.x} y={dimensionPopup.y} width={dimensionPopupWidth} color={color}>
          <PopupHeader title={`${dimensionPopupItem.label} size`} onClose={() => setDimensionPopup(null)} color={color} />
          <FurnitureSizeForm
            item={dimensionPopupItem}
            room={dimensionPopupRoom}
            unit={unit}
            color={color}
            onChange={(updates) => updateFurniture(dimensionPopup.roomId, dimensionPopup.furnitureId, updates)}
            warning={dimensionPopupWarning}
            onDuplicate={() => {
              const copyId = useHouseStore.getState().duplicateFurniture(dimensionPopup.roomId, dimensionPopup.furnitureId)
              if (copyId) setDimensionPopup(null) // the copy is selected; its size popup opens from a click on it
            }}
            onDelete={() => {
              removeFurniture(dimensionPopup.roomId, dimensionPopup.furnitureId)
              setDimensionPopup(null)
            }}
          />
        </PopupCard>
      )}

      {wallLengthPopup && wallLengthPopupLengthMeters != null && (
        <PopupCard x={wallLengthPopup.x} y={wallLengthPopup.y} width={wallLengthPopupWidth} color={color}>
          <PopupHeader title="Wall length" onClose={() => setWallLengthPopup(null)} color={color} />
          <label style={popupFieldLabel(color)}>Length ({unit})</label>
          <DimensionInput
            valueMeters={wallLengthPopupLengthMeters}
            unit={unit}
            min={wallLengthPopupMin}
            onCommit={wallLengthPopupOnCommit}
            style={popupInputStyle(color)}
          />
        </PopupCard>
      )}

      {planMenu && <PlanContextMenu menu={planMenu} color={color} onClose={closePlanMenu} />}
      <ShortcutsHelp color={color} />

      <div
        className="pixel-shadow"
        style={{
          position: 'absolute',
          top: 12,
          right: 'calc(12px + var(--safe-right))',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          background: color.bg,
          padding: 6,
          borderRadius: radius.md,
          border: `1.5px solid ${color.text}`,
          '--pixel-shadow-color': color.text,
          // a phone held sideways has no height for six 44 px buttons in one column (the ⚙ button sits under them): two columns of three
          ...(landscapePhone ? { flexWrap: 'wrap', maxHeight: 3 * 44 + 2 * 6 + 2 * 6 + 2 * 1.5 } : null), // (three rows of buttons, with the padding and border)
        }}
      >
        {!touchScreen && (
          <>
            <ZoomButton title="Zoom in" hint={atMaxZoom ? `Already as close as it goes (${Math.round(maxZoom * 100)}%)` : undefined} onClick={() => zoomAtCenter(stageScale * ZOOM_STEP)} color={color} disabled={atMaxZoom}>
              +
            </ZoomButton>
            <ZoomButton title="Zoom out" hint={atMinZoom ? `Already as far out as it goes (${MIN_ZOOM * 100}%)` : undefined} onClick={() => zoomAtCenter(stageScale / ZOOM_STEP)} color={color} disabled={atMinZoom}>
              −
            </ZoomButton>
            <div
              style={{
                textAlign: 'center',
                fontSize: 10,
                color: color.muted,
                padding: '2px 0',
              }}
            >
              {Math.round(stageScale * 100)}%
              <div style={{ visibility: atMaxZoom || atMinZoom ? 'visible' : 'hidden', fontWeight: 700 }}>{atMinZoom ? 'min' : 'max'}</div>
            </div>
          </>
        )}
        <ZoomButton title={roomLabels ? 'Hide room names and sizes' : 'Show room names and sizes'} onClick={toggleRoomLabels} color={color} pressed={roomLabels}>
          Aa
        </ZoomButton>
        <ZoomButton title={dimensionLines ? 'Hide measurements' : 'Show measurements: the house, and the walls of the selected rooms'} onClick={toggleDimensionLines} color={color} pressed={dimensionLines}>
          ↔
        </ZoomButton>
        <div style={{ position: 'relative', display: 'flex' }}>
          <ZoomButton title={gridOn ? 'Hide the grid' : 'Show a grid that rooms snap to'} keys="G" onClick={toggleGrid} color={color} pressed={gridOn}>
            <GridIcon />
          </ZoomButton>
          {gridOn && (
            <div style={{ position: 'absolute', right: 'calc(100% + 12px)', top: '50%', transform: 'translateY(-50%)' }}>
              <GridOptions color={color} unit={unit} step={gridStep} onStep={setGridStep} />
            </div>
          )}
        </div>
        <ZoomButton title="Reset view" onClick={resetView} color={color}>
          ⤢
        </ZoomButton>
        <ZoomButton title="Save the plan as a picture" onClick={savePlanImage} color={color}>
          ⤓
        </ZoomButton>
        <ZoomButton title="Print the plan with dimensions, or save it as a PDF" onClick={printPlanSheet} color={color}>
          ⎙
        </ZoomButton>
        {!touchScreen && (
          <ZoomButton title="Keyboard shortcuts" keys="?" onClick={useShortcutsHelp.getState().toggle} color={color}>
            ?
          </ZoomButton>
        )}
      </div>

      {selectedRoomIds.length > 1 && (
        <div
          className="pixel-shadow"
          style={{
            position: 'absolute',
            top: touchScreen ? 76 : 62, // (under the north and scale card)
            left: 'calc(12px + var(--safe-left))',
            maxWidth: `calc(100% - ${landscapePhone ? 150 : 100}px - var(--safe-left))`, // (and not under the tool buttons at the right)
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            background: color.bg,
            padding: '8px 12px',
            borderRadius: radius.pill,
            border: `1.5px solid ${color.text}`,
            '--pixel-shadow-color': color.text,
            fontSize: 12,
            color: color.text,
          }}
        >
          {selectedRoomIds.length} rooms selected — drag any one to move them together
          <button
            className="pixel-btn"
            onClick={() => setSelectedRoomIds([])}
            style={{
              background: 'transparent',
              border: 'none',
              color: color.brand,
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 700,
              padding: 0,
            }}
          >
            Clear
          </button>
        </div>
      )}

      <PlanKey color={color} unit={unit} zoom={stageScale} north={north} onNorth={setNorth} />
      <PlanHint color={color} isMobile={isMobile} landscapePhone={landscapePhone} />
    </div>
  )
}
