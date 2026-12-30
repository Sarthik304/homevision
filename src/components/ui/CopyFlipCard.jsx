import { useState } from 'react'
import { usePicked } from '../../store/usePicked'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { MAX_LEVELS, levelCount, levelName, levelOf } from '../../constants/levels'
import { MAX_COPIES } from '../../utils/copyRooms'
import { COPY_DIRECTIONS, SCOPES, canMirrorScope, copyPreview, newFloorLevel, scopeRooms, scopeSummary } from '../../utils/copyFlipPlan'
import { choiceButtonStyle, solidButtonStyle, textInputStyle } from './uiStyles'
import CollapsibleSection from './CollapsibleSection'
import DimensionInput from './DimensionInput'

const UNIT_NAME = { m: 'metres', yd: 'yards', ft: 'feet', in: 'inches' }

// Where the copies go: beside the rooms on this floor, on another floor that is there already, or on a new floor above the top one.
const DESTINATIONS = [
  { key: 'beside', label: 'Beside them' },
  { key: 'floor', label: 'Another floor' },
  { key: 'new', label: 'New floor above' },
]

const clampCount = (text) => {
  const n = parseInt(text, 10)
  return Number.isFinite(n) ? Math.min(MAX_COPIES, Math.max(1, n)) : 1
}

