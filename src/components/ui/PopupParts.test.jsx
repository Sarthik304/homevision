// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { FurnitureSizeForm } from './PopupParts'
import { getColors } from '../../theme'

const color = getColors(false)
const SOFA = { id: 's1', type: 'sofa', label: 'Sofa', x: 1, y: 1, width: 2, depth: 0.9, height: 0.8, rotation: 0 }
const show = (props) => render(<FurnitureSizeForm item={SOFA} unit="m" color={color} onChange={() => {}} onDelete={() => {}} {...props} />)

describe('the size form for a piece of furniture', () => {
  it('offers Duplicate when it is given a way to, and calls it', () => {
    const onDuplicate = vi.fn()
    show({ onDuplicate })
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate Sofa' }))
    expect(onDuplicate).toHaveBeenCalledTimes(1)
  })

  it('has no Duplicate button where nothing can be duplicated', () => {
    show()
    expect(screen.queryByRole('button', { name: /Duplicate/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Sofa' })).toBeInTheDocument()
  })

  it('says nothing about how a piece on the floor is fixed', () => {
    show()
    expect(screen.queryByText(/Fixed to the wall|Hangs/)).not.toBeInTheDocument()
  })

  it('says how a piece fixed to the wall or hung from the ceiling is, in the unit in use', () => {
    const ac = { id: 'a1', type: 'split-ac', label: 'Split AC', x: 0, y: 0, width: 0.9, depth: 0.25, height: 0.3, rotation: 0 }
    const { unmount } = show({ item: ac })
    expect(screen.getByText('Fixed to the wall, 2.3m up.')).toBeInTheDocument()
    unmount()
    show({ item: { ...ac, type: 'ceiling-fan', label: 'Ceiling fan' } })
    expect(screen.getByText('Hangs from the ceiling.')).toBeInTheDocument()
  })

  it('says so, and what to do, when the piece is in the way of a door', () => {
    show({ warning: 'In the way of the Main door.' })
    expect(screen.getByRole('status')).toHaveTextContent('In the way of the Main door. Move or turn it to keep the way clear.')
  })

  it('has no warning when nothing is in the way', () => {
    show()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
