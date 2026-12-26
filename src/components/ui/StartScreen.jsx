import { useState } from 'react'
import Modal from './Modal'
import HomesList from './HomesList'
import { startChoiceStyle } from './uiStyles'
import useHouseStore from '../../store/useHouseStore'
import useDesignsStore from '../../store/useDesignsStore'
import { getColors, radius } from '../../theme'
import { readAutosave } from '../../utils/autosave'
import { packedPlanIn } from '../../utils/planLink'
import { startFirstRunTour } from '../../store/useTourStore'

const STORAGE_KEY = 'homevision:welcome-dismissed'

// storage can be blocked (private window, site data off), so every access is guarded and the screen
// simply shows again next visit instead of breaking anything
function wasDismissed() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

// is this visit to look at somebody's plan (a link to a saved design or one that carries the plan), or on a browser that already holds a plan?
const hasSomethingToShow = () => new URLSearchParams(window.location.search).has('design') || Boolean(packedPlanIn(window.location.hash)) || Boolean(readAutosave())

// The first-visit start screen: where would you like to begin? Shown once; closing it keeps the sample home that is already open.
export default function StartScreen() {
  const darkMode = useHouseStore((s) => s.darkMode)
  const color = getColors(darkMode)
  const [visible, setVisible] = useState(() => !wasDismissed() && !hasSomethingToShow())
  const [view, setView] = useState('choices') // 'choices' | 'homes'

  if (!visible) return null

  const close = () => {
    setVisible(false)
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      // not persisted — fine
    }
    startFirstRunTour() // (a short tour, once, for someone who has just chosen where to begin)
  }
  // starts the plan the way Start over does, then gets out of the way
  const begin = (action, ...args) => {
    useHouseStore.getState()[action](...args)
    useDesignsStore.getState().startNewDesign()
    close()
  }

  const choice = startChoiceStyle(color)
  const title = { fontSize: 13, fontWeight: 700 }
  const detail = { fontSize: 12, color: color.muted }

  if (view === 'homes') {
    return (
      <Modal title="Pick a home to start from" onClose={close} color={color} width={420}>
        <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>Furnished starting points, one for each size of home. Change anything in it afterwards.</p>
        <HomesList color={color} onPick={(key) => begin('startTemplate', key)} />
        <button className="pixel-btn" onClick={() => setView('choices')} style={{ minHeight: 44, width: '100%', marginTop: 6, background: 'transparent', border: 'none', color: color.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
          ← Back
        </button>
      </Modal>
    )
  }

  return (
    <Modal title="Welcome to HomeVision" onClose={close} color={color} width={420}>
      <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }}>
        Lay out your rooms in 2D, then switch to 3D to walk around them. In 3D, double-click a wall to add doors, windows or pictures, and the floor to add furniture.
        Where would you like to begin?
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button className="pixel-btn" onClick={() => setView('homes')} style={choice}>
          <span style={title}>Start from a ready-made home</span>
          <span style={detail}>A furnished 1, 2, 3 or 4 BHK on a plot of a usual size.</span>
        </button>
        <button className="pixel-btn" onClick={() => begin('startBlank')} style={choice}>
          <span style={title}>Start with a blank plot</span>
          <span style={detail}>Add your own rooms one by one.</span>
        </button>
        <button className="pixel-btn" onClick={close} style={choice}>
          <span style={title}>Explore the sample home</span>
          <span style={detail}>A three-bedroom home to look around and change as you like.</span>
        </button>
        <div aria-disabled="true" style={{ ...choice, cursor: 'default', background: 'transparent', borderStyle: 'dashed', borderRadius: radius.sm }}>
          <span style={{ ...title, color: color.muted }}>Upload my floor plan</span>
          <span style={detail}>From a photo or a PDF. Coming soon.</span>
        </div>
      </div>
    </Modal>
  )
}
