import { useMemo, useRef, useState } from 'react'
import { radius } from '../../theme'
import { formatLength } from '../../utils/units'
import { FURNITURE_CATEGORIES } from '../../constants/furniture'
import { groupFurniture, searchFurniture, searchWords } from '../../utils/furnitureSearch'
import usePeopleStore from '../../store/usePeopleStore'
import CustomItemForm from './CustomItemForm'
import { popupInputStyle } from './uiStyles'

// furniture presets as little catalogue cards (colour swatch, name, footprint) instead of bare
// "+ Name" buttons — shared by the sidebar and the 3D view's double-click-the-floor picker.
// A search box on top finds a piece by typing (its name, or another name for it: "almirah", "AC", "mandir"); without
// one the pieces are listed by group (living room, bedroom, kitchen…).

const MOUNT_NOTE = { wall: 'On the wall', ceiling: 'On the ceiling' }
const GROUP_NOTE = { Outside: 'They stand on the ground, beyond the walls.', 'People for scale': 'To judge how big a room or a door is.' }
const SHOWN_QUERY = 30 // characters of what was typed that the "nothing matches" note repeats

function Card({ preset, onAdd, color, unit }) {
  return (
    <button
      data-furniture-card
      className="pixel-btn"
      onClick={() => onAdd(preset)}
      aria-label={`Add ${preset.label}`}
      title={`Add ${preset.label}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 4,
        padding: 8,
        borderRadius: radius.md,
        border: `1px solid ${color.border}`,
        background: color.bg,
        color: color.text,
        cursor: 'pointer',
        textAlign: 'left',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
        <span
          style={{
            width: 18,
            height: 18,
            borderRadius: radius.sm,
            background: preset.color,
            border: `1px solid ${color.border}`,
            flexShrink: 0,
          }}
        />
        <span style={{ fontSize: 12, fontWeight: 700 }}>{preset.label}</span>
      </span>
      <span style={{ fontSize: 10, color: color.muted }}>
        {preset.custom
          ? 'Type its name and size'
          : preset.figure
            ? `${formatLength(preset.height, unit)} tall`
            : `${formatLength(preset.width, unit)} × ${formatLength(preset.depth, unit)}${MOUNT_NOTE[preset.mount] ? ` · ${MOUNT_NOTE[preset.mount]}` : ''}`}
      </span>
    </button>
  )
}

const grid = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }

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

// `room` ({ width, height }, optional) is the room a piece will go in: a custom item bigger than it says so
export default function FurnitureCatalog({ presets, onAdd, color, unit, room = null }) {
  const [query, setQuery] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const searching = searchWords(query).length > 0
  const results = useMemo(() => searchFurniture(presets, query), [presets, query])
  const groups = useMemo(() => groupFurniture(presets, FURNITURE_CATEGORIES), [presets])

  const clear = () => {
    setQuery('')
    inputRef.current?.focus()
  }

  // a card: the custom item opens its form; a person is shown again if people were switched off, so that it can be seen
  const pick = (preset) => {
    if (preset.custom) return setCustomOpen(true)
    if (preset.figure) usePeopleStore.getState().setShowPeople(true)
    onAdd(preset)
  }

  const onKeyDown = (e) => {
    if (e.key === 'Escape' && query !== '') {
      e.preventDefault()
      e.stopPropagation() // (that was for the search box, not for whatever is around it)
      setQuery('')
    } else if (e.key === 'ArrowDown') {
      const first = rootRef.current?.querySelector('[data-furniture-card]')
      if (first) {
        e.preventDefault()
        first.focus()
      }
    } else if (e.key === 'Enter') {
      e.currentTarget.blur() // (puts a phone's keyboard away, so the matches are in view)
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
          onCancel={() => setCustomOpen(false)}
          onAdd={(item) => {
            setCustomOpen(false)
            onAdd(item)
          }}
        />
      </div>
    )
  }

  return (
    <div ref={rootRef} data-roomy style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div role="search" style={{ position: 'relative' }}>
        <input
          ref={inputRef}
          type="text"
          role="searchbox"
          aria-label="Search furniture"
          placeholder="Search: fan, AC, mandir…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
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

      {searching && results.length === 0 && (
        <div
          role="status"
          style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: 10, borderRadius: radius.md, border: `1px dashed ${color.border}`, background: color.surface }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: color.text, overflowWrap: 'anywhere' }}>Nothing matches “{typed}”.</div>
          <div style={{ fontSize: 11, color: color.muted }}>Try a shorter word, like “fan” or “sofa”.</div>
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
          <div style={grid}>
            {results.map((preset) => (
              <Card key={preset.type} preset={preset} onAdd={pick} color={color} unit={unit} />
            ))}
          </div>
        </>
      )}

      {!searching &&
        groups.map(({ category, items }) => (
          <div key={category} role="group" aria-label={category} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: color.muted, letterSpacing: 0.3 }}>{category}</div>
            {GROUP_NOTE[category] && <div style={{ fontSize: 11, color: color.muted, marginTop: -2 }}>{GROUP_NOTE[category]}</div>}
            {category === 'People for scale' && <PeopleSwitch color={color} />}
            <div style={grid}>
              {items.map((preset) => (
                <Card key={preset.type} preset={preset} onAdd={pick} color={color} unit={unit} />
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}
