import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { placeMenu } from '../../utils/menuPosition'
import { popupCardStyle } from '../ui/uiStyles'
import './contextMenu.css'

// The right-click menu on the plan (see utils/planMenu.js for what it offers): opens where the mouse was, kept inside the window.
// It is reached with the keyboard too (the first row has the focus; ↑ ↓ move, Enter picks) and closes on Escape, on a click anywhere
// else, on scrolling the plan and on Tab, handing the focus back to what had it. `menu` is { x, y, title, items }.
export default function PlanContextMenu({ menu, color, onClose }) {
  const box = useRef(null)
  const before = useRef(typeof document === 'undefined' ? null : document.activeElement) // (what had the focus: it gets it back)
  const [at, setAt] = useState({ x: menu.x, y: menu.y })

  useLayoutEffect(() => {
    const { width, height } = box.current.getBoundingClientRect()
    setAt(placeMenu({ x: menu.x, y: menu.y }, { width, height }, { width: window.innerWidth, height: window.innerHeight }))
  }, [menu])

  const rows = () => [...(box.current?.querySelectorAll('[role="menuitem"]:not([aria-disabled="true"])') ?? [])]

  useEffect(() => {
    rows()[0]?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const close = ({ restore = true } = {}) => {
      onClose()
      if (restore) before.current?.focus?.({ preventScroll: true })
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation() // (capture phase: the plan behind must not also take it as "let go of the selection")
        e.preventDefault()
        close()
      } else if (e.key === 'Tab') {
        close({ restore: false })
      }
    }
    const onPress = (e) => {
      if (!box.current?.contains(e.target)) close({ restore: false })
    }
    const away = () => close({ restore: false })
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('pointerdown', onPress, true)
    window.addEventListener('wheel', away, { passive: true })
    window.addEventListener('resize', away)
    window.addEventListener('blur', away)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('pointerdown', onPress, true)
      window.removeEventListener('wheel', away)
      window.removeEventListener('resize', away)
      window.removeEventListener('blur', away)
    }
  }, [onClose])

  const onKeyDown = (e) => {
    const list = rows()
    const here = list.indexOf(document.activeElement)
    if (e.key === 'ArrowDown') list[(here + 1) % list.length]?.focus()
    else if (e.key === 'ArrowUp') list[(here - 1 + list.length) % list.length]?.focus()
    else if (e.key === 'Home') list[0]?.focus()
    else if (e.key === 'End') list[list.length - 1]?.focus()
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  const pick = (item) => {
    if (item.disabled) return
    onClose()
    before.current?.focus?.({ preventScroll: true })
    item.run()
  }

  return (
    <div
      ref={box}
      role="menu"
      data-context-menu="true"
      data-roomy // (a finger-sized row on a touch screen, see index.css)
      aria-label={menu.title ? `Actions for ${menu.title}` : 'Actions'}
      className="pixel-shadow"
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      style={{ ...popupCardStyle(color), '--menu-hover': color.brandTint, position: 'fixed', left: at.x, top: at.y, zIndex: 50, minWidth: 200, maxWidth: 'calc(100vw - 16px)', maxHeight: 'calc(100dvh - 16px)', overflowY: 'auto', padding: 4, color: color.text }}
    >
      {menu.title && <div style={{ padding: '4px 10px 6px', fontSize: 11, fontWeight: 700, color: color.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{menu.title}</div>}
      {menu.items.map((item) => (
        <button
          key={item.key}
          role="menuitem"
          type="button"
          tabIndex={-1}
          className="hv-menu-item pixel-btn"
          aria-disabled={item.disabled ? 'true' : undefined}
          title={item.disabled}
          onClick={() => pick(item)}
          style={{ color: item.danger ? color.danger : color.text }}
        >
          <span>
            {item.label}
            {item.disabled && <span style={{ display: 'block', fontSize: 11, color: color.muted }}>{item.disabled}</span>}
          </span>
          {item.keys && <kbd>{item.keys}</kbd>}
        </button>
      ))}
    </div>
  )
}
