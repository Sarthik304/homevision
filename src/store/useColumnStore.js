import { create } from 'zustand'
import useHouseStore from './useHouseStore'

// Which column or beam is picked (in the plan or in the side panel; one of the two at a time). It is kept apart from the house store's own picks (a
// room, a wall, a piece of furniture) so those need no change, but it follows them: picking anything else, or another room, or nothing, lets go of
// the column or beam. A pick whose column or beam is no longer there (deleted, or the room changed) is ignored by whoever reads it.
const useColumnStore = create((set) => ({
  selectedColumnId: null,
  selectedBeamId: null,
  selectColumn: (id) => set({ selectedColumnId: id ?? null, ...(id ? { selectedBeamId: null } : {}) }),
  selectBeam: (id) => set({ selectedBeamId: id ?? null, ...(id ? { selectedColumnId: null } : {}) }),
}))

useHouseStore.subscribe((state, previous) => {
  const moved =
    state.selectedRoomId !== previous.selectedRoomId ||
    state.selectedInteriorWallId !== previous.selectedInteriorWallId ||
    state.selectedBoundaryWallKey !== previous.selectedBoundaryWallKey ||
    state.selectedFurnitureId !== previous.selectedFurnitureId
  const { selectedColumnId, selectedBeamId } = useColumnStore.getState()
  if (moved && (selectedColumnId !== null || selectedBeamId !== null)) useColumnStore.setState({ selectedColumnId: null, selectedBeamId: null })
})

export default useColumnStore
