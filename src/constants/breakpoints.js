// The screen sizes the layout changes at, in one place. Everything that switches layout by screen size takes its numbers from here
// (the hooks in src/hooks, and the top bar in components/ui/Navbar.jsx), so a rule is changed once.
//
// What each size gets, and why (widths are CSS px of the browser window; "touch" is `(pointer: coarse)`, the main pointer a finger):
//
//   phone, upright    width up to 760        Top bar shows 2D/3D, undo, redo and Save, the rest behind its ⋯ menu. The plan fills the screen
//                                            and the room settings are a bottom sheet (a ⚙ button opens it; picking a room opens it).
//                                            At 350 and under the logo is dropped so the ⋯ button still fits.
//   phone, sideways   touch and height up to 500   (844x390, 932x430, 667x375: wide, but with no room to spare.) Same top bar, made slimmer
//                                            (SLIM_BAR_HEIGHT), the settings a panel down the right side instead of a sheet, the plan's hint
//                                            one short line, the tools in two columns. Chosen by HEIGHT, not width: a sideways phone is
//                                            wider than 760 and would otherwise get the desktop layout with no height for it.
//   tablet            761 and up, touch      (768x1024, 1024x768, 820x1180.) The desktop layout (settings panel beside the plan, never a
//                                            sheet) with finger-sized controls; the panel stays narrow (280) because fingers want the plan.
//   small laptop      761 up to the bar's own limit (BAR_FITS_FROM)   The desktop layout, with the top bar's buttons folded into its ⋯ menu
//                                            and Save always in sight.
//   laptop            from BAR_FITS_FROM      Everything across the top bar. The panel is 280 until 1200, 360 from there.
//   desktop           from 1600              The panel splits in two columns (rooms on the left, the selected room's settings beside them).
//   big desktop       from 1700              The top bar also carries a one-line hint about the plan, and says where the plan is kept.
//
// Not here: touch-only rules (a 44 px target, 16 px fields) are the CSS `(pointer: coarse)` blocks in index.css, and the sticky
// dialog button is its `(pointer: coarse) and (max-height: 500px)` block; the My designs grid has its own `(max-width: 600px), (max-height: 500px)`
// in components/auth/designGrid.css; the printed plan pack has one `(max-width: 720px)` for reading it on a phone (utils/packHtml.js).

export const PHONE_MAX_WIDTH = 760
export const SHORT_SCREEN_MAX_HEIGHT = 500 // a phone held sideways
export const TINY_PHONE_MAX_WIDTH = 350
export const PANEL_WIDE_FROM = 1200
export const PANEL_TWO_COLUMNS_FROM = 1600
export const BAR_HINT_FROM = 1700
// from what width everything fits across the top bar: signed out, signed in, and signed in with a public design open (which adds a button)
export const BAR_FITS_FROM = { signedOut: 1350, signedIn: 1496, signedInPublic: 1616 }

export const QUERY = {
  touch: '(pointer: coarse)',
  // a phone, upright or sideways (a short, touch-driven screen is wide enough to pass the width check but has no room for the desktop layout)
  phone: `(max-width: ${PHONE_MAX_WIDTH}px), (pointer: coarse) and (max-height: ${SHORT_SCREEN_MAX_HEIGHT}px)`,
  landscapePhone: `(pointer: coarse) and (orientation: landscape) and (max-height: ${SHORT_SCREEN_MAX_HEIGHT}px)`,
  tinyPhone: `(max-width: ${TINY_PHONE_MAX_WIDTH}px)`,
  panelWide: `(min-width: ${PANEL_WIDE_FROM}px)`,
  panelTwoColumns: `(min-width: ${PANEL_TWO_COLUMNS_FROM}px)`,
  barHint: `(min-width: ${BAR_HINT_FROM}px)`,
  // the bar's controls fold into the ⋯ menu below this width
  barFolded: (barFitsFrom) => `(max-width: ${barFitsFrom - 1}px)`,
}
