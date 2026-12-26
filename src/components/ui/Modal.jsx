import { useEffect } from 'react'
import { radius } from '../../theme'

export default function Modal({ title, onClose, children, color, width = 360 }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (e.target instanceof Element && e.target.closest('[data-own-escape]')) return // (a form inside that uses Escape to cancel itself)
      e.stopPropagation() // capture phase: stop other window-level Escape handlers from also firing
      onClose()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  return (
    <div
      data-modal="true" // lets app-wide shortcuts (e.g. Backspace-to-delete) stand down while a dialog is open
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        data-roomy
        className="pixel-shadow"
        style={{
          width,
          maxWidth: '90vw',
          maxHeight: '85dvh',
          overflowY: 'auto',
          background: color.bg,
          border: `1.5px solid ${color.text}`,
          borderRadius: radius.md,
          padding: 20,
          boxSizing: 'border-box',
          '--pixel-shadow-color': color.text,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <span style={{ fontSize: 15, fontWeight: 700, color: color.text }}>{title}</span>
          <button
            className="pixel-btn"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            style={{
              background: 'transparent',
              border: 'none',
              color: color.muted,
              cursor: 'pointer',
              fontSize: 18,
              lineHeight: 1,
              padding: '2px 4px',
              minWidth: 44, // a finger-sized target, without making the header any taller
              minHeight: 44,
              margin: '-14px -12px -14px 0',
            }}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
