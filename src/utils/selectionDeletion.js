// What pressing Backspace should delete, given the current selection (framework-free, unit-testable).
// Selections can stack — picking furniture or a wall leaves its room selected too — so the most
// specific thing wins: furniture, then an interior wall, then a room's own wall, then the room(s).

import { boundaryWallPhrase, deleteRoomsQuestion, interiorWallPhrase, isBoundaryLoadBearing, isInteriorLoadBearing } from './structure'

const WALL_NAMES = { top: 'top', bottom: 'bottom', left: 'left', right: 'right', notchV: 'inner side', notchH: 'inner top' }

// -> { kind, message, ... } describing the deletion and the confirmation to show, or null if nothing is selected
export function getDeletionTarget(state) {
  const { rooms, selectedRoomId, selectedRoomIds, selectedInteriorWallId, selectedBoundaryWallKey, selectedFurnitureId, selectedColumnId = null, selectedBeamId = null } = state

  if (selectedBeamId) {
    const room = rooms.find((r) => (r.beams ?? []).some((b) => b.id === selectedBeamId))
    if (room) return { kind: 'beam', roomId: room.id, beamId: selectedBeamId, message: `Delete this beam from "${room.name}"? This can't be undone.` }
  }

  if (selectedColumnId) {
    const room = rooms.find((r) => (r.columns ?? []).some((c) => c.id === selectedColumnId))
    if (room) return { kind: 'column', roomId: room.id, columnId: selectedColumnId, message: `Delete this column from "${room.name}"? This can't be undone.` }
  }

  if (selectedFurnitureId) {
    const room = rooms.find((r) => (r.furniture ?? []).some((f) => f.id === selectedFurnitureId))
    const item = room?.furniture.find((f) => f.id === selectedFurnitureId)
    if (item) {
      return { kind: 'furniture', roomId: room.id, furnitureId: item.id, message: `Delete "${item.label}"? This can't be undone.` }
    }
  }

  if (selectedInteriorWallId) {
    const room = rooms.find((r) => (r.interiorWalls ?? []).some((w) => w.id === selectedInteriorWallId))
    const wall = room?.interiorWalls.find((w) => w.id === selectedInteriorWallId)
    if (room) {
      return {
        kind: 'interior-wall',
        roomId: room.id,
        wallId: selectedInteriorWallId,
        message: isInteriorLoadBearing(wall)
          ? `This wall is marked load-bearing (${interiorWallPhrase(room, wall)}). Delete it anyway? Its doors, windows and pictures go with it.`
          : `Delete this interior wall from "${room.name}"? Its doors, windows and pictures go with it.`,
      }
    }
  }

  if (selectedBoundaryWallKey && selectedRoomId) {
    const room = rooms.find((r) => r.id === selectedRoomId)
    if (room?.walls?.[selectedBoundaryWallKey]) {
      const name = WALL_NAMES[selectedBoundaryWallKey] ?? selectedBoundaryWallKey
      return {
        kind: 'boundary-wall',
        roomId: room.id,
        wallKey: selectedBoundaryWallKey,
        message: isBoundaryLoadBearing(room, selectedBoundaryWallKey)
          ? `This wall is marked load-bearing (${boundaryWallPhrase(room, selectedBoundaryWallKey)}). Remove it anyway? Its doors and windows go with it.`
          : `Remove the ${name} wall of "${room.name}"? Its doors and windows go with it.`,
      }
    }
  }

  const ids = selectedRoomIds.length > 0 ? selectedRoomIds : selectedRoomId ? [selectedRoomId] : []
  const picked = ids.map((id) => rooms.find((r) => r.id === id)).filter(Boolean)
  if (picked.length === 1) {
    return { kind: 'rooms', roomIds: [picked[0].id], message: deleteRoomsQuestion(picked) || `Delete "${picked[0].name}"? This can't be undone.` }
  }
  if (picked.length > 1) {
    return { kind: 'rooms', roomIds: picked.map((r) => r.id), message: deleteRoomsQuestion(picked) || `Delete these ${picked.length} rooms? This can't be undone.` }
  }

  return null
}
