import { radius } from '../../theme'

// styles the pop-up panels share (PopupParts.jsx has the components built on them)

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
