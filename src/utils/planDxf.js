// The plan as a DXF drawing for CAD tools (AutoCAD, BricsCAD, LibreCAD, QCAD, Autodesk Viewer…): the floor's walls, doors,
// windows, stairs, furniture, room names and sizes, the overall dimensions and the plot's boundary when there is one, each kind on its own
// layer, at true scale.
// It is made from the plan's data (the rooms), not from what is drawn on the screen, so it needs no 2D canvas and can be made
// from the 3D view too. Walls come from the same plan as the 3D view and the 2D drawing (wallPlan.js: shared walls built once,
// clean corners), cut for their doors and windows, so the three always agree.
//
// The file is DXF release 12 (AC1009), plain text: the oldest and simplest version, which every mainstream CAD program reads. It
// needs no handles, no object tables and nothing binary, so there is little to get wrong in a file written by hand. What it
// cannot hold is newer things (light polylines, multi-line text, real dimension objects): walls and outlines are
// polylines, a label is a line of text per line, and a dimension is lines and text.
//
// Units: one unit in the file is one MILLIMETRE (the geometry is kept in metres; a 4 m room is 4000 long in CAD). It is written
// in the header ($INSUNITS = 4, a variable release 12 never had, so it is outside the old spec: a program that knows it
// uses it, one that does not ignores it) and also written out as a note on the drawing, so nothing depends on the header being
// read. The y axis is turned over to CAD's (up), so the plan is not mirrored, and (0, 0) is the lower left corner of the house.
//
// Text is plain ASCII: the few signs the app writes (×, ², °) are spelled out, and anything else is written as \U+XXXX,
// which CAD programs read back as the letter.
import { getLEdges, DEFAULT_L_WALLS } from '../constants/lshape'
import { getQuadEdges, getQuadPolygon, quadCornersOf } from '../constants/quad'
import { levelCount, levelName, roomsOnLevel } from '../constants/levels'
import { isDoorless } from '../constants/openings'
import { DISCLAIMER } from '../constants/disclaimer'
import { houseExtent, roomExtent } from './dimensionLines'
import { isFigure } from './furnitureOutside'
import { cleanPlot, plotBox, plotLabelText, withPlotExtent } from './plot'
import { WALL_THICKNESS, getRoomWallLayout, halfAt } from './wallGeometry'
import { isPlannable } from './wallPlan'
import { openingRange, wallMasonryPolygons } from './wallPlan2d'
import { ownedDoors, ownedWindows } from './doorLeaf'
import { doorHinges, withHinges } from './walkGeometry'
import { roomPointToHouse, roomVectorToHouse } from './sharedWalls'
import { stairColumn, stairOutline, stairPath, stairTreadLines } from './stairs'
import { planAnnotations } from './planSheet'
import { ARROW, northText } from './planKey'
import { paperScale } from './planSvg'
import { wrapLines } from './footnote'
import { mergedOutlines } from './outlineUnion'
import { UNIT_OPTIONS, formatLength } from './units'
import { beamCorners, beamDepth, beamWidth, columnSize, isRoundColumn } from './structure'
import { boundaryHeight, interiorHeight, isLowered } from './wallHeight'

export const DXF_VERSION = 'AC1009' // release 12
export const MM_PER_METRE = 1000
export const INSUNITS_MILLIMETRES = 4

// The layers, each with a colour (AutoCAD's colour numbers: 1 red, 3 green, 4 cyan, 6 magenta, 7 black or white, 8 and 9 greys)
export const DXF_LAYERS = [
  { name: 'WALLS', color: 7 }, // the outline of the masonry, with a gap where a door or window opens
  { name: 'DOORS', color: 3 }, // each door: its leaf, open, and the arc it swings through
  { name: 'WINDOWS', color: 4 }, // each window: its two faces and the glass between them
  { name: 'FURNITURE', color: 8 }, // each piece as its outline
  { name: 'STAIRS', color: 6 }, // outline, steps and the way up
  { name: 'COLUMNS', color: 5 }, // each column: a square or a circle, as marked on the plan
  { name: 'LOAD-BEARING', color: 30, linetype: 'DASHED' }, // a dashed line along each wall marked "load-bearing, do not move" (the person's own note, not an engineering check)
  { name: 'BEAMS', color: 200, linetype: 'DASHED' }, // each beam under the ceiling, as a dashed band, with its size written on it (the person's own note)
  { name: 'LOW-WALLS', color: 140, linetype: 'DASHED' }, // a dashed line along each wall set lower than the usual full height, with its height written beside it
  { name: 'ROOM-OUTLINES', color: 9 }, // each room's outline, a closed shape to measure the area of
  { name: 'ROOM-LABELS', color: 7 }, // each room's name, size and area
  { name: 'DIMENSIONS', color: 1 }, // the floor's overall width and depth
  { name: 'PLOT', color: 3, linetype: 'DASHED' }, // the plot boundary (a dashed closed line) and its size, when a plot has been set
  { name: 'NORTH', color: 7 }, // the north arrow, when north has been set
  { name: 'NOTES', color: 8 }, // the title, the units and scale, and the small print
]

