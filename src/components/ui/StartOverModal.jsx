import Modal from './Modal'
import { radius } from '../../theme'

// Start again from the sample home or from an empty plot. (Designs saved to an account are never touched.)
export default function StartOverModal({ onClose, onSample, onBlank, color }) {
  const choice = {
    width: '100%',
    minHeight: 64,
    padding: '10px 14px',
    borderRadius: radius.sm,
    border: `1px solid ${color.border}`,
    background: color.surface,
    color: color.text,
    cursor: 'pointer',
    textAlign: 'left',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  }
  return (
    <Modal title="Start over" onClose={onClose} color={color} width={360}>
      <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
        This replaces the plan you have open now. Designs saved to your account are not touched.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button className="pixel-btn" onClick={onBlank} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>A blank plan</span>
          <span style={{ fontSize: 12, color: color.muted }}>An empty plot: add your own rooms one by one.</span>
        </button>
        <button className="pixel-btn" onClick={onSample} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>The sample home</span>
          <span style={{ fontSize: 12, color: color.muted }}>A three-bedroom home to change as you like.</span>
        </button>
      </div>
      <button
        className="pixel-btn"
        onClick={onClose}
        style={{ minHeight: 44, width: '100%', marginTop: 6, background: 'transparent', border: 'none', color: color.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
      >
        Cancel
      </button>
    </Modal>
  )
}
