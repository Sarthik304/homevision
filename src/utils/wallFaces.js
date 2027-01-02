// A room's own wall has one colour, on both of its faces: `wallColors[key]`, else the room's wall colour (there is no separate outside colour).
// A wall has two faces for a wallpaper, though, and a wall drawn inside a room has two sides that are painted on their own:
//   - a wall drawn inside a room has a front and a back, the sides on its right and left as it is drawn from (x1, y1) to (x2, y2) (see sideNames):
//     `frontColor` and `backColor`, else the room's wall colour. A wall painted before the two were told apart has only `color`, which stands
//     for both until one of them is painted.
export const BOUNDARY_FACES = [
  { key: 'inside', label: 'Inside' },
  { key: 'outside', label: 'Outside' },
  { key: 'both', label: 'Both' },
]

export const wallColour = (room, key) => room.wallColors?.[key] ?? room.wallColor

// the same for a wall inside a room
export const frontColour = (room, wall) => wall.frontColor ?? wall.color ?? room.wallColor
export const backColour = (room, wall) => wall.backColor ?? wall.color ?? room.wallColor
export const interiorFaceColour = (room, wall, face) => (face === 'back' ? backColour(room, wall) : frontColour(room, wall))

// What a room's own wall takes to be painted `hex`: the room's field to write.
export const paintBoundary = (room, key, hex) => ({ wallColors: { ...room.wallColors, [key]: hex } })

// What a wall inside a room takes to be painted `hex` on `face` ('front', 'back' or 'both'): the wall's fields to write.
export const paintInterior = (face, hex) => ({
  ...(face !== 'back' && { frontColor: hex }),
  ...(face !== 'front' && { backColor: hex }),
})

// The names of a wall inside a room's two sides as they look on the plan: "Top" and "Bottom" for a wall that runs across, "Left" and "Right"
// for one that runs up and down. The front is the side on the right as the wall is drawn, so a wall drawn the other way round has them swapped.
export function sideNames(wall) {
  const across = Math.abs(wall.x2 - wall.x1) >= Math.abs(wall.y2 - wall.y1)
  const [one, other] = across ? ['Bottom', 'Top'] : ['Right', 'Left']
  const drawnBackwards = across ? wall.x2 < wall.x1 : wall.y2 > wall.y1
  return drawnBackwards ? [other, one] : [one, other]
}

export const interiorFaces = (wall) => {
  const [front, back] = sideNames(wall)
  return [
    { key: 'front', label: front },
    { key: 'back', label: back },
    { key: 'both', label: 'Both' },
  ]
}