// sizes of the writing on paper, in millimetres: the file's text is this size at 1:N, N being the scale it says (see paperScale)
const LABEL_MM = 2.3
const DIM_MM = 2.5
const NOTE_MM = 2.2
const TITLE_MM = 3.5
const MARGIN_METRES = 3.5 // clear space round the plan that the scale is chosen for (room for the dimension lines)
const NOTE_WIDTH = 110 // characters to a line of the small print
const NORTH_ARROW_RADIUS_MM = 8 // on paper
const DASH_MM = 600 // the plot's dashed line: how long each dash and gap is, in the drawing's millimetres (true size, 0.6 m and 0.3 m)
const GAP_MM = 300

const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

// ---------------------------------------------------------------------------------------------------------------------
// writing DXF

// a number as DXF wants it: finite, plain decimals (no exponent), always with a point
function num(value) {
  const rounded = Number((isNumber(value) && Math.abs(value) < 1e15 ? value : 0).toFixed(4))
  const text = String(rounded === 0 ? 0 : rounded)
  return text.includes('.') ? text : `${text}.0`
}

const FOLDED = { '×': 'x', '²': '2', '°': ' deg', '—': '-', '–': '-', '’': "'", '‘': "'", '“': '"', '”': '"', '…': '...', '\u00a0': ' ' }

// text a DXF line can hold: ASCII, no line breaks, at most 250 characters (release 12 holds 256); the rest as \U+XXXX
export function dxfText(value) {
  const plain = String(value ?? '')
    .replace(/[×²°—–’‘“”…\u00a0]/g, (c) => FOLDED[c])
    .replace(/\\/g, '/')
    .replace(/%+/g, '%') // (a double percent sign means something to CAD: %%d is a degree sign)
  let out = ''
  for (const char of plain) {
    const code = char.codePointAt(0)
    if (code < 32 || code === 127) {
      out += ' ' // (a line break or other control character would end the line)
      continue
    }
    const piece = code < 128 ? char : code <= 0xffff ? `\\U+${code.toString(16).toUpperCase().padStart(4, '0')}` : '?'
    if (out.length + piece.length > 250) break
    out += piece
  }
  return out.trim()
}

// group code / value pairs, written one after the other: put([code, value], …); `at(10, x, y, z)` is the pairs for a point
// (codes 10, 20 and 30 for the first point, 11, 21 and 31 for the next, and so on)
function pairWriter() {
  const lines = []
  // (codes 60 to 99 hold whole numbers, the others that hold a number hold one with a decimal point)
  const written = (code, value) => (typeof value !== 'number' ? String(value) : code >= 60 && code <= 99 ? String(Math.round(value)) : num(value))
  const put = (...entries) => entries.forEach(([code, value]) => lines.push(String(code), written(code, value)))
  return { lines, put }
}
const at = (code, x, y, z) => [[code, x], [code + 10, y], ...(z === undefined ? [] : [[code + 20, z]])]

// the entities of a drawing, written as they are added, with a count for each layer and the box round all of it
function newDrawing() {
  const { lines, put } = pairWriter()
  const counts = Object.fromEntries(DXF_LAYERS.map(({ name }) => [name, 0]))
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
  const grow = (...points) =>
    points.forEach(([x, y]) => {
      bounds.minX = Math.min(bounds.minX, x)
      bounds.maxX = Math.max(bounds.maxX, x)
      bounds.minY = Math.min(bounds.minY, y)
      bounds.maxY = Math.max(bounds.maxY, y)
    })
  const start = (type, layer) => {
    counts[layer] += 1
    put([0, type], [8, layer])
  }
  return {
    lines,
    counts,
    bounds,
    line(layer, a, b) {
      start('LINE', layer)
      put(...at(10, a[0], a[1], 0), ...at(11, b[0], b[1], 0))
      grow(a, b)
    },
    // a polyline of straight segments; a closed one joins its last point to its first
    polyline(layer, points, closed) {
      if (points.length < (closed ? 3 : 2)) return
      start('POLYLINE', layer)
      put([66, 1], ...at(10, 0, 0, 0), [70, closed ? 1 : 0])
      points.forEach(([x, y]) => put([0, 'VERTEX'], [8, layer], ...at(10, x, y, 0)))
      grow(...points)
      put([0, 'SEQEND'], [8, layer])
    },
    // an arc turning anticlockwise from `from` to `to` (degrees)
    arc(layer, [cx, cy], radius, from, to) {
      start('ARC', layer)
      put(...at(10, cx, cy, 0), [40, radius], [50, from], [51, to])
      grow([cx - radius, cy - radius], [cx + radius, cy + radius])
    },
    circle(layer, [cx, cy], radius) {
      start('CIRCLE', layer)
      put(...at(10, cx, cy, 0), [40, radius])
      grow([cx - radius, cy - radius], [cx + radius, cy + radius])
    },
    // one line of text at `height`: `align` is 'left' (from the point), 'middle' (the point is its middle) or 'above' (the middle of its
    // foot, so it stands on the point); `turn` is degrees anticlockwise
    text(layer, content, [x, y], height, { align = 'left', turn = 0 } = {}) {
      const written = dxfText(content)
      if (!written) return
      start('TEXT', layer)
      put(...at(10, x, y, 0), [40, height], [1, written])
      if (turn) put([50, turn])
      if (align !== 'left') put([72, 1], ...at(11, x, y, 0), [73, align === 'middle' ? 2 : 1])
      // (about how far a line of it runs, only to know how big the drawing is)
      const reach = written.length * height * 0.62
      const radians = (turn * Math.PI) / 180
      const corner = (along, across) => [x + along * Math.cos(radians) - across * Math.sin(radians), y + along * Math.sin(radians) + across * Math.cos(radians)]
      const [from, to] = align === 'left' ? [0, reach] : [-reach / 2, reach / 2]
      const [down, up] = align === 'middle' ? [-height / 2, height / 2] : [0, height]
      grow(corner(from, down), corner(from, up), corner(to, down), corner(to, up))
    },
  }
}

