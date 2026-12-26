import './tooltip.css'

// A small label beside an icon-only button, with its shortcut key when it has one ("Undo   Ctrl/Cmd + Z"). It wraps the button;
// the button keeps its own aria-label, so a screen reader hears it once (the label here is hidden from it), and gets
// aria-keyshortcuts for the key. Shown for a mouse resting on the button and for the keyboard, never for a finger (see tooltip.css).
// `side`: which side of the button it opens on — 'left', 'right', 'bottom' or 'bottom-start' (left-aligned under it, for a button at the edge).
export default function Tooltip({ text, keys = null, side = 'bottom', color, children }) {
  if (!text) return children
  return (
    <span className="hv-tip" data-side={side} style={{ '--tip-bg': color.text, '--tip-fg': color.bg }}>
      {children}
      <span className="hv-tip-bubble" aria-hidden="true">
        {text}
        {keys && <kbd>{keys}</kbd>}
      </span>
    </span>
  )
}
