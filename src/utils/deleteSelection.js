import useToastStore from '../store/useToastStore'

// Deletes what getDeletionTarget (selectionDeletion.js) found, the same way from the Backspace key and from the right-click menu:
// a locked room is not deleted (it says why), everything else is asked about first. Returns whether anything was deleted.
export function deleteTarget(store, target) {
  if (!target) return false
  // a locked room is not deleted by accident: it has to be unlocked first
  const locked = target.kind === 'rooms' ? target.roomIds.map((id) => store.rooms.find((r) => r.id === id)).find((r) => r?.locked) : null
  if (locked) {
    useToastStore.getState().show(`“${locked.name}” is locked — unlock it to delete it.`)
    return false
  }
  if (!window.confirm(target.message)) return false

  if (target.kind === 'furniture') store.removeFurniture(target.roomId, target.furnitureId)
  else if (target.kind === 'column') store.removeColumn(target.roomId, target.columnId)
  else if (target.kind === 'beam') store.removeBeam(target.roomId, target.beamId)
  else if (target.kind === 'interior-wall') store.removeInteriorWall(target.roomId, target.wallId)
  else if (target.kind === 'boundary-wall') store.toggleWall(target.roomId, target.wallKey)
  else target.roomIds.forEach((id) => store.removeRoom(id))
  return true
}
