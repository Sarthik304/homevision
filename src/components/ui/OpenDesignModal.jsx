import { useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useDesignsStore from '../../store/useDesignsStore'
import { packedPlanIn } from '../../utils/planLink'
import { readPlanFile } from '../../utils/planFile'
import { radius } from '../../theme'
import Modal from './Modal'
import { solidButtonStyle, textInputStyle } from './uiStyles'

const DESIGN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// what to say to something that is not a link at all: what a link that opens looks like
export const NOT_A_LINK = "That doesn't look like a HomeVision link. A link that opens looks like https://…/?design=… (the share link of a saved design), or is a long one with #plan=… in it (from Share at the top). Copy the whole link and paste it here."

// accepts a plan link (#plan=…), a full share link (?design=<uuid>) or a bare design id
function extractDesignId(input) {
  const trimmed = input.trim()
  if (!trimmed) return null
  try {
    return new URL(trimmed).searchParams.get('design') ?? null
  } catch {
    return trimmed
  }
}

export default function OpenDesignModal({ onClose, color }) {
  const { loadPublicDesign, openPlanLink, openPlanFile } = useDesignsStore(useShallow((s) => ({ loadPublicDesign: s.loadPublicDesign, openPlanLink: s.openPlanLink, openPlanFile: s.openPlanFile })))
  const [link, setLink] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const fileInput = useRef(null)
  // a plan file the person saved earlier (Share → Download the plan as a file)
  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // (so choosing the same file again still counts)
    if (!file) return
    setError(null)
    try {
      openPlanFile(readPlanFile(await file.text()))
      onClose()
    } catch (problem) {
      setError(problem.message)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const packedPlan = packedPlanIn(link)
    const designId = packedPlan ? null : extractDesignId(link)
    if (!packedPlan && !designId) {
      setError('Paste a design link to open it.')
      return
    }
    if (!packedPlan && !DESIGN_ID.test(designId)) {
      setError(NOT_A_LINK)
      return
    }
    setLoading(true)
    setError(null)
    const ok = packedPlan ? await openPlanLink(packedPlan) : await loadPublicDesign(designId)
    setLoading(false)
    if (ok) {
      onClose()
      return
    }
    // The store keeps the reason for the banner at the top of the page too. It is told here, in the dialog, where the link was
    // pasted, so the banner is cleared: one message, not two. (A shared design already open stays open.)
    setError(useDesignsStore.getState().sharedDesignError ?? "This design isn't available — its link may have expired, been turned off, or the design been deleted.")
    useDesignsStore.setState({ sharedDesignError: null })
  }

  return (
    <Modal title="Open design" onClose={onClose} color={color}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <label style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
            Design link
          </label>
          <input
            autoFocus
            aria-label="Design link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Paste a shared design link"
            style={textInputStyle(color)}
          />
        </div>

        {error && <div style={{ fontSize: 12, color: color.danger }}>{error}</div>}

        <button
          className="pixel-btn"
          type="submit"
          disabled={loading}
          style={{ ...solidButtonStyle(color, loading), marginTop: 4 }}
        >
          {loading ? 'Opening…' : 'Open'}
        </button>
      </form>

      <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${color.border}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 12, color: color.muted }}>Or open a plan you saved as a file. It replaces the plan you have open.</span>
        <input ref={fileInput} type="file" accept=".json,application/json" aria-label="Plan file" onChange={handleFile} style={{ display: 'none' }} />
        <button
          type="button"
          className="pixel-btn"
          onClick={() => fileInput.current?.click()}
          style={{ minHeight: 44, padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
        >
          Open a plan file…
        </button>
      </div>
    </Modal>
  )
}
