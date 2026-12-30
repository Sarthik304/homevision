import { useMemo, useState } from 'react'
import Modal from './Modal'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { MAX_MEASURED, groupedItems, measureItems, readChecks, writeChecks } from '../../utils/measureList'
import { LOAD_BEARING_NOTE } from '../../utils/structure'
import { checklistScope, openChecklist, whyNotOpened } from '../../utils/planPack'
import { DialogButton, DialogFooter } from './DialogFooter'
import { dialogButtonStyles, textInputStyle } from './uiStyles'

// The things to measure on site, each with a box to tick and a place to write what was found. Ticks and notes are kept in this browser
// with the plan (they are for a site visit on this device, not part of the design), and they go into the printed checklist and the
// plan pack. Print it to take on paper, or tick it on a phone while standing in the room.
export default function MeasureChecklist({ onClose, color }) {
  const rooms = useHouseStore((s) => s.rooms)
  const unit = useHouseStore((s) => s.unit)
  const plot = useHouseStore((s) => s.plot)
  useDesignsStore((s) => s.activeDesignId) // (the ticks belong to the design that is open)
  const scope = checklistScope()
  const items = useMemo(() => measureItems(rooms, unit, plot), [rooms, unit, plot])
  const groups = useMemo(() => groupedItems(items), [items])
  const [checks, setChecks] = useState(() => readChecks(scope))
  const [kept, setKept] = useState(true) // false when the browser would not keep them (storage switched off or full)
  const [message, setMessage] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)

  const change = (key, patch) => {
    const next = { ...checks, [key]: { done: false, measured: '', ...checks[key], ...patch } }
    setChecks(next)
    setKept(writeChecks(scope, next))
  }
  const clearAll = () => {
    setChecks({})
    setKept(writeChecks(scope, {}))
    setConfirmClear(false)
  }
  const print = () => {
    const result = openChecklist()
    setMessage(result.ok ? null : whyNotOpened(result.reason))
  }

  const done = items.filter((item) => checks[item.key]?.done).length
  const buttons = dialogButtonStyles(color)

  return (
    <Modal title="Measuring checklist" onClose={onClose} color={color} width={560}>
      {items.length === 0 ? (
        <p style={{ fontSize: 13, color: color.text, lineHeight: 1.5, margin: 0 }}>There is nothing to measure yet. Add a room to the plan first.</p>
      ) : (
        <>
          <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
            Take this to the site. Measure each thing, tick it off and write down what you find. Where it is not what the plan says, tell your architect before anything is built or bought. Your ticks are kept in this browser, and they go into the printed checklist and the plan pack.
          </p>
          {groups.map(({ group, title, items: inGroup }) => (
            <section key={group} aria-labelledby={`measure-${group}`} style={{ margin: '0 0 14px' }}>
              <h3 id={`measure-${group}`} style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: color.muted, margin: '0 0 6px' }}>
                {title}
              </h3>
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {inGroup.map((item) => {
                  const state = checks[item.key]
                  return (
                    <li key={item.key} style={{ padding: '8px 0', borderTop: `1px solid ${color.border}` }}>
                      <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', minHeight: 44 }}>
                        <input type="checkbox" checked={Boolean(state?.done)} onChange={(e) => change(item.key, { done: e.target.checked })} style={{ width: 22, height: 22, margin: '1px 0 0', flexShrink: 0, accentColor: color.brand }} />
                        <span style={{ fontSize: 13, color: color.text, lineHeight: 1.4 }}>
                          {item.what}
                          <span style={{ display: 'block', fontSize: 12, color: color.muted }}>The plan says: {item.plan}</span>
                        </span>
                      </label>
                      <input
                        type="text"
                        aria-label={`Measured on site: ${item.what}`}
                        placeholder="Measured on site"
                        maxLength={MAX_MEASURED}
                        value={state?.measured ?? ''}
                        onChange={(e) => change(item.key, { measured: e.target.value })}
                        style={{ ...textInputStyle(color), marginTop: 4 }}
                      />
                    </li>
                  )
                })}
              </ul>
              {group === 'structure' && <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '6px 0 0' }}>{LOAD_BEARING_NOTE}</p>}
            </section>
          ))}
        </>
      )}

      <DialogFooter color={color}>
        <span role="status" style={{ flex: '1 1 130px', fontSize: 12, color: message || !kept ? color.danger : color.muted, lineHeight: 1.4 }}>
          {message ?? (!kept ? "Your browser wouldn't keep these: they last until you close the page." : items.length > 0 ? `${done} of ${items.length} checked` : '')}
        </span>
        {items.length > 0 &&
          (confirmClear ? (
            <>
              <DialogButton look={buttons.danger} onClick={clearAll}>Yes, clear them</DialogButton>
              <DialogButton look={buttons.plain} onClick={() => setConfirmClear(false)}>Keep them</DialogButton>
            </>
          ) : (
            <>
              {done > 0 || Object.keys(checks).length > 0 ? (
                <DialogButton look={buttons.plain} onClick={() => setConfirmClear(true)}>Clear ticks</DialogButton>
              ) : null}
              <DialogButton look={buttons.plain} onClick={print}>Print the checklist</DialogButton>
            </>
          ))}
        {!confirmClear && (
          <DialogButton look={buttons.done} onClick={onClose}>Done</DialogButton>
        )}
      </DialogFooter>
    </Modal>
  )
}
