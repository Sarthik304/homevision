import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import Modal from './Modal'
import HomesList from './HomesList'
import { startChoiceStyle, textInputStyle } from './uiStyles'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { levelCount } from '../../constants/levels'
import { radius } from '../../theme'
import { makePlanLink } from '../../utils/planLink'
import { blankPlot, plotSizeText, samePlot } from '../../utils/plot'
import { sameBrief } from '../../utils/brief'

// "14 rooms on 2 floors"
const planText = (rooms) => `${rooms.length} room${rooms.length === 1 ? '' : 's'}${levelCount(rooms) > 1 ? ` on ${levelCount(rooms)} floors` : ''}`

// Start again from an empty plot, the sample home or a ready-made home. Says what that will cost (what is in the plan now and
// whether it is kept anywhere), and offers a link to the plan to keep first. (Designs saved to an account are never touched.)
export default function StartOverModal({ onClose, onSample, onBlank, onTemplate, color }) {
  const [view, setView] = useState('choices') // 'choices' | 'homes'
  const rooms = useHouseStore((s) => s.rooms)
  const north = useHouseStore((s) => s.north)
  const cutHeight = useHouseStore((s) => s.cutHeight)
  const plot = useHouseStore((s) => s.plot)
  const brief = useHouseStore((s) => s.brief)
  const unit = useHouseStore((s) => s.unit)
  const user = useAuthStore((s) => s.user)
  const { activeDesignId, activeDesignName, savedRooms, savedNorth, savedCutHeight, savedPlot, savedBrief } = useDesignsStore(useShallow((s) => ({ activeDesignId: s.activeDesignId, activeDesignName: s.activeDesignName, savedRooms: s.savedRooms, savedNorth: s.savedNorth, savedCutHeight: s.savedCutHeight, savedPlot: s.savedPlot, savedBrief: s.savedBrief })))
  const [kept, setKept] = useState(null) // null | 'busy' | 'copied' | 'toobig' | 'failed' | { url } (a link the browser would not copy by itself)
  const linkField = useRef(null)
  useEffect(() => {
    if (kept?.url) linkField.current?.select()
  }, [kept])

  const choice = startChoiceStyle(color)
  const textButton = { minHeight: 44, width: '100%', marginTop: 6, background: 'transparent', border: 'none', color: color.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer' }
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }

  // what is about to be lost, in plain words
  const loss =
    rooms.length === 0
      ? 'The plan is empty, so nothing is lost.'
      : [
          `This replaces your plan (${planText(rooms)}) and clears undo.`,
          !user
            ? 'It is kept only in this browser, so it will be gone.'
            : savedRooms === rooms && savedNorth === north && savedCutHeight === cutHeight && samePlot(savedPlot, plot) && sameBrief(savedBrief, brief)
              ? `It is saved in your account${activeDesignName ? ` as “${activeDesignName}”` : ''}, so you can open it again.`
              : activeDesignId
                ? 'Changes since your last save will be lost.'
                : "It isn't saved to your account yet, so it will be gone.",
        ].join(' ')

  const keepALink = async () => {
    setKept('busy')
    let url = null
    try {
      const made = await makePlanLink({ name: activeDesignName || 'My plan', rooms, north, cutHeight, plot, brief }, `${window.location.origin}${window.location.pathname}`)
      url = made?.url ?? null
      if (!url) return setKept('toobig')
    } catch {
      return setKept('failed')
    }
    try {
      await navigator.clipboard.writeText(url)
      setKept('copied')
    } catch {
      setKept({ url }) // no clipboard here (or it said no): the link is shown, selected, to copy by hand
    }
  }

  if (view === 'homes') {
    return (
      <Modal title="Ready-made homes" onClose={onClose} color={color} width={420}>
        <p style={note}>Furnished starting points, one for each size of home. Pick one to replace the plan you have open now, then change anything in it.</p>
        <HomesList color={color} onPick={onTemplate} />
        <button className="pixel-btn" onClick={() => setView('choices')} style={textButton}>
          ← Back
        </button>
      </Modal>
    )
  }

  return (
    <Modal title="Start over" onClose={onClose} color={color} width={360}>
      <p style={note}>{loss} Designs saved to your account are not touched.</p>
      {rooms.length > 0 && (
        <div style={{ margin: '0 0 12px' }}>
          <button
            className="pixel-btn"
            onClick={keepALink}
            disabled={kept === 'busy'}
            style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.brand}`, background: color.brandTint, color: color.brand, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
          >
            Copy a link to this plan first
          </button>
          <div role="status" style={{ fontSize: 12, color: color.muted, lineHeight: 1.5, marginTop: 6 }}>
            {kept === 'copied' && 'Link copied. To bring this plan back, paste it into Open design.'}
            {kept === 'toobig' && 'This plan is too big for a link. Save it to your account first, with Save.'}
            {kept === 'failed' && "Couldn't make the link. Try again, or save the plan to your account first."}
            {kept?.url && (
              <>
                Couldn't copy by itself. The link is selected: press Ctrl+C (or hold and tap Copy).
                <input ref={linkField} readOnly aria-label="Link to this plan" value={kept.url} style={{ ...textInputStyle(color), marginTop: 6 }} onFocus={(e) => e.target.select()} />
              </>
            )}
          </div>
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button className="pixel-btn" onClick={onBlank} style={choice}>
          <span style={{ fontSize: 13, fontWeight: 700 }}>A blank plan</span>
          <span style={{ fontSize: 12, color: color.muted }}>An empty plot, {plotSizeText(blankPlot(unit), unit)} to start with (you can change it): add your own rooms one by one.</span>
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
