import { create } from 'zustand'
import { DEFAULT_L_WALLS } from '../constants/lshape'
import { INITIAL_ROOMS, INITIAL_VIEW_CENTER } from '../constants/initialLayout'
import { buildTemplate, templatePlot } from '../constants/templates'
import { ROOM_KINDS, kindSize, uniqueRoomName } from '../constants/roomKinds'
import { defaultQuadCorners, quadCornersOf, rescaleQuadCorners } from '../constants/quad'
import { nextId } from '../utils/id'
import { newPartitionThickness, newRoomThickness, withPlanThickness, withRoomThickness } from '../utils/wallThickness'
import { placeMounted } from '../utils/furnitureMount'
import { groundRoom, holdPiece, isOutside, outsideSpot } from '../utils/furnitureOutside'
import { addedText, setPieces } from '../utils/furnitureSet'
import useToastStore from './useToastStore'
import { isPlainRect } from '../utils/roomAdjacency'
import { resyncSharedOpenings, updateSharedOpening, withSharedOpening, withoutOpening } from '../utils/sharedOpenings'
import { clearAutosave, readAutosave } from '../utils/autosave'
import { DEFAULT_LIGHT_TONE, isLightTone } from '../utils/lighting'
import { cleanNorth } from '../utils/planKey'
import { cleanCutHeight } from '../utils/cutaway'
import { cleanWallHeight, withBoundaryHeight } from '../utils/wallHeight'
import { MAX_BEAMS, MAX_COLUMNS, copyOfBeam, copyOfColumn, holdBeams, holdColumns, newBeam, newColumn, patchedBeam, patchedColumn, withBoundaryLoadBearing, withInteriorMark, withoutMark } from '../utils/structure'
import { normalizeHex, withNote } from '../utils/paintColours'
import { blankPlot, cleanPlot, samePlot } from '../utils/plot'
import { cleanBrief, sameBrief } from '../utils/brief'
import { tidyRooms } from '../utils/tidyRooms'
import { firstFloorWithRooms } from '../utils/planPart'
import { joinMessage, joinRooms as joinRoomsIn, splitMessage, splitRoom as splitRoomIn } from '../utils/roomSplitMerge'
import { clampStair, newStair } from '../utils/stairs'
import { SIDE_WORDS, newOutsideStair } from '../utils/stairsOutside'
import { findFreeSpot, newRoomSize } from '../utils/roomPlacement'
import { doorFields, windowFields } from '../constants/openings'
import { MAX_LEVELS, levelCount, levelOf, roomsOnLevel, sameLevel } from '../constants/levels'
import { FLOOR_MATERIAL_KEYS } from '../constants/floors'
import { cleanWallFinish } from '../constants/wallFinishes'
import { cleanPaintFinish } from '../constants/paintFinishes'
import { paintBoundary } from '../utils/wallFaces'
import { limitPapers, patchPaper, setPaper } from '../utils/wallPapers'
import { planCopy, planFlip } from '../utils/copyFlipPlan'
import { planAcrossFlip, rememberFlip } from './flipTrail'

// what you were working on when you last left (null the first time, or if nothing usable was kept)
const saved = readAutosave()

const DEFAULT_WALLS = { top: true, bottom: true, left: true, right: true }

const DUPLICATE_OFFSET = 0.3 // metres: how far a copy of a piece of furniture lands from the original
const CLEAR_SUB_SELECTION = { selectedInteriorWallId: null, selectedBoundaryWallKey: null, selectedFurnitureId: null }

// Rooms hold lists of things (doors, windows, pictures, furniture, interior walls), and interior
// walls hold lists of their own. These apply one change to the right room / wall / list.
const mapRoom = (rooms, roomId, fn) => rooms.map((room) => (room.id === roomId ? fn(room) : room))
const editList = (rooms, roomId, key, fn) => mapRoom(rooms, roomId, (room) => ({ ...room, [key]: fn(room[key] ?? []) }))
// applies fn to one interior wall (by roomId + wallId)
const mapWall = (rooms, roomId, wallId, fn) =>
  editList(rooms, roomId, 'interiorWalls', (walls) => walls.map((w) => (w.id === wallId ? fn(w) : w)))
const editWallList = (rooms, roomId, wallId, key, fn) =>
  mapWall(rooms, roomId, wallId, (w) => ({ ...w, [key]: fn(w[key] ?? []) }))

const append = (item) => (list) => [...list, item]
const patchItem = (id, updates) => (list) => list.map((item) => (item.id === id ? { ...item, ...updates } : item))
const dropItem = (id) => (list) => list.filter((item) => item.id !== id)

// a fresh door / window in the middle of its wall
// a new door or window: of a named preset (constants/openings.js) in the unit the plan is shown in, else the plain one
const newDoor = (preset, unit) => ({ id: nextId(), offset: 0.5, width: 0.9, ...doorFields(preset, unit) })
const newWindow = (preset, unit) => ({ id: nextId(), offset: 0.5, width: 1.2, height: 1.2, ...windowFields(preset, unit) })

// Doors, windows and pictures go on a wall that is either one of a room's boundary walls (named by its key, 'top'…) or an
// interior wall (named by its id), and are found again by their own id alone. A boundary wall's are kept in the room's own
// lists — a door or window on a wall two rooms share is one opening through both, see sharedOpenings.js — an interior wall
// keeps its own.
const SHARED_KINDS = ['doors', 'windows']
const interiorWallWith = (room, key, id) => (room?.interiorWalls ?? []).find((w) => (w[key] ?? []).some((i) => i.id === id))

function addToWall(rooms, roomId, wall, key, item) {
  const room = rooms.find((r) => r.id === roomId)
  if ((room?.interiorWalls ?? []).some((w) => w.id === wall)) return editWallList(rooms, roomId, wall, key, append(item))
  return SHARED_KINDS.includes(key) ? withSharedOpening(rooms, roomId, wall, key, item) : editList(rooms, roomId, key, append({ ...item, wall }))
}

function changeOnWall(rooms, roomId, key, id, updates) {
  const interior = interiorWallWith(rooms.find((r) => r.id === roomId), key, id)
  if (interior) return editWallList(rooms, roomId, interior.id, key, patchItem(id, updates))
  return SHARED_KINDS.includes(key) ? updateSharedOpening(rooms, roomId, key, id, updates) : editList(rooms, roomId, key, patchItem(id, updates))
}

// (the rooms as they were when the room has no such item)
function takeOffWall(rooms, roomId, key, id) {
  const room = rooms.find((r) => r.id === roomId)
  const interior = interiorWallWith(room, key, id)
  if (interior) return editWallList(rooms, roomId, interior.id, key, dropItem(id))
  if (!(room?.[key] ?? []).some((i) => i.id === id)) return rooms
  return SHARED_KINDS.includes(key) ? withoutOpening(rooms, key, id) : editList(rooms, roomId, key, dropItem(id))
}

