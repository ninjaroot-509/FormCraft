import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Form } from './Form'
import { parseFormSchema } from './schema'

test('renders and submits a validated imported schema', async () => {
  const imported = parseFormSchema('{"fields":[{"name":"email","label":"Email","required":true}]}')
  const onSubmit = vi.fn()
  const user = userEvent.setup()
  render(<Form schema={imported} onSubmit={onSubmit} />)
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).not.toHaveBeenCalled()
  await user.type(screen.getByRole('textbox', { name: /email/i }), 'a@example.com')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenCalledWith({ email: 'a@example.com' })
})

test.each([
  '{',
  JSON.stringify({ fields: [] }),
  JSON.stringify({ fields: [{ name: 'constructor', label: 'X' }] }),
  JSON.stringify({ fields: [{ name: '__proto__', label: 'X' }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A' }, { name: 'a', label: 'B' }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A', type: 'script' }] }),
  JSON.stringify({ fields: [{ name: 'a', label: ' ', required: 'yes' }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A', showWhen: { field: 'a', equals: 'x' } }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A', showWhen: { field: 'b', equals: 'x' } }, { name: 'b', label: 'B' }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A' }, { name: 'b', label: 'B', showWhen: { field: 'missing', equals: 'x' } }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A' }, { name: 'b', label: 'B', showWhen: { field: 'a', equals: 'x', extra: true } }] }),
  JSON.stringify({ fields: Array.from({ length: 101 }, (_, i) => ({ name: `f${i}`, label: 'X' })) }),
  ' '.repeat(100_001),
])('rejects an invalid imported schema', input => {
  expect(() => parseFormSchema(input)).toThrow()
})

test('accepts a condition referring to a preceding imported field', () => {
  const fields = [{ name: 'a', label: 'A' }, { name: 'b', label: 'B', showWhen: { field: 'a', equals: 'x' } }]
  expect(parseFormSchema(JSON.stringify({ fields }))).toEqual({ fields })
})
