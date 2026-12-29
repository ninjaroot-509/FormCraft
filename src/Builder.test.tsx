import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { Builder } from './Builder'
import { parseFormSchema } from './schema'

afterEach(cleanup)

test('edits labels and requirements, previews and exports without changing references', async () => {
  const user = userEvent.setup()
  const original = { fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', showWhen: { field: 'choice', equals: 'yes' } },
  ], steps: [['choice'], ['detail']] }
  render(<Builder initialSchema={original} />)
  const editor = screen.getByRole('group', { name: 'choice' })
  await user.clear(within(editor).getByLabelText('Libellé'))
  await user.type(within(editor).getByLabelText('Libellé'), 'Selection')
  await user.click(within(editor).getByLabelText('Champ requis'))
  expect(screen.getByRole('textbox', { name: /Selection/ })).toBeRequired()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const json = (screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value
  expect(parseFormSchema(json)).toEqual({ ...original, fields: [{ ...original.fields[0], label: 'Selection', required: true }, original.fields[1]] })
  expect(original.fields[0].label).toBe('Choice')
  await user.type(screen.getByRole('textbox', { name: /Selection/ }), 'yes')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.getByRole('textbox', { name: 'Detail' })).toBeInTheDocument()
})

test('does not export invalid drafts', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'name', label: 'Name' }] }} />)
  await user.clear(screen.getByLabelText('Libellé'))
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(screen.queryByLabelText('Schéma JSON')).not.toBeInTheDocument()
})

test('adds a unique text field to a selected step and preserves conditional references through export', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', showWhen: { field: 'choice', equals: 'yes' } },
  ], steps: [['choice'], ['detail']] }} />)
  await user.type(screen.getByLabelText('Nom du nouveau champ'), 'choice')
  await user.type(screen.getByLabelText('Libellé du nouveau champ'), 'Extra')
  await user.click(screen.getByRole('button', { name: 'Ajouter le champ' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  await user.clear(screen.getByLabelText('Nom du nouveau champ'))
  await user.type(screen.getByLabelText('Nom du nouveau champ'), 'extra')
  await user.selectOptions(screen.getByLabelText('Étape'), '0')
  await user.click(screen.getByRole('button', { name: 'Ajouter le champ' }))
  expect(screen.getByRole('textbox', { name: 'Extra' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const json = (screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value
  const imported = parseFormSchema(json)
  expect(imported.steps).toEqual([['choice', 'extra'], ['detail']])
  expect(imported.fields.map(field => field.name)).toEqual(['choice', 'extra', 'detail'])
  expect(imported.fields[2].showWhen).toEqual({ field: 'choice', equals: 'yes' })
})

test('rejects invalid field names when adding to a single-step form', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'name', label: 'Name' }] }} />)
  await user.type(screen.getByLabelText('Nom du nouveau champ'), 'bad name')
  await user.type(screen.getByLabelText('Libellé du nouveau champ'), 'Extra')
  await user.click(screen.getByRole('button', { name: 'Ajouter le champ' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'bad name' })).not.toBeInTheDocument()
})

test('adds and round-trips a text field without explicit steps', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'name', label: 'Name' }] }} />)
  await user.type(screen.getByLabelText('Nom du nouveau champ'), 'email')
  await user.type(screen.getByLabelText('Libellé du nouveau champ'), 'Email')
  await user.click(screen.getByRole('button', { name: 'Ajouter le champ' }))
  expect(screen.getByRole('textbox', { name: 'Email' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.fields[1]).toEqual({ name: 'email', label: 'Email', type: 'text' })
  expect(imported.steps).toBeUndefined()
})
