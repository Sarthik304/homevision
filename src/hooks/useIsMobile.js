import { useSyncExternalStore } from 'react'

// phone-sized in portrait, or a phone turned sideways (short, touch-driven screen: wide enough to pass
// the width check, but with no room for a desktop-style sidebar and navbar)
const QUERY = '(max-width: 760px), (pointer: coarse) and (max-height: 500px)'

function subscribe(callback) {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getSnapshot() {
  return window.matchMedia(QUERY).matches
}

// true on phones, in either orientation; re-evaluates live on resize/orientation change
export default function useIsMobile() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
