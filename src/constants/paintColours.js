// A starter set of everyday paint colour names, each with the colour it paints. These are plain names for common colours ("Warm
// white", "Sage green"): NOT a paint maker's range, and no brand's name or code is used or implied. A real range (a maker's colours with
// their codes, where they can be used) is another entry in PAINT_RANGES with `brand` set and a `code` on each colour; the picker lists
// every range it is given. Until then a person types their own maker's name and code next to the colour (see utils/paintColours.js).
export const PAINT_RANGES = [
  {
    key: 'everyday',
    label: 'Everyday names',
    brand: null, // (no paint maker)
    note: 'Plain names for common colours. They are not a paint maker\u2019s range: type your maker\u2019s name and code under the colour if you have one.',
    colours: [
      // whites and creams
      { name: 'Bright white', hex: '#fafafa' },
      { name: 'Warm white', hex: '#f5f0e6' },
      { name: 'Cream', hex: '#f2e8cf' },
      { name: 'Ivory', hex: '#efe6d2' },
      // beiges and sands
      { name: 'Soft beige', hex: '#e3d5bd' },
      { name: 'Warm beige', hex: '#d8c3a0' },
      { name: 'Sand', hex: '#cdb891' },
      { name: 'Taupe', hex: '#a89a88' },
      // greys
      { name: 'Light grey', hex: '#d9d9d9' },
      { name: 'Dove grey', hex: '#b5b8bb' },
      { name: 'Slate grey', hex: '#6f7780' },
      { name: 'Charcoal', hex: '#3f4348' },
      // blues
      { name: 'Pale blue', hex: '#d6e6f0' },
      { name: 'Sky blue', hex: '#9fc9e6' },
      { name: 'Teal', hex: '#3f8f95' },
      { name: 'Navy', hex: '#27406b' },
      // greens
      { name: 'Mint', hex: '#cfe8d8' },
      { name: 'Sage green', hex: '#a3b59a' },
      { name: 'Olive', hex: '#808b4f' },
      { name: 'Forest green', hex: '#3f6a4a' },
      // yellows and oranges
      { name: 'Butter yellow', hex: '#f4e19a' },
      { name: 'Mustard', hex: '#d6a936' },
      { name: 'Peach', hex: '#f3c9a8' },
      { name: 'Terracotta', hex: '#c4693f' },
      // reds and pinks
      { name: 'Blush pink', hex: '#efd0cf' },
      { name: 'Dusty rose', hex: '#c98f94' },
      { name: 'Brick red', hex: '#a2412f' },
      { name: 'Wine', hex: '#6d2a3a' },
      // purples and browns
      { name: 'Lavender', hex: '#d8cfe6' },
      { name: 'Plum', hex: '#6a4a73' },
      { name: 'Chestnut', hex: '#8a5a3c' },
      { name: 'Espresso', hex: '#4a3428' },
    ],
  },
]

export const PAINT_COLOURS = PAINT_RANGES.flatMap((range) => range.colours.map((colour) => ({ ...colour, range: range.key, brand: range.brand })))