// The Copy and flip card: flip the selected rooms, this floor or the whole plan like a mirror, or make copies of them side by side (each one the
// same way round or a mirror image of its neighbour, as flats are laid out along a corridor), or onto another floor. The thinking is
// utils/copyFlipPlan.js, and the store's flipSelection and copySelection make the change as one undo step; this only asks and tells.
export default function CopyFlipCard({ color, sectionHeader }) {
  const { rooms, selectedRoomIds, selectedRoomId, activeLevel, plot, north, unit } = useHouseStore(usePicked('rooms', 'selectedRoomIds', 'selectedRoomId', 'activeLevel', 'plot', 'north', 'unit'))
  const [chosenScope, setChosenScope] = useState(null) // null until a scope is clicked: what is picked on the plan decides until then
  const [destinationChoice, setDestinationChoice] = useState('beside')
  const [floorChoice, setFloorChoice] = useState(null)
  const [direction, setDirection] = useState('right')
  const [countText, setCountText] = useState('1')
  const [gap, setGap] = useState(0) // metres
  const [mirror, setMirror] = useState(false)
  const [result, setResult] = useState(null) // { ok, message } of the last thing done

  const state = { rooms, selectedRoomIds, selectedRoomId, activeLevel, plot, north }
  const levels = levelCount(rooms)
  const hasPicked = selectedRoomIds.length > 0 || selectedRoomId !== null
  const scope = chosenScope ?? (hasPicked ? 'selected' : levels > 1 ? 'floor' : 'plan')
  const picked = scopeRooms(state, scope)
  const fromLevel = picked.ok ? levelOf(picked.rooms[0]) : activeLevel

  // the places the copies can go for these rooms (the whole plan has several floors, which cannot all go to one)
  const otherFloors = Array.from({ length: levels }, (_, level) => level).filter((level) => level !== fromLevel)
  const available = scope === 'plan' ? ['beside'] : ['beside', ...(otherFloors.length > 0 ? ['floor'] : []), ...(levels < MAX_LEVELS ? ['new'] : [])]
  const destination = available.includes(destinationChoice) ? destinationChoice : 'beside'
  const floor = otherFloors.includes(floorChoice) ? floorChoice : (otherFloors[0] ?? 0)
  const toLevel = destination === 'beside' ? null : destination === 'new' ? newFloorLevel(rooms) : floor

  const count = clampCount(countText)
  const mirrorCheck = mirror ? canMirrorScope(state, scope) : { ok: true, why: '' }
  const preview = copyPreview({ count, mirror, direction, gap, toLevel, levels, unit })
  const sideways = direction === 'left' || direction === 'right'

  const field = textInputStyle(color)
  const note = { fontSize: 11, color: color.muted, lineHeight: 1.5, margin: 0 }
  const label = { fontSize: 11, fontWeight: 700, color: color.muted, display: 'block', marginBottom: 6 }
  const choice = (active) => ({ ...choiceButtonStyle(color, active, '8px 6px'), borderRadius: radius.sm, minWidth: 0 })
  const dimmed = (off) => (off ? { opacity: 0.45, cursor: 'default' } : null)
  const forget = (change) => (...args) => {
    setResult(null)
    change(...args)
  }

  const flip = (axis) => setResult(useHouseStore.getState().flipSelection(scope, axis))
  const make = () => setResult(useHouseStore.getState().copySelection(scope, { direction, count, gap, mirror, toLevel }))

  return (
    <div data-roomy style={{ marginTop: 20 }}>
      <CollapsibleSection id="copy-flip" title="Copy and flip" defaultOpen={false} color={color} sectionHeader={sectionHeader} gap={14}>
        <p style={note}>Flip rooms like a mirror, or copy them side by side or onto another floor: from one flat to a whole floor of flats.</p>

        <div>
          <span style={label}>What to work on</span>
          <div role="group" aria-label="What to work on" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
            {SCOPES.map(({ key, label: text }) => (
              <button key={key} className="pixel-btn" aria-pressed={scope === key} onClick={forget(() => setChosenScope(key))} style={choice(scope === key)}>
                {text}
              </button>
            ))}
          </div>
          <p style={{ ...note, marginTop: 6 }}>{scopeSummary(state, scope)}</p>
        </div>

        <div>
          <span style={label}>Flip</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
            <button className="pixel-btn" disabled={!picked.ok} onClick={() => flip('x')} title="Mirror left to right, about the middle of these rooms" style={{ ...choice(false), ...dimmed(!picked.ok) }}>
              Flip left-right
            </button>
            <button className="pixel-btn" disabled={!picked.ok} onClick={() => flip('y')} title="Mirror top to bottom, about the middle of these rooms" style={{ ...choice(false), ...dimmed(!picked.ok) }}>
              Flip top-bottom
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ ...label, marginBottom: 0 }}>Make copies</span>

          {available.length > 1 && (
            <div role="group" aria-label="Where the copies go" style={{ display: 'grid', gridTemplateColumns: `repeat(${available.length}, minmax(0, 1fr))`, gap: 6 }}>
              {DESTINATIONS.filter(({ key }) => available.includes(key)).map(({ key, label: text }) => (
                <button key={key} className="pixel-btn" aria-pressed={destination === key} onClick={forget(() => setDestinationChoice(key))} style={choice(destination === key)}>
                  {text}
                </button>
              ))}
            </div>
          )}

          {destination === 'floor' && (
            <label>
              <span style={label}>Copy to floor</span>
              <select value={floor} onChange={forget((e) => setFloorChoice(Number(e.target.value)))} style={field}>
                {otherFloors.map((level) => (
                  <option key={level} value={level}>
                    {levelName(level)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {destination === 'beside' ? (
            <>
              <div>
                <span style={label}>Which side?</span>
                <div role="group" aria-label="Which side the copies go" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                  {COPY_DIRECTIONS.map(({ key, label: text }) => (
                    <button key={key} className="pixel-btn" aria-pressed={direction === key} onClick={forget(() => setDirection(key))} style={choice(direction === key)}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', alignItems: 'end', gap: 8 }}>
                <label>
                  <span style={label}>Copies (1 to {MAX_COPIES})</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    aria-label="Number of copies"
                    min={1}
                    max={MAX_COPIES}
                    step={1}
                    value={countText}
                    onChange={forget((e) => setCountText(e.target.value))}
                    onBlur={() => setCountText(String(clampCount(countText)))}
                    style={field}
                  />
                </label>
                <label>
                  <span style={label}>Gap ({unit})</span>
                  <DimensionInput label={`Gap between the copies in ${UNIT_NAME[unit]}`} valueMeters={gap} unit={unit} min={0} max={100} onCommit={forget(setGap)} style={field} />
                </label>
              </div>
            </>
          ) : (
            mirror && (
              <div role="group" aria-label="Which way to mirror the copy" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
                <button className="pixel-btn" aria-pressed={sideways} onClick={forget(() => setDirection('right'))} style={choice(sideways)}>
                  Left-right
                </button>
                <button className="pixel-btn" aria-pressed={!sideways} onClick={forget(() => setDirection('down'))} style={choice(!sideways)}>
                  Top-bottom
                </button>
              </div>
            )
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: color.text, cursor: 'pointer' }}>
            <input type="checkbox" checked={mirror} onChange={forget((e) => setMirror(e.target.checked))} />
            {destination === 'beside' ? 'Mirror each copy' : 'Mirror the copy'}
          </label>

          <p style={{ ...note, color: mirrorCheck.ok ? color.muted : color.danger }}>{mirrorCheck.ok ? preview : `Cannot mirror: ${mirrorCheck.why}`}</p>

          <button
            className="pixel-btn"
            disabled={!picked.ok || !mirrorCheck.ok}
            onClick={make}
            style={{ ...solidButtonStyle(color), width: '100%', borderRadius: radius.sm, ...dimmed(!picked.ok || !mirrorCheck.ok) }}
          >
            Make copies
          </button>
        </div>

        <p role="status" style={result ? { ...note, fontSize: 12, color: result.ok ? color.text : color.danger, fontWeight: 600, margin: 0 } : { margin: 0 }}>
          {result?.message}
        </p>
      </CollapsibleSection>
    </div>
  )
}
