// The outline of what a set of polygons cover together, as closed loops. A plan's walls are many boxes that touch (the
// two halves of a shared wall, the pieces either side of a door, a wall and the interior wall that ends in it): drawn one
// by one, every box would leave its own edges inside the masonry. Joined, what is left is the wall's real outline, with
// a loop round each room's inner face and one round the house, and a gap wherever a door or window opens.
//
// How: the points are put on a fine grid (so "the same point" is exact), every edge is cut where another edge crosses it or
// another corner lies on it, and each little piece is then kept only if it is on the edge of what is covered: not inside
// another polygon, and not between two polygons that meet along it. The pieces are chained into loops and straight runs
// are made one segment. Framework-free, for testing.

const GRID = 1e-5 // metres: every point is moved to the nearest of these (a hundredth of a millimetre)

// signed 2 x area of a polygon of [x, y] points (positive when it runs anticlockwise with y up)
const twiceArea = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length]
  return sum + (x * ny - nx * y)
}, 0)

// cross product of (a -> b) and (a -> p): zero when p is on the line through a and b
const side = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax)

const keyOf = (x, y) => `${x},${y}`

// the pieces of every edge once it is cut at each other edge's crossing and at each corner that lies on it
function cutEdges(edges) {
  const order = edges.map((_, i) => i).sort((a, b) => edges[a].minX - edges[b].minX)
  const cuts = edges.map(() => new Map()) // edge -> (point key -> { x, y, along })
  const addCut = (index, x, y) => {
    const e = edges[index]
    if ((x === e.ax && y === e.ay) || (x === e.bx && y === e.by)) return
    cuts[index].set(keyOf(x, y), { x, y, along: (x - e.ax) * (e.bx - e.ax) + (y - e.ay) * (e.by - e.ay) })
  }
  const lies = (e, x, y) => side(e.ax, e.ay, e.bx, e.by, x, y) === 0 && x >= e.minX && x <= e.maxX && y >= e.minY && y <= e.maxY

  order.forEach((i, at) => {
    const e = edges[i]
    for (let k = at + 1; k < order.length; k++) {
      const j = order[k]
      const f = edges[j]
      if (f.minX > e.maxX) break
      if (f.minY > e.maxY || f.maxY < e.minY) continue
      // a corner of one lying on the other (a T-junction, or edges that run along each other)
      ;[[f.ax, f.ay], [f.bx, f.by]].forEach(([x, y]) => lies(e, x, y) && addCut(i, x, y))
      ;[[e.ax, e.ay], [e.bx, e.by]].forEach(([x, y]) => lies(f, x, y) && addCut(j, x, y))
      // a crossing in the middle of both
      const d1 = side(e.ax, e.ay, e.bx, e.by, f.ax, f.ay)
      const d2 = side(e.ax, e.ay, e.bx, e.by, f.bx, f.by)
      const d3 = side(f.ax, f.ay, f.bx, f.by, e.ax, e.ay)
      const d4 = side(f.ax, f.ay, f.bx, f.by, e.bx, e.by)
      if (d1 !== 0 && d2 !== 0 && d3 !== 0 && d4 !== 0 && d1 > 0 !== d2 > 0 && d3 > 0 !== d4 > 0) {
        const t = d3 / (d3 - d4)
        const x = Math.round(e.ax + (e.bx - e.ax) * t)
        const y = Math.round(e.ay + (e.by - e.ay) * t)
        addCut(i, x, y)
        addCut(j, x, y)
      }
    }
  })

  let changed = false
  const pieces = edges.flatMap((e, i) => {
    if (cuts[i].size === 0) return [e]
    changed = true
    const stops = [...cuts[i].values()].sort((a, b) => a.along - b.along)
    const points = [{ x: e.ax, y: e.ay }, ...stops, { x: e.bx, y: e.by }]
    return points.slice(1).map((p, n) => withBox({ ax: points[n].x, ay: points[n].y, bx: p.x, by: p.y, poly: e.poly }))
  })
  return { pieces: pieces.filter((e) => e.ax !== e.bx || e.ay !== e.by), changed }
}

const withBox = (e) => ({ ...e, minX: Math.min(e.ax, e.bx), maxX: Math.max(e.ax, e.bx), minY: Math.min(e.ay, e.by), maxY: Math.max(e.ay, e.by) })

// is (x, y) strictly inside the polygon (its points are given doubled, so the middle of a segment is a whole number)
function inside(points, x, y) {
  let isIn = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [px, py] = points[i]
    const [qx, qy] = points[j]
    if (py > y !== qy > y && x < ((qx - px) * (y - py)) / (qy - py) + px) isIn = !isIn
  }
  return isIn
}

