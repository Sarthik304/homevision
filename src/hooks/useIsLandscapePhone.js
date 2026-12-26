import useMediaQuery from './useMediaQuery'
import { QUERY as QUERIES } from '../constants/breakpoints'

// a phone held sideways: wide but very short. Layouts here favour height — slim bars, panels at the
// side instead of the bottom — because every vertical pixel counts.
const QUERY = QUERIES.landscapePhone

export default function useIsLandscapePhone() {
  return useMediaQuery(QUERY)
}
