import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useDesignsStore from '../../store/useDesignsStore'
import { packedPlanIn } from '../../utils/planLink'
import Modal from './Modal'
import { solidButtonStyle, textInputStyle } from './uiStyles'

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
  const { loadPublicDesign, openPlanLink } = useDesignsStore(useShallow((s) => ({ loadPublicDesign: s.loadPublicDesign, openPlanLink: s.openPlanLink })))
  const [link, setLink] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const packedPlan = packedPlanIn(link)
    const designId = packedPlan ? null : extractDesignId(link)
    if (!packedPlan && !designId) {
      setError('Paste a design link to open it.')
      return
    }
    setLoading(true)
    setError(null)
    const ok = packedPlan ? await openPlanLink(packedPlan) : await loadPublicDesign(designId)
    setLoading(false)
    if (ok) onClose()
    else setError(useDesignsStore.getState().sharedDesignError ?? "This design isn't available — its link may have expired, been turned off, or the design been deleted.")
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
    </Modal>
  )
}
