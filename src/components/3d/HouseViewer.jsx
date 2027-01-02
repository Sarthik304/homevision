import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Grid } from '@react-three/drei'
import { useShallow } from 'zustand/react/shallow'
import Room3D from './Room3D'
import FirstPersonControls from './FirstPersonControls'
import { DoorStates, WalkerPresence } from './walkerPresence'
import WalkOverlay from './WalkOverlay'
import WallCutSlider from './WallCutSlider'
import Roof3D from './Roof3D'
import Plot3D from './Plot3D'
import RoofControl from './RoofControl'
import CameraRig from './CameraRig'
import FloorControls from './FloorControls'
import ViewsControl from './ViewsControl'
import LightControl from './LightControl'
import SceneLights from './SceneLights'
import RoomLights from './RoomLights'
import { FloorLabel, FloorLift, SpreadDriver, WhileTogether } from './FloorLift'
import useHouseStore from '../../store/useHouseStore'
import useRoofStore from '../../store/useRoofStore'
import { roofHiddenBy, roofNote } from '../../constants/roof'
import { getColors, radius } from '../../theme'
import { eventClientXY } from '../../utils/pointerPosition'
import DimensionInput from '../ui/DimensionInput'
import FurnitureCatalog from '../ui/FurnitureCatalog'
import { INTERIOR_WALL_THICKNESS, MAX_WALL_THICKNESS, MIN_WALL_THICKNESS, WALL_THICKNESS, boundaryWallThickness } from '../../utils/wallGeometry'
import { FURNITURE_PRESETS } from '../../constants/furniture'
import { buildLevelSegments, doorSpots, getSpawnPoint, getSpawnYaw } from '../../utils/walkGeometry'
import { buildPlatforms } from '../../utils/walkJump'
import { findEntrance } from '../../utils/walkPlaces'
import { escapeWasForFullscreen } from '../../utils/fullscreen'
import { allStairs } from '../../utils/stairs'
import { fitCameraToBox } from '../../utils/cameraFit'
import { floorLifts as getFloorLifts } from '../../utils/floorStack'
import { NEAR_MIN, nearPlaneFor } from '../../utils/depthRange'
import { SLAB_THICKNESS, STOREY_HEIGHT, WALL_HEIGHT, levelCount, levelElevation, levelOf, roomsOnLevel } from '../../constants/levels'
import { aimCamera, roomBox } from '../../utils/cameraViews'
import { effectiveSpread, floorShown, liftOf, shownCount, spreadHeight } from '../../utils/floorSpread'
import { packView } from '../../utils/savedViews'
import useDesignsStore from '../../store/useDesignsStore'
import { placePopup, scrollablePopupStyle } from '../../utils/popupPosition'
import { PopupCard, PopupHeader } from '../ui/PopupParts'
import { OpeningItemRow, PresetPicker } from '../ui/OpeningRows'
import WallPhotos from '../ui/WallPhotos'
import { boundaryPaper, interiorPaper } from '../../utils/wallPapers'
import { DOOR_PRESETS, WINDOW_PRESETS, presetLabel } from '../../constants/openings'
import { hintPillStyle, popupCardStyle, popupFieldLabel, popupInputStyle, smallSolidButtonStyle } from '../ui/uiStyles'
import useIsMobile from '../../hooks/useIsMobile'
import useIsTouchScreen from '../../hooks/useIsTouchScreen'
import { lightingFor } from '../../utils/lighting'
import useLightStore from '../../store/useLightStore'
import { houseBounds } from '../../utils/houseBounds'
import { DISCLAIMER } from '../../constants/disclaimer'
import { withFootnote } from '../../utils/footnote'
import { registerHousePicture } from '../../utils/planPictures'
import { withoutEditingAids } from '../../utils/editingAids3d'
import { WallHeightControl } from '../ui/WallHeight'
import { LoadBearingToggle } from '../ui/Structure'
import { isBoundaryLoadBearing, isInteriorLoadBearing, sharedNote } from '../../utils/structure'
import ColourPicker from '../ui/ColourPicker'
import FacePicker from '../ui/FacePicker'
import { BOUNDARY_FACES, interiorFaceColour, interiorFaces, paintInterior, wallColour } from '../../utils/wallFaces'
import { noteOf } from '../../utils/paintColours'
import { boundaryHeight, boundaryWallName, interiorHeight, noteFor, wallPartners } from '../../utils/wallHeight'

