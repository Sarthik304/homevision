import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { ROOM_KINDS } from '../constants/roomKinds'
import { isMasterBedroom, roomUseOf } from './roomUse'

const use = (name) => roomUseOf({ name })

describe('roomUseOf', () => {
  it('reads what a room is for from its name', () => {
    expect(use('Bedroom 2')).toBe('bedroom')
    expect(use('Master Bedroom')).toBe('bedroom')
    expect(use('Guest room')).toBe('bedroom')
    expect(use("Kids' Room")).toBe('bedroom')
    expect(use('Living Room')).toBe('living')
    expect(use('Drawing room')).toBe('living')
    expect(use('Hall')).toBe('living')
    expect(use('Dining')).toBe('dining')
    expect(use('Kitchen')).toBe('kitchen')
    expect(use('Study')).toBe('study')
    expect(use('Pooja')).toBe('pooja')
    expect(use('Puja room')).toBe('pooja')
    expect(use('Toilet 1')).toBe('bathroom')
    expect(use('Co. Toilet 3')).toBe('bathroom')
    expect(use('Attached bathroom')).toBe('bathroom')
    expect(use('WC')).toBe('bathroom')
    expect(use('Utility')).toBe('service')
    expect(use('Passage')).toBe('service')
    expect(use('Balcony')).toBe('outdoor')
    expect(use('Deck')).toBe('outdoor')
  })

  it('does not mind capitals, numbers, marks or a plural', () => {
    expect(use('BEDROOM')).toBe('bedroom')
    expect(use('bedroom1')).toBe('bedroom')
    expect(use('  Master_Bedroom  ')).toBe('bedroom')
    expect(use('Toilets')).toBe('bathroom')
    expect(use('Bed-room 4')).toBe('bedroom')
  })

  it('takes the more specific word when a name has two', () => {
    expect(use('Master Toilet')).toBe('bathroom')
    expect(use('Kitchen Dining')).toBe('kitchen')
    expect(use('Bedroom Balcony')).toBe('outdoor')
    expect(use('Master Dressing')).toBe('service')
    expect(use('Dining Hall')).toBe('dining')
    expect(use('Washroom')).toBe('bathroom') // (but "Wash" alone is a wash area)
    expect(use('Wash')).toBe('service')
  })

  it('gives nothing for a name that is missing or not one it knows', () => {
    expect(roomUseOf({})).toBeNull()
    expect(roomUseOf(null)).toBeNull()
    expect(roomUseOf(undefined)).toBeNull()
    expect(use('')).toBeNull()
    expect(use('   ')).toBeNull()
    expect(use('Room 3')).toBeNull()
    expect(use('Zorg')).toBeNull()
    expect(use('12345')).toBeNull()
    expect(use('कमरा')).toBeNull()
    expect(roomUseOf({ name: 42 })).toBeNull()
    expect(roomUseOf({ name: { x: 1 } })).toBeNull()
  })

  it('knows every room the plan can start with and every ready-made one', () => {
    ROOM_KINDS.forEach((kind) => expect(roomUseOf({ name: kind.name }), kind.name).not.toBeNull())
    INITIAL_ROOMS.forEach((room) => expect(roomUseOf(room), room.name).not.toBeNull())
    TEMPLATES.forEach((template) => buildTemplate(template.key).forEach((room) => expect(roomUseOf(room), `${template.key}: ${room.name}`).not.toBeNull()))
  })
})

describe('isMasterBedroom', () => {
  it('is a bedroom called master', () => {
    expect(isMasterBedroom({ name: 'Master Bedroom' })).toBe(true)
    expect(isMasterBedroom({ name: 'master bed room' })).toBe(true)
    expect(isMasterBedroom({ name: 'Bedroom 1' })).toBe(false)
    expect(isMasterBedroom({ name: 'Master Toilet' })).toBe(false)
    expect(isMasterBedroom({})).toBe(false)
  })
})
