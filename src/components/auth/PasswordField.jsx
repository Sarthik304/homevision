import { useId, useState } from 'react'
import { radius } from '../../theme'
import { textInputStyle } from '../ui/uiStyles'

// the eye: open while the password is hidden, crossed through while it shows
function Eye({ crossed }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z" />
      <circle cx="12" cy="12" r="3" />
      {crossed && <path d="M3 3l18 18" />}
    </svg>
  )
}

// A password box with a button that shows what was typed (and hides it again), so a typing slip on a small keyboard can be
// seen. Each box has its own button; `labelAside` sits at the end of the label's line (the sign-in's "Forgot password?", which is then always in view). Inside a dialog (data-roomy) the button is 44 px on a touch screen, like the other controls.
export default function PasswordField({ label, value, onChange, color, autoComplete, hint, required = true, minLength, autoFocus = false, labelAside = null }) {
  const [shown, setShown] = useState(false)
  const id = useId()
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
        <label htmlFor={id} style={{ fontSize: 12, color: color.muted }}>
          {label}
        </label>
        {labelAside}
      </div>
      <div style={{ position: 'relative' }}>
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          style={{ ...textInputStyle(color), paddingRight: 70 }}
        />
        <button
          type="button"
          className="pixel-btn"
          aria-pressed={shown}
          aria-label="Show password"
          title={shown ? 'Hide the password' : 'Show the password'}
          onClick={() => setShown((s) => !s)}
          style={{
            position: 'absolute',
            top: '50%',
            right: 1,
            transform: 'translateY(-50%)',
            minWidth: 44,
            minHeight: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            padding: '0 8px',
            border: 'none',
            borderRadius: radius.sm,
            background: shown ? color.brandTint : 'transparent',
            color: shown ? color.brand : color.muted,
            cursor: 'pointer',
            fontSize: 11,
            fontWeight: 600,
          }}
        >
          <Eye crossed={shown} />
          <span aria-hidden="true">Show</span>
        </button>
      </div>
      {hint && (
        <div id={`${id}-hint`} style={{ fontSize: 11, color: color.muted, marginTop: 4 }}>
          {hint}
        </div>
      )}
    </div>
  )
}
