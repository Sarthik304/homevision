import useMediaQuery from './useMediaQuery'
import { QUERY } from '../constants/breakpoints'

// true on phones, in either orientation: phone-sized in portrait, or a phone turned sideways (short, touch-driven screen: wide enough
// to pass the width check, but with no room for a desktop-style sidebar and navbar); re-evaluates live on resize/orientation change
export default function useIsMobile() {
  return useMediaQuery(QUERY.phone)
}
