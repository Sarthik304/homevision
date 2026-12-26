// What "Open it for me" does in the Help dialog. Each one only opens something or switches the view: none changes the plan, and
// the boxes it opens ask before they do anything. `note` says what it will do, in plain words; `available` says whether it makes
// sense right now (it is not offered otherwise).
import useHouseStore from '../store/useHouseStore'
import useAuthStore from '../store/useAuthStore'
import useHelpStore from '../store/useHelpStore'
import useShortcutsHelp from '../store/useShortcutsHelp'

const askBar = (name) => () => useHelpStore.getState().ask(name)

export const HELP_ACTIONS = {
  'start-over': { label: 'Start over', note: 'Opens the Start over box. It asks before it changes anything.', run: askBar('start-over') },
  share: { label: 'Share', note: 'Opens the Share box.', run: askBar('share') },
  'open-design': { label: 'Open design', note: 'Opens the Open design box.', run: askBar('open-design') },
  'sign-in': { label: 'Sign in', note: 'Opens the sign-in box.', run: askBar('auth'), available: () => !useAuthStore.getState().user },
  'view-3d': { label: '3D view', note: 'Switches to the 3D view.', run: () => useHouseStore.getState().setActiveView('3d'), available: () => useHouseStore.getState().activeView !== '3d' },
  // (the shortcuts list belongs to the 2D plan)
  shortcuts: { label: 'Keyboard shortcuts', note: 'Opens the list of keyboard shortcuts.', run: () => useShortcutsHelp.getState().show(), available: () => useHouseStore.getState().activeView === '2d' },
}

export const isAvailable = (key) => HELP_ACTIONS[key]?.available?.() ?? Boolean(HELP_ACTIONS[key])
