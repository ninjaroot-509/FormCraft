import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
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

test('edits accessible field help, exports it and removes it when cleared', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'name', label: 'Name' }] }} />)
  const help = screen.getByLabelText('Texte d’aide facultatif')
  await user.type(help, 'Enter your full name')
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription('Enter your full name')
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  expect(parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value).fields[0].description).toBe('Enter your full name')
  await user.clear(help)
  expect(screen.getByRole('textbox', { name: 'Name' })).not.toHaveAttribute('aria-describedby')
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  expect(parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value).fields[0]).not.toHaveProperty('description')
  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription('Enter your full name')
})

test('changes field type while preserving preview values and round trips through export and history', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'name', label: 'Name', required: true }] }} />)
  await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Alice')
  await user.selectOptions(screen.getByLabelText('Type de champ'), 'textarea')
  expect(screen.getByRole('textbox', { name: /Name/ }).tagName).toBe('TEXTAREA')
  expect(screen.getByRole('textbox', { name: /Name/ })).toHaveValue('Alice')
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  expect(parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value).fields[0].type).toBe('textarea')
  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(screen.getByRole('textbox', { name: /Name/ }).tagName).toBe('INPUT')
  await user.click(screen.getByRole('button', { name: 'Rétablir' }))
  expect(screen.getByRole('textbox', { name: /Name/ }).tagName).toBe('TEXTAREA')
})

test('associates invalid label guidance with the affected editor and clears it on correction', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'first', label: 'First' }, { name: 'second', label: 'Second' }] }} />)
  const first = within(screen.getByRole('group', { name: 'first' })).getByLabelText('Libellé')
  const second = within(screen.getByRole('group', { name: 'second' })).getByLabelText('Libellé')
  await user.clear(first)
  expect(first).toHaveAttribute('aria-invalid', 'true')
  expect(first).toHaveAccessibleDescription(/entre 1 et 200/)
  expect(second).toHaveAttribute('aria-invalid', 'false')
  await user.type(first, 'Corrected')
  expect(first).toHaveAttribute('aria-invalid', 'false')
  expect(first).not.toHaveAttribute('aria-describedby')
  fireEvent.change(first, { target: { value: 'x'.repeat(201) } })
  expect(first).toHaveAccessibleDescription(/entre 1 et 200/)
  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(first).toHaveAttribute('aria-invalid', 'false')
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

test('blocks deletion of a condition source and preserves preview and export', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', showWhen: { field: 'choice', equals: 'yes' } },
  ] }} />)
  await user.click(screen.getByRole('button', { name: 'Supprimer choice' }))
  expect(screen.getByRole('alert')).toHaveTextContent('detail')
  await user.type(screen.getByRole('textbox', { name: 'Choice' }), 'yes')
  expect(screen.getByRole('textbox', { name: 'Detail' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  expect(parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value).fields).toHaveLength(2)
})

test('removes an unreferenced field and round-trips the updated wizard', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'first', label: 'First' }, { name: 'extra', label: 'Extra' }, { name: 'last', label: 'Last' },
  ], steps: [['first', 'extra'], ['last']] }} />)
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.getByRole('textbox', { name: 'Last' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Supprimer extra' }))
  expect(screen.queryByRole('group', { name: 'extra' })).not.toBeInTheDocument()
  expect(screen.getByLabelText('Nom du nouveau champ')).toHaveFocus()
  expect(screen.getByRole('textbox', { name: 'First' })).toBeInTheDocument()
  expect(screen.queryByRole('textbox', { name: 'Extra' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.steps).toEqual([['first'], ['last']])
  expect(imported.fields.map(field => field.name)).toEqual(['first', 'last'])
})

test('blocks deletion of the last field in a step or form', async () => {
  const user = userEvent.setup()
  const { unmount } = render(<Builder initialSchema={{ fields: [{ name: 'first', label: 'First' }, { name: 'last', label: 'Last' }], steps: [['first'], ['last']] }} />)
  await user.click(screen.getByRole('button', { name: 'Supprimer last' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'last' })).toBeInTheDocument()
  unmount()
  render(<Builder initialSchema={{ fields: [{ name: 'only', label: 'Only' }] }} />)
  await user.click(screen.getByRole('button', { name: 'Supprimer only' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'only' })).toBeInTheDocument()
})

test('reorders fields with keyboard and round-trips valid step order', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'first', label: 'First' }, { name: 'second', label: 'Second' }, { name: 'last', label: 'Last' },
  ], steps: [['first', 'second'], ['last']] }} />)
  const move = screen.getByRole('button', { name: 'Monter second' })
  move.focus()
  await user.keyboard('{Enter}')
  expect(move).toHaveFocus()
  expect(screen.getAllByRole('group').slice(0, 3).map(item => within(item).getByRole('button', { name: /Supprimer/ }).getAttribute('aria-label'))).toEqual(['Supprimer second', 'Supprimer first', 'Supprimer last'])
  expect(screen.getByRole('status', { name: 'Déplacement des champs' })).toHaveTextContent('second déplacé')
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.steps).toEqual([['second', 'first'], ['last']])
  expect(imported.fields.map(field => field.name)).toEqual(['second', 'first', 'last'])
  expect(screen.getByRole('textbox', { name: 'Second' })).toBeInTheDocument()
})

