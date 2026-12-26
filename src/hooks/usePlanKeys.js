import { useEffect } from 'react'
import useHouseStore from '../store/useHouseStore'
import useGridStore from '../store/useGridStore'
import useToastStore from '../store/useToastStore'
import useShortcutsHelp from '../store/useShortcutsHelp'
import { gridStepMetres } from '../utils/snapGrid'
import { ARROW_DIRECTIONS, planNudge } from '../utils/nudge'
import { neighbourRoom } from '../utils/roomOrder'
import { roomsOnLevel } from '../constants/levels'
import { isDialogOpen, isMenuOpen, isTypingTarget, usesArrowKeys } from '../utils/keyboardTarget'

// The keys of the 2D plan that are not Ctrl/Cmd shortcuts (those are in useEditShortcuts):
//   the arrow keys   move what is selected a little (Shift: more), a room or a piece of furniture; a locked room says why it will not
//   Tab / Shift+Tab  with the plan itself focused, select the next / previous room, until the last one, when Tab carries on as usual
//   G                shows or hides the grid
//   ?                opens the list of shortcuts
// None of it acts while typing in a field, with a dialog or the right-click menu open, or in 3D (where the arrows turn you round).
export default function usePlanKeys() {
  useEffect(() => {
    const pushing = new Set() // arrow keys held down that are moving things: their repeats are one step in undo, however slowly they start

    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target) || isDialogOpen() || isMenuOpen()) return
      const store = useHouseStore.getState()
      if (store.activeView !== '2d') return

      if (e.key in ARROW_DIRECTIONS) {
        if (usesArrowKeys(e.target)) return
        const grid = useGridStore.getState()
        const plan = planNudge(store, e.key, { shift: e.shiftKey, unit: store.unit, gridMetres: grid.on ? gridStepMetres(store.unit, grid.step) : null })
        if (!plan) return
        e.preventDefault() // (the page behind must not scroll)
        if (plan.locked) {
          if (!e.repeat) useToastStore.getState().show(plan.locked) // (said once, not on every repeat of a held key)
          return
        }
        if (plan.same) return
        if (e.repeat && pushing.has(e.key)) store.keepStepOpen()
        pushing.add(e.key)
        if (plan.kind === 'rooms') store.moveRoomsTo(plan.moves)
        else store.updateFurniture(plan.roomId, plan.furnitureId, { x: plan.x, y: plan.y })
      } else if (e.key === 'Tab') {
        // only when the plan itself has the keyboard: Tab is how everything else is reached, so it is never taken from a button
        if (!(e.target instanceof Element) || !e.target.matches('[data-plan]')) return
        const next = neighbourRoom(roomsOnLevel(store.rooms, store.activeLevel), store.selectedRoomIds.length === 1 ? store.selectedRoomIds[0] : null, e.shiftKey)
        if (!next) return // past the last room: on to the next thing on the page
        e.preventDefault()
        store.selectRoom(next.id)
      } else if (e.key === 'g' || e.key === 'G') {
        if (e.shiftKey || e.repeat) return
        e.preventDefault()
        useGridStore.getState().toggleGrid()
      } else if (e.key === '?') {
        e.preventDefault()
        useShortcutsHelp.getState().toggle()
      }
    }
    const onKeyUp = (e) => pushing.delete(e.key)
    const onBlur = () => pushing.clear()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])
}
