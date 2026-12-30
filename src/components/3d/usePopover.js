import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { radius } from '../../theme'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'

const KEEP_CLEAR_BELOW = 84 // px at the bottom of the screen the panel never covers: the settings button on a phone sits there
const SHORTEST = 160

export const panelButton = (color, extra) => ({ border: `1px solid ${color.border}`, background: color.bg, color: color.text, borderRadius: radius.sm, cursor: 'pointer', fontSize: 12, fontWeight: 700, padding: '8px 6px', ...extra })

// What the buttons over the 3D view that open a panel (Views, Sun & lights) share: open or shut (Escape or a press outside shuts it),
// a line of words about what just happened (`notice`, kept in view when the panel scrolls), and how tall the panel may be
// (`tallest` at most; it ends above the settings button and the bottom of the screen, wherever the button has ended up, and scrolls beyond that).
export function usePopover(tallest) {
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState(null) // a line of words about what just happened, or null
  const [roomBelow, setRoomBelow] = useState(tallest)
  const root = useRef(null)
  const opener = useRef(null)
  const noticeRef = useRef(null)
  const sideways = useIsLandscapePhone()
  const panelId = useId()

  useLayoutEffect(() => {
    if (!open) return undefined
    const measure = () => {
      const box = opener.current?.getBoundingClientRect()
      if (box) setRoomBelow(Math.max(SHORTEST, Math.floor(window.innerHeight - (sideways ? box.top : box.bottom + 6) - KEEP_CLEAR_BELOW)))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, sideways])

  // (what was just said stays in view, even when a short screen makes the panel scroll)
  useEffect(() => {
    noticeRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [notice])

  const close = () => {
    setOpen(false)
    opener.current?.focus()
  }

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') close()
    }
    const onPointerDown = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  return { open, setOpen, notice, setNotice, noticeRef, root, opener, sideways, panelId, close, maxHeight: Math.min(tallest, roomBelow) }
}
