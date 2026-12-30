// A plain room in metres with its four walls on and nothing in it, for tests; `extra` is laid over it.
export const box = (id, name, x, y, width, height, extra = {}) => ({
  id,
  name,
  shape: 'rect',
  x,
  y,
  width,
  height,
  rotation: 0,
  walls: { top: true, bottom: true, left: true, right: true },
  wallColors: {},
  doors: [],
  windows: [],
  pictures: [],
  interiorWalls: [],
  furniture: [],
  ...extra,
})
