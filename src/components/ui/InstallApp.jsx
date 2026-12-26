import { useState } from 'react'
import useInstallStore from '../../store/useInstallStore'
import { IPHONE_STEPS, installChoice, isInstalledApp, isIphoneOrIpad } from '../../utils/installApp'

// "Install the app" where the browser offers it, and on an iPhone or iPad (which has no such button) "Add to Home Screen" with
// the two steps in words. Shows nothing once HomeVision is open as an installed app, or in a browser that cannot install it.
// `style` is the look of the button, `color` the theme's colours.
export default function InstallApp({ color, style }) {
  const offer = useInstallStore((s) => s.event)
  const installedNow = useInstallStore((s) => s.installed)
  const [steps, setSteps] = useState(false)

  const choice = installChoice({
    canPrompt: Boolean(offer),
    installed: installedNow || isInstalledApp(navigator, window.matchMedia?.bind(window)),
    iphone: isIphoneOrIpad(navigator),
  })
  if (!choice) return null

  const onClick = () => (choice === 'prompt' ? useInstallStore.getState().install() : setSteps((open) => !open))

  return (
    <>
      <button
        className="pixel-btn"
        onClick={onClick}
        aria-expanded={choice === 'iphone' ? steps : undefined}
        title="Open HomeVision like an app, with its own icon. It works with no connection too."
        style={style}
      >
        {choice === 'prompt' ? 'Install the app' : 'Add to Home Screen'}
      </button>
      {choice === 'iphone' && steps && (
        <p role="note" style={{ margin: 0, fontSize: 12, lineHeight: 1.45, color: color.text, textAlign: 'left', whiteSpace: 'normal', pointerEvents: 'auto' }}>
          {IPHONE_STEPS}
        </p>
      )}
    </>
  )
}
