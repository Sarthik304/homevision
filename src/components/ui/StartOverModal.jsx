import { useState } from 'react'
import Modal from './Modal'
import HomesList from './HomesList'
import { startChoiceStyle } from './uiStyles'

// Start again from an empty plot, the sample home or a ready-made home. (Designs saved to an account are never touched.)
export default function StartOverModal({ onClose, onSample, onBlank, onTemplate, color }) {
  const [view, setView] = useState('choices') // 'choices' | 'homes'
  const choice = startChoiceStyle(color)
  const textButton = { minHeight: 44, width: '100%', marginTop: 6, background: 'transparent', border: 'none', color: color.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }

  if (view === 'homes') {
    return (
      <Modal title="Ready-made homes" onClose={onClose} color={color} width={420}>
        <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
          Furnished starting points, one for each size of home. Pick one to replace the plan you have open now, then change anything in it.
        </p>
        <HomesList color={color} onPick={onTemplate} />
        <button className="pixel-btn" onClick={() => setView('choices')} style={textButton}>
          ← Back
        </button>
      </Modal>
    )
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
        <button className="pixel-btn" onClick={() => setView('homes')} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>A ready-made home</span>
          <span style={{ fontSize: 12, color: color.muted }}>A furnished 1, 2, 3 or 4 BHK on a plot of a usual size.</span>
        </button>
        <button className="pixel-btn" onClick={onSample} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>The sample home</span>
          <span style={{ fontSize: 12, color: color.muted }}>A three-bedroom home to change as you like.</span>
        </button>
      </div>
      <button className="pixel-btn" onClick={onClose} style={textButton}>
        Cancel
      </button>
    </Modal>
  )
}
