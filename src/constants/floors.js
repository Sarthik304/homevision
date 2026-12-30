// The floor finishes a room can have. `plain` is the flat colour rooms have always had; the others
// are drawn as a pattern (see utils/floorTextures.js) tinted by the room's floor colour. (The named finishes people pick from, like
// "Light oak" or "White marble", are a pattern and a colour: see constants/materials.js.) The last four are for outdoors as well as in (an open area used as
// a patio, terrace or garden): they are drawn bigger and in a little colour, and cover 2 to 3 m before they repeat.
//   key        what is saved on the room
//   label      what people read in the Floor finish list
//   roughness  how shiny
//   listAs     (some) what the shopping list and the cost estimate call it, where "<label> floor" would read badly ("Lawn floor")
export const FLOOR_MATERIALS = [
  { key: 'plain', label: 'Plain', roughness: 0.95 },
  { key: 'wood', label: 'Wood planks', roughness: 0.6 },
  { key: 'tile', label: 'Tiles', roughness: 0.3 },
  { key: 'carpet', label: 'Carpet', roughness: 1 },
  { key: 'marble', label: 'Marble', roughness: 0.2 },
  { key: 'granite', label: 'Granite', roughness: 0.35 },
  { key: 'kota', label: 'Kota stone', roughness: 0.55 },
  { key: 'concrete', label: 'Concrete', roughness: 0.9 },
  { key: 'flagstone', label: 'Flagstone paving', roughness: 0.8, listAs: 'Flagstone paving' },
  { key: 'gravel', label: 'Gravel', roughness: 1, listAs: 'Gravel surface' },
  { key: 'grass', label: 'Lawn', roughness: 1, listAs: 'Lawn' },
]

export const FLOOR_MATERIAL_KEYS = FLOOR_MATERIALS.map((m) => m.key)

export const floorRoughness = (key) => FLOOR_MATERIALS.find((m) => m.key === key)?.roughness ?? FLOOR_MATERIALS[0].roughness

// what a floor of this material is called in the shopping list and the cost estimate: "Wood planks floor", "Flagstone paving", "Lawn"
export const floorItemName = (material) => material.listAs ?? `${material.label} floor`
