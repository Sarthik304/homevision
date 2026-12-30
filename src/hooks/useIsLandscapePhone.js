import useMediaQuery from './useMediaQuery'
import { QUERY } from '../constants/breakpoints'

// a phone held sideways: wide but very short. Layouts here favour height — slim bars, panels at the
// side instead of the bottom — because every vertical pixel counts.
export default function useIsLandscapePhone() {
  return useMediaQuery(QUERY.landscapePhone)
}
