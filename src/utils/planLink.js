// A plan carried in its own link: https://…/#plan=1.<the plan, packed>. Nothing is stored anywhere (so no account, no
// server and nothing to switch off), and because the packed plan sits after the "#" the browser never even sends it
// to the site. The plan is the rooms as JSON, squeezed with the browser's own deflate (CompressionStream) and written
// in URL-safe base64; "1." says it is squeezed, "0." (for a browser that cannot) says it is plain JSON.
import { sanitizeRooms } from './sanitizeRooms'
import { repairSharedOpenings } from './sharedOpenings'
import { cleanNorth } from './planKey'
import { cleanCutHeight } from './cutaway'
import { cleanPlot } from './plot'
import { cleanBrief } from './brief'

const MARKER = /[#&]plan=([A-Za-z0-9._-]+)/
export const MAX_PACKED_LENGTH = 20000 // characters: past this a link is too long to travel by message or QR code
const MAX_UNPACKED_BYTES = 4 * 1024 * 1024 // a plan is far smaller; a doctored link must not be able to fill the memory
const MAX_NAME_LENGTH = 80

export const CUT_SHORT = "This link couldn't be opened — it may have been cut short when it was sent. Ask for it again."
export const TOO_OLD = 'This browser is too old to open this link — update it, or open the link in Chrome.'

const squeezable = () => typeof CompressionStream === 'function' && typeof Response === 'function'

function toBase64Url(bytes) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text) {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=')
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
}

async function readAll(stream, limit) {
  const reader = stream.getReader()
  const chunks = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > limit) {
      reader.cancel()
      throw new Error('too long')
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let at = 0
  chunks.forEach((chunk) => {
    bytes.set(chunk, at)
    at += chunk.length
  })
  return bytes
}

const through = (bytes, transform, limit) => readAll(new Response(bytes).body.pipeThrough(transform), limit)

// a plan's wall pictures and wallpapers are whole images: when they are what makes a link too long, the link goes without them
function withoutPictures(rooms) {
  return rooms.map((room) => {
    const { wallPapers: _papers, ...rest } = room // eslint-disable-line no-unused-vars
    return {
      ...rest,
      pictures: [],
      ...(room.interiorWalls ? { interiorWalls: room.interiorWalls.map(({ papers: _wallpapers, ...wall }) => ({ ...wall, pictures: [] })) } : {}), // eslint-disable-line no-unused-vars
    }
  })
}

async function pack(name, rooms, north, cutHeight, plot, brief) {
  const set = (value) => value !== null && value !== undefined
  const bytes = new TextEncoder().encode(JSON.stringify({ n: name, r: rooms, ...(set(north) ? { o: north } : {}), ...(set(cutHeight) ? { c: cutHeight } : {}), ...(set(plot) ? { p: plot } : {}), ...(set(brief) ? { b: brief } : {}) }))
  return squeezable() ? `1.${toBase64Url(await through(bytes, new CompressionStream('deflate-raw'), MAX_UNPACKED_BYTES))}` : `0.${toBase64Url(bytes)}`
}

// -> { url, withoutPictures, withoutBrief } for the plan, or null when it is too big for a link even without its pictures and brief.
// `base` is the address of the app (the page, without any "#…").
export async function makePlanLink({ name, rooms, north = null, cutHeight = null, plot = null, brief = null }, base) {
  const title = name.trim().slice(0, MAX_NAME_LENGTH)
  let packed = await pack(title, rooms, north, cutHeight, plot, brief)
  let dropped = false
  let briefDropped = false
  if (packed.length > MAX_PACKED_LENGTH) {
    packed = await pack(title, withoutPictures(rooms), north, cutHeight, plot, brief)
    dropped = true
  }
  if (packed.length > MAX_PACKED_LENGTH && brief) {
    packed = await pack(title, withoutPictures(rooms), north, cutHeight, plot, null) // (the brief is short, so it goes last)
    briefDropped = true
  }
  if (packed.length > MAX_PACKED_LENGTH) return null
  return { url: `${base}#plan=${packed}`, withoutPictures: dropped, withoutBrief: briefDropped }
}

// the packed plan inside a link, an address or a bare "#plan=…" (null when there is none)
export function packedPlanIn(text) {
  return MARKER.exec(text ?? '')?.[1] ?? null
}

// -> { name, rooms, north, cutHeight, plot, brief } with the rooms checked like any design that comes from outside; throws an Error whose message
// says, in plain words, why it cannot be opened
export async function unpackPlan(packed) {
  let json
  try {
    const kind = packed.slice(0, 2)
    const bytes = fromBase64Url(packed.slice(2))
    if (kind === '0.') json = new TextDecoder().decode(bytes)
    else if (kind === '1.') {
      if (typeof DecompressionStream !== 'function' || typeof Response !== 'function') throw new Error(TOO_OLD)
      json = new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw'), MAX_UNPACKED_BYTES))
    } else throw new Error(CUT_SHORT)
  } catch (error) {
    throw new Error(error.message === TOO_OLD ? TOO_OLD : CUT_SHORT)
  }
  let plan
  try {
    plan = JSON.parse(json)
  } catch {
    throw new Error(CUT_SHORT)
  }
  const rooms = repairSharedOpenings(sanitizeRooms(plan?.r))
  if (!rooms) throw new Error(CUT_SHORT)
  const name = typeof plan.n === 'string' ? plan.n.trim().slice(0, MAX_NAME_LENGTH) : ''
  return { name: name || 'Shared plan', rooms, north: cleanNorth(plan.o), cutHeight: cleanCutHeight(plan.c), plot: cleanPlot(plan.p), brief: cleanBrief(plan.b) }
}
