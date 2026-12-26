// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import usePeopleStore from './usePeopleStore'

beforeEach(() => {
  localStorage.clear()
  usePeopleStore.setState({ showPeople: true })
})

describe('the people switch', () => {
  it('shows people to begin with', () => {
    expect(usePeopleStore.getState().showPeople).toBe(true)
  })

  it('hides them, remembers that in this browser, and shows them again', () => {
    usePeopleStore.getState().setShowPeople(false)
    expect(usePeopleStore.getState().showPeople).toBe(false)
    expect(localStorage.getItem('homevision:hide-people')).toBe('1')
    usePeopleStore.getState().setShowPeople(true)
    expect(usePeopleStore.getState().showPeople).toBe(true)
    expect(localStorage.getItem('homevision:hide-people')).toBeNull()
  })

  it('still works when the browser will not keep anything', () => {
    const real = Storage.prototype.setItem
    Storage.prototype.setItem = () => {
      throw new Error('blocked')
    }
    try {
      expect(() => usePeopleStore.getState().setShowPeople(false)).not.toThrow()
      expect(usePeopleStore.getState().showPeople).toBe(false)
    } finally {
      Storage.prototype.setItem = real
    }
  })
})