// the whole file: header, tables (layers…), blocks, entities
function dxfFile(drawing, { textHeight }) {
  const { bounds } = drawing
  const [minX, minY, maxX, maxY] = Number.isFinite(bounds.minX) ? [bounds.minX, bounds.minY, bounds.maxX, bounds.maxY] : [0, 0, 1000, 1000]
  const { lines, put } = pairWriter()
  const section = (name, body) => {
    put([0, 'SECTION'], [2, name])
    body()
    put([0, 'ENDSEC'])
  }
  const table = (name, entries, body) => {
    put([0, 'TABLE'], [2, name], [70, entries])
    body()
    put([0, 'ENDTAB'])
  }

  section('HEADER', () => {
    put([9, '$ACADVER'], [1, DXF_VERSION])
    put([9, '$DWGCODEPAGE'], [3, 'ANSI_1252'])
    put([9, '$INSBASE'], ...at(10, 0, 0, 0))
    put([9, '$EXTMIN'], ...at(10, minX, minY, 0))
    put([9, '$EXTMAX'], ...at(10, maxX, maxY, 0))
    put([9, '$LIMMIN'], ...at(10, minX, minY))
    put([9, '$LIMMAX'], ...at(10, maxX, maxY))
    put([9, '$LTSCALE'], [40, 1])
    put([9, '$TEXTSIZE'], [40, textHeight])
    put([9, '$LUNITS'], [70, 2]) // decimal
    put([9, '$LUPREC'], [70, 1])
    put([9, '$AUNITS'], [70, 0])
    put([9, '$AUPREC'], [70, 0])
    put([9, '$INSUNITS'], [70, INSUNITS_MILLIMETRES])
  })

  section('TABLES', () => {
    // where the drawing opens: centred on the plan, high enough to show all of it in a window wider than it is tall
    table('VPORT', 1, () => {
      put([0, 'VPORT'], [2, '*ACTIVE'], [70, 0], ...at(10, 0, 0), ...at(11, 1, 1), ...at(12, (minX + maxX) / 2, (minY + maxY) / 2))
      put(...at(13, 0, 0), ...at(14, 10, 10), ...at(15, 10, 10), ...at(16, 0, 0, 1), ...at(17, 0, 0, 0))
      put([40, Math.max(maxY - minY, (maxX - minX) / 1.4, 1) * 1.2], [41, 1.4], [42, 50], [43, 0], [44, 0], [50, 0], [51, 0])
      put([71, 0], [72, 100], [73, 1], [74, 3], [75, 0], [76, 0], [77, 0], [78, 0])
    })
    table('LTYPE', 2, () => {
      put([0, 'LTYPE'], [2, 'CONTINUOUS'], [70, 0], [3, 'Solid line'], [72, 65], [73, 0], [40, 0])
      // a dash of 600 mm and a gap of 300 mm (49 is one element of the pattern: below zero is a gap)
      put([0, 'LTYPE'], [2, 'DASHED'], [70, 0], [3, 'Dashed __ __ __ __'], [72, 65], [73, 2], [40, DASH_MM + GAP_MM], [49, DASH_MM], [49, -GAP_MM])
    })
    table('LAYER', DXF_LAYERS.length + 1, () =>
      [{ name: '0', color: 7 }, ...DXF_LAYERS].forEach(({ name, color, linetype = 'CONTINUOUS' }) => put([0, 'LAYER'], [2, name], [70, 0], [62, color], [6, linetype]))
    )
    table('STYLE', 1, () => put([0, 'STYLE'], [2, 'STANDARD'], [70, 0], [40, 0], [41, 1], [50, 0], [71, 0], [42, textHeight], [3, 'txt'], [4, '']))
    table('APPID', 1, () => put([0, 'APPID'], [2, 'ACAD'], [70, 0]))
  })

  section('BLOCKS', () =>
    ['$MODEL_SPACE', '$PAPER_SPACE'].forEach((name) => {
      put([0, 'BLOCK'], [8, '0'], [2, name], [70, 0], ...at(10, 0, 0, 0), [3, name], [1, ''])
      put([0, 'ENDBLK'], [8, '0'])
    })
  )

  section('ENTITIES', () => lines.push(...drawing.lines))
  put([0, 'EOF'])
  return `${lines.join('\r\n')}\r\n`
}

// ---------------------------------------------------------------------------------------------------------------------
// the plan's geometry, in metres on the plan (y down), before it is turned over into CAD's

