// Wallpaper: a photo put over one face of a wall in the 3D view, in one of two ways (the third way to use a photo, a framed picture, is a
// `pictures` item and has nothing to do with this file):
//   'fill'  one copy stretched over the whole face, corner to corner and floor to top, running on across the wall's doors and windows
//   'tile'  copies repeated like tiles over the whole face, each `size` metres wide (as high as the photo's proportions say)
// A face is one side of a wall, the same sides the paint is put on (utils/wallFaces.js). What is saved:
//   a room's own wall   room.wallPapers = { 'top:inside': paper, 'top:outside': paper, 'left:inside': paper, ... } (wall key, a colon, the face)
//   a wall inside a room   wall.papers = { front: paper, back: paper }
//   a paper                { src, mode: 'fill' | 'tile', size } (`size` is metres and is only used by 'tile', but is always kept so that switching
//                          from Wallpaper to Pattern and back does not lose it); `src` is a photo embedded in the plan, as a picture's is
// A face with a wallpaper is covered by it; its paint colour is not touched and shows again when the wallpaper is taken off. The plan (2D) never shows a
// wallpaper. Neither field is written when there is none, so a plan without wallpaper is saved exactly as it always was.
// Framework-free, for testing.

export const PAPER_MODES = [
  { key: 'fill', label: 'Wallpaper' },
  { key: 'tile', label: 'Pattern' },
]

export const MIN_PAPER_SIZE = 0.2 // metres: the width of one copy of a pattern
export const MAX_PAPER_SIZE = 3
export const DEFAULT_PAPER_SIZE = 0.6

// How many faces of a plan may have a wallpaper. A wallpaper is a whole photo (a 1024 px photo is about 100 to 300 KB as text, see
// utils/imageResize.js and the 0.8 quality it is saved at) kept in every saved copy of the plan: the browser's autosave, the plan file and the saved
// design. Ten of them make about 1 to 3 MB, which still fits next to the plan's pictures in the autosave (a browser keeps about 5 MB) and in a file;
// a link carries none of them (see planLink.js). "Both sides" is two faces.
export const MAX_WALL_PAPERS = 10
export const MAX_PAPER_CHARS = 1_000_000 // the longest photo (as text) one wallpaper may hold: a photo shrunk to 1024 px is far shorter

// only images embedded in the plan itself, never an address the viewer's browser would go and fetch
export const EMBEDDED_IMAGE = /^data:image\/(png|jpe?g|gif|webp);base64,/i

export const BOUNDARY_PAPER_FACES = ['inside', 'outside']
export const INTERIOR_PAPER_FACES = ['front', 'back']

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value)

export const paperKey = (wallKey, face) => `${wallKey}:${face}`

// the faces a choice in the popup covers: one face, or both of the wall's
export const paperFaces = (kind, face) => (face === 'both' ? (kind === 'boundary' ? BOUNDARY_PAPER_FACES : INTERIOR_PAPER_FACES) : [face])

// the wallpaper on a face of a room's own wall ('inside' or 'outside'), or null
export const boundaryPaper = (room, wallKey, face) => room?.wallPapers?.[paperKey(wallKey, face)] ?? null
// the same for a wall drawn inside a room ('front' or 'back')
export const interiorPaper = (wall, face) => wall?.papers?.[face] ?? null

export const clampPaperSize = (size) => (isNumber(size) ? Math.min(MAX_PAPER_SIZE, Math.max(MIN_PAPER_SIZE, size)) : DEFAULT_PAPER_SIZE)

// a wallpaper as it should be kept: null when it is not one (no embedded photo, or one too long), else its photo, a mode we have (else 'fill') and a
// size within limits (else the usual one)
export function cleanPaper(value) {
  if (!isObject(value) || typeof value.src !== 'string' || !EMBEDDED_IMAGE.test(value.src) || value.src.length > MAX_PAPER_CHARS) return null
  return { src: value.src, mode: value.mode === 'tile' ? 'tile' : 'fill', size: clampPaperSize(value.size) }
}

// a room's `wallPapers` as it should be kept: only faces of walls it has ('top:inside'...), only real wallpapers; undefined when none is left
export function cleanBoundaryPapers(value, wallKeys) {
  if (!isObject(value)) return undefined
  const kept = []
  wallKeys.forEach((wall) =>
    BOUNDARY_PAPER_FACES.forEach((face) => {
      const paper = cleanPaper(value[paperKey(wall, face)])
      if (paper) kept.push([paperKey(wall, face), paper])
    })
  )
  return kept.length > 0 ? Object.fromEntries(kept) : undefined
}

// a wall's `papers` ({ front, back }) as it should be kept; undefined when none is left
export function cleanInteriorPapers(value) {
  if (!isObject(value)) return undefined
  const kept = INTERIOR_PAPER_FACES.map((face) => [face, cleanPaper(value[face])]).filter(([, paper]) => paper)
  return kept.length > 0 ? Object.fromEntries(kept) : undefined
}

