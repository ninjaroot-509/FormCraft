import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { Form } from './Form'
import { exportFormSchema, parseFormSchema } from './schema'

afterEach(cleanup)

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
  JSON.stringify({ fields: [{ name: 'a', label: 'A', description: ' ' }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A', description: 'x'.repeat(1001) }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A', minLength: 4, maxLength: 3 }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A', maxLength: -1 }] }),
  JSON.stringify({ fields: [{ name: 'a', label: 'A', minLength: 1.5 }] }),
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

test('imports and submits a conditional multiline field', async () => {
  const imported = parseFormSchema(JSON.stringify({ fields: [
    { name: 'choice', label: 'Choice', type: 'text' },
    { name: 'notes', label: 'Notes', type: 'textarea', required: true, showWhen: { field: 'choice', equals: 'yes' } },
  ] }))
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={imported} onSubmit={onSubmit} />)
  expect(screen.queryByRole('textbox', { name: /notes/i })).not.toBeInTheDocument()
  await user.type(screen.getByRole('textbox', { name: /choice/i }), 'yes')
  const notes = screen.getByRole('textbox', { name: /notes/i })
  expect(notes.tagName).toBe('TEXTAREA')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(notes).toHaveAttribute('aria-invalid', 'true')
  expect(onSubmit).not.toHaveBeenCalled()
  await user.type(notes, 'first{enter}second')
  expect(notes).toHaveAttribute('aria-invalid', 'false')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenCalledWith({ choice: 'yes', notes: 'first\nsecond' })
})

test('exports and reimports a schema including conditions and multiline fields', () => {
  const original = { fields: [
    { name: 'choice', label: 'Choice', type: 'text' as const },
    { name: 'notes', label: 'Notes', type: 'textarea' as const, required: true, showWhen: { field: 'choice', equals: 'yes' } },
  ] }
  expect(parseFormSchema(exportFormSchema(original))).toEqual(original)
})

test('rejects invalid schemas and serialized schemas beyond the import limit', () => {
  expect(() => exportFormSchema({ fields: [{ name: 'a', label: 'A' }, { name: 'a', label: 'B' }] })).toThrow()
  expect(() => exportFormSchema({ fields: [{ name: 'a', label: 'A', showWhen: { field: 'missing', equals: 'x' } }] })).toThrow()
  const fields = Array.from({ length: 100 }, (_, index) => ({ name: `f${index}`, label: '\\'.repeat(200) }))
  expect(() => exportFormSchema({ fields: fields.map((item, index) => ({ ...item, ...(index && { showWhen: { field: 'f0', equals: '\\'.repeat(1000) } }) })) })).toThrow('Schema is too large')
})

test('links imported help and errors to a conditional textarea', async () => {
  const schema = parseFormSchema(JSON.stringify({ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'notes', label: 'Notes', type: 'textarea', description: 'Explain your choice.', required: true, showWhen: { field: 'choice', equals: 'yes' } },
  ] }))
  const user = userEvent.setup()
  render(<Form schema={schema} onSubmit={vi.fn()} />)
  expect(screen.queryByText('Explain your choice.')).not.toBeInTheDocument()
  await user.type(screen.getByRole('textbox', { name: /choice/i }), 'yes')
  const notes = screen.getByRole('textbox', { name: /notes/i })
  expect(notes).toHaveAccessibleDescription('Explain your choice.')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(notes).toHaveAccessibleDescription('Explain your choice. Ce champ est requis.')
  await user.type(notes, 'ok')
  expect(notes).toHaveAccessibleDescription('Explain your choice.')
})

test('round-trips wizard steps and conditions and renders the imported wizard', async () => {
  const original = { fields: [
    { name: 'choice', label: 'Choice', required: true },
    { name: 'detail', label: 'Detail', required: true, showWhen: { field: 'choice', equals: 'yes' } },
  ], steps: [['choice'], ['detail']] }
  const imported = parseFormSchema(exportFormSchema(original))
  expect(imported).toEqual(original)
  const onSubmit = vi.fn()
  const user = userEvent.setup()
  render(<Form schema={imported} onSubmit={onSubmit} />)
  await user.type(screen.getByRole('textbox', { name: /choice/i }), 'yes')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).not.toHaveBeenCalled()
  await user.type(screen.getByRole('textbox', { name: /detail/i }), 'answer')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenCalledWith({ choice: 'yes', detail: 'answer' })
})

