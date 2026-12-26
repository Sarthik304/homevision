import { describe, expect, it } from 'vitest'
import { CUT_SHORT, MAX_PACKED_LENGTH, makePlanLink, packedPlanIn, unpackPlan } from './planLink'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { cleanBrief } from './brief'

const BASE = 'https://homevision.example/'
const packedOf = (url) => packedPlanIn(url)

describe('makePlanLink and unpackPlan', () => {
  it('carries the sample home through a link and back, name and rooms intact', async () => {
    const { url, withoutPictures } = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS }, BASE)
    expect(url.startsWith(`${BASE}#plan=1.`)).toBe(true)
    expect(withoutPictures).toBe(false)
    const plan = await unpackPlan(packedOf(url))
    expect(plan.name).toBe('Our flat')
    expect(plan.rooms).toHaveLength(INITIAL_ROOMS.length)
    expect(plan.rooms.map((r) => [r.name, r.width, r.height])).toEqual(INITIAL_ROOMS.map((r) => [r.name, r.width, r.height]))
  })

  it('carries which way north points, and nothing when it is not set', async () => {
    const north = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, north: 40 }, BASE)
    expect((await unpackPlan(packedOf(north.url))).north).toBe(40)
    const straightUp = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, north: 0 }, BASE)
    expect((await unpackPlan(packedOf(straightUp.url))).north).toBe(0)
    const unset = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS }, BASE)
    expect((await unpackPlan(packedOf(unset.url))).north).toBeNull()
  })

  it('carries the plot, with north and the cut height beside it, and no plot when none is set', async () => {
    const plot = { x: -1.5, y: 0, width: 9.144, height: 12.192 }
    const marked = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, plot }, BASE)
    expect((await unpackPlan(packedOf(marked.url))).plot).toEqual(plot)
    const all = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, north: 40, cutHeight: 0.5, plot }, BASE)
    expect(await unpackPlan(packedOf(all.url))).toMatchObject({ north: 40, cutHeight: 0.5, plot })
    const none = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS }, BASE)
    expect((await unpackPlan(packedOf(none.url))).plot).toBeNull()
  })

  it('carries how far the walls are lowered in 3D, and nothing when they are full height', async () => {
    const cut = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, cutHeight: 1.2 }, BASE)
    expect((await unpackPlan(packedOf(cut.url))).cutHeight).toBe(1.2)
    const both = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, north: 40, cutHeight: 0.5 }, BASE)
    expect(await unpackPlan(packedOf(both.url))).toMatchObject({ north: 40, cutHeight: 0.5 })
    const full = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS }, BASE)
    expect((await unpackPlan(packedOf(full.url))).cutHeight).toBeNull()
  })

  it('carries the brief for the architect, cleaned on the way in, and nothing when there is none', async () => {
    const brief = { adults: 2, bedrooms: 3, mustHave: 'A pooja room', questions: 'Can we add a floor later?' }
    const made = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, brief }, BASE)
    expect(made.withoutBrief).toBe(false)
    expect((await unpackPlan(packedOf(made.url))).brief).toEqual(brief)
    const none = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS }, BASE)
    expect((await unpackPlan(packedOf(none.url))).brief).toBeNull()
    const doctored = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, brief: { mustHave: 'ok\u0007', adults: 'many', other: 'x' } }, BASE)
    expect((await unpackPlan(packedOf(doctored.url))).brief).toEqual({ mustHave: 'ok' })
  })

  it('keeps a full brief inside the length of a link, for the sample home', async () => {
    const full = { adults: 2, children: 2, elders: 1, bedrooms: 3, bathrooms: 3, mustHave: 'ab '.repeat(166), niceToHave: 'cd '.repeat(100), dislikes: 'ef '.repeat(100), budget: 'gh '.repeat(33), style: 'ij '.repeat(100), needs: 'kl '.repeat(100), site: 'mn '.repeat(100), questions: 'op '.repeat(133), notes: 'qr '.repeat(100) }
    const made = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS, brief: cleanBrief(full) }, BASE)
    expect(made.withoutBrief).toBe(false)
    expect(made.url.length).toBeLessThan(MAX_PACKED_LENGTH)
  })

  it('is short enough to send in a message, and uses only characters that survive a chat app', async () => {
    const { url } = await makePlanLink({ name: 'Our flat', rooms: INITIAL_ROOMS }, BASE)
    expect(url.length).toBeLessThan(3000)
    expect(url.slice(BASE.length)).toMatch(/^#plan=[A-Za-z0-9._-]+$/)
  })

  it('keeps names with accents, emoji and quotes', async () => {
    const { url } = await makePlanLink({ name: '  Café "Nîd" 🏠  ', rooms: INITIAL_ROOMS }, BASE)
    expect((await unpackPlan(packedOf(url))).name).toBe('Café "Nîd" 🏠')
  })

  it('shortens a very long name', async () => {
    const { url } = await makePlanLink({ name: 'x'.repeat(300), rooms: INITIAL_ROOMS }, BASE)
    expect((await unpackPlan(packedOf(url))).name).toHaveLength(80)
  })

  it('leaves out the pictures when they are what makes it too long, and says so', async () => {
    const noise = Array.from({ length: 4000 }, () => Math.random().toString(36).slice(2)).join('') // does not squeeze
    const picture = { id: 'p1', wall: 'top', offset: 1, width: 1, height: 1, bottom: 1, src: `data:image/png;base64,${noise}` }
    const rooms = INITIAL_ROOMS.map((room, i) => (i === 0 ? { ...room, pictures: [picture] } : room))
    const made = await makePlanLink({ name: 'With a picture', rooms }, BASE)
    expect(made.withoutPictures).toBe(true)
    expect(made.url.length).toBeLessThan(MAX_PACKED_LENGTH + 100)
    const plan = await unpackPlan(packedOf(made.url))
    expect(plan.rooms[0].pictures ?? []).toEqual([])
    expect(plan.rooms).toHaveLength(rooms.length)
  })

  it('leaves the brief out as a last resort, when it is what makes the link too long, and says so', async () => {
    const noisy = Array.from({ length: 6000 }, () => Math.random().toString(36).slice(2)).join('') // does not squeeze
    const roomsWith = (n) => INITIAL_ROOMS.map((room, i) => (i === 0 ? { ...room, name: noisy.slice(0, n) } : room))
    let n = 0
    while (await makePlanLink({ name: 'Snug', rooms: roomsWith(n + 300) }, BASE)) n += 300 // as long as a plan can be and still fit
    const other = Array.from({ length: 400 }, () => Math.random().toString(36).slice(2)).join('') // (not the same letters as above, or the squeezing finds them again)
    const brief = cleanBrief({ mustHave: other.slice(0, 500), niceToHave: other.slice(500, 800), dislikes: other.slice(800, 1100), style: other.slice(1100, 1400), questions: other.slice(1400, 1800) })
    const made = await makePlanLink({ name: 'Snug', rooms: roomsWith(n), brief }, BASE)
    expect(made.withoutBrief).toBe(true)
    expect(made.url.length).toBeLessThanOrEqual(MAX_PACKED_LENGTH + 100)
    expect((await unpackPlan(packedOf(made.url))).brief).toBeNull()
  })

  it('gives up (null) when the plan is too big for a link even without pictures', async () => {
    const noise = Array.from({ length: 6000 }, () => Math.random().toString(36).slice(2)).join('')
    const rooms = INITIAL_ROOMS.map((room, i) => (i === 0 ? { ...room, name: noise } : room))
    // (a room's name is cut short when the plan is read, but it still goes into the link as typed)
    expect(await makePlanLink({ name: 'Huge', rooms }, BASE)).toBeNull()
  })
})

