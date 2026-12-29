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
