import { useEffect, useState } from 'react'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import useToastStore from '../../store/useToastStore'
import usePlanPromptStore, { planIsAtRisk } from '../../store/usePlanPromptStore'
import Modal from '../ui/Modal'
import DesignsPanel from './DesignsPanel'
import { getColors, radius } from '../../theme'
import { solidButtonStyle } from '../ui/uiStyles'
import { planSizeText } from '../../utils/planAtRisk'

// saves the plan on screen to the account with the store's own Save, and says how it went: a message when it worked, and the question
// screen (now with the reason and a way to try again) when it did not
async function saveToAccount(userId, { setBusy, setFailure, setView }) {
  setBusy(true)
  setFailure(null)
  let ok = false
  try {
    ok = await useDesignsStore.getState().saveCurrentDesign(userId)
  } catch {
    ok = false // (a request that could not be made at all)
  }
  setBusy(false)
  if (ok) {
    const name = useDesignsStore.getState().activeDesignName
    useToastStore.getState().show(`Saved to your account${name ? ` as “${name}”` : ''}.`)
    setView(null)
  } else {
    setFailure({ detail: useDesignsStore.getState().saveError })
    setView('ask') // (the plan is still on screen: say what happened, and offer to try again)
  }
}

// What happens to the plan someone was working on, now that they are in.
//   - They came in through Save or Share (intent 'save'): the plan is saved to the account at once, and a message says so.
//   - They only signed in, or came back from the email that confirms a new account (intent 'ask'): if the plan on screen is one
//     only this browser holds, they are asked. The plan stays on screen either way; it is never replaced without a say.
// A save that does not go through is said plainly, with a way to try again, and the plan is untouched.
export default function KeepPlanPrompt() {
  const intent = usePlanPromptStore((s) => s.intent)
  const user = useAuthStore((s) => s.user)
  const rooms = useHouseStore((s) => s.rooms)
  const darkMode = useHouseStore((s) => s.darkMode)
  const designCount = useDesignsStore((s) => s.designs.length)
  const color = getColors(darkMode)
  const [view, setView] = useState(null) // null | 'ask' | 'designs'
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null) // { detail } when the last save did not go through

  const save = (userId) => saveToAccount(userId, { setBusy, setFailure, setView })

  useEffect(() => {
    if (!intent || !user) return
    const taken = usePlanPromptStore.getState().take()
    if (taken === 'save') saveToAccount(user.id, { setBusy, setFailure, setView })
    else if (taken === 'ask' && planIsAtRisk()) setView('ask')
  }, [intent, user])

  if (!user || !view) return null

  if (view === 'designs') return <DesignsPanel onClose={() => setView(null)} color={color} />

  const notNow = () => {
    setView(null)
    setFailure(null)
  }
  const buttonBase = { minHeight: 44, width: '100%', borderRadius: radius.sm, fontSize: 13, fontWeight: 700, cursor: 'pointer', boxSizing: 'border-box' }
  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: 0 }

  return (
    <Modal title={failure ? 'Your plan is not saved yet' : 'Your plan is still here'} onClose={notNow} color={color} width={400}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <p style={{ ...note, color: color.text, fontSize: 13 }}>
          Signed in as <strong style={{ overflowWrap: 'anywhere' }}>{user.email}</strong>. Your plan ({planSizeText(rooms)}) is still on screen.
        </p>

        {failure && (
          <div role="alert" style={{ fontSize: 12, color: color.danger, lineHeight: 1.5 }}>
            We couldn’t save it. Your plan is still on screen and in this browser.
            {failure.detail && <span style={{ display: 'block', color: color.muted, overflowWrap: 'anywhere' }}>Details: {failure.detail}</span>}
          </div>
        )}

        <button autoFocus className="pixel-btn" onClick={() => save(user.id)} disabled={busy} style={{ ...solidButtonStyle(color, busy), ...buttonBase, border: `1px solid ${color.brand}`, padding: '8px 12px' }}>
          {busy ? 'Saving…' : failure ? 'Try again' : 'Keep working on this plan and save it to your account'}
        </button>

        {designCount > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button className="pixel-btn" onClick={() => setView('designs')} disabled={busy} style={{ ...buttonBase, border: `1px solid ${color.border}`, background: color.bg, color: color.text, padding: '8px 12px' }}>
              Open a saved design instead
            </button>
            <p style={note}>
              Opening one of your {designCount} saved design{designCount === 1 ? '' : 's'} replaces this plan, which isn’t saved yet.
            </p>
          </div>
        )}

        <button className="pixel-btn" onClick={notNow} style={{ ...buttonBase, border: 'none', background: 'transparent', color: color.muted, fontWeight: 600 }}>
          Not now
        </button>
      </div>
    </Modal>
  )
}
