import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useHouseStore from '../../store/useHouseStore'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import AuthModal from '../auth/AuthModal'
import DesignsPanel from '../auth/DesignsPanel'
import OpenDesignModal from './OpenDesignModal'
import Modal from './Modal'
import { getColors, radius } from '../../theme'
import { shareLinkFor } from '../../utils/shareLink'
import { UNIT_OPTIONS } from '../../utils/units'
import { LIGHT_TONES } from '../../utils/lighting'
import useIsMobile from '../../hooks/useIsMobile'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'

const secondaryBtnStyle = (color) => ({
  padding: '6px 12px',
  borderRadius: radius.sm,
  border: `1px solid ${color.border}`,
  background: color.surface,
  color: color.text,
  cursor: 'pointer',
  fontSize: 12,
  fontWeight: 600,
})

const menuItemStyle = (color, active) => ({
  padding: '7px 10px',
  borderRadius: radius.sm,
  border: 'none',
  background: active ? color.brandTint : 'transparent',
  color: active ? color.brand : color.text,
  cursor: 'pointer',
  fontSize: 12,
  fontWeight: active ? 700 : 500,
  textAlign: 'left',
  whiteSpace: 'nowrap',
})

export default function Navbar() {
  const { activeView, setActiveView, darkMode, toggleDarkMode, lightTone, setLightTone, unit, setUnit, canUndo, canRedo, undo, redo } = useHouseStore(
    useShallow((s) => ({
      activeView: s.activeView,
      setActiveView: s.setActiveView,
      darkMode: s.darkMode,
      toggleDarkMode: s.toggleDarkMode,
      lightTone: s.lightTone,
      setLightTone: s.setLightTone,
      unit: s.unit,
      setUnit: s.setUnit,
      canUndo: s.canUndo,
      canRedo: s.canRedo,
      undo: s.undo,
      redo: s.redo,
    }))
  )
  const { user, initializing, signOut } = useAuthStore(
    useShallow((s) => ({ user: s.user, initializing: s.initializing, signOut: s.signOut }))
  )
  const { activeDesignId, designs, fetchDesigns } = useDesignsStore(
    useShallow((s) => ({ activeDesignId: s.activeDesignId, designs: s.designs, fetchDesigns: s.fetchDesigns }))
  )
  const color = getColors(darkMode)
  const [modal, setModal] = useState(null) // null | 'auth' | 'designs' | 'open-design' | 'import-photo'
  const isMobile = useIsMobile()
  const slimBar = useIsLandscapePhone() // every pixel of a sideways phone's height goes to the plan, not the bar
  const [menuOpen, setMenuOpen] = useState(false)
  const [unitMenuOpen, setUnitMenuOpen] = useState(false)
  const [lightMenuOpen, setLightMenuOpen] = useState(false)
  const lightMenuRef = useRef(null)
  const secondaryBtn = secondaryBtnStyle(color)
  const activeTone = LIGHT_TONES.find((tone) => tone.key === lightTone) ?? LIGHT_TONES[0]

  // fetches designs so "Open share link" knows the active design's public status after sign-in
  useEffect(() => {
    if (user) fetchDesigns(user.id)
  }, [user, fetchDesigns])

  // close the overflow menu whenever the viewport grows back to desktop width
  useEffect(() => {
    if (!isMobile) setMenuOpen(false)
  }, [isMobile])

  // close the unit dropdown when the overflow menu it may be nested in closes
  useEffect(() => {
    if (isMobile && !menuOpen) {
      setUnitMenuOpen(false)
      setLightMenuOpen(false)
    }
  }, [isMobile, menuOpen])

  // the lighting menu closes when you click elsewhere or press Escape
  useEffect(() => {
    if (!lightMenuOpen) return undefined
    const onPointerDown = (e) => {
      if (!lightMenuRef.current?.contains(e.target)) setLightMenuOpen(false)
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setLightMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [lightMenuOpen])

  const activeDesignIsPublic = designs.find((d) => d.id === activeDesignId)?.is_public ?? false

  const openModalFromMenu = (name) => {
    setMenuOpen(false)
    setModal(name)
  }

  const secondaryControls = (
    <>
      <div style={{ position: 'relative' }}>
        <button
          className="pixel-btn"
          onClick={() => {
            setLightMenuOpen(false)
            setUnitMenuOpen((o) => !o)
          }}
          title="Choose measurement unit"
          aria-haspopup="true"
          aria-expanded={unitMenuOpen}
          style={secondaryBtn}
        >
          {UNIT_OPTIONS.find((option) => option.key === unit)?.label ?? 'Units'}
        </button>

        {unitMenuOpen && (
          <div
            className="pixel-shadow"
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              marginTop: 6,
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              background: color.bg,
              border: `1.5px solid ${color.text}`,
              '--pixel-shadow-color': color.text,
              borderRadius: radius.md,
              padding: 6,
              minWidth: 150,
              zIndex: 50,
            }}
          >
            {UNIT_OPTIONS.map((opt) => {
              const active = opt.key === unit
              return (
                <button
                  key={opt.key}
                  className="pixel-btn"
                  onClick={() => {
                    setUnit(opt.key)
                    setUnitMenuOpen(false)
                  }}
                  style={{
                    padding: '7px 10px',
                    borderRadius: radius.sm,
                    border: 'none',
                    background: active ? color.brandTint : 'transparent',
                    color: active ? color.brand : color.text,
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: active ? 700 : 500,
                    textAlign: 'left',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {opt.label} ({opt.key})
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div ref={lightMenuRef} style={{ position: 'relative' }}>
        <button
          className="pixel-btn"
          onClick={() => {
            setUnitMenuOpen(false)
            setLightMenuOpen((o) => !o)
          }}
          title={`Lighting: ${activeTone.label}${darkMode ? ', dark mode' : ''} — warm or cold light, dark mode`}
          aria-haspopup="true"
          aria-expanded={lightMenuOpen}
          style={{ ...secondaryBtn, display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: '50%', background: activeTone.swatch, border: `1px solid ${color.text}`, flexShrink: 0 }} />
          Lighting
        </button>

        {lightMenuOpen && (
          <div
            className="pixel-shadow"
            style={{
              ...(isMobile ? { marginTop: 6 } : { position: 'absolute', top: '100%', left: 0, marginTop: 6, zIndex: 50 }),
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              background: color.bg,
              border: `1.5px solid ${color.text}`,
              '--pixel-shadow-color': color.text,
              borderRadius: radius.md,
              padding: 6,
              minWidth: 190,
            }}
          >
            <div style={{ fontSize: 11, color: color.muted, padding: '2px 10px 4px' }}>Colour of the light in 3D</div>
            {LIGHT_TONES.map((tone) => {
              const active = tone.key === lightTone
              return (
                <button
                  key={tone.key}
                  className="pixel-btn"
                  aria-pressed={active}
                  onClick={() => setLightTone(tone.key)}
                  style={{ ...menuItemStyle(color, active), display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: '50%', background: tone.swatch, border: `1px solid ${color.text}`, flexShrink: 0 }} />
                  <span>{tone.label}</span>
                  <span style={{ marginLeft: 'auto', paddingLeft: 10, fontSize: 11, fontWeight: 400, color: color.muted }}>{tone.hint}</span>
                </button>
              )
            })}
            <div style={{ height: 1, background: color.border, margin: '4px 0' }} />
            <button className="pixel-btn" aria-pressed={darkMode} onClick={toggleDarkMode} style={menuItemStyle(color, darkMode)}>
              {darkMode ? '✓ ' : ''}Dark mode
            </button>
          </div>
        )}
      </div>

      <button
        className="pixel-btn"
        onClick={() => openModalFromMenu('open-design')}
        title="Open a design from its shared link"
        style={secondaryBtn}
      >
        Open design
      </button>

      <button
        className="pixel-btn"
        onClick={() => {
          setMenuOpen(false)
          if (!window.confirm('Start over with the sample layout? Your current layout will be replaced (designs saved to your account are not touched).')) return
          useHouseStore.getState().startOver()
          useDesignsStore.getState().startNewDesign() // the next Save makes a new design instead of overwriting the open one
        }}
        title="Replace the current layout with the sample layout"
        style={secondaryBtn}
      >
        Start over
      </button>

      <button
        className="pixel-btn"
        onClick={() => openModalFromMenu('import-photo')}
        title="Generate a layout from a floor plan photo"
        style={secondaryBtn}
      >
        Import from photo
      </button>

      {!initializing && (
        <div
          style={{
            display: 'flex',
            alignItems: isMobile ? 'stretch' : 'center',
            flexDirection: isMobile ? 'column' : 'row',
            gap: 8,
          }}
        >
          {user ? (
            <>
              <span
                style={{
                  fontSize: 12,
                  color: color.muted,
                  maxWidth: isMobile ? '100%' : 140,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.email}
              </span>
              {activeDesignIsPublic && (
                <button
                  className="pixel-btn"
                  onClick={() => {
                    setMenuOpen(false)
                    window.open(shareLinkFor(activeDesignId), '_blank', 'noopener')
                  }}
                  title="Open this design's shareable link in a new tab"
                  style={secondaryBtn}
                >
                  🔗 Open share link
                </button>
              )}
              <button
                className="pixel-btn"
                onClick={() => openModalFromMenu('designs')}
                style={{
                  padding: '6px 12px',
                  borderRadius: radius.sm,
                  border: `1px solid ${color.brand}`,
                  background: color.brandTint,
                  color: color.brand,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                My designs
              </button>
              <button
                className="pixel-btn"
                onClick={() => {
                  setMenuOpen(false)
                  signOut()
                }}
                title="Sign out"
                style={secondaryBtn}
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              className="pixel-btn"
              onClick={() => openModalFromMenu('auth')}
              style={{
                padding: '6px 14px',
                borderRadius: radius.sm,
                border: `1px solid ${color.brand}`,
                background: color.brand,
                color: color.onBrand,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              Sign in
            </button>
          )}
        </div>
      )}
    </>
  )

  return (
    <div style={{ position: 'relative', flexShrink: 0 }}>
      <div
        style={{
          height: slimBar ? 42 : 56,
          background: color.bg,
          borderBottom: `3px solid ${color.accent}`, // IKEA-style yellow rule under the blue-and-white bar
          display: 'flex',
          alignItems: 'center',
          padding: isMobile ? '0 calc(12px + var(--safe-right)) 0 calc(12px + var(--safe-left))' : '0 20px',
          gap: isMobile ? 10 : 16,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginRight: isMobile ? 0 : 12,
          }}
        >
          <img src="/logo-small.png" alt="" width={28} height={28} style={{ display: 'block', objectFit: 'contain' }} />
          {!isMobile && (
            <span style={{ fontSize: 16, fontWeight: 700, color: color.text, letterSpacing: -0.2 }}>HomeVision</span>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            background: color.surface,
            borderRadius: radius.md,
            padding: 3,
            gap: 2,
          }}
        >
          {['2d', '3d'].map((view) => {
            const isActive = activeView === view
            return (
              <button
                key={view}
                className="pixel-btn"
                onClick={() => setActiveView(view)}
                style={{
                  padding: isMobile ? '5px 12px' : '5px 16px',
                  borderRadius: radius.sm + 1,
                  border: isActive ? `1px solid ${color.border}` : '1px solid transparent',
                  background: isActive ? color.bg : 'transparent',
                  color: isActive ? color.brand : color.muted,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: isActive ? 700 : 500,
                  transition: 'all 0.15s',
                }}
              >
                {isMobile ? (view === '2d' ? '2D' : '3D') : view === '2d' ? '2D Plan' : '3D View'}
              </button>
            )
          })}
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          {[
            { label: 'Undo', icon: '↶', enabled: canUndo, run: undo, shortcut: 'Ctrl/Cmd + Z' },
            { label: 'Redo', icon: '↷', enabled: canRedo, run: redo, shortcut: 'Ctrl/Cmd + Shift + Z' },
          ].map(({ label, icon, enabled, run, shortcut }) => (
            <button
              key={label}
              className="pixel-btn"
              onClick={run}
              disabled={!enabled}
              aria-label={label}
              title={`${label} (${shortcut})`}
              style={{ ...secondaryBtn, padding: '5px 9px', fontSize: 16, lineHeight: 1, opacity: enabled ? 1 : 0.35, cursor: enabled ? 'pointer' : 'default' }}
            >
              {icon}
            </button>
          ))}
        </div>

        {!isMobile && (
          <div style={{ fontSize: 12, color: color.muted, marginLeft: 'auto' }}>
            {activeView === '3d'
              ? 'Drag to rotate · Scroll to zoom · Right-click to pan'
              : 'Click a room to select · Drag to reposition'}
          </div>
        )}

        {isMobile ? (
          <button
            className="pixel-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More options"
            aria-expanded={menuOpen}
            style={{ ...secondaryBtn, marginLeft: 'auto', fontSize: 16, padding: '6px 10px' }}
          >
            ⋯
          </button>
        ) : (
          secondaryControls
        )}
      </div>

      {isMobile && menuOpen && (
        <div
          className="pixel-shadow"
          style={{
            position: 'absolute',
            top: '100%',
            right: 'calc(12px + var(--safe-right))',
            marginTop: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            background: color.bg,
            border: `1.5px solid ${color.text}`,
            '--pixel-shadow-color': color.text,
            borderRadius: radius.md,
            padding: 12,
            width: 220,
            maxHeight: 'calc(100dvh - 60px)', // a sideways phone is too short for the whole menu: scroll it
            overflowY: 'auto',
            zIndex: 40,
          }}
        >
          {secondaryControls}
        </div>
      )}

      {modal === 'auth' && <AuthModal onClose={() => setModal(null)} color={color} />}
      {modal === 'designs' && user && <DesignsPanel onClose={() => setModal(null)} color={color} />}
      {modal === 'open-design' && <OpenDesignModal onClose={() => setModal(null)} color={color} />}
      {/* import-from-photo is paused for now — swap this back to <ImportPhotoModal /> (still in
          ./ImportPhotoModal.jsx, backed by api/analyze-layout.js) once it's ready */}
      {modal === 'import-photo' && (
        <Modal title="Import from photo" onClose={() => setModal(null)} color={color} width={320}>
          <p style={{ fontSize: 13, color: color.muted, margin: 0, textAlign: 'center' }}>
            Work in progress — coming soon.
          </p>
        </Modal>
      )}
    </div>
  )
}
