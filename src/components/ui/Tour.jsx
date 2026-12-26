import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Konva from 'konva'
import useHouseStore from '../../store/useHouseStore'
import useTourStore from '../../store/useTourStore'
import useIsMobile from '../../hooks/useIsMobile'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import useIsTouchScreen from '../../hooks/useIsTouchScreen'
import { getColors, radius } from '../../theme'
import { popupCardStyle, solidButtonStyle } from './uiStyles'
import { clipToScreen, placeCard, unionRect } from '../../utils/tourPlacement'
import { pickTourRoom, roomsScreenRect, tourSteps } from '../../utils/tourSteps'
import { levelOf } from '../../constants/levels'

const SETTLE = 450 // ms the screen is given to lay itself out (a home has just been loaded, the plan is fitting itself) before the first card
const CARD_WIDTH = 320

// where the card likes to sit for each step, for each kind of screen (see utils/tourPlacement.js)
const ORDER = {
  laptop: { plan: ['right', 'left', 'below', 'above', 'dock-bottom'], room: ['right', 'left', 'above', 'below'], 'add-room': ['left', 'above', 'below'], views: ['below', 'right'], 'save-share': ['below', 'dock-bottom'] },
  phone: { plan: ['below', 'above', 'dock-bottom'], room: ['below', 'above', 'dock-bottom'], 'add-room': ['above', 'left', 'dock-top'], views: ['below', 'dock-bottom'], 'save-share': ['below', 'dock-bottom'] },
  sideways: { plan: ['dock-left', 'dock-right', 'below', 'above'], room: ['dock-left', 'dock-right', 'left', 'right'], 'add-room': ['left', 'dock-left'], views: ['below', 'dock-right'], 'save-share': ['below', 'dock-right'] },
}

// controls that sit over the plan, which a card keeps off where it can: the zoom and tool buttons, and the round ⚙ button on a phone
const crowded = () => {
  const buttons = [...document.querySelectorAll('.zoom-btn')].map(visibleRect).filter(Boolean).map((r) => ({ left: r.left - 8, top: r.top - 8, width: r.width + 16, height: r.height + 16 }))
  return [...buttons, visibleRect(document.querySelector('[aria-label="Open room properties"]'))].filter(Boolean)
}

const visibleRect = (element) => {
  if (!element) return null
  const box = element.getBoundingClientRect()
  return box.width > 0 && box.height > 0 ? { left: box.left, top: box.top, width: box.width, height: box.height } : null
}

// the plan's own drawing surface (the newest one still on the page), for where it is and how it is panned and zoomed
function liveStage() {
  const stage = (Konva.stages ?? []).filter((s) => s.container()?.isConnected).at(-1)
  if (!stage) return null
  const box = stage.container().getBoundingClientRect()
  return { view: { x: stage.x(), y: stage.y(), scale: stage.scaleX() }, origin: { left: box.left, top: box.top } }
}

// what a step points at, as the rects to ring (none: the card then just docks)
function targetRects(step, { rooms, activeLevel }) {
  const { target } = step
  if (Array.isArray(target)) return target.map((selector) => visibleRect(document.querySelector(selector))).filter(Boolean)
  if (target === 'empty-plot') return [visibleRect(document.querySelector('[aria-label="Start your plan"]'))].filter(Boolean)
  const stage = liveStage()
  if (!stage) return []
  const onShow = rooms.filter((room) => levelOf(room) === activeLevel)
  const shown = target === 'room' ? [pickTourRoom(onShow, activeLevel)].filter(Boolean) : onShow
  return [roomsScreenRect(shown, stage.view, stage.origin)].filter(Boolean)
}

// the room kept free at each edge of the screen by a notch or home bar, read through the page's own --safe-* settings
const readInsets = (probe) => {
  if (!probe) return { top: 0, right: 0, bottom: 0, left: 0 }
  const style = getComputedStyle(probe)
  return { top: parseFloat(style.paddingTop) || 0, right: parseFloat(style.paddingRight) || 0, bottom: parseFloat(style.paddingBottom) || 0, left: parseFloat(style.paddingLeft) || 0 }
}

