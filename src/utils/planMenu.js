// The right-click menu on the plan: what it offers for a room, a piece of furniture or a wall, and what each choice does.
// Everything is done through the house store, the same actions the side panel and the keyboard use, so undo, locked rooms and the
// confirmation before deleting behave the same from here. Framework-free for unit testing.
import useHouseStore from '../store/useHouseStore'
import useToastStore from '../store/useToastStore'
import { getDeletionTarget } from './selectionDeletion'
import { deleteTarget } from './deleteSelection'
import { alongWall } from './hoverShapes'
import { slidOffset } from './wallPlan2d'
import { SCALE } from '../constants/floorPlan'

const WALL_NAMES = { top: 'top', bottom: 'bottom', left: 'left', right: 'right', notchV: 'inner side', notchH: 'inner top' }

// What was right-clicked, from the Konva shape under the pointer (the shapes that can be picked out carry a `planKind`) and where the
// pointer was in that shape's own pixels. A wall also gets how far along it the click was, for putting a door or window there.
// -> { kind: 'room', roomId } | { kind: 'furniture', roomId, furnitureId } | { kind: 'wall' | 'interior-wall', roomId, wallKey | wallId, along, lengthPx }
export function menuTargetOf(node, roomId, pointer) {
  const kind = node?.getAttr?.('planKind')
  if (kind === 'furniture') return { kind, roomId, furnitureId: node.getAttr('furnitureId') }
  if (kind === 'wall' || kind === 'interior-wall') {
    const [x1, y1, x2, y2] = node.points()
    const from = { x: x1, y: y1 }
    const to = { x: x2, y: y2 }
    return {
      kind,
      roomId,
      ...(kind === 'wall' ? { wallKey: node.getAttr('wallKey') } : { wallId: node.getAttr('wallId') }),
      along: pointer ? alongWall(from, to, pointer) : Math.hypot(x2 - x1, y2 - y1) / 2,
      lengthPx: Math.hypot(x2 - x1, y2 - y1),
    }
  }
  return { kind: 'room', roomId }
}

// Right-clicking picks the thing, as a click does — except that a room that is already one of several selected keeps the group, so the
// menu can act on all of them.
export function selectForMenu(target) {
  const house = useHouseStore.getState()
  if (target.kind === 'furniture') {
    house.selectRoom(target.roomId) // (the room it stands in, so the side panel shows it, and no other room stays picked)
    house.selectFurniture(target.furnitureId)
  } else if (target.kind === 'interior-wall') {
    house.selectRoom(target.roomId)
    house.selectInteriorWall(target.wallId)
  } else if (target.kind === 'wall') {
    house.selectRoom(target.roomId)
    house.selectBoundaryWall(target.wallKey)
  } else if (!(house.selectedRoomIds.length > 1 && house.selectedRoomIds.includes(target.roomId))) house.selectRoom(target.roomId)
}

// the text field for the room's name in the side panel, once it has appeared for the room just picked
export function focusRoomName() {
  let tries = 0
  const attempt = () => {
    const field = document.querySelector('input[aria-label="Room name"]')
    if (field) {
      field.focus()
      field.select()
    } else if (++tries < 12) requestAnimationFrame(attempt)
  }
  requestAnimationFrame(attempt)
}

const openingIds = (room, kind) => [...(room?.[kind] ?? []), ...(room?.interiorWalls ?? []).flatMap((w) => w[kind] ?? [])].map((o) => o.id)
const findOpening = (room, kind, id) => [...(room?.[kind] ?? []), ...(room?.interiorWalls ?? []).flatMap((w) => w[kind] ?? [])].find((o) => o.id === id)

// puts a door or window on the wall that was clicked, centred on the click (kept wholly on the wall); says so. `wall` is a side's key
// or an interior wall's id. Returns whether it went on.
export function addOpeningAt(target, kind) {
  const house = useHouseStore.getState()
  const wall = target.kind === 'wall' ? target.wallKey : target.wallId
  const before = new Set(openingIds(house.rooms.find((r) => r.id === target.roomId), kind))
  if (kind === 'doors') house.addDoor(target.roomId, wall)
  else house.addWindow(target.roomId, wall)
  const room = useHouseStore.getState().rooms.find((r) => r.id === target.roomId)
  const added = openingIds(room, kind).find((id) => !before.has(id))
  if (!added) return false
  const item = findOpening(room, kind, added)
  const offset = slidOffset(target.lengthPx, item.width * SCALE, target.along)
  if (kind === 'doors') useHouseStore.getState().updateDoor(target.roomId, added, { offset })
  else useHouseStore.getState().updateWindow(target.roomId, added, { offset })
  const where = target.kind === 'wall' ? `the ${WALL_NAMES[target.wallKey] ?? target.wallKey} wall` : 'the inner wall'
  useToastStore.getState().show(`Added ${kind === 'doors' ? 'a door' : 'a window'} to ${where}. Drag its round handle to slide it.`)
  return true
}

