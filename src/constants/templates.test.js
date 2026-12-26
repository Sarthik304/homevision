import { describe, expect, it } from 'vitest'
import { TEMPLATES, TEMPLATE_CARDS, buildTemplate, templatePlot } from './templates'
import { sanitizeRooms } from '../utils/sanitizeRooms'
import { METERS_PER_FOOT } from '../utils/units'

const ft = (metres) => metres / METERS_PER_FOOT
const near = (a, b) => Math.abs(a - b) < 1e-6

// a built room's rectangle in feet on the plan
const rectOf = (room) => ({ x1: ft(room.x), y1: ft(room.y), x2: ft(room.x + room.width), y2: ft(room.y + room.height) })

// where an opening spans along its wall, in feet from the wall's start
function span(room, item) {
  const length = ft(item.wall === 'top' || item.wall === 'bottom' ? room.width : room.height)
  const half = ft(item.width) / 2
  return { from: item.offset * length - half, to: item.offset * length + half, length }
}

describe.each(TEMPLATES)('the $title template', (template) => {
  const rects = Object.entries(template.rooms)
  const [plotW, plotH] = template.plot

  it('tiles its plot exactly with its rooms, none over another', () => {
    const area = rects.reduce((sum, [, [x1, y1, x2, y2]]) => sum + (x2 - x1) * (y2 - y1), 0)
    expect(area).toBe(plotW * plotH)
    rects.forEach(([name, [x1, y1, x2, y2]]) => {
      expect(x1 >= 0 && y1 >= 0 && x2 <= plotW && y2 <= plotH && x2 > x1 && y2 > y1, name).toBe(true)
    })
    rects.forEach(([a, [ax1, ay1, ax2, ay2]], i) =>
      rects.slice(i + 1).forEach(([b, [bx1, by1, bx2, by2]]) => {
        expect(ax1 < bx2 && bx1 < ax2 && ay1 < by2 && by1 < ay2, `${a} and ${b} overlap`).toBe(false)
      }))
  })

  it('has as many bedrooms as its name says', () => {
    expect(rects.filter(([name]) => /^Bedroom/.test(name))).toHaveLength(template.bhk)
  })

  it('builds fresh rooms each time, in metres, with the room count and plot size the card shows', () => {
    const first = buildTemplate(template.key)
    const second = buildTemplate(template.key)
    const card = TEMPLATE_CARDS.find((c) => c.key === template.key)
    expect(first).toHaveLength(card.roomCount)
    expect(first.map((r) => r.name)).toEqual(rects.map(([name]) => name))
    const ids = (rooms) => rooms.flatMap((r) => [r.id, ...r.doors.map((d) => d.id), ...r.windows.map((w) => w.id), ...r.furniture.map((f) => f.id)])
    expect(new Set(ids(first)).size).toBe(new Set(ids(first).filter((id, i, all) => all.indexOf(id) === i)).size) // (a shared doorway's id appears in both rooms)
    expect(ids(first).filter((id) => ids(second).includes(id))).toEqual([]) // nothing carried over from the last time
    const width = Math.max(...first.map((r) => r.x + r.width))
    expect(near(width, plotW * METERS_PER_FOOT)).toBe(true)
    expect(near(Math.max(...first.map((r) => r.y + r.height)), plotH * METERS_PER_FOOT)).toBe(true)
  })

  it('gives each shared doorway to both of the rooms it joins, lined up, and the way in to one', () => {
    const rooms = buildTemplate(template.key)
    const listed = {}
    rooms.forEach((r) => r.doors.forEach((d) => (listed[d.id] = [...(listed[d.id] ?? []), { room: r, door: d }])))
    const counts = Object.values(listed).map((l) => l.length).sort()
    expect(counts.filter((n) => n === 1)).toHaveLength(1) // the entrance
    expect(counts.filter((n) => n === 2)).toHaveLength(template.doors.length)
    Object.values(listed)
      .filter((l) => l.length === 2)
      .forEach(([a, b]) => {
        // the two halves are at the same place on the plan, on walls that face each other
        const where = (side) => {
          const r = rectOf(side.room)
          const horizontal = side.door.wall === 'top' || side.door.wall === 'bottom'
          return horizontal ? r.x1 + side.door.offset * (r.x2 - r.x1) : r.y1 + side.door.offset * (r.y2 - r.y1)
        }
        expect(near(where(a), where(b))).toBe(true)
        expect(a.door.width).toBe(b.door.width)
        expect(a.door.preset).toBe(b.door.preset)
        expect({ top: 'bottom', bottom: 'top', left: 'right', right: 'left' }[a.door.wall]).toBe(b.door.wall)
      })
  })

  it('keeps every door and window wholly on its wall, and none over another', () => {
    const rooms = buildTemplate(template.key)
    rooms.forEach((r) => {
      const all = [...r.doors, ...r.windows]
      all.forEach((item) => {
        const { from, to, length } = span(r, item)
        expect(from >= -1e-9 && to <= length + 1e-9, `${r.name} ${item.wall} ${item.id}`).toBe(true)
      })
      all.forEach((a, i) =>
        all.slice(i + 1).forEach((b) => {
          if (a.wall !== b.wall) return
          const [sa, sb] = [span(r, a), span(r, b)]
          expect(sa.to <= sb.from || sb.to <= sa.from, `${r.name}: two openings on its ${a.wall} wall overlap`).toBe(true)
        }))
    })
  })

  it('puts the windows, and the way in, on the outside walls', () => {
    const rooms = buildTemplate(template.key)
    const outside = (room, wall) => {
      const r = rectOf(room)
      return { top: near(r.y1, 0), bottom: near(r.y2, plotH), left: near(r.x1, 0), right: near(r.x2, plotW) }[wall]
    }
    rooms.forEach((r) => r.windows.forEach((w) => expect(outside(r, w.wall), `${r.name} window on its ${w.wall} wall`).toBe(true)))
    const [entryRoom, entryWall] = template.entrance
    expect(outside(rooms.find((r) => r.name === entryRoom), entryWall)).toBe(true)
  })

  it('lets you walk from the way in to every room', () => {
    const rooms = buildTemplate(template.key)
    const byDoor = {}
    rooms.forEach((r) => r.doors.forEach((d) => (byDoor[d.id] = [...(byDoor[d.id] ?? []), r.name])))
    const next = (name) => Object.values(byDoor).filter((names) => names.includes(name)).flat()
    const seen = new Set([template.entrance[0]])
    for (const name of seen) next(name).forEach((n) => seen.add(n))
    expect([...seen].sort()).toEqual(rects.map(([name]) => name).sort())
  })

  it('has every window of a room on a wall that room has switched on', () => {
    buildTemplate(template.key).forEach((r) => [...r.doors, ...r.windows].forEach((item) => expect(r.walls[item.wall], `${r.name} ${item.wall}`).toBe(true)))
  })

  it('furnishes the rooms that want it, inside them, clear of each other and clear of the doors', () => {
    const rooms = buildTemplate(template.key)
    expect(rooms.some((r) => r.furniture.length > 0)).toBe(true)
    rooms.forEach((r) => {
      const w = ft(r.width)
      const h = ft(r.height)
      r.furniture.forEach((f) => {
        const [fx, fy, fw, fd] = [ft(f.x), ft(f.y), ft(f.width), ft(f.depth)]
        expect(fx >= -1e-9 && fy >= -1e-9 && fx + fw <= w + 1e-9 && fy + fd <= h + 1e-9, `${r.name}: ${f.label} is inside the room`).toBe(true)
        r.furniture.forEach((g) => {
          if (g === f) return
          const [gx, gy, gw, gd] = [ft(g.x), ft(g.y), ft(g.width), ft(g.depth)]
          expect(fx < gx + gw && gx < fx + fw && fy < gy + gd && gy < fy + fd, `${r.name}: ${f.label} is on top of ${g.label}`).toBe(false)
        })
        r.doors.forEach((d) => {
          const { from, to } = span(r, d)
          const zone = { top: [from, 0, to, 3.5], bottom: [from, h - 3.5, to, h], left: [0, from, 3.5, to], right: [w - 3.5, from, w, to] }[d.wall]
          expect(fx < zone[2] && zone[0] < fx + fw && fy < zone[3] && zone[1] < fy + fd, `${r.name}: ${f.label} stands where its ${d.wall} doorway opens`).toBe(false)
        })
      })
    })
  })

  it('gives every bedroom its bed and wardrobe and the living room its sofa', () => {
    buildTemplate(template.key).forEach((r) => {
      const types = r.furniture.map((f) => f.type)
      if (/^Bedroom/.test(r.name)) expect(types, r.name).toEqual(expect.arrayContaining(['bed', 'wardrobe']))
      if (r.name === 'Living Room') expect(types).toEqual(expect.arrayContaining(['sofa', 'table']))
    })
  })

  it('is taken whole by the loader that cleans up saved plans', () => {
    const rooms = buildTemplate(template.key)
    const cleaned = sanitizeRooms(rooms)
    expect(cleaned).toHaveLength(rooms.length)
    const count = (list, key) => list.reduce((sum, r) => sum + r[key].length, 0)
    ;['doors', 'windows', 'furniture'].forEach((key) => expect(count(cleaned, key)).toBe(count(rooms, key)))
  })
})