// -> [{ points: [[x, y], …], closed }]: the loops round what `polygons` ([[[x, y], …], …], any way round) cover, in the same
// units as they were given in. A loop that runs the way the polygons do has them on its left (a hole in the middle goes the
// other way round).
export function mergedOutlines(polygons) {
  const everyPoint = polygons.flat().filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
  if (everyPoint.length === 0) return []
  const originX = Math.min(...everyPoint.map((p) => p[0]))
  const originY = Math.min(...everyPoint.map((p) => p[1]))

  // each polygon on the grid, with repeated points dropped, anticlockwise, with nothing in it that has no area
  const shapes = polygons
    .map((polygon) => {
      const grid = polygon
        .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
        .map(([x, y]) => [Math.round((x - originX) / GRID), Math.round((y - originY) / GRID)])
        .filter(([x, y], i, all) => i === 0 || x !== all[i - 1][0] || y !== all[i - 1][1])
      while (grid.length > 1 && grid[0][0] === grid[grid.length - 1][0] && grid[0][1] === grid[grid.length - 1][1]) grid.pop()
      return grid
    })
    .filter((grid) => grid.length >= 3 && twiceArea(grid) !== 0)
    .map((grid) => (twiceArea(grid) > 0 ? grid : grid.reverse()))
  if (shapes.length === 0) return []

  let pieces = shapes.flatMap((grid, poly) =>
    grid.map(([ax, ay], i) => {
      const [bx, by] = grid[(i + 1) % grid.length]
      return withBox({ ax, ay, bx, by, poly })
    })
  )
  for (let pass = 0; pass < 3; pass++) {
    const cut = cutEdges(pieces)
    pieces = cut.pieces
    if (!cut.changed) break
  }

  // the same stretch from several polygons is one place, with the polygons that run along it either way
  const stretches = new Map()
  pieces.forEach((e) => {
    const forward = e.ax < e.bx || (e.ax === e.bx && e.ay < e.by)
    const [a, b] = forward ? [[e.ax, e.ay], [e.bx, e.by]] : [[e.bx, e.by], [e.ax, e.ay]]
    const key = `${keyOf(...a)}|${keyOf(...b)}`
    if (!stretches.has(key)) stretches.set(key, { a, b, forward: new Set(), backward: new Set() })
    stretches.get(key)[forward ? 'forward' : 'backward'].add(e.poly)
  })

  const doubled = shapes.map((grid) => grid.map(([x, y]) => [x * 2, y * 2]))
  const boxes = shapes.map((grid) => ({
    minX: Math.min(...grid.map((p) => p[0])) * 2,
    maxX: Math.max(...grid.map((p) => p[0])) * 2,
    minY: Math.min(...grid.map((p) => p[1])) * 2,
    maxY: Math.max(...grid.map((p) => p[1])) * 2,
  }))

  const kept = []
  stretches.forEach(({ a, b, forward, backward }) => {
    const mx = a[0] + b[0]
    const my = a[1] + b[1]
    const along = new Set([...forward, ...backward])
    for (let poly = 0; poly < shapes.length; poly++) {
      const box = boxes[poly]
      if (along.has(poly) || mx < box.minX || mx > box.maxX || my < box.minY || my > box.maxY) continue
      if (inside(doubled[poly], mx, my)) return // in the middle of something else: not an edge of the whole
    }
    if ((forward.size > 0) === (backward.size > 0)) return // covered on both sides (or on neither): inside the whole
    kept.push(forward.size > 0 ? [a, b] : [b, a]) // runs with the covered side on its left
  })

  // chain the pieces into loops
  const from = new Map()
  kept.forEach((segment, i) => {
    const key = keyOf(...segment[0])
    if (!from.has(key)) from.set(key, [])
    from.get(key).push(i)
  })
  const used = new Set()
  const loops = []
  kept.forEach((first, start) => {
    if (used.has(start)) return
    const chain = [first[0]]
    let current = start
    let closed = false
    for (;;) {
      used.add(current)
      const end = kept[current][1]
      chain.push(end)
      if (end[0] === first[0][0] && end[1] === first[0][1]) {
        closed = true
        chain.pop()
        break
      }
      const next = (from.get(keyOf(...end)) ?? []).find((i) => !used.has(i))
      if (next === undefined) break
      current = next
    }
    loops.push({ points: straightened(chain, closed), closed })
  })

  return loops
    .filter((loop) => loop.points.length >= (loop.closed ? 3 : 2))
    .map((loop) => ({ points: loop.points.map(([x, y]) => [originX + x * GRID, originY + y * GRID]), closed: loop.closed }))
}

// the points with every one that lies on a straight run between its neighbours left out
function straightened(points, closed) {
  let list = points
  for (;;) {
    // (taking out several at once is fine: a run of points on one line is left with its two ends)
    const keep = list.filter(([x, y], i) => {
      if (!closed && (i === 0 || i === list.length - 1)) return true
      const [px, py] = list[(i + list.length - 1) % list.length]
      const [nx, ny] = list[(i + 1) % list.length]
      return !(side(px, py, nx, ny, x, y) === 0 && (x - px) * (nx - x) + (y - py) * (ny - y) > 0)
    })
    if (keep.length === list.length || keep.length < (closed ? 3 : 2)) return list
    list = keep
  }
}
