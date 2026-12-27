import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Form } from './Form'

test('rejects a blank required field and submits a valid value', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [{ name: 'name', label: 'Nom', required: true }] }} onSubmit={onSubmit} />)
  const input = screen.getByRole('textbox', { name: /nom/i })
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).not.toHaveBeenCalled()
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByRole('alert')).toHaveTextContent('Ce champ est requis.')
  await user.type(input, 'Stanley')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenCalledOnce()
  expect(onSubmit).toHaveBeenCalledWith({ name: 'Stanley' })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})