const WALL_LABELS = { top: 'Top wall', bottom: 'Bottom wall', left: 'Left wall', right: 'Right wall' }
// Phones have far fewer pixels to spare than their screens suggest: they report a pixel ratio of 3,
// which asks the GPU for nine times the pixels of a plain screen. Capping it, shrinking the shadow
// map and only drawing frames when something changed keeps the view smooth and the phone cool.
const DESKTOP_DPR = [1, 2]
const MOBILE_DPR = [1, 1.5]
const GL_OPTIONS = { powerPreference: 'high-performance' }
const POPUP_WIDTH = 200
const MOBILE_POPUP_WIDTH = 270 // wide enough for 16px inputs, which phones need to avoid zooming in on focus
const overlayButton = { padding: '8px 16px', borderRadius: radius.pill, cursor: 'pointer', fontSize: 12, fontWeight: 700 }
const POPUP_HEIGHT = 560
const FURNITURE_POPUP_WIDTH = 220
const FURNITURE_POPUP_HEIGHT = 400 // (with the list open; it is short until then)
// how tall the furniture list may be inside the popup: what is left below the popup's top, less the popup's own header, button and search
// box (`chrome`: 156 px, and 180 on a touch screen, where its buttons and the box are 44 px tall)
const furniturePickerListHeight = ({ below, chrome }) => `${Math.round(Math.max(120, Math.min(290, below - chrome)))}px`
// hoisted so Canvas's `camera` prop keeps a stable reference across renders
const INITIAL_CAMERA = { position: [20, 20, 20], fov: 50, near: 0.1, far: 1000 }
// debounces Canvas's resize-triggered reconnect, which was dropping OrbitControls mid-setup
const RESIZE_OPTIONS = { debounce: { resize: 100 } }

// the colour of a wall: a room's own wall has one colour on both faces, one inside the room has 'front' and 'back' sides of its own
function getWallColor(room, kind, key, face) {
  if (!room) return '#ffffff'
  if (kind === 'boundary') return wallColour(room, key)
  const wall = (room.interiorWalls ?? []).find((w) => w.id === key)
  return wall ? interiorFaceColour(room, wall, face) : room.wallColor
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

// "Doors" / "Windows" header, a choice of which kind to add with its + Add button, then a row per opening on this wall
function OpeningSection({ title, label, items, presets, tall, firstPreset, onAdd, onUpdate, onRemove, minWidth, minHeight, flippable, color, unit }) {
  const [preset, setPreset] = useState(firstPreset)
  const touch = useIsTouchScreen()
  return (
    <>
      <div style={{ height: 1, background: color.border, margin: '10px 0' }} />
      <div style={{ fontSize: 12, fontWeight: 700, color: color.text, marginBottom: 6 }}>{title}</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <PresetPicker presets={presets} value={preset} onChange={setPreset} label={`Kind of ${label} to add`} tall={tall} compact color={color} unit={unit} />
        </div>
        <button className="pixel-btn" onClick={() => onAdd(preset)} style={{ ...smallSolidButtonStyle(color), ...(touch ? { minHeight: 44, padding: '4px 14px' } : {}) }}>
          + Add
        </button>
      </div>
      {items.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {items.map((item) => (
            <OpeningItemRow key={item.id} compact showPosition label={presetLabel(presets, item)} removeLabel={`Remove ${label}`} {...{ item, onUpdate, onRemove, minWidth, minHeight, flippable, color, unit }} />
          ))}
        </div>
      )}
    </>
  )
}

// keeps the camera's near plane as far out as the house allows (see utils/depthRange.js): the further it is, the finer the graphics card can
// tell two surfaces a millimetre or two apart, so floors, furniture and wall tops do not flicker as the view moves. In a walk it is the usual 10 cm.
function DepthRange({ box, walking }) {
  const { width, depth, height } = box
  useFrame(({ camera }) => {
    const near = walking ? NEAR_MIN : nearPlaneFor(camera.position.toArray(), { width, depth, height })
    if (Math.abs(camera.near - near) > 0.005) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
  })
  return null
}

