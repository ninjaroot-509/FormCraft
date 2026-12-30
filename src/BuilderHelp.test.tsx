import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { Builder } from './Builder'

afterEach(cleanup)
test('help stays associated with multiline validation, type changes and export', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'name', label: 'Name', required: true }] }} />)
  const editor = screen.getByRole('group', { name: 'name' })
  await user.type(within(editor).getByLabelText('Texte d’aide facultatif'), 'Full name')
  await user.selectOptions(within(editor).getByLabelText('Type de champ'), 'textarea')
  let preview = screen.getByRole('textbox', { name: /Name/ })
  expect(preview.tagName).toBe('TEXTAREA')
  expect(preview).toHaveAccessibleDescription('Full name')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(preview).toHaveFocus()
  expect(preview).toHaveAccessibleDescription('Full name Ce champ est requis.')
  await user.type(preview, 'Alice\nSmith')
  expect(preview).toHaveAccessibleDescription('Full name')
  await user.selectOptions(within(editor).getByLabelText('Type de champ'), 'text')
  preview = screen.getByRole('textbox', { name: /Name/ })
  expect(preview.tagName).toBe('INPUT')
  expect(preview).toHaveAccessibleDescription('Full name')
  await user.selectOptions(within(editor).getByLabelText('Type de champ'), 'textarea')
  expect(screen.getByRole('textbox', { name: /Name/ })).toHaveValue('Alice\nSmith')
})

test('a blank optional help draft does not erase preview answers', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'name', label: 'Name' }] }} />)
  await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Alice')
  await user.type(screen.getByLabelText('Texte d’aide facultatif'), ' ')
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Alice')
})


test('each builder exposes its preview as a separately named region', () => {
  const schema = { fields: [{ name: 'name', label: 'Name' }] }
  render(<><Builder initialSchema={schema} /><Builder initialSchema={schema} /></>)
  const previews = screen.getAllByRole('complementary', { name: 'Aperçu' })
  expect(previews).toHaveLength(2)
  expect(within(previews[0]).getByRole('textbox', { name: 'Name' })).toBeInTheDocument()
  expect(within(previews[1]).getByRole('textbox', { name: 'Name' })).toBeInTheDocument()
})
