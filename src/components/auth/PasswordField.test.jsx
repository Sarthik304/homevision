// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { useState } from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import PasswordField from './PasswordField'
import { getColors } from '../../theme'

const color = getColors(false)

function Field(props) {
  const [value, setValue] = useState('')
  return <PasswordField label="Password" value={value} onChange={setValue} color={color} {...props} />
}

describe('PasswordField', () => {
  it('hides the password to begin with, in a box labelled for it', () => {
    render(<Field />)
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')
  })

  it('puts what it is given at the end of the label line (the sign-in puts Forgot password? there, always in view)', () => {
    render(<Field labelAside={<button type="button">Forgot password?</button>} />)
    const label = screen.getByText('Password', { selector: 'label' })
    expect(label.parentElement).toContainElement(screen.getByRole('button', { name: 'Forgot password?' }))
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })

  it('has a button to show it that says whether it is on (aria-pressed), and hides it again', () => {
    render(<Field />)
    const input = screen.getByLabelText('Password')
    const toggle = screen.getByRole('button', { name: 'Show password' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(toggle).toHaveAttribute('type', 'button') // (it must not submit the form)

    fireEvent.change(input, { target: { value: 'hunter22' } })
    fireEvent.click(toggle)
    expect(input).toHaveAttribute('type', 'text')
    expect(input).toHaveValue('hunter22') // (what was typed is still there)
    expect(toggle).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(toggle)
    expect(input).toHaveAttribute('type', 'password')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
  })

  it('has a button for each box, each working alone', () => {
    render(
      <>
        <Field label="New password" />
        <Field label="Type it again" />
      </>
    )
    const [first, second] = screen.getAllByRole('button', { name: 'Show password' })
    fireEvent.click(first)
    expect(screen.getByLabelText('New password')).toHaveAttribute('type', 'text')
    expect(screen.getByLabelText('Type it again')).toHaveAttribute('type', 'password')
    expect(second).toHaveAttribute('aria-pressed', 'false')
  })

  it('does not get in the way of the password manager or the keyboard', () => {
    render(<Field autoComplete="new-password" />)
    const input = screen.getByLabelText('Password')
    expect(input).toHaveAttribute('autocomplete', 'new-password')
    expect(input).toHaveAttribute('autocapitalize', 'off')
    expect(input).toHaveAttribute('spellcheck', 'false')
  })

  it('shows its hint, tied to the box', () => {
    render(<Field hint="At least 6 characters." />)
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('At least 6 characters.')
  })
})