// a room with anything that would break the geometry put right, or null for one with no size or place
function tidyRoom(room) {
  if (!isObject(room) || ![room.x, room.y, room.width, room.height].every(isNumber) || room.width <= 0 || room.height <= 0) return null
  const tidy = { ...room, rotation: isNumber(room.rotation) ? room.rotation : 0 }
  ;['doors', 'windows', 'pictures', 'furniture', 'interiorWalls', 'stairs', 'columns', 'beams'].forEach((key) => {
    if (tidy[key] !== undefined) tidy[key] = Array.isArray(tidy[key]) ? tidy[key].filter(isObject) : []
  })
  if (tidy.walls !== undefined && !isObject(tidy.walls)) delete tidy.walls
  if (tidy.columns !== undefined) tidy.columns = tidy.columns.filter((column) => isNumber(column.x) && isNumber(column.y))
  if (tidy.beams !== undefined) tidy.beams = tidy.beams.filter((beam) => [beam.x1, beam.y1, beam.x2, beam.y2].every(isNumber))
  if (tidy.loadBearing !== undefined && !isObject(tidy.loadBearing)) delete tidy.loadBearing
  if (tidy.wallHeights !== undefined && !isObject(tidy.wallHeights)) delete tidy.wallHeights
  if (tidy.shape === 'L' && !(isNumber(room.notchWidth) && isNumber(room.notchHeight))) tidy.shape = 'rect' // (an L with no notch is a rectangle)
  if (tidy.shape === 'quad' && room.corners && !['tl', 'tr', 'br', 'bl'].every((key) => isNumber(room.corners[key]?.x) && isNumber(room.corners[key]?.y))) delete tidy.corners
  return tidy
}

// which of a room's own walls are there, by key
const enabledWalls = (room) => room.walls ?? (room.shape === 'L' ? DEFAULT_L_WALLS : { top: true, bottom: true, left: true, right: true })

// the room's own walls as edges from `from` to `to` in metres from its top-left, each with the stretch its doors and windows are
// measured along (from `from`) and the way into the room: the same ones the 2D plan draws (see roomEdges in FloorPlanEditor)
function edgesOf(room) {
  const { width: w, height: h } = room
  if (room.shape === 'L') return getLEdges(w, h, room.notchWidth, room.notchHeight).map((edge) => ({ ...edge, inward: 1 }))
  if (room.shape === 'quad') return getQuadEdges(quadCornersOf(room)).map((edge) => ({ ...edge, inward: 1 }))
  return [
    { key: 'top', from: { x: 0, y: 0 }, to: { x: w, y: 0 }, inward: 1 },
    { key: 'bottom', from: { x: 0, y: h }, to: { x: w, y: h }, inward: -1 },
    { key: 'left', from: { x: 0, y: 0 }, to: { x: 0, y: h }, inward: -1 },
    { key: 'right', from: { x: w, y: 0 }, to: { x: w, y: h }, inward: 1 },
  ]
}

// the room's outline, in metres from its top-left
function outlineOf(room) {
  if (room.shape === 'L') return getLEdges(room.width, room.height, room.notchWidth, room.notchHeight).map((edge) => edge.from)
  if (room.shape === 'quad') return getQuadPolygon(quadCornersOf(room))
  return [{ x: 0, y: 0 }, { x: room.width, y: 0 }, { x: room.width, y: room.height }, { x: 0, y: room.height }]
}

// where a door's leaf hangs along its wall: its hinge, how long the leaf is, and the way the shut leaf runs from the hinge. The same
// hanging the 2D plan and the 3D view use (see planLeaf in FloorPlanEditor and leafPlacement in doorLeaf.js).
function leafOf(start, width, length, hinge, along) {
  const inset = hinge?.inset ?? 0
  const reach = Math.max(0, width - inset)
  if (hinge?.end) return { edge: Math.min(length, start + width) - inset, reach, shut: [-along[0], -along[1]] }
  return { edge: start + inset, reach, shut: along }
}

// the stretches of 0..length left when the `cuts` ([[from, to], …]) are taken out
function solidStretches(length, cuts) {
  const stretches = []
  let cursor = 0
  ;[...cuts]
    .sort((a, b) => a[0] - b[0])
    .forEach(([from, to]) => {
      if (from - cursor > 1e-6) stretches.push([cursor, Math.min(from, length)])
      cursor = Math.max(cursor, to)
    })
  if (length - cursor > 1e-6) stretches.push([cursor, length])
  return stretches
}

