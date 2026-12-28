import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { Form } from './Form'

afterEach(cleanup)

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

test('handles field names that collide with object properties', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'constructor', label: 'Constructor', required: true },
    { name: '__proto__', label: 'Prototype', required: true },
    { name: 'toString', label: 'String', required: true },
  ] }} onSubmit={onSubmit} />)
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(screen.getAllByRole('alert')).toHaveLength(3)
  expect(onSubmit).not.toHaveBeenCalled()
  await user.type(screen.getByRole('textbox', { name: /constructor/i }), 'one')
  await user.type(screen.getByRole('textbox', { name: /prototype/i }), 'two')
  await user.type(screen.getByRole('textbox', { name: /string/i }), 'three')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenCalledOnce()
  expect(onSubmit.mock.calls[0][0]).toEqual(JSON.parse('{"constructor":"one","__proto__":"two","toString":"three"}'))
  expect(Object.hasOwn(onSubmit.mock.calls[0][0], '__proto__')).toBe(true)
})
