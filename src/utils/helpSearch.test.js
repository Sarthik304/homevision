import { describe, expect, it } from 'vitest'
import { helpWords, searchHelp, stem } from './helpSearch'
import { HELP_GROUPS, HELP_TOPICS } from '../constants/helpTopics'
import { HELP_ACTIONS } from './helpActions'

const first = (query) => searchHelp(HELP_TOPICS, query)[0]?.id
const ids = (query) => searchHelp(HELP_TOPICS, query).map((t) => t.id)

describe('the topics', () => {
  it('are 25 to 200, each with a title, an answer, a known group and a name of its own', () => {
    expect(HELP_TOPICS.length).toBeGreaterThanOrEqual(25)
    expect(HELP_TOPICS.length).toBeLessThanOrEqual(200)
    expect(new Set(HELP_TOPICS.map((t) => t.id)).size).toBe(HELP_TOPICS.length)
    HELP_TOPICS.forEach((topic) => {
      expect(topic.title.trim().length).toBeGreaterThan(8)
      expect(topic.answer.trim().length).toBeGreaterThan(40)
      expect(HELP_GROUPS).toContain(topic.group)
    })
  })

  it('only offer actions that exist', () => {
    HELP_TOPICS.flatMap((t) => t.actions ?? []).forEach((key) => expect(HELP_ACTIONS[key]).toBeDefined())
  })

  it('every group has a topic', () => {
    HELP_GROUPS.forEach((group) => expect(HELP_TOPICS.some((t) => t.group === group)).toBe(true))
  })
})

describe('stem', () => {
  it('brings simple word forms together', () => {
    expect(stem('moving')).toBe(stem('move'))
    expect(stem('moved')).toBe(stem('moves'))
    expect(stem('doors')).toBe('door')
    expect(stem('rooms')).toBe('room')
    expect(stem('sharing')).toBe(stem('share'))
    expect(stem('resizing')).toBe(stem('resize'))
  })

  it('leaves short words alone', () => {
    expect(stem('3d')).toBe('3d')
    expect(stem('add')).toBe('add')
    expect(stem('bus')).toBe('bus')
  })
})

describe('helpWords', () => {
  it('drops the words of a question that say nothing', () => {
    expect(helpWords('How do I add a door?')).toEqual(['add', 'door'])
  })

  it('has none when it is all filler, so every topic is shown', () => {
    expect(helpWords('how do i')).toEqual([])
    expect(helpWords('')).toEqual([])
    expect(helpWords('my plan')).toEqual([])
  })
})

describe('searchHelp', () => {
  it('gives every topic for an empty search', () => {
    expect(searchHelp(HELP_TOPICS, '')).toBe(HELP_TOPICS)
    expect(searchHelp(HELP_TOPICS, '   ')).toBe(HELP_TOPICS)
  })

  it('finds a topic by what was asked, whatever the case', () => {
    expect(first('How do I add a door?')).toBe('doors-windows')
    expect(first('HOW DO I SHARE MY PLAN')).toBe('share')
    expect(first('walk through the house')).toBe('walk')
    expect(first('undo')).toBe('delete-undo')
    expect(first('stairs')).toBe('stairs')
  })

  it('finds a topic by another word for it', () => {
    expect(first('almirah')).toBe('furniture')
    expect(first('whatsapp')).toBe('share')
    expect(first('autocad')).toBe('files')
    expect(first('iphone home screen')).toBe('offline-install')
    expect(first('dollhouse')).toBe('cutaway')
    expect(first('merge rooms')).toBe('join-split')
    expect(first('mirror image')).toBe('copy-flip')
  })

  it('finds a topic whichever form of the word is typed', () => {
    expect(ids('moving rooms')).toContain('move-resize')
    expect(ids('resized')).toContain('move-resize')
    expect(ids('shared')).toContain('share')
    expect(ids('doorways')).toContain('doors-windows')
  })

  it('finds the start of a word', () => {
    expect(ids('measur')).toContain('names-measurements')
    expect(first('stair')).toBe('stairs')
  })

  it('answers the ordinary questions with the right topic first', () => {
    const asked = {
      'how do I make a room bigger': 'move-resize',
      'how do I start over': 'start-new',
      'how can I save my plan': 'save',
      'send it to my architect': 'print-architect',
      'switch to metres': 'units',
      'which way is north': 'north',
      'how do I see it in 3D': 'see-3d',
      'change wall colour': 'colours',
      'put a photo on a wall': 'colours',
      'wallpaper': 'colours',
      'repeat a picture as a pattern on the wall': 'colours',
      'second floor': 'add-floor',
      'use it offline': 'offline-install',
      'keyboard shortcuts': 'shortcuts',
      'open a link someone sent': 'open-sent',
      'dark mode': 'lighting',
      'add a plot': 'plot',
      'flip my plan': 'copy-flip',
      'duplicate a flat': 'copy-flip',
      'make a block of apartments': 'copy-flip',
      'floor area': 'area',
    }
    Object.entries(asked).forEach(([query, id]) => expect(first(query), query).toBe(id))
  })

  it('puts the topic with the word in its title before the ones that only mention it', () => {
    const found = ids('furniture')
    expect(found[0]).toBe('furniture')
    expect(found.length).toBeGreaterThan(1)
  })

  it('finds nothing for words that are nowhere', () => {
    expect(searchHelp(HELP_TOPICS, 'zxqvw')).toEqual([])
    expect(searchHelp(HELP_TOPICS, 'purple elephant zxqvw')).toEqual([])
  })

  it('lists only the topics that match the most of what was typed', () => {
    expect(ids('add a door')).toEqual(['doors-windows'])
    expect(ids('add').length).toBeGreaterThan(3) // (one word: every topic that has it)
  })

  it('still answers when the words are spread over two topics, best first', () => {
    expect(ids('make the kitchen larger')).toContain('move-resize')
  })

  it('is not thrown by a stray word: the topic with the rest of the words still comes up', () => {
    expect(ids('please add a door pineapple')).toContain('doors-windows')
  })
})