// the top bar is never a place for a card to sit: what is above the plan stays as it is
const withBarAbove = (insets) => ({ ...insets, top: Math.max(insets.top, document.querySelector('[data-hitarea]')?.getBoundingClientRect().bottom ?? 0) })

// A short guided tour for a first visit, as small cards that point at the real controls: the plan, a room, adding a room, the 2D/3D
// switch, Save and Share. It is not a wall in front of the page: nothing is dimmed or blocked, a card is placed where it does not
// cover what it explains, and Escape or Skip ends it. (Whether and when it opens: see store/useTourStore.js.)
export default function Tour() {
  const active = useTourStore((s) => s.active)
  return active ? <TourRun /> : null
}

function TourRun() {
  const index = useTourStore((s) => s.index)
  const rooms = useHouseStore((s) => s.rooms)
  const activeLevel = useHouseStore((s) => s.activeLevel)
  const activeView = useHouseStore((s) => s.activeView)
  const walking = useHouseStore((s) => s.walking)
  const darkMode = useHouseStore((s) => s.darkMode)
  const color = getColors(darkMode)
  const touch = useIsTouchScreen()
  const phone = useIsMobile()
  const sideways = useIsLandscapePhone()
  const [ready, setReady] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [reading, setReading] = useState({ rects: [], crowded: [], modalOpen: false, viewport: { width: window.innerWidth, height: window.innerHeight }, insets: { top: 0, right: 0, bottom: 0, left: 0 } })
  const [size, setSize] = useState({ width: CARD_WIDTH, height: 180 })
  const card = useRef(null)
  const probe = useRef(null)
  const next = useRef(null)

  const steps = tourSteps({ touch, phone, collapsed, hasRooms: rooms.length > 0 })
  const last = steps.length - 1
  const at = Math.min(index, last)
  const step = steps[at]
  const latest = useRef(null) // (what the timer below should look at: the newest step and plan)
  latest.current = { step, rooms, activeLevel }
  const finish = () => useTourStore.getState().close()

  // the screen settles first; then the card appears
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), SETTLE)
    return () => clearTimeout(timer)
  }, [])

  // a step about the plan needs the 2D view: it is brought back when the tour moves on to one (and left alone after that, so
  // someone who switches to 3D by themselves is not switched back)
  const needsPlan = Boolean(step.needsPlan)
  useEffect(() => {
    if (needsPlan && useHouseStore.getState().activeView !== '2d') useHouseStore.getState().setActiveView('2d')
  }, [at, needsPlan])

  // a control the step points at may be scrolled out of sight (Add room is below the list of rooms in the side panel): it is
  // scrolled into view when its step comes up
  useEffect(() => {
    if (!ready || !Array.isArray(latest.current.step.target)) return
    latest.current.step.target.forEach((selector) => document.querySelector(selector)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }))
  }, [ready, at])

  // where the thing pointed at is on the page, kept up to date as the page moves (the plan is zoomed, a menu opens, the phone turns)
  useEffect(() => {
    const read = () => {
      setCollapsed(Boolean(document.querySelector('[aria-label="More options"]')))
      const { step: current, rooms: shown, activeLevel: level } = latest.current
      const next = {
        rects: targetRects(current, { rooms: shown, activeLevel: level }).map((rect) => clipToScreen(rect, { width: window.innerWidth, height: window.innerHeight })).filter(Boolean),
        modalOpen: Boolean(document.querySelector('[data-modal]')),
        crowded: crowded(),
        viewport: { width: window.innerWidth, height: window.innerHeight },
        insets: withBarAbove(readInsets(probe.current)),
      }
      setReading((before) => (JSON.stringify(before) === JSON.stringify(next) ? before : next))
    }
    read()
    const timer = setInterval(read, 250)
    window.addEventListener('resize', read)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resize', read)
    }
  }, [step.id, rooms, activeLevel, activeView])

  // the card's own size decides where it fits
  const body = step.body
  const screenWidth = reading.viewport.width
  useLayoutEffect(() => {
    const box = card.current?.getBoundingClientRect()
    if (box && (Math.round(box.width) !== Math.round(size.width) || Math.round(box.height) !== Math.round(size.height))) setSize({ width: box.width, height: box.height })
  }, [ready, at, body, screenWidth, size.width, size.height])

  // Escape ends the tour (unless a dialog is open: its own Escape closes that first)
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || document.querySelector('[data-modal]')) return
      useTourStore.getState().close()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // each new card puts the focus on its main button, so the keyboard can step through with Enter (nothing is trapped: Tab goes on
  // through the page as usual)
  useEffect(() => {
    if (ready && !reading.modalOpen) next.current?.focus({ preventScroll: true })
  }, [ready, at, reading.modalOpen])

  const probeStyle = { position: 'fixed', inset: 0, visibility: 'hidden', pointerEvents: 'none', padding: 'var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)' }
  if (!ready || reading.modalOpen || walking) return <div ref={probe} aria-hidden="true" style={probeStyle} />

  const kind = sideways ? 'sideways' : phone ? 'phone' : 'laptop'
  const width = Math.min(sideways ? 260 : CARD_WIDTH, reading.viewport.width - 20)
  const union = unionRect(reading.rects)
  const placed = placeCard({
    target: union,
    size: { width, height: size.height },
    viewport: reading.viewport,
    insets: reading.insets,
    order: ORDER[kind][step.id] ?? ['below', 'above', 'dock-bottom'],
    avoid: reading.crowded,
  })
  const isLast = at === last
  const small = sideways
  const labelId = 'tour-step-title'
  const button = { minHeight: 32, padding: '4px 14px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 600, cursor: 'pointer' }

  return (
    <>
      <div ref={probe} aria-hidden="true" style={probeStyle} />
      {reading.rects.map((rect, i) => (
        <div
          key={i}
          data-tour-ring
          aria-hidden="true"
          style={{ position: 'fixed', zIndex: 69, left: rect.left - 5, top: rect.top - 5, width: rect.width + 10, height: rect.height + 10, boxSizing: 'border-box', border: `3px solid ${color.brand}`, borderRadius: 10, boxShadow: `0 0 0 2px ${color.bg}, 0 0 14px 2px ${color.brand}`, pointerEvents: 'none' }}
        />
      ))}
      <div
        ref={card}
        data-tour-card
        data-tour-step={step.id}
        data-roomy // (on a touch screen its buttons are 44 px high, see index.css)
        role="dialog"
        aria-modal="false"
        aria-labelledby={labelId}
        className="pixel-shadow"
        style={{ ...popupCardStyle(color), position: 'fixed', zIndex: 70, left: placed.left, top: placed.top, width, boxSizing: 'border-box', padding: small ? '8px 12px' : '12px 14px', display: 'flex', flexDirection: 'column', gap: small ? 4 : 8, color: color.text }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span role="status" aria-live="polite" style={{ fontSize: 11, color: color.muted, fontWeight: 600 }}>
            Step {at + 1} of {steps.length}
          </span>
          <span aria-hidden="true" style={{ display: 'flex', gap: 5 }}>
            {steps.map((s, i) => (
              <span key={s.id} style={{ width: 8, height: 8, borderRadius: '50%', background: i === at ? color.brand : color.border }} />
            ))}
          </span>
        </div>
        <div id={labelId} style={{ fontSize: small ? 14 : 15, fontWeight: 700 }}>
          {step.title}
        </div>
        <p style={{ margin: 0, fontSize: small ? 12 : 13, lineHeight: 1.45, color: color.text }}>{step.body}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: small ? 2 : 4 }}>
          <button className="pixel-btn" onClick={finish} style={{ ...button, border: 'none', background: 'transparent', color: color.muted, padding: '4px 6px', marginRight: 'auto' }}>
            Skip tour
          </button>
          {at > 0 && (
            <button className="pixel-btn" onClick={() => useTourStore.getState().go(at - 1)} style={button}>
              Back
            </button>
          )}
          <button
            ref={next}
            className="pixel-btn"
            onClick={() => (isLast ? finish() : useTourStore.getState().go(at + 1))}
            style={{ ...solidButtonStyle(color), minHeight: 32, padding: '4px 16px', borderRadius: radius.sm, fontSize: 13 }}
          >
            {isLast ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </>
  )
}