const DEFAULT_PICTURE_WIDTH = 0.6 // meters
const DEFAULT_PICTURE_HEIGHT = 0.4 // meters
const DEFAULT_PICTURE_BOTTOM = 1.2 // meters off the floor to the frame's bottom edge

// a framed picture hung on a wall from an uploaded image
function createPicture(src) {
  return {
    id: nextId(),
    offset: 0.5,
    width: DEFAULT_PICTURE_WIDTH,
    height: DEFAULT_PICTURE_HEIGHT,
    bottom: DEFAULT_PICTURE_BOTTOM,
    src,
  }
}

// puts what `make(room)` gives (a new column or beam, or a copy of one; falsy for none) in the room's `key` list when it has fewer than `max`,
// and returns its id (null when nothing was added)
function addStructure(set, get, roomId, key, max, make) {
  const room = get().rooms.find((r) => r.id === roomId)
  const item = room && (room[key] ?? []).length < max ? make(room) : null
  if (!item) return null
  set((state) => ({ rooms: editList(state.rooms, roomId, key, append(item)) }))
  return item.id
}

// one change to the wallpapers; `change(rooms)` gives { ok, rooms, reason }. Returns { ok, reason }: nothing changes when it is not ok. Every change is a step of
// its own in undo, except typing a pattern size (it goes on changing it with each key), which joins the quick changes before it like any edit
const onlySize = (patch) => Object.keys(patch).length === 1 && 'size' in patch
function applyPaper(set, get, change, ownStep = true) {
  const { ok, rooms, reason } = change(get().rooms)
  if (ok && rooms !== get().rooms) (ownStep ? inOwnStep : (apply) => apply())(() => set({ rooms }))
  return ok ? { ok } : { ok, reason }
}

// takes one column or beam out of a room; the room has no such field at all once none is left
const removeStructure = (rooms, roomId, key, id) =>
  mapRoom(rooms, roomId, (room) => {
    const { [key]: _unused, ...rest } = room // eslint-disable-line no-unused-vars
    const left = (room[key] ?? []).filter((item) => item.id !== id)
    return left.length > 0 ? { ...rest, [key]: left } : rest
  })

const NEARBY_GAP_TOLERANCE = 0.6 // meters, max gap closed when a wall between rooms is removed

// finds a nearby (not touching) room across wallKey's gap, to pull flush when that wall is removed
function findNearbyRoomAcrossGap(rooms, room, wallKey) {
  if (!isPlainRect(room) || room.rotation) return null
  let nearest = null
  let bestGap = NEARBY_GAP_TOLERANCE
  rooms.forEach((r) => {
    if (r.id === room.id || !sameLevel(r, room) || !isPlainRect(r) || r.rotation) return
    // along: the axis the two walls run along (where they must overlap); across: the one the gap is measured on
    const [along, alongSize, across, acrossSize] = wallKey === 'right' || wallKey === 'left' ? ['y', 'height', 'x', 'width'] : ['x', 'width', 'y', 'height']
    const overlap = Math.min(room[along] + room[alongSize], r[along] + r[alongSize]) - Math.max(room[along], r[along])
    if (overlap <= 0) return
    const gap = wallKey === 'right' || wallKey === 'bottom' ? r[across] - (room[across] + room[acrossSize]) : room[across] - (r[across] + r[acrossSize])
    if (gap >= 0 && gap < bestGap) {
      bestGap = gap
      nearest = { room: r, gap }
    }
  })
  return nearest
}

// ---- undo / redo ----
// Every change to `rooms` (from any action) is recorded by the subscriber at the bottom of this
// file. Changes that arrive in a quick burst — dragging a room fires one per mouse move — count as a
// single step, so one undo reverses the whole drag. Selection, view and unit aren't part of history.
const HISTORY_LIMIT = 100
const HISTORY_GROUP_MS = 500
let past = []
let future = []
let lastChangeAt = 0
let travelling = false // true while undo/redo itself is swapping `rooms`, so it isn't recorded

// keeps the store's canUndo / canRedo flags (what the Undo and Redo buttons listen to) in step
function syncHistoryFlags() {
  const canUndo = past.length > 0
  const canRedo = future.length > 0
  const current = useHouseStore.getState()
  if (current.canUndo !== canUndo || current.canRedo !== canRedo) useHouseStore.setState({ canUndo, canRedo })
}

function clearHistory() {
  past = []
  future = []
  lastChangeAt = 0
  syncHistoryFlags()
}

// a room one floor lower (the ground floor is the absence of a level, as it always was)
function lowered(room) {
  const { level, ...rest } = room
  return level > 1 ? { ...rest, level: level - 1 } : rest
}

// the room without its lock (a locked room is `locked: true`; an unlocked one has no such key)
function withoutLock(room) {
  const rest = { ...room }
  delete rest.locked
  return rest
}

// a room's outline on a new floor: same place, shape, walls and colours, but empty (and with none of the columns, beams, load-bearing notes or
// wallpapers of the floor below: those are about that floor, and a wallpaper is a whole photo)
function outlineCopy(source, level) {
  const { columns: _columns, beams: _beams, loadBearing: _marked, wallPapers: _papers, ...rest } = withoutLock(source) // eslint-disable-line no-unused-vars
  return {
    ...rest,
    id: nextId(),
    level,
    walls: { ...source.walls },
    wallColors: { ...(source.wallColors ?? {}) },
    ...(source.corners ? { corners: Object.fromEntries(Object.entries(source.corners).map(([key, point]) => [key, { ...point }])) } : {}),
    doors: [],
    windows: [],
    pictures: [],
    interiorWalls: [],
    furniture: [],
    stairs: [], // stairs below it show up as an opening in its floor; they don't repeat on the new floor
  }
}

// a room's copy gets fresh ids all the way down — two doors sharing an id would be treated as one
// shared doorway and move together
function copyRoom(source) {
  const fresh = (list = []) => list.map((item) => ({ ...item, id: nextId() }))
  return {
    ...withoutLock(source), // (a copy is a new room to place, so it starts unlocked)
    id: nextId(),
    name: `${source.name} copy`,
    x: source.x + 1,
    y: source.y + 1,
    walls: { ...source.walls },
    wallColors: { ...(source.wallColors ?? {}) },
    ...(source.corners ? { corners: Object.fromEntries(Object.entries(source.corners).map(([key, point]) => [key, { ...point }])) } : {}),
    doors: fresh(source.doors),
    windows: fresh(source.windows),
    pictures: fresh(source.pictures),
    interiorWalls: (source.interiorWalls ?? []).map((wall) => ({
      ...wall,
      id: nextId(),
      doors: fresh(wall.doors),
      windows: fresh(wall.windows),
      pictures: fresh(wall.pictures),
    })),
    furniture: fresh(source.furniture),
    ...(source.stairs ? { stairs: fresh(source.stairs) } : {}),
    ...(source.columns ? { columns: fresh(source.columns) } : {}),
    ...(source.beams ? { beams: fresh(source.beams) } : {}),
  }
}

