import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, Grid } from '@react-three/drei'
import { HexColorPicker } from 'react-colorful'
import { useShallow } from 'zustand/react/shallow'
import Room3D from './Room3D'
import FirstPersonControls from './FirstPersonControls'
import { DoorStates, WalkerPresence } from './walkerPresence'
import OptionalEnvironment from './OptionalEnvironment'
import WalkOverlay from './WalkOverlay'
import useHouseStore from '../../store/useHouseStore'
import { getColors, radius } from '../../theme'
import { eventClientXY } from '../../utils/pointerPosition'
import DimensionInput from '../ui/DimensionInput'
import FurnitureCatalog from '../ui/FurnitureCatalog'
import { INTERIOR_WALL_THICKNESS, MAX_WALL_THICKNESS, MIN_WALL_THICKNESS, WALL_THICKNESS } from '../../utils/wallGeometry'
import { FURNITURE_PRESETS } from '../../constants/furniture'
import { buildLevelSegments, doorSpots, getSpawnPoint, getSpawnYaw } from '../../utils/walkGeometry'
import { allStairs } from '../../utils/stairs'
import { fitCameraToBox } from '../../utils/cameraFit'
import { SLAB_THICKNESS, STOREY_HEIGHT, levelCount, levelName, levelOf, roomsOnLevel } from '../../constants/levels'
import { resizeImageFile } from '../../utils/imageResize'
import { placePopup, scrollablePopupStyle } from '../../utils/popupPosition'
import { PopupCard, PopupHeader } from '../ui/PopupParts'
import { popupCardStyle } from '../ui/uiStyles'
import useIsMobile from '../../hooks/useIsMobile'
import { ENVIRONMENT_FILE } from '../../constants/environment'
import { lightingFor } from '../../utils/lighting'
import { houseBounds } from '../../utils/houseBounds'

const WALL_LABELS = { top: 'Top wall', bottom: 'Bottom wall', left: 'Left wall', right: 'Right wall' }
const PICTURE_MAX_DIMENSION = 1024 // px, longest side of an uploaded wall picture
const PICTURE_QUALITY = 0.82
// Phones have far fewer pixels to spare than their screens suggest: they report a pixel ratio of 3,
// which asks the GPU for nine times the pixels of a plain screen. Capping it, shrinking the shadow
// map and only drawing frames when something changed keeps the view smooth and the phone cool.
const DESKTOP_DPR = [1, 2]
const MOBILE_DPR = [1, 1.5]
const DESKTOP_SHADOW_MAP = [2048, 2048]
const MOBILE_SHADOW_MAP = [1024, 1024]
const GL_OPTIONS = { powerPreference: 'high-performance' }
const POPUP_WIDTH = 200
const MOBILE_POPUP_WIDTH = 270 // wide enough for 16px inputs, which phones need to avoid zooming in on focus
const overlayButton = { padding: '8px 16px', borderRadius: radius.pill, cursor: 'pointer', fontSize: 12, fontWeight: 700 }
const POPUP_HEIGHT = 560
const FURNITURE_POPUP_WIDTH = 220
const FURNITURE_POPUP_HEIGHT = 330
// hoisted so Canvas's `camera` prop keeps a stable reference across renders
const INITIAL_CAMERA = { position: [20, 20, 20], fov: 50, near: 0.1, far: 1000 }
// debounces Canvas's resize-triggered reconnect, which was dropping OrbitControls mid-setup
const RESIZE_OPTIONS = { debounce: { resize: 100 } }

function getWallColor(room, kind, key) {
  if (!room) return '#ffffff'
  if (kind === 'boundary') return (room.wallColors ?? {})[key] ?? room.wallColor
  const wall = (room.interiorWalls ?? []).find((w) => w.id === key)
  return wall?.color ?? room.wallColor
}

function PipetteIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m2 22 1-1h3l9-9" />
      <path d="M3 21v-3l9-9" />
      <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z" />
    </svg>
  )
}

// hidden file input behind a normal button, so "upload" looks and behaves like any other action
function UploadPictureButton({ onFile, label, style }) {
  const inputRef = useRef(null)

  const handleChange = (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so choosing the same file again still fires onChange
    if (!file) return
    // shrunk first: a raw phone photo is several MB, which bloats the saved design and the 3D texture
    resizeImageFile(file, { maxDimension: PICTURE_MAX_DIMENSION, quality: PICTURE_QUALITY }).then(onFile, () => {})
  }

  return (
    <>
      <button type="button" className="pixel-btn" onClick={() => inputRef.current?.click()} style={style}>
        {label}
      </button>
      <input ref={inputRef} type="file" accept="image/*" onChange={handleChange} style={{ display: 'none' }} />
    </>
  )
}