// Everything on the floor, in metres on the plan (y down): walls as polygons to be joined, window glass as segments, doors as
// { hinge, shut, open, reach }, outlines, furniture, stairs. Each kind is a list the writer turns into entities.
function floorGeometry(floor) {
  const hinges = doorHinges(floor)
  const geometry = { walls: [], windows: [], doors: [], outlines: [], furniture: [], stairs: [], columns: [], marked: [], beams: [], low: [] }

  floor.forEach((room) => {
    const toHouse = (p) => {
      const at = roomPointToHouse(room, p.x, p.y)
      return [at.x, at.y]
    }
    const turn = (x, y) => {
      const v = roomVectorToHouse(room, x, y)
      return [v.x, v.y]
    }
    geometry.outlines.push(outlineOf(room).map(toHouse))

    // the room's own walls
    const thickness = isNumber(room.wallThickness) ? room.wallThickness : WALL_THICKNESS
    const centre = isPlannable(room) ? 0 : thickness / 2 // (a wall not planned with its neighbours is built just inside the outline)
    const enabled = enabledWalls(room)
    const { defs } = getRoomWallLayout(room, floor)
    const openings = [...(room.doors ?? []), ...(room.windows ?? [])]
    const doors = withHinges(ownedDoors(room, floor), hinges)
    const windows = ownedWindows(room, floor)
    edgesOf(room)
      .filter((edge) => enabled[edge.key])
      .forEach((edge) => {
        const dx = edge.to.x - edge.from.x
        const dy = edge.to.y - edge.from.y
        const length = Math.hypot(dx, dy)
        if (length < 0.01) return
        const u = [dx / length, dy / length]
        const n = [-u[1] * edge.inward, u[0] * edge.inward] // into the room
        const at = (along, across) => ({ x: edge.from.x + u[0] * along + n[0] * across, y: edge.from.y + u[1] * along + n[1] * across })
        const def = defs.find((d) => d.key === edge.key)

        if (def) wallMasonryPolygons(room, def, openings.filter((o) => o.wall === edge.key)).forEach((polygon) => geometry.walls.push(polygon.map(toHouse)))

        // a window: its two faces and the glass between, across the gap
        windows
          .filter((win) => win.wall === edge.key)
          .forEach((win) => {
            const [from, to] = openingRange(length, win)
            const half = def ? halfAt(def, (from + to) / 2) : thickness / 2 // (the wall is as thick there as it is at the window)
            ;[-1, 0, 1].forEach((k) => geometry.windows.push([toHouse(at(from, centre + k * half)), toHouse(at(to, centre + k * half))]))
          })

        // a door: its leaf, opened square to the wall into the room (or out of it, when it is set to open that way), and its swing
        doors
          .filter((door) => door.wall === edge.key && !isDoorless(door))
          .forEach((door) => {
            const width = Math.min(door.width, length)
            const { edge: hingeAt, reach, shut } = leafOf(Math.max(0, door.offset * length - width / 2), width, length, door.hinge, u)
            if (!(reach > 1e-6)) return
            const swing = door.flip ? -1 : 1
            geometry.doors.push({ hinge: toHouse(at(hingeAt, centre)), shut: turn(shut[0], shut[1]), open: turn(n[0] * swing, n[1] * swing), reach })
          })
      })

    // interior walls: a strip of their thickness along the line from one end to the other, cut for doors and windows
    ;(room.interiorWalls ?? []).forEach((wall) => {
      if (![wall.x1, wall.y1, wall.x2, wall.y2].every(isNumber)) return
      const dx = wall.x2 - wall.x1
      const dy = wall.y2 - wall.y1
      const length = Math.hypot(dx, dy)
      if (length < 0.01) return
      const t = isNumber(wall.thickness) ? wall.thickness : 0.115
      const u = [dx / length, dy / length]
      const n = [-u[1], u[0]]
      const at = (along, across) => ({ x: wall.x1 + u[0] * along + n[0] * across, y: wall.y1 + u[1] * along + n[1] * across })
      const wallDoors = wall.doors ?? []
      const wallWindows = wall.windows ?? []
      solidStretches(length, [...wallDoors, ...wallWindows].map((o) => openingRange(length, o))).forEach(([from, to]) =>
        geometry.walls.push([at(from, -t / 2), at(to, -t / 2), at(to, t / 2), at(from, t / 2)].map(toHouse))
      )
      wallWindows.forEach((win) => {
        const [from, to] = openingRange(length, win)
        ;[-1, 0, 1].forEach((k) => geometry.windows.push([toHouse(at(from, (k * t) / 2)), toHouse(at(to, (k * t) / 2))]))
      })
      wallDoors
        .filter((door) => !isDoorless(door))
        .forEach((door) => {
          const width = Math.min(door.width, length)
          const { edge: hingeAt, reach, shut } = leafOf(Math.max(0, door.offset * length - width / 2), width, length, hinges[door.id], u)
          if (!(reach > 1e-6)) return
          const swing = door.flip ? -1 : 1
          geometry.doors.push({ hinge: toHouse(at(hingeAt, 0)), shut: turn(shut[0], shut[1]), open: turn(n[0] * swing, n[1] * swing), reach })
        })
    })

    // furniture: each piece's footprint, turned about its middle
    ;(room.furniture ?? []).forEach((item) => {
      if (![item.x, item.y, item.width, item.depth].every(isNumber)) return
      if (isFigure(item.type)) return // (people for scale are an aid for looking at the plan, not part of the building)
      const angle = (((isNumber(item.rotation) ? item.rotation : 0) % 360) * Math.PI) / 180
      const cx = item.x + item.width / 2
      const cy = item.y + item.depth / 2
      geometry.furniture.push(
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
          const lx = (sx * item.width) / 2
          const ly = (sy * item.depth) / 2
          return toHouse({ x: cx + lx * Math.cos(angle) - ly * Math.sin(angle), y: cy + lx * Math.sin(angle) + ly * Math.cos(angle) })
        })
      )
    })

    // columns: a square, or a circle for a round one
    ;(room.columns ?? []).forEach((column) => {
      const half = columnSize(column) / 2
      if (isRoundColumn(column)) geometry.columns.push({ at: toHouse({ x: column.x, y: column.y }), radius: half })
      else geometry.columns.push({ outline: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => toHouse({ x: column.x + sx * half, y: column.y + sy * half })) })
    })

    // walls marked load-bearing: a line along each (the room's own walls that are there, and the ones drawn inside it)
    edgesOf(room)
      .filter((edge) => enabledWalls(room)[edge.key] && room.loadBearing?.[edge.key] === true)
      .forEach((edge) => geometry.marked.push([toHouse(edge.from), toHouse(edge.to)]))
    ;(room.interiorWalls ?? []).forEach((wall) => {
      if (wall.loadBearing === true && [wall.x1, wall.y1, wall.x2, wall.y2].every(isNumber)) geometry.marked.push([toHouse({ x: wall.x1, y: wall.y1 }), toHouse({ x: wall.x2, y: wall.y2 })])
    })

    // beams: each as the band it covers seen from above, with its size to write on it
    ;(room.beams ?? []).forEach((beam) => {
      const [a, b] = [toHouse({ x: beam.x1, y: beam.y1 }), toHouse({ x: beam.x2, y: beam.y2 })]
      geometry.beams.push({ outline: beamCorners(beam).map(toHouse), middle: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], from: a, to: b, text: `Beam ${Math.round(beamWidth(beam) * 1000)} x ${Math.round(beamDepth(beam) * 1000)} mm` })
    })

    // walls set lower than the full height: a line along each, with its height
    edgesOf(room)
      .filter((edge) => enabledWalls(room)[edge.key] && isLowered(boundaryHeight(room, edge.key)))
      .forEach((edge) => geometry.low.push({ from: toHouse(edge.from), to: toHouse(edge.to), metres: boundaryHeight(room, edge.key) }))
    ;(room.interiorWalls ?? []).forEach((wall) => {
      if (isLowered(interiorHeight(wall)) && [wall.x1, wall.y1, wall.x2, wall.y2].every(isNumber)) geometry.low.push({ from: toHouse({ x: wall.x1, y: wall.y1 }), to: toHouse({ x: wall.x2, y: wall.y2 }), metres: interiorHeight(wall) })
    })

    // stairs: outline, the step lines, the way up and (for a spiral) its column
    ;(room.stairs ?? []).forEach((stair) => {
      try {
        const place = (p) => toHouse({ x: stair.x + p.x, y: stair.y + p.y })
        const column = stairColumn(stair)
        geometry.stairs.push({
          outline: stairOutline(stair).map(place),
          steps: stairTreadLines(stair).map(([x0, y0, x1, y1]) => [place({ x: x0, y: y0 }), place({ x: x1, y: y1 })]),
          path: stairPath(stair).map(place),
          column: column ? { at: place(column), radius: column.radius } : null,
        })
      } catch {
        // (a stair that cannot be worked out is left out; the rest of the plan is still made)
      }
    })
  })
  return geometry
}

