import useMediaQuery from './useMediaQuery'
import { QUERY } from '../constants/breakpoints'

// the main pointer is a finger: pinching zooms, so zoom buttons are redundant. (A laptop with a
// touchscreen still has a mouse or trackpad as its main pointer, so it isn't counted.)
export default function useIsTouchScreen() {
  return useMediaQuery(QUERY.touch)
}