const flexRow = { display: 'flex', alignItems: 'center', gap: 6 }
const dimensionInputStyle = (color, width) => ({
  width,
  padding: '4px 6px',
  fontSize: 12,
  border: `1px solid ${color.borderInput}`,
  borderRadius: radius.sm,
  background: color.bg,
  color: color.text,
})

// the shared look of one item row in the wall popup (a picture, door or window)
function ItemCard({ color, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, background: color.surface, borderRadius: radius.sm, padding: '6px 8px' }}>
      {children}
    </div>
  )
}

// a small "W" / "H" / "Off floor" caption followed by its dimension field
function DimensionField({ caption, valueMeters, min, width, onCommit, color, unit }) {
  return (
    <>
      <span style={{ color: color.muted, fontSize: 11 }}>{caption}</span>
      <DimensionInput label={caption} valueMeters={valueMeters} unit={unit} min={min} onCommit={onCommit} style={dimensionInputStyle(color, width)} />
    </>
  )
}

function RemoveItemButton({ label, onClick, color }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      style={{ marginLeft: 'auto', background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px', minWidth: 28, minHeight: 28 }}
    >
      ×
    </button>
  )
}

// where along the wall the item sits
function OffsetSlider({ item, onUpdate, color }) {
  return (
    <div style={flexRow}>
      <span style={{ color: color.muted, fontSize: 10 }}>Start</span>
      <input
        type="range"
        aria-label="Position along the wall"
        min={0}
        max={1}
        step={0.01}
        value={item.offset}
        onChange={(e) => onUpdate(item.id, { offset: parseFloat(e.target.value) })}
        style={{ flex: 1, accentColor: color.brand, height: 24 }}
      />
      <span style={{ color: color.muted, fontSize: 10 }}>End</span>
    </div>
  )
}

// one uploaded picture already hanging on the wall the popup is currently open for
function PictureItemRow({ item, onUpdate, onRemove, color, unit }) {
  const field = { color, unit, min: 0.1, width: 40 }
  return (
    <ItemCard color={color}>
      <div style={flexRow}>
        <img
          src={item.src}
          alt=""
          style={{ width: 28, height: 28, objectFit: 'cover', borderRadius: radius.sm, border: `1px solid ${color.border}`, flexShrink: 0 }}
        />
        <DimensionField {...field} caption="W" valueMeters={item.width} onCommit={(meters) => onUpdate(item.id, { width: meters })} />
        <DimensionField {...field} caption="H" valueMeters={item.height} onCommit={(meters) => onUpdate(item.id, { height: meters })} />
        <RemoveItemButton label="Remove picture" onClick={() => onRemove(item.id)} color={color} />
      </div>

      <div style={flexRow}>
        <DimensionField {...field} caption="Off floor" min={0} width={48} valueMeters={item.bottom} onCommit={(meters) => onUpdate(item.id, { bottom: meters })} />
        <span style={{ color: color.muted, fontSize: 10 }}>{unit}</span>
      </div>

      <OffsetSlider item={item} onUpdate={onUpdate} color={color} />
    </ItemCard>
  )
}

// one door or window already cut into the wall the popup is currently open for; windows also
// get a height (`minHeight`), doors don't
function OpeningItemRow({ item, label, onUpdate, onRemove, minWidth, minHeight, flippable, color, unit }) {
  const field = { color, unit, width: 44 }
  return (
    <ItemCard color={color}>
      <div style={flexRow}>
        <DimensionField {...field} caption="W" min={minWidth} valueMeters={item.width} onCommit={(meters) => onUpdate(item.id, { width: meters })} />
        {minHeight != null && (
          <DimensionField {...field} caption="H" min={minHeight} valueMeters={item.height} onCommit={(meters) => onUpdate(item.id, { height: meters })} />
        )}
        <RemoveItemButton label={`Remove ${label}`} onClick={() => onRemove(item.id)} color={color} />
      </div>

      {flippable && (
        <label style={{ ...flexRow, color: color.muted, fontSize: 11, cursor: 'pointer' }}>
          <input type="checkbox" checked={Boolean(item.flip)} onChange={(e) => onUpdate(item.id, { flip: e.target.checked })} style={{ accentColor: color.brand, width: 18, height: 18 }} />
          Opens the other way
        </label>
      )}

      <OffsetSlider item={item} onUpdate={onUpdate} color={color} />
    </ItemCard>
  )
}

// "Doors" / "Windows" header with a + Add button, then a row per opening on this wall
function OpeningSection({ title, label, items, onAdd, onUpdate, onRemove, minWidth, minHeight, flippable, color, unit }) {
  return (
    <>
      <div style={{ height: 1, background: color.border, margin: '10px 0' }} />
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: color.text }}>{title}</span>
        <button
          className="pixel-btn"
          onClick={onAdd}
          style={{
            padding: '4px 10px',
            background: color.brand,
            border: `1px solid ${color.brand}`,
            borderRadius: radius.sm,
            color: color.onBrand,
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          + Add
        </button>
      </div>
      {items.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {items.map((item) => (
            <OpeningItemRow key={item.id} {...{ item, label, onUpdate, onRemove, minWidth, minHeight, flippable, color, unit }} />
          ))}
        </div>
      )}
    </>
  )
}

