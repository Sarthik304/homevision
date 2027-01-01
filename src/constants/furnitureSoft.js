// Two small helpers for writing upholstered pieces (sofas, chairs, stools, a pouf) in metres, on top of the model helpers `m` of
// furnitureFittings.js. A soft part ('pad') bulges outward by its `k` on every face, so a cushion drawn 0.8 m wide is really 0.8 m + 2k
// wide at its fullest: these helpers let a piece be written by how big it LOOKS (its outside), so it never grows past its box.

// a range [a, b] pulled in by `k` at both ends (never past its middle)
const inside = ([a, b], k) => {
  const pull = Math.min(k, (b - a) / 2 - 0.0005)
  return [a + pull, b - pull]
}

export function softKit(m) {
  return {
    // a cushion, arm, back or seat, by its outside: `x`, `y` and `z` are where the puffed surface reaches, in metres. `c` is its colour,
    // `{ mat, r, k, ry }` as for m.pad (the cloth, the rounding of the edges, the puff of the faces, the turn)
    cushion: (x, y, z, c, options = {}) => {
      const k = options.k ?? 0
      return m.pad(inside(x, k), inside(y, k), inside(z, k), c, options)
    },
    // legs that taper towards the floor (a wider top, a slimmer foot): two short round steps each, at the given [x, z] spots, standing
    // on the floor up to `height`. `top` and `foot` are the two diameters in metres.
    legs: (spots, { height = 0.12, top = 0.05, foot = 0.034, c = 'wood' } = {}) =>
      spots.flatMap(([x, z]) => [
        m.cyl([x - foot / 2, x + foot / 2], [0, height * 0.55], [z - foot / 2, z + foot / 2], c),
        m.cyl([x - top / 2, x + top / 2], [height * 0.55, height], [z - top / 2, z + top / 2], c),
      ]),
  }
}
