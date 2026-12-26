import { useEffect, useId, useRef, useState } from 'react'
import { HexColorPicker } from 'react-colorful'
import useColourStore from '../../store/useColourStore'
import { PAINT_RANGES } from '../../constants/paintColours'
import { MAX_CODE_LENGTH, MAX_NAME_LENGTH, hexToRgb, normalizeHex, noteText, rgbToHex } from '../../utils/paintColours'
import { radius } from '../../theme'
import { choiceButtonStyle } from './uiStyles'

// The colour picker used for every wall, floor and outside colour: the picker you drag, the colour as a hex and as three numbers, a name and a
// code to write down for it ("Warm beige", "7841"), everyday colour names to choose from, the colours you used lately and the ones you keep,
// and a way to use the colour in other rooms. The colour is always saved as its hex; a name and a code are notes beside it (see
// utils/paintColours.js), and a colour with none just shows its hex.
//   value        the colour now ("#d8c3a0")
//   onChange     (hex) => the colour was changed
//   note         { name?, code? } written for this colour, or null; onNote(note) saves what was typed (null: nothing left)
//   others       the other rooms the colour can be used in, [{ id, name }]; onCopy(ids) uses it there (both left out: no such button)
//   copyLabel    what the colour is, in "Use this wall colour in other rooms"
//   compact      for a narrow pop-up in the 3D view
export default function ColourPicker({ value, onChange, note = null, onNote, others = [], onCopy, copyLabel = 'colour', color, compact = false }) {
  const id = useId()
  const hex = normalizeHex(value) ?? '#ffffff'
  const rgb = hexToRgb(hex)
  const { recent, favourites, addRecent, toggleFavourite } = useColourStore()
  const [hexDraft, setHexDraft] = useState(null)
  const [rgbDraft, setRgbDraft] = useState({})
  const [noteDraft, setNoteDraft] = useState(null)
  const [shown, setShown] = useState(null) // 'names' | 'recent' | 'favourites' | null: which list of colours is open
  const [copying, setCopying] = useState(false)
  const [targets, setTargets] = useState([])
  const [message, setMessage] = useState('')
  const isFavourite = favourites.includes(hex)

  // a colour that has been used is remembered once the picker rests on it (a drag across the picker passes through many), or when it closes
  const first = useRef(hex)
  const pending = useRef(null)
  useEffect(() => {
    if (hex === first.current) return undefined
    pending.current = hex
    const timer = setTimeout(() => {
      addRecent(hex)
      pending.current = null
    }, 900)
    return () => clearTimeout(timer)
  }, [hex, addRecent])
  useEffect(() => () => pending.current && addRecent(pending.current), [addRecent])

  const field = { padding: '6px 8px', fontSize: 12, border: `1px solid ${color.borderInput}`, borderRadius: radius.sm, background: color.surface, color: color.text, boxSizing: 'border-box', width: '100%', minWidth: 0 }
  const caption = { fontSize: 11, color: color.muted, display: 'block', marginBottom: 3 }

  const commitHex = () => {
    if (hexDraft === null) return
    const typed = normalizeHex(hexDraft)
    setHexDraft(null)
    if (typed) {
      onChange(typed)
      setMessage('')
    } else {
      setMessage('That is not a colour. Type six letters or numbers, like d8c3a0, or pick one above.')
    }
  }

  const typeChannel = (name, text) => {
    setRgbDraft((d) => ({ ...d, [name]: text }))
    if (text.trim() === '') return
    const n = Number(text)
    if (!Number.isFinite(n)) return
    setMessage(n < 0 || n > 255 ? 'Colour numbers run from 0 to 255, so that one was kept to the nearest.' : '')
    onChange(rgbToHex({ ...rgb, [name]: n }))
  }

  const commitNote = () => {
    if (noteDraft === null) return
    const next = { name: noteDraft.name ?? note?.name ?? '', code: noteDraft.code ?? note?.code ?? '' }
    setNoteDraft(null)
    onNote?.(next, hex)
  }

  const choose = (named) => {
    onChange(named.hex)
    onNote?.({ name: named.name, code: named.code }, named.hex) // (for the colour just chosen: the room has not been given it yet, so the caller's own colour is still the old one)
    setMessage(`${named.name} chosen. Its colour is ${named.hex}.`)
  }

  const keep = () => {
    const kept = toggleFavourite(hex)
    setMessage(kept ? `${hex} is in your favourites.` : `${hex} is no longer a favourite.`)
  }

  const copy = () => {
    if (targets.length === 0) {
      setMessage('Tick the rooms to use this colour in first.')
      return
    }
    onCopy(targets)
    const names = others.filter((o) => targets.includes(o.id)).map((o) => o.name)
    setMessage(`${copyLabel[0].toUpperCase()}${copyLabel.slice(1)} used in ${names.length === 1 ? names[0] : `${names[0]} and ${names.length - 1} other ${names.length === 2 ? 'room' : 'rooms'}`}. A wall with a colour of its own keeps it.`)
    setTargets([])
    setCopying(false)
  }

  const swatchGrid = (list, label) => (
    <div role="group" aria-label={label} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))', gap: 6, marginTop: 6 }}>
      {list.map((item) => {
        const itemHex = typeof item === 'string' ? item : item.hex
        const words = typeof item === 'string' ? itemHex : `${item.name}, ${itemHex}`
        return (
          <button
            key={itemHex}
            type="button"
            className="pixel-btn"
            aria-label={words}
            aria-pressed={itemHex === hex}
            title={typeof item === 'string' ? itemHex : item.name}
            onClick={() => (typeof item === 'string' ? (onChange(itemHex), setMessage('')) : choose(item))}
            style={{ height: 32, padding: 0, borderRadius: radius.sm, background: itemHex, border: itemHex === hex ? `2px solid ${color.brand}` : `1px solid ${color.border}`, cursor: 'pointer' }}
          />
        )
      })}
    </div>
  )

  const listButton = (key, label, count) => (
    <button
      type="button"
      className="pixel-btn"
      aria-expanded={shown === key}
      onClick={() => setShown(shown === key ? null : key)}
      style={{ ...choiceButtonStyle(color, shown === key, '6px 4px'), flex: 1, minWidth: 0, lineHeight: 1.25 }}
    >
      {label}
      {count > 0 ? ` (${count})` : ''}
    </button>
  )

  return (
    <div data-roomy data-colour-picker style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <HexColorPicker color={hex} onChange={onChange} style={{ width: '100%' }} />

      <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1.6fr 1fr 1fr 1fr', gap: 6 }}>
        <div>
          <label htmlFor={`${id}-hex`} style={caption}>
            Hex
          </label>
          <input
            id={`${id}-hex`}
            type="text"
            spellCheck={false}
            autoCapitalize="off"
            aria-label="Colour as a hex code"
            value={hexDraft ?? hex}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setHexDraft(e.target.value)}
            onBlur={commitHex}
            onKeyDown={(e) => e.key === 'Enter' && commitHex()}
            style={field}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, gridColumn: compact ? undefined : 'span 3' }}>
          {[
            ['r', 'Red'],
            ['g', 'Green'],
            ['b', 'Blue'],
          ].map(([name, word]) => (
            <div key={name}>
              <label htmlFor={`${id}-${name}`} style={caption}>
                {name.toUpperCase()}
              </label>
              <input
                id={`${id}-${name}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={255}
                step={1}
                aria-label={`${word}, 0 to 255`}
                value={rgbDraft[name] ?? rgb[name]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => typeChannel(name, e.target.value)}
                onBlur={() => setRgbDraft((d) => ({ ...d, [name]: undefined }))}
                style={field}
              />
            </div>
          ))}
        </div>
      </div>

      {onNote && (
        <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1.6fr 1fr', gap: 6 }}>
          <div>
            <label htmlFor={`${id}-name`} style={caption}>
              Colour name
            </label>
            <input
              id={`${id}-name`}
              type="text"
              maxLength={MAX_NAME_LENGTH}
              placeholder="e.g. Warm beige"
              value={noteDraft?.name ?? note?.name ?? ''}
              onChange={(e) => setNoteDraft((d) => ({ ...(d ?? {}), name: e.target.value }))}
              onBlur={commitNote}
              onKeyDown={(e) => e.key === 'Enter' && commitNote()}
              style={field}
            />
          </div>
          <div>
            <label htmlFor={`${id}-code`} style={caption}>
              Paint code
            </label>
            <input
              id={`${id}-code`}
              type="text"
              maxLength={MAX_CODE_LENGTH}
              placeholder="e.g. 7841"
              value={noteDraft?.code ?? note?.code ?? ''}
              onChange={(e) => setNoteDraft((d) => ({ ...(d ?? {}), code: e.target.value }))}
              onBlur={commitNote}
              onKeyDown={(e) => e.key === 'Enter' && commitNote()}
              style={field}
            />
          </div>
        </div>
      )}
      {onNote && (
        <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
          {noteText(note) ? `Written next to this colour: ${noteText(note)}. ` : ''}A name and code are notes for you and your painter, shown next to the colour and on the shopping list. The colour is saved as {hex}.
        </div>
      )}

      <div style={{ display: 'flex', gap: 6 }}>
        {listButton('names', 'Colour names', PAINT_RANGES.reduce((sum, range) => sum + range.colours.length, 0))}
        {listButton('recent', 'Recent', recent.length)}
        {listButton('favourites', 'Favourites', favourites.length)}
      </div>

      {shown === 'names' &&
        PAINT_RANGES.map((range) => (
          <div key={range.key}>
            <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>{range.note}</div>
            {swatchGrid(range.colours, range.label)}
          </div>
        ))}
      {shown === 'recent' &&
        (recent.length > 0 ? swatchGrid(recent, 'Recent colours') : <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>Colours you use will be listed here, so you can come back to them. They are kept in this browser.</div>)}
      {shown === 'favourites' &&
        (favourites.length > 0 ? swatchGrid(favourites, 'Favourite colours') : <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>Press &ldquo;Keep this colour&rdquo; to put a colour here. Favourites are kept in this browser, not with the design.</div>)}

      <button
        type="button"
        className="pixel-btn"
        aria-pressed={isFavourite}
        onClick={keep}
        style={{ ...choiceButtonStyle(color, isFavourite, '7px 8px'), width: '100%' }}
      >
        {isFavourite ? '★ A favourite colour' : '☆ Keep this colour'}
      </button>

      {onCopy && others.length > 0 && (
        <div>
          <button
            type="button"
            className="pixel-btn"
            aria-expanded={copying}
            onClick={() => setCopying((c) => !c)}
            style={{ ...choiceButtonStyle(color, copying, '7px 8px'), width: '100%' }}
          >
            Use this {copyLabel} in other rooms
          </button>
          {copying && (
            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div role="group" aria-label={`Rooms to use this ${copyLabel} in`} style={{ display: 'flex', flexDirection: 'column', gap: 2, maxHeight: 160, overflowY: 'auto' }}>
                {others.map((other) => (
                  <label key={other.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: color.text, padding: '3px 0' }}>
                    <input type="checkbox" checked={targets.includes(other.id)} onChange={(e) => setTargets((t) => (e.target.checked ? [...t, other.id] : t.filter((x) => x !== other.id)))} />
                    {other.name}
                  </label>
                ))}
              </div>
              <button type="button" className="pixel-btn" onClick={copy} style={{ ...choiceButtonStyle(color, true, '7px 8px'), width: '100%' }}>
                Use it there
              </button>
            </div>
          )}
        </div>
      )}

      <div aria-live="polite" style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
        {message}
      </div>
    </div>
  )
}
