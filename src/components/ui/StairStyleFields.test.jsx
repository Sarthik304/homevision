// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import StairStyleFields from './StairStyleFields'

const stair = { id: 's', x: 0, y: 0, width: 1, length: 4.5, direction: 'n' }
const show = (extra = {}, onChange = () => {}) => render(<StairStyleFields stair={{ ...stair, ...extra }} onChange={onChange} fieldLabel={{}} inputStyle={{}} />)
const options = (label) => Array.from(screen.getByLabelText(label).options).map((o) => o.textContent)

describe('the stair look fields', () => {
  it('are three choices, in plain words', () => {
    show()
    expect(screen.getByText('Material')).toBeInTheDocument()
    expect(screen.getByText('Railing')).toBeInTheDocument()
    expect(screen.getByText('Steps')).toBeInTheDocument()
    expect(options('Stair material')).toEqual(['Wood', 'Concrete', 'Stone', 'Steel'])
    expect(options('Stair railing')).toEqual(['Thin bars', 'Glass panels', 'Solid wall', 'No railing'])
    expect(options('Stair steps')).toEqual(['Solid', 'Open (see-through)'])
  })

  it('show the usual look for a stair that has none written down', () => {
    show()
    expect(screen.getByLabelText('Stair material')).toHaveValue('wood')
    expect(screen.getByLabelText('Stair railing')).toHaveValue('bar')
    expect(screen.getByLabelText('Stair steps')).toHaveValue('closed')
  })

  it('show what the stair has', () => {
    show({ finish: 'stone', rail: 'glass', risers: 'open' })
    expect(screen.getByLabelText('Stair material')).toHaveValue('stone')
    expect(screen.getByLabelText('Stair railing')).toHaveValue('glass')
    expect(screen.getByLabelText('Stair steps')).toHaveValue('open')
  })

  it('show the usual for a value they do not know', () => {
    show({ finish: 'gold', rail: 'chain', risers: 'half' })
    expect(screen.getByLabelText('Stair material')).toHaveValue('wood')
    expect(screen.getByLabelText('Stair railing')).toHaveValue('bar')
    expect(screen.getByLabelText('Stair steps')).toHaveValue('closed')
  })

  it('report each change by itself', () => {
    const onChange = vi.fn()
    show({}, onChange)
    fireEvent.change(screen.getByLabelText('Stair material'), { target: { value: 'steel' } })
    expect(onChange).toHaveBeenLastCalledWith({ finish: 'steel' })
    fireEvent.change(screen.getByLabelText('Stair railing'), { target: { value: 'none' } })
    expect(onChange).toHaveBeenLastCalledWith({ rail: 'none' })
    fireEvent.change(screen.getByLabelText('Stair steps'), { target: { value: 'open' } })
    expect(onChange).toHaveBeenLastCalledWith({ risers: 'open' })
  })
})
