// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import HelpDialog from './HelpDialog'
import useHelpStore from '../../store/useHelpStore'

beforeEach(() => useHelpStore.setState({ open: true, request: null }))

describe('HelpDialog: the link to the plain How it works page', () => {
  it('is a real link that opens the page in a new tab, so the plan on screen is left as it is', () => {
    render(<HelpDialog />)
    const link = screen.getByRole('link', { name: /How HomeVision works/ })
    expect(link).toHaveAttribute('href', '/how-it-works/')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
  })
})
