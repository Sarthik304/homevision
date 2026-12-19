import { useEffect } from 'react'
import useHouseStore from '../store/useHouseStore'
import { isDialogOpen, isTypingTarget } from '../utils/keyboardTarget'

// Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z (or Ctrl+Y) redoes, Ctrl/Cmd+D duplicates the selected room.
export default function useEditShortcuts() {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return
      if (isTypingTarget(e.target) || isDialogOpen()) return

      const key = e.key.toLowerCase()
      const store = useHouseStore.getState()
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault()
        store.undo()
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault()
        store.redo()
      } else if (key === 'd' && !e.shiftKey && !e.repeat) {
        e.preventDefault() // the browser's own Ctrl+D is "bookmark this page"
        if (store.selectedRoomId != null) store.duplicateRoom(store.selectedRoomId)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