// hands the page a function that renders the current view once and returns it as a PNG data URL
// (rendering right before reading is what lets this work without keeping the canvas's drawing buffer)
function ScreenshotBridge({ captureRef }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    captureRef.current = () => {
      gl.render(scene, camera)
      return gl.domElement.toDataURL('image/png')
    }
    return () => {
      captureRef.current = null
    }
  }, [gl, scene, camera, captureRef])
  return null
}

// Frames the whole house when the 3D view opens (and again if the phone is turned the other way),
// instead of leaving the camera at a fixed spot where the house is a small island in empty grid.
// After that the camera is yours — orbiting, zooming and panning are never overridden.
function FitCameraToHouse({ width, depth, height, layoutVersion }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const invalidate = useThree((s) => s.invalidate)
  const portrait = useThree((s) => s.size.width < s.size.height)
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height))
  const framedFor = useRef(null) // what the camera was last framed for: screen orientation + which layout

  useEffect(() => {
    const framing = `${portrait}|${layoutVersion}|${height}` // turning the phone, a new layout or a new floor each re-frame the house
    if (!controls || width <= 0 || framedFor.current === framing) return
    framedFor.current = framing
    const { position, target } = fitCameraToBox(
      { width, depth, height },
      { fovDegrees: camera.fov, aspect }
    )
    camera.position.set(...position)
    controls.target.set(...target)
    controls.update()
    invalidate()
  }, [controls, camera, portrait, aspect, width, depth, height, layoutVersion, invalidate])

  return null
}

// state selector for useShallow
const selectHouseViewerState = (s) => ({
  rooms: s.rooms,
  selectedRoomId: s.selectedRoomId,
  activeLevel: s.activeLevel,
  selectRoom: s.selectRoom,
  selectBoundaryWall: s.selectBoundaryWall,
  selectInteriorWall: s.selectInteriorWall,
  updateWallColor: s.updateWallColor,
  updateInteriorWall: s.updateInteriorWall,
  updateRoom: s.updateRoom,
  addFurniture: s.addFurniture,
  addPicture: s.addPicture,
  updatePicture: s.updatePicture,
  removePicture: s.removePicture,
  addInteriorPicture: s.addInteriorPicture,
  updateInteriorPicture: s.updateInteriorPicture,
  removeInteriorPicture: s.removeInteriorPicture,
  addDoor: s.addDoor,
  updateDoor: s.updateDoor,
  removeDoor: s.removeDoor,
  addWindow: s.addWindow,
  updateWindow: s.updateWindow,
  removeWindow: s.removeWindow,
  addInteriorDoor: s.addInteriorDoor,
  updateInteriorDoor: s.updateInteriorDoor,
  removeInteriorDoor: s.removeInteriorDoor,
  addInteriorWindow: s.addInteriorWindow,
  updateInteriorWindow: s.updateInteriorWindow,
  removeInteriorWindow: s.removeInteriorWindow,
  darkMode: s.darkMode,
  lightTone: s.lightTone,
  unit: s.unit,
})