test('rejects moves across steps or before a showWhen dependency', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'source', label: 'Source' },
    { name: 'dependent', label: 'Dependent', showWhen: { field: 'source', equals: 'yes' } },
    { name: 'last', label: 'Last' },
  ], steps: [['source', 'dependent'], ['last']] }} />)
  await user.click(screen.getByRole('button', { name: 'Monter dependent' }))
  expect(screen.getByRole('status', { name: 'Déplacement des champs' })).toHaveTextContent('ordre ou schéma invalide')
  await user.click(screen.getByRole('button', { name: 'Descendre dependent' }))
  expect(screen.getByRole('status', { name: 'Déplacement des champs' })).toHaveTextContent('limite de l’étape')
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.fields.map(field => field.name)).toEqual(['source', 'dependent', 'last'])
  expect(imported.fields[1].showWhen).toEqual({ field: 'source', equals: 'yes' })
})

test('edits and removes conditions using only earlier fields with preview and round-trip', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'choice', label: 'Choice' }, { name: 'detail', label: 'Detail' }, { name: 'later', label: 'Later' },
  ] }} />)
  const editor = screen.getByRole('group', { name: 'detail' })
  const condition = within(editor).getByLabelText('Afficher si')
  expect(within(condition).getByRole('option', { name: 'Choice (choice)' })).toBeInTheDocument()
  expect(within(condition).queryByRole('option', { name: 'Later (later)' })).not.toBeInTheDocument()
  await user.selectOptions(condition, 'choice')
  await user.type(within(editor).getByLabelText('Valeur attendue'), 'yes')
  expect(screen.queryByRole('textbox', { name: 'Detail' })).not.toBeInTheDocument()
  await user.type(screen.getByRole('textbox', { name: 'Choice' }), 'yes')
  expect(screen.getByRole('textbox', { name: 'Detail' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  let imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.fields[1].showWhen).toEqual({ field: 'choice', equals: 'yes' })
  await user.selectOptions(condition, '')
  expect(within(editor).queryByLabelText('Valeur attendue')).not.toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: 'Detail' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.fields[1].showWhen).toBeUndefined()
})

test('renames a field atomically across steps and conditions, preview and JSON', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', showWhen: { field: 'choice', equals: 'yes' } },
  ], steps: [['choice'], ['detail']] }} />)
  const editor = screen.getByRole('group', { name: 'choice' })
  const name = within(editor).getByLabelText('Nouveau nom')
  await user.clear(name); await user.type(name, 'answer')
  await user.click(within(editor).getByRole('button', { name: 'Renommer choice' }))
  expect(screen.getByRole('group', { name: 'answer' })).toBeInTheDocument()
  expect(within(screen.getByRole('group', { name: 'answer' })).getByLabelText('Nouveau nom')).toHaveFocus()
  await user.type(screen.getByRole('textbox', { name: 'Choice' }), 'yes')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.getByRole('textbox', { name: 'Detail' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.steps).toEqual([['answer'], ['detail']])
  expect(imported.fields.map(field => field.name)).toEqual(['answer', 'detail'])
  expect(imported.fields[1].showWhen).toEqual({ field: 'answer', equals: 'yes' })
})

