// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import CollapsibleSection from './CollapsibleSection'
import { SECTIONS_KEY } from '../../utils/sectionState'

const color = { muted: '#6B6B6B', border: '#dfdfdf' }
const sectionHeader = { fontSize: 11 }
const show = (props = {}) => render(<CollapsibleSection id="doors" title="Doors and windows" color={color} sectionHeader={sectionHeader} {...props}><p>Doorways</p></CollapsibleSection>)
const heading = () => screen.getByRole('button', { name: 'Doors and windows' })

beforeEach(() => localStorage.clear())

describe('a collapsible section', () => {
  it('starts open, with a real button that says so', () => {
    show()
    expect(heading()).toHaveAttribute('aria-expanded', 'true')
    expect(heading().tagName).toBe('BUTTON')
    expect(screen.getByText('Doorways')).toBeVisible()
  })

  it('folds away to its heading and opens again, and the button follows', () => {
    show()
    fireEvent.click(heading())
    expect(heading()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Doorways')).not.toBeInTheDocument()

    fireEvent.click(heading())
    expect(heading()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Doorways')).toBeInTheDocument()
  })

  it('points the button at the content it opens', () => {
    show()
    const target = document.getElementById(heading().getAttribute('aria-controls'))
    expect(target).toContainElement(screen.getByText('Doorways'))
    fireEvent.click(heading())
    expect(document.getElementById(heading().getAttribute('aria-controls'))).not.toBeVisible()
  })

  it('remembers the choice for next time, only for that section', () => {
    const first = show()
    fireEvent.click(heading())
    expect(JSON.parse(localStorage.getItem(SECTIONS_KEY))).toEqual({ doors: false })
    first.unmount()

    show()
    expect(heading()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Doorways')).not.toBeInTheDocument()
  })

  it('can start folded, until the person opens it', () => {
    show({ defaultOpen: false })
    expect(heading()).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(heading())
    expect(screen.getByText('Doorways')).toBeInTheDocument()
  })

  it('opens when something has to be seen in it, without changing what is remembered', () => {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify({ doors: false }))
    const view = show()
    expect(heading()).toHaveAttribute('aria-expanded', 'false')

    view.rerender(<CollapsibleSection id="doors" title="Doors and windows" color={color} sectionHeader={sectionHeader} reveal="top"><p>Doorways</p></CollapsibleSection>)
    expect(heading()).toHaveAttribute('aria-expanded', 'true')
    expect(JSON.parse(localStorage.getItem(SECTIONS_KEY))).toEqual({ doors: false })
  })

  it('can have a line above it, so a list of parts reads as rows', () => {
    show({ divided: true })
    expect(heading().parentElement.style.borderTop).toMatch(/^1px solid/)
  })
})
