import { describe, expect, it } from 'vitest'
import { pickTourRoom, roomsScreenRect, tourSteps } from './tourSteps'

const ids = (options) => tourSteps(options).map((step) => step.id)
const laptop = { touch: false, phone: false, collapsed: false, hasRooms: true }
const phone = { touch: true, phone: true, collapsed: true, hasRooms: true }

describe('tourSteps', () => {
  it('walks through the plan, a room, adding a room, the 2D/3D switch, and Save and Share', () => {
    expect(ids(laptop)).toEqual(['plan', 'room', 'add-room', 'views', 'save-share'])
    expect(ids(phone)).toEqual(['plan', 'room', 'add-room', 'views', 'save-share'])
  })

  it('has four or five short steps, each with a title and a few plain words', () => {
    for (const options of [laptop, phone, { ...laptop, hasRooms: false }]) {
      const steps = tourSteps(options)
      expect(steps.length).toBeGreaterThanOrEqual(4)
      expect(steps.length).toBeLessThanOrEqual(5)
      steps.forEach((step) => {
        expect(step.title.length).toBeGreaterThan(3)
        expect(step.body.length).toBeLessThan(150)
      })
    }
  })

  it('has no room to point at on an empty plot, so it points at the card that says what to do', () => {
    const steps = tourSteps({ ...laptop, hasRooms: false })
    expect(steps.map((s) => s.id)).toEqual(['plan', 'add-room', 'views', 'save-share'])
    expect(steps[0].target).toBe('empty-plot')
    expect(steps[0].title).not.toBe('Your plot is empty') // (the card it points at says that: two of the same line confuse the eye, and the end-to-end test counts it)
  })

  it('says tap and pinch for a finger, click and scroll for a mouse', () => {
    expect(tourSteps(phone)[0].body).toMatch(/Pinch/)
    expect(tourSteps(phone)[1].body).toMatch(/Tap a room first/)
    expect(tourSteps(laptop)[0].body).toMatch(/Scroll/)
    expect(tourSteps(laptop)[1].body).toMatch(/Click a room first/)
  })

  it('points at Add room on a laptop, and at the round ⚙ button on a phone, where that panel is folded away', () => {
    expect(tourSteps(laptop).find((s) => s.id === 'add-room').target).toEqual(['[data-tour="add-room"]'])
    const onPhone = tourSteps(phone).find((s) => s.id === 'add-room')
    expect(onPhone.target).toEqual(['[aria-label="Open room properties"]'])
    expect(onPhone.body).toMatch(/⚙/)
  })

  it('points at Share where it is: in the bar, or in the ⋯ menu when the bar has folded', () => {
    expect(tourSteps(laptop).at(-1).target).toEqual(['[data-tour="save"]', '[data-tour="share"]'])
    const folded = tourSteps({ ...laptop, collapsed: true }).at(-1)
    expect(folded.target).toEqual(['[data-tour="save"]', '[aria-label="More options"]'])
    expect(folded.body).toMatch(/⋯ menu/)
  })

  it('marks the steps that are about the plan, so the 2D view is brought back for them', () => {
    const byId = Object.fromEntries(tourSteps(laptop).map((s) => [s.id, s]))
    expect(byId.plan.needsPlan && byId.room.needsPlan && byId['add-room'].needsPlan).toBe(true)
    expect(byId.views.needsPlan).toBeUndefined()
  })
})

const room = (id, width, height, extra = {}) => ({ id, x: 0, y: 0, width, height, ...extra })

describe('pickTourRoom', () => {
  it('takes the room of middling size', () => {
    const rooms = [room('big', 10, 10), room('mid', 4, 4), room('small', 1, 1)]
    expect(pickTourRoom(rooms).id).toBe('mid')
  })

  it('looks only at the floor on show', () => {
    const rooms = [room('up', 3, 3, { level: 1 }), room('down', 5, 5)]
    expect(pickTourRoom(rooms, 0).id).toBe('down')
    expect(pickTourRoom(rooms, 1).id).toBe('up')
    expect(pickTourRoom(rooms, 2)).toBeNull()
  })

  it('has none to take from an empty plan', () => {
    expect(pickTourRoom([])).toBeNull()
  })
})

describe('roomsScreenRect', () => {
  it('puts a room where the plan draws it: metres to pixels, then the pan and zoom, then the plan\'s place on the page', () => {
    const rect = roomsScreenRect([room('a', 4, 3, { x: 1, y: 2 })], { x: 10, y: 20, scale: 2 }, { left: 100, top: 50 })
    // (1 m * 20 + 40) * 2 + 10 + 100 = 230 ; (2 m * 20 + 40) * 2 + 20 + 50 = 230
    expect(rect).toEqual({ left: 230, top: 230, width: 4 * 20 * 2, height: 3 * 20 * 2 })
  })

  it('wraps several rooms in one box', () => {
    const rect = roomsScreenRect([room('a', 2, 2, { x: 0, y: 0 }), room('b', 2, 2, { x: 4, y: 1 })], { x: 0, y: 0, scale: 1 }, { left: 0, top: 0 })
    expect(rect).toEqual({ left: 40, top: 40, width: 6 * 20, height: 3 * 20 })
  })

  it('gives none when there is nothing to draw', () => {
    expect(roomsScreenRect([], { x: 0, y: 0, scale: 1 }, { left: 0, top: 0 })).toBeNull()
  })
})