test.each(['detail', 'bad name'])('rejects invalid or duplicate rename %s without changing schema', async newName => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', showWhen: { field: 'choice', equals: 'yes' } },
  ], steps: [['choice'], ['detail']] }} />)
  const editor = screen.getByRole('group', { name: 'choice' })
  const name = within(editor).getByLabelText('Nouveau nom')
  await user.clear(name); await user.type(name, newName)
  await user.click(within(editor).getByRole('button', { name: 'Renommer choice' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(name).toHaveValue(newName)
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.steps).toEqual([['choice'], ['detail']])
  expect(imported.fields[1].showWhen?.field).toBe('choice')
})

test('creates a nonempty step with a field and preserves conditions in preview and JSON', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', showWhen: { field: 'choice', equals: 'yes' } },
  ] }} />)
  await user.type(screen.getByLabelText('Nom du nouveau champ'), 'last')
  await user.type(screen.getByLabelText('Libellé du nouveau champ'), 'Last')
  await user.selectOptions(screen.getByLabelText('Étape'), '-1')
  const add = screen.getByRole('button', { name: 'Ajouter le champ' })
  add.focus(); await user.keyboard('{Enter}')
  expect(screen.getByRole('group', { name: 'last' })).toBeInTheDocument()
  await user.type(screen.getByRole('textbox', { name: 'Choice' }), 'yes')
  expect(screen.getByRole('textbox', { name: 'Detail' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.getByRole('textbox', { name: 'Last' })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.steps).toEqual([['choice', 'detail'], ['last']])
  expect(imported.fields[1].showWhen).toEqual({ field: 'choice', equals: 'yes' })
})

test('rejects an invalid first field without creating an empty step', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'first', label: 'First' }], steps: [['first']] }} />)
  await user.type(screen.getByLabelText('Nom du nouveau champ'), 'first')
  await user.type(screen.getByLabelText('Libellé du nouveau champ'), 'Duplicate')
  await user.selectOptions(screen.getByLabelText('Étape'), '-1')
  await user.click(screen.getByRole('button', { name: 'Ajouter le champ' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.steps).toEqual([['first']])
  expect(imported.fields).toHaveLength(1)
})

test('appends a new step to an existing wizard', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'first', label: 'First' }, { name: 'second', label: 'Second' }], steps: [['first'], ['second']] }} />)
  await user.type(screen.getByLabelText('Nom du nouveau champ'), 'third')
  await user.type(screen.getByLabelText('Libellé du nouveau champ'), 'Third')
  await user.selectOptions(screen.getByLabelText('Étape'), '-1')
  await user.click(screen.getByRole('button', { name: 'Ajouter le champ' }))
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.steps).toEqual([['first'], ['second'], ['third']])
})

test('preserves imported groups and rejects moves that split them', async () => {
  const user = userEvent.setup()
  const schema = {fields:[{name:'a',label:'A',group:'Details'},{name:'b',label:'B',group:'Details'},{name:'c',label:'C'}]}
  render(<Builder initialSchema={schema}/>)
  expect(screen.getByRole('group',{name:'Details'})).toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Descendre a'}))
  await user.click(screen.getByRole('button',{name:'Descendre a'}))
  expect(screen.getByRole('status',{name:'Déplacement des champs'})).toHaveTextContent('Déplacement impossible')
  await user.click(screen.getByRole('button',{name:'Exporter le schéma'}))
  expect(parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value).fields).toEqual([schema.fields[1],schema.fields[0],schema.fields[2]])
})

