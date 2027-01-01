import { useEffect, useRef } from 'react'
import useHouseStore from '../../store/useHouseStore'
import useDesignsStore from '../../store/useDesignsStore'
import useToastStore from '../../store/useToastStore'
import useOnline from '../../hooks/useOnline'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import { getColors } from '../../theme'

// A strip under the top bar while there is no connection, in one short line: the plan is kept on this device, and what needs
// the internet waits. (The app itself opens offline after a first visit: see sw/service-worker.template.js.)
export default function OfflineNote() {
  const online = useOnline()
  const viewingShared = useDesignsStore((s) => Boolean(s.sharedDesign))
  const darkMode = useHouseStore((s) => s.darkMode)
  const slim = useIsLandscapePhone() // (a phone held sideways has no height to spare)
  const color = getColors(darkMode)

  const wasOffline = useRef(false)
  useEffect(() => {
    if (!online) wasOffline.current = true
    else if (wasOffline.current) {
      wasOffline.current = false
      useToastStore.getState().show("You're back online.")
    }
  }, [online])

  if (online) return null

  // (what follows the bold "Offline.")
  const text = viewingShared ? "You can still look around. Saving a copy waits until you're back online." : "Your plan is kept on this device. Saving waits until you're back online."

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        flexShrink: 0,
        padding: slim ? '3px calc(16px + var(--safe-right)) 3px calc(16px + var(--safe-left))' : '8px calc(20px + var(--safe-right)) 8px calc(20px + var(--safe-left))',
        background: color.brandTint,
        borderBottom: `1px solid ${color.border}`,
        fontSize: slim ? 11 : 12,
        color: color.text,
        lineHeight: 1.4,
      }}
    >
      <strong>Offline.</strong> {text}
    </div>
  )
}