describe('packedPlanIn', () => {
  it('finds the plan in a link, a bare fragment, or a link with other things in it', () => {
    expect(packedPlanIn('https://a.example/#plan=1.abc_-9')).toBe('1.abc_-9')
    expect(packedPlanIn('#plan=0.xyz')).toBe('0.xyz')
    expect(packedPlanIn('https://a.example/?x=1#plan=1.q')).toBe('1.q')
    expect(packedPlanIn('see this: https://a.example/#plan=1.q ok?')).toBe('1.q')
  })

  it('is null when there is none', () => {
    expect(packedPlanIn('https://a.example/?design=123')).toBeNull()
    expect(packedPlanIn('')).toBeNull()
    expect(packedPlanIn(undefined)).toBeNull()
  })
})

describe('unpackPlan on links that were cut short or made up', () => {
  const failing = async (packed) => {
    try {
      await unpackPlan(packed)
    } catch (error) {
      return error.message
    }
    return null
  }

  it('says the link was cut short for a half-copied one', async () => {
    const { url } = await makePlanLink({ name: 'x', rooms: INITIAL_ROOMS }, BASE)
    const packed = packedOf(url)
    expect(await failing(packed.slice(0, Math.floor(packed.length / 2)))).toBe(CUT_SHORT)
  })

  it('says it for junk, an unknown version and an empty plan', async () => {
    expect(await failing('1.!!!')).toBe(CUT_SHORT)
    expect(await failing('9.abcd')).toBe(CUT_SHORT)
    expect(await failing('')).toBe(CUT_SHORT)
    expect(await failing(`0.${btoa('{"n":"x"}')}`)).toBe(CUT_SHORT) // no rooms at all
    expect(await failing(`0.${btoa('not json')}`)).toBe(CUT_SHORT)
  })

  it('cleans what it opens like any design from outside: a picture that is a web address is dropped', async () => {
    const rooms = [{ ...INITIAL_ROOMS[0], pictures: [{ id: 'p', wall: 'top', offset: 1, width: 1, height: 1, bottom: 1, src: 'https://evil.example/x.png' }] }]
    const json = JSON.stringify({ n: 'x', r: rooms })
    const plan = await unpackPlan(`0.${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`)
    expect(plan.rooms[0].pictures).toEqual([])
  })

  it('does not unpack a bomb: a tiny link that would unpack to a huge plan is refused', async () => {
    const huge = new TextEncoder().encode(JSON.stringify({ n: 'x', r: [], pad: 'a'.repeat(8 * 1024 * 1024) }))
    const squeezed = new Uint8Array(await new Response(new Response(huge).body.pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
    let text = ''
    squeezed.forEach((b) => { text += String.fromCharCode(b) })
    const packed = `1.${btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
    expect(packed.length).toBeLessThan(20000)
    expect(await failing(packed)).toBe(CUT_SHORT)
  })
})
