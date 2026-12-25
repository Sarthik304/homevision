import { useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import Modal from '../ui/Modal'
import DeleteAccountSection from './DeleteAccountSection'
import { expiryTag, linkState } from '../../utils/shareExpiry'
import ShareSheet from './ShareSheet'
import CopyForm from './CopyForm'
import useToastStore from '../../store/useToastStore'
import { copyName } from '../../utils/designNames'
import { radius } from '../../theme'
import { solidButtonStyle, textInputStyle } from '../ui/uiStyles'

const selectDesignsState = (s) => ({
  designs: s.designs,
  loadingDesigns: s.loadingDesigns,
  savingDesign: s.savingDesign,
  deletingAllDesigns: s.deletingAllDesigns,
  designsError: s.designsError,
  activeDesignId: s.activeDesignId,
  activeDesignName: s.activeDesignName,
  sharedDesign: s.sharedDesign,
  fetchDesigns: s.fetchDesigns,
  saveDesign: s.saveDesign,
  saveAsCopy: s.saveAsCopy,
  copyDesign: s.copyDesign,
  loadDesign: s.loadDesign,
  deleteDesign: s.deleteDesign,
  deleteAllDesigns: s.deleteAllDesigns,
  startNewDesign: s.startNewDesign,
})

export default function DesignsPanel({ onClose, color }) {
  const user = useAuthStore((s) => s.user)
  const {
    designs,
    loadingDesigns,
    savingDesign,
    deletingAllDesigns,
    designsError,
    activeDesignId,
    activeDesignName,
    sharedDesign,
    fetchDesigns,
    saveDesign,
    saveAsCopy,
    copyDesign,
    loadDesign,
    deleteDesign,
    deleteAllDesigns,
    startNewDesign,
  } = useDesignsStore(useShallow(selectDesignsState))
  const [nameDraft, setNameDraft] = useState(activeDesignName ?? sharedDesign?.name ?? 'Untitled design')
  const [sharingId, setSharingId] = useState(null) // the design whose share sheet is open
  const [copying, setCopying] = useState(null) // 'open' (a copy of the plan on screen) or a design's id (a copy of that saved design), while its name is asked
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
    <Modal title="My designs" onClose={sharingId ? () => setSharingId(null) : onClose} color={color} width={380}>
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
        <div style={{ display: 'flex', gap: 6, marginBottom: copying === 'open' ? 8 : 14 }}>
          <button className="pixel-btn" onClick={startNewDesign} style={{ ...smallButton, flex: 1 }}>
            + Start a new design
          </button>
          <button className="pixel-btn" onClick={() => setCopying(copying === 'open' ? null : 'open')} aria-expanded={copying === 'open'} style={{ ...smallButton, flex: 1 }}>
            Save as a copy…
          </button>
        </div>
      )}

      {activeDesignId && copying === 'open' && (
        <div style={{ marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <CopyForm
            label="Name for the copy"
            initialName={copyName(activeDesignName, takenNames)}
            busy={copyBusy}
            color={color}
            onCancel={() => setCopying(null)}
            onConfirm={async (name) => {
              setCopyBusy(true)
              const ok = await saveAsCopy(user.id, name)
              setCopyBusy(false)
              if (ok) {
                setCopying(null)
                useToastStore.getState().show(`Saved as “${name}”. You are now editing the copy; the original is as you last saved it.`)
              }
            }}
          />
          <span style={{ fontSize: 10, color: color.muted }}>Saves the plan as it is now, changes not yet saved included, as a new design to try something out.</span>
        </div>
      )}

      {designsError && (
        <div style={{ fontSize: 12, color: color.danger, marginBottom: 10 }}>{designsError}</div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Saved designs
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

      {loadingDesigns ? (
        <div style={{ fontSize: 12, color: color.muted }}>Loading…</div>
      ) : designs.length === 0 ? (
        <div style={{ fontSize: 12, color: color.muted }}>No saved designs yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {designs.map((d) => (
            <div
              key={d.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                padding: '8px 10px',
                borderRadius: radius.sm,
                border: `1px solid ${color.border}`,
                background: d.id === activeDesignId ? color.brandTint : 'transparent',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, color: color.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {d.name}
                  </div>
                  <div style={{ fontSize: 10, color: color.muted }}>
                    {new Date(d.updated_at).toLocaleString()}
                  </div>
                </div>
                <button
                  className="pixel-btn"
                  onClick={() => loadDesign(d.id).then((ok) => ok && onClose())}
                  style={smallButton}
                >
                  Load
                </button>
                <button
                  className="pixel-btn"
                  onClick={() => setCopying(copying === d.id ? null : d.id)}
                  aria-label={`Copy ${d.name}`}
                  aria-expanded={copying === d.id}
                  style={smallButton}
                >
                  Copy…
                </button>
                <button
                  className="pixel-btn"
                  onClick={() => {
                    if (window.confirm(`Delete "${d.name}"? This can't be undone.`)) {
                      deleteDesign(user.id, d.id)
                    }
                  }}
                  style={{ ...smallButton, color: color.danger, borderColor: color.danger }}
                >
                  Delete
                </button>
              </div>

              {copying === d.id && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <CopyForm
                    label={`Name for the copy of ${d.name}`}
                    initialName={copyName(d.name, takenNames)}
                    busy={copyBusy}
                    color={color}
                    onCancel={() => setCopying(null)}
                    onConfirm={async (name) => {
                      setCopyBusy(true)
                      const id = await copyDesign(user.id, d.id, name)
                      setCopyBusy(false)
                      if (id) {
                        setCopying(null)
                        useToastStore.getState().show(`Made “${name}”. It is in your list of saved designs.`)
                      }
                    }}
                  />
                  {d.id === activeDesignId && <span style={{ fontSize: 10, color: color.muted }}>Copies what was last saved: changes you have not saved yet are not in it.</span>}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 10, color: d.is_public && linkState(d) === 'expired' ? color.danger : d.is_public ? color.brand : color.muted, flex: 1, minWidth: '50%' }}>
                  {!d.is_public
                    ? 'Not shared'
                    : linkState(d) === 'expired'
                      ? '🔗 The link has expired — open Share to switch it back on'
                      : `🔗 Shared — anyone with the link can view it${expiryTag(d) ? ` (${expiryTag(d)})` : ''}`}
                </span>
                <button
                  className="pixel-btn"
                  onClick={() => setSharingId(d.id)}
                  style={{ ...smallButton, ...(d.is_public ? { color: color.brand, borderColor: color.brand } : {}), flexShrink: 0 }}
                >
                  Share…
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <DeleteAccountSection savedDesignCount={designs.length} onDeleted={onClose} color={color} />

      {sharingId && <ShareSheet designId={sharingId} onClose={() => setSharingId(null)} color={color} />}
    </Modal>
  )
}
