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

  const choice = { ...startChoiceStyle(color), justifyContent: 'center' } // (a title with no line under it sits in the middle)
  const title = { fontSize: 13, fontWeight: 700 }
  const detail = { fontSize: 12, color: color.muted }

  if (view === 'homes') {
    return (
      <Modal title="Pick a home to start from" onClose={close} color={color} width={420}>
        <HomesList color={color} onPick={(key) => begin('startTemplate', key)} />
        <button className="pixel-btn" onClick={() => setView('choices')} style={{ minHeight: 44, width: '100%', marginTop: 6, background: 'transparent', border: 'none', color: color.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
          ← Back
        </button>
      </Modal>
    )
  }

  return (
    <Modal title="Welcome to HomeVision" onClose={close} color={color} width={420}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button className="pixel-btn" onClick={() => setView('homes')} style={choice}>
          <span style={title}>Start from a ready-made home</span>
        </button>
        <button className="pixel-btn" onClick={() => begin('startBlank')} style={choice}>
          <span style={title}>Start with a blank plot</span>
        </button>
        <button className="pixel-btn" onClick={close} style={choice}>
          <span style={title}>Explore the sample home</span>
        </button>
        <div aria-disabled="true" style={{ ...choice, cursor: 'default', background: 'transparent', borderStyle: 'dashed', borderRadius: radius.sm }}>
          <span style={{ ...title, color: color.muted }}>Upload my floor plan</span>
          <span style={detail}>Coming soon.</span>
        </div>
      </div>
    </Modal>
  )
}