// ---------------------------------------------------------------------------------------------------------------------
// the drawing

// -> { dxf, scale: N (the text is sized to print at 1:N), counts: { layer: how many entities }, widthMm, heightMm, floorName } or null when the
// floor has no rooms. `rooms` is every room of the house (the origin is the same for every floor, so floors line up in CAD); `level`
// is the floor to draw.
export function planDxf({ rooms, level = 0, unit = 'm', north = null, plot: plotInput = null, title = 'Floor plan' }) {
  const plot = cleanPlot(plotInput)
  const everyRoom = (Array.isArray(rooms) ? rooms : []).map(tidyRoom).filter(Boolean)
  const floor = roomsOnLevel(everyRoom, level)
  if (floor.length === 0) return null
  const shownIn = UNIT_OPTIONS.some((option) => option.key === unit) ? unit : 'm'

  const house = houseExtent(everyRoom)
  const here = houseExtent(floor)
  const framed = withPlotExtent(house, plot) // (the plot is part of the drawing, so the scale is chosen for it too)
  const scale = paperScale(framed.right - framed.left + MARGIN_METRES * 2, framed.bottom - framed.top + MARGIN_METRES * 2)
  const labelHeight = LABEL_MM * scale
  const dimHeight = DIM_MM * scale
  const noteHeight = NOTE_MM * scale

  // the plan's metres (y down) -> CAD's millimetres (y up), from the lower left corner of the house
  const cad = ([x, y]) => [(x - house.left) * MM_PER_METRE, (house.bottom - y) * MM_PER_METRE]
  const cadVector = ([x, y]) => [x, -y]
  const drawing = newDrawing()
  const geometry = floorGeometry(floor)

  // walls: joined into the outline of the masonry
  mergedOutlines(geometry.walls).forEach(({ points, closed }) => drawing.polyline('WALLS', points.map(cad), closed))
  geometry.outlines.forEach((outline) => drawing.polyline('ROOM-OUTLINES', outline.map(cad), true))
  geometry.windows.forEach(([a, b]) => drawing.line('WINDOWS', cad(a), cad(b)))
  geometry.doors.forEach(({ hinge, shut, open, reach }) => {
    const centre = cad(hinge)
    const closed = cadVector(shut)
    const swung = cadVector(open)
    drawing.line('DOORS', centre, [centre[0] + swung[0] * reach * MM_PER_METRE, centre[1] + swung[1] * reach * MM_PER_METRE])
    // the arc runs anticlockwise from one of the two directions to the other: the one the shut leaf lies in comes first when the open leaf is anticlockwise from it
    const shutAngle = (Math.atan2(closed[1], closed[0]) * 180) / Math.PI
    const openAngle = (Math.atan2(swung[1], swung[0]) * 180) / Math.PI
    const anticlockwise = closed[0] * swung[1] - closed[1] * swung[0] > 0
    const [from, to] = anticlockwise ? [shutAngle, openAngle] : [openAngle, shutAngle]
    drawing.arc('DOORS', centre, reach * MM_PER_METRE, (from + 360) % 360, (to + 360) % 360)
  })
  geometry.furniture.forEach((outline) => drawing.polyline('FURNITURE', outline.map(cad), true))
  geometry.columns.forEach(({ outline, at, radius }) => (outline ? drawing.polyline('COLUMNS', outline.map(cad), true) : drawing.circle('COLUMNS', cad(at), radius * MM_PER_METRE)))
  geometry.marked.forEach(([a, b]) => drawing.line('LOAD-BEARING', cad(a), cad(b)))
  // writing along a line, turned to run with it and never upside down
  const alongLine = (from, to) => {
    const angle = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
    return angle > 90 ? angle - 180 : angle <= -90 ? angle + 180 : angle
  }
  geometry.beams.forEach(({ outline, middle, from, to, text }) => {
    drawing.polyline('BEAMS', outline.map(cad), true)
    drawing.text('BEAMS', text, cad(middle), labelHeight * 0.7, { align: 'middle', turn: alongLine(cad(from), cad(to)) })
  })
  geometry.low.forEach(({ from, to, metres }) => {
    drawing.line('LOW-WALLS', cad(from), cad(to))
    const [x, y] = cad([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2])
    drawing.text('LOW-WALLS', `Low wall, ${Math.round(metres * MM_PER_METRE)} mm high`, [x, y], labelHeight * 0.7, { align: 'above', turn: alongLine(cad(from), cad(to)) })
  })
  geometry.stairs.forEach(({ outline, steps, path, column }) => {
    drawing.polyline('STAIRS', outline.map(cad), true)
    steps.forEach(([a, b]) => drawing.line('STAIRS', cad(a), cad(b)))
    if (column) drawing.circle('STAIRS', cad(column.at), column.radius * MM_PER_METRE)
    if (path.length >= 2) {
      drawing.polyline('STAIRS', path.map(cad), false)
      // an arrowhead at the top end of the way up
      const [tip, before] = [cad(path[path.length - 1]), cad(path[path.length - 2])]
      const heading = Math.atan2(tip[1] - before[1], tip[0] - before[0])
      const head = 0.3 * MM_PER_METRE
      ;[-1, 1].forEach((side) => drawing.line('STAIRS', tip, [tip[0] - Math.cos(heading + side * 0.45) * head, tip[1] - Math.sin(heading + side * 0.45) * head]))
    }
  })

  // each room's name, size and area, centred in it (lines stacked downwards)
  const metresView = { scale: 1, x: 0, y: 0, pixelRatio: 1, sceneScale: 1, padding: 0 } // (planAnnotations then gives house metres)
  planAnnotations(floor, metresView, shownIn).labels.forEach(({ x, y, lines }, i) => {
    const [cx, cy] = cad([x, y])
    // the writing shrinks (to just over half) for a room too small for it at full size, so it stays inside the room
    const box = roomExtent(floor[i])
    const widest = Math.max(...lines.map((line) => line.length))
    const fitted = Math.min(labelHeight, ((box.right - box.left) * MM_PER_METRE * 0.92) / (widest * 0.62), ((box.bottom - box.top) * MM_PER_METRE * 0.9) / (lines.length * 1.25))
    const height = Math.max(labelHeight * 0.55, fitted)
    lines.forEach((line, n) => drawing.text('ROOM-LABELS', line, [cx, cy + ((lines.length - 1) / 2 - n) * height * 1.25], height, { align: 'middle' }))
  })

  // the two overall dimensions: a line with a slash at each end and the size written beside it, outside the floor
  const [left, top] = cad([here.left, here.top])
  const [right, bottom] = cad([here.right, here.bottom])
  const gap = dimHeight * 4
  const reach = dimHeight * 0.5
  const slash = dimHeight * 0.4
  const dimension = (a, b, direction, text, turn) => {
    // `direction` is the unit vector from the floor out to the dimension line, `a` and `b` the two ends of the floor's side
    const lineA = [a[0] + direction[0] * gap, a[1] + direction[1] * gap]
    const lineB = [b[0] + direction[0] * gap, b[1] + direction[1] * gap]
    drawing.line('DIMENSIONS', lineA, lineB)
    ;[[a, lineA], [b, lineB]].forEach(([from, end]) => {
      drawing.line('DIMENSIONS', [from[0] + direction[0] * reach, from[1] + direction[1] * reach], [end[0] + direction[0] * reach, end[1] + direction[1] * reach])
      drawing.line('DIMENSIONS', [end[0] - slash, end[1] - slash], [end[0] + slash, end[1] + slash])
    })
    const middle = [(lineA[0] + lineB[0]) / 2 + direction[0] * dimHeight * 0.3, (lineA[1] + lineB[1]) / 2 + direction[1] * dimHeight * 0.3]
    drawing.text('DIMENSIONS', text, middle, dimHeight, { align: 'above', turn })
  }
  dimension([left, top], [right, top], [0, 1], formatLength(here.right - here.left, shownIn), 0)
  dimension([left, bottom], [left, top], [-1, 0], formatLength(here.bottom - here.top, shownIn), 90)

  // the plot: its boundary as one closed line, and its size written just above the top edge
  let lowest = bottom // (how far down the drawing goes, so the notes start below it)
  let plotRight = right // (how far right the plot goes, so the north arrow stays outside it)
  if (plot) {
    const edge = plotBox(plot)
    drawing.polyline('PLOT', [[edge.left, edge.top], [edge.right, edge.top], [edge.right, edge.bottom], [edge.left, edge.bottom]].map(cad), true)
    const [plotMiddle, plotTop] = cad([(edge.left + edge.right) / 2, edge.top])
    // (when the plot is tight round the house its top edge is inside the overall width dimension, so the writing goes above that)
    drawing.text('PLOT', plotLabelText(plot, shownIn), [plotMiddle, Math.max(plotTop + dimHeight * 1.8, top + gap + dimHeight * 2.4)], dimHeight, { align: 'middle' })
    lowest = Math.min(lowest, cad([edge.left, edge.bottom])[1])
    plotRight = cad([edge.right, edge.top])[0]
  }

  // north: the same arrow as on the plan, turned to north (clockwise from the top of the plan), at the top right
  if (north !== null && north !== undefined) {
    const radius = NORTH_ARROW_RADIUS_MM * scale
    const centre = [Math.max(right + gap + radius, plotRight + dimHeight * 2 + radius), top - radius]
    const radians = (north * Math.PI) / 180
    drawing.circle('NORTH', centre, radius)
    drawing.polyline(
      'NORTH',
      ARROW.map(([x, y]) => [centre[0] + radius * 0.8 * (x * Math.cos(radians) - y * Math.sin(radians)), centre[1] - radius * 0.8 * (x * Math.sin(radians) + y * Math.cos(radians))]),
      true
    )
    const letter = radius * 0.6 // (an upright N, just outside the ring on the side north is on)
    const reachTo = radius + letter * 0.9
    drawing.text('NORTH', 'N', [centre[0] + Math.sin(radians) * reachTo, centre[1] + Math.cos(radians) * reachTo - letter / 2], letter, { align: 'above' })
  }

  // the note under the plan: what the file is, its units and scale, and the small print
  const unitName = (UNIT_OPTIONS.find((option) => option.key === shownIn)?.label ?? shownIn).toLowerCase()
  const floorName = levelCount(everyRoom) > 1 ? levelName(level) : null
  const paragraphs = [
    { text: floorName ? `${title} - ${floorName}` : title, height: TITLE_MM * scale },
    { text: 'Drawn with HomeVision. Units: 1 drawing unit = 1 millimetre, at true scale (a 4 m room measures 4000).', height: noteHeight },
    { text: `The origin (0, 0) is the lower left corner of the house. The writing is sized to print at 1:${scale}. Sizes written on the plan are in ${unitName}.`, height: noteHeight },
    ...(plot ? [{ text: `The plot (layer PLOT, a dashed line) is ${plotLabelText(plot, shownIn).replace('Plot ', '')}, with its lower left corner ${Math.round((plot.x - house.left) * MM_PER_METRE)} mm across and ${Math.round((house.bottom - plot.y - plot.height) * MM_PER_METRE)} mm up from the origin.`, height: noteHeight }] : []),
    { text: north === null || north === undefined ? 'Which way is north was not set.' : `North: ${northText(north)}, measured clockwise from the top of the plan.`, height: noteHeight },
    { text: DISCLAIMER, height: noteHeight },
  ]
  let y = lowest - dimHeight * 3
  paragraphs.forEach(({ text, height }) =>
    wrapLines(dxfText(text), NOTE_WIDTH, (line) => line.length).forEach((line) => {
      drawing.text('NOTES', line, [left, y], height)
      y -= height * 1.6
    })
  )

  const dxf = dxfFile(drawing, { textHeight: labelHeight })
  return {
    dxf,
    scale,
    counts: drawing.counts,
    floorName,
  }
}

// a name for the file on disk: "My floor plan" -> "my-floor-plan.dxf", or with the floor when the house has more than one:
// "my-floor-plan-level-1.dxf"
export function planDxfName(name, floorName = null) {
  const slugOf = (text) => (text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  const parts = [slugOf(name) || 'floor-plan', floorName ? slugOf(floorName) : ''].filter(Boolean)
  return `${parts.join('-')}.dxf`
}

// hands the browser the floor as a DXF file -> { ok: true, name } or { ok: false, reason: 'empty' | 'failed' }
export function downloadPlanDxf({ name, rooms, level = 0, unit, north = null, plot = null }) {
  try {
    const title = (name ?? '').trim() || 'My floor plan'
    const made = planDxf({ rooms, level, unit, north, plot, title })
    if (!made) return { ok: false, reason: 'empty' }
    if (/NaN|Infinity/.test(made.dxf)) return { ok: false, reason: 'failed' }
    const blob = new Blob([made.dxf], { type: 'application/dxf' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = planDxfName(title, made.floorName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true, name: link.download }
  } catch {
    return { ok: false, reason: 'failed' }
  }
}
