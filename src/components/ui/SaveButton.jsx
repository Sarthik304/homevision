import { usePicked } from '../../store/usePicked'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import useAutosaveStatus from '../../store/useAutosaveStatus'
import { saveStatus } from '../../utils/saveStatus'
import { samePlot } from '../../utils/plot'
import { sameBrief } from '../../utils/brief'
import { smallSolidButtonStyle } from './uiStyles'
import { radius } from '../../theme'

// Save, in the header for everyone. Signed out, it offers a free account (the plan is already kept in this browser,
// so nothing is lost meanwhile). Signed in, it saves to the account and says plainly where things stand:
// Saving… / Saved 2:41 pm / Unsaved changes / Couldn't save (the button stays ready to try again). `compact` is the phone's version: no words beside it.
export default function SaveButton({ color, compact, note = false, onNeedAccount }) {
  const user = useAuthStore((s) => s.user)
  const keptHere = useAutosaveStatus((s) => s.kept)
  const rooms = useHouseStore((s) => s.rooms)
  const north = useHouseStore((s) => s.north)
  const cutHeight = useHouseStore((s) => s.cutHeight)
  const plot = useHouseStore((s) => s.plot)
  const brief = useHouseStore((s) => s.brief)
  const {
    activeDesignId, savingDesign, saveError, savedAt, savedRooms, savedNorth, savedCutHeight, savedPlot, savedBrief, saveCurrentDesign
  } = useDesignsStore(
    usePicked(
      'activeDesignId', 'savingDesign', 'saveError', 'savedAt', 'savedRooms', 'savedNorth', 'savedCutHeight', 'savedPlot', 'savedBrief',
      'saveCurrentDesign'
    )
  )

  if (!user) {
    // Signed out, the plan is kept only in this browser. `note` (a bar with room to spare) says so beside the button, and that it
    // is not kept at all when the browser refuses; the tooltip carries the same, in one short line.
    const title = keptHere ? 'Saved on this device only. A free account keeps it online.' : 'Not saved: closing this page would lose the plan.'
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          className="pixel-btn"
          data-tour="save"
          onClick={onNeedAccount}
          aria-label="Save free — create account"
          title={title}
          style={smallSolidButtonStyle(color, '6px 12px')}
        >
          {compact ? 'Save' : 'Save free — create account'}
        </button>
        {note && !compact && (
          <span role="status" aria-live="polite" title={title} style={{ fontSize: 12, color: keptHere ? color.muted : color.danger, whiteSpace: 'nowrap' }}>
            {keptHere ? 'Saved on this device' : 'Not saved on this device'}
          </span>
        )}
      </div>
    )
  }

  const unsaved = savedRooms !== rooms || savedNorth !== north || savedCutHeight !== cutHeight || !samePlot(savedPlot, plot) || !sameBrief(savedBrief, brief)
  const status = saveStatus({ saving: savingDesign, failed: saveError != null, unsaved, savedAt, everSaved: activeDesignId != null })
  const needsSaving = unsaved || saveError != null
  const tone = { muted: color.muted, ok: color.text, danger: color.danger }[status.tone]
  const label = savingDesign ? 'Saving…' : compact && !needsSaving ? 'Saved ✓' : 'Save'
  const style = needsSaving
    ? smallSolidButtonStyle(color, '6px 14px')
    : { padding: '6px 14px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.surface, color: color.text, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <button
        className="pixel-btn"
        data-tour="save"
        onClick={() => saveCurrentDesign(user.id)}
        disabled={savingDesign}
        aria-label={`Save — ${status.text}`}
        title={saveError ?? (needsSaving ? `${status.text}. The account has your last save only.` : `${status.text} to your account.`)}
        style={{ ...style, cursor: savingDesign ? 'default' : 'pointer', opacity: savingDesign ? 0.7 : 1 }}
      >
        {label}
      </button>
      {!compact && (
        <span role="status" aria-live="polite" style={{ fontSize: 12, color: tone, whiteSpace: 'nowrap' }}>
          {status.text}
        </span>
      )}
    </div>
  )
}
