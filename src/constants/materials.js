// The finishes people ask for by name, each a pattern the 3D view can draw and the colour it is tinted with. These are everyday names for
// common materials ("Light oak", "White marble", "Kota stone"): NOT any maker's catalogue, and no brand's product name or code appears or is
// implied. They are a starting set; a real catalogue would be more entries of the same shape, with a brand and a code on each.
//
// A floor finish is applied to a room as its floor pattern (`floorMaterial`, see constants/floors.js) and floor colour (`floorColor`), and its
// name is written next to that colour (see utils/paintColours.js), so a plan made with one still works as it always did and shows the name.
export const FLOOR_GROUPS = ['Wood', 'Tiles', 'Stone', 'Carpet', 'Outdoor']

export const FLOOR_FINISHES = [
  { key: 'light-oak', name: 'Light oak', group: 'Wood', material: 'wood', colour: '#d9bd8f' },
  { key: 'natural-teak', name: 'Natural teak', group: 'Wood', material: 'wood', colour: '#bd8a55' },
  { key: 'walnut', name: 'Walnut', group: 'Wood', material: 'wood', colour: '#8a5d3e' },
  { key: 'dark-wenge', name: 'Dark wenge', group: 'Wood', material: 'wood', colour: '#5a4032' },
  { key: 'ash-grey', name: 'Ash grey wood', group: 'Wood', material: 'wood', colour: '#b9b3a8' },
  { key: 'white-tiles', name: 'White tiles', group: 'Tiles', material: 'tile', colour: '#f3f2ee' },
  { key: 'beige-tiles', name: 'Beige tiles', group: 'Tiles', material: 'tile', colour: '#dccfb6' },
  { key: 'grey-tiles', name: 'Grey tiles', group: 'Tiles', material: 'tile', colour: '#b9bbbd' },
  { key: 'terracotta-tiles', name: 'Terracotta tiles', group: 'Tiles', material: 'tile', colour: '#c0694a' },
  { key: 'slate-tiles', name: 'Dark slate tiles', group: 'Tiles', material: 'tile', colour: '#5a5f65' },
  { key: 'white-marble', name: 'White marble', group: 'Stone', material: 'marble', colour: '#f4f2ef' },
  { key: 'cream-marble', name: 'Cream marble', group: 'Stone', material: 'marble', colour: '#e8dcc5' },
  { key: 'black-marble', name: 'Black marble', group: 'Stone', material: 'marble', colour: '#4a4a50' },
  { key: 'grey-granite', name: 'Grey granite', group: 'Stone', material: 'granite', colour: '#a3a6aa' },
  { key: 'black-granite', name: 'Black granite', group: 'Stone', material: 'granite', colour: '#4c4f54' },
  { key: 'kota-stone', name: 'Kota stone', group: 'Stone', material: 'kota', colour: '#7f8f7c' },
  { key: 'beige-carpet', name: 'Beige carpet', group: 'Carpet', material: 'carpet', colour: '#d3c6b0' },
  { key: 'grey-carpet', name: 'Grey carpet', group: 'Carpet', material: 'carpet', colour: '#9b9ea3' },
  { key: 'poured-concrete', name: 'Poured concrete', group: 'Outdoor', material: 'concrete', colour: '#bdbcb7' },
  { key: 'natural-flagstone', name: 'Natural flagstone', group: 'Outdoor', material: 'flagstone', colour: '#b5ab9b' },
  { key: 'grey-gravel', name: 'Grey gravel', group: 'Outdoor', material: 'gravel', colour: '#aeaba4' },
  { key: 'green-lawn', name: 'Green lawn', group: 'Outdoor', material: 'grass', colour: '#7ea653' },
]

// the finish that a room's floor is right now, when it is exactly one of the named ones (same pattern, same colour); else undefined
export function floorFinishOf(room) {
  const colour = typeof room?.floorColor === 'string' ? room.floorColor.toLowerCase() : ''
  return FLOOR_FINISHES.find((f) => f.material === (room?.floorMaterial ?? 'plain') && f.colour === colour)
}
