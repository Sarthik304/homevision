import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import Modal from '../ui/Modal'
import DesignGrid from './DesignGrid'
import ShareSheet from './ShareSheet'
import CopyForm from './CopyForm'
import useToastStore from '../../store/useToastStore'
import { copyName } from '../../utils/designNames'
import { radius } from '../../theme'
import { solidButtonStyle, textInputStyle } from '../ui/uiStyles'

const selectDesignsState = (s) => ({
  designs: s.designs,
  savingDesign: s.savingDesign,
  deletingAllDesigns: s.deletingAllDesigns,
  designsError: s.designsError,
  designsLoadFailed: s.designsLoadFailed,
  activeDesignId: s.activeDesignId,
  activeDesignName: s.activeDesignName,
  sharedDesign: s.sharedDesign,
  fetchDesigns: s.fetchDesigns,
  saveDesign: s.saveDesign,
  saveAsCopy: s.saveAsCopy,
  deleteAllDesigns: s.deleteAllDesigns,
  startNewDesign: s.startNewDesign,
})

export default function DesignsPanel({ onClose, color, onOpenAccount }) {
  const user = useAuthStore((s) => s.user)
  const {
    designs,
    savingDesign,
    deletingAllDesigns,
    designsError,
    designsLoadFailed,
    activeDesignId,
    activeDesignName,
    sharedDesign,
    fetchDesigns,
    saveDesign,
    saveAsCopy,
    deleteAllDesigns,
    startNewDesign,
  } = useDesignsStore(useShallow(selectDesignsState))
  const [nameDraft, setNameDraft] = useState(activeDesignName ?? sharedDesign?.name ?? 'Untitled design')
  const [sharingId, setSharingId] = useState(null) // the design whose share sheet is open
  const [copying, setCopying] = useState(false) // while the name for a copy of the plan on screen is asked
  const [copyBusy, setCopyBusy] = useState(false)
  const takenNames = designs.map((d) => d.name)

  useEffect(() => {
    fetchDesigns(user.id)
  }, [user.id, fetchDesigns])

  useEffect(() => {
    setNameDraft(activeDesignName ?? sharedDesign?.name ?? 'Untitled design')
  }, [activeDesignName, sharedDesign])

  const smallButton = {
    padding: '5px 10px',
    borderRadius: radius.sm,
    border: `1px solid ${color.border}`,
    background: color.bg,
    color: color.text,
    cursor: 'pointer',
    fontSize: 11,
    fontWeight: 600,
    whiteSpace: 'nowrap',
  }

  return (
    <Modal title="My designs" onClose={sharingId ? () => setSharingId(null) : onClose} color={color} width={920}>
      <div style={{ maxWidth: 480 }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
          <input
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Design name"
            style={{ ...textInputStyle(color), width: 'auto', flex: 1, minWidth: 0 }}
          />
          <button
            className="pixel-btn"
            onClick={() => saveDesign(user.id, nameDraft.trim() || 'Untitled design')}
            disabled={savingDesign}
            style={{
              ...solidButtonStyle(color, savingDesign),
              padding: '0 14px',
              borderRadius: radius.sm,
              fontSize: 12,
              whiteSpace: 'nowrap',
            }}
          >
            {savingDesign ? 'Saving…' : activeDesignId ? 'Update' : 'Save'}
          </button>
        </div>

        {activeDesignId && (
          <div style={{ display: 'flex', gap: 6, marginBottom: copying ? 8 : 14 }}>
            <button className="pixel-btn" onClick={startNewDesign} style={{ ...smallButton, flex: 1 }}>
              + Start a new design
            </button>
            <button className="pixel-btn" onClick={() => setCopying(!copying)} aria-expanded={copying} style={{ ...smallButton, flex: 1 }}>
              Save as a copy…
            </button>
          </div>
        )}

        {activeDesignId && copying && (
          <div style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <CopyForm
              label="Name for the copy"
              initialName={copyName(activeDesignName, takenNames)}
              busy={copyBusy}
              color={color}
              onCancel={() => setCopying(false)}
              onConfirm={async (name) => {
                setCopyBusy(true)
                const ok = await saveAsCopy(user.id, name)
                setCopyBusy(false)
                if (ok) {
                  setCopying(false)
                  useToastStore.getState().show(`Saved as “${name}”. You are now editing the copy; the original is as you last saved it.`)
                }
              }}
            />
            <span style={{ fontSize: 10, color: color.muted }}>Saves the plan as it is now, changes not yet saved included, as a new design to try something out.</span>
          </div>
        )}
      </div>

      {designsError && !(designsLoadFailed && designs.length === 0) && (
        <div style={{ fontSize: 12, color: color.danger, marginBottom: 10 }}>{designsError}</div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Saved designs{designs.length > 0 && <span style={{ fontWeight: 400 }}> · {designs.length}</span>}
        </span>
        {designs.length > 0 && (
          <button
            className="pixel-btn"
            onClick={() => {
              const count = designs.length
              const noun = count === 1 ? 'design' : 'designs'
              if (window.confirm(`Delete all ${count} saved ${noun}? This frees up your storage but can't be undone.`)) {
                deleteAllDesigns(user.id)
              }
            }}
            disabled={deletingAllDesigns}
            style={{
              background: 'transparent',
              border: 'none',
              color: color.danger,
              cursor: deletingAllDesigns ? 'default' : 'pointer',
              opacity: deletingAllDesigns ? 0.6 : 1,
              fontSize: 11,
              fontWeight: 600,
              padding: 0,
              textDecoration: 'underline',
            }}
          >
            {deletingAllDesigns ? 'Deleting…' : 'Delete all'}
          </button>
        )}
      </div>

      <DesignGrid
        user={user}
        color={color}
        onClose={onClose}
        onShare={setSharingId}
        onSaveHere={() => saveDesign(user.id, nameDraft.trim() || 'Untitled design')}
      />

      {onOpenAccount && (
        <div style={{ marginTop: 20, paddingTop: 14, borderTop: `1px solid ${color.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: color.muted, lineHeight: 1.5, flex: '1 1 200px' }}>
            Download all your designs, change your password, or delete your account.
          </span>
          <button className="pixel-btn" onClick={onOpenAccount} style={smallButton}>
            Account…
          </button>
        </div>
      )}

      {sharingId && <ShareSheet designId={sharingId} onClose={() => setSharingId(null)} color={color} />}
    </Modal>
  )
}
