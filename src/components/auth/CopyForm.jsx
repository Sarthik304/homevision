import { useState } from 'react'
import { radius } from '../../theme'
import { solidButtonStyle, textInputStyle } from '../ui/uiStyles'

// asks what to call a copy of a design before making it: the name is filled in (pick it all with a tap or just press Make copy)
export default function CopyForm({ label, initialName, busy, onConfirm, onCancel, color }) {
  const [name, setName] = useState(initialName)
  const trimmed = name.trim()

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (trimmed && !busy) onConfirm(trimmed)
      }}
      style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }} // (wraps in a narrow card)
    >
      <input
        aria-label={label}
        value={name}
        autoFocus
        onFocus={(e) => e.target.select()}
        onChange={(e) => setName(e.target.value)}
        style={{ ...textInputStyle(color), width: 'auto', flex: '1 1 8rem', minWidth: 0 }}
      />
      <button
        type="submit"
        className="pixel-btn"
        disabled={busy || !trimmed}
        style={{ ...solidButtonStyle(color, busy || !trimmed), padding: '0 12px', borderRadius: radius.sm, fontSize: 12, whiteSpace: 'nowrap', minHeight: 32 }}
      >
        {busy ? 'Copying…' : 'Make copy'}
      </button>
      <button
        type="button"
        className="pixel-btn"
        onClick={onCancel}
        style={{ padding: '0 10px', minHeight: 32, borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
      >
        Cancel
      </button>
    </form>
  )
}