// hands the page a function that renders the current view once and returns it as a PNG data URL
// (rendering right before reading is what lets this work without keeping the canvas's drawing buffer)
function ScreenshotBridge({ captureRef }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    const shoot = () =>
      withoutEditingAids(scene, () => {
        gl.render(scene, camera)
        return gl.domElement.toDataURL('image/png')
      })
    captureRef.current = shoot
    // The plan pack asks the 3D view for a picture, too: the same view, drawn on a canvas at least 1200 wide, and wider than tall
    // (a portrait phone's screen would otherwise make a tall thin picture for a landscape page). The drawing buffer is resized only
    // for that one render, then put back; nothing is drawn to the screen at the other size.
    const unregister = registerHousePicture(() => {
      const width = gl.domElement.clientWidth
      const height = gl.domElement.clientHeight
      const aspect = width / Math.max(1, height)
      const wantedAspect = aspect < 1.4 ? 1.5 : aspect
      const wantedWidth = Math.min(1600, Math.max(1200, width))
      if (!camera.isPerspectiveCamera || !(width > 0)) return shoot()
      const angle = packView() // (the angle starred in Views, if there is one: the picture is drawn from there, and the camera put back)
      const putBack = angle ? aimCamera(camera, angle) : null
      try {
        gl.setSize(wantedWidth, wantedWidth / wantedAspect, false)
        camera.aspect = wantedAspect
        camera.updateProjectionMatrix()
        return shoot()
      } finally {
        putBack?.()
        gl.setSize(width, height, false)
        camera.aspect = aspect
        camera.updateProjectionMatrix()
      }
    })
    return () => {
      unregister()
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
  darkMode: s.darkMode,
  lightTone: s.lightTone,
  unit: s.unit,
  cutHeight: s.cutHeight,
  plot: s.plot,
  north: s.north,
})

