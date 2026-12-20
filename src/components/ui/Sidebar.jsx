import { HexColorPicker } from 'react-colorful'
import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useHouseStore from '../../store/useHouseStore'
import { getColors, radius } from '../../theme'
import { MIN_ROOM_SIZE } from '../../constants/floorPlan'
import { getWallKeys, MIN_NOTCH } from '../../constants/lshape'
import { FURNITURE_PRESETS } from '../../constants/furniture'
import { formatLength } from '../../utils/units'
import DimensionInput from './DimensionInput'
import FurnitureCatalog from './FurnitureCatalog'
import useIsMobile from '../../hooks/useIsMobile'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import { MAX_WALL_THICKNESS, MIN_WALL_THICKNESS } from '../../utils/wallGeometry'
import { textInputStyle } from './uiStyles'
import { FLOOR_MATERIALS } from '../../constants/floors'
import StairsSection from './StairsSection'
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
              onClick={() => toggleWall(room.id, key)}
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

function getBoundaryWallColor(room, key) {
  return (room.wallColors ?? {})[key] ?? room.wallColor
}

function WallColorSwatches({ room, availableWalls, updateWallColor, colorTarget, setColorTarget, color }) {
  const fieldLabel = getFieldLabel(color)

  if (availableWalls.length === 0) return null

  return (
    <div>
      <label style={fieldLabel}>Per-wall colour</label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
        {availableWalls.map((key) => {
          const target = `boundary:${key}`
          const isOpen = colorTarget === target
          return (
            <div key={key}>
              <div
                onClick={() => setColorTarget(isOpen ? null : target)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 8px',
                  borderRadius: radius.sm,
                  border: isOpen ? `2px solid ${color.brand}` : `1px solid ${color.border}`,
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
                    background: getBoundaryWallColor(room, key),
                    border: `1px solid ${color.border}`,
                    flexShrink: 0,
                  }}
                />
                {WALL_LABELS[key]}
              </div>
              {isOpen && (
                <div style={{ marginTop: 8 }}>
                  <HexColorPicker
                    color={getBoundaryWallColor(room, key)}
                    onChange={(c) => updateWallColor(room.id, key, c)}
                    style={{ width: '100%' }}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function OpeningItemRow({ item, label, onUpdate, onRemove, minWidth, minHeight, showPosition, flippable, color, unit, removeLabel }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 5,
        fontSize: 12,
        background: color.surface,
        borderRadius: radius.sm,
        padding: '6px 8px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {label != null && <span style={{ flex: 1, color: color.text }}>{label}</span>}
        <span style={{ color: color.muted, fontSize: 11 }}>W</span>
        <DimensionInput
          label="Width"
          valueMeters={item.width}
          unit={unit}
          min={minWidth}
          onCommit={(meters) => onUpdate(item.id, { width: meters })}
          style={{ width: 48, padding: '4px 6px', fontSize: 12, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, background: color.bg, color: color.text, flex: label == null ? 1 : undefined }}
        />
        {minHeight != null && (
          <>
            <span style={{ color: color.muted, fontSize: 11 }}>H</span>
            <DimensionInput
              label="Height"
              valueMeters={item.height}
              unit={unit}
              min={minHeight}
              onCommit={(meters) => onUpdate(item.id, { height: meters })}
              style={{ width: 48, padding: '4px 6px', fontSize: 12, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, background: color.bg, color: color.text }}
            />
          </>
        )}
        <span style={{ color: color.muted }}>{unit}</span>
        <button
          onClick={() => onRemove(item.id)}
          style={{
            background: 'transparent',
            border: 'none',
            color: color.danger,
            cursor: 'pointer',
            fontSize: 14,
            lineHeight: 1,
            padding: '2px 4px',
            minWidth: 28,
            minHeight: 28,
          }}
          aria-label={removeLabel}
        >
          ×
        </button>
      </div>

      {flippable && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, color: color.muted, fontSize: 11, cursor: 'pointer' }}>
          <input type="checkbox" checked={Boolean(item.flip)} onChange={(e) => onUpdate(item.id, { flip: e.target.checked })} style={{ accentColor: color.brand, width: 18, height: 18 }} />
          Opens the other way
        </label>
      )}

      {showPosition && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
      )}
    </div>
  )
}

function OpeningList({ title, items, availableWalls, onAdd, onUpdate, onRemove, wallChoice, setWallChoice, minWidth, minHeight, showPosition, flippable, color, unit }) {
  const fieldLabel = getFieldLabel(color)
  const inputStyle = textInputStyle(color)

  return (
    <div>
      <label style={fieldLabel}>{title}</label>

      {availableWalls.length > 0 ? (
        <div style={{ display: 'flex', gap: 6 }}>
          <select
            aria-label={`Wall for the new ${title.toLowerCase()}`}
            value={wallChoice}
            onChange={(e) => setWallChoice(e.target.value)}
            style={{ ...inputStyle, flex: 1 }}
          >
            {availableWalls.map((key) => (
              <option key={key} value={key}>
                {WALL_LABELS[key]} wall
              </option>
            ))}
          </select>
          <button
            className="pixel-btn"
            onClick={() => onAdd(wallChoice)}
            style={{
              padding: '0 12px',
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
      ) : (
        <div style={{ fontSize: 11, color: color.muted }}>No walls to place one on.</div>
      )}

      {items.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
          {items.map((item) => (
            <OpeningItemRow
              key={item.id}
              item={item}
              label={WALL_LABELS[item.wall]}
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
  const wallColorValue = wall.color ?? room.wallColor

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
        <div
          onClick={() => setColorTarget(isColorOpen ? null : colorTargetKey)}
          title="Wall colour"
          style={{
            width: 18,
            height: 18,
            borderRadius: radius.sm,
            background: wallColorValue,
            border: isColorOpen ? `2px solid ${color.brand}` : `1px solid ${color.border}`,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        />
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
          onClick={() => actions.removeInteriorWall(room.id, wall.id)}
          style={{ background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px' }}
          aria-label="Remove interior wall"
        >
          ×
        </button>
      </div>

      {isColorOpen && (
        <HexColorPicker
          color={wallColorValue}
          onChange={(c) => actions.updateInteriorWall(room.id, wall.id, { color: c })}
          style={{ width: '100%' }}
        />
      )}

      <div style={{ display: 'flex', gap: 6 }}>
        <button className="pixel-btn" onClick={() => actions.addInteriorDoor(room.id, wall.id)} style={addButtonStyle}>
          + Add door
        </button>
        <button className="pixel-btn" onClick={() => actions.addInteriorWindow(room.id, wall.id)} style={addButtonStyle}>
          + Add window
        </button>
      </div>

      {wall.doors.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ ...fieldLabel, marginBottom: 0 }}>Doors</label>
          {wall.doors.map((door) => (
            <OpeningItemRow
              key={door.id}
              item={door}
              label={null}
              minWidth={0.3}
              showPosition
              flippable
              color={color}
              unit={unit}
              removeLabel="Remove door"
              onUpdate={(id, updates) => actions.updateInteriorDoor(room.id, wall.id, id, updates)}
              onRemove={(id) => actions.removeInteriorDoor(room.id, wall.id, id)}
            />
          ))}
        </div>
      )}

      {wall.windows.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ ...fieldLabel, marginBottom: 0 }}>Windows</label>
          {wall.windows.map((win) => (
            <OpeningItemRow
              key={win.id}
              item={win}
              label={null}
              minWidth={0.2}
              minHeight={0.2}
              showPosition
              color={color}
              unit={unit}
              removeLabel="Remove window"
              onUpdate={(id, updates) => actions.updateInteriorWindow(room.id, wall.id, id, updates)}
              onRemove={(id) => actions.removeInteriorWindow(room.id, wall.id, id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function FurnitureRow({ item, onRemove, color }) {
  return (
    <div
      style={{
        display: 'flex',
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
        onClick={() => onRemove(item.id)}
        style={{ background: 'transparent', border: 'none', color: color.danger, cursor: 'pointer', fontSize: 14, lineHeight: 1, padding: '2px 4px' }}
        aria-label={`Remove ${item.label}`}
      >
        ×
      </button>
    </div>
  )
}

// state selector for useShallow
// a colour swatch that opens a picker underneath when clicked; `target` is its key in `colorTarget`
function ColorField({ label, value, target, colorTarget, setColorTarget, onChange, color }) {
  const open = colorTarget === target
  return (
    <div>
      <label style={getFieldLabel(color)}>{label}</label>
      <button
        type="button"
        aria-label={`${label}: choose a colour`}
        aria-expanded={open}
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
      {open && (
        <div style={{ marginTop: 8 }}>
          <HexColorPicker color={value} onChange={onChange} style={{ width: '100%' }} />
        </div>
      )}
    </div>
  )
}

const selectSidebarState = (s) => ({
  rooms: s.rooms,
  selectedRoomId: s.selectedRoomId,
  selectRoom: s.selectRoom,
  selectedBoundaryWallKey: s.selectedBoundaryWallKey,
  selectedInteriorWallId: s.selectedInteriorWallId,
  updateRoomColor: s.updateRoomColor,
  updateRoom: s.updateRoom,
  resetQuadShape: s.resetQuadShape,
  updateWallColor: s.updateWallColor,
  addRoom: s.addRoom,
  addFloor: s.addFloor,
  removeRoom: s.removeRoom,
  duplicateRoom: s.duplicateRoom,
  activeLevel: s.activeLevel,
  setActiveLevel: s.setActiveLevel,
  addLevel: s.addLevel,
  removeLevel: s.removeLevel,
  addStairs: s.addStairs,
  updateStairs: s.updateStairs,
  removeStairs: s.removeStairs,
  tidyUp: s.tidyUp,
  toggleWall: s.toggleWall,
  addDoor: s.addDoor,
  updateDoor: s.updateDoor,
  removeDoor: s.removeDoor,
  addWindow: s.addWindow,
  updateWindow: s.updateWindow,
  removeWindow: s.removeWindow,
  addInteriorWall: s.addInteriorWall,
  updateInteriorWall: s.updateInteriorWall,
  removeInteriorWall: s.removeInteriorWall,
  addInteriorDoor: s.addInteriorDoor,
  updateInteriorDoor: s.updateInteriorDoor,
  removeInteriorDoor: s.removeInteriorDoor,
  addInteriorWindow: s.addInteriorWindow,
  updateInteriorWindow: s.updateInteriorWindow,
  removeInteriorWindow: s.removeInteriorWindow,
  addFurniture: s.addFurniture,
  removeFurniture: s.removeFurniture,
  darkMode: s.darkMode,
  unit: s.unit,
  activeView: s.activeView,
})

export default function Sidebar() {
  const {
    rooms,
    selectedRoomId,
    selectRoom,
    selectedBoundaryWallKey,
    selectedInteriorWallId,
    updateRoomColor,
    updateRoom,
    resetQuadShape,
    updateWallColor,
    addRoom,
    addFloor,
    removeRoom,
    duplicateRoom,
    activeLevel,
    setActiveLevel,
    addLevel,
    removeLevel,
    addStairs,
    updateStairs,
    removeStairs,
    tidyUp,
    toggleWall,
    addDoor,
    updateDoor,
    removeDoor,
    addWindow,
    updateWindow,
    removeWindow,
    addInteriorWall,
    updateInteriorWall,
    removeInteriorWall,
    addInteriorDoor,
    updateInteriorDoor,
    removeInteriorDoor,
    addInteriorWindow,
    updateInteriorWindow,
    removeInteriorWindow,
    addFurniture,
    removeFurniture,
    darkMode,
    unit,
    activeView,
  } = useHouseStore(useShallow(selectSidebarState))

  const interiorWallActions = {
    updateInteriorWall,
    removeInteriorWall,
    addInteriorDoor,
    updateInteriorDoor,
    removeInteriorDoor,
    addInteriorWindow,
    updateInteriorWindow,
    removeInteriorWindow,
  }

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
  // sideways phone: the panel slides in from the right so the plan stays visible and usable beside
  // it, instead of a bottom sheet covering most of a screen that is only ~390px tall
  const sidePanel = useIsLandscapePhone()
  const [mobileOpen, setMobileOpen] = useState(false)

  // opens the drawer automatically when a room gets selected on the 2D plan. Not in 3D: there, double-
  // tapping a wall selects its room and opens a popup the drawer would cover. Not in the side panel
  // either: it would slide over half the plan on every tap, so there it opens from the ⚙ button
  useEffect(() => {
    if (isMobile && !sidePanel && selectedRoomId && activeView === '2d') setMobileOpen(true)
  }, [isMobile, sidePanel, selectedRoomId, activeView])

  useEffect(() => {
    if (activeView === '3d') setMobileOpen(false)
  }, [activeView])

  useEffect(() => {
    if (!tidyMessage) return
    const timer = setTimeout(() => setTidyMessage(null), 3500)
    return () => clearTimeout(timer)
  }, [tidyMessage])

  const levels = levelCount(rooms)
  const levelRooms = roomsOnLevel(rooms, activeLevel)
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId)
  const availableWalls = selectedRoom ? getWallKeys(selectedRoom).filter((key) => selectedRoom.walls[key]) : []
  const doorWall = availableWalls.includes(doorWallChoice) ? doorWallChoice : availableWalls[0]
  const windowWall = availableWalls.includes(windowWallChoice) ? windowWallChoice : availableWalls[0]

  useEffect(() => {
    if (selectedBoundaryWallKey) setColorTarget(`boundary:${selectedBoundaryWallKey}`)
  }, [selectedBoundaryWallKey])

  useEffect(() => {
    if (selectedInteriorWallId) setColorTarget(`interior:${selectedInteriorWallId}`)
  }, [selectedInteriorWallId])

  if (isMobile && !mobileOpen) {
    return (
      <button
        className="pixel-btn"
        onClick={() => setMobileOpen(true)}
        aria-label="Open room properties"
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
      style={{
        ...(sidePanel
          ? {
              // full-height panel on the right, clear of the notch and home bar
              width: 'min(320px, 50vw)',
              position: 'fixed',
              top: 0,
              right: 0,
              bottom: 0,
              borderRadius: '16px 0 0 16px',
              borderLeft: `1px solid ${color.border}`,
              padding: 'calc(12px + var(--safe-top)) calc(16px + var(--safe-right)) calc(12px + var(--safe-bottom)) 16px',
              zIndex: 31,
            }
          : {
              width: isMobile ? '100%' : 280,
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
              padding: isMobile ? '20px 16px calc(20px + var(--safe-bottom))' : '20px 16px',
            }),
        background: color.bg,
        color: color.text,
        display: 'flex',
        flexDirection: 'column',
        gap: 20,
        overflowY: 'auto',
        boxSizing: 'border-box',
      }}
    >
      {sidePanel && (
        <button
          className="pixel-btn"
          onClick={() => setMobileOpen(false)}
          aria-label="Close"
          style={{ alignSelf: 'flex-end', margin: '-4px 0 -12px', background: 'transparent', border: 'none', color: color.muted, cursor: 'pointer', fontSize: 22, lineHeight: 1, padding: '2px 6px' }}
        >
          ×
        </button>
      )}
      {isMobile && !sidePanel && (
        <div
          onClick={() => setMobileOpen(false)}
          style={{ display: 'flex', justifyContent: 'center', margin: '-8px 0 -4px', cursor: 'pointer' }}
        >
          <div style={{ width: 36, height: 4, borderRadius: 2, background: color.border }} />
        </div>
      )}

      <div>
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
                style={{
                  padding: '6px 10px',
                  borderRadius: radius.sm,
                  border: `1px solid ${active ? color.brand : color.border}`,
                  background: active ? color.brandTint : color.bg,
                  color: active ? color.brand : color.muted,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: active ? 700 : 500,
                }}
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

        {levelRooms.map((room) => {
          const isSelected = room.id === selectedRoomId
          const isHovered = room.id === hoveredRoomId

          return (
            <div
              key={room.id}
              onClick={() => {
                selectRoom(room.id)
                setColorTarget(null)
              }}
              onMouseEnter={() => setHoveredRoomId(room.id)}
              onMouseLeave={() => setHoveredRoomId(null)}
              style={{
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
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 2,
                  background: room.wallColor,
                  border: `1px solid ${color.border}`,
                  flexShrink: 0,
                }}
              />
              {room.name}
            </div>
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
                  style={{
                    padding: '7px 0',
                    borderRadius: radius.sm,
                    border: `1px solid ${active ? color.brand : color.border}`,
                    background: active ? color.brandTint : color.bg,
                    color: active ? color.brand : color.muted,
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <button className="pixel-btn" onClick={() => addRoom(newRoomShape)} style={secondaryButton}>
            + Add room
          </button>
          <button className="pixel-btn" onClick={addFloor} style={secondaryButton}>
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
      </div>

      {selectedRoom && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ height: 1, background: color.border }} />

          <div style={sectionHeader}>Edit: {selectedRoom.name}</div>

          <div>
            <label style={fieldLabel}>Room name</label>
            <input
              aria-label="Room name"
              value={selectedRoom.name}
              onChange={(e) => updateRoom(selectedRoom.id, { name: e.target.value })}
              style={inputStyle}
            />
          </div>

          <ColorField label="Wall colour" value={selectedRoom.wallColor} target="wall" colorTarget={colorTarget} setColorTarget={setColorTarget} onChange={(c) => updateRoomColor(selectedRoom.id, 'wallColor', c)} color={color} />

          <div>
            <ColorField label="Outside wall colour" value={selectedRoom.exteriorColor ?? selectedRoom.wallColor} target="exterior" colorTarget={colorTarget} setColorTarget={setColorTarget} onChange={(c) => updateRoom(selectedRoom.id, { exteriorColor: c })} color={color} />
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

          <ColorField label="Floor colour" value={selectedRoom.floorColor} target="floor" colorTarget={colorTarget} setColorTarget={setColorTarget} onChange={(c) => updateRoomColor(selectedRoom.id, 'floorColor', c)} color={color} />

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

          <div style={{ height: 1, background: color.border }} />

          <WallToggles room={selectedRoom} toggleWall={toggleWall} color={color} />

          <WallColorSwatches
            room={selectedRoom}
            availableWalls={availableWalls}
            updateWallColor={updateWallColor}
            colorTarget={colorTarget}
            setColorTarget={setColorTarget}
            color={color}
          />

          <OpeningList
            title="Doorways"
            items={selectedRoom.doors}
            availableWalls={availableWalls}
            onAdd={(wall) => addDoor(selectedRoom.id, wall)}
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
            items={selectedRoom.windows}
            availableWalls={availableWalls}
            onAdd={(wall) => addWindow(selectedRoom.id, wall)}
            onUpdate={(id, updates) => updateWindow(selectedRoom.id, id, updates)}
            onRemove={(id) => removeWindow(selectedRoom.id, id)}
            wallChoice={windowWall}
            setWallChoice={setWindowWallChoice}
            minWidth={0.2}
            minHeight={0.2}
            color={color}
            unit={unit}
          />

          <div style={{ height: 1, background: color.border }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={sectionHeader}>Interior walls</div>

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
          </div>

          <div style={{ height: 1, background: color.border }} />

          <StairsSection
            room={selectedRoom}
            onAdd={() => addStairs(selectedRoom.id)}
            onUpdate={(stairId, updates) => updateStairs(selectedRoom.id, stairId, updates)}
            onRemove={(stairId) => removeStairs(selectedRoom.id, stairId)}
            hasFloorAbove={selectedRoom && (selectedRoom.level ?? 0) + 1 < levels}
            color={color}
            unit={unit}
            sectionHeader={sectionHeader}
            fieldLabel={fieldLabel}
            inputStyle={inputStyle}
            secondaryButton={secondaryButton}
          />

          <div style={{ height: 1, background: color.border }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={sectionHeader}>Furniture</div>

            <FurnitureCatalog
              presets={FURNITURE_PRESETS}
              onAdd={(preset) => addFurniture(selectedRoom.id, preset)}
              color={color}
              unit={unit}
            />

            {(selectedRoom.furniture ?? []).length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {selectedRoom.furniture.map((item) => (
                  <FurnitureRow
                    key={item.id}
                    item={item}
                    onRemove={(id) => removeFurniture(selectedRoom.id, id)}
                    color={color}
                  />
                ))}
              </div>
            )}

            <div style={{ fontSize: 11, color: color.muted }}>
              Drag furniture in the 2D view to position it.
            </div>
          </div>

          <button className="pixel-btn" onClick={() => duplicateRoom(selectedRoom.id)} style={secondaryButton} title="Ctrl/Cmd + D">
            Duplicate room
          </button>

          <button
            className="pixel-btn"
            onClick={() => {
              if (window.confirm(`Delete "${selectedRoom.name}"? This can't be undone.`)) {
                removeRoom(selectedRoom.id)
              }
            }}
            style={{
              padding: '9px',
              background: 'transparent',
              border: `1px solid ${color.danger}`,
              borderRadius: radius.pill,
              color: color.danger,
              cursor: 'pointer',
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
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, color: color.text, textAlign: 'center' }}>
            Click a room to edit it
          </div>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 11, color: color.muted, lineHeight: 1.6 }}>
            <li>Drag a room in 2D to move it, or its edge handles to resize it</li>
            <li>In 3D, double-click a wall to add doors, windows or pictures</li>
            <li>In 3D, double-click the floor to drop in furniture</li>
            <li>Select anything and press Backspace to delete it</li>
            <li>Ctrl/Cmd + Z undoes, Shift + Z redoes, D duplicates a room</li>
          </ul>
        </div>
      )}
      </div>
    </>
  )
}
