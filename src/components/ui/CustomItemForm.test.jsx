// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import CustomItemForm from './CustomItemForm'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (props) => render(<CustomItemForm unit="m" color={color} onAdd={() => {}} onCancel={() => {}} {...props} />)
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const fill = (name = 'Our sofa', w = '2.1', d = '0.95', h = '0.85') => {
  type('Name', name)
  type(/^Width/, w)
  type(/^Depth/, d)
  type(/^Height/, h)
}
const add = () => fireEvent.click(screen.getByRole('button', { name: 'Add to the room' }))

describe('the custom item form', () => {
  it('asks for a name and three sizes in the unit of the plan, with the name box ready to type in', () => {
    show({ unit: 'ft' })
    expect(screen.getByRole('form', { name: 'Custom item' })).toHaveAttribute('data-roomy')
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByLabelText('Width (ft)')).toBeInTheDocument()
    expect(screen.getByLabelText('Depth (ft)')).toBeInTheDocument()
    expect(screen.getByLabelText('Height (ft)')).toBeInTheDocument()
  })

  it('hands over the piece, in metres, when everything is right', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    fill()
    add()
    expect(onAdd).toHaveBeenCalledWith({ type: 'custom', label: 'Our sofa', width: 2.1, depth: 0.95, height: 0.85, color: expect.stringMatching(/^#/) })
  })

  it('reads the sizes in feet', () => {
    const onAdd = vi.fn()
    show({ onAdd, unit: 'ft' })
    fill('Cot', '6', '3', '2')
    add()
    expect(onAdd.mock.calls[0][0].width).toBeCloseTo(1.8288, 3)
  })

  it('adds nothing, and says what is wrong, when the name or a size is missing or not sensible', () => {
    const onAdd = vi.fn()
    show({ onAdd })
    add()
    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(/Give it a name/)
    expect(alert).toHaveTextContent(/Type its width in m/)
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Name')).toHaveFocus() // (the first box to put right)
    fill('Fridge', 'abc', '0.7', '99')
    add()
    expect(screen.getByRole('alert')).toHaveTextContent(/not a number/)
    expect(screen.getByRole('alert')).toHaveTextContent(/height has to be between 0\.2m and 4\.0m/)
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('does not scold a box before it has been left', () => {
    show()
    type('Name', '')
    expect(screen.queryByRole('alert')).toBeNull()
    fireEvent.blur(screen.getByLabelText('Name'))
    expect(screen.getByRole('alert')).toHaveTextContent(/Give it a name/)
  })

  it('says when the piece is bigger than the room, and still lets it be added', () => {
    const onAdd = vi.fn()
    show({ onAdd, room: { width: 3, height: 2.5 } })
    fill('Big sofa', '4', '1', '1')
    expect(screen.getByRole('status')).toHaveTextContent(/bigger than the room: it will stick out of a wall/i)
    add()
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('goes back to the list', () => {
    const onCancel = vi.fn()
    show({ onCancel })
    fireEvent.click(screen.getByRole('button', { name: 'Back to the list' }))
    expect(onCancel).toHaveBeenCalled()
  })

  it('keeps the name to a sensible length', () => {
    show()
    expect(screen.getByLabelText('Name')).toHaveAttribute('maxLength', '40')
  })
})
