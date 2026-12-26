import { useCallback, useEffect, useState } from 'react'
import { FULLSCREEN_CHANGE_EVENTS, enterFullscreen, fullscreenElement, fullscreenSupported, leaveFullscreen } from '../utils/fullscreen'

// Full screen for `elementRef`'s element: { supported (false on iPhones, so show no button), active, toggle }. When whatever
// uses it goes away (the walk ends) the page leaves full screen too, so the editor never comes back shut inside it.
export default function useFullscreen(elementRef) {
  const [supported] = useState(() => fullscreenSupported())
  const [active, setActive] = useState(false)

  useEffect(() => {
    const element = elementRef.current
    const sync = () => setActive(Boolean(element) && fullscreenElement() === element)
    FULLSCREEN_CHANGE_EVENTS.forEach((type) => document.addEventListener(type, sync))
    sync()
    return () => {
      FULLSCREEN_CHANGE_EVENTS.forEach((type) => document.removeEventListener(type, sync))
      if (element && fullscreenElement() === element) leaveFullscreen()
    }
  }, [elementRef])

  const toggle = useCallback(() => {
    const element = elementRef.current
    if (fullscreenElement() === element) leaveFullscreen()
    else enterFullscreen(element)
  }, [elementRef])

  return { supported, active, toggle }
}
