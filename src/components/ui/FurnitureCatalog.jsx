import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { radius } from '../../theme'
import { formatLength } from '../../utils/units'
import { searchFurniture, searchWords } from '../../utils/furnitureSearch'
import { CUSTOM_TYPE, pickerRooms } from '../../constants/furnitureRooms'
import usePeopleStore from '../../store/usePeopleStore'
import CustomItemForm from './CustomItemForm'
import FurniturePreview from './FurniturePreview'
import { popupInputStyle } from './uiStyles'

// The furniture picker, shared by the sidebar and the 3D view's double-click-the-floor popup: one "Furniture" button that is closed
// to begin with (so the panel and the popup stay calm). Open, it lists the rooms (Living room, Bedroom, Kitchen…); a room lists the
// pieces that go in it, each with a small picture, its name and its size. A search box on top finds a piece in all of the rooms by
// typing (its name, or another name for it: "almirah", "AC", "mandir"). Choosing a piece adds it and folds the list away again.

const MOUNT_NOTE = { wall: 'On the wall', ceiling: 'On the ceiling' }
const SHOWN_QUERY = 30 // characters of what was typed that the "nothing matches" note repeats
const PREVIEW_WIDTH = 56 // the small picture (its height is three quarters of this)

const sizeText = (preset, unit) =>
  preset.custom
    ? 'Name and size'
    : preset.figure
      ? `${formatLength(preset.height, unit)} tall`
      : `${formatLength(preset.width, unit)} × ${formatLength(preset.depth, unit)}${MOUNT_NOTE[preset.mount] ? ` · ${MOUNT_NOTE[preset.mount]}` : ''}`

const rowBase = (color) => ({
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  width: '100%',
  boxSizing: 'border-box',
  borderRadius: radius.md,
  border: `1px solid ${color.border}`,
  background: color.bg,
  color: color.text,
  cursor: 'pointer',
  textAlign: 'left',
})

const Chevron = ({ color, turn = 0 }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false" style={{ flexShrink: 0, transform: `rotate(${turn}deg)` }}>
    <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke={color.muted} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

// one piece: its picture, its name and its size
function PieceRow({ preset, onPick, color, unit }) {
  return (
    <button
      type="button"
      data-furniture-card
      data-picker-row
      data-room-key={preset.custom ? CUSTOM_TYPE : undefined}
      className="pixel-btn"
      onClick={() => onPick(preset)}
      aria-label={`Add ${preset.label}`}
      title={`Add ${preset.label}`}
      style={{ ...rowBase(color), padding: 6, minHeight: 54 }}
    >
      <span data-picker-preview style={{ display: 'flex', flexShrink: 0 }}>
        <FurniturePreview preset={preset} size={PREVIEW_WIDTH} />
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ fontSize: 12, fontWeight: 700, overflowWrap: 'anywhere' }}>{preset.label}</span>
        <span style={{ fontSize: 10, color: color.muted }}>{sizeText(preset, unit)}</span>
      </span>
    </button>
  )
}

// one room of the list: its name, how many pieces it has, and "This room" on the room the piece is going into
function RoomRow({ row, onOpen, color }) {
  const { room, items, here } = row
  return (
    <button
      type="button"
      data-picker-row
      data-room-key={room.key}
      className="pixel-btn"
      onClick={() => onOpen(room.key)}
      aria-label={`${room.name}, ${items.length} pieces`}
      style={{ ...rowBase(color), justifyContent: 'space-between', padding: '0 10px', minHeight: 44, fontSize: 13, fontWeight: 700 }}
    >
      <span style={{ overflowWrap: 'anywhere' }}>{room.name}</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        {here && (
          <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: radius.pill, border: `1px solid ${color.brand}`, background: color.brandTint, color: color.brand }}>
            This room
          </span>
        )}
        <span aria-hidden="true" style={{ fontSize: 11, fontWeight: 400, color: color.muted }}>
          {items.length}
        </span>
        <Chevron color={color} turn={-90} />
      </span>
    </button>
  )
}

