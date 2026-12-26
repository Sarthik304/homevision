import { useEffect, useId, useRef, useState } from 'react'
import { radius } from '../../theme'

const shown = (el) => {
  const style = getComputedStyle(el)
  return style.display !== 'none' && style.visibility !== 'hidden' && !el.closest('[hidden]')
}
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function Modal({ title, onClose, children, color, width = 360 }) {
  const titleId = useId()
  const card = useRef(null)

  // Focus goes into the dialog when it opens (unless a field in it has already taken it), and goes back to what had it
  // when it closes, so someone using the keyboard or a screen reader is not left behind on the page underneath.
  const [before] = useState(() => document.activeElement) // (taken while drawing, before a field with autoFocus can take it)
  useEffect(() => {
    if (card.current && !card.current.contains(document.activeElement)) card.current.focus({ preventScroll: true })
    return () => {
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [before])

  // Tab goes round the dialog's own controls, never out to the page behind it
  const keepFocusInside = (e) => {
    if (e.key !== 'Tab' || !card.current) return
    const items = [...card.current.querySelectorAll(FOCUSABLE)].filter(shown)
    if (items.length === 0) {
      e.preventDefault()
      card.current.focus()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === card.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }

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
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={keepFocusInside}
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
          outline: 'none', // (it takes focus so the dialog is announced; the controls inside show their own ring)
          '--pixel-shadow-color': color.text,
          '--dialog-bg': color.bg, // (what the sticky submit button's cover is painted in on a short screen, see index.css)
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
          <span id={titleId} style={{ fontSize: 15, fontWeight: 700, color: color.text }}>{title}</span>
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
