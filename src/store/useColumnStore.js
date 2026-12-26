import { create } from 'zustand'
import useHouseStore from './useHouseStore'

// Which column is picked (in the plan or in the side panel). It is kept apart from the house store's own picks (a room, a wall, a piece of
// furniture) so those need no change, but it follows them: picking anything else, or another room, or nothing, lets go of the column.
// A pick whose column is no longer there (deleted, or the room changed) is ignored by whoever reads it.
const useColumnStore = create((set) => ({
  selectedColumnId: null,
  selectColumn: (id) => set({ selectedColumnId: id ?? null }),
}))

useHouseStore.subscribe((state, previous) => {
  const moved =
    state.selectedRoomId !== previous.selectedRoomId ||
    state.selectedInteriorWallId !== previous.selectedInteriorWallId ||
    state.selectedBoundaryWallKey !== previous.selectedBoundaryWallKey ||
    state.selectedFurnitureId !== previous.selectedFurnitureId
  if (moved && useColumnStore.getState().selectedColumnId !== null) useColumnStore.setState({ selectedColumnId: null })
})

export default useColumnStore
