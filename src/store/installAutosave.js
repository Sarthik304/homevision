import useHouseStore from './useHouseStore'
import useDesignsStore from './useDesignsStore'
import { writeAutosave } from '../utils/autosave'

// Saves the house to the browser shortly after each change (and right away when the page is hidden or
// closed, so the last edit isn't lost). Returns a function that stops it. Nothing is saved while you're
// looking at someone else's shared design — that would overwrite your own work with theirs; your own
// layout is still there when you come back.
export default function installAutosave(delay = 500) {
  let timer = null

  const save = () => {
    clearTimeout(timer)
    timer = null
    if (useDesignsStore.getState().sharedDesign) return
    writeAutosave(useHouseStore.getState())
  }

  const unsubscribe = useHouseStore.subscribe((state, previous) => {
    if (state.rooms === previous.rooms && state.unit === previous.unit && state.darkMode === previous.darkMode && state.lightTone === previous.lightTone && state.roomLabels === previous.roomLabels && state.dimensionLines === previous.dimensionLines && state.north === previous.north && state.cutHeight === previous.cutHeight && state.plot === previous.plot && state.brief === previous.brief) return
    clearTimeout(timer)
    timer = setTimeout(save, delay)
  })

  const saveIfPending = () => {
    if (timer) save()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') saveIfPending()
  }
  window.addEventListener('pagehide', saveIfPending)
  document.addEventListener('visibilitychange', onVisibility)

  return () => {
    unsubscribe()
    clearTimeout(timer)
    window.removeEventListener('pagehide', saveIfPending)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}
