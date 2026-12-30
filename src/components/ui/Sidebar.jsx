import { useEffect, useId, useRef, useState } from 'react'
import { usePicked } from '../../store/usePicked'
import useHouseStore from '../../store/useHouseStore'
import { getColors, radius } from '../../theme'
import { MIN_ROOM_SIZE } from '../../constants/floorPlan'
import { getWallKeys, MIN_NOTCH } from '../../constants/lshape'
import { FURNITURE_PRESETS } from '../../constants/furniture'
import { formatLength } from '../../utils/units'
import DimensionInput from './DimensionInput'
import { RoomPositionFields } from './PositionFields'
import FurnitureCatalog from './FurnitureCatalog'
import FurnishCard from './FurnishCard'
import SuggestionsCard from './SuggestionsCard'
import useIsMobile from '../../hooks/useIsMobile'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import useIsTouchScreen from '../../hooks/useIsTouchScreen'
import useDesktopPanel from '../../hooks/useDesktopPanel'
import CollapsibleSection from './CollapsibleSection'
import ColourNote from './ColourNote'
import ColourPicker from './ColourPicker'
import FacePicker from './FacePicker'
import { BOUNDARY_FACES, faceColour, interiorFaceColour, interiorFaces, paintInterior } from '../../utils/wallFaces'
import MaterialLibrary from './MaterialLibrary'
import WallFinishLibrary from './WallFinishLibrary'
import { noteOf, noteText } from '../../utils/paintColours'
import { MAX_WALL_THICKNESS, MIN_WALL_THICKNESS } from '../../utils/wallGeometry'
import { furnitureInTheWay, inTheWayText } from '../../utils/clearance'
import { choiceButtonStyle, SLIM_BAR_HEIGHT, smallSolidButtonStyle, textInputStyle } from './uiStyles'
import { FLOOR_MATERIALS } from '../../constants/floors'
import StairsSection from './StairsSection'
import RoomJoinSplit, { JoinSelectedPair } from './RoomJoinSplit'
import AreaSummary from './AreaSummary'
import PlotCard from './PlotCard'
import CopyFlipCard from './CopyFlipCard'
import BriefCard from './BriefCard'
import LightAirCard from './LightAirCard'
import VastuCard from './VastuCard'
import WallThickness, { RoomWallThickness } from './WallThickness'
import { RoomWallHeights, WallHeightControl } from './WallHeight'
import { LoadBearingToggle, RoomLoadBearing, RoomStructure } from './Structure'
import { boundaryWallPhrase, deleteRoomsQuestion, interiorWallPhrase, isBoundaryLoadBearing, isInteriorLoadBearing } from '../../utils/structure'
import { interiorHeight, noteFor, wallPartners } from '../../utils/wallHeight'
import { OpeningItemRow, PresetPicker } from './OpeningRows'
import { DOOR_PRESETS, WINDOW_PRESETS, presetLabel } from '../../constants/openings'
import { MAX_LEVELS, levelCount, levelName, roomsOnLevel } from '../../constants/levels'

const getSectionHeader = (color) => ({
  fontSize: 11,
  fontWeight: 700,
  color: color.muted,
  textTransform: 'uppercase',
  letterSpacing: 0.6,
})

const getFieldLabel = (color) => ({
  fontSize: 12,
  color: color.muted,
  display: 'block',
  marginBottom: 6,
})

const getSecondaryButton = (color) => ({
  width: '100%',
  padding: '9px',
  background: color.bg,
  border: `1px solid ${color.text}`,
  borderRadius: radius.pill,
  color: color.text,
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 700,
})

// how far a finger has to travel down the phone sheet's top bar to fold it away
const SWIPE_CLOSE_PX = 40

const WALL_LABELS = {
  top: 'Top',
  bottom: 'Bottom',
  left: 'Left',
  right: 'Right',
  notchV: 'Notch (side)',
  notchH: 'Notch (top)',
}

function WallToggles({ room, toggleWall, color }) {
  const fieldLabel = getFieldLabel(color)
  const wallKeys = getWallKeys(room)
  return (
    <div>
      <label style={fieldLabel}>Walls</label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {wallKeys.map((key) => {
          const present = room.walls[key]
          return (
            <button
              key={key}
              className="pixel-btn"
              onClick={() => {
                // a wall marked load-bearing is only taken away when the person says so
                if (present && isBoundaryLoadBearing(room, key) && !window.confirm(`This wall is marked load-bearing (${boundaryWallPhrase(room, key)}). Remove it anyway? Its doors and windows go with it.`)) return
                toggleWall(room.id, key)
              }}
              style={{
                padding: '7px 0',
                borderRadius: radius.sm,
                border: `1px solid ${present ? color.brand : color.border}`,
                background: present ? color.brandTint : color.bg,
                color: present ? color.brand : color.muted,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: present ? 700 : 500,
              }}
            >
              {WALL_LABELS[key]} wall {present ? '✓' : ''}
            </button>
          )
        })}
      </div>
      <div style={{ fontSize: 11, color: color.muted, marginTop: 6 }}>
        Toggle a side to add or remove a wall wherever the floor is present. In the 2D view,
        double-click a wall to type its exact length.
      </div>
    </div>
  )
}

function WallColorSwatches({ room, availableWalls, updateWallColor, setColourNote, colorTarget, setColorTarget, color }) {
  const fieldLabel = getFieldLabel(color)
  const noteId = useId()
  const [face, setFace] = useState('inside') // the side the colour goes on: each face of a wall is painted on its own
  const paintOf = (key) => faceColour(room, key, face)

  if (availableWalls.length === 0) return null
  const openKey = availableWalls.find((key) => colorTarget === `boundary:${key}`)

  return (
    <div>
      <label style={fieldLabel}>Per-wall colour</label>
      <div style={{ marginBottom: 6 }}>
        <FacePicker faces={BOUNDARY_FACES} value={face} onChange={setFace} color={color} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {availableWalls.map((key) => {
          const target = `boundary:${key}`
          const isOpen = colorTarget === target
          return (
            <div key={key}>
              <button
                type="button"
                aria-label={`Colour of the ${WALL_LABELS[key].toLowerCase()} wall`}
                aria-expanded={isOpen}
                aria-describedby={`${noteId}${key}`}
                onClick={() => setColorTarget(isOpen ? null : target)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  width: '100%',
                  padding: '6px 8px',
                  borderRadius: radius.sm,
                  border: isOpen ? `2px solid ${color.brand}` : `1px solid ${color.border}`,
                  background: 'transparent',
                  textAlign: 'left',
                  cursor: 'pointer',
                  fontSize: 11,
                  color: color.text,
                }}
              >
                <div
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 3,
                    background: paintOf(key),
                    border: `1px solid ${color.border}`,
                    flexShrink: 0,
                  }}
                />
                {WALL_LABELS[key]}
              </button>
              <ColourNote id={`${noteId}${key}`} value={paintOf(key)} note={noteOf(room, paintOf(key))} />
            </div>
          )
        })}
      </div>
      {openKey && (
        // (under the grid, the width of the panel: the picker's name, code and swatch lists do not fit in half of it)
        <div style={{ marginTop: 8 }}>
          <ColourPicker
            value={paintOf(openKey)}
            onChange={(c) => updateWallColor(room.id, openKey, c, face)}
            note={noteOf(room, paintOf(openKey))}
            onNote={(note, forHex) => setColourNote(room.id, forHex, note)}
            color={color}
          />
        </div>
      )}
    </div>
  )
}

