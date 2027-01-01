// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import QuantitiesDialog from './QuantitiesDialog'
import useHouseStore from '../../store/useHouseStore'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { getColors } from '../../theme'

const color = getColors(false)
const open = (onClose = () => {}) => render(<QuantitiesDialog onClose={onClose} color={color} />)

beforeEach(() => {
  localStorage.clear()
  useHouseStore.setState({ rooms: INITIAL_ROOMS, unit: 'ft', activeView: '2d', walking: false })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('QuantitiesDialog', () => {
  it('lists what the plan needs in groups, in the unit of the plan, and says in one line to check it on site', () => {
    open()
    expect(screen.getByText('Shopping list and quantities')).toBeInTheDocument()
    ;['Floors', 'Walls', 'Paint', 'Doors', 'Windows', 'Stairs', 'Furniture and fittings'].forEach((name) => expect(screen.getByRole('heading', { name })).toBeInTheDocument())
    expect(screen.getByText('Counted from the plan. Check on site before you buy.')).toBeInTheDocument()
    expect(screen.getAllByText(/ sq ft$/).length).toBeGreaterThan(3)
    expect(screen.getByText('Sofa')).toBeInTheDocument()
    expect(screen.getByText('6 × 2.6 × 2.6 ft')).toBeInTheDocument()
  })

  it('leaves the notes about prices, waste and what is not counted to the Help and the printed list', () => {
    open()
    expect(screen.queryByText(/There are no prices/)).toBeNull()
    expect(screen.queryByText(/nothing added for waste/)).toBeNull()
    expect(screen.queryByText(/Lengths are in/)).toBeNull()
  })

  it('says, in one short line, when a wallpaper keeps a wall face out of the paint', () => {
    const paper = { src: 'data:image/png;base64,iVBORw0KGgo=', mode: 'fill', size: 0.6 }
    open()
    expect(screen.queryByText(/not counted as paint/)).toBeNull()
    cleanup()
    useHouseStore.setState({ rooms: INITIAL_ROOMS.map((r, i) => (i === 0 ? { ...r, wallPapers: { 'top:inside': paper } } : r)) })
    open()
    expect(screen.getByText('One wall face has a wallpaper: not counted as paint.')).toBeInTheDocument()
  })

  it('follows the unit of the plan', () => {
    useHouseStore.setState({ unit: 'm' })
    open()
    expect(screen.getAllByText(/ m²$/).length).toBeGreaterThan(3)
  })

  it('says what is missing, and not how to add it, when a list is empty', () => {
    open()
    expect(screen.getByText('There are no stairs on the plan.')).toBeInTheDocument()
    cleanup()
    useHouseStore.setState({ rooms: INITIAL_ROOMS.map((r) => ({ ...r, furniture: [] })) })
    open()
    expect(screen.getByText('No furniture is placed yet.')).toBeInTheDocument()
    expect(screen.queryByText(/Select a room and add pieces/)).toBeNull()
  })

  it('says there is nothing to count, with no print or download, for an empty plan', () => {
    useHouseStore.setState({ rooms: [] })
    open()
    expect(screen.getByText(/There is nothing to count yet/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Download as a spreadsheet' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument()
  })

  it('downloads a spreadsheet and says what it was called', () => {
    let name = null
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
      name = this.download
    })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Download as a spreadsheet' }))
    expect(name).toBe('my-floor-plan-quantities.csv')
    expect(screen.getByRole('status')).toHaveTextContent('Saved as my-floor-plan-quantities.csv.')
  })

  it('says so when the file could not be made', () => {
    URL.createObjectURL = vi.fn(() => {
      throw new Error('no')
    })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Download as a spreadsheet' }))
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't make the file. Try again.")
  })

  it('opens the printable page, and says plainly when the browser blocks it', () => {
    const sheet = { document: { open: vi.fn(), write: vi.fn(), close: vi.fn() }, addEventListener: vi.fn() }
    const opener = vi.spyOn(window, 'open').mockReturnValue(sheet)
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Print, or save as PDF' }))
    expect(opener).toHaveBeenCalledTimes(1)
    expect(sheet.document.write.mock.calls[0][0]).toContain('Shopping list and quantities')
    opener.mockReturnValue(null)
    fireEvent.click(screen.getByRole('button', { name: 'Print, or save as PDF' }))
    expect(screen.getByRole('status')).toHaveTextContent('Your browser blocked the new window. Allow pop-ups for this site, then try again.')
  })

  it('has buttons a finger can hit, and closes with Done', () => {
    const onClose = vi.fn()
    open(onClose)
    ;['Print, or save as PDF', 'Download as a spreadsheet', 'Done'].forEach((label) => expect(screen.getByRole('button', { name: label }).style.minHeight).toBe('44px'))
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })
})