describe('templatePlot', () => {
  it('is the plot each card names, in metres, from the top-left of the rooms', () => {
    TEMPLATE_CARDS.forEach(({ key, plot }) => {
      expect(templatePlot(key)).toEqual({ x: 0, y: 0, width: plot[0] * 0.3048, height: plot[1] * 0.3048 })
    })
    expect(templatePlot('9bhk')).toBeNull()
  })

  it('is the box the rooms tile, to the millimetre', () => {
    TEMPLATE_CARDS.forEach(({ key }) => {
      const rooms = buildTemplate(key)
      const plot = templatePlot(key)
      expect(Math.min(...rooms.map((r) => r.x))).toBeCloseTo(plot.x, 6)
      expect(Math.min(...rooms.map((r) => r.y))).toBeCloseTo(plot.y, 6)
      expect(Math.max(...rooms.map((r) => r.x + r.width))).toBeCloseTo(plot.x + plot.width, 6)
      expect(Math.max(...rooms.map((r) => r.y + r.height))).toBeCloseTo(plot.y + plot.height, 6)
    })
  })
})

describe('buildTemplate and the cards', () => {
  it('gives nothing for a template nobody has', () => {
    expect(buildTemplate('9bhk')).toBeNull()
    expect(buildTemplate(undefined)).toBeNull()
  })

  it('has a card for each template, from one bedroom up, on bigger and bigger plots', () => {
    expect(TEMPLATE_CARDS.map((c) => c.bhk)).toEqual([1, 2, 3, 4])
    const areas = TEMPLATE_CARDS.map((c) => c.plot[0] * c.plot[1])
    expect([...areas].sort((a, b) => a - b)).toEqual(areas)
    expect(new Set(TEMPLATE_CARDS.map((c) => c.key)).size).toBe(4)
  })

  it('uses the doorway kinds by name: the open doorway where rooms run into each other', () => {
    const rooms = buildTemplate('2bhk')
    const presets = new Set(rooms.flatMap((r) => r.doors.map((d) => d.preset)))
    expect([...presets].sort()).toEqual(['bedroom', 'main', 'open', 'toilet'])
  })
})
