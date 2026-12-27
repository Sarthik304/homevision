import { useEffect } from 'react'
import useHouseStore from '../store/useHouseStore'
import useColumnStore from '../store/useColumnStore'
import { getDeletionTarget } from '../utils/selectionDeletion'
import { deleteTarget } from '../utils/deleteSelection'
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
      const target = getDeletionTarget({ ...store, selectedColumnId: useColumnStore.getState().selectedColumnId, selectedBeamId: useColumnStore.getState().selectedBeamId })
      if (!target) return

      e.preventDefault() // some browsers treat Backspace as "go back"
      deleteTarget(store, target)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