test('creates, renames and removes visual groups without losing fields', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{name:'a',label:'A'},{name:'b',label:'B'},{name:'c',label:'C'}], steps:[['a','b'],['c']] }}/>)
  await user.type(screen.getByLabelText('Légende du groupe'), 'Details')
  await user.selectOptions(screen.getByLabelText('Dernier champ'), 'c')
  await user.click(screen.getByRole('button',{name:'Enregistrer le groupe'}))
  expect(screen.getByText(/Groupe invalide/)).toBeInTheDocument()
  await user.selectOptions(screen.getByLabelText('Dernier champ'), 'b')
  await user.click(screen.getByRole('button',{name:'Enregistrer le groupe'}))
  expect(screen.getByRole('group',{name:'Details'})).toBeInTheDocument()
  await user.clear(screen.getByLabelText('Légende du groupe'))
  await user.type(screen.getByLabelText('Légende du groupe'), 'Contact')
  await user.click(screen.getByRole('button',{name:'Enregistrer le groupe'}))
  await user.click(screen.getByRole('button',{name:'Exporter le schéma'}))
  let result = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(result.fields.map(field => field.group)).toEqual(['Contact','Contact',undefined])
  await user.click(screen.getByRole('button',{name:'Supprimer le groupe Contact'}))
  expect(screen.queryByRole('group',{name:'Contact'})).not.toBeInTheDocument()
  expect(screen.getByLabelText('Légende du groupe')).toHaveFocus()
  await user.click(screen.getByRole('button',{name:'Exporter le schéma'}))
  result = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(result.fields.map(field => field.name)).toEqual(['a','b','c'])
  expect(result.fields.every(field => !field.group)).toBe(true)
})

test('undo and redo restore groups and steps, clear preview values, and discard redo after an edit', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields:[{name:'a',label:'A',group:'Details'},{name:'b',label:'B',group:'Details'},{name:'c',label:'C'}],steps:[['a','b'],['c']] }}/>)
  await user.type(screen.getByRole('textbox',{name:'A'}), 'private answer')
  await user.click(screen.getByRole('button',{name:'Supprimer le groupe Details'}))
  await user.click(screen.getByRole('button',{name:'Supprimer b'}))
  const undo = screen.getByRole('button',{name:'Annuler'})
  const redo = screen.getByRole('button',{name:'Rétablir'})
  undo.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('textbox',{name:'B'})).toBeInTheDocument()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('group',{name:'Details'})).toBeInTheDocument()
  expect(screen.getByRole('textbox',{name:'A'})).toHaveValue('')
  await user.click(screen.getByRole('button',{name:'Exporter le schéma'}))
  let result = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(result.steps).toEqual([['a','b'],['c']])
  expect(result.fields.map(field => field.group)).toEqual(['Details','Details',undefined])
  await user.click(redo)
  expect(screen.queryByRole('group',{name:'Details'})).not.toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Supprimer b'}))
  expect(redo).toBeDisabled()
  await user.click(screen.getByRole('button',{name:'Exporter le schéma'}))
  result = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(result.steps).toEqual([['a'],['c']])
})

test('undo discards an invalid label draft without recording it for redo', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{fields:[{name:'a',label:'Alpha'}]}} />)
  const editor = screen.getByRole('group',{name:'a'})
  await user.clear(within(editor).getByLabelText('Libellé'))
  await user.click(screen.getByRole('button',{name:'Annuler'}))
  expect(within(editor).getByLabelText('Libellé')).toHaveValue('Alpha')
  expect(screen.getByRole('button',{name:'Rétablir'})).toBeDisabled()
})


test('limits undo history to fifty valid states', () => {
  render(<Builder initialSchema={{fields:[{name:'a',label:'0'}]}} />)
  const label = within(screen.getByRole('group',{name:'a'})).getByLabelText('Libellé')
  for (let index = 1; index <= 55; index++) fireEvent.change(label, {target:{value:String(index)}})
  const undo = screen.getByRole('button',{name:'Annuler'})
  for (let index = 0; index < 50; index++) fireEvent.click(undo)
  expect(label).toHaveValue('5')
  expect(undo).toBeDisabled()
})

