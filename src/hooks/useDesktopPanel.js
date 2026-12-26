import useIsMobile from './useIsMobile'
import useIsTouchScreen from './useIsTouchScreen'
import useMediaQuery from './useMediaQuery'

// How much room the side panel (the room list and the room's settings) gets on a computer.
// It is 280px on a small window, wider on a wide one, and on a very wide one it is split in two columns: the rooms and
// the plan's cards on the left, the selected room's settings beside them on the right (no scrolling past one to reach
// the other). The plan beside it stays at least about 840px wide at the narrowest of these.
// A touch screen (a tablet, even a wide one) keeps the narrow panel: its fingers want the plan more than the panel.
export const PANEL_WIDTH = { narrow: 280, wide: 360, twoColumns: 'clamp(600px, 34vw, 700px)' }
export const WIDE_FROM = 1200 // px of window width
export const TWO_COLUMNS_FROM = 1600

export default function useDesktopPanel() {
  const touch = useIsTouchScreen()
  const phone = useIsMobile()
  const wideWindow = useMediaQuery(`(min-width: ${WIDE_FROM}px)`)
  const veryWideWindow = useMediaQuery(`(min-width: ${TWO_COLUMNS_FROM}px)`)
  const roomy = !touch && !phone
  const twoColumns = roomy && veryWideWindow
  const wide = roomy && wideWindow
  return { wide, twoColumns, width: twoColumns ? PANEL_WIDTH.twoColumns : wide ? PANEL_WIDTH.wide : PANEL_WIDTH.narrow }
}
