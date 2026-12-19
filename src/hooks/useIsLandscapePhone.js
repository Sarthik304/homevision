import useMediaQuery from './useMediaQuery'

// a phone held sideways: wide but very short. Layouts here favour height — slim bars, panels at the
// side instead of the bottom — because every vertical pixel counts.
const QUERY = '(pointer: coarse) and (orientation: landscape) and (max-height: 500px)'

export default function useIsLandscapePhone() {
  return useMediaQuery(QUERY)
}
