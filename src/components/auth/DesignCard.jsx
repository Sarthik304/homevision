import { useCallback, useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useDesignsStore from '../../store/useDesignsStore'
import useToastStore from '../../store/useToastStore'
import { planIsAtRisk } from '../../store/usePlanPromptStore'
import useWhenSeen from '../../hooks/useWhenSeen'
import PlanThumb from '../ui/PlanThumb'
import CopyForm from './CopyForm'
import { areaText } from '../../utils/areas'
import { MAX_DESIGN_NAME, checkDesignName, copyName } from '../../utils/designNames'
import { editedFullText, editedText, roomsText, shareStatus } from '../../utils/designList'
import { radius } from '../../theme'
import { smallSolidButtonStyle, textInputStyle } from '../ui/uiStyles'
import './designGrid.css'

const selectActions = (s) => ({ saveCurrentDesign: s.saveCurrentDesign, loadDesign: s.loadDesign, copyDesign: s.copyDesign, deleteDesign: s.deleteDesign, renameDesign: s.renameDesign, loadPlans: s.loadPlans })

// what sits where the picture will be: while it is read, when it cannot be drawn, or when it did not arrive (with a way to try again)
function ThumbNote({ children }) {
  return <span>{children}</span>
}

function Picture({ plan, name, color, onRetry }) {
  const summary = plan?.summary
  if (summary) {
    return summary.thumb.length > 0 ? <PlanThumb rooms={summary.thumb} color={color} size="100%" label={`Plan of ${name}`} /> : <ThumbNote>Empty plot</ThumbNote>
  }
  if (plan?.status === 'damaged') return <ThumbNote>This design’s picture can’t be drawn</ThumbNote>
  if (plan?.status === 'failed') {
    return (
      <>
        <ThumbNote>Picture not loaded</ThumbNote>
        <button
          className="pixel-btn"
          onClick={onRetry}
          aria-label={`Try loading the picture of ${name} again`}
          style={{ padding: '4px 8px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 11, fontWeight: 600 }}
        >
          Try again
        </button>
      </>
    )
  }
  return <ThumbNote>Drawing…</ThumbNote>
}

// One saved design as a card: its picture, name, area, when it was last edited and whether its link is on, with Open, Rename,
// Copy, Share and Delete. `mode` is which of rename / copy / delete is open on this card (the grid lets only one card have one).
export default function DesignCard({ design, color, unit, now, userId, active, mode, setMode, takenNames, onSeen, onShare, onClose }) {
  const { saveCurrentDesign, loadDesign, copyDesign, deleteDesign, renameDesign, loadPlans } = useDesignsStore(useShallow(selectActions))
  const plan = useDesignsStore((s) => s.plans[design.id])
  const [busy, setBusy] = useState(null) // 'open' | 'rename' | 'copy' | 'delete' while that is being done
  const [error, setError] = useState(null)
  const [draft, setDraft] = useState(design.name)
  const buttons = useRef({})
  const refocus = useRef(null)

  const seen = useCallback(() => onSeen(design.id), [onSeen, design.id])
  const cardRef = useWhenSeen(seen)

  // after rename, copy or delete is put away without doing it, the button that opened it gets the focus back
  useEffect(() => {
    if (mode === null && refocus.current) {
      buttons.current[refocus.current]?.focus()
      refocus.current = null
    }
  }, [mode])

  const begin = (next) => {
    setError(null)
    setDraft(design.name)
    setMode(next)
  }
  const cancel = () => {
    refocus.current = mode
    setError(null)
    setMode(null)
  }
  const cancelOnEscape = (e) => {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    cancel()
  }

  // opening replaces the plan on screen, so when that plan is only in this browser (or has changes the account does not have) the
  // card asks first
  const open = () => {
    if (planIsAtRisk()) begin('replace')
    else openNow()
  }

  const saveThenOpen = async () => {
    setBusy('open')
    setError(null)
    let saved = false
    try {
      saved = await saveCurrentDesign(userId)
    } catch {
      saved = false
    }
    if (!saved) {
      setBusy(null)
      setError(`Couldn’t save your plan, so nothing was opened and your plan is still on screen. ${useDesignsStore.getState().saveError ?? ''}`.trim())
      return
    }
    await openNow()
  }

  const openNow = async () => {
    setBusy('open')
    setError(null)
    if (await loadDesign(design.id)) {
      onClose()
      return
    }
    setBusy(null)
    setError(`Couldn’t open it. ${useDesignsStore.getState().designsError ?? ''}`.trim())
  }

  const rename = async (e) => {
    e.preventDefault()
    if (busy) return
    const checked = checkDesignName(draft)
    if (checked.error) {
      setError(checked.error)
      return
    }
    setBusy('rename')
    setError(null)
    const result = await renameDesign(userId, design.id, checked.name)
    setBusy(null)
    if (result.ok) {
      refocus.current = 'rename'
      setMode(null)
      useToastStore.getState().show(`Renamed to “${checked.name}”.`)
    } else {
      setError(`Couldn’t rename it. ${result.error}`)
    }
  }

  const copy = async (name) => {
    setBusy('copy')
    setError(null)
    const id = await copyDesign(userId, design.id, name)
    setBusy(null)
    if (id) {
      refocus.current = 'copy'
      setMode(null)
      useToastStore.getState().show(`Made “${name}”. It is in your list of saved designs.`)
    } else {
      setError(`Couldn’t make the copy. ${useDesignsStore.getState().designsError ?? ''}`.trim())
    }
  }

  const remove = async () => {
    setBusy('delete')
    setError(null)
    const gone = await deleteDesign(userId, design.id)
    if (gone) {
      useToastStore.getState().show(`Deleted “${design.name}”.`)
      return // (the card goes with it)
    }
    setBusy(null)
    setError(`Couldn’t delete it. ${useDesignsStore.getState().designsError ?? ''}`.trim())
  }

  const summary = plan?.summary
  const status = shareStatus(design, now)
  const statusColor = status.state === 'live' ? color.brand : status.state === 'expired' ? color.danger : color.muted
  const buttonStyle = {
    padding: '5px 10px',
    borderRadius: radius.sm,
    border: `1px solid ${color.border}`,
    background: color.bg,
    color: color.text,
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  }
  const errorLine = error && (
    <div role="alert" style={{ color: color.danger, fontSize: 12 }}>
      {error}
    </div>
  )

  return (
    <li
      ref={cardRef}
      className="design-card"
      aria-label={design.name}
      style={{ border: `1px solid ${active ? color.brand : color.border}`, background: active ? color.brandTint : color.bg, color: color.text }}
    >
      <div className="design-thumb" aria-busy={!summary && plan?.status !== 'damaged' && plan?.status !== 'failed'} style={{ background: color.surface, color: color.muted }}>
        <Picture plan={plan} name={design.name} color={color} onRetry={() => loadPlans([design.id], { retry: true })} />
      </div>

      <div className="design-body">
        <div className="design-title">
          <span className="design-name" title={design.name}>
            {design.name}
          </span>
          {active && (
            <span className="design-badge" style={{ background: color.brand, color: color.onBrand }}>
              Open now
            </span>
          )}
        </div>
        <div className="design-meta design-facts" style={{ color: color.muted }}>
          {summary ? (
            summary.roomCount ? (
              // each figure stays on one line (a break would leave "ft", or "up", alone)
              <>
                <span className="design-figure">Carpet {areaText(summary.carpet, unit)}</span>
                <span className="design-figure">Built-up {areaText(summary.builtUp, unit)}</span>
              </>
            ) : (
              <span>No rooms yet</span>
            )
          ) : (
            <span>{plan?.status === 'damaged' ? 'Its data couldn’t be read' : 'Area: working it out…'}</span>
          )}
        </div>
        <div className="design-meta design-facts" style={{ color: color.muted }}>
          {summary?.roomCount > 0 && <span className="design-figure">{roomsText(summary)}</span>}
          <time className="design-figure" dateTime={design.updated_at} title={editedFullText(design.updated_at)}>
            {editedText(design.updated_at, now)}
          </time>
          <span className="design-figure" style={{ color: statusColor, fontWeight: status.state === 'off' ? 400 : 600 }}>
            {status.text}
          </span>
        </div>
      </div>

      {mode === 'rename' && (
        <form className="design-panel design-panel-row" data-own-escape onKeyDown={cancelOnEscape} onSubmit={rename}>
          <input
            aria-label={`New name for ${design.name}`}
            aria-invalid={Boolean(error)}
            value={draft}
            maxLength={MAX_DESIGN_NAME}
            autoFocus
            disabled={busy === 'rename'}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setDraft(e.target.value)}
            style={{ ...textInputStyle(color), width: '100%' }}
          />
          <div className="design-buttons">
            <button type="submit" className="pixel-btn" disabled={busy === 'rename'} style={{ ...smallSolidButtonStyle(color, '5px 12px'), opacity: busy === 'rename' ? 0.7 : 1 }}>
              {busy === 'rename' ? 'Saving…' : 'Save name'}
            </button>
            <button type="button" className="pixel-btn" onClick={cancel} disabled={busy === 'rename'} style={buttonStyle}>
              Cancel
            </button>
          </div>
          {errorLine}
        </form>
      )}

      {mode === 'copy' && (
        <div className="design-panel" data-own-escape onKeyDown={cancelOnEscape}>
          <CopyForm label={`Name for the copy of ${design.name}`} initialName={copyName(design.name, takenNames)} busy={busy === 'copy'} color={color} onCancel={cancel} onConfirm={copy} />
          {active && <span style={{ fontSize: 11, color: color.muted }}>Copies what was last saved: changes you have not saved yet are not in it.</span>}
          {errorLine}
        </div>
      )}

      {mode === 'replace' && (
        <div className="design-panel" role="group" aria-label={`Replace your plan with ${design.name}?`} data-own-escape onKeyDown={cancelOnEscape}>
          <p>
            The plan on your screen has changes that are not saved to your account. Opening “{design.name}” replaces it.
          </p>
          <div className="design-buttons">
            <button type="button" className="pixel-btn" autoFocus onClick={saveThenOpen} disabled={busy === 'open'} style={{ ...smallSolidButtonStyle(color, '5px 12px'), opacity: busy === 'open' ? 0.7 : 1 }}>
              {busy === 'open' ? 'Please wait…' : 'Save it first, then open'}
            </button>
            <button type="button" className="pixel-btn" onClick={openNow} disabled={busy === 'open'} style={{ ...buttonStyle, color: color.danger, borderColor: color.danger }}>
              Open without saving
            </button>
            <button type="button" className="pixel-btn" onClick={cancel} disabled={busy === 'open'} style={buttonStyle}>
              Cancel
            </button>
          </div>
          {errorLine}
        </div>
      )}

      {mode === 'delete' && (
        <div className="design-panel" role="group" aria-label={`Delete ${design.name}?`} data-own-escape onKeyDown={cancelOnEscape}>
          <p>
            Delete “{design.name}”? This can’t be undone.
            {active && ' It is the plan you have open: it stays on the screen, but it will no longer be saved in your list.'}
          </p>
          <div className="design-buttons">
            <button type="button" className="pixel-btn" autoFocus onClick={cancel} disabled={busy === 'delete'} style={buttonStyle}>
              Keep it
            </button>
            <button
              type="button"
              className="pixel-btn"
              onClick={remove}
              disabled={busy === 'delete'}
              style={{ ...buttonStyle, background: color.danger, borderColor: color.danger, color: color.onBrand, opacity: busy === 'delete' ? 0.7 : 1 }}
            >
              {busy === 'delete' ? 'Deleting…' : 'Delete it'}
            </button>
          </div>
          {errorLine}
        </div>
      )}

      {mode === null && (
        <div className="design-actions">
          <button
            className="pixel-btn design-open"
            ref={(el) => (buttons.current.replace = el)}
            onClick={open}
            disabled={busy === 'open'}
            aria-label={`Open ${design.name}`}
            style={{ ...smallSolidButtonStyle(color, '5px 12px'), opacity: busy === 'open' ? 0.7 : 1 }}
          >
            {busy === 'open' ? 'Opening…' : 'Open'}
          </button>
          <button className="pixel-btn" ref={(el) => (buttons.current.rename = el)} onClick={() => begin('rename')} aria-label={`Rename ${design.name}`} style={buttonStyle}>
            Rename
          </button>
          <button className="pixel-btn" ref={(el) => (buttons.current.copy = el)} onClick={() => begin('copy')} aria-label={`Copy ${design.name}`} style={buttonStyle}>
            Copy…
          </button>
          <button
            className="pixel-btn"
            onClick={() => onShare(design.id)}
            aria-label={`Share ${design.name}`}
            style={{ ...buttonStyle, ...(design.is_public ? { color: color.brand, borderColor: color.brand } : {}) }}
          >
            Share…
          </button>
          <button
            className="pixel-btn"
            ref={(el) => (buttons.current.delete = el)}
            onClick={() => begin('delete')}
            aria-label={`Delete ${design.name}`}
            style={{ ...buttonStyle, color: color.danger, borderColor: color.danger }}
          >
            Delete
          </button>
          {errorLine}
        </div>
      )}
    </li>
  )
}