test.each([{ steps: [['missing']] }, { steps: [['choice', 'choice']] }, { steps: [['detail'], ['choice']] }, { steps: [[], ['choice', 'detail']] }])('rejects invalid imported step references $steps', ({ steps }) => {
  const fields = [{ name: 'choice', label: 'Choice' }, { name: 'detail', label: 'Detail' }]
  expect(() => parseFormSchema(JSON.stringify({ fields, steps }))).toThrow()
})

test('rejects an imported condition referring to a later step', () => {
  expect(() => parseFormSchema(JSON.stringify({ fields: [
    { name: 'first', label: 'First', showWhen: { field: 'later', equals: 'yes' } },
    { name: 'later', label: 'Later' },
  ], steps: [['first'], ['later']] }))).toThrow()
})

test('rejects renderer configuration from untrusted JSON', () => {
  expect(() => parseFormSchema('{"fields":[{"name":"test","label":"Test","render":"function(){}"}]}')).toThrow()
})

test('validates and roundtrips contiguous groups within one step', () => {
  const value = { fields: [{name:'a',label:'A',group:'Details'},{name:'b',label:'B',group:'Details'},{name:'c',label:'C'}], steps:[['a','b'],['c']] }
  expect(parseFormSchema(exportFormSchema(value))).toEqual(value)
  expect(() => parseFormSchema(JSON.stringify({fields:[{name:'a',label:'A',group:''}]}))).toThrow()
  expect(() => parseFormSchema(JSON.stringify({fields:[{name:'a',label:'A',group:'X'},{name:'b',label:'B'},{name:'c',label:'C',group:'X'}]}))).toThrow()
  expect(() => parseFormSchema(JSON.stringify({fields:[{name:'a',label:'A',group:'X'},{name:'b',label:'B',group:'X'}],steps:[['a'],['b']]}))).toThrow()
  expect(() => parseFormSchema(JSON.stringify({fields:[{name:'a',label:'A',group:{legend:'X'}}]}))).toThrow()
})

test('round-trips select options and rejects malformed choice fields', () => {
  const original = { fields: [{ name: 'country', label: 'Country', type: 'select' as const, required: true, options: [{ value: 'ht', label: 'Haïti' }, { value: 'jm', label: 'Jamaica' }] }] }
  expect(parseFormSchema(exportFormSchema(original))).toEqual(original)
  for (const field of [
    { name: 'x', label: 'X', type: 'select' },
    { name: 'x', label: 'X', type: 'select', options: [] },
    { name: 'x', label: 'X', type: 'select', options: [{ value: '', label: 'Empty' }] },
    { name: 'x', label: 'X', type: 'select', options: [{ value: ' x ', label: 'Whitespace' }] },
    { name: 'x', label: 'X', type: 'select', options: [{ value: 'x', label: '   ' }] },
    { name: 'x', label: 'X', type: 'select', options: [{ value: 'x'.repeat(201), label: 'X' }] },
    { name: 'x', label: 'X', type: 'select', options: Array.from({ length: 101 }, (_, i) => ({ value: `v${i}`, label: 'X' })) },
    { name: 'x', label: 'X', type: 'select', options: [{ value: 'x', label: 'X' }, { value: 'x', label: 'Duplicate' }] },
    { name: 'x', label: 'X', type: 'select', options: [{ value: 'x', label: 'X', extra: true }] },
    { name: 'x', label: 'X', type: 'text', options: [{ value: 'x', label: 'X' }] },
  ]) expect(() => parseFormSchema(JSON.stringify({ fields: [field] }))).toThrow()
})
