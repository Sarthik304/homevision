import useMediaQuery from './useMediaQuery'

// phone-sized in portrait, or a phone turned sideways (short, touch-driven screen: wide enough to pass
// the width check, but with no room for a desktop-style sidebar and navbar)
const QUERY = '(max-width: 760px), (pointer: coarse) and (max-height: 500px)'

// true on phones, in either orientation; re-evaluates live on resize/orientation change
export default function useIsMobile() {
  return useMediaQuery(QUERY)
}
