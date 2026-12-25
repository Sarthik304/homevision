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

  it('says so, and what to do, when the piece is in the way of a door', () => {
    show({ warning: 'In the way of the Main door.' })
    expect(screen.getByRole('status')).toHaveTextContent('In the way of the Main door. Move or turn it to keep the way clear.')
  })

  it('has no warning when nothing is in the way', () => {
    show()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