// shared by addRoom/addFloor: a new room of a tidy size, in free space on the floor being edited as near as
// possible to the middle of the view
function createRoom(state, namePrefix, { floorColor, walls, shape, size, name }) {
  const [width, height] = size ?? [newRoomSize(state.unit), newRoomSize(state.unit)]
  const level = state.activeLevel
  const spot = findFreeSpot(roomsOnLevel(state.rooms, level), width, height, state.viewCenter)
  return {
    id: nextId(),
    name: name ?? `${namePrefix} ${state.rooms.length + 1}`,
    x: spot.x,
    y: spot.y,
    width,
    height,
    shape,
    rotation: 0,
    ...(level ? { level } : {}),
    ...(shape === 'L' ? { notchWidth: width / 2, notchHeight: height / 2 } : {}),
    ...(shape === 'quad' ? { corners: defaultQuadCorners(width, height) } : {}),
    wallColor: '#ffffff',
    floorColor,
    walls,
    wallColors: {},
    ...newRoomThickness(state.rooms), // (walls as thick as the rest of the plan's, once those were set)
    doors: [],
    windows: [],
    pictures: [],
    interiorWalls: [],
    furniture: [],
  }
}

// makes `change` a step of its own: not folded into the edit before it, nor the edit after it (joining or splitting rooms is one undo)
function inOwnStep(change) {
  lastChangeAt = 0
  change()
  lastChangeAt = 0
}

// swaps in `rooms` from history without recording it, dropping any selection that no longer exists
function travelTo(set, get, rooms) {
  const { selectedRoomIds, rooms: current, plot, north } = get()
  const stillThere = selectedRoomIds.filter((id) => rooms.some((room) => room.id === id))
  travelling = true
  set({ rooms, ...planAcrossFlip(current, rooms, { plot, north }), activeLevel: Math.min(get().activeLevel, levelCount(rooms) - 1), selectedRoomIds: stillThere, selectedRoomId: stillThere.length === 1 ? stillThere[0] : null, ...CLEAR_SUB_SELECTION })
  travelling = false
  lastChangeAt = 0 // the next edit starts a new step rather than joining this one
}

// puts what planFlip or planCopy worked out in the store as one undo step (the selected wall or piece is let go: a flip puts walls on other sides)
// and answers { ok, message }. A flip of the whole plan is remembered so that undo also puts the plot and north back (see flipTrail.js).
function applyCopyFlip(plan, set, get) {
  if (plan.ok) {
    const before = get().rooms
    inOwnStep(() => set({ ...plan.patch, ...CLEAR_SUB_SELECTION }))
    if (plan.flipped) rememberFlip(before, plan.patch.rooms, plan.flipped)
  }
  return { ok: plan.ok, message: plan.message }
}

