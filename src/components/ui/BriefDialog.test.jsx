// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import BriefDialog from './BriefDialog'
import useAuthStore from '../../store/useAuthStore'
import useHouseStore from '../../store/useHouseStore'
import { getColors } from '../../theme'

const color = getColors(false)
const open = (props = {}) => render(<BriefDialog onClose={() => {}} color={color} {...props} />)

beforeEach(() => {
  useHouseStore.setState({ brief: null })
  useAuthStore.setState({ user: null })
})
afterEach(cleanup)

describe('BriefDialog', () => {
  it('asks the questions in plain words, each with a label', () => {
    open()
    ;['Adults', 'Children', 'Older people', 'Bedrooms', 'Bathrooms', 'Must-haves', 'Nice to have', 'Things you do not want', 'Budget, roughly', 'Style and look you like', 'Vastu, access and other needs', 'About the plot or site', 'Questions for your architect', 'Anything else'].forEach((label) => {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    })
  })

  it('starts empty for a plan with no brief, and shows the brief a plan has', () => {
    const { unmount } = open()
    expect(screen.getByLabelText('Must-haves')).toHaveValue('')
    unmount()
    useHouseStore.setState({ brief: { adults: 2, mustHave: 'A pooja room' } })
    open()
    expect(screen.getByLabelText('Adults')).toHaveValue(2)
    expect(screen.getByLabelText('Must-haves')).toHaveValue('A pooja room')
  })

  it('keeps what is typed with the plan as it is typed, tidied', () => {
    open()
    fireEvent.change(screen.getByLabelText('Must-haves'), { target: { value: 'A pooja room  ' } })
    expect(useHouseStore.getState().brief).toEqual({ mustHave: 'A pooja room' })
    expect(screen.getByLabelText('Must-haves')).toHaveValue('A pooja room  ') // (the box keeps what is being typed)
    fireEvent.change(screen.getByLabelText('Adults'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Budget, roughly'), { target: { value: '40 to 50 lakh' } })
    expect(useHouseStore.getState().brief).toEqual({ adults: 2, mustHave: 'A pooja room', budget: '40 to 50 lakh' })
  })

  it('leaves a number box that is emptied out of the brief', () => {
    useHouseStore.setState({ brief: { adults: 2, mustHave: 'x' } })
    open()
    fireEvent.change(screen.getByLabelText('Adults'), { target: { value: '' } })
    expect(useHouseStore.getState().brief).toEqual({ mustHave: 'x' })
  })

  it('counts the letters used out of the most there is room for, and says when that is reached', () => {
    open()
    expect(screen.getByRole('status')).toHaveTextContent('0 of 2,000 letters used')
    fireEvent.change(screen.getByLabelText('Must-haves'), { target: { value: 'a'.repeat(500) } })
    expect(screen.getByRole('status')).toHaveTextContent('500 of 2,000 letters used')
    ;['Nice to have', 'Things you do not want', 'Style and look you like', 'Vastu, access and other needs', 'About the plot or site'].forEach((label) => fireEvent.change(screen.getByLabelText(label), { target: { value: 'b'.repeat(300) } }))
    fireEvent.change(screen.getByLabelText('Questions for your architect'), { target: { value: 'c'.repeat(300) } })
    expect(screen.getByRole('status')).toHaveTextContent(/most there is room for/)
    expect(screen.getByLabelText('Anything else')).toHaveAttribute('maxlength', '0')
  })

  it('limits each box to what is left of the total', () => {
    open()
    expect(screen.getByLabelText('Must-haves')).toHaveAttribute('maxlength', '500')
    expect(screen.getByLabelText('Budget, roughly')).toHaveAttribute('maxlength', '100')
  })

  it('clears everything, but only after asking', () => {
    useHouseStore.setState({ brief: { adults: 2, mustHave: 'x' } })
    open()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(useHouseStore.getState().brief).not.toBeNull() // asked first
    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }))
    expect(useHouseStore.getState().brief).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    fireEvent.click(screen.getByRole('button', { name: 'Yes, clear it all' }))
    expect(useHouseStore.getState().brief).toBeNull()
    expect(screen.getByLabelText('Must-haves')).toHaveValue('')
  })

  it('carries one short warning that it goes wherever the plan is sent, and no paragraphs of explaining', () => {
    open()
    expect(screen.getByText('It goes into any plan file, link or plan pack you send.')).toBeInTheDocument()
    expect(screen.queryByText(/kept with your plan in this browser/)).not.toBeInTheDocument() // (where it is kept is in the Help)
    expect(screen.queryByText(/such as a pooja room/)).not.toBeInTheDocument() // (and what to write in each box)
  })

  it('closes with Done', () => {
    const onClose = vi.fn()
    open({ onClose })
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(onClose).toHaveBeenCalled()
  })
})
