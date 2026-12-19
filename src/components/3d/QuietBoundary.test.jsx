// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import QuietBoundary from './QuietBoundary'

function Boom() {
  throw new Error('download failed')
}

describe('QuietBoundary', () => {
  it('shows what it wraps when all is well', () => {
    render(<QuietBoundary>fine</QuietBoundary>)
    expect(screen.getByText('fine')).toBeInTheDocument()
  })

  it('shows nothing, and does not crash the page, when what it wraps throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}) // React logs the error it caught
    render(
      <div>
        <span>the rest of the page</span>
        <QuietBoundary>
          <Boom />
        </QuietBoundary>
      </div>
    )
    expect(screen.getByText('the rest of the page')).toBeInTheDocument()
    vi.restoreAllMocks()
  })
})
