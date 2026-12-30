import { useState } from 'react'
import Modal from './Modal'
import useAuthStore from '../../store/useAuthStore'
import useHouseStore from '../../store/useHouseStore'
import { BRIEF_MAX_CHARS, COUNT_FIELDS, MAX_COUNT, TEXT_FIELDS, briefFromForm, briefLength, formFromBrief, roomFor } from '../../utils/brief'
import { DialogButton, DialogFooter } from './DialogFooter'
import { dialogButtonStyles, textInputStyle } from './uiStyles'

const FIELD_LABEL = (color) => ({ display: 'block', fontSize: 13, fontWeight: 700, color: color.text, marginBottom: 2 })
const HINT = (color) => ({ fontSize: 11, color: color.muted, lineHeight: 1.4, margin: '0 0 6px' })

// The brief for the architect: a short form, in plain words, saved with the plan as it is typed (there is no Save button to forget).
// The answers are kept in the house store (see utils/brief.js), so they go wherever the plan goes: this browser, the account's saved
// design, a plan file, a plan link and the plan pack.
export default function BriefDialog({ onClose, color }) {
  const brief = useHouseStore((s) => s.brief)
  const setBrief = useHouseStore((s) => s.setBrief)
  const signedIn = useAuthStore((s) => Boolean(s.user))
  const [form, setForm] = useState(() => formFromBrief(brief)) // what is in the boxes (the store keeps the tidied version)
  const [confirmClear, setConfirmClear] = useState(false)

  const change = (key, value) => {
    const next = { ...form, [key]: value }
    setForm(next)
    setBrief(briefFromForm(next))
  }
  const clearAll = () => {
    setForm(formFromBrief(null))
    setBrief(null)
    setConfirmClear(false)
  }

  const used = briefLength(briefFromForm(form))
  const full = used >= BRIEF_MAX_CHARS
  const textInput = textInputStyle(color)
  const counts = (group) => COUNT_FIELDS.filter((field) => field.group === group)

  const countBox = ({ key, label }) => (
    <div key={key} style={{ flex: 1, minWidth: 0 }}>
      <label htmlFor={`brief-${key}`} style={{ ...FIELD_LABEL(color), fontWeight: 600, fontSize: 12 }}>
        {label}
      </label>
      <input
        id={`brief-${key}`}
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_COUNT}
        step={1}
        value={form[key]}
        placeholder="–"
        onChange={(e) => change(key, e.target.value)}
        style={textInput}
      />
    </div>
  )

  const buttons = dialogButtonStyles(color)

  return (
    <Modal title="Brief for your architect" onClose={onClose} color={color} width={520}>
      <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: '0 0 6px' }}>Say what you want from the home, in your own words. Answer only what you like: your architect reads it with the plan.</p>
      <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 14px' }}>
        {signedIn ? 'It is saved with this design when you press Save.' : 'It is kept with your plan in this browser. Create a free account to keep it online.'} It also goes into a plan file, a share link (you can leave it out) and the plan pack, so write only what you would tell the people you send those to.
      </p>

      <fieldset style={{ border: 'none', padding: 0, margin: '0 0 14px' }}>
        <legend style={FIELD_LABEL(color)}>Who will live here</legend>
        <div style={{ display: 'flex', gap: 10 }}>{counts('people').map(countBox)}</div>
      </fieldset>

      <fieldset style={{ border: 'none', padding: 0, margin: '0 0 14px' }}>
        <legend style={FIELD_LABEL(color)}>How many rooms do you want?</legend>
        <div style={{ display: 'flex', gap: 10 }}>{counts('rooms').map(countBox)}</div>
      </fieldset>

      {TEXT_FIELDS.map(({ key, label, hint, rows }) => (
        <div key={key} style={{ margin: '0 0 14px' }}>
          <label htmlFor={`brief-${key}`} style={FIELD_LABEL(color)}>
            {label}
          </label>
          <p id={`brief-${key}-hint`} style={HINT(color)}>
            {hint}
          </p>
          {rows === 1 ? (
            <input id={`brief-${key}`} type="text" value={form[key]} maxLength={roomFor(key, form)} aria-describedby={`brief-${key}-hint`} onChange={(e) => change(key, e.target.value)} style={textInput} />
          ) : (
            <textarea
              id={`brief-${key}`}
              value={form[key]}
              rows={rows}
              maxLength={roomFor(key, form)}
              aria-describedby={`brief-${key}-hint`}
              onChange={(e) => change(key, e.target.value)}
              style={{ ...textInput, resize: 'vertical', lineHeight: 1.4, fontFamily: 'inherit' }}
            />
          )}
        </div>
      ))}

      <DialogFooter color={color}>
        <span role="status" style={{ flex: '1 1 140px', fontSize: 12, color: full ? color.danger : color.muted, lineHeight: 1.4 }}>
          {full ? `That is the most there is room for (${BRIEF_MAX_CHARS.toLocaleString('en-US')} letters). Shorten an answer to write more.` : `${used.toLocaleString('en-US')} of ${BRIEF_MAX_CHARS.toLocaleString('en-US')} letters used`}
        </span>
        {confirmClear ? (
          <>
            <DialogButton look={buttons.danger} onClick={clearAll}>Yes, clear it all</DialogButton>
            <DialogButton look={buttons.plain} onClick={() => setConfirmClear(false)}>Keep it</DialogButton>
          </>
        ) : (
          <>
            {used > 0 || Object.values(form).some((value) => value !== '') ? (
              <DialogButton look={buttons.plain} onClick={() => setConfirmClear(true)}>Clear</DialogButton>
            ) : null}
            <DialogButton look={buttons.done} onClick={onClose}>Done</DialogButton>
          </>
        )}
      </DialogFooter>
    </Modal>
  )
}
