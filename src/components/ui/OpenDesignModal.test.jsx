// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import OpenDesignModal from './OpenDesignModal'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { planFileText } from '../../utils/planFile'
import { INITIAL_ROOMS } from '../../constants/initialLayout'
import { buildTemplate } from '../../constants/templates'
import { getColors } from '../../theme'

const color = getColors(false)

// a File whose text() works in jsdom
const fileOf = (text, name = 'plan.homevision.json') => {
  const file = new File([text], name, { type: 'application/json' })
  file.text = () => Promise.resolve(text)
  return file
}
const choose = (file) => fireEvent.change(screen.getByLabelText('Plan file'), { target: { files: [file] } })

beforeEach(() => {
  useHouseStore.setState({ rooms: INITIAL_ROOMS })
  useDesignsStore.setState({ activeDesignId: 'old', activeDesignName: 'Old', sharedDesign: null, sharedDesignError: null })
})

describe('opening a plan file', () => {
  it('replaces the plan with the file\'s, under its name, and closes', async () => {
    const onClose = vi.fn()
    const rooms = buildTemplate('2bhk')
    render(<OpenDesignModal onClose={onClose} color={color} />)
    choose(fileOf(planFileText({ name: 'Beach house', rooms, unit: 'ft' })))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(useHouseStore.getState().rooms).toEqual(rooms)
    expect(useDesignsStore.getState().activeDesignName).toBe('Beach house')
    expect(useDesignsStore.getState().activeDesignId).toBeNull()
    expect(useDesignsStore.getState().sharedDesign).toBeNull()
  })

  it('says why, and leaves the plan alone, for a file that is not a plan', async () => {
    const onClose = vi.fn()
    render(<OpenDesignModal onClose={onClose} color={color} />)
    choose(fileOf('this is not json', 'notes.json'))

    expect(await screen.findByText(/isn't a HomeVision plan file/)).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    expect(useHouseStore.getState().rooms).toBe(INITIAL_ROOMS)
    expect(useDesignsStore.getState().activeDesignId).toBe('old')
  })

  it('says why for a plan that is damaged, and clears the message when a good file follows', async () => {
    const onClose = vi.fn()
    render(<OpenDesignModal onClose={onClose} color={color} />)
    choose(fileOf(JSON.stringify({ format: 'homevision-plan', version: 1, name: 'X' })))
    expect(await screen.findByText(/damaged/)).toBeInTheDocument()

    choose(fileOf(planFileText({ name: 'Good', rooms: [], unit: 'm' })))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('has a button that opens the file chooser, with at least 44px to press', () => {
    render(<OpenDesignModal onClose={() => {}} color={color} />)
    expect(screen.getByRole('button', { name: 'Open a plan file…' }).style.minHeight).toBe('44px')
  })
})

describe('a link that does not open', () => {
  const paste = (text) => {
    fireEvent.change(screen.getByLabelText('Design link'), { target: { value: text } })
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
  }

  it('says once, in one line, that text that is not a link is not one', async () => {
    render(<OpenDesignModal onClose={() => {}} color={color} />)
    paste('not a link at all')
    expect(await screen.findByText(/isn't a HomeVision link/)).toBeInTheDocument()
    expect(screen.getAllByText(/isn't a HomeVision link/)).toHaveLength(1)
    expect(screen.queryByText(/#plan=/)).toBeNull() // (what a link looks like is in the Help)
    expect(useDesignsStore.getState().sharedDesignError).toBeNull()
  })

  it('shows the reason in the dialog only: the banner at the top of the page is not told as well', async () => {
    const loadPublicDesign = vi.fn(async () => {
      useDesignsStore.setState({ sharedDesignError: "This design isn't available — it may have expired." })
      return false
    })
    useDesignsStore.setState({ loadPublicDesign })
    render(<OpenDesignModal onClose={() => {}} color={color} />)
    paste('https://example.com/?design=00000000-0000-0000-0000-000000000000')
    expect(await screen.findByText(/isn't available/)).toBeInTheDocument()
    expect(useDesignsStore.getState().sharedDesignError).toBeNull()
  })
})
