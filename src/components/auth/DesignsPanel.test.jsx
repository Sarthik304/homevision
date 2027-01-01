// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import DesignsPanel from './DesignsPanel'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useToastStore from '../../store/useToastStore'
import { getColors } from '../../theme'

const USER = { id: 'user-1', email: 'a@b.com' }
const color = getColors(false)

beforeEach(() => {
  useAuthStore.setState({ user: USER, initializing: false })
  useDesignsStore.setState({
    designs: [
      { id: 'd1', name: 'First floor', updated_at: '2026-01-01T00:00:00Z' },
      { id: 'd2', name: 'Second floor', updated_at: '2026-01-02T00:00:00Z' },
    ],
    loadingDesigns: false,
    savingDesign: false,
    deletingAllDesigns: false,
    designsError: null,
    activeDesignId: null,
    activeDesignName: null,
    setDesignPublic: vi.fn(),
    fetchDesigns: vi.fn(),
  })
})

describe('DesignsPanel', () => {
  it('does not show "Delete all" when there are no saved designs', () => {
    useDesignsStore.setState({ designs: [] })
    render(<DesignsPanel onClose={() => {}} color={color} />)

    expect(screen.queryByText('Delete all')).not.toBeInTheDocument()
  })

  it('asks for confirmation before deleting all designs, and calls the store action for this user', () => {
    const deleteAllDesigns = vi.fn()
    useDesignsStore.setState({ deleteAllDesigns })
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<DesignsPanel onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByText('Delete all'))

    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('2'))
    expect(deleteAllDesigns).toHaveBeenCalledWith(USER.id)
    confirmSpy.mockRestore()
  })

  it('does not delete anything when the confirmation is declined', () => {
    const deleteAllDesigns = vi.fn()
    useDesignsStore.setState({ deleteAllDesigns })
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)

    render(<DesignsPanel onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByText('Delete all'))

    expect(deleteAllDesigns).not.toHaveBeenCalled()
    confirmSpy.mockRestore()
  })
})

