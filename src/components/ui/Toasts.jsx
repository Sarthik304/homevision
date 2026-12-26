import { useEffect } from 'react'
import useToastStore from '../../store/useToastStore'
import useHouseStore from '../../store/useHouseStore'
import { getColors, radius } from '../../theme'

const SHOW_FOR = 5000 // ms

// The message from useToastStore, floated at the top of the screen where nothing else sits (the hints and the settings button are at the bottom).
export default function Toasts() {
  const toast = useToastStore((s) => s.toast)
  const darkMode = useHouseStore((s) => s.darkMode)
  const color = getColors(darkMode)

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => useToastStore.getState().clear(), SHOW_FOR)
    return () => clearTimeout(timer)
  }, [toast])

  // (the 76px kept free on the right is where the plan's zoom and tool buttons are)
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ position: 'fixed', top: 'calc(var(--safe-top) + 64px)', left: 0, right: 0, padding: '0 76px 0 16px', boxSizing: 'border-box', display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 120 }}
    >
      {toast && (
        <div
          key={toast.id}
          className="pixel-shadow"
          style={{
            pointerEvents: 'auto',
            maxWidth: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '4px 4px 4px 14px',
            background: color.bg,
            border: `1.5px solid ${color.text}`,
            borderRadius: radius.md,
            color: color.text,
            fontSize: 13,
            fontWeight: 600,
            '--pixel-shadow-color': color.text,
          }}
        >
          <span>{toast.message}</span>
          <button
            className="pixel-btn"
            onClick={() => useToastStore.getState().clear()}
            aria-label="Dismiss"
            title="Dismiss"
            style={{ minWidth: 44, minHeight: 44, background: 'transparent', border: 'none', color: color.muted, fontSize: 18, lineHeight: 1, cursor: 'pointer' }}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
