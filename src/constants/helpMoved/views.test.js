import { describe, expect, it } from 'vitest'
import { VIEW_TOPICS } from './views'
import { HELP_GROUPS, HELP_TOPICS } from '../helpTopics'
import { searchHelp } from '../../utils/helpSearch'

describe('the Help topics that moved out of the plan and the 3D view', () => {
  it('have their own ids, a known group, a question, an answer and some other words', () => {
    expect(VIEW_TOPICS.length).toBeGreaterThan(0)
    expect(new Set(VIEW_TOPICS.map((t) => t.id)).size).toBe(VIEW_TOPICS.length)
    VIEW_TOPICS.forEach((topic) => {
      expect(topic.id).toMatch(/^view-[a-z0-9-]+$/)
      expect(HELP_GROUPS).toContain(topic.group)
      expect(topic.title).toMatch(/\?$/)
      expect(topic.answer.trim().length).toBeGreaterThan(40)
      expect(topic.words.length).toBeGreaterThan(3)
    })
  })

  it('are listed with the others, and found by what the removed text was about', () => {
    VIEW_TOPICS.forEach((topic) => expect(HELP_TOPICS).toContain(topic))
    const asked = {
      'exact wall length': 'view-wall-length',
      'pink lines': 'view-snap-guides',
      'shadows': 'view-sun',
      'night view': 'view-night-lights',
      'spread the floors apart': 'view-floors',
      'terrace': 'view-roof',
      'star plan pack': 'view-saved-angles',
      'full screen while walking': 'view-walk-extras',
      'eyedropper': 'view-wall-panel',
      'nothing to show in 3D': 'view-empty-3d',
    }
    Object.entries(asked).forEach(([query, id]) => expect(searchHelp(HELP_TOPICS, query).map((t) => t.id), query).toContain(id))
  })
})