describe('the way to Account', () => {
  it('is a button that opens Account, where the download and deleting the account now are', () => {
    const onOpenAccount = vi.fn()
    render(<DesignsPanel onClose={() => {}} color={color} onOpenAccount={onOpenAccount} />)

    expect(screen.queryByText('Delete my account')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Account…' }))
    expect(onOpenAccount).toHaveBeenCalled()
  })
})

describe('sharing a design', () => {
  // (newest first, the order the list shows them in)
  const designs = [
    { id: 'd1', name: 'First floor', updated_at: '2026-01-02T00:00:00Z', is_public: false },
    { id: 'd2', name: 'Second floor', updated_at: '2026-01-01T00:00:00Z', is_public: true },
  ]

  it('"Share…" opens the share sheet for that design, and nothing is shared by merely opening it', () => {
    const setDesignPublic = vi.fn()
    useDesignsStore.setState({ designs, setDesignPublic })
    render(<DesignsPanel onClose={() => {}} color={color} />)

    fireEvent.click(screen.getAllByText('Share…')[0])

    expect(screen.getByText('Share “First floor”')).toBeInTheDocument()
    expect(screen.getByText("This design isn't shared yet.")).toBeInTheDocument()
    expect(setDesignPublic).not.toHaveBeenCalled()
  })

  it('shows the link and the ways to send it for a design that is already shared', () => {
    useDesignsStore.setState({ designs })
    render(<DesignsPanel onClose={() => {}} color={color} />)

    fireEvent.click(screen.getAllByText('Share…')[1])

    expect(screen.getByLabelText('Share link').value).toContain('?design=d2')
    expect(screen.getByText('WhatsApp')).toBeInTheDocument()
  })

  it('Escape or the close button on the share sheet leaves the list open', () => {
    const onClose = vi.fn()
    useDesignsStore.setState({ designs })
    render(<DesignsPanel onClose={onClose} color={color} />)
    fireEvent.click(screen.getAllByText('Share…')[1])

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(screen.queryByLabelText('Share link')).not.toBeInTheDocument()
    expect(screen.getByText('My designs')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('copying a design to try an option', () => {
  beforeEach(() => {
    useToastStore.setState({ toast: null })
  })

  it('a saved design is copied under a name asked for, filled in as "… copy"', async () => {
    const copyDesign = vi.fn().mockResolvedValue('new-id')
    useDesignsStore.setState({ copyDesign })
    render(<DesignsPanel onClose={() => {}} color={color} />)

    fireEvent.click(screen.getByRole('button', { name: 'Copy First floor' }))
    const field = screen.getByRole('textbox', { name: 'Name for the copy of First floor' })
    expect(field).toHaveValue('First floor copy')
    fireEvent.change(field, { target: { value: 'Option B' } })
    fireEvent.click(screen.getByRole('button', { name: 'Make copy' }))

    expect(copyDesign).toHaveBeenCalledWith(USER.id, 'd1', 'Option B')
    await waitFor(() => expect(useToastStore.getState().toast?.message).toMatch(/Made “Option B”/))
    expect(screen.queryByRole('textbox', { name: /Name for the copy/ })).not.toBeInTheDocument()
  })

  it('numbers the suggested name when it is taken', () => {
    useDesignsStore.setState({ designs: [{ id: 'd1', name: 'Plan', updated_at: '2026-01-01T00:00:00Z' }, { id: 'd2', name: 'Plan copy', updated_at: '2026-01-02T00:00:00Z' }] })
    render(<DesignsPanel onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy Plan' }))
    expect(screen.getByRole('textbox', { name: 'Name for the copy of Plan' })).toHaveValue('Plan copy 2')
  })

  it('cancelling makes nothing, and a failed copy keeps the form open for another try', async () => {
    const copyDesign = vi.fn().mockResolvedValue(null)
    useDesignsStore.setState({ copyDesign })
    render(<DesignsPanel onClose={() => {}} color={color} />)

    fireEvent.click(screen.getByRole('button', { name: 'Copy First floor' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(copyDesign).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Copy First floor' }))
    fireEvent.click(screen.getByRole('button', { name: 'Make copy' }))
    await waitFor(() => expect(copyDesign).toHaveBeenCalled())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Make copy' })).not.toBeDisabled())
    expect(screen.getByRole('textbox', { name: /Name for the copy of First floor/ })).toBeInTheDocument()
    expect(useToastStore.getState().toast).toBeNull()
  })

  it('will not make a copy with no name', () => {
    render(<DesignsPanel onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy First floor' }))
    fireEvent.change(screen.getByRole('textbox', { name: /Name for the copy/ }), { target: { value: '   ' } })
    expect(screen.getByRole('button', { name: 'Make copy' })).toBeDisabled()
  })

  it('the plan on screen can be saved as a copy of the open design', async () => {
    const saveAsCopy = vi.fn().mockResolvedValue(true)
    useDesignsStore.setState({ saveAsCopy, activeDesignId: 'd1', activeDesignName: 'First floor' })
    render(<DesignsPanel onClose={() => {}} color={color} />)

    expect(screen.queryByRole('textbox', { name: 'Name for the copy' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save as a copy…' }))
    expect(screen.queryByText(/changes not yet saved included/)).not.toBeInTheDocument() // (what it means is in the Help)
    expect(screen.getByRole('textbox', { name: 'Name for the copy' })).toHaveValue('First floor copy')
    fireEvent.click(screen.getByRole('button', { name: 'Make copy' }))

    expect(saveAsCopy).toHaveBeenCalledWith(USER.id, 'First floor copy')
    await waitFor(() => expect(useToastStore.getState().toast?.message).toMatch(/You are now editing the copy/))
  })

  it('offers "Save as a copy" only for an open saved design, and warns that copying the open one leaves out unsaved changes', () => {
    const { unmount } = render(<DesignsPanel onClose={() => {}} color={color} />)
    expect(screen.queryByRole('button', { name: 'Save as a copy…' })).not.toBeInTheDocument()
    unmount()

    useDesignsStore.setState({ activeDesignId: 'd1', activeDesignName: 'First floor' })
    render(<DesignsPanel onClose={() => {}} color={color} />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy First floor' }))
    expect(screen.getByText('Unsaved changes are not in the copy.')).toBeInTheDocument()
  })
})