test('previews validated import, cancels without loss, and supports undo after confirmation', async () => {
  const user = userEvent.setup()
  const original = {fields:[{name:'a',label:'A',group:'Old'},{name:'b',label:'B',group:'Old'}],steps:[['a','b']]}
  const replacement = {fields:[{name:'a',label:'Renamed'},{name:'c',label:'C',group:'New'}],steps:[['a'],['c']]}
  render(<Builder initialSchema={original}/>)
  await user.type(screen.getByRole('textbox',{name:'A'}),'answer')
  const input = screen.getByLabelText('Schéma JSON à importer')
  await user.type(input, 'invalid json')
  await user.click(screen.getByRole('button',{name:'Prévisualiser l’import'}))
  expect(screen.getByRole('alert')).toHaveTextContent('Import invalide')
  expect(screen.getByRole('textbox',{name:'A'})).toHaveValue('answer')
  await user.clear(input)
  await user.paste(JSON.stringify(replacement))
  await user.click(screen.getByRole('button',{name:'Prévisualiser l’import'}))
  let preview = screen.getByRole('region',{name:'Aperçu des changements'})
  expect(within(preview).getByText('Champs ajoutés : c')).toBeInTheDocument()
  expect(within(preview).getByText('Champs supprimés : b')).toBeInTheDocument()
  expect(within(preview).getByText('Champs modifiés : a')).toBeInTheDocument()
  expect(within(preview).getByText('Nouvelles étapes : Étape 1 : a ; Étape 2 : c')).toBeInTheDocument()
  expect(within(preview).getByText('Nouveaux groupes : New : c')).toBeInTheDocument()
  await user.click(within(preview).getByRole('button',{name:'Annuler l’import'}))
  expect(input).toHaveFocus()
  expect(screen.getByRole('textbox',{name:'A'})).toHaveValue('answer')
  await user.click(screen.getByRole('button',{name:'Prévisualiser l’import'}))
  preview = screen.getByRole('region',{name:'Aperçu des changements'})
  await user.click(within(preview).getByRole('button',{name:'Confirmer le remplacement'}))
  expect(screen.getByRole('textbox',{name:'Renamed'})).toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Annuler'}))
  await user.click(screen.getByRole('button',{name:'Exporter le schéma'}))
  expect(parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)).toEqual(original)
  expect(screen.getByRole('textbox',{name:'A'})).toHaveValue('')
})

test('does not replace an invalid current draft during import preview', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{fields:[{name:'a',label:'A'}]}}/>)
  await user.clear(within(screen.getByRole('group',{name:'a'})).getByLabelText('Libellé'))
  const input = screen.getByLabelText('Schéma JSON à importer')
  await user.click(input)
  await user.paste('{"fields":[{"name":"b","label":"B"}]}')
  await user.click(screen.getByRole('button',{name:'Prévisualiser l’import'}))
  expect(screen.getByRole('button',{name:'Confirmer le remplacement'})).toBeDisabled()
  expect(screen.getByText('Corrigez le schéma actuel avant de le remplacer.')).toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Annuler l’import'}))
  expect(within(screen.getByRole('group',{name:'a'})).getByLabelText('Libellé')).toHaveValue('')
})

test('configures select options in the builder, previews and exports the schema', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'country', label: 'Country', required: true }] }} />)
  const editor = screen.getByRole('group', { name: 'country' })
  await user.selectOptions(within(editor).getByLabelText('Type de champ'), 'select')
  const first = within(editor).getByRole('group', { name: 'Option 1' })
  await user.clear(within(first).getByLabelText('Valeur'))
  await user.type(within(first).getByLabelText('Valeur'), 'ht')
  await user.clear(within(first).getByLabelText('Libellé'))
  await user.type(within(first).getByLabelText('Libellé'), 'Haiti')
  await user.click(within(editor).getByRole('button', { name: 'Ajouter une option' }))
  const second = within(editor).getByRole('group', { name: 'Option 2' })
  await user.clear(within(second).getByLabelText('Valeur'))
  await user.type(within(second).getByLabelText('Valeur'), 'jm')
  await user.clear(within(second).getByLabelText('Libellé'))
  await user.type(within(second).getByLabelText('Libellé'), 'Jamaica')
  const preview = screen.getByRole('complementary', { name: 'Aperçu' })
  const choice = within(preview).getByRole('combobox', { name: /country/i })
  await user.selectOptions(choice, 'ht')
  await user.click(within(preview).getByRole('button', { name: 'Envoyer' }))
  expect(within(preview).getByRole('status')).toHaveTextContent('soumis')
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.fields[0]).toMatchObject({ type: 'select', options: [{ value: 'ht', label: 'Haiti' }, { value: 'jm', label: 'Jamaica' }] })
})

