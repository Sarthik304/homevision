import { useMemo, useState } from 'react'
import Modal from './Modal'
import FurnishPreview from './FurnishPreview'
import useHouseStore from '../../store/useHouseStore'
import { radius } from '../../theme'
import { FURNITURE_SETS, STYLES, setNamed, setsFor } from '../../constants/furnitureSets'
import { autoFurnish, autoSetFor, furnishability, furnishingOf } from '../../utils/autoFurnish'
import { roomUseOf } from '../../utils/roomUse'
import { popupInputStyle, solidButtonStyle } from './uiStyles'

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// "Side table, Chair": what was left out of a set, and why
const leftOut = (skipped) => skipped.map((s) => `${s.label} (${s.why})`).join(', ')

// The dialog for putting a set of furniture in a room. It shows where the set would go, and nothing is added until the button is pressed.
//   mode 'auto'  starts from the set that suits what the room is for, and falls back to a smaller one when that will not fit
//   mode 'sets'  starts with nothing chosen (or the room's own set), and a set picked by hand is tried as it is
function FurnishDialog({ room, mode, color, onClose }) {
  const start = autoSetFor(room)
  const [setKey, setSetKey] = useState(start?.key ?? '')
  const [style, setStyle] = useState('catalogue')
  const [variant, setVariant] = useState(0)
  const [picked, setPicked] = useState(mode === 'sets') // (a set chosen by hand is tried as it is: nothing smaller is put in its place)
  const [error, setError] = useState(null)
  const already = furnishingOf(room).length
  const use = roomUseOf(room)

  const result = useMemo(() => (setKey ? autoFurnish(room, { setKey, variant, style, fallback: !picked }) : null), [room, setKey, variant, style, picked])
  const options = result?.ok ? result.options.length : 0
  const pieces = result?.ok ? result.pieces : []
  const used = result?.ok ? result.set : setNamed(setKey)

  const choose = (key) => {
    setSetKey(key)
    setPicked(true)
    setVariant(0)
    setError(null)
  }

  const add = () => {
    const { ok } = useHouseStore.getState().addFurnitureSet(room.id, pieces)
    if (ok) onClose()
    else setError('Nothing was added. The room may have been locked or taken away in the meantime.')
  }

  const label = { fontSize: 12, color: color.muted, display: 'block', marginBottom: 4 }
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 10px' }
  const ownSets = setsFor(use).filter((set) => set.use === use)
  const otherSets = FURNITURE_SETS.filter((set) => set.use !== use)

  return (
    <Modal title={`Furnish ${room.name}`} onClose={onClose} color={color} width={520}>
      <p style={note}>
        {mode === 'auto'
          ? 'A set of furniture suited to this room, placed with its back to a wall and with doors, windows and walkways kept clear. Nothing is added until you press the button, and one Undo takes it all back.'
          : 'Pick a ready-made set of furniture. It is placed with its back to a wall and with doors, windows and walkways kept clear. Nothing is added until you press the button, and one Undo takes it all back.'}
      </p>

      {already > 0 && (
        <p role="status" style={{ ...note, color: color.text, background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.sm, padding: '8px 10px' }}>
          This room already has {plural(already, 'piece', 'pieces')}. The new ones are fitted around them. Nothing you placed is moved or taken out.
        </p>
      )}

      <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', marginBottom: 10 }}>
        <div>
          <label htmlFor="furnish-set" style={label}>Set of furniture</label>
          <select id="furnish-set" value={setKey} onChange={(e) => choose(e.target.value)} style={popupInputStyle(color)}>
            {!setKey && <option value="">Choose a set…</option>}
            {ownSets.length > 0 && (
              <optgroup label="For this room">
                {ownSets.map((set) => (
                  <option key={set.key} value={set.key}>{set.title}</option>
                ))}
              </optgroup>
            )}
            <optgroup label={ownSets.length > 0 ? 'Other sets' : 'Sets'}>
              {otherSets.map((set) => (
                <option key={set.key} value={set.key}>{set.title}</option>
              ))}
            </optgroup>
          </select>
        </div>
        <div>
          <label htmlFor="furnish-style" style={label}>Colours</label>
          <select id="furnish-style" value={style} onChange={(e) => { setStyle(e.target.value); setError(null) }} style={popupInputStyle(color)}>
            {STYLES.map((s) => (
              <option key={s.key} value={s.key}>{s.title}</option>
            ))}
          </select>
        </div>
      </div>

      {!setKey && <p style={note}>Choose a set above to see where it would go in this room.</p>}

      {result && !result.ok && (
        <div role="status" style={{ ...note, color: color.text, background: color.surface, border: `1px dashed ${color.border}`, borderRadius: radius.sm, padding: '10px 12px' }}>
          {result.text} {result.why === 'noroom' && (picked && used?.smaller ? 'Try a smaller set from the list, or add pieces one at a time from the furniture list.' : 'Add pieces one at a time from the furniture list instead.')}
        </div>
      )}

      {result?.ok && (
        <>
          <p style={{ ...note, color: color.text, marginBottom: 6 }}>
            <strong>{used.title}.</strong> {used.contains}.
            {result.fellBack && ' This room is too small for the usual set, so this is a smaller one.'}
          </p>
          <FurnishPreview
            room={room}
            pieces={pieces}
            color={color}
            label={`Plan of ${room.name} with ${plural(pieces.length, 'new piece', 'new pieces')}: ${pieces.map((p) => p.label).join(', ')}`}
          />
          <p style={{ ...note, marginTop: 8 }}>
            {pieces.map((p) => p.label).join(' · ')}
            {result.skipped.length > 0 && ` · Left out: ${leftOut(result.skipped)}.`}
          </p>
          {options > 1 && (
            <button
              className="pixel-btn"
              onClick={() => setVariant(result.variant + 1)}
              style={{ minHeight: 44, padding: '0 14px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.surface, color: color.text, fontSize: 12, fontWeight: 700, cursor: 'pointer', marginBottom: 10 }}
            >
              Try another arrangement ({result.variant + 1} of {options})
            </button>
          )}
        </>
      )}

      {error && (
        <p role="alert" style={{ ...note, color: color.danger }}>
          {error}
        </p>
      )}

      {/* the buttons stay in reach however short the screen is: the rest scrolls under them */}
      <div style={{ position: 'sticky', bottom: -20, margin: '0 -20px -20px', padding: '10px 20px', background: color.bg, borderTop: `1px solid ${color.border}`, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button className="pixel-btn" onClick={onClose} style={{ minHeight: 44, padding: '0 16px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
          Cancel
        </button>
        <button
          className="pixel-btn"
          onClick={add}
          disabled={pieces.length === 0}
          style={{ ...solidButtonStyle(color), minHeight: 44, padding: '0 18px', borderRadius: radius.sm, opacity: pieces.length === 0 ? 0.5 : 1, cursor: pieces.length === 0 ? 'default' : 'pointer' }}
        >
          {pieces.length === 0 ? 'Add' : `Add ${plural(pieces.length, 'piece', 'pieces')}`}
        </button>
      </div>
    </Modal>
  )
}

const button = (color, enabled) => ({
  minHeight: 44,
  width: '100%',
  padding: '0 12px',
  borderRadius: radius.sm,
  border: `1px solid ${color.border}`,
  background: color.surface,
  color: color.text,
  fontSize: 12,
  fontWeight: 700,
  cursor: enabled ? 'pointer' : 'default',
  textAlign: 'left',
  opacity: enabled ? 1 : 0.55,
})

// The two buttons at the top of a room's Furniture section: Auto-furnish (a set for what the room is for) and + Add a set (any set, by name).
// A room that cannot be furnished (a locked one, a four-sided one) is not offered either, and says why.
export default function FurnishCard({ room, color }) {
  const [open, setOpen] = useState(null) // 'auto' | 'sets' | null
  const can = furnishability(room)
  if (!can.ok) {
    return (
      <div data-roomy style={{ fontSize: 12, color: color.muted, lineHeight: 1.5 }}>
        {can.text}
      </div>
    )
  }
  const set = autoSetFor(room)
  const use = roomUseOf(room)
  return (
    <div data-roomy style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <button className="pixel-btn" onClick={() => setOpen('auto')} disabled={!set} style={button(color, Boolean(set))} aria-describedby={set ? undefined : 'furnish-why'}>
        Auto-furnish this room
      </button>
      {!set && (
        <div id="furnish-why" style={{ fontSize: 11, color: color.muted, lineHeight: 1.5 }}>
          {use === 'service'
            ? 'Nothing is suggested for a store, passage or utility room.'
            : 'Name the room Bedroom, Living Room, Kitchen and so on, and Auto-furnish can suggest what goes in it.'}
        </div>
      )}
      <button className="pixel-btn" onClick={() => setOpen('sets')} style={button(color, true)}>
        + Add a set
      </button>
      {open && <FurnishDialog room={room} mode={open} color={color} onClose={() => setOpen(null)} />}
    </div>
  )
}