const useHouseStore = create((set, get) => ({
  rooms: saved?.rooms ?? INITIAL_ROOMS,
  canUndo: false, // whether there is a change to step back over / forward again
  canRedo: false,
  activeLevel: 0, // the floor being edited in 2D (and the one new rooms are added to)
  revealRoomId: null, // a room just added: the 2D view brings it into sight if it landed off-screen, then clears this
  layoutVersion: 0, // goes up whenever a whole new layout is put in place (opened, started over), so views can re-frame it

  selectedRoomId: null,
  selectedRoomIds: [], // multi-selected room ids in the 2D view (dragging any moves them all)
  selectedInteriorWallId: null,
  selectedBoundaryWallKey: null,
  selectedFurnitureId: null,
  activeView: '2d',
  walking: false, // set by the 3D view while someone walks through the house in first person: the phone's ⚙ button steps aside for the Run button
  darkMode: saved?.darkMode ?? false,
  lightTone: saved?.lightTone ?? DEFAULT_LIGHT_TONE, // colour of the light in 3D: 'neutral' | 'warm' | 'cold' (see utils/lighting.js)
  roomLabels: saved?.roomLabels ?? true, // write each room's name and size on the 2D plan
  dimensionLines: saved?.dimensionLines ?? false, // measure the house, and the walls of the selected rooms, on the 2D plan
  north: saved?.north ?? null, // which way north points: whole degrees clockwise from the top of the plan, or null until the person says (see utils/planKey.js)
  cutHeight: saved?.cutHeight ?? null, // how far the walls are lowered in the 3D view (dollhouse cutaway), in metres above each floor, or null for full walls (see utils/cutaway.js)
  plot: saved?.plot ?? null, // the land the house stands on: { x, y, width, height } in metres on the plan, or null until one is set (see utils/plot.js)
  brief: saved?.brief ?? null, // what the person wants from the home, written for their architect: { adults, mustHave, budget… }, or null until they write something (see utils/brief.js)
  unit: saved?.unit ?? 'ft', // display unit only, see utils/units.js UNIT_OPTIONS — geometry is always stored in meters (the starting plan is drawn in feet)
  viewCenter: INITIAL_VIEW_CENTER, // 2D viewport center; new rooms/floors spawn here

  toggleDarkMode: () => set((state) => ({ darkMode: !state.darkMode })),

  toggleRoomLabels: () => set((state) => ({ roomLabels: !state.roomLabels })),

  toggleDimensionLines: () => set((state) => ({ dimensionLines: !state.dimensionLines })),

  setNorth: (degrees) => set({ north: cleanNorth(degrees) }),

  setCutHeight: (metres) => set({ cutHeight: cleanCutHeight(metres) }),

  setPlot: (plot) =>
    set((state) => {
      const next = cleanPlot(plot)
      if (samePlot(next, state.plot)) return {} // (the same plot again changes nothing, so it is not "unsaved" and is not written to the browser again)
      return !state.plot && next ? { plot: next, layoutVersion: state.layoutVersion + 1 } : { plot: next } // (a first plot re-frames the plan and the 3D view round it; changing its size does not move the view)
    }),

  // the brief as typed (cleaned here); saying the same thing again leaves it as it was, so it does not count as a change
  setBrief: (value) =>
    set((state) => {
      const brief = cleanBrief(value)
      return sameBrief(state.brief, brief) ? {} : { brief }
    }),

  setLightTone: (tone) => {
    if (isLightTone(tone)) set({ lightTone: tone })
  },

  setUnit: (unit) => set({ unit }),

  setViewCenter: (x, y) => set({ viewCenter: { x, y } }),

  // selects one room, clears wall/furniture selection, resets multi-select to just this room
  selectRoom: (id) =>
    set((state) => {
      const room = state.rooms.find((r) => r.id === id)
      // picking a room (say, in 3D) brings its floor up in 2D
      return { selectedRoomId: id, selectedRoomIds: id ? [id] : [], ...CLEAR_SUB_SELECTION, ...(room ? { activeLevel: levelOf(room) } : {}) }
    }),

  // shift-click: add/remove a room from the multi-select set
  toggleRoomSelection: (id) =>
    set((state) => {
      const selectedRoomIds = state.selectedRoomIds.includes(id)
        ? state.selectedRoomIds.filter((rid) => rid !== id)
        : [...state.selectedRoomIds, id]
      return {
        selectedRoomIds,
        selectedRoomId: selectedRoomIds.length === 1 ? selectedRoomIds[0] : null,
        ...CLEAR_SUB_SELECTION,
      }
    }),

  // bulk-replace the multi-select set (e.g. after a marquee drag)
  setSelectedRoomIds: (ids) =>
    set({ selectedRoomIds: ids, selectedRoomId: ids.length === 1 ? ids[0] : null, ...CLEAR_SUB_SELECTION }),

  selectInteriorWall: (wallId) =>
    set({ selectedInteriorWallId: wallId, selectedBoundaryWallKey: null, selectedFurnitureId: null }),

  selectBoundaryWall: (wallKey) =>
    set({ selectedBoundaryWallKey: wallKey, selectedInteriorWallId: null, selectedFurnitureId: null }),

  selectFurniture: (id) =>
    set({ selectedFurnitureId: id, selectedInteriorWallId: null, selectedBoundaryWallKey: null }),

  setActiveView: (view) => set({ activeView: view }),
  setWalking: (walking) => set({ walking }),

  // replaces the whole house with a loaded design, resetting selection (and putting north, the 3D cut height the plot and the brief where that design had them)
  loadRooms: (rooms, north = null, cutHeight = null, plot = null, brief = null) => {
    set((state) => ({ rooms, north: cleanNorth(north), cutHeight: cleanCutHeight(cutHeight), plot: cleanPlot(plot), brief: cleanBrief(brief), activeLevel: firstFloorWithRooms(rooms), layoutVersion: state.layoutVersion + 1, selectedRoomId: null, selectedRoomIds: [], ...CLEAR_SUB_SELECTION }))
    clearHistory() // undoing past a freshly opened design would swap in the house you had before it
  },

  // an empty plot (with a plot boundary of the usual size round the middle of the view), forgetting the saved copy in this browser
  startBlank: () => {
    get().loadRooms([], null, null, blankPlot(get().unit, INITIAL_VIEW_CENTER))
    set({ viewCenter: INITIAL_VIEW_CENTER })
    clearAutosave()
  },

  // a ready-made home (see constants/templates.js) in place of the plan, forgetting the saved copy in this browser; false for a key nobody has
  startTemplate: (key) => {
    const rooms = buildTemplate(key)
    if (!rooms) return false
    get().loadRooms(rooms, null, null, templatePlot(key))
    set({ viewCenter: { x: Math.max(...rooms.map((r) => r.x + r.width)) / 2, y: Math.max(...rooms.map((r) => r.y + r.height)) / 2 } })
    clearAutosave()
    return true
  },

  // back to the sample layout, forgetting the saved copy in this browser
  startOver: () => {
    get().loadRooms(INITIAL_ROOMS)
    set({ viewCenter: INITIAL_VIEW_CENTER })
    clearAutosave()
  },

  // steps back / forward through changes to the rooms; returns whether anything changed
  undo: () => {
    if (past.length === 0) return false
    future.push(get().rooms)
    travelTo(set, get, past.pop())
    syncHistoryFlags()
    return true
  },

  redo: () => {
    if (future.length === 0) return false
    past.push(get().rooms)
    travelTo(set, get, future.pop())
    syncHistoryFlags()
    return true
  },

  // A key held down goes on repeating a change after a pause (the first repeat can be slower than the half second that folds one
  // edit into the step before it): this says the burst is still going, so the repeats stay in the step the first press began.
  keepStepOpen: () => {
    if (past.length > 0 && lastChangeAt > 0) lastChangeAt = Date.now()
  },

  // stairs: a flight in a room that climbs to the floor above (an opening is cut in that floor)
  addStairs: (roomId) =>
    set((state) => {
      const room = state.rooms.find((r) => r.id === roomId)
      if (!room) return {}
      return { rooms: editList(state.rooms, roomId, 'stairs', append(newStair(room, nextId()))) }
    }),

  // a stair standing outside the room, flush against its wall on `side` ('top' | 'right' | 'bottom' | 'left' of the plan). One undo step. Returns
  // { ok, message }: nothing is added (and the message says why, in plain words) when the wall has no free space or is not straight
  addStairsOutside: (roomId, side) => {
    const room = get().rooms.find((r) => r.id === roomId)
    if (!room) return { ok: false, message: 'Pick a room first.' }
    const stair = newOutsideStair(room, get().rooms, side, nextId())
    if ('why' in stair) return { ok: false, message: stair.why }
    set((state) => ({ rooms: editList(state.rooms, roomId, 'stairs', append(stair)) }))
    return { ok: true, message: `Added stairs outside ${room.name || 'this room'}, along its ${SIDE_WORDS[side]}.` }
  },

  updateStairs: (roomId, stairId, updates) =>
    set((state) => {
      const room = state.rooms.find((r) => r.id === roomId)
      if (!room) return {}
      return { rooms: editList(state.rooms, roomId, 'stairs', (list) => list.map((s) => (s.id === stairId ? clampStair(room, { ...s, ...updates }) : s))) }
    }),

  removeStairs: (roomId, stairId) => set((state) => ({ rooms: editList(state.rooms, roomId, 'stairs', dropItem(stairId)) })),

  // switches the floor being edited in 2D
  setActiveLevel: (level) =>
    set((state) => {
      const target = Math.max(0, Math.min(level, levelCount(state.rooms) - 1))
      return target === state.activeLevel ? {} : { activeLevel: target, selectedRoomId: null, selectedRoomIds: [], ...CLEAR_SUB_SELECTION }
    }),

  // adds a floor above the top one, starting from that floor's outline (walls and shape only — no
  // furniture, doors or windows, which rarely repeat from one floor to the next)
  addLevel: () =>
    set((state) => {
      const count = levelCount(state.rooms)
      if (count >= MAX_LEVELS) return {}
      const outline = roomsOnLevel(state.rooms, count - 1).map((room) => outlineCopy(room, count))
      if (outline.length === 0) return {}
      return { rooms: [...state.rooms, ...outline], activeLevel: count, selectedRoomId: null, selectedRoomIds: [], ...CLEAR_SUB_SELECTION }
    }),

  // takes a floor out, with all its rooms; the floors above come down one
  removeLevel: (level) =>
    set((state) => {
      if (levelCount(state.rooms) <= 1) return {}
      const rooms = state.rooms
        .filter((room) => levelOf(room) !== level)
        .map((room) => (levelOf(room) > level ? lowered(room) : room))
      return { rooms, activeLevel: Math.min(state.activeLevel, levelCount(rooms) - 1), selectedRoomId: null, selectedRoomIds: [], ...CLEAR_SUB_SELECTION }
    }),

  // nudges rooms that are a few centimetres off into line with their neighbours (see tidyRooms); shared
  // doorways follow the rooms they sit between. Returns how many rooms moved.
  tidyUp: () => {
    const { rooms, movedIds } = tidyRooms(get().rooms)
    if (movedIds.length === 0) return 0
    set(() => {
      let next = rooms
      movedIds.forEach((id) => {
        next = resyncSharedOpenings(next, next.find((r) => r.id === id))
      })
      return { rooms: next }
    })
    return movedIds.length
  },

  // joins room `otherId` into room `primaryId` (see utils/roomSplitMerge.js), in one undo step; the joined room is selected.
  // Returns { ok: true, message } or { ok: false, reason }: a join that cannot be done changes nothing
  joinRooms: (primaryId, otherId, name) => {
    const result = joinRoomsIn(get().rooms, primaryId, otherId, { name, unit: get().unit })
    if (!result.ok) return result
    inOwnStep(() => set({ rooms: result.rooms, activeLevel: levelOf(result.room), selectedRoomId: result.room.id, selectedRoomIds: [result.room.id], revealRoomId: result.room.id, ...CLEAR_SUB_SELECTION }))
    return { ...result, message: joinMessage(result) }
  },

  // splits a rectangle in two by a wall `at` metres from its top (axis 'across') or left (axis 'down'), in one undo step; the
  // first of the two rooms is selected. Same answer as joinRooms
  splitRoom: (roomId, { axis, at, name }) => {
    const result = splitRoomIn(get().rooms, roomId, { axis, at, name, unit: get().unit })
    if (!result.ok) return result
    inOwnStep(() => set({ rooms: result.rooms, selectedRoomId: result.first.id, selectedRoomIds: [result.first.id], revealRoomId: result.first.id, ...CLEAR_SUB_SELECTION }))
    return { ...result, message: splitMessage(result) }
  },

  // Flips the selected rooms, this floor or the whole plan ('selected', 'floor' or 'plan') left to right (axis 'x') or top to bottom ('y') about
  // the middle of those rooms, in one undo step. Flipping the whole plan flips its plot and north arrow too. A locked room is
  // refused with the reason (an L-shaped room is flipped as a quarter-turned L: see utils/lFlip.js). Returns { ok, message } (see utils/copyFlipPlan.js)
  flipSelection: (scope, axis) => applyCopyFlip(planFlip(get(), scope, axis), set, get),

  // Copies the selected rooms, this floor or the whole plan: `{ direction: 'right' | 'left' | 'up' | 'down', count: 1 to 20, gap (metres), mirror,
  // toLevel }`, as copyRooms.js says (toLevel: a floor number, with one past the top floor making a new floor). One undo step; the copies are selected.
  // Returns { ok, message }.
  copySelection: (scope, options) => applyCopyFlip(planCopy(get(), scope, options), set, get),

  // adds a copy of a room, offset a metre down-right, and selects it
  duplicateRoom: (id) =>
    set((state) => {
      const source = state.rooms.find((room) => room.id === id)
      if (!source) return {}
      const copy = copyRoom(source)
      return { rooms: limitPapers([...state.rooms, copy]), selectedRoomId: copy.id, selectedRoomIds: [copy.id], ...CLEAR_SUB_SELECTION }
    }),

  updateRoomColor: (id, type, color) =>
    set((state) => ({ rooms: mapRoom(state.rooms, id, (room) => ({ ...room, [type]: color })) })),

  // a new room (or open area) goes in free space and is selected, so it can be renamed or moved straight away
  addRoom: (shape = 'rect') =>
    set((state) => {
      const room = createRoom(state, 'Room', {
        floorColor: '#d4c5a9',
        walls: shape === 'L' ? { ...DEFAULT_L_WALLS } : { ...DEFAULT_WALLS },
        shape,
      })
      return { rooms: [...state.rooms, room], selectedRoomId: room.id, selectedRoomIds: [room.id], revealRoomId: room.id, ...CLEAR_SUB_SELECTION }
    }),

  // a room of a familiar kind (living room, bedroom, kitchen, toilet): named and sized the way people expect, in free space
  addRoomOfKind: (key) =>
    set((state) => {
      const kind = ROOM_KINDS.find((k) => k.key === key)
      if (!kind) return {}
      const room = createRoom(state, 'Room', {
        floorColor: '#d4c5a9',
        walls: { ...DEFAULT_WALLS },
        shape: 'rect',
        size: kindSize(kind, state.unit),
        name: uniqueRoomName(kind.name, state.rooms),
      })
      return { rooms: [...state.rooms, room], selectedRoomId: room.id, selectedRoomIds: [room.id], revealRoomId: room.id, ...CLEAR_SUB_SELECTION }
    }),

  addFloor: () =>
    set((state) => {
      const room = createRoom(state, 'Floor', {
        floorColor: '#e2d6c1',
        walls: { top: false, bottom: false, left: false, right: false },
        shape: 'rect',
      })
      return { rooms: [...state.rooms, room], selectedRoomId: room.id, selectedRoomIds: [room.id], revealRoomId: room.id, ...CLEAR_SUB_SELECTION }
    }),

  removeRoom: (id) =>
    set((state) => {
      const rooms = state.rooms.filter((room) => room.id !== id)
      const wallStillExists = rooms.some((room) =>
        (room.interiorWalls ?? []).some((w) => w.id === state.selectedInteriorWallId)
      )
      const furnitureStillExists = rooms.some((room) =>
        (room.furniture ?? []).some((f) => f.id === state.selectedFurnitureId)
      )
      return {
        rooms,
        activeLevel: Math.min(state.activeLevel, levelCount(rooms) - 1),
        selectedRoomId: state.selectedRoomId === id ? null : state.selectedRoomId,
        selectedRoomIds: state.selectedRoomIds.filter((rid) => rid !== id),
        selectedInteriorWallId: wallStillExists ? state.selectedInteriorWallId : null,
        selectedBoundaryWallKey: state.selectedRoomId === id ? null : state.selectedBoundaryWallKey,
        selectedFurnitureId: furnitureStillExists ? state.selectedFurnitureId : null,
      }
    }),

  updateRoom: (id, updates) =>
    set((state) => {
      const rooms = state.rooms.map((room) => {
        if (room.id !== id) return room
        const merged = { ...room, ...updates }
        // resizing a quad's bounding box rescales its corners proportionally so the skew carries over
        if (room.shape === 'quad' && ('width' in updates || 'height' in updates)) {
          merged.corners = rescaleQuadCorners(quadCornersOf(room), room.width, room.height, merged.width, merged.height)
        }
        // a smaller room must not leave its stairs sticking out through the wall
        if (merged.stairs?.length && ('width' in updates || 'height' in updates)) {
          merged.stairs = merged.stairs.map((stair) => clampStair(merged, stair))
        }
        // and its columns must stay inside it
        if (merged.columns?.length && ('width' in updates || 'height' in updates)) merged.columns = holdColumns(merged)
        // and so must its beams (one squeezed to nothing goes, and the field with them when none is left)
        if (merged.beams?.length && ('width' in updates || 'height' in updates)) {
          const beams = holdBeams(merged)
          if (beams.length > 0) merged.beams = beams
          else delete merged.beams
        }
        return merged
      })
      const geometryChanged = ['x', 'y', 'width', 'height', 'notchWidth', 'notchHeight', 'rotation'].some(
        (key) => key in updates
      )
      if (!geometryChanged) return { rooms }
      const movedRoom = rooms.find((r) => r.id === id)
      return { rooms: resyncSharedOpenings(rooms, movedRoom) }
    }),

  // how thick the walls are: every room's outside walls (`outer`) and/or every inner wall, between rooms and inside them (`inner`), in
  // metres; one left out stays as it was. One step in undo; nothing happens (and no step) when the walls are that thick already.
  setWallThickness: (thickness) =>
    set((state) => {
      const rooms = withPlanThickness(state.rooms, thickness)
      return rooms.every((room, i) => room === state.rooms[i]) ? {} : { rooms }
    }),

  // all of one room's walls, outside and shared with a neighbour, `meters` thick
  setRoomWallThickness: (id, meters) =>
    set((state) => {
      const rooms = mapRoom(state.rooms, id, (room) => withRoomThickness(room, meters))
      return rooms.every((room, i) => room === state.rooms[i]) ? {} : { rooms }
    }),

  // sets one corner of a quad room, reshaping it into a rhombus/trapezoid/kite/parallelogram/any irregular quad
  updateQuadCorner: (roomId, cornerKey, point) =>
    set((state) => ({
      rooms: mapRoom(state.rooms, roomId, (room) => ({ ...room, corners: { ...quadCornersOf(room), [cornerKey]: point } })),
    })),

  // snaps a quad room's corners back to a plain rectangle
  resetQuadShape: (roomId) =>
    set((state) => ({
      rooms: mapRoom(state.rooms, roomId, (room) => ({ ...room, corners: defaultQuadCorners(room.width, room.height) })),
    })),

  // batched x/y move for dragging a multi-selected group together (a locked room stays where it is)
  moveRoomsTo: (positions) =>
    set((state) => {
      const byId = new Map(positions.map((p) => [p.id, p]))
      const moves = (room) => byId.has(room.id) && !room.locked
      let rooms = state.rooms.map((room) => (moves(room) ? { ...room, x: byId.get(room.id).x, y: byId.get(room.id).y } : room))
      positions.forEach(({ id }) => {
        const moved = rooms.find((r) => r.id === id)
        if (moved && !moved.locked) rooms = resyncSharedOpenings(rooms, moved)
      })
      return { rooms }
    }),

  // locks a room against being moved, resized or turned by dragging, or unlocks it (an unlocked room has no `locked` key at all)
  setRoomLocked: (id, locked) =>
    set((state) => ({
      rooms: mapRoom(state.rooms, id, (room) => {
        if (locked) return room.locked === true ? room : { ...room, locked: true }
        return room.locked ? withoutLock(room) : room
      }),
    })),

  toggleWall: (roomId, wallKey) =>
    set((state) => {
      const originalRoom = state.rooms.find((r) => r.id === roomId)
      if (!originalRoom) return {}
      const wallNowPresent = !originalRoom.walls[wallKey]

      let rooms = state.rooms.map((room) => {
        if (room.id !== roomId) return room
        return {
          ...(wallNowPresent ? room : withoutMark(room, wallKey)), // (a wall taken away is no longer marked load-bearing)
          walls: { ...room.walls, [wallKey]: wallNowPresent },
          doors: wallNowPresent ? room.doors : room.doors.filter((d) => d.wall !== wallKey),
          windows: wallNowPresent ? room.windows : room.windows.filter((w) => w.wall !== wallKey),
        }
      })

      // closing a gap: pull this room flush against its neighbor when the wall is removed
      if (!wallNowPresent) {
        const nearby = findNearbyRoomAcrossGap(rooms, originalRoom, wallKey)
        if (nearby && nearby.gap > 0) {
          const dx = wallKey === 'right' ? nearby.gap : wallKey === 'left' ? -nearby.gap : 0
          const dy = wallKey === 'bottom' ? nearby.gap : wallKey === 'top' ? -nearby.gap : 0
          rooms = rooms.map((r) =>
            r.id === roomId
              ? { ...r, x: Math.round((r.x + dx) * 10) / 10, y: Math.round((r.y + dy) * 10) / 10 }
              : r
          )
          rooms = resyncSharedOpenings(rooms, rooms.find((r) => r.id === roomId))
        }
      }

      return {
        rooms,
        selectedBoundaryWallKey:
          state.selectedBoundaryWallKey === wallKey && state.selectedRoomId === roomId
            ? null
            : state.selectedBoundaryWallKey,
      }
    }),

  // one of a room's own walls painted: the inside (the default), the outside or both. The other face is left as it was.
  updateWallColor: (roomId, wallKey, color, face = 'inside') =>
    set((state) => ({ rooms: mapRoom(state.rooms, roomId, (room) => ({ ...room, ...paintBoundary(room, wallKey, face, color) })) })),

  // a name and a code for a colour ("Warm beige", "7841"), kept with the room and shown next to the colour (see utils/paintColours.js); the colour
  // itself is not touched. A note with nothing written takes the note away.
  setColourNote: (roomId, hex, note) => set((state) => ({ rooms: mapRoom(state.rooms, roomId, (room) => withNote(room, hex, note)) })),

  // a colour used for the same part of other rooms too: `slot` is 'wallColor', 'floorColor' or 'exteriorColor', and the colour's note (if it
  // has one) goes with it. Walls that have a colour of their own keep it.
  copyColourToRooms: (roomIds, slot, hex, note = null) => {
    const colour = normalizeHex(hex)
    if (!colour || !['wallColor', 'floorColor', 'exteriorColor'].includes(slot)) return
    set((state) => ({
      rooms: state.rooms.map((room) => {
        if (!roomIds.includes(room.id)) return room
        const painted = { ...room, [slot]: colour }
        return note ? withNote(painted, colour, note) : painted
      }),
    }))
  },

  // a named floor finish (see constants/materials.js) put on the floor of these rooms: its pattern, its colour, and its name written next to the colour
  applyFloorFinish: (roomIds, finish) => {
    const colour = normalizeHex(finish?.colour)
    if (!colour || !FLOOR_MATERIAL_KEYS.includes(finish.material)) return
    set((state) => ({
      rooms: state.rooms.map((room) => (roomIds.includes(room.id) ? withNote({ ...room, floorMaterial: finish.material, floorColor: colour }, colour, { name: finish.name }) : room)),
    }))
  },

  // a wall finish (see constants/wallFinishes.js) put on these rooms' walls, on the `side` that looks into the room ('inside', which is also every face of a
  // wall drawn inside the room) or out of it ('outside'). A key we do not have, or null, is plain paint, which is not written down: the room has no field then.
  // The wall colour is not touched: it tints the pattern. A finish takes the place of a paint finish (glossy, sand...) on that side, so a side has one or the other.
  applyWallFinish: (roomIds, side, key) => {
    const [field, paintField] = side === 'outside' ? ['outerFinish', 'outerPaint'] : ['wallFinish', 'wallPaint']
    const kept = cleanWallFinish(key)
    set((state) => ({
      rooms: state.rooms.map((room) => {
        if (!roomIds.includes(room.id)) return room
        const { [field]: _unused, ...rest } = room // eslint-disable-line no-unused-vars
        if (!kept) return rest
        const { [paintField]: _paint, ...unpainted } = rest // eslint-disable-line no-unused-vars
        return { ...unpainted, [field]: kept }
      }),
    }))
  },

  // a paint finish (see constants/paintFinishes.js: satin, glossy, metallic, velvet, sand, orange peel, stipple) put on the same sides, in the same way. Matt
  // (null, or a key we do not have) is the usual paint and is not written down. It takes the place of a wall finish (brick, tiles...) on that side, as paint.
  applyPaintFinish: (roomIds, side, key) => {
    const [field, finishField] = side === 'outside' ? ['outerPaint', 'outerFinish'] : ['wallPaint', 'wallFinish']
    const kept = cleanPaintFinish(key)
    set((state) => ({
      rooms: state.rooms.map((room) => {
        if (!roomIds.includes(room.id)) return room
        const { [field]: _unused, [finishField]: _finish, ...rest } = room // eslint-disable-line no-unused-vars
        return kept ? { ...rest, [field]: kept } : rest
      }),
    }))
  },

  // how high one of a room's own walls is, in metres (null, or as high as the walls usually are, puts it back to the full height). A wall two
  // rooms share is one wall, so it is set in both (see wallHeight.js)
  setWallHeight: (roomId, wallKey, metres) => set((state) => ({ rooms: withBoundaryHeight(state.rooms, roomId, wallKey, metres).rooms })),

  // the same for a wall drawn inside a room
  setInteriorWallHeight: (roomId, wallId, metres) =>
    set((state) => ({
      rooms: mapWall(state.rooms, roomId, wallId, (wall) => {
        const { height: _unused, ...rest } = wall // eslint-disable-line no-unused-vars
        const kept = cleanWallHeight(metres)
        return kept === null ? rest : { ...rest, height: kept }
      }),
    })),

  // marks one of a room's own walls as load-bearing, or takes the mark off (see structure.js). A wall two rooms share is one wall, so it is marked in both
  setWallLoadBearing: (roomId, wallKey, on) => set((state) => ({ rooms: withBoundaryLoadBearing(state.rooms, roomId, wallKey, on === true).rooms })),

  // the same for a wall drawn inside a room
  setInteriorLoadBearing: (roomId, wallId, on) => set((state) => ({ rooms: mapWall(state.rooms, roomId, wallId, (wall) => withInteriorMark(wall, on === true)) })),

  // columns, kept with the room they stand in (see structure.js). addColumn puts one of `size` metres at a free spot and returns its id (null for no such
  // room, or a room that already has as many as there can be)
  addColumn: (roomId, size) => addStructure(set, get, roomId, 'columns', MAX_COLUMNS, (room) => newColumn(room, size)),

  updateColumn: (roomId, columnId, patch) =>
    set((state) => {
      const room = state.rooms.find((r) => r.id === roomId)
      return room ? { rooms: editList(state.rooms, roomId, 'columns', (list) => list.map((column) => (column.id === columnId ? patchedColumn(room, column, patch) : column))) } : {}
    }),

  // a copy a little way along from the column, selected by whoever called (returns its id, or null)
  duplicateColumn: (roomId, columnId) =>
    addStructure(set, get, roomId, 'columns', MAX_COLUMNS, (room) => {
      const original = room.columns?.find((column) => column.id === columnId)
      return original && copyOfColumn(room, original)
    }),

  // takes a column out; the room has no `columns` field at all when it has none
  removeColumn: (roomId, columnId) => set((state) => ({ rooms: removeStructure(state.rooms, roomId, 'columns', columnId) })),

  // beams, kept with the room they are in (see structure.js). addBeam puts one of `size` ({ width, depth }) across the room and returns its id (null for no
  // such room, or a room that already has as many as there can be)
  addBeam: (roomId, size) => addStructure(set, get, roomId, 'beams', MAX_BEAMS, (room) => newBeam(room, size)),

  // puts a change in a beam's ends or section; returns false when it was left alone because it would leave the beam too short
  updateBeam: (roomId, beamId, patch) => {
    const room = get().rooms.find((r) => r.id === roomId)
    const beam = room?.beams?.find((b) => b.id === beamId)
    if (!beam) return false
    const next = patchedBeam(room, beam, patch)
    if (next === beam) return false
    set((state) => ({ rooms: editList(state.rooms, roomId, 'beams', (list) => list.map((b) => (b.id === beamId ? next : b))) }))
    return true
  },

  // a copy to one side of the beam, selected by whoever called (returns its id, or null)
  duplicateBeam: (roomId, beamId) =>
    addStructure(set, get, roomId, 'beams', MAX_BEAMS, (room) => {
      const original = room.beams?.find((beam) => beam.id === beamId)
      return original && copyOfBeam(room, original)
    }),

  // takes a beam out; the room has no `beams` field at all when it has none
  removeBeam: (roomId, beamId) => set((state) => ({ rooms: removeStructure(state.rooms, roomId, 'beams', beamId) })),

  // doors, windows and pictures: `wall` is a boundary wall's key or an interior wall's id (see addToWall). A door or window on
  // a wall two rooms share is one opening through both halves of it, added, changed and removed together
  addDoor: (roomId, wall, preset) => set((state) => ({ rooms: addToWall(state.rooms, roomId, wall, 'doors', newDoor(preset, state.unit)) })),
  updateDoor: (roomId, doorId, updates) => set((state) => ({ rooms: changeOnWall(state.rooms, roomId, 'doors', doorId, updates) })),
  removeDoor: (roomId, doorId) => set((state) => ({ rooms: takeOffWall(state.rooms, roomId, 'doors', doorId) })),

  addWindow: (roomId, wall, preset) => set((state) => ({ rooms: addToWall(state.rooms, roomId, wall, 'windows', newWindow(preset, state.unit)) })),
  updateWindow: (roomId, windowId, updates) => set((state) => ({ rooms: changeOnWall(state.rooms, roomId, 'windows', windowId, updates) })),
  removeWindow: (roomId, windowId) => set((state) => ({ rooms: takeOffWall(state.rooms, roomId, 'windows', windowId) })),

  // hangs an uploaded image on a wall as a framed picture
  addPicture: (roomId, wall, src) => set((state) => ({ rooms: addToWall(state.rooms, roomId, wall, 'pictures', createPicture(src)) })),
  updatePicture: (roomId, pictureId, updates) => set((state) => ({ rooms: changeOnWall(state.rooms, roomId, 'pictures', pictureId, updates) })),
  removePicture: (roomId, pictureId) => set((state) => ({ rooms: takeOffWall(state.rooms, roomId, 'pictures', pictureId) })),

  // a wallpaper (a photo over a whole face of a wall: see utils/wallPapers.js). `wall` is a boundary wall's key or an interior wall's id, `faces` the sides it
  // covers ('inside' / 'outside' for a room's own wall, 'front' / 'back' for one inside a room). Each is ONE step in undo. They return { ok, reason }: not
  // ok when a plan would hold more wallpapers than it may (reason 'limit') or there is no such wall or face (reason 'none'); the plan is then left as it was
  setWallPaper: (roomId, wall, faces, paper) => applyPaper(set, get, (rooms) => setPaper(rooms, roomId, wall, faces, paper)),
  updateWallPaper: (roomId, wall, faces, patch) => applyPaper(set, get, (rooms) => patchPaper(rooms, roomId, wall, faces, patch), !onlySize(patch)),
  removeWallPaper: (roomId, wall, faces) => applyPaper(set, get, (rooms) => setPaper(rooms, roomId, wall, faces, null)),

  addInteriorWall: (roomId) =>
    set((state) => ({
      rooms: mapRoom(state.rooms, roomId, (room) => ({
        ...room,
        interiorWalls: [
          ...room.interiorWalls,
          {
            id: nextId(),
            x1: room.width * 0.25,
            y1: room.height / 2,
            x2: room.width * 0.75,
            y2: room.height / 2,
            thickness: newPartitionThickness(room),
            doors: [],
            windows: [],
            pictures: [],
          },
        ],
      })),
    })),

  updateInteriorWall: (roomId, wallId, updates) =>
    set((state) => ({ rooms: mapWall(state.rooms, roomId, wallId, (w) => ({ ...w, ...updates })) })),

  removeInteriorWall: (roomId, wallId) =>
    set((state) => ({
      rooms: editList(state.rooms, roomId, 'interiorWalls', dropItem(wallId)),
      selectedInteriorWallId: state.selectedInteriorWallId === wallId ? null : state.selectedInteriorWallId,
    })),

  // drops a furniture preset in the room — centered by default, or centered on `at` (room-local
  // meters, clamped inside the room) when given, e.g. where the floor was double-clicked in 3D
  addFurniture: (roomId, preset, at) => {
    const { rooms, plot, activeView } = get()
    const target = rooms.find((room) => room.id === roomId)
    if (target && isOutside(preset.type)) {
      // a car, tree or gate stands outside, on the ground: it is kept with a ground-floor room and put in a row just below the house
      // (wherever a 3D double-click was; the 2D plan is re-framed so that it is in sight)
      const owner = groundRoom(rooms, target) ?? target
      const { type, label, width, depth, height, color } = preset
      const spot = outsideSpot(rooms, owner, { width, depth }, plot)
      set((state) => ({
        rooms: editList(state.rooms, owner.id, 'furniture', append({ id: nextId(), type, label, x: spot.x, y: spot.y, width, depth, height, color, rotation: spot.rotation })),
        ...(activeView === '2d' ? { layoutVersion: state.layoutVersion + 1 } : {}),
      }))
      useToastStore.getState().show(
        owner.id === target.id ? `${label} put just outside the house. Drag it where you want it.` : `${label} stands on the ground, so it was put on the ground floor, just outside the house. Switch to the ground floor to see it.`
      )
      return
    }
    set((state) => ({
      rooms: state.rooms.map((room) => {
        if (room.id !== roomId) return room
        const { type, label, width, depth, height, color } = preset
        const x = at
          ? Math.min(Math.max(0, at.x - width / 2), Math.max(0, room.width - width))
          : Math.max(0, (room.width - width) / 2)
        const y = at
          ? Math.min(Math.max(0, at.y - depth / 2), Math.max(0, room.height - depth))
          : Math.max(0, (room.height - depth) / 2)
        // (a piece fixed to a wall goes flush against one, back to it; everything else lands where it was going)
        const spot = placeMounted(type, room, { x, y }, { width, depth }, at)
        return {
          ...room,
          furniture: [
            ...(room.furniture ?? []),
            { id: nextId(), type, label, x: spot.x, y: spot.y, width, depth, height, color, rotation: spot.rotation },
          ],
        }
      }),
    }))
  },

  // puts a whole set of furniture (from utils/autoFurnish.js) in a room as ONE step in undo, and says so. A locked room, a room that is not
  // there, and pieces that are not ones a set may hold are left alone. Returns { ok, added }
  addFurnitureSet: (roomId, pieces) => {
    const room = get().rooms.find((r) => r.id === roomId)
    const fresh = room && room.locked !== true ? setPieces(pieces) : []
    if (fresh.length === 0) return { ok: false, added: 0 }
    inOwnStep(() => set((state) => ({ rooms: editList(state.rooms, roomId, 'furniture', (list) => [...list, ...fresh.map((piece) => ({ ...piece, id: nextId() }))]) })))
    useToastStore.getState().show(addedText(fresh.length))
    return { ok: true, added: fresh.length }
  },

  // a copy of a piece of furniture a hand's width along, so it does not hide the original (the other way when the
  // original is at the room's far edge), kept inside the room, and selected; returns the copy's id (null if there is no such piece)
  duplicateFurniture: (roomId, furnitureId) => {
    let copyId = null
    set((state) => ({
      rooms: state.rooms.map((room) => {
        const original = room.id === roomId ? (room.furniture ?? []).find((f) => f.id === furnitureId) : null
        if (!original) return room
        const nudged = (at, size, extent) => {
          const forward = Math.min(Math.max(0, at + DUPLICATE_OFFSET), Math.max(0, extent - size))
          return forward !== at ? forward : Math.max(0, at - DUPLICATE_OFFSET)
        }
        copyId = nextId()
        // (an outside piece is not held in the room, so its copy simply lands a hand's width along)
        const copy = isOutside(original.type)
          ? { ...original, id: copyId, ...holdPiece(original.type, room, original.x + DUPLICATE_OFFSET, original.y + DUPLICATE_OFFSET, original.width, original.depth) }
          : { ...original, id: copyId, x: nudged(original.x, original.width, room.width), y: nudged(original.y, original.depth, room.height) }
        return { ...room, furniture: [...room.furniture, copy] }
      }),
      ...(copyId ? { selectedFurnitureId: copyId, selectedInteriorWallId: null, selectedBoundaryWallKey: null } : {}),
    }))
    return copyId
  },

  updateFurniture: (roomId, furnitureId, updates) =>
    set((state) => ({ rooms: editList(state.rooms, roomId, 'furniture', patchItem(furnitureId, updates)) })),

  removeFurniture: (roomId, furnitureId) =>
    set((state) => ({
      rooms: editList(state.rooms, roomId, 'furniture', dropItem(furnitureId)),
      selectedFurnitureId: state.selectedFurnitureId === furnitureId ? null : state.selectedFurnitureId,
    })),
}))

useHouseStore.subscribe((state, previous) => {
  if (travelling || state.rooms === previous.rooms) return
  const now = Date.now()
  if (past.length === 0 || now - lastChangeAt > HISTORY_GROUP_MS) {
    past.push(previous.rooms)
    if (past.length > HISTORY_LIMIT) past.shift()
  }
  lastChangeAt = now
  future = [] // a new edit replaces whatever redo would have brought back
  syncHistoryFlags()
})

export default useHouseStore
