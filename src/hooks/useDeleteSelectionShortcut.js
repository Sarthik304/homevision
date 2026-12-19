import { useEffect } from 'react'
import useHouseStore from '../store/useHouseStore'
import { getDeletionTarget } from '../utils/selectionDeletion'
import { isDialogOpen, isTypingTarget } from '../utils/keyboardTarget'

// Backspace (or Delete) removes whatever is selected, in the 2D plan or the 3D view, after asking.
export default function useDeleteSelectionShortcut() {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Backspace' && e.key !== 'Delete') return
      // a held key would stack confirmation prompts; modified Backspace is the OS's (e.g. delete line)
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      if (isDialogOpen()) return

      const store = useHouseStore.getState()
      const target = getDeletionTarget(store)
      if (!target) return

      e.preventDefault() // some browsers treat Backspace as "go back"
      if (!window.confirm(target.message)) return

      if (target.kind === 'furniture') store.removeFurniture(target.roomId, target.furnitureId)
      else if (target.kind === 'interior-wall') store.removeInteriorWall(target.roomId, target.wallId)
      else if (target.kind === 'boundary-wall') store.toggleWall(target.roomId, target.wallKey)
      else target.roomIds.forEach((id) => store.removeRoom(id))
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
