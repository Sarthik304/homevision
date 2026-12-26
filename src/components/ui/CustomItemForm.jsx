import { useEffect, useId, useRef, useState } from 'react'
import { radius } from '../../theme'
import { CUSTOM_SIZE_KEYS, MAX_CUSTOM_NAME, checkCustomItem, tooBigForRoom } from '../../utils/customItem'
import { popupFieldLabel, popupInputStyle, solidButtonStyle } from './uiStyles'

// "Custom item": the name and the size of something the person already has (a sofa, a cot, a fridge), typed in the plan's own unit,
// to be put in the room as a labelled box. Nothing is added until every box is right, and each wrong one says why.
// `room` ({ width, height }, optional) is the room it is going into, to say when the piece is bigger than it.
const SIZE_LABELS = { width: 'Width', depth: 'Depth', height: 'Height' }

export default function CustomItemForm({ unit, color, onAdd, onCancel, room = null }) {
  const nameId = useId()
  const [values, setValues] = useState({ name: '', width: '', depth: '', height: '' })
  const [touched, setTouched] = useState({}) // the boxes left (or all of them after pressing Add) whose problems are shown
  const nameRef = useRef(null)
  useEffect(() => nameRef.current?.focus(), []) // (the first thing to do is type the name)
  const result = checkCustomItem(values, unit)
  const errors = result.ok ? {} : result.errors
  const shown = (key) => (touched[key] ? errors[key] : undefined)
  const change = (key) => (e) => setValues((was) => ({ ...was, [key]: e.target.value }))
  const leave = (key) => () => setTouched((was) => ({ ...was, [key]: true }))

  const submit = (e) => {
    e.preventDefault()
    if (!result.ok) {
      setTouched({ name: true, width: true, depth: true, height: true })
      const first = ['name', ...CUSTOM_SIZE_KEYS].find((key) => errors[key])
      e.currentTarget.querySelector(`[data-field="${first}"]`)?.focus()
      return
    }
    onAdd(result.item)
  }

  const problems = ['name', ...CUSTOM_SIZE_KEYS].filter((key) => shown(key))
  const input = (key, extra) => (
    <input
      type="text"
      data-field={key}
      value={values[key]}
      onChange={change(key)}
      onBlur={leave(key)}
      aria-invalid={shown(key) ? true : undefined}
      autoComplete="off"
      spellCheck={false}
      style={{ ...popupInputStyle(color), ...(shown(key) ? { borderColor: color.danger } : null) }}
      {...extra}
    />
  )

  return (
    <form onSubmit={submit} noValidate aria-label="Custom item" data-roomy style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div>
        <div style={{ fontSize: 12, fontWeight: 700, color: color.text }}>Custom item</div>
        <div style={{ fontSize: 11, color: color.muted, lineHeight: 1.35 }}>Type the name and size of something you already have, like a sofa or a cot, to see if it fits.</div>
      </div>

      <div>
        <label htmlFor={nameId} style={popupFieldLabel(color)}>
          Name
        </label>
        {input('name', { id: nameId, ref: nameRef, maxLength: MAX_CUSTOM_NAME, placeholder: 'Our sofa', enterKeyHint: 'next' })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
        {CUSTOM_SIZE_KEYS.map((key) => (
          <div key={key}>
            <label htmlFor={`${nameId}-${key}`} style={popupFieldLabel(color)}>
              {SIZE_LABELS[key]} ({unit})
            </label>
            {input(key, { id: `${nameId}-${key}`, inputMode: 'decimal', enterKeyHint: key === 'height' ? 'done' : 'next' })}
          </div>
        ))}
      </div>

      {problems.length > 0 && (
        <ul role="alert" style={{ margin: 0, paddingLeft: 16, fontSize: 11, color: color.danger, lineHeight: 1.4 }}>
          {problems.map((key) => (
            <li key={key}>{errors[key]}</li>
          ))}
        </ul>
      )}

      {result.ok && room && tooBigForRoom(result.item, room) && (
        <div role="status" style={{ fontSize: 11, color: color.muted, lineHeight: 1.4 }}>
          This is bigger than the room, so it will stick out of a wall. You can still add it and see.
        </div>
      )}

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button type="submit" className="pixel-btn" style={{ ...solidButtonStyle(color), flex: '1 1 120px', padding: '8px 10px', borderRadius: radius.sm, fontSize: 12 }}>
          Add to the room
        </button>
        <button
          type="button"
          className="pixel-btn"
          onClick={onCancel}
          style={{ flex: '1 1 90px', padding: '8px 10px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.surface, color: color.text, cursor: 'pointer', fontSize: 12, fontWeight: 700 }}
        >
          Back to the list
        </button>
      </div>
    </form>
  )
}
