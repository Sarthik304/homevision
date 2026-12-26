import { useEffect, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useHouseStore from '../../store/useHouseStore'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import AuthModal from '../auth/AuthModal'
import DesignsPanel from '../auth/DesignsPanel'
import AccountModal from '../auth/AccountModal'
import OpenDesignModal from './OpenDesignModal'
import PlanLinkSheet from '../auth/PlanLinkSheet'
import StartOverModal from './StartOverModal'
import SaveButton from './SaveButton'
import InstallApp from './InstallApp'
import Modal from './Modal'
import Tooltip from './Tooltip'
import { getColors, radius } from '../../theme'
import { SLIM_BAR_HEIGHT, smallSolidButtonStyle } from './uiStyles'
import { shareLinkFor } from '../../utils/shareLink'
import { UNIT_OPTIONS } from '../../utils/units'
import { LIGHT_TONES } from '../../utils/lighting'
import { TEMPLATE_CARDS } from '../../constants/templates'
import useToastStore from '../../store/useToastStore'
import usePlanPromptStore from '../../store/usePlanPromptStore'
import useTourStore from '../../store/useTourStore'
import useHelpStore from '../../store/useHelpStore'
import useAutosaveStatus from '../../store/useAutosaveStatus'
import useIsMobile from '../../hooks/useIsMobile'
import useMediaQuery from '../../hooks/useMediaQuery'
import useIsLandscapePhone from '../../hooks/useIsLandscapePhone'
import { BAR_FITS_FROM, QUERY } from '../../constants/breakpoints'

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

// the small panel under a navbar button that lists its choices; in the phone's overflow menu (`inFlow`) it sits in the
// menu instead of floating over it
function MenuPanel({ color, inFlow, minWidth, children }) {
  return (
    <div
      className="pixel-shadow"
      style={{
        ...(inFlow ? { marginTop: 6 } : { position: 'absolute', top: '100%', left: 0, marginTop: 6, zIndex: 50 }),
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        background: color.bg,
        border: `1.5px solid ${color.text}`,
        '--pixel-shadow-color': color.text,
        borderRadius: radius.md,
        padding: 6,
        minWidth,
      }}
    >
      {children}
    </div>
  )
}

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
  const [modal, setModal] = useState(null) // null | 'auth' | 'designs' | 'account' | 'share' | 'start-over' | 'open-design' | 'import-photo'
  const [authFromSave, setAuthFromSave] = useState(false) // the account dialog was opened by Save: once someone is in, the plan is saved
  const isMobile = useIsMobile()
  // Everything fits across the bar from 1350px signed out, 1496px signed in (a public design's "Open share link" button
  // needs 120px more); narrower than that — a small laptop, a tablet — the controls fold into the ⋯ menu as on a phone,
  // with Save always in sight.
  const activeDesignIsPublic = designs.find((d) => d.id === activeDesignId)?.is_public ?? false
  const narrowDesktop = useMediaQuery(QUERY.barFolded(user ? (activeDesignIsPublic ? BAR_FITS_FROM.signedInPublic : BAR_FITS_FROM.signedIn) : BAR_FITS_FROM.signedOut))
  const collapsed = isMobile || narrowDesktop
  const roomyDesktop = useMediaQuery(QUERY.barHint) // wide enough for a hint about the plan in the bar too
  const tinyScreen = useMediaQuery(QUERY.tinyPhone) // the smallest phones: the logo gives its room to the buttons
  const slimBar = useIsLandscapePhone() // every pixel of a sideways phone's height goes to the plan, not the bar
  const keptHere = useAutosaveStatus((s) => s.kept)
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

  // the Help dialog's "Open it for me" asks for one of this bar's boxes
  const requested = useHelpStore((s) => s.request)
  useEffect(() => {
    if (!requested) return
    useHelpStore.getState().clearRequest()
    setMenuOpen(false)
    setAuthFromSave(false)
    setModal(requested)
  }, [requested])

  // close the overflow menu whenever the viewport grows back to desktop width
  useEffect(() => {
    if (!collapsed) setMenuOpen(false)
  }, [collapsed])

  // close the unit dropdown when the overflow menu it may be nested in closes
  useEffect(() => {
    if (collapsed && !menuOpen) {
      setUnitMenuOpen(false)
      setLightMenuOpen(false)
    }
  }, [collapsed, menuOpen])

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

  // replaces the open plan with a blank one, the sample home or a ready-made one (`args`: which)
  const startAgain = (action, ...args) => {
    useHouseStore.getState()[action](...args)
    useDesignsStore.getState().startNewDesign() // the next Save makes a new design instead of overwriting the open one
    setModal(null)
    const home = action === 'startTemplate' ? TEMPLATE_CARDS.find((card) => card.key === args[0]) : null
    useToastStore.getState().show(`Started over with ${{ startBlank: 'a blank plot', startOver: 'the sample home' }[action] ?? `the ${home?.title ?? 'ready-made'} home`}`)
  }

  const openModalFromMenu = (name) => {
    setMenuOpen(false)
    setModal(name)
  }

  const secondaryControls = (
    <>
      {collapsed && !user && !initializing && ( // (across the bar the Save button's tooltip says the same)
        <span role="status" style={{ fontSize: 12, lineHeight: 1.4, color: keptHere ? color.muted : color.danger }}>
          {keptHere
            ? 'Your plan is saved on this device only (clearing the browser’s data would lose it). A free account keeps it online.'
            : 'This browser is not keeping your plan on this device, so closing the page would lose it. A free account keeps it online.'}
        </span>
      )}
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
          <MenuPanel color={color} inFlow={collapsed} minWidth={150}>
            {UNIT_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                className="pixel-btn"
                onClick={() => {
                  setUnit(opt.key)
                  setUnitMenuOpen(false)
                }}
                style={menuItemStyle(color, opt.key === unit)}
              >
                {opt.label} ({opt.key})
              </button>
            ))}
          </MenuPanel>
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
          <MenuPanel color={color} inFlow={collapsed} minWidth={190}>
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
          </MenuPanel>
        )}
      </div>

      <button
        className="pixel-btn"
        data-tour="share"
        onClick={() => openModalFromMenu('share')}
        title="Send this plan to someone as a link — no account needed"
        style={secondaryBtn}
      >
        Share
      </button>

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
        onClick={() => openModalFromMenu('start-over')}
        title="Replace the current layout with a blank plan or the sample home"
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

      {collapsed && ( // (across the bar there is no room for it: it is under More tips below the plan)
        <button
          className="pixel-btn"
          onClick={() => {
            setMenuOpen(false)
            useTourStore.getState().replay()
          }}
          title="A short tour of the plan, 3D, Save and Share"
          style={secondaryBtn}
        >
          Show the tour again
        </button>
      )}

      {collapsed && (
        <button
          className="pixel-btn"
          onClick={() => {
            setMenuOpen(false)
            useHelpStore.getState().show()
          }}
          title="Short answers to 'how do I…', searched on this device"
          style={secondaryBtn}
        >
          Help
        </button>
      )}

      {collapsed && <InstallApp color={color} style={secondaryBtn} />}

      {!initializing && (
        <div
          style={{
            display: 'flex',
            alignItems: collapsed ? 'stretch' : 'center',
            flexDirection: collapsed ? 'column' : 'row',
            gap: 8,
          }}
        >
          {user ? (
            <>
              {collapsed && ( // (across the bar there is no room for it: it is in the Sign out tooltip)
                <span
                  style={{
                    fontSize: 12,
                    color: color.muted,
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user.email}
                </span>
              )}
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
              <button className="pixel-btn" onClick={() => openModalFromMenu('account')} title={`Account for ${user.email}`} style={secondaryBtn}>
                Account
              </button>
              <button
                className="pixel-btn"
                onClick={() => {
                  setMenuOpen(false)
                  signOut()
                }}
                title={`Sign out ${user.email}`}
                style={secondaryBtn}
              >
                Sign out
              </button>
            </>
          ) : (
            <button
              className="pixel-btn"
              onClick={() => {
                setAuthFromSave(false)
                openModalFromMenu('auth')
              }}
              style={{ ...smallSolidButtonStyle(color, '6px 14px'), whiteSpace: 'normal' }}
            >
              Sign in
            </button>
          )}
        </div>
      )}
    </>
  )

  return (
    // on a portrait phone the settings sheet dims the plan behind it: the bar stays above that, bright and tappable
    <div style={{ position: 'relative', flexShrink: 0, zIndex: isMobile && !slimBar ? 32 : undefined }}>
      <div
        data-hitarea
        style={{
          height: slimBar ? SLIM_BAR_HEIGHT : 56,
          background: color.bg,
          borderBottom: `3px solid ${color.accent}`, // IKEA-style yellow rule under the blue-and-white bar
          display: 'flex',
          alignItems: 'center',
          padding: isMobile ? '0 calc(12px + var(--safe-right)) 0 calc(12px + var(--safe-left))' : '0 calc(20px + var(--safe-right)) 0 calc(20px + var(--safe-left))',
          gap: isMobile ? 10 : 12,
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
          {!tinyScreen && (
            <img
              src="/logo-small.png"
              alt=""
              width={28}
              height={28}
              // (the picture has a white background of its own: on the dark bar it is turned light-on-dark and blended in, so no white box shows)
              style={{ display: 'block', objectFit: 'contain', ...(darkMode ? { filter: 'invert(1) hue-rotate(180deg)', mixBlendMode: 'screen' } : null) }}
            />
          )}
          {!isMobile && (
            <span style={{ fontSize: 16, fontWeight: 700, color: color.text, letterSpacing: -0.2 }}>HomeVision</span>
          )}
        </div>

        <div
          data-tour="view-switch"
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
            <Tooltip key={label} text={label} keys={shortcut} side="bottom" color={color}>
              <button
                className="pixel-btn"
                onClick={run}
                disabled={!enabled}
                aria-label={label}
                aria-keyshortcuts={shortcut}
                style={{ ...secondaryBtn, padding: '5px 9px', fontSize: 16, lineHeight: 1, opacity: enabled ? 1 : 0.35, cursor: enabled ? 'pointer' : 'default' }}
              >
                {icon}
              </button>
            </Tooltip>
          ))}
        </div>

        {!initializing && (
          <SaveButton
            color={color}
            compact={isMobile}
            note={roomyDesktop}
            onNeedAccount={() => {
              setAuthFromSave(true)
              setModal('auth')
            }}
          />
        )}

        {!collapsed &&
          (roomyDesktop ? (
            <div style={{ fontSize: 12, color: color.muted, marginLeft: 'auto' }}>
              {activeView === '3d'
                ? 'Drag to rotate · Scroll to zoom · Right-click to pan'
                : 'Click a room to select · Drag to reposition'}
            </div>
          ) : (
            <div style={{ flex: 1 }} /> // (pushes the controls to the right)
          ))}

        {collapsed ? (
          <button
            className="pixel-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="More options"
            title="More options"
            aria-expanded={menuOpen}
            style={{ ...secondaryBtn, marginLeft: 'auto', fontSize: 16, padding: '6px 10px' }}
          >
            ⋯
          </button>
        ) : (
          secondaryControls
        )}
      </div>

      {collapsed && menuOpen && (
        <div
          className="pixel-shadow"
          data-roomy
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

      {modal === 'auth' && (
        <AuthModal
          onClose={() => setModal(null)}
          color={color}
          initialMode={authFromSave ? 'sign-up' : 'sign-in'}
          // (KeepPlanPrompt takes it from here: saves the plan at once for someone who came in through Save, asks anyone else)
          onSignedIn={() => usePlanPromptStore.getState().ask(authFromSave ? 'save' : 'ask')}
        />
      )}
      {modal === 'designs' && user && <DesignsPanel onClose={() => setModal(null)} color={color} onOpenAccount={() => setModal('account')} />}
      {modal === 'account' && user && <AccountModal onClose={() => setModal(null)} color={color} />}
      {modal === 'share' && (
        <PlanLinkSheet
          onClose={() => setModal(null)}
          color={color}
          onNeedAccount={() => {
            setAuthFromSave(true) // (once someone is in, the plan is saved, as with Save)
            setModal('auth')
          }}
        />
      )}
      {modal === 'start-over' && (
        <StartOverModal
          onClose={() => setModal(null)}
          color={color}
          onBlank={() => startAgain('startBlank')}
          onSample={() => startAgain('startOver')}
          onTemplate={(key) => startAgain('startTemplate', key)}
          onNeedAccount={() => {
            setAuthFromSave(true) // (once someone is in, the plan is saved, as with Save)
            setModal('auth')
          }}
        />
      )}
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