test('rejects duplicate option values, keeps focus on edits, and restores choices through undo', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'choice', label: 'Choice', type: 'select', options: [{ value: 'one', label: 'One' }] }] }} />)
  const editor = screen.getByRole('group', { name: 'choice' })
  await user.click(within(editor).getByRole('button', { name: 'Ajouter une option' }))
  let second = within(editor).getByRole('group', { name: 'Option 2' })
  const value = within(second).getByLabelText('Valeur')
  expect(value).toHaveFocus()
  await user.clear(value)
  await user.type(value, 'one')
  expect(value).toHaveAttribute('aria-invalid', 'true')
  expect(value).toHaveAccessibleDescription(/Valeur unique/)
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  expect(screen.queryByLabelText('Schéma JSON')).not.toBeInTheDocument()
  await user.clear(value)
  await user.type(value, 'two')
  expect(value).toHaveAttribute('aria-invalid', 'false')
  second = within(editor).getByRole('group', { name: 'Option 2' })
  await user.click(within(second).getByRole('button', { name: 'Supprimer l’option 2' }))
  expect(within(within(editor).getByRole('group', { name: 'Option 1' })).getByLabelText('Valeur')).toHaveFocus()
  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(within(editor).getByRole('group', { name: 'Option 2' })).toBeInTheDocument()
})

test('keeps length constraints when changing to select and restores options through undo', async () => {
  const user = userEvent.setup()
  render(<Builder initialSchema={{ fields: [{ name: 'choice', label: 'Choice', minLength: 2, maxLength: 8 }] }} />)
  const editor = screen.getByRole('group', { name: 'choice' })
  await user.selectOptions(within(editor).getByLabelText('Type de champ'), 'select')
  await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
  const imported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
  expect(imported.fields[0]).toMatchObject({ type: 'select', minLength: 2, maxLength: 8, options: [{ value: 'option1', label: 'Option 1' }] })
  await user.selectOptions(within(editor).getByLabelText('Type de champ'), 'text')
  expect(within(editor).queryByRole('group', { name: 'Options' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Annuler' }))
  expect(within(editor).getByRole('group', { name: 'Option 1' })).toBeInTheDocument()
})

test('dragging reorders fields and steps; a cross-step drop is rejected', async () => {
  const originalPointerEvent = window.PointerEvent
  const originalElementFromPoint = document.elementFromPoint
  const originalCapture = HTMLElement.prototype.setPointerCapture
  Object.defineProperty(window, 'PointerEvent', { configurable: true, value: MouseEvent })
  Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: () => {} })
  let target: Element | null = null
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: () => target })
  try {
    const user = userEvent.setup()
    const { container } = render(<Builder initialSchema={{ fields: [
      { name: 'first', label: 'First' }, { name: 'second', label: 'Second' }, { name: 'third', label: 'Third' },
    ], steps: [['first', 'second'], ['third']] }} />)
    const drag = (source: string, destination: string) => {
      const handle = container.querySelector(`[data-field-name="${source}"] .drag-handle`)!
      target = container.querySelector(`[data-field-name="${destination}"]`)
      fireEvent.pointerDown(handle, { button: 0, clientX: 10, clientY: 100 })
      fireEvent.pointerMove(handle, { clientX: 20, clientY: 110 })
      fireEvent.pointerUp(handle, { clientX: 20, clientY: 110 })
    }
    drag('first', 'second')
    await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
    let exported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
    expect(exported.fields.map(field => field.name)).toEqual(['second', 'first', 'third'])
    expect(exported.steps).toEqual([['second', 'first'], ['third']])
    drag('first', 'third')
    expect(screen.getByRole('status', { name: 'Déplacement des champs' })).toHaveTextContent('limite de l’étape')
    await user.click(screen.getByRole('button', { name: 'Exporter le schéma' }))
    exported = parseFormSchema((screen.getByLabelText('Schéma JSON') as HTMLTextAreaElement).value)
    expect(exported.fields.map(field => field.name)).toEqual(['second', 'first', 'third'])
  } finally {
    Object.defineProperty(window, 'PointerEvent', { configurable: true, value: originalPointerEvent })
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: originalElementFromPoint })
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value: originalCapture })
  }
})
