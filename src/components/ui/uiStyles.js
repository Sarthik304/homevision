import { radius } from '../../theme'

// styles the pop-up panels share (PopupParts.jsx has the components built on them)

// a row of small controls, vertically centred
export const flexRow = { display: 'flex', alignItems: 'center', gap: 6 }

export const popupFieldLabel = (color) => ({ fontSize: 11, color: color.muted, display: 'block', marginBottom: 4 })

export const popupInputStyle = (color) => ({
  width: '100%',
  padding: '6px 8px',
  fontSize: 12,
  border: `1px solid ${color.borderInput}`,
  borderRadius: radius.sm,
  background: color.surface,
  color: color.text,
  boxSizing: 'border-box',
})

// the panel's own look: border, fill, rounded corners (add className="pixel-shadow" alongside)
export const popupCardStyle = (color) => ({
  background: color.bg,
  border: `1.5px solid ${color.text}`,
  borderRadius: radius.md,
  '--pixel-shadow-color': color.text,
  padding: 10,
})

// a normal text field (sign-in, design name, share link…)
export const textInputStyle = (color) => ({
  width: '100%',
  padding: '8px 10px',
  background: color.bg,
  border: `1px solid ${color.borderInput}`,
  borderRadius: radius.sm,
  color: color.text,
  fontSize: 13,
  boxSizing: 'border-box',
})

// the filled blue action button; `busy` greys it out while its request is running. Spread it and
// override what differs (padding, corner shape, font size).
export const solidButtonStyle = (color, busy = false) => ({
  padding: '9px',
  background: color.brand,
  border: `1px solid ${color.brand}`,
  borderRadius: radius.pill,
  color: color.onBrand,
  cursor: busy ? 'default' : 'pointer',
  opacity: busy ? 0.7 : 1,
  fontSize: 13,
  fontWeight: 700,
})

// the buttons in a dialog's footer (see DialogFooter.jsx); `flex` lets them share the width of the row
export const dialogButtonStyles = (color, flex = false) => {
  const base = { ...(flex && { flex: '1 1 auto' }), minHeight: 44, padding: '0 14px', borderRadius: radius.sm, fontSize: 13, fontWeight: 700, cursor: 'pointer' }
  return {
    plain: { ...base, border: `1px solid ${color.border}`, background: color.bg, color: color.text },
    danger: { ...base, border: `1px solid ${color.danger}`, background: color.bg, color: color.danger },
    done: { ...solidButtonStyle(color), ...base, border: `1px solid ${color.brand}` },
  }
}

// a small filled action button ("+ Add"); `padding` is the part that differs between the places it sits
export const smallSolidButtonStyle = (color, padding = '4px 10px') => ({ ...solidButtonStyle(color), padding, borderRadius: radius.sm, fontSize: 12, whiteSpace: 'nowrap' })

// one of a row of choices (a floor, a room shape, sign in / sign up): outlined in the brand colour while it is the one chosen
export const choiceButtonStyle = (color, active, padding) => ({
  padding,
  borderRadius: radius.sm,
  border: `1px solid ${active ? color.brand : color.border}`,
  background: active ? color.brandTint : color.bg,
  color: active ? color.brand : color.muted,
  cursor: 'pointer',
  fontSize: 12,
  fontWeight: active ? 700 : 500,
})

// the top bar's height on a phone held sideways (the side panel starts right under it)
export const SLIM_BAR_HEIGHT = 42

// a small caption floating at the top of the 3D view
export const hintPillStyle = (color) => ({
  position: 'absolute',
  top: 12,
  left: '50%',
  transform: 'translateX(-50%)',
  background: color.bg,
  border: `1px solid ${color.border}`,
  borderRadius: radius.pill,
  padding: '6px 14px',
  fontSize: 12,
  color: color.text,
  boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
  pointerEvents: 'none',
})

// a big choice in a dialog that asks where to begin: a title and a line under it (or a picture beside them)
export const startChoiceStyle = (color) => ({
  width: '100%',
  minHeight: 64,
  padding: '10px 14px',
  borderRadius: radius.sm,
  border: `1px solid ${color.border}`,
  background: color.surface,
  color: color.text,
  cursor: 'pointer',
  textAlign: 'left',
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
})
