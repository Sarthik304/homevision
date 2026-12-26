import useIsMobile from './useIsMobile'
import useIsTouchScreen from './useIsTouchScreen'
import useMediaQuery from './useMediaQuery'
import { PANEL_TWO_COLUMNS_FROM, PANEL_WIDE_FROM, QUERY } from '../constants/breakpoints'

// How much room the side panel (the room list and the room's settings) gets on a computer.
// It is 280px on a small window, wider on a wide one, and on a very wide one it is split in two columns: the rooms and
// the plan's cards on the left, the selected room's settings beside them on the right (no scrolling past one to reach
// the other). The plan beside it stays at least about 840px wide at the narrowest of these.
// A touch screen (a tablet, even a wide one) keeps the narrow panel: its fingers want the plan more than the panel.
export const PANEL_WIDTH = { narrow: 280, wide: 360, twoColumns: 'clamp(600px, 34vw, 700px)' }
export const WIDE_FROM = PANEL_WIDE_FROM // px of window width (the screen sizes are all set in constants/breakpoints.js)
export const TWO_COLUMNS_FROM = PANEL_TWO_COLUMNS_FROM

export default function useDesktopPanel() {
  const touch = useIsTouchScreen()
  const phone = useIsMobile()
  const wideWindow = useMediaQuery(QUERY.panelWide)
  const veryWideWindow = useMediaQuery(QUERY.panelTwoColumns)
  const roomy = !touch && !phone
  const twoColumns = roomy && veryWideWindow
  const wide = roomy && wideWindow
  return { wide, twoColumns, width: twoColumns ? PANEL_WIDTH.twoColumns : wide ? PANEL_WIDTH.wide : PANEL_WIDTH.narrow }
}
