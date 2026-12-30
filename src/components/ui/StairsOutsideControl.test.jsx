// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import StairsOutsideControl from './StairsOutsideControl'
import { getColors } from '../../theme'

const color = getColors(false)
const show = (onAdd) => render(<StairsOutsideControl onAdd={onAdd} color={color} fieldLabel={{}} inputStyle={{}} secondaryButton={{}} />)
const side = () => screen.getByLabelText('Side of the room for stairs outside')

describe('the Add stairs outside control', () => {
  it('has a button, a choice of the four sides in the words of the plan, and says what an outside stair needs', () => {
    show(() => ({ ok: true, message: '' }))
    expect(screen.getByRole('button', { name: '+ Add stairs outside' })).toBeInTheDocument()
    expect(Array.from(side().options).map((o) => o.textContent)).toEqual(['Top of the plan', 'Right of the plan', 'Bottom of the plan', 'Left of the plan'])
    expect(screen.getByText(/A stair outside climbs to the floor above along the wall\. Add a door on that wall upstairs, or an open area \(terrace\) on that floor, for it to arrive at\./)).toBeInTheDocument()
  })

  it('adds on the side that is chosen', () => {
    const onAdd = vi.fn(() => ({ ok: true, message: 'Done.' }))
    show(onAdd)
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    expect(onAdd).toHaveBeenLastCalledWith('right') // (the first choice)
    fireEvent.change(side(), { target: { value: 'bottom' } })
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    expect(onAdd).toHaveBeenLastCalledWith('bottom')
    expect(onAdd).toHaveBeenCalledTimes(2)
  })

  it('says what happened: that it was added', () => {
    show(() => ({ ok: true, message: 'Added stairs outside Living Room, along its top side.' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    expect(screen.getByRole('status')).toHaveTextContent('Added stairs outside Living Room, along its top side.')
  })

  it('says in words when nothing fits, in the warning colour', () => {
    show(() => ({ ok: false, message: 'There is no free space along the right-hand side of Living Room: other rooms are in the way. Try another side, or move the rooms apart.' }))
    fireEvent.click(screen.getByRole('button', { name: '+ Add stairs outside' }))
    const message = screen.getByRole('status')
    expect(message).toHaveTextContent(/no free space along the right-hand side/)
    expect(message).toHaveStyle({ color: color.danger })
  })
})