const deleteItem = (label, room) => ({
  key: 'delete',
  label,
  keys: 'Backspace',
  danger: true,
  ...(room?.locked ? { disabled: 'Unlock it first' } : null),
  run: () => deleteTarget(useHouseStore.getState(), getDeletionTarget(useHouseStore.getState())),
})

// Flip the room(s) left to right or top to bottom, or copy them mirrored to the right (the store's flipSelection and copySelection, one undo step each;
// the card in the side panel has the rest of the choices). The rooms the menu is for are the ones it acts on, whatever was selected when it opened.
// A flip moves rooms, so it is greyed out for a locked one; a copy leaves them where they are, so it is not.
function copyFlipItems(picked) {
  const act = (run) => () => {
    const house = useHouseStore.getState()
    if (picked.some((r) => !house.selectedRoomIds.includes(r.id))) house.setSelectedRoomIds(picked.map((r) => r.id))
    useToastStore.getState().show(run(useHouseStore.getState()).message)
  }
  const frozen = picked.some((r) => r.locked) ? { disabled: picked.length > 1 ? 'Unlock them first' : 'Unlock it first' } : null
  return [
    { key: 'flip-x', label: 'Flip left-right', ...frozen, run: act((house) => house.flipSelection('selected', 'x')) },
    { key: 'flip-y', label: 'Flip top-bottom', ...frozen, run: act((house) => house.flipSelection('selected', 'y')) },
    { key: 'copy-mirror', label: 'Copy and mirror to the right', run: act((house) => house.copySelection('selected', { direction: 'right', mirror: true })) },
  ]
}

// -> { title, items: [{ key, label, keys?, danger?, disabled?: 'why', run }] }. `editFurniture()` opens the piece's size panel.
export function planMenuItems(target, { editFurniture = () => {} } = {}) {
  const house = useHouseStore.getState()
  const room = house.rooms.find((r) => r.id === target.roomId)
  if (!room) return { title: '', items: [] }

  if (target.kind === 'furniture') {
    const item = (room.furniture ?? []).find((f) => f.id === target.furnitureId)
    if (!item) return { title: '', items: [] }
    return {
      title: item.label,
      items: [
        { key: 'edit', label: 'Size and position…', run: editFurniture },
        { key: 'turn', label: 'Turn a quarter', run: () => useHouseStore.getState().updateFurniture(room.id, item.id, { rotation: (((item.rotation ?? 0) + 90) % 360 + 360) % 360 }) },
        { key: 'duplicate', label: 'Duplicate', keys: 'Ctrl/Cmd + D', run: () => useHouseStore.getState().duplicateFurniture(room.id, item.id) },
        deleteItem(`Delete ${item.label}…`),
      ],
    }
  }

  if (target.kind === 'wall' || target.kind === 'interior-wall') {
    const wallName = target.kind === 'wall' ? `${WALL_NAMES[target.wallKey] ?? target.wallKey} wall` : 'inner wall'
    return {
      title: `${room.name}: ${wallName}`,
      items: [
        { key: 'door', label: 'Add a door here', run: () => addOpeningAt(target, 'doors') },
        { key: 'window', label: 'Add a window here', run: () => addOpeningAt(target, 'windows') },
        ...(target.kind === 'interior-wall' ? [deleteItem('Delete this wall…')] : []),
      ],
    }
  }

  // a room; when it is one of several selected, the menu is for all of them
  const picked = house.selectedRoomIds.length > 1 && house.selectedRoomIds.includes(room.id) ? house.selectedRoomIds.map((id) => house.rooms.find((r) => r.id === id)).filter(Boolean) : [room]
  if (picked.length > 1) {
    const allLocked = picked.every((r) => r.locked)
    return {
      title: `${picked.length} rooms`,
      items: [
        { key: 'lock', label: allLocked ? `Unlock these ${picked.length} rooms` : `Lock these ${picked.length} rooms`, run: () => picked.forEach((r) => useHouseStore.getState().setRoomLocked(r.id, !allLocked)) },
        ...copyFlipItems(picked),
        { ...deleteItem(`Delete these ${picked.length} rooms…`), ...(picked.some((r) => r.locked) ? { disabled: 'Unlock them first' } : null) },
      ],
    }
  }
  return {
    title: room.name,
    items: [
      { key: 'rename', label: 'Rename…', run: focusRoomName },
      { key: 'duplicate', label: 'Duplicate', keys: 'Ctrl/Cmd + D', run: () => useHouseStore.getState().duplicateRoom(room.id) },
      ...copyFlipItems([room]),
      { key: 'lock', label: room.locked ? 'Unlock this room' : 'Lock this room', run: () => useHouseStore.getState().setRoomLocked(room.id, !room.locked) },
      deleteItem('Delete this room…', room),
    ],
  }
}
