// What a room is for, read from its name: the plan keeps no "kind" for a room, only the name it was given ("Bedroom 2", "Co. Toilet 3",
// "Kitchen Dining"). The hints for light and air (daylight.js) and the optional Vastu checks (vastu.js) only speak about rooms they
// recognise. A name that is missing, in another language or just unusual is not recognised and gets no hint at all: it is never guessed.
//
//   'bedroom' | 'living' | 'dining' | 'study' | 'kitchen' | 'pooja' | 'bathroom'  rooms the hints speak about
//   'service' (store, passage, utility, duct…) | 'outdoor' (balcony, deck, terrace…)  recognised, but nothing to say about them
//   null                                                                           not recognised

const WORDS = {
  bathroom: ['toilet', 'bathroom', 'bath', 'wc', 'washroom', 'restroom', 'lavatory', 'lav', 'powder', 'shower'],
  kitchen: ['kitchen', 'kitchenette', 'rasoi'],
  pooja: ['pooja', 'puja', 'prayer', 'mandir', 'temple', 'worship', 'devghar'],
  outdoor: ['balcony', 'deck', 'terrace', 'porch', 'verandah', 'veranda', 'patio', 'garden', 'courtyard', 'sitout', 'lawn', 'yard', 'parking', 'garage', 'carport', 'roof'],
  service: ['store', 'storage', 'storeroom', 'utility', 'wash', 'laundry', 'duct', 'shaft', 'passage', 'corridor', 'hallway', 'lobby', 'foyer', 'stair', 'staircase', 'stairs', 'lift', 'elevator', 'dressing', 'closet', 'wardrobe', 'pantry', 'servant', 'maid', 'entry', 'entrance', 'vestibule', 'landing', 'cellar', 'plant', 'machine'],
  bedroom: ['bedroom', 'bed', 'master', 'guest', 'kid', 'child', 'children', 'nursery', 'suite'],
  dining: ['dining', 'dinner'],
  living: ['living', 'lounge', 'hall', 'drawing', 'sitting', 'family', 'salon', 'parlour', 'parlor'],
  study: ['study', 'office', 'library', 'workroom', 'work'],
}

// checked in this order, so "Master Toilet" is a bathroom, "Kitchen Dining" a kitchen and "Bedroom Balcony" a balcony
const ORDER = ['bathroom', 'kitchen', 'pooja', 'outdoor', 'service', 'bedroom', 'dining', 'living', 'study']

// the words of a name, lower case, with no numbers or marks and one trailing "s" taken off ("Toilets 2" -> toilet)
function wordsOf(name) {
  return String(name ?? '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word))
}

export function roomUseOf(room) {
  const words = wordsOf(room?.name)
  if (words.length === 0) return null
  return ORDER.find((use) => words.some((word) => WORDS[use].includes(word))) ?? null
}

// the rooms the hints speak about for people to live in (light and air), as against the ones that only need to be fresh
export const HABITABLE = ['bedroom', 'living', 'dining', 'study', 'kitchen']

// a bedroom that is called the master bedroom ("Master Bedroom", "master bed room")
export function isMasterBedroom(room) {
  return roomUseOf(room) === 'bedroom' && wordsOf(room.name).includes('master')
}