// a switch for the people figures: they are part of the plan, so hiding them only stops them being drawn (and being in what is saved from the drawing)
function PeopleSwitch({ color }) {
  const showPeople = usePeopleStore((s) => s.showPeople)
  const setShowPeople = usePeopleStore((s) => s.setShowPeople)
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: color.text, cursor: 'pointer' }}>
      <input type="checkbox" checked={showPeople} onChange={(e) => setShowPeople(e.target.checked)} />
      Show people on the plan and in 3D
    </label>
  )
}

const list = { display: 'flex', flexDirection: 'column', gap: 4 }

// `room` ({ name, width, height }, optional) is the room a piece will go in: a custom item bigger than it says so, and a room of
// that name (Kitchen, Master bedroom…) is put first in the list. `label` is what the button says (the side panel, whose part is
// already headed "Furniture", says "Add furniture"); `maxHeight` is how tall the opened list may be before it scrolls.
export default function FurnitureCatalog({ presets, onAdd, color, unit, room = null, label = 'Furniture', maxHeight = 'min(340px, 50vh)' }) {
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [roomKey, setRoomKey] = useState(null) // the room whose pieces are shown (null: the list of rooms)
  const [query, setQuery] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const rootRef = useRef(null)
  const panelRef = useRef(null)
  const buttonRef = useRef(null)
  const inputRef = useRef(null)
  const focusNext = useRef(null) // what to put the focus on once the next change is drawn: 'button', 'input', 'first' or { room }
  const searching = searchWords(query).length > 0
  const results = useMemo(() => searchFurniture(presets, query), [presets, query])
  const rows = useMemo(() => pickerRooms(presets, room?.name), [presets, room?.name])
  const custom = useMemo(() => presets.find((p) => p.type === CUSTOM_TYPE) ?? null, [presets])
  const current = rows.find((row) => row.room.key === roomKey) ?? null

  useEffect(() => {
    const want = focusNext.current
    if (!want) return
    focusNext.current = null
    const root = rootRef.current
    const first = () => root?.querySelector('[data-picker-row]')
    const target =
      want === 'button' ? buttonRef.current : want === 'input' ? inputRef.current : want === 'first' ? first() : (root?.querySelector(`[data-room-key="${want.room}"]`) ?? first() ?? buttonRef.current)
    target?.focus({ preventScroll: true })
    if (want !== 'button') panelRef.current?.scrollIntoView?.({ block: 'nearest' }) // (the whole list in view, rather than just the row that has the focus)
  })

  const close = () => {
    focusNext.current = 'button'
    setOpen(false)
    setRoomKey(null)
    setQuery('')
  }

  const toggle = () => {
    if (open) return close()
    focusNext.current = 'first'
    setOpen(true)
  }

  const openRoom = (key) => {
    focusNext.current = 'first'
    setRoomKey(key)
  }

  const back = () => {
    focusNext.current = { room: roomKey }
    setRoomKey(null)
  }

  const clear = () => {
    focusNext.current = 'input'
    setQuery('')
  }

  // a piece: the custom item opens its form; a person is shown again if people were switched off, so that it can be seen;
  // then the list folds away
  const pick = (preset) => {
    if (preset.custom) return setCustomOpen(true)
    if (preset.figure) usePeopleStore.getState().setShowPeople(true)
    close()
    onAdd(preset)
  }

  // Escape steps back (what was typed, then the room, then the list itself) and is left alone once there is nothing to step out of;
  // the arrow keys go through the search box, Back and the rows, in the order they are drawn
  const onKeyDown = (e) => {
    if (!open || e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation() // (that was for this list, not for whatever is around it)
      if (query !== '') clear()
      else if (roomKey) back()
      else close()
    } else if (e.key === 'Enter' && e.target === inputRef.current) {
      inputRef.current.blur() // (puts a phone's keyboard away, so the matches are in view)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || ((e.key === 'Home' || e.key === 'End') && e.target !== inputRef.current)) {
      const stops = [...rootRef.current.querySelectorAll('[role="searchbox"], [data-picker-back], [data-picker-row]')]
      const here = stops.indexOf(e.target)
      if (here < 0) return
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? stops.length - 1 : Math.min(stops.length - 1, Math.max(0, here + (e.key === 'ArrowDown' ? 1 : -1)))
      e.preventDefault()
      e.stopPropagation()
      stops[next]?.focus()
    }
  }

  const typed = query.trim().length > SHOWN_QUERY ? `${query.trim().slice(0, SHOWN_QUERY)}…` : query.trim()

  if (customOpen) {
    return (
      <div ref={rootRef} data-roomy>
        <CustomItemForm
          unit={unit}
          color={color}
          room={room}
          onCancel={() => {
            focusNext.current = { room: CUSTOM_TYPE }
            setCustomOpen(false)
          }}
          onAdd={(item) => {
            setCustomOpen(false)
            close()
            onAdd(item)
          }}
        />
      </div>
    )
  }

  return (
    <div ref={rootRef} data-roomy onKeyDown={onKeyDown} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <button
        ref={buttonRef}
        type="button"
        className="pixel-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
        style={{
          ...rowBase(color),
          justifyContent: 'space-between',
          minHeight: 36,
          padding: '6px 10px',
          fontSize: 13,
          fontWeight: 700,
          background: open ? color.brandTint : color.surface,
          borderColor: open ? color.brand : color.border,
        }}
      >
        <span>{label}</span>
        <Chevron color={color} turn={open ? 180 : 0} />
      </button>

      <div id={panelId} ref={panelRef} hidden={!open}>
        {open && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 6, borderRadius: radius.md, border: `1px solid ${color.border}`, background: color.surface }}>
            <div role="search" style={{ position: 'relative' }}>
              <input
                ref={inputRef}
                type="text"
                role="searchbox"
                aria-label="Search furniture"
                placeholder="Search: fan, AC, mandir…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                maxLength={60}
                style={{ ...popupInputStyle(color), paddingRight: 34 }}
              />
              {query !== '' && (
                <button
                  type="button"
                  aria-label="Clear search"
                  title="Clear search"
                  onClick={clear}
                  style={{
                    position: 'absolute',
                    right: 2,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: color.muted,
                    cursor: 'pointer',
                    fontSize: 16,
                    lineHeight: 1,
                    padding: '2px 8px',
                  }}
                >
                  ×
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight, overflowY: 'auto', overscrollBehavior: 'contain', touchAction: 'pan-y' }}>
              {searching && results.length === 0 && (
                <div
                  role="status"
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: 10, borderRadius: radius.md, border: `1px dashed ${color.border}`, background: color.bg }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: color.text, overflowWrap: 'anywhere' }}>Nothing matches “{typed}”.</div>
                  <button
                    className="pixel-btn"
                    type="button"
                    onClick={clear}
                    style={{ padding: '6px 12px', borderRadius: radius.pill, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 12, fontWeight: 700 }}
                  >
                    Show everything
                  </button>
                </div>
              )}

              {searching && results.length > 0 && (
                <>
                  <div role="status" style={{ fontSize: 11, color: color.muted }}>
                    {results.length === 1 ? '1 match' : `${results.length} matches`}
                  </div>
                  <div role="group" aria-label="Search results" style={list}>
                    {results.map((preset) => (
                      <PieceRow key={preset.type} preset={preset} onPick={pick} color={color} unit={unit} />
                    ))}
                  </div>
                </>
              )}

              {!searching && !current && (
                <div role="group" aria-label="Rooms" style={list}>
                  {rows.map((row) => (
                    <RoomRow key={row.room.key} row={row} onOpen={openRoom} color={color} />
                  ))}
                  {custom && <PieceRow preset={custom} onPick={pick} color={color} unit={unit} />}
                </div>
              )}

              {!searching && current && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      data-picker-back
                      className="pixel-btn"
                      onClick={back}
                      aria-label="Back to the rooms"
                      style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 10px', borderRadius: radius.pill, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 12, fontWeight: 700 }}
                    >
                      <Chevron color={color} turn={90} />
                      Back
                    </button>
                    <span style={{ fontSize: 12, fontWeight: 700, color: color.text }}>{current.room.name}</span>
                  </div>
                  {current.room.key === 'people' && <PeopleSwitch color={color} />}
                  <div role="group" aria-label={current.room.name} style={list}>
                    {current.items.map((preset) => (
                      <PieceRow key={preset.type} preset={preset} onPick={pick} color={color} unit={unit} />
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
