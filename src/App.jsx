import { lazy, Suspense, useEffect } from 'react'
import Navbar from './components/ui/Navbar'
import Sidebar from './components/ui/Sidebar'
import FloorPlanEditor from './components/editor/FloorPlanEditor'
import SharedDesignBanner from './components/ui/SharedDesignBanner'
import OfflineNote from './components/ui/OfflineNote'
import StartScreen from './components/ui/StartScreen'
import Toasts from './components/ui/Toasts'
import AuthLinkHandler from './components/auth/AuthLinkHandler'
import KeepPlanPrompt from './components/auth/KeepPlanPrompt'
import Tour from './components/ui/Tour'
import HelpDialog from './components/ui/HelpDialog'
import useHouseStore from './store/useHouseStore'
import useAuthStore from './store/useAuthStore'
import useDesignsStore from './store/useDesignsStore'
import useDeleteSelectionShortcut from './hooks/useDeleteSelectionShortcut'
import useEditShortcuts from './hooks/useEditShortcuts'
import usePlanKeys from './hooks/usePlanKeys'
import installAutosave from './store/installAutosave'
import { getColors } from './theme'
import { ENVIRONMENT_FILE } from './constants/environment'
import { packedPlanIn } from './utils/planLink'

// lazy-load the 3D view — three.js/fiber/drei are ~5MB, only needed once opened
const HouseViewer = lazy(() => import('./components/3d/HouseViewer'))

export default function App() {
  const activeView = useHouseStore((s) => s.activeView)
  const darkMode = useHouseStore((s) => s.darkMode)
  const color = getColors(darkMode)

  useDeleteSelectionShortcut()
  useEditShortcuts()
  usePlanKeys()

  // keep the house in this browser as you edit, so a refresh doesn't lose it
  useEffect(() => installAutosave(), [])

  // pick up existing Supabase session, subscribe to auth changes
  useEffect(() => {
    return useAuthStore.getState().init()
  }, [])

  // preloads the 3D chunk + environment HDRI during idle time so the first 3D open is already warm.
  // On a phone the HDRI (about a megabyte and a half) is left until 3D is opened, and nothing is
  // fetched ahead on a data-saver connection: that background download and decode is what makes
  // a phone feel sluggish right after it opens the page.
  useEffect(() => {
    if (navigator.connection?.saveData) return
    const onPhone = window.matchMedia?.('(pointer: coarse)').matches
    const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 200))
    const cancelIdle = window.cancelIdleCallback ?? clearTimeout
    const id = idle(() => {
      import('./components/3d/HouseViewer')
      if (!onPhone) import('@react-three/drei').then(({ useEnvironment }) => useEnvironment.preload({ files: ENVIRONMENT_FILE }))
    })
    return () => cancelIdle(id)
  }, [])

  // load a shared design from ?design=<uuid>, or a plan carried in the link itself (#plan=…), then strip it from the URL
  useEffect(() => {
    const designId = new URLSearchParams(window.location.search).get('design')
    const packedPlan = packedPlanIn(window.location.hash)
    if (!designId && !packedPlan) return
    if (packedPlan) useDesignsStore.getState().openPlanLink(packedPlan)
    else useDesignsStore.getState().loadPublicDesign(designId)
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  useEffect(() => {
    document.body.style.background = color.workspace
    document.body.style.color = color.text
    document.documentElement.style.setProperty('--focus-ring', color.brand) // (the keyboard focus ring: the dark theme's lighter blue, so it can be seen on dark)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color.bg) // (the phone's status bar and the installed app's title bar follow the theme)
  }, [color.workspace, color.text, color.brand, color.bg])

  return (
    <div
      style={{
        width: '100%',
        height: '100dvh',
        // the page extends under a phone's notch (viewport-fit=cover); only the top is kept clear here — the
        // sides and bottom stay full-bleed, and the controls near them move in by hand (see --safe-* in index.css)
        paddingTop: 'var(--safe-top)',
        display: 'flex',
        flexDirection: 'column',
        background: color.workspace,
        overflow: 'hidden',
      }}
    >
      <Navbar />
      <SharedDesignBanner />
      <OfflineNote />
      <Toasts />
      <AuthLinkHandler />
      <KeepPlanPrompt />
      <Tour />
      <HelpDialog />

      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <main aria-label="Floor plan and 3D view" style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          <h1 style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }}>HomeVision</h1>
          {activeView === '3d' ? (
            <Suspense
              fallback={
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: color.muted,
                    fontSize: 14,
                  }}
                >
                  Loading 3D view...
                </div>
              }
            >
              <HouseViewer />
            </Suspense>
          ) : (
            <FloorPlanEditor />
          )}
          <StartScreen />
        </main>

        <Sidebar />
      </div>
    </div>
  )
}