// how many faces of these rooms have a wallpaper
export const countPapers = (rooms) =>
  rooms.reduce(
    (sum, room) => sum + Object.keys(room.wallPapers ?? {}).length + (room.interiorWalls ?? []).reduce((inner, wall) => inner + Object.keys(wall.papers ?? {}).length, 0),
    0
  )

const without = (map, keys) => {
  const kept = Object.fromEntries(Object.entries(map ?? {}).filter(([key]) => !keys.includes(key)))
  return Object.keys(kept).length > 0 ? kept : undefined
}

// the room with `field` set to `value`, or without the field at all when `value` is empty
function withField(target, field, value) {
  const { [field]: _unused, ...rest } = target // eslint-disable-line no-unused-vars
  return value ? { ...rest, [field]: value } : rest
}

// the wallpapers of a plan, no more than MAX_WALL_PAPERS of them: when a plan comes with more (or a copy of a room takes it over the number), the ones
// in the rooms listed last are left off, a room's own walls before the walls drawn inside it. The rooms as they were when nothing is over.
export function limitPapers(rooms, max = MAX_WALL_PAPERS) {
  if (countPapers(rooms) <= max) return rooms
  let left = max
  const take = (map) => {
    const keys = Object.keys(map ?? {}).slice(0, Math.max(0, left))
    left -= keys.length
    return Object.fromEntries(keys.map((key) => [key, map[key]]))
  }
  return rooms.map((room) => {
    if (!room.wallPapers && !(room.interiorWalls ?? []).some((wall) => wall.papers)) return room
    const own = take(room.wallPapers)
    const next = withField(room, 'wallPapers', Object.keys(own).length > 0 ? own : undefined)
    if (!next.interiorWalls) return next
    return {
      ...next,
      interiorWalls: next.interiorWalls.map((wall) => {
        if (!wall.papers) return wall
        const papers = take(wall.papers)
        return withField(wall, 'papers', Object.keys(papers).length > 0 ? papers : undefined)
      }),
    }
  })
}

// ---- changing the wallpaper of a plan: each takes the rooms and gives { ok, rooms } (the same rooms when ok is false, with the reason: 'limit' when
// a plan would hold more than MAX_WALL_PAPERS, 'none' when there is no such wall or face)

// where a wall is: its room, which kind it is (a wall inside the room is named by its id, a room's own wall by its key), the map its wallpapers are
// kept in and what a face is called in that map
function find(rooms, roomId, wall) {
  const room = rooms.find((r) => r.id === roomId)
  if (!room) return null
  const interior = (room.interiorWalls ?? []).find((w) => w.id === wall)
  return interior
    ? { kind: 'interior', map: interior.papers, name: (face) => face }
    : { kind: 'boundary', map: room.wallPapers, name: (face) => paperKey(wall, face) }
}

const validFaces = (kind, faces) => faces.filter((face) => (kind === 'interior' ? INTERIOR_PAPER_FACES : BOUNDARY_PAPER_FACES).includes(face))

// the rooms with the wall's map of wallpapers made over by `change(map)` (an empty map is no field at all)
function rewrite(rooms, roomId, wall, kind, change) {
  return rooms.map((room) => {
    if (room.id !== roomId) return room
    if (kind === 'boundary') return withField(room, 'wallPapers', change(room.wallPapers))
    return { ...room, interiorWalls: room.interiorWalls.map((w) => (w.id === wall ? withField(w, 'papers', change(w.papers)) : w)) }
  })
}

// puts `paper` ({ src, mode, size }, cleaned first) on these `faces` of a wall, replacing what was there; a null paper takes the wallpaper off them
export function setPaper(rooms, roomId, wall, faces, paper) {
  const found = find(rooms, roomId, wall)
  const wanted = found ? validFaces(found.kind, faces) : []
  const kept = paper === null ? null : cleanPaper(paper)
  if (!found || wanted.length === 0 || (paper !== null && !kept)) return { ok: false, reason: 'none', rooms }
  const names = wanted.map(found.name)
  const had = names.filter((key) => found.map?.[key]).length
  if (kept && countPapers(rooms) - had + names.length > MAX_WALL_PAPERS) return { ok: false, reason: 'limit', rooms }
  if (!kept && had === 0) return { ok: true, rooms } // (nothing to take off: the plan is as it was, and that is no step in undo)
  return { ok: true, rooms: rewrite(rooms, roomId, wall, found.kind, (map) => (kept ? { ...map, ...Object.fromEntries(names.map((key) => [key, kept])) } : without(map, names))) }
}

// changes part of the wallpaper already on these faces (its mode, size or photo); a face with none is left alone
export function patchPaper(rooms, roomId, wall, faces, patch) {
  const found = find(rooms, roomId, wall)
  const names = found ? validFaces(found.kind, faces).map(found.name).filter((key) => found.map?.[key]) : []
  const patched = Object.fromEntries(names.map((key) => [key, cleanPaper({ ...found.map[key], ...patch })]))
  if (names.length === 0 || Object.values(patched).some((paper) => !paper)) return { ok: false, reason: 'none', rooms }
  return { ok: true, rooms: rewrite(rooms, roomId, wall, found.kind, (map) => ({ ...map, ...patched })) }
}