export default function HouseViewer() {
  const {
    rooms,
    selectedRoomId,
    activeLevel,
    selectRoom,
    selectBoundaryWall,
    selectInteriorWall,
    updateWallColor,
    updateInteriorWall,
    updateRoom,
    addFurniture,
    addPicture,
    updatePicture,
    removePicture,
    addInteriorPicture,
    updateInteriorPicture,
    removeInteriorPicture,
    addDoor,
    updateDoor,
    removeDoor,
    addWindow,
    updateWindow,
    removeWindow,
    addInteriorDoor,
    updateInteriorDoor,
    removeInteriorDoor,
    addInteriorWindow,
    updateInteriorWindow,
    removeInteriorWindow,
    darkMode,
    lightTone,
    unit,
  } = useHouseStore(useShallow(selectHouseViewerState))
  const color = getColors(darkMode)
  const light = lightingFor(lightTone, darkMode)
  const containerRef = useRef(null)
  const layoutVersion = useHouseStore((s) => s.layoutVersion)
  const isMobile = useIsMobile()
  const wallPopupWidth = isMobile ? MOBILE_POPUP_WIDTH : POPUP_WIDTH
  const furniturePopupWidth = isMobile ? MOBILE_POPUP_WIDTH : FURNITURE_POPUP_WIDTH
  const [colorPicker, setColorPicker] = useState(null) // { roomId, kind, key, x, y }
  const [furniturePicker, setFurniturePicker] = useState(null) // { roomId, atX, atY, x, y } — atX/atY are room-local meters, x/y are screen position
  const [pickMode, setPickMode] = useState(false) // eyedropper: sampling colour from another wall
  const [draggingFurniture, setDraggingFurniture] = useState(false) // disables orbit while dragging
  const [draggingPicture, setDraggingPicture] = useState(false) // disables orbit while resizing a picture
  const [walkStart, setWalkStart] = useState(null) // { x, z, yaw, level } while walking through the house in first person, else null
  const [leaving, setLeaving] = useState(false) // true during the short glide back to the orbit view
  const moveInputRef = useRef({ forward: 0, strafe: 0, run: false }) // walk-pad (touch) input, read every frame by FirstPersonControls
  const lookInputRef = useRef({ dx: 0, dy: 0, zoom: 0, tap: null }) // look-drag pixels, wheel units and a pending tap since the last frame
  const presenceRef = useRef({ active: false, x: 0, y: 0, z: 0 }) // where the walker is, for doors that swing open as they come near
  const walking = walkStart !== null
  const [openDoors, setOpenDoors] = useState(() => new Set()) // the doors opened so far in this walk: every door starts shut
  const [nearDoor, setNearDoor] = useState(null) // the id of the doorway E would work right now, else null
  const doorStates = useMemo(() => ({ open: openDoors }), [openDoors])
  const toggleDoor = (id) =>
    setOpenDoors((previous) => {
      const next = new Set(previous)
      if (!next.delete(id)) next.add(id)
      return next
    })
  // solid walls/furniture to bump into — only worth building while someone is actually walking
  // (a shut door blocks its doorway, an open one stands in the room: both are solid, see buildWalkSegments)
  const walkSegments = useMemo(() => (walking ? Array.from({ length: levelCount(rooms) }, (_, level) => buildLevelSegments(rooms, level, openDoors)) : []), [walking, rooms, openDoors])
  const walkDoorSpots = useMemo(() => (walking ? doorSpots(rooms) : []), [walking, rooms])
  const walkStairs = useMemo(() => (walking ? allStairs(rooms) : []), [walking, rooms])

  // several floors: which are shown (all, or only up to some floor so the ones below can be seen into)
  const levels = levelCount(rooms)
  const [viewUpTo, setViewUpTo] = useState(null)
  useEffect(() => setViewUpTo(null), [levels]) // a floor was added or removed: show them all again
  const shownTop = viewUpTo === null ? levels - 1 : Math.min(viewUpTo, levels - 1)
  const visibleRooms = useMemo(() => rooms.filter((room) => levelOf(room) <= shownTop), [rooms, shownTop])

  const handleSelectWall = (kind, key) => {
    if (kind === 'boundary') selectBoundaryWall(key)
    else selectInteriorWall(key)
  }

  const closeColorPicker = () => {
    setColorPicker(null)
    setPickMode(false)
  }

  const handleWallDoubleClick = (roomId, kind, key, nativeEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const { clientX, clientY } = eventClientXY(nativeEvent)
    const rawX = clientX - rect.left
    const rawY = clientY - rect.top
    setColorPicker({
      roomId,
      kind,
      key,
      ...placePopup({ x: rawX, y: rawY }, { width: wallPopupWidth, height: POPUP_HEIGHT }, rect),
    })
  }

  // the wall popup can be dragged by its header, so it can be moved off the door/window being adjusted
  const popupRef = useRef(null)
  const popupDragRef = useRef(null) // { startX, startY, originX, originY } while dragging

  const handlePopupDragStart = (e) => {
    if (e.target.closest('button')) return
    popupDragRef.current = { startX: e.clientX, startY: e.clientY, originX: colorPicker.x, originY: colorPicker.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const handlePopupDragMove = (e) => {
    const drag = popupDragRef.current
    const rect = containerRef.current?.getBoundingClientRect()
    if (!drag || !rect) return
    const popupHeight = popupRef.current?.offsetHeight ?? POPUP_HEIGHT
    const x = drag.originX + e.clientX - drag.startX
    const y = drag.originY + e.clientY - drag.startY
    setColorPicker((p) =>
      p && { ...p, ...placePopup({ x, y }, { width: wallPopupWidth, height: popupHeight }, rect) }
    )
  }

  const handlePopupDragEnd = () => {
    popupDragRef.current = null
  }

  const closeFurniturePicker = () => setFurniturePicker(null)

  // double-clicking the floor itself (not a wall/furniture item) offers to drop a furniture
  // preset right there, the same way double-clicking a wall offers to edit it
  const handleFloorDoubleClick = (roomId, atX, atY, nativeEvent) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const { clientX, clientY } = eventClientXY(nativeEvent)
    const rawX = clientX - rect.left
    const rawY = clientY - rect.top
    setFurniturePicker({
      roomId,
      atX,
      atY,
      ...placePopup({ x: rawX, y: rawY }, { width: furniturePopupWidth, height: FURNITURE_POPUP_HEIGHT }, rect),
    })
  }

  const handleAddFurniture = (preset) => {
    if (!furniturePicker) return
    addFurniture(furniturePicker.roomId, preset, { x: furniturePicker.atX, y: furniturePicker.atY })
    closeFurniturePicker()
  }

  // drops the camera to eye height in the selected room (else the first one) and hands it to the
  // first-person controls; anything half-open (wall popup, eyedropper, selection) is cleared first
  const startWalking = () => {
    if (rooms.length === 0) return
    moveInputRef.current = { forward: 0, strafe: 0, run: false }
    lookInputRef.current = { dx: 0, dy: 0, zoom: 0, tap: null }
    setLeaving(false)
    // you walk the floor you are on: the selected room's, else the one being edited in 2D
    const level = rooms.find((r) => r.id === selectedRoomId) ? levelOf(rooms.find((r) => r.id === selectedRoomId)) : Math.min(activeLevel, shownTop)
    setOpenDoors(new Set()) // every door starts shut
    setNearDoor(null)
    const segments = buildLevelSegments(rooms, level, new Set())
    const spawn = getSpawnPoint(roomsOnLevel(rooms, level), selectedRoomId, segments)
    setWalkStart({ ...spawn, yaw: getSpawnYaw(spawn, segments), level })
    selectRoom(null)
    closeColorPicker()
    closeFurniturePicker()
  }

  // starts the glide back out; FirstPersonControls calls finishWalking once the camera is home
  const captureRef = useRef(null)
  const saveImage = () => {
    const url = captureRef.current?.()
    if (!url) return
    const link = document.createElement('a')
    link.href = url
    link.download = 'homevision-3d.png'
    link.click()
  }

  const stopWalking = () => setLeaving(true)
  const finishWalking = () => {
    setWalkStart(null)
    setLeaving(false)
    setNearDoor(null)
  }

  useEffect(() => {
    if (!walking) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLeaving(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [walking])

  const handleDeselect = () => {
    if (pickMode) {
      setPickMode(false)
      return
    }
    selectRoom(null)
    closeColorPicker()
    closeFurniturePicker()
  }

  useEffect(() => {
    if (!pickMode) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPickMode(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pickMode])

  // the house's footprint: where to recentre it on the grid, and how big it is (for framing the camera)
  const [houseOffset, houseSize] = useMemo(() => {
    const bounds = houseBounds(rooms) // (stairs standing outside the house count)
    if (!bounds) return [[0, 0], [0, 0]]
    return [
      [-(bounds.minX + bounds.maxX) / 2, -(bounds.minY + bounds.maxY) / 2],
      [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY],
    ]
  }, [rooms])

  const activeRoom = colorPicker ? rooms.find((r) => r.id === colorPicker.roomId) : null
  const activeColor = activeRoom ? getWallColor(activeRoom, colorPicker.kind, colorPicker.key) : '#ffffff'
  const activeInteriorWall =
    activeRoom && colorPicker?.kind === 'interior'
      ? activeRoom.interiorWalls?.find((w) => w.id === colorPicker.key)
      : null
  const activeWallPictures = !activeRoom
    ? []
    : colorPicker.kind === 'boundary'
      ? (activeRoom.pictures ?? []).filter((p) => p.wall === colorPicker.key)
      : (activeInteriorWall?.pictures ?? [])
  // boundary doors/windows live on the room tagged with a `wall` key; an interior wall carries its own
  const activeWallDoors = !activeRoom
    ? []
    : colorPicker.kind === 'boundary'
      ? (activeRoom.doors ?? []).filter((d) => d.wall === colorPicker.key)
      : (activeInteriorWall?.doors ?? [])
  const activeWallWindows = !activeRoom
    ? []
    : colorPicker.kind === 'boundary'
      ? (activeRoom.windows ?? []).filter((w) => w.wall === colorPicker.key)
      : (activeInteriorWall?.windows ?? [])
  // boundary walls share one thickness per room (its corners miter to a single value); interior
  // walls each carry their own — see wallThickness/thickness comments in useHouseStore.js
  const activeThickness = !activeRoom
    ? WALL_THICKNESS
    : colorPicker.kind === 'boundary'
      ? (activeRoom.wallThickness ?? WALL_THICKNESS)
      : (activeInteriorWall?.thickness ?? INTERIOR_WALL_THICKNESS)

  const handleColorChange = (c) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') {
      updateWallColor(colorPicker.roomId, colorPicker.key, c)
    } else {
      updateInteriorWall(colorPicker.roomId, colorPicker.key, { color: c })
    }
  }

  const handleThicknessChange = (meters) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') {
      updateRoom(colorPicker.roomId, { wallThickness: meters })
    } else {
      updateInteriorWall(colorPicker.roomId, colorPicker.key, { thickness: meters })
    }
  }

  const handleWallColorPick = (roomId, kind, key) => {
    const sourceRoom = rooms.find((r) => r.id === roomId)
    if (!sourceRoom) return
    handleColorChange(getWallColor(sourceRoom, kind, key))
    setPickMode(false)
  }

  const handleUploadPicture = (src) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') addPicture(colorPicker.roomId, colorPicker.key, src)
    else addInteriorPicture(colorPicker.roomId, colorPicker.key, src)
  }

  const handleUpdatePicture = (pictureId, updates) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') updatePicture(colorPicker.roomId, pictureId, updates)
    else updateInteriorPicture(colorPicker.roomId, colorPicker.key, pictureId, updates)
  }

  const handleRemovePicture = (pictureId) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') removePicture(colorPicker.roomId, pictureId)
    else removeInteriorPicture(colorPicker.roomId, colorPicker.key, pictureId)
  }

  const isBoundary = colorPicker?.kind === 'boundary'

  const handleAddDoor = () => {
    if (!colorPicker) return
    if (isBoundary) addDoor(colorPicker.roomId, colorPicker.key)
    else addInteriorDoor(colorPicker.roomId, colorPicker.key)
  }

  const handleUpdateDoor = (doorId, updates) => {
    if (!colorPicker) return
    if (isBoundary) updateDoor(colorPicker.roomId, doorId, updates)
    else updateInteriorDoor(colorPicker.roomId, colorPicker.key, doorId, updates)
  }

  const handleRemoveDoor = (doorId) => {
    if (!colorPicker) return
    if (isBoundary) removeDoor(colorPicker.roomId, doorId)
    else removeInteriorDoor(colorPicker.roomId, colorPicker.key, doorId)
  }

  const handleAddWindow = () => {
    if (!colorPicker) return
    if (isBoundary) addWindow(colorPicker.roomId, colorPicker.key)
    else addInteriorWindow(colorPicker.roomId, colorPicker.key)
  }

  const handleUpdateWindow = (windowId, updates) => {
    if (!colorPicker) return
    if (isBoundary) updateWindow(colorPicker.roomId, windowId, updates)
    else updateInteriorWindow(colorPicker.roomId, colorPicker.key, windowId, updates)
  }

  const handleRemoveWindow = (windowId) => {
    if (!colorPicker) return
    if (isBoundary) removeWindow(colorPicker.roomId, windowId)
    else removeInteriorWindow(colorPicker.roomId, colorPicker.key, windowId)
  }

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative', cursor: pickMode ? 'crosshair' : 'default' }}>
      <Canvas
        role="img"
        aria-label={walking ? 'First-person walkthrough of the house. Move with W A S D or the arrow keys, look by dragging, press Escape to leave.' : '3D view of the house. Drag to look around and scroll to zoom. Rooms can be chosen and edited from the list in the side panel.'}
        camera={INITIAL_CAMERA}
        shadows
        resize={RESIZE_OPTIONS}
        dpr={isMobile ? MOBILE_DPR : DESKTOP_DPR}
        gl={GL_OPTIONS}
        // on a phone, a still view draws nothing: frames are only made when something changes (orbiting,
        // an edit…), and continuously while walking, which animates every frame
        frameloop={isMobile && !walking ? 'demand' : 'always'}
      >
        <ScreenshotBridge captureRef={captureRef} />
        <color attach="background" args={[color.workspace]} />

        {/* sky-to-ground ambient instead of a flat fill, so unlit surfaces still read as
            "up" vs "down" the way they do outdoors */}
        <hemisphereLight
          color={light.sky}
          groundColor={light.ground}
          intensity={light.ambient}
        />

        {/* key light: a warm high-angle sun, the only shadow-caster */}
        <directionalLight
          position={[14, 22, 9]}
          intensity={light.keyPower}
          color={light.key}
          castShadow
          shadow-mapSize={isMobile ? MOBILE_SHADOW_MAP : DESKTOP_SHADOW_MAP}
          shadow-camera-left={-30}
          shadow-camera-right={30}
          shadow-camera-top={30}
          shadow-camera-bottom={-30}
          shadow-camera-near={1}
          shadow-camera-far={80}
          shadow-bias={-0.0003}
          shadow-normalBias={0.02}
          shadow-radius={3}
        />

        {/* fill light: cool and dim, no shadow — softens the key light's shadow side the way
            bounced sky light would, instead of leaving it flat black */}
        <directionalLight position={[-12, 10, -8]} intensity={light.fillPower} color={light.fill} />

        <OptionalEnvironment files={ENVIRONMENT_FILE} environmentIntensity={light.environment} />

        <Grid
          args={[100, 100]}
          position={[0, -0.01, 0]}
          cellColor={color.gridCell}
          sectionColor={color.gridSection}
        />

        <WalkerPresence.Provider value={presenceRef}>
          <DoorStates.Provider value={doorStates}>
          <group position={[houseOffset[0], 0, houseOffset[1]]}>
            {visibleRooms.map((room) => (
              <Room3D
                key={room.id}
                room={room}
                rooms={rooms}
                isSelected={room.id === selectedRoomId}
                onClick={selectRoom}
                onSelectWall={handleSelectWall}
                onWallDoubleClick={handleWallDoubleClick}
                onFloorDoubleClick={handleFloorDoubleClick}
                pickMode={pickMode}
                onWallColorPick={handleWallColorPick}
                onFurnitureDragChange={setDraggingFurniture}
                onPictureDragChange={setDraggingPicture}
              />
            ))}
          </group>
          </DoorStates.Provider>
        </WalkerPresence.Provider>

        <mesh
          position={[0, -0.1, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onClick={handleDeselect}
        >
          <planeGeometry args={[1000, 1000]} />
          <meshStandardMaterial transparent opacity={0} />
        </mesh>

        <FitCameraToHouse width={houseSize[0]} depth={houseSize[1]} height={levels * STOREY_HEIGHT - SLAB_THICKNESS} layoutVersion={layoutVersion} />

        <OrbitControls
          makeDefault
          enabled={!draggingFurniture && !draggingPicture && !walking}
          minDistance={5}
          maxDistance={100}
          maxPolarAngle={Math.PI / 2}
        />

        {walking && (
          <FirstPersonControls
            start={walkStart}
            segmentsByLevel={walkSegments}
            stairs={walkStairs}
            offset={houseOffset}
            leaving={leaving}
            onLeft={finishWalking}
            moveInputRef={moveInputRef}
            lookInputRef={lookInputRef}
            presenceRef={presenceRef}
            doorSpots={walkDoorSpots}
            onNearDoor={setNearDoor}
            onToggleDoor={toggleDoor}
            darkMode={darkMode}
            lampColor={light.lamp}
          />
        )}
      </Canvas>

      {walking ? (
        !leaving && (
          <WalkOverlay onExit={stopWalking} moveInputRef={moveInputRef} lookInputRef={lookInputRef} door={nearDoor === null ? null : { open: openDoors.has(nearDoor), toggle: () => toggleDoor(nearDoor) }} color={color} />
        )
      ) : (
        rooms.length > 0 && (
          <div style={{ position: 'absolute', left: 'calc(12px + var(--safe-left))', bottom: 'calc(12px + var(--safe-bottom))', zIndex: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="pixel-btn" onClick={startWalking} title="Walk through the house in first person" style={{ ...overlayButton, background: color.brand, border: `1px solid ${color.brand}`, color: color.onBrand }}>
              🚶 Walk through
            </button>
            <button className="pixel-btn" onClick={saveImage} title="Save this view as a picture" style={{ ...overlayButton, background: color.bg, border: `1px solid ${color.text}`, color: color.text }}>
              📷 Save image
            </button>
          </div>
        )
      )}

      {levels > 1 && !walking && (
        <div style={{ position: 'absolute', top: 12, left: 'calc(12px + var(--safe-left))', zIndex: 10, display: 'flex', alignItems: 'center', gap: 4, background: color.bg, border: `1.5px solid ${color.text}`, borderRadius: radius.pill, padding: 3 }}>
          <span style={{ fontSize: 11, color: color.muted, padding: '0 6px' }}>Show</span>
          {[null, ...Array.from({ length: levels }, (_, level) => level)].map((level) => {
            const active = level === null ? viewUpTo === null : shownTop === level && viewUpTo !== null
            return (
              <button
                key={level ?? 'all'}
                className="pixel-btn"
                aria-pressed={active}
                title={level === null ? 'Show every floor' : `Show floors up to the ${levelName(level).toLowerCase()}, so you can see into the ones below`}
                onClick={() => setViewUpTo(level)}
                style={{ padding: '4px 10px', borderRadius: radius.pill, border: 'none', background: active ? color.brand : 'transparent', color: active ? '#fff' : color.text, cursor: 'pointer', fontSize: 11, fontWeight: 700 }}
              >
                {level === null ? 'All' : levelName(level)}
              </button>
            )
          })}
        </div>
      )}

      {pickMode && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: '50%',
            transform: 'translateX(-50%)',
            background: color.bg,
            border: `1px solid ${color.border}`,
            borderRadius: radius.pill,
            padding: '6px 14px',
            fontSize: 12,
            color: color.text,
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            zIndex: 20,
            pointerEvents: 'none',
          }}
        >
          Click a wall to sample its colour · Esc to cancel
        </div>
      )}

      {colorPicker && activeRoom && (
        <div
          ref={popupRef}
          className="pixel-shadow"
          style={{
            position: 'absolute',
            left: colorPicker.x,
            top: colorPicker.y,
            width: wallPopupWidth,
            ...scrollablePopupStyle(colorPicker.y),
            ...popupCardStyle(color),
            zIndex: 10,
          }}
        >
          <div
            onPointerDown={handlePopupDragStart}
            onPointerMove={handlePopupDragMove}
            onPointerUp={handlePopupDragEnd}
            onPointerCancel={handlePopupDragEnd}
            title="Drag to move"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8,
              gap: 6,
              cursor: 'move',
              touchAction: 'none',
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 700, color: color.text, userSelect: 'none' }}>
              ⠿ {colorPicker.kind === 'boundary' ? WALL_LABELS[colorPicker.key] : 'Interior wall'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                className="pixel-btn"
                onClick={() => setPickMode((p) => !p)}
                aria-label="Pick colour from another wall"
                title="Pick colour from another wall"
                style={{
                  display: 'flex',
                  background: pickMode ? color.brandTint : 'transparent',
                  border: `1px solid ${pickMode ? color.brand : 'transparent'}`,
                  borderRadius: radius.sm,
                  color: pickMode ? color.brand : color.muted,
                  cursor: 'pointer',
                  padding: '3px 5px',
                }}
              >
                <PipetteIcon />
              </button>
              <button
                onClick={closeColorPicker}
                aria-label="Close colour picker"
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
          </div>
          <HexColorPicker color={activeColor} onChange={handleColorChange} style={{ width: '100%' }} />

          <div style={{ marginTop: 10 }}>
            <label style={{ fontSize: 11, color: color.muted, display: 'block', marginBottom: 4 }}>
              Thickness ({unit})
            </label>
            <DimensionInput
              valueMeters={activeThickness}
              unit={unit}
              min={MIN_WALL_THICKNESS}
              max={MAX_WALL_THICKNESS}
              step={0.005}
              decimals={3}
              onCommit={handleThicknessChange}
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

          <div style={{ height: 1, background: color.border, margin: '10px 0' }} />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: color.text }}>Pictures</span>
            <UploadPictureButton
              onFile={handleUploadPicture}
              label="+ Upload"
              style={{
                padding: '4px 10px',
                background: color.brand,
                border: `1px solid ${color.brand}`,
                borderRadius: radius.sm,
                color: color.onBrand,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}
            />
          </div>

          {activeWallPictures.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {activeWallPictures.map((pic) => (
                <PictureItemRow
                  key={pic.id}
                  item={pic}
                  onUpdate={handleUpdatePicture}
                  onRemove={handleRemovePicture}
                  color={color}
                  unit={unit}
                />
              ))}
            </div>
          )}

          <OpeningSection
            title="Doors"
            label="door"
            items={activeWallDoors}
            onAdd={handleAddDoor}
            onUpdate={handleUpdateDoor}
            onRemove={handleRemoveDoor}
            minWidth={0.3}
            flippable
            color={color}
            unit={unit}
          />

          <OpeningSection
            title="Windows"
            label="window"
            items={activeWallWindows}
            onAdd={handleAddWindow}
            onUpdate={handleUpdateWindow}
            onRemove={handleRemoveWindow}
            minWidth={0.2}
            minHeight={0.2}
            color={color}
            unit={unit}
          />
        </div>
      )}

      {furniturePicker && (
        <PopupCard x={furniturePicker.x} y={furniturePicker.y} width={furniturePopupWidth} color={color} zIndex={10}>
          <PopupHeader title="Add furniture" onClose={closeFurniturePicker} color={color} />
          <FurnitureCatalog presets={FURNITURE_PRESETS} onAdd={handleAddFurniture} color={color} unit={unit} />
        </PopupCard>
      )}
    </div>
  )
}
