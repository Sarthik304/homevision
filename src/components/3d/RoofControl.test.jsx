// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import RoofControl from './RoofControl'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (props) => {
  const onChange = vi.fn()
  render(<RoofControl mode="off" onChange={onChange} color={color} {...props} />)
  return { onChange, group: screen.getByRole('group', { name: 'Roof' }) }
}

describe('the Roof control', () => {
  it('offers Off, Flat roof and Terrace, and shows which one is on', () => {
    show({ mode: 'roof' })
    expect(screen.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Flat roof' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Terrace' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('reports the way chosen', () => {
    const { onChange } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Terrace' }))
    expect(onChange).toHaveBeenLastCalledWith('terrace')
    fireEvent.click(screen.getByRole('button', { name: 'Flat roof' }))
    expect(onChange).toHaveBeenLastCalledWith('roof')
    fireEvent.click(screen.getByRole('button', { name: 'Off' }))
    expect(onChange).toHaveBeenLastCalledWith('off')
  })

  it('explains each choice on hover, in plain words', () => {
    show()
    expect(screen.getByRole('button', { name: 'Off' }).title).toMatch(/look into the house from above/)
    expect(screen.getByRole('button', { name: 'Terrace' }).title).toMatch(/tiled floor/)
  })

  it('has 44 px buttons on a touch screen', () => {
    const { group } = show()
    expect(group).toHaveAttribute('data-roomy') // (index.css makes everything in it 44 px high on a touch screen)
  })

  it('says nothing under it unless it has something to say', () => {
    show()
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('says why the roof is not showing, when it is on but out of the way', () => {
    show({ mode: 'terrace', note: 'The roof is hidden while the walls are lowered. Slide Walls to the right to see it.' })
    expect(screen.getByRole('status')).toHaveTextContent('The roof is hidden while the walls are lowered')
  })
})