export default function HouseViewer() {
  const { rooms, selectedRoomId, activeLevel, darkMode, lightTone, unit, cutHeight, plot, north } = useHouseStore(useShallow(selectHouseViewerState))
  // the store's actions never change, so they are read once here rather than selected (and listed again) above
  const {
    selectRoom, selectBoundaryWall, selectInteriorWall, updateWallColor, updateInteriorWall, setRoomWallThickness, setWallHeight, setInteriorWallHeight, setWallLoadBearing, setInteriorLoadBearing, setColourNote, addFurniture,
    addPicture, updatePicture, removePicture, setWallPaper, updateWallPaper, removeWallPaper, addDoor, updateDoor, removeDoor, addWindow, updateWindow, removeWindow, setCutHeight,
  } = useHouseStore.getState()
  const color = getColors(darkMode)
  const walkLamp = lightingFor(lightTone, true).lamp // (the colour of the lamp that walks with you where it is dark: dark mode, or the Night view)
  const night = useLightStore((s) => s.night)
  const gridColor = night ? getColors(true) : color // (a bright grid would glare on the dark backdrop of the Night view)
  const containerRef = useRef(null)
  const layoutVersion = useHouseStore((s) => s.layoutVersion)
  const isMobile = useIsMobile()
  const wallPopupWidth = isMobile ? MOBILE_POPUP_WIDTH : POPUP_WIDTH
  const furniturePopupWidth = isMobile ? MOBILE_POPUP_WIDTH : FURNITURE_POPUP_WIDTH
  const [colorPicker, setColorPicker] = useState(null) // { roomId, kind, key, x, y }
  const [furniturePicker, setFurniturePicker] = useState(null) // { roomId, atX, atY, x, y, below, chrome } — atX/atY are room-local meters, x/y are screen position, the rest sizes the list
  const [pickMode, setPickMode] = useState(false) // eyedropper: sampling colour from another wall
  const [draggingFurniture, setDraggingFurniture] = useState(false) // disables orbit while dragging
  const [draggingPicture, setDraggingPicture] = useState(false) // disables orbit while resizing a picture
  const [walkStart, setWalkStart] = useState(null) // { x, z, yaw, level, entrance } while walking through the house in first person, else null
  const [leaving, setLeaving] = useState(false) // true during the short glide back to the orbit view
  const moveInputRef = useRef({ forward: 0, strafe: 0, run: false, jump: false }) // walk-pad (touch) input, read every frame by FirstPersonControls
  const lookInputRef = useRef({ dx: 0, dy: 0, zoom: 0, tap: null, doubleTap: null }) // look-drag pixels, wheel units and a pending tap or double-tap since the last frame
  const presenceRef = useRef({ active: false, x: 0, y: 0, z: 0, yaw: 0 }) // where the walker is, for doors that swing open as they come near
  const walking = walkStart !== null
  // the dollhouse cut: the slider follows the finger at once, the walls catch up when they can; a walk always has full walls
  const deferredCut = useDeferredValue(cutHeight)
  const wallCut = walking ? null : deferredCut
  const setWalking = useHouseStore((s) => s.setWalking)
  useEffect(() => {
    setWalking(walking)
    return () => setWalking(false)
  }, [walking, setWalking])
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
  const walkPlatforms = useMemo(() => (walking ? buildPlatforms(rooms) : []), [walking, rooms]) // the furniture you can jump onto
  const walkDoorSpots = useMemo(() => (walking ? doorSpots(rooms) : []), [walking, rooms])
  const walkStairs = useMemo(() => (walking ? allStairs(rooms) : []), [walking, rooms])

  // several floors: which are shown (all, or only up to some floor so the ones below can be seen into)
  const levels = levelCount(rooms)
  const [viewUpTo, setViewUpTo] = useState(null)
  const [onlyThis, setOnlyThis] = useState(false) // with a floor picked: just that floor, not the ones below it too
  const [spread, setSpread] = useState(0) // metres between one floor and the next when they are lifted apart (0: together); a way of looking, never saved
  useEffect(() => {
    setViewUpTo(null) // a floor was added or removed: show them all again
    setOnlyThis(false)
    if (levels < 2) setSpread(0)
  }, [levels])
  const shownTop = viewUpTo === null ? levels - 1 : Math.min(viewUpTo, levels - 1)
  const only = onlyThis && viewUpTo !== null
  const floors = { shownTop, only }
  // rooms that overlap: the later one's floor stands a few millimetres above the earlier's, so the two do not flicker
  const floorLifts = useMemo(() => getFloorLifts(rooms), [rooms])
  const visibleRooms = useMemo(() => rooms.filter((room) => floorShown(levelOf(room), { shownTop, only })), [rooms, shownTop, only])
  // lifted apart only with two floors or more on show, and never on a walk (which is through the real, stacked house, whole)
  const shown = shownCount(levels, floors)
  const spreadTarget = effectiveSpread(spread, shown)
  const gapRef = useRef(0) // how far apart the floors are right now (they glide to spreadTarget)
  const cameraRef = useRef(null) // the camera's controller (see CameraRig), for the Views control

  // the roof (a view choice kept in this browser, see useRoofStore): it steps aside by itself wherever you are looking into the
  // house (walls lowered, or only some floors shown); the ceilings follow it, and a walk keeps them whatever was chosen
  const roofMode = useRoofStore((s) => s.mode)
  const setRoofMode = useRoofStore.getState().setRoofMode
  const roofHiddenReason = roofHiddenBy({ mode: roofMode, lowered: wallCut !== null, someFloors: !walking && shown < levels, spread: !walking && spreadTarget > 0 })
  const roofShown = roofMode !== 'off' && roofHiddenReason === null

  const handleSelectWall = (kind, key) => (kind === 'boundary' ? selectBoundaryWall : selectInteriorWall)(key)

  const closeColorPicker = () => {
    setColorPicker(null)
    setPickMode(false)
  }

  // where a popup of `size` goes for a double-click at `nativeEvent` (null when the view is not on screen)
  const popupAt = (nativeEvent, size) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return null
    const { clientX, clientY } = eventClientXY(nativeEvent)
    return placePopup({ x: clientX - rect.left, y: clientY - rect.top }, size, rect)
  }

  // (opened on the face that was double-clicked, which is the one the colour then goes on)
  const handleWallDoubleClick = (roomId, kind, key, nativeEvent, face = kind === 'boundary' ? 'inside' : 'front') => {
    const spot = popupAt(nativeEvent, { width: wallPopupWidth, height: POPUP_HEIGHT })
    if (spot) setColorPicker({ roomId, kind, key, face, ...spot })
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
    const spot = popupAt(nativeEvent, { width: furniturePopupWidth, height: FURNITURE_POPUP_HEIGHT })
    if (spot) setFurniturePicker({ roomId, atX, atY, ...spot, below: containerRef.current.getBoundingClientRect().height - spot.y, chrome: window.matchMedia?.('(pointer: coarse)').matches ? 180 : 156 })
  }

  const handleAddFurniture = (preset) => {
    if (!furniturePicker) return
    addFurniture(furniturePicker.roomId, preset, { x: furniturePicker.atX, y: furniturePicker.atY })
    closeFurniturePicker()
  }

  // drops the camera to eye height and hands it to the first-person controls; anything half-open (wall popup, eyedropper,
  // selection) is cleared first. With a room selected you start in it; otherwise just inside the house's front door, facing in
  // (a floor with no door to the outside starts in its first room)
  const startWalking = () => {
    if (rooms.length === 0) return
    moveInputRef.current = { forward: 0, strafe: 0, run: false, jump: false }
    lookInputRef.current = { dx: 0, dy: 0, zoom: 0, tap: null, doubleTap: null }
    setLeaving(false)
    // you walk the floor you are on: the selected room's, else the one being edited in 2D
    const level = rooms.find((r) => r.id === selectedRoomId) ? levelOf(rooms.find((r) => r.id === selectedRoomId)) : only ? shownTop : Math.min(activeLevel, shownTop)
    setOpenDoors(new Set()) // every door starts shut
    setNearDoor(null)
    const segments = buildLevelSegments(rooms, level, new Set())
    const entrance = rooms.some((r) => r.id === selectedRoomId) ? null : findEntrance(rooms, level, segments)
    if (entrance) {
      setWalkStart({ x: entrance.x, z: entrance.z, yaw: entrance.yaw, level, entrance: entrance.door })
    } else {
      const spawn = getSpawnPoint(roomsOnLevel(rooms, level), selectedRoomId, segments)
      setWalkStart({ ...spawn, yaw: getSpawnYaw(spawn, segments), level, entrance: null })
    }
    selectRoom(null)
    closeColorPicker()
    closeFurniturePicker()
  }

  // starts the glide back out; FirstPersonControls calls finishWalking once the camera is home
  const captureRef = useRef(null)
  const saveImage = async () => {
    const url = captureRef.current?.()
    if (!url) return
    const link = document.createElement('a')
    link.href = await withFootnote(url, DISCLAIMER, { background: color.workspace, color: color.muted })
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
    // (in full screen the first Escape is the browser's, to leave full screen; the next one leaves the walk)
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !escapeWasForFullscreen()) setLeaving(true)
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
    const bounds = houseBounds(rooms, plot) // (stairs standing outside the house count, and so does the plot)
    if (!bounds) return [[0, 0], [0, 0]]
    return [
      [-(bounds.minX + bounds.maxX) / 2, -(bounds.minY + bounds.maxY) / 2],
      [bounds.maxX - bounds.minX, bounds.maxY - bounds.minY],
    ]
  }, [rooms, plot])

  // what the Views control frames: the whole house (as tall as it is with its floors apart), or the room that is selected
  const [houseWidth, houseDepth] = houseSize
  const houseBox = { width: houseWidth, depth: houseDepth, height: spreadHeight(levels, spreadTarget), margin: spreadTarget > 0 ? 1.4 : undefined } // (room round it for the name tags when the floors are apart)
  const houseRadius = Math.hypot(houseWidth, houseDepth, houseBox.height) / 2 // (a ball round the house: how much ground the sun's shadow has to cover)
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId)
  const roomToLookAt =
    selectedRoom && floorShown(levelOf(selectedRoom), floors)
      ? { name: selectedRoom.name, ...roomBox(selectedRoom, { elevation: levelElevation(levelOf(selectedRoom)) + liftOf(levelOf(selectedRoom), spreadTarget), offset: houseOffset, wallHeight: WALL_HEIGHT }) }
      : null
  const labelCorner = useMemo(() => {
    const body = houseBounds(rooms) // (the rooms alone: a plot round them can be far wider)
    return body ? [body.maxX + 0.5, body.maxY + 0.5] : [0, 0]
  }, [rooms])
  const viewsScopeKey = useDesignsStore((s) => s.activeDesignId) ?? 'plan' // (the angles saved in Views belong to the design that is open)

  const activeRoom = colorPicker ? rooms.find((r) => r.id === colorPicker.roomId) : null
  const activeColor = activeRoom ? getWallColor(activeRoom, colorPicker.kind, colorPicker.key, colorPicker.face) : '#ffffff'
  const activeInteriorWall =
    activeRoom && colorPicker?.kind === 'interior'
      ? activeRoom.interiorWalls?.find((w) => w.id === colorPicker.key)
      : null
  // what the wall carries: a room's boundary doors, windows and pictures live on the room tagged with a `wall` key; an interior wall carries its own
  const onActiveWall = (field) =>
    !activeRoom ? [] : colorPicker.kind === 'boundary' ? (activeRoom[field] ?? []).filter((item) => item.wall === colorPicker.key) : (activeInteriorWall?.[field] ?? [])
  const activeWallPictures = onActiveWall('pictures')
  const activeWallDoors = onActiveWall('doors')
  const activeWallWindows = onActiveWall('windows')
  // a room's boundary walls are as thick as the room says (outside, or shared with a neighbour — it is the one in the middle of
  // this wall that is shown); interior walls each carry their own — see utils/wallThickness.js
  const activeThickness = !activeRoom
    ? WALL_THICKNESS
    : colorPicker.kind === 'boundary'
      ? boundaryWallThickness(activeRoom, rooms, colorPicker.key)
      : (activeInteriorWall?.thickness ?? INTERIOR_WALL_THICKNESS)

  const handleColorChange = (c) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') updateWallColor(colorPicker.roomId, colorPicker.key, c)
    else updateInteriorWall(colorPicker.roomId, colorPicker.key, paintInterior(colorPicker.face, c))
  }

  const handleThicknessChange = (meters) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') setRoomWallThickness(colorPicker.roomId, meters)
    else updateInteriorWall(colorPicker.roomId, colorPicker.key, { thickness: meters })
  }

  // how high the wall the popup is open on is, and what to tell the person about it (a shared wall is set in both rooms)
  const activeHeight = !activeRoom ? WALL_HEIGHT : colorPicker.kind === 'boundary' ? boundaryHeight(activeRoom, colorPicker.key) : interiorHeight(activeInteriorWall)
  const handleHeightChange = (meters) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') setWallHeight(colorPicker.roomId, colorPicker.key, meters)
    else setInteriorWallHeight(colorPicker.roomId, colorPicker.key, meters)
  }

  // whether the wall the popup is open on is marked load-bearing (a note: see structure.js); a wall two rooms share is marked in both
  const activeMarked = !activeRoom ? false : colorPicker.kind === 'boundary' ? isBoundaryLoadBearing(activeRoom, colorPicker.key) : isInteriorLoadBearing(activeInteriorWall)
  const handleMarkChange = (on) => {
    if (!colorPicker) return
    if (colorPicker.kind === 'boundary') setWallLoadBearing(colorPicker.roomId, colorPicker.key, on)
    else setInteriorLoadBearing(colorPicker.roomId, colorPicker.key, on)
  }

  const handleWallColorPick = (roomId, kind, key, face) => {
    const sourceRoom = rooms.find((r) => r.id === roomId)
    if (!sourceRoom) return
    const picked = getWallColor(sourceRoom, kind, key, face)
    handleColorChange(picked)
    const written = noteOf(sourceRoom, picked) // (a name and code written for that colour come with it)
    if (written && colorPicker) setColourNote(colorPicker.roomId, picked, written)
    setPickMode(false)
  }

  // what the popup does to the wall it is open on — the store finds the wall (a room's boundary wall or an interior one) itself
  const onWall = colorPicker ? { roomId: colorPicker.roomId, wall: colorPicker.key } : null
  const handleUploadPicture = (src) => onWall && addPicture(onWall.roomId, onWall.wall, src)
  // the wallpaper on each face of this wall (see utils/wallPapers.js), and what the popup does to it on the faces it is set to cover
  const wallFaces = !activeRoom ? [] : (colorPicker.kind === 'boundary' ? BOUNDARY_FACES : interiorFaces(activeInteriorWall ?? {})).filter((f) => f.key !== 'both')
  const activePapers = Object.fromEntries(
    wallFaces.map((f) => [f.key, !activeRoom ? null : colorPicker.kind === 'boundary' ? boundaryPaper(activeRoom, colorPicker.key, f.key) : interiorPaper(activeInteriorWall, f.key)])
  )
  const handleSetPaper = (faces, paper) => (onWall ? setWallPaper(onWall.roomId, onWall.wall, faces, paper) : { ok: false, reason: 'none' })
  const handleChangePaper = (faces, patch) => onWall && updateWallPaper(onWall.roomId, onWall.wall, faces, patch)
  const handleRemovePaper = (faces) => onWall && removeWallPaper(onWall.roomId, onWall.wall, faces)
  const handleUpdatePicture = (pictureId, updates) => onWall && updatePicture(onWall.roomId, pictureId, updates)
  const handleRemovePicture = (pictureId) => onWall && removePicture(onWall.roomId, pictureId)
  const handleAddDoor = (preset) => onWall && addDoor(onWall.roomId, onWall.wall, preset)
  const handleUpdateDoor = (doorId, updates) => onWall && updateDoor(onWall.roomId, doorId, updates)
  const handleRemoveDoor = (doorId) => onWall && removeDoor(onWall.roomId, doorId)
  const handleAddWindow = (preset) => onWall && addWindow(onWall.roomId, onWall.wall, preset)
  const handleUpdateWindow = (windowId, updates) => onWall && updateWindow(onWall.roomId, windowId, updates)
  const handleRemoveWindow = (windowId) => onWall && removeWindow(onWall.roomId, windowId)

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
        {/* the sky, the sun (its time of day, shadows and the Night view are the person's choices, see the Sun & lights button) and the backdrop */}
        <SceneLights workspace={color.workspace} radius={houseRadius} mobile={isMobile} />

        <Grid
          args={[100, 100]}
          position={[0, -0.01, 0]}
          raycast={() => null} // (a backdrop: nothing to pick, and a double-tap in the walkthrough must not stop at it)
          cellColor={gridColor.gridCell}
          sectionColor={gridColor.gridSection}
        />

        <WalkerPresence.Provider value={presenceRef}>
          <DoorStates.Provider value={doorStates}>
          <group position={[houseOffset[0], 0, houseOffset[1]]}>
            <RoomLights rooms={walking ? rooms : visibleRooms} level={walking ? walkStart.level : null} scope={viewsScopeKey} gapRef={gapRef} ceilingShadows={walking || roofShown} mobile={isMobile}>
            <Plot3D plot={plot} darkMode={darkMode} shadows={!walking} />
            {(walking ? rooms : visibleRooms).map((room) => (
              <FloorLift key={room.id} level={levelOf(room)} gapRef={gapRef}>
                <Room3D
                  room={room}
                  rooms={rooms}
                  floorLift={floorLifts.get(room.id) ?? 0}
                  cut={wallCut}
                  ceiling={walking || roofShown}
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
              </FloorLift>
            ))}
            {roofShown && (
              <WhileTogether gapRef={gapRef}>
                <Roof3D rooms={rooms} mode={roofMode} shadows={!walking} />
              </WhileTogether>
            )}
            {!walking && spread > 0 && Array.from({ length: levels }, (_, level) => level).filter((level) => floorShown(level, floors)).map((level) => <FloorLabel key={level} level={level} gapRef={gapRef} corner={labelCorner} color={color} />)}
            </RoomLights>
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

        <SpreadDriver gapRef={gapRef} target={walking ? 0 : spreadTarget} snap={walking} />
        <CameraRig apiRef={cameraRef} paused={walking} refitKey={spreadTarget} box={houseBox} />
        <DepthRange box={houseBox} walking={walking} />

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
            platforms={walkPlatforms}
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
            darkMode={darkMode || night}
            lampColor={walkLamp}
          />
        )}
      </Canvas>

      {walking ? (
        !leaving && (
          <WalkOverlay
            onExit={stopWalking}
            moveInputRef={moveInputRef}
            lookInputRef={lookInputRef}
            door={nearDoor === null ? null : { open: openDoors.has(nearDoor), toggle: () => toggleDoor(nearDoor) }}
            color={color}
            rooms={rooms}
            segmentsByLevel={walkSegments}
            presenceRef={presenceRef}
            offset={houseOffset}
            start={walkStart}
            entrance={walkStart.entrance}
            fullscreenRef={containerRef}
          />
        )
      ) : (
        rooms.length > 0 && (
          <div style={{ position: 'absolute', left: 'calc(12px + var(--safe-left))', bottom: 'calc(12px + var(--safe-bottom))', zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 8, maxWidth: isMobile ? 'calc(100% - 100px - var(--safe-left) - var(--safe-right))' : undefined }}>
            <RoofControl mode={roofMode} onChange={setRoofMode} note={roofNote(roofHiddenReason)} color={color} />
            <WallCutSlider cutHeight={cutHeight} unit={unit} onChange={setCutHeight} color={color} />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="pixel-btn" onClick={startWalking} title="Walk through the house in first person" style={{ ...overlayButton, background: color.brand, border: `1px solid ${color.brand}`, color: color.onBrand }}>
                🚶 Walk through
              </button>
              <button className="pixel-btn" onClick={saveImage} title="Save this view as a picture" style={{ ...overlayButton, background: color.bg, border: `1px solid ${color.text}`, color: color.text }}>
                📷 Save image
              </button>
            </div>
          </div>
        )
      )}

      {rooms.length === 0 && !walking && (
        <div
          className="pixel-shadow"
          role="status"
          style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 'min(340px, calc(100% - 32px))', boxSizing: 'border-box', zIndex: 10, background: color.bg, border: `1.5px solid ${color.text}`, borderRadius: radius.md, '--pixel-shadow-color': color.text, padding: '14px 16px', textAlign: 'center' }}
        >
          <div style={{ fontSize: 14, fontWeight: 700, color: color.text, marginBottom: 10 }}>Nothing to show in 3D yet</div>
          <button className="pixel-btn" onClick={() => useHouseStore.getState().setActiveView('2d')} style={{ ...overlayButton, minHeight: 44, background: color.brand, border: `1px solid ${color.brand}`, color: color.onBrand }}>
            Go to the 2D plan
          </button>
        </div>
      )}

      {!walking && rooms.length > 0 && (
        // (wraps, so on a narrow screen Views drops under the floor controls rather than over them; empty gaps let drags through to the 3D view)
        <div style={{ position: 'absolute', top: 12, left: 'calc(12px + var(--safe-left))', right: 'calc(12px + var(--safe-right))', zIndex: 12, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 8, pointerEvents: 'none' }}>
          {levels > 1 && (
            <FloorControls levels={levels} viewUpTo={viewUpTo} onViewUpTo={setViewUpTo} only={only} onOnly={setOnlyThis} spread={spread} onSpread={setSpread} canSpread={shown > 1} unit={unit} color={color} />
          )}
          <div style={{ position: 'relative', marginLeft: 'auto', display: 'flex', alignItems: 'flex-start', gap: 8, pointerEvents: 'none' }}>
            <LightControl rooms={rooms} north={north} darkMode={darkMode} roofOn={roofMode !== 'off'} color={color} />
            <ViewsControl cameraRef={cameraRef} house={houseBox} room={roomToLookAt} scope={viewsScopeKey} color={color} />
          </div>
        </div>
      )}

      {pickMode && (
        <div
          style={{ ...hintPillStyle(color), zIndex: 20 }}
        >
          Click a wall to pick its colour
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
            zIndex: walking ? 30 : 10, // (walking, the overlay that takes the taps is at 20: the panel goes over it)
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
              // stays at the top of the popup while its settings scroll (a short screen scrolls them), so the × and the pipette are always in reach
              position: 'sticky',
              top: -10, // past the popup's own 10px padding, which a sticky box keeps clear of (0 left a strip where the scrolled settings showed above it)
              zIndex: 2,
              margin: '-10px -10px 8px',
              padding: '10px 10px 4px',
              background: color.bg,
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
          {/* (a room's own wall has one colour on both faces; a wall drawn inside a room has two sides that are painted on their own) */}
          {colorPicker.kind !== 'boundary' && (
            <div style={{ marginBottom: 8 }}>
              <label style={popupFieldLabel(color)}>Paint which side</label>
              <FacePicker faces={interiorFaces(activeInteriorWall ?? {})} value={colorPicker.face} onChange={(face) => setColorPicker((p) => p && { ...p, face })} color={color} />
            </div>
          )}
          <ColourPicker compact value={activeColor} onChange={handleColorChange} note={noteOf(activeRoom, activeColor)} onNote={(note, forHex) => setColourNote(activeRoom.id, forHex, note)} color={color} />

          <div style={{ marginTop: 10 }}>
            <label style={popupFieldLabel(color)}>Thickness ({unit})</label>
            <DimensionInput
              valueMeters={activeThickness}
              unit={unit}
              min={MIN_WALL_THICKNESS}
              max={MAX_WALL_THICKNESS}
              step={0.005}
              decimals={3}
              onCommit={handleThicknessChange}
              style={popupInputStyle(color)}
            />
          </div>

          <div style={{ marginTop: 10 }}>
            <WallHeightControl
              compact
              name={colorPicker.kind === 'boundary' ? boundaryWallName(colorPicker.key) : 'Wall inside the room'}
              meters={activeHeight}
              unit={unit}
              color={color}
              onChange={handleHeightChange}
              note={noteFor(
                { doors: activeWallDoors, windows: activeWallWindows, pictures: activeWallPictures },
                activeHeight,
                colorPicker.kind === 'boundary' ? wallPartners(rooms, activeRoom, colorPicker.key).map((p) => p.room) : []
              )}
            />
          </div>

          <div style={{ marginTop: 10 }}>
            <LoadBearingToggle
              compact
              name={colorPicker.kind === 'boundary' ? boundaryWallName(colorPicker.key) : 'Wall inside the room'}
              marked={activeMarked}
              color={color}
              onChange={handleMarkChange}
              note={colorPicker.kind === 'boundary' ? sharedNote(wallPartners(rooms, activeRoom, colorPicker.key).map((p) => p.room)) : ''}
            />
          </div>

          <div style={{ height: 1, background: color.border, margin: '10px 0' }} />

          <WallPhotos
            key={`${colorPicker.roomId}:${colorPicker.key}`}
            color={color}
            unit={unit}
            kind={colorPicker.kind}
            face={colorPicker.face}
            faces={wallFaces}
            papers={activePapers}
            pictures={activeWallPictures}
            onFrame={handleUploadPicture}
            onPaper={handleSetPaper}
            onChangePaper={handleChangePaper}
            onRemovePaper={handleRemovePaper}
            onUpdatePicture={handleUpdatePicture}
            onRemovePicture={handleRemovePicture}
          />

          <OpeningSection
            title="Doors"
            label="door"
            presets={DOOR_PRESETS}
            firstPreset="bedroom"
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
            presets={WINDOW_PRESETS}
            tall
            firstPreset="standard"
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
        <PopupCard x={furniturePicker.x} y={furniturePicker.y} width={furniturePopupWidth} color={color} zIndex={walking ? 30 : 10}>
          <PopupHeader title="Add furniture" onClose={closeFurniturePicker} color={color} />
          <FurnitureCatalog presets={FURNITURE_PRESETS} onAdd={handleAddFurniture} color={color} unit={unit} maxHeight={furniturePickerListHeight(furniturePicker)} room={rooms.find((r) => r.id === furniturePicker.roomId) ?? null} />
        </PopupCard>
      )}
    </div>
  )
}
