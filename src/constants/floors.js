// The floor finishes a room can have. `plain` is the flat colour rooms have always had; the others
// are drawn as a pattern (see utils/floorTextures.js) tinted by the room's floor colour. (The named finishes people pick from, like
// "Light oak" or "White marble", are a pattern and a colour: see constants/materials.js.)
export const FLOOR_MATERIALS = [
  { key: 'plain', label: 'Plain', roughness: 0.95 },
  { key: 'wood', label: 'Wood planks', roughness: 0.6 },
  { key: 'tile', label: 'Tiles', roughness: 0.3 },
  { key: 'carpet', label: 'Carpet', roughness: 1 },
  { key: 'marble', label: 'Marble', roughness: 0.2 },
  { key: 'granite', label: 'Granite', roughness: 0.35 },
  { key: 'kota', label: 'Kota stone', roughness: 0.55 },
]

export const FLOOR_MATERIAL_KEYS = FLOOR_MATERIALS.map((m) => m.key)

export const floorRoughness = (key) => FLOOR_MATERIALS.find((m) => m.key === key)?.roughness ?? FLOOR_MATERIALS[0].roughness
