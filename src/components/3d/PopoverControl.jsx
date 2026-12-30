import { radius } from '../../theme'
import { PopupHeader } from '../ui/PopupParts'
import { popupCardStyle } from '../ui/uiStyles'

// The button and its panel. The panel opens under the button, or, on a phone held sideways (no room under it before the settings
// button), to its left: `under` and `side` are where (and how wide). `active` fills the button; `name` is what the panel is called
// to a screen reader and `heading` what its header says.
export default function Popover({ pop, color, rootStyle, active, label, buttonTitle, name, heading, under, side, children }) {
  return (
    <div ref={pop.root} data-roomy style={rootStyle}>
      <button
        ref={pop.opener}
        type="button"
        className="pixel-btn"
        aria-expanded={pop.open}
        aria-controls={pop.open ? pop.panelId : undefined}
        title={buttonTitle}
        onClick={() => pop.setOpen((o) => !o)}
        style={{ padding: '8px 16px', borderRadius: radius.pill, cursor: 'pointer', fontSize: 12, fontWeight: 700, background: active ? color.brand : color.bg, border: `1.5px solid ${active ? color.brand : color.text}`, color: active ? color.onBrand : color.text }}
      >
        {label}
      </button>

      {pop.open && (
        <div
          id={pop.panelId}
          role="group"
          aria-label={name}
          className="pixel-shadow"
          style={{ position: 'absolute', ...(pop.sideways ? side : under), maxHeight: pop.maxHeight, overflowY: 'auto', boxSizing: 'border-box', zIndex: 15, ...popupCardStyle(color) }}
        >
          {!pop.sideways && <PopupHeader title={heading} onClose={pop.close} color={color} />}
          {children}
        </div>
      )}
    </div>
  )
}