// What a room with no wall at all (an open-plan room) offers in place of a dead end: a doorway or window needs a wall, so
// give it one — switch a side back on, or put a partial wall inside the room (doors and windows go on those too)
function NoWallsHelp({ noun, help, color }) {
  const reach = { minHeight: 44, borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 12, padding: '6px 8px' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 12, color: color.text, lineHeight: 1.4 }}>
        This room is open on every side, so there is no wall for {noun} yet. Give it one:
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {help.wallKeys.map((key) => (
          <button key={key} className="pixel-btn" onClick={() => help.turnOn(key)} style={reach}>
            Switch on the {WALL_LABELS[key].toLowerCase()} wall
          </button>
        ))}
      </div>
      <button className="pixel-btn" onClick={help.addPartialWall} style={reach}>
        Add a partial wall inside the room
      </button>
      {help.hasPartialWall && (
        <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
          This room has a partial wall already: {noun} can go on it, under Interior walls below.
        </div>
      )}
    </div>
  )
}

function OpeningList({ title, noun, help, items, presets, tall, firstPreset, availableWalls, onAdd, onUpdate, onRemove, wallChoice, setWallChoice, minWidth, minHeight, showPosition, flippable, color, unit }) {
  const fieldLabel = getFieldLabel(color)
  const inputStyle = textInputStyle(color)
  const [preset, setPreset] = useState(firstPreset)
  const reach = useIsTouchScreen() ? { minHeight: 44 } : {} // a fingertip's height, where there is a finger

  return (
    <div>
      <label style={fieldLabel}>{title}</label>

      {availableWalls.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <PresetPicker presets={presets} value={preset} onChange={setPreset} label={`Kind of ${title === 'Windows' ? 'window' : 'door'} to add`} tall={tall} color={color} unit={unit} />
          <div style={{ display: 'flex', gap: 6 }}>
            <select
              aria-label={`Wall for the new ${title.toLowerCase()}`}
              value={wallChoice}
              onChange={(e) => setWallChoice(e.target.value)}
              style={{ ...inputStyle, ...reach, flex: 1 }}
            >
              {availableWalls.map((key) => (
                <option key={key} value={key}>
                  {WALL_LABELS[key]} wall
                </option>
              ))}
            </select>
            <button
              className="pixel-btn"
              onClick={() => onAdd(wallChoice, preset)}
              style={{ ...smallSolidButtonStyle(color, '0 12px'), ...reach }}
            >
              + Add
            </button>
          </div>
        </div>
      ) : (
        <NoWallsHelp noun={noun} help={help} color={color} />
      )}

      {items.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
          {items.map((item) => (
            <OpeningItemRow
              key={item.id}
              item={item}
              title={[presetLabel(presets, item), WALL_LABELS[item.wall]].filter(Boolean).join(' · ')}
              onUpdate={onUpdate}
              onRemove={onRemove}
              minWidth={minWidth}
              minHeight={minHeight}
              showPosition={showPosition}
              flippable={flippable}
              color={color}
              unit={unit}
              removeLabel={`Remove ${title.toLowerCase()}`}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function InteriorWallCard({ room, wall, actions, colorTarget, setColorTarget, color, unit }) {
  const fieldLabel = getFieldLabel(color)
  const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  const colorTargetKey = `interior:${wall.id}`
  const isColorOpen = colorTarget === colorTargetKey
  const [face, setFace] = useState('front') // the side the colour goes on: each face of a wall is painted on its own
  const wallColorValue = interiorFaceColour(room, wall, face)
  const noteId = useId()

  const addButtonStyle = {
    flex: 1,
    padding: '6px 0',
    background: color.bg,
    border: `1px solid ${color.border}`,
    borderRadius: radius.sm,
    color: color.text,
    cursor: 'pointer',
    fontSize: 11,
    fontWeight: 600,
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        background: color.bg,
        border: `1px solid ${color.border}`,
        borderRadius: radius.sm,
        padding: 8,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ flex: 1, fontSize: 12, color: color.text }}>Wall · {formatLength(length, unit)}</span>
        <button
          type="button"
          onClick={() => setColorTarget(isColorOpen ? null : colorTargetKey)}
          title="Wall colour"
          aria-label="Wall colour"
          aria-expanded={isColorOpen}
          aria-describedby={noteId}
          style={{
            width: 18,
            height: 18,
            padding: 0,
            borderRadius: radius.sm,
            background: wallColorValue,
            border: isColorOpen ? `2px solid ${color.brand}` : `1px solid ${color.border}`,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        />
        <ColourNote id={noteId} value={wallColorValue} note={noteOf(room, wallColorValue)} />
        <span style={{ color: color.muted, fontSize: 11 }}>Thickness</span>
        <DimensionInput
          label="Wall thickness"
          valueMeters={wall.thickness}
          unit={unit}
          min={MIN_WALL_THICKNESS}
          max={MAX_WALL_THICKNESS}
          step={0.005}
          decimals={3}
          onCommit={(meters) => actions.updateInteriorWall(room.id, wall.id, { thickness: meters })}
          style={{ width: 52, padding: '4px 6px', fontSize: 12, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, background: color.surface, color: color.text }}
        />
        <button
          onClick={() => {
            if (isInteriorLoadBearing(wall) && !window.confirm(`This wall is marked load-bearing (${interiorWallPhrase(room, wall)}). Delete it anyway? Its doors, windows and pictures go with it.`)) return
            actions.removeInteriorWall(room.id, wall.id)
          }}
          style={{ background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px' }}
          aria-label="Remove interior wall"
          title="Remove interior wall"
        >
          ×
        </button>
      </div>

      {isColorOpen && (
        <>
          <FacePicker faces={interiorFaces(wall)} value={face} onChange={setFace} color={color} />
          <ColourPicker
            value={wallColorValue}
            onChange={(c) => actions.updateInteriorWall(room.id, wall.id, paintInterior(face, c))}
            note={noteOf(room, wallColorValue)}
            onNote={(note, forHex) => actions.setColourNote(room.id, forHex, note)}
            color={color}
          />
        </>
      )}

      <WallHeightControl
        name="Wall inside the room"
        meters={interiorHeight(wall)}
        unit={unit}
        color={color}
        onChange={(meters) => actions.setInteriorWallHeight(room.id, wall.id, meters)}
        note={noteFor(wall, interiorHeight(wall), [])}
      />

      <LoadBearingToggle name="Wall inside the room" marked={isInteriorLoadBearing(wall)} color={color} onChange={(on) => actions.setInteriorLoadBearing(room.id, wall.id, on)} />

      <div style={{ display: 'flex', gap: 6 }}>
        <button className="pixel-btn" onClick={() => actions.addDoor(room.id, wall.id)} style={addButtonStyle}>
          + Add door
        </button>
        <button className="pixel-btn" onClick={() => actions.addWindow(room.id, wall.id)} style={addButtonStyle}>
          + Add window
        </button>
      </div>

      {[
        ['Doors', wall.doors, { minWidth: 0.3, flippable: true }, 'door', actions.updateDoor, actions.removeDoor],
        ['Windows', wall.windows, { minWidth: 0.2, minHeight: 0.2 }, 'window', actions.updateWindow, actions.removeWindow],
      ].map(
        ([title, items, limits, noun, update, remove]) =>
          items.length > 0 && (
            <div key={title} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ ...fieldLabel, marginBottom: 0 }}>{title}</label>
              {items.map((item) => (
                <OpeningItemRow
                  key={item.id}
                  item={item}
                  {...limits}
                  showPosition
                  color={color}
                  unit={unit}
                  removeLabel={`Remove ${noun}`}
                  onUpdate={(id, updates) => update(room.id, id, updates)}
                  onRemove={(id) => remove(room.id, id)}
                />
              ))}
            </div>
          )
      )}
    </div>
  )
}

function FurnitureRow({ item, warning, onDuplicate, onRemove, color }) {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
        fontSize: 12,
        background: color.surface,
        borderRadius: radius.sm,
        padding: '6px 8px',
      }}
    >
      <div style={{ width: 10, height: 10, borderRadius: 2, background: item.color, flexShrink: 0 }} />
      <span style={{ flex: 1, color: color.text }}>{item.label}</span>
      <button
        onClick={() => onDuplicate(item.id)}
        style={{ background: 'transparent', border: 'none', color: color.muted, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px' }}
        aria-label={`Duplicate ${item.label}`}
        title="Duplicate"
      >
        ⧉
      </button>
      <button
        onClick={() => onRemove(item.id)}
        style={{ background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px' }}
        aria-label={`Remove ${item.label}`}
        title="Remove"
      >
        ×
      </button>
      {warning && <div style={{ flexBasis: '100%', fontSize: 11, color: color.danger }}>⚠ {warning}</div>}
    </div>
  )
}

// a colour swatch that opens a picker underneath when clicked; `target` is its key in `colorTarget`
function ColorField({ label, value, target, colorTarget, setColorTarget, onChange, color, note = null, onNote, others, onCopy, copyLabel }) {
  const open = colorTarget === target
  const noteId = useId()
  return (
    <div>
      <label style={getFieldLabel(color)}>{label}</label>
      <button
        type="button"
        aria-label={`${label}: choose a colour`}
        title={`${label}: choose a colour`}
        aria-expanded={open}
        aria-describedby={noteId}
        onClick={() => setColorTarget(open ? null : target)}
        style={{
          display: 'block',
          padding: 0,
          width: '100%',
          height: 36,
          borderRadius: radius.sm,
          background: value,
          cursor: 'pointer',
          border: open ? `2px solid ${color.brand}` : `1px solid ${color.border}`,
        }}
      />
      <ColourNote id={noteId} value={value} note={note} />
      <div data-colour-caption style={{ fontSize: 11, color: color.muted, marginTop: 4, overflowWrap: 'anywhere' }}>
        {noteText(note) ? `${noteText(note)} · ${String(value).toLowerCase()}` : String(value).toLowerCase()}
      </div>
      {open && (
        <div style={{ marginTop: 8 }}>
          <ColourPicker value={value} onChange={onChange} note={note} onNote={onNote} others={others} onCopy={onCopy} copyLabel={copyLabel} color={color} />
        </div>
      )}
    </div>
  )
}

export default function Sidebar() {
  const { rooms, selectedRoomId, selectedBoundaryWallKey, selectedInteriorWallId, activeLevel, darkMode, unit, activeView, plot } = useHouseStore(
    usePicked('rooms', 'selectedRoomId', 'selectedBoundaryWallKey', 'selectedInteriorWallId', 'activeLevel', 'darkMode', 'unit', 'activeView', 'plot')
  )
  // the store's actions never change, so they are read once here rather than selected (and listed again) above
  const {
    selectRoom, updateRoomColor, updateRoom, resetQuadShape, updateWallColor, addRoom, addFloor, removeRoom,
    duplicateRoom, setRoomLocked, setActiveLevel, addLevel, removeLevel, addStairs, addStairsOutside, updateStairs, removeStairs, tidyUp, toggleWall,
    addDoor, updateDoor, removeDoor, addWindow, updateWindow, removeWindow, addInteriorWall, updateInteriorWall,
    removeInteriorWall, addFurniture, duplicateFurniture, removeFurniture, setWallThickness, setRoomWallThickness, setPlot,
    selectBoundaryWall, setWallHeight, setInteriorWallHeight, setWallLoadBearing, setInteriorLoadBearing, setColourNote, copyColourToRooms, applyFloorFinish, applyWallFinish,
  } = useHouseStore.getState()
  const interiorWallActions = { updateInteriorWall, setInteriorWallHeight, setInteriorLoadBearing, setColourNote, removeInteriorWall, addDoor, updateDoor, removeDoor, addWindow, updateWindow, removeWindow }

  const color = getColors(darkMode)
  const sectionHeader = getSectionHeader(color)
  const fieldLabel = getFieldLabel(color)
  const inputStyle = textInputStyle(color)
  const secondaryButton = getSecondaryButton(color)

  const [colorTarget, setColorTarget] = useState(null)
  const [hoveredRoomId, setHoveredRoomId] = useState(null)
  const [doorWallChoice, setDoorWallChoice] = useState('top')
  const [windowWallChoice, setWindowWallChoice] = useState('top')
  const [newRoomShape, setNewRoomShape] = useState('rect')
  const [tidyMessage, setTidyMessage] = useState(null)
  const isMobile = useIsMobile()
  // on a wide computer screen the panel gets more room (and, on a very wide one, two columns); its settings fold away
  // from a heading on anything but a phone, where the sheet stays as it was
  const { twoColumns, width: panelWidth } = useDesktopPanel()
  const foldable = !isMobile
  const section = { color, sectionHeader, collapsible: foldable }
  // two columns: each scrolls by itself, so the room list stays in reach while a room is being edited beside it
  const columnStyle = { flex: '1 1 0', minWidth: 0, minHeight: 0, overflowY: 'auto' }
  const listColumn = twoColumns ? { ...columnStyle, paddingRight: 24, borderRight: `1px solid ${color.border}` } : undefined
  const editColumn = twoColumns ? { ...columnStyle, paddingRight: 4 } : null
  // sideways phone: the panel slides in from the right so the plan stays visible and usable beside
  // it, instead of a bottom sheet covering most of a screen that is only ~390px tall
  const sidePanel = useIsLandscapePhone()
  const [mobileOpen, setMobileOpen] = useState(false)
  const walking = useHouseStore((s) => s.walking)
  const panelRef = useRef(null) // the panel that scrolls, and the room's settings in it
  const editRef = useRef(null)

  // A room picked (in the list, on the plan or in 3D) brings its settings into view: they sit far below the list and the cards, so
  // without this a pick seems to do nothing. Also when the phone's sheet or the sideways panel is opened with a room already picked.
  // (In two columns the settings stand beside the list, in sight already.)
  useEffect(() => {
    const panel = panelRef.current
    const block = editRef.current
    if (!selectedRoomId || twoColumns || !panel || !block) return
    const top = panel.scrollTop + block.getBoundingClientRect().top - panel.getBoundingClientRect().top - panel.clientTop
    // (at once, not gliding: a long glide is slow on a slow device, and the settings should be there when the panel is looked at)
    if (panel.scrollTo) panel.scrollTo({ top, behavior: 'auto' })
    else panel.scrollTop = top
  }, [selectedRoomId, mobileOpen, twoColumns])

  // a finger dragged down the sheet's top bar folds it away (touch-action none on that bar keeps the page from scrolling instead)
  const swipeStart = useRef(null)
  const swipeDownToClose = {
    onPointerDown: (e) => { swipeStart.current = e.clientY },
    onPointerUp: (e) => {
      if (swipeStart.current != null && e.clientY - swipeStart.current > SWIPE_CLOSE_PX) setMobileOpen(false)
      swipeStart.current = null
    },
    onPointerCancel: () => { swipeStart.current = null },
  }

  const keepClosed = useRef(false) // set when a room is added from the sheet: it folds away to show the room, and stays down
  // a room added from the plan itself (the empty plot's buttons) is selected and brought into view in the same step: the sheet
  // stays where it is, as it does for the Add buttons above
  const revealRoomId = useHouseStore((s) => s.revealRoomId)
  const justAdded = useRef(null)
  justAdded.current = revealRoomId
  // opens the drawer automatically when a room gets selected on the 2D plan. Not in 3D: there, double-
  // tapping a wall selects its room and opens a popup the drawer would cover. Not in the side panel
  // either: it would slide over half the plan on every tap, so there it opens from the ⚙ button
  useEffect(() => {
    if (keepClosed.current) {
      keepClosed.current = false
      return
    }
    if (justAdded.current && justAdded.current === selectedRoomId) return
    if (isMobile && !sidePanel && selectedRoomId && activeView === '2d') setMobileOpen(true)
  }, [isMobile, sidePanel, selectedRoomId, activeView])

  // a room just added is ready to be named: its name field takes focus (not on a touch screen, where that would
  // raise the keyboard over the plan before you have seen the new room)
  const touchScreen = useIsTouchScreen()
  const nameField = useRef(null)
  const [renameNext, setRenameNext] = useState(false)
  useEffect(() => {
    if (!renameNext || !nameField.current) return
    nameField.current.focus()
    nameField.current.select()
    setRenameNext(false)
  }, [renameNext, selectedRoomId])
  const addAndRename = (add) => {
    add()
    setRenameNext(!touchScreen)
    if (isMobile && !sidePanel) {
      // the bottom sheet covers most of the plan: fold it away so the new room can be seen where it landed
      keepClosed.current = true
      setMobileOpen(false)
    }
  }

  useEffect(() => {
    if (activeView === '3d') setMobileOpen(false)
  }, [activeView])

  // after a room is joined or split from the sheet on a phone held upright, the sheet folds away so the result can be seen
  const showResult = () => {
    if (isMobile && !sidePanel) setMobileOpen(false)
  }

  useEffect(() => {
    if (!tidyMessage) return
    const timer = setTimeout(() => setTidyMessage(null), 3500)
    return () => clearTimeout(timer)
  }, [tidyMessage])

  const levels = levelCount(rooms)
  const levelRooms = roomsOnLevel(rooms, activeLevel)
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId)
  const availableWalls = selectedRoom ? getWallKeys(selectedRoom).filter((key) => selectedRoom.walls[key]) : []
  const noWallsHelp = selectedRoom && {
    wallKeys: getWallKeys(selectedRoom),
    hasPartialWall: (selectedRoom.interiorWalls ?? []).length > 0,
    turnOn: (key) => toggleWall(selectedRoom.id, key),
    addPartialWall: () => addInteriorWall(selectedRoom.id),
  }
  // what a colour field adds to its picker for this room: the name and code written for the colour, and a way to use it in the other rooms
  const colourNotes = (hex, slot, words) => ({
    note: noteOf(selectedRoom, hex),
    onNote: (note, forHex) => setColourNote(selectedRoom.id, forHex ?? hex, note),
    others: rooms.filter((r) => r.id !== selectedRoom.id).map((r) => ({ id: r.id, name: r.name })),
    onCopy: (ids) => copyColourToRooms(ids, slot, hex, noteOf(selectedRoom, hex)),
    copyLabel: words,
  })
  const blockedFurniture = selectedRoom ? furnitureInTheWay(selectedRoom) : new Map() // (pieces standing in front of one of its doors)
  const doorWall = availableWalls.includes(doorWallChoice) ? doorWallChoice : availableWalls[0]
  const windowWall = availableWalls.includes(windowWallChoice) ? windowWallChoice : availableWalls[0]

  useEffect(() => {
    if (selectedBoundaryWallKey) setColorTarget(`boundary:${selectedBoundaryWallKey}`)
  }, [selectedBoundaryWallKey])

  useEffect(() => {
    if (selectedInteriorWallId) setColorTarget(`interior:${selectedInteriorWallId}`)
  }, [selectedInteriorWallId])

  if (isMobile && !mobileOpen) {
    if (walking) return null // the Run button lives where ⚙ does, and there is nothing to edit while walking
    return (
      <button
        className="pixel-btn"
        onClick={() => setMobileOpen(true)}
        aria-label="Open room properties"
        title="Room options"
        style={{
          position: 'fixed',
          right: 'calc(16px + var(--safe-right))',
          bottom: 'calc(16px + var(--safe-bottom))',
          width: sidePanel ? 44 : 48,
          height: sidePanel ? 44 : 48,
          borderRadius: '50%',
          border: `1.5px solid ${color.text}`,
          background: color.brand,
          color: color.onBrand,
          fontSize: 20,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 2px 10px rgba(0,0,0,0.25)',
          zIndex: 30,
        }}
      >
        ⚙
      </button>
    )
  }

  return (
    <>
      {isMobile && !sidePanel && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 30 }}
        />
      )}
      <div
      ref={panelRef}
      data-roomy
      role="complementary"
      aria-label="Rooms and settings"
      style={{
        ...(sidePanel
          ? {
              // a panel down the right side, from under the top bar (so its ⋯ menu button stays reachable) to the home bar
              width: 'min(320px, 50vw)',
              position: 'fixed',
              top: `calc(var(--safe-top) + ${SLIM_BAR_HEIGHT}px)`,
              right: 0,
              bottom: 0,
              borderRadius: '16px 0 0 0',
              borderLeft: `1px solid ${color.border}`,
              padding: '12px calc(16px + var(--safe-right)) calc(12px + var(--safe-bottom)) 16px',
              zIndex: 31,
            }
          : {
              width: isMobile ? '100%' : panelWidth,
              height: isMobile ? 'min(75dvh, 560px)' : '100%',
              maxHeight: isMobile ? '75dvh' : undefined,
              position: isMobile ? 'fixed' : 'static',
              left: isMobile ? 0 : undefined,
              right: isMobile ? 0 : undefined,
              bottom: isMobile ? 0 : undefined,
              borderRadius: isMobile ? '16px 16px 0 0' : 0,
              zIndex: isMobile ? 31 : undefined,
              borderLeft: isMobile ? 'none' : `1px solid ${color.border}`,
              borderTop: isMobile ? `1px solid ${color.border}` : 'none',
              padding: isMobile ? '20px 16px calc(20px + var(--safe-bottom))' : '20px calc(16px + var(--safe-right)) calc(20px + var(--safe-bottom)) 16px', // (a tablet's corners and home bar)
            }),
        background: color.bg,
        color: color.text,
        display: 'flex',
        flexDirection: twoColumns ? 'row' : 'column',
        gap: twoColumns ? 24 : 20,
        overflowY: twoColumns ? 'hidden' : 'auto',
        boxSizing: 'border-box',
      }}
    >
      {sidePanel && (
        <button
          className="pixel-btn"
          onClick={() => setMobileOpen(false)}
          aria-label="Close"
          title="Close"
          style={{ alignSelf: 'flex-end', margin: '-4px 0 -12px', background: 'transparent', border: 'none', color: color.muted, cursor: 'pointer', fontSize: 22, lineHeight: 1, padding: '2px 6px' }}
        >
          ×
        </button>
      )}
      {isMobile && !sidePanel && (
        // the sheet's top bar: a tap, a swipe down, or the × folds it away (the plan above it also does)
        <div
          onClick={() => setMobileOpen(false)}
          {...swipeDownToClose}
          style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center', height: 36, margin: '-14px 0 -8px', cursor: 'pointer', touchAction: 'none' }}
        >
          <div style={{ width: 36, height: 4, borderRadius: 2, background: color.border }} />
          <button
            className="pixel-btn"
            onClick={(e) => { e.stopPropagation(); setMobileOpen(false) }}
            aria-label="Close"
            title="Close"
            style={{ position: 'absolute', right: -8, top: -4, width: 44, height: 44, background: 'transparent', border: 'none', color: color.muted, cursor: 'pointer', fontSize: 24, lineHeight: 1, padding: 0 }}
          >
            ×
          </button>
        </div>
      )}

      <div style={listColumn}>
        {/* two rooms picked together on the plan: offered a join, at the top where it is seen */}
        <JoinSelectedPair onResult={showResult} />

        {/* the floors of the house: pick one to edit, add another above, or take one away */}
        <div style={{ ...sectionHeader, marginBottom: 8 }}>Floors</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {Array.from({ length: levels }, (_, level) => {
            const active = level === activeLevel
            return (
              <button
                key={level}
                className="pixel-btn"
                aria-pressed={active}
                onClick={() => setActiveLevel(level)}
                style={choiceButtonStyle(color, active, '6px 10px')}
              >
                {levelName(level)}
              </button>
            )
          })}
        </div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          {levels < MAX_LEVELS && (
            <button
              className="pixel-btn"
              title="Add a floor above the top one, starting from the outline of the floor below"
              onClick={addLevel}
              style={{ ...secondaryButton, padding: '7px' }}
            >
              + Add a floor above
            </button>
          )}
          {levels > 1 && (
            <button
              className="pixel-btn"
              title="Remove this floor and everything on it"
              onClick={() => {
                if (window.confirm(`Remove the ${levelName(activeLevel).toLowerCase()} and all its rooms? This can't be undone.`)) removeLevel(activeLevel)
              }}
              style={{ ...secondaryButton, padding: '7px', borderColor: color.danger, color: color.danger }}
            >
              Remove this floor
            </button>
          )}
        </div>

        <div style={{ ...sectionHeader, marginBottom: 10 }}>Rooms{levels > 1 ? ` — ${levelName(activeLevel)}` : ''}</div>

        {levelRooms.length === 0 && (
          <div role="status" style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, padding: '2px 12px 6px' }}>
            No rooms on {levels > 1 ? 'this floor' : 'the plan'} yet. Pick a shape and press + Add room below.
          </div>
        )}

        {levelRooms.map((room) => {
          const isSelected = room.id === selectedRoomId
          const isHovered = room.id === hoveredRoomId

          return (
            <button
              key={room.id}
              type="button"
              className="room-row"
              aria-pressed={isSelected}
              onClick={() => {
                selectRoom(room.id)
                setColorTarget(null)
              }}
              onMouseEnter={() => setHoveredRoomId(room.id)}
              onMouseLeave={() => setHoveredRoomId(null)}
              style={{
                width: '100%',
                textAlign: 'left',
                borderTop: 'none',
                borderRight: 'none',
                borderBottom: 'none',
                borderLeft: `3px solid ${isSelected ? color.brand : 'transparent'}`,
                padding: '9px 12px',
                borderRadius: radius.sm,
                marginBottom: 2,
                cursor: 'pointer',
                background: isSelected
                  ? color.brandTint
                  : isHovered
                    ? color.surface
                    : 'transparent',
                color: isSelected ? color.brand : color.text,
                fontWeight: isSelected ? 700 : 400,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                transition: 'background 0.12s',
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  display: 'block',
                  width: 12,
                  height: 12,
                  borderRadius: 2,
                  background: room.wallColor,
                  border: `1px solid ${color.border}`,
                  flexShrink: 0,
                }}
              />
              {room.name}
              {room.locked && (
                <span role="img" aria-label="locked" title="Locked: it won't move or resize when dragged" style={{ marginLeft: 'auto', fontSize: 12 }}>
                  🔒
                </span>
              )}
            </button>
          )
        })}

        <div style={{ marginTop: 12 }}>
          <label style={{ ...fieldLabel, marginBottom: 6 }}>Room shape</label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
            {[
              { key: 'rect', label: 'Rectangle' },
              { key: 'L', label: 'L shape' },
              { key: 'quad', label: 'Quad' },
            ].map(({ key, label }) => {
              const active = newRoomShape === key
              return (
                <button
                  key={key}
                  className="pixel-btn"
                  onClick={() => setNewRoomShape(key)}
                  style={choiceButtonStyle(color, active, '7px 0')}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <button className="pixel-btn" data-tour="add-room" onClick={() => addAndRename(() => addRoom(newRoomShape))} style={secondaryButton}>
            + Add room
          </button>
          <button className="pixel-btn" onClick={() => addAndRename(addFloor)} style={secondaryButton}>
            + Add open area (no walls)
          </button>
          <button
            className="pixel-btn"
            title="Nudge rooms that are a few centimetres off into line, so neighbours sit flush"
            onClick={() => {
              const moved = tidyUp()
              setTidyMessage(moved === 0 ? 'Everything is already lined up.' : `Lined up ${moved} room${moved === 1 ? '' : 's'}.`)
            }}
            style={secondaryButton}
          >
            Tidy up rooms
          </button>
          {tidyMessage && (
            <div role="status" style={{ fontSize: 11, color: color.muted, textAlign: 'center' }}>
              {tidyMessage}
            </div>
          )}
        </div>

        <CopyFlipCard color={color} sectionHeader={sectionHeader} />

        <WallThickness rooms={rooms} unit={unit} color={color} sectionHeader={sectionHeader} onChange={setWallThickness} />

        <PlotCard rooms={rooms} plot={plot} unit={unit} color={color} sectionHeader={sectionHeader} onChange={setPlot} />

        <AreaSummary rooms={rooms} activeLevel={activeLevel} unit={unit} color={color} sectionHeader={sectionHeader} plot={plot} />

        <LightAirCard color={color} sectionHeader={sectionHeader} />

        <VastuCard color={color} sectionHeader={sectionHeader} />

        <BriefCard color={color} sectionHeader={sectionHeader} />
      </div>

      {selectedRoom && (
        <div ref={editRef} style={{ display: 'flex', flexDirection: 'column', gap: 16, ...editColumn }}>
          {!twoColumns && <div style={{ height: 1, background: color.border }} />}

          {/* the heading stays at the top of the panel while its settings scroll under it, with a way to put the room down again (its top is set past the panel's own padding, which a sticky box keeps clear of) */}
          <div style={{ position: 'sticky', top: twoColumns ? 0 : sidePanel ? -12 : -20, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '4px 0', background: color.bg }}>
            <div style={{ ...sectionHeader, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Edit: {selectedRoom.name}</div>
            <button
              className="pixel-btn"
              aria-label="Done editing this room"
              title="Done: stop editing this room and show the list again"
              onClick={() => {
                selectRoom(null)
                setColorTarget(null)
              }}
              style={{ ...secondaryButton, width: 'auto', flexShrink: 0, padding: '4px 12px' }}
            >
              Done
            </button>
          </div>

          <div>
            <button className="pixel-btn" onClick={() => setRoomLocked(selectedRoom.id, !selectedRoom.locked)} style={selectedRoom.locked ? { ...secondaryButton, borderColor: color.brand, color: color.brand } : secondaryButton}>
              {selectedRoom.locked ? 'Unlock this room' : 'Lock this room'}
            </button>
            <div style={{ fontSize: 11, color: color.muted, marginTop: 6, lineHeight: 1.4 }}>
              {selectedRoom.locked
                ? 'Locked: dragging will not move, resize or turn it. Its furniture, doors and windows can still be edited.'
                : 'Lock it to stop it being moved or resized by accident while you work on the rooms around it.'}
            </div>
          </div>

          <RoomJoinSplit key={selectedRoom.id} room={selectedRoom} onResult={showResult} />

          <div>
            <label style={fieldLabel}>Room name</label>
            <input
              ref={nameField}
              aria-label="Room name"
              value={selectedRoom.name}
              onChange={(e) => updateRoom(selectedRoom.id, { name: e.target.value })}
              style={inputStyle}
            />
          </div>

          <CollapsibleSection id="colours" title="Colours and floor" {...section}>
          <ColorField label="Wall colour" value={selectedRoom.wallColor} target="wall" colorTarget={colorTarget} setColorTarget={setColorTarget} onChange={(c) => updateRoomColor(selectedRoom.id, 'wallColor', c)} color={color} {...colourNotes(selectedRoom.wallColor, 'wallColor', 'wall colour')} />

          <div>
            <ColorField label="Outside wall colour" value={selectedRoom.exteriorColor ?? selectedRoom.wallColor} target="exterior" colorTarget={colorTarget} setColorTarget={setColorTarget} onChange={(c) => updateRoom(selectedRoom.id, { exteriorColor: c })} color={color} {...colourNotes(selectedRoom.exteriorColor ?? selectedRoom.wallColor, 'exteriorColor', 'outside wall colour')} />
            {selectedRoom.exteriorColor && (
              <button
                className="pixel-btn"
                onClick={() => updateRoom(selectedRoom.id, { exteriorColor: undefined })}
                style={{ marginTop: 6, background: 'transparent', border: 'none', color: color.brand, cursor: 'pointer', fontSize: 11, fontWeight: 700, padding: 0 }}
              >
                Same as the inside
              </button>
            )}
          </div>

          <WallFinishLibrary room={selectedRoom} rooms={rooms} color={color} onApply={applyWallFinish} onColour={copyColourToRooms} />

          <MaterialLibrary room={selectedRoom} rooms={rooms} color={color} onApply={applyFloorFinish} />

          <div>
            <label style={fieldLabel}>Floor finish</label>
            <select
              aria-label="Floor finish"
              value={selectedRoom.floorMaterial ?? 'plain'}
              onChange={(e) => updateRoom(selectedRoom.id, { floorMaterial: e.target.value })}
              style={inputStyle}
            >
              {FLOOR_MATERIALS.map((material) => (
                <option key={material.key} value={material.key}>
                  {material.label}
                </option>
              ))}
            </select>
          </div>

          <ColorField label="Floor colour" value={selectedRoom.floorColor} target="floor" colorTarget={colorTarget} setColorTarget={setColorTarget} onChange={(c) => updateRoomColor(selectedRoom.id, 'floorColor', c)} color={color} {...colourNotes(selectedRoom.floorColor, 'floorColor', 'floor colour')} />
          </CollapsibleSection>

          <CollapsibleSection id="size" title="Size and position" {...section}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {['width', 'height'].map((dim) => (
              <div key={dim}>
                <label style={fieldLabel}>
                  {dim === 'width' ? `Width (${unit})` : `Depth (${unit})`}
                </label>
                <DimensionInput
                  label={dim === 'width' ? 'Room width' : 'Room depth'}
                  valueMeters={selectedRoom[dim]}
                  unit={unit}
                  min={MIN_ROOM_SIZE}
                  onCommit={(meters) => updateRoom(selectedRoom.id, { [dim]: meters })}
                  style={inputStyle}
                />
              </div>
            ))}
          </div>

          <RoomPositionFields room={selectedRoom} unit={unit} color={color} fieldLabel={fieldLabel} inputStyle={inputStyle} />

          {selectedRoom.shape === 'L' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {['notchWidth', 'notchHeight'].map((dim) => {
                const cap = (dim === 'notchWidth' ? selectedRoom.width : selectedRoom.height) - MIN_ROOM_SIZE
                return (
                  <div key={dim}>
                    <label style={fieldLabel}>
                      {dim === 'notchWidth' ? `Notch width (${unit})` : `Notch depth (${unit})`}
                    </label>
                    <DimensionInput
                      valueMeters={selectedRoom[dim]}
                      unit={unit}
                      min={MIN_NOTCH}
                      max={cap}
                      onCommit={(meters) => updateRoom(selectedRoom.id, { [dim]: meters })}
                      style={inputStyle}
                    />
                  </div>
                )
              })}
            </div>
          )}

          {selectedRoom.shape === 'quad' && (
            <div>
              <button
                className="pixel-btn"
                onClick={() => resetQuadShape(selectedRoom.id)}
                style={secondaryButton}
              >
                Reset to rectangle
              </button>
              <div style={{ fontSize: 11, color: color.muted, marginTop: 6 }}>
                Drag a corner in the 2D view to reshape this room — inward for a rhombus, kite,
                trapezoid, or parallelogram, or pull it outward past the box for a dart or arrow
                point. It snaps to an edge's midpoint or the center along the way. Or double-click
                a wall to type its exact length — its far corner slides to match.
              </div>
            </div>
          )}

          <div>
            <label style={fieldLabel}>Rotation (°)</label>
            <input
              type="number"
              aria-label="Rotation in degrees"
              value={selectedRoom.rotation ?? 0}
              step={45}
              onChange={(e) => {
                const raw = parseFloat(e.target.value)
                const normalized = ((raw % 360) + 360) % 360
                updateRoom(selectedRoom.id, { rotation: Number.isFinite(raw) ? normalized : 0 })
              }}
              style={inputStyle}
            />
            <div style={{ fontSize: 11, color: color.muted, marginTop: 6 }}>
              Or drag the handle above a selected room in the 2D view — it clicks into 45° steps.
            </div>
          </div>
          </CollapsibleSection>

          <div style={{ height: 1, background: color.border }} />

          <CollapsibleSection id="walls" title="Walls of this room" reveal={selectedBoundaryWallKey} {...section}>
          <WallToggles room={selectedRoom} toggleWall={toggleWall} color={color} />

          <RoomWallThickness room={selectedRoom} unit={unit} color={color} onChange={(meters) => setRoomWallThickness(selectedRoom.id, meters)} />

          <WallColorSwatches
            room={selectedRoom}
            availableWalls={availableWalls}
            updateWallColor={updateWallColor}
            setColourNote={setColourNote}
            colorTarget={colorTarget}
            setColorTarget={setColorTarget}
            color={color}
          />

          <RoomWallHeights
            room={selectedRoom}
            unit={unit}
            color={color}
            selectedKey={selectedBoundaryWallKey}
            onPick={selectBoundaryWall}
            onSet={(key, meters) => setWallHeight(selectedRoom.id, key, meters)}
            partnersOf={(key) => wallPartners(rooms, selectedRoom, key).map((p) => p.room)}
          />

          <RoomLoadBearing
            room={selectedRoom}
            color={color}
            onChange={(key, on) => setWallLoadBearing(selectedRoom.id, key, on)}
            partnersOf={(key) => wallPartners(rooms, selectedRoom, key).map((p) => p.room)}
          />
          </CollapsibleSection>

          <CollapsibleSection id="openings" title="Doors and windows" {...section}>
          <OpeningList
            title="Doorways"
            noun="a doorway"
            help={noWallsHelp}
            items={selectedRoom.doors}
            presets={DOOR_PRESETS}
            firstPreset="bedroom"
            availableWalls={availableWalls}
            onAdd={(wall, preset) => addDoor(selectedRoom.id, wall, preset)}
            onUpdate={(id, updates) => updateDoor(selectedRoom.id, id, updates)}
            onRemove={(id) => removeDoor(selectedRoom.id, id)}
            wallChoice={doorWall}
            setWallChoice={setDoorWallChoice}
            minWidth={0.3}
            showPosition
            flippable
            color={color}
            unit={unit}
          />

          <OpeningList
            title="Windows"
            noun="a window"
            help={noWallsHelp}
            items={selectedRoom.windows}
            presets={WINDOW_PRESETS}
            tall
            firstPreset="standard"
            availableWalls={availableWalls}
            onAdd={(wall, preset) => addWindow(selectedRoom.id, wall, preset)}
            onUpdate={(id, updates) => updateWindow(selectedRoom.id, id, updates)}
            onRemove={(id) => removeWindow(selectedRoom.id, id)}
            wallChoice={windowWall}
            setWallChoice={setWindowWallChoice}
            minWidth={0.2}
            minHeight={0.2}
            color={color}
            unit={unit}
          />
          </CollapsibleSection>

          <div style={{ height: 1, background: color.border }} />

          <CollapsibleSection id="interior" title="Interior walls" plainHeader gap={8} reveal={selectedInteriorWallId} {...section}>

            {(selectedRoom.interiorWalls ?? []).map((wall) => (
              <InteriorWallCard
                key={wall.id}
                room={selectedRoom}
                wall={wall}
                actions={interiorWallActions}
                colorTarget={colorTarget}
                setColorTarget={setColorTarget}
                color={color}
                unit={unit}
              />
            ))}

            <button className="pixel-btn" onClick={() => addInteriorWall(selectedRoom.id)} style={secondaryButton}>
              + Add interior wall
            </button>

            <div style={{ fontSize: 11, color: color.muted }}>
              Drag a wall or its endpoints in the 2D view to position and resize it.
            </div>
          </CollapsibleSection>

          <div style={{ height: 1, background: color.border }} />

          <CollapsibleSection id="structure" title="Structure" plainHeader gap={8} {...section}>
            <RoomStructure room={selectedRoom} unit={unit} color={color} fieldLabel={fieldLabel} inputStyle={inputStyle} secondaryButton={secondaryButton} />
          </CollapsibleSection>

          <div style={{ height: 1, background: color.border }} />

          <CollapsibleSection id="stairs" title="Stairs" plainHeader gap={8} {...section}>
          <StairsSection
            room={selectedRoom}
            onAdd={() => addStairs(selectedRoom.id)}
            onAddOutside={(side) => addStairsOutside(selectedRoom.id, side)}
            onUpdate={(stairId, updates) => updateStairs(selectedRoom.id, stairId, updates)}
            onRemove={(stairId) => removeStairs(selectedRoom.id, stairId)}
            hasFloorAbove={selectedRoom && (selectedRoom.level ?? 0) + 1 < levels}
            color={color}
            unit={unit}
            sectionHeader={null}
            fieldLabel={fieldLabel}
            inputStyle={inputStyle}
            secondaryButton={secondaryButton}
          />
          </CollapsibleSection>

          <div style={{ height: 1, background: color.border }} />

          <CollapsibleSection id="furniture" title="Furniture" plainHeader gap={8} {...section}>

            <FurnishCard room={selectedRoom} color={color} />

            <FurnitureCatalog
              presets={FURNITURE_PRESETS}
              onAdd={(preset) => addFurniture(selectedRoom.id, preset)}
              color={color}
              unit={unit}
              room={selectedRoom}
            />

            {(selectedRoom.furniture ?? []).length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {selectedRoom.furniture.map((item) => (
                  <FurnitureRow
                    key={item.id}
                    item={item}
                    warning={blockedFurniture.has(item.id) ? inTheWayText(blockedFurniture.get(item.id)) : null}
                    onDuplicate={(id) => duplicateFurniture(selectedRoom.id, id)}
                    onRemove={(id) => removeFurniture(selectedRoom.id, id)}
                    color={color}
                  />
                ))}
              </div>
            )}

            <div style={{ fontSize: 11, color: color.muted }}>
              {(selectedRoom.furniture ?? []).length === 0
                ? 'No furniture in this room yet. Pick a piece above to add it, then drag it into place in the 2D view.'
                : 'Drag furniture in the 2D view to position it.'}
            </div>

            <SuggestionsCard room={selectedRoom} unit={unit} color={color} />
          </CollapsibleSection>

          <button className="pixel-btn" onClick={() => duplicateRoom(selectedRoom.id)} style={secondaryButton} title="Ctrl/Cmd + D">
            Duplicate room
          </button>

          <button
            className="pixel-btn"
            disabled={selectedRoom.locked === true}
            title={selectedRoom.locked ? 'Unlock this room to delete it' : undefined}
            onClick={() => {
              if (window.confirm(deleteRoomsQuestion([selectedRoom]) || `Delete "${selectedRoom.name}"? This can't be undone.`)) {
                removeRoom(selectedRoom.id)
              }
            }}
            style={{
              opacity: selectedRoom.locked ? 0.45 : 1,
              padding: '9px',
              background: 'transparent',
              border: `1px solid ${color.danger}`,
              borderRadius: radius.pill,
              color: color.danger,
              cursor: selectedRoom.locked ? 'default' : 'pointer',
              fontSize: 13,
              fontWeight: 700,
              marginTop: 4,
            }}
          >
            Delete room
          </button>
        </div>
      )}

      {!selectedRoom && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 12,
            borderRadius: radius.md,
            border: `1px dashed ${color.border}`,
            background: color.surface,
            ...editColumn,
            ...(twoColumns && { alignSelf: 'flex-start', overflowY: 'visible' }),
          }}
        >
          {levelRooms.length === 0 ? (
            <>
              <div style={{ fontSize: 13, fontWeight: 700, color: color.text, textAlign: 'center' }}>Nothing to edit yet</div>
              <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.6, textAlign: 'center' }}>
                Add a room first. Then click it to change its name, size, doors, windows and furniture.
              </div>
            </>
          ) : (
            <>
              <div style={{ fontSize: 13, fontWeight: 700, color: color.text, textAlign: 'center' }}>
                Click a room to edit it
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11, color: color.muted, lineHeight: 1.6 }}>
                <li>Drag a room in 2D to move it, or its edge handles to resize it</li>
                <li>In 3D, double-click a wall to add doors, windows or pictures</li>
                <li>In 3D, double-click the floor to drop in furniture</li>
                <li>Select anything and press Backspace to delete it</li>
                <li>Ctrl/Cmd + Z undoes, Shift + Z redoes, D duplicates the selected furniture or room</li>
              </ul>
            </>
          )}
        </div>
      )}
      </div>
    </>
  )
}
