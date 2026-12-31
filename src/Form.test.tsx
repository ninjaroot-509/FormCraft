import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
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

test('conditionally renders, validates and submits only visible fields', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', required: true, showWhen: { field: 'choice', equals: 'yes' } },
    { name: 'extra', label: 'Extra', showWhen: { field: 'detail', equals: 'keep' } },
  ] }} onSubmit={onSubmit} />)
  expect(screen.queryByRole('textbox', { name: /detail/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenLastCalledWith({ choice: '' })
  await user.type(screen.getByRole('textbox', { name: /choice/i }), 'yes')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  expect(onSubmit).toHaveBeenCalledTimes(1)
  await user.type(screen.getByRole('textbox', { name: /detail/i }), 'keep')
  await user.type(screen.getByRole('textbox', { name: /extra/i }), 'saved')
  await user.clear(screen.getByRole('textbox', { name: /choice/i }))
  expect(screen.queryByRole('textbox', { name: /extra/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenLastCalledWith({ choice: '' })
  await user.type(screen.getByRole('textbox', { name: /choice/i }), 'yes')
  expect(screen.getByRole('textbox', { name: /detail/i })).toHaveValue('keep')
  expect(screen.getByRole('textbox', { name: /extra/i })).toHaveValue('saved')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenLastCalledWith({ choice: 'yes', detail: 'keep', extra: 'saved' })
})

test('clears only corrected required field errors while typing', async () => {
  const user = userEvent.setup()
  render(<Form schema={{ fields: [
    { name: 'first', label: 'First', required: true },
    { name: 'second', label: 'Second', required: true },
  ] }} onSubmit={vi.fn()} />)
  const first = screen.getByRole('textbox', { name: /first/i })
  const second = screen.getByRole('textbox', { name: /second/i })
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(first).toHaveAttribute('aria-describedby')
  expect(second).toHaveAttribute('aria-invalid', 'true')
  await user.type(first, ' ')
  expect(first).toHaveAttribute('aria-invalid', 'true')
  await user.type(first, 'x')
  expect(first).toHaveAttribute('aria-invalid', 'false')
  expect(first).not.toHaveAttribute('aria-describedby')
  expect(second).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getAllByRole('alert')).toHaveLength(1)
})

test('validates text lengths and updates errors as values are corrected', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'name', label: 'Name', required: true, minLength: 3, maxLength: 5 },
    { name: 'notes', label: 'Notes', type: 'textarea', minLength: 2 },
  ] }} onSubmit={onSubmit} />)
  const name = screen.getByRole('textbox', { name: /name/i })
  const notes = screen.getByRole('textbox', { name: /notes/i })
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(screen.getByRole('alert')).toHaveTextContent('requis')
  await user.type(name, 'ab')
  expect(screen.getByRole('alert')).toHaveTextContent('Minimum : 3')
  await user.type(name, 'c')
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenLastCalledWith({ name: 'abc', notes: '' })
  fireEvent.change(name, { target: { value: 'abcdef' } })
  await user.type(notes, 'x')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(screen.getAllByRole('alert')).toHaveLength(2)
  expect(name).toHaveAttribute('aria-invalid', 'true')
  fireEvent.change(name, { target: { value: 'abcde' } })
  await user.type(notes, 'y')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenLastCalledWith({ name: 'abcde', notes: 'xy' })
})

test('initial values drive conditions and validation without submitting unknown or hidden fields', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  const schema = { fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'detail', label: 'Detail', minLength: 3, showWhen: { field: 'choice', equals: 'yes' } },
    { name: 'hidden', label: 'Hidden', showWhen: { field: 'choice', equals: 'no' } },
  ] }
  const { rerender } = render(<Form schema={schema} initialValues={{ choice: 'yes', detail: 'ab', hidden: 'secret', unknown: 'ignored' }} onSubmit={onSubmit} />)
  expect(screen.getByRole('textbox', { name: /detail/i })).toHaveValue('ab')
  expect(screen.queryByRole('textbox', { name: /hidden/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('Minimum : 3')
  await user.type(screen.getByRole('textbox', { name: /detail/i }), 'c')
  rerender(<Form schema={schema} initialValues={{ choice: 'no' }} onSubmit={onSubmit} />)
  expect(screen.getByRole('textbox', { name: /choice/i })).toHaveValue('yes')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenCalledWith({ choice: 'yes', detail: 'abc' })
})

test('wizard validates each step, retains answers and respects conditions', async () => {
  const user = userEvent.setup()
  const submit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'choice', label: 'Choice', required: true },
    { name: 'detail', label: 'Detail', required: true, showWhen: { field: 'choice', equals: 'yes' } },
  ] }} steps={[["choice"], ["detail"]]} onSubmit={submit} />)
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  await user.type(screen.getByRole('textbox', { name: /choice/i }), 'yes')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  await user.type(screen.getByRole('textbox', { name: /detail/i }), 'saved')
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(screen.getByRole('textbox', { name: /choice/i })).toHaveValue('yes')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.getByRole('textbox', { name: /detail/i })).toHaveValue('saved')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(submit).toHaveBeenCalledWith({ choice: 'yes', detail: 'saved' })
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  await user.clear(screen.getByRole('textbox', { name: /choice/i }))
  await user.type(screen.getByRole('textbox', { name: /choice/i }), 'no')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.queryByRole('textbox', { name: /detail/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(submit).toHaveBeenLastCalledWith({ choice: 'no' })
})

test('navigates an entirely hidden intermediate step and updates it after going back', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'choice', label: 'Choice', required: true },
    { name: 'detail', label: 'Detail', required: true, showWhen: { field: 'choice', equals: 'yes' } },
    { name: 'last', label: 'Last' },
  ] }} steps={[[ 'choice' ], [ 'detail' ], [ 'last' ]]} onSubmit={onSubmit} />)
  await user.type(screen.getByRole('textbox', { name: 'Choice *' }), 'no')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.queryByRole('textbox', { name: /detail/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenLastCalledWith({ choice: 'no', last: '' })
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  await user.clear(screen.getByRole('textbox', { name: 'Choice *' }))
  await user.type(screen.getByRole('textbox', { name: 'Choice *' }), 'yes')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.getByRole('alert')).toBeInTheDocument()
  await user.type(screen.getByRole('textbox', { name: /detail/i }), 'kept')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(screen.getByRole('textbox', { name: /detail/i })).toHaveValue('kept')
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  await user.clear(screen.getByRole('textbox', { name: 'Choice *' }))
  await user.type(screen.getByRole('textbox', { name: 'Choice *' }), 'no')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(screen.queryByRole('textbox', { name: /detail/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenLastCalledWith({ choice: 'no', last: '' })
})

test('announces wizard steps and focuses the first visible invalid field with keyboard navigation', async () => {
  const user = userEvent.setup()
  render(<Form schema={{ fields: [
    { name: 'choice', label: 'Choice', required: true },
    { name: 'hidden', label: 'Hidden', required: true, showWhen: { field: 'choice', equals: 'yes' } },
    { name: 'first', label: 'First', required: true },
    { name: 'second', label: 'Second', required: true },
  ] }} steps={[[ 'choice' ], [ 'hidden', 'first', 'second' ]]} onSubmit={vi.fn()} />)
  expect(screen.getByRole('status')).toHaveTextContent('Étape 1 sur 2')
  await user.tab()
  await user.keyboard('no')
  await user.tab()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('status')).toHaveTextContent('Étape 2 sur 2')
  expect(screen.queryByRole('textbox', { name: /hidden/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(screen.getByRole('textbox', { name: /first/i })).toHaveFocus()
  await user.keyboard('valid')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(screen.getByRole('textbox', { name: /second/i })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(screen.getByRole('status')).toHaveTextContent('Étape 1 sur 2')
})

test('async validation blocks duplicate submission and ignores stale responses after edits', async () => {
  const user = userEvent.setup()
  let resolve!: (errors: Record<string, string>) => void
  const validateAsync = vi.fn(() => new Promise<Record<string, string>>(done => { resolve = done }))
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [{ name: 'name', label: 'Name' }] }} validateAsync={validateAsync} onSubmit={onSubmit} />)
  const input = screen.getByRole('textbox', { name: 'Name' })
  await user.type(input, 'old')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(screen.getByRole('button', { name: 'Envoyer' })).toBeDisabled()
  expect(validateAsync).toHaveBeenCalledTimes(1)
  await user.type(input, ' new')
  resolve({ name: 'obsolete' })
  expect(onSubmit).not.toHaveBeenCalled()
  expect(screen.queryByText('obsolete')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  resolve({})
  await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ name: 'old new' }))
})

test('async validation reports errors and rejected promises without submitting', async () => {
  const user = userEvent.setup()
  const validateAsync = vi.fn().mockResolvedValueOnce({ name: 'Indisponible' }).mockRejectedValueOnce(new Error('offline'))
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [{ name: 'name', label: 'Name' }] }} validateAsync={validateAsync} onSubmit={onSubmit} />)
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(await screen.findByText('Indisponible')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(await screen.findByText(/validation a échoué/i)).toBeInTheDocument()
  expect(onSubmit).not.toHaveBeenCalled()
})

test('async validation ignores hidden fields and a response invalidated by going back', async () => {
  const user = userEvent.setup()
  let resolve!: (errors: Record<string, string>) => void
  const validateAsync = vi.fn().mockResolvedValueOnce({}).mockImplementationOnce(() => new Promise<Record<string, string>>(done => { resolve = done }))
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'choice', label: 'Choice' },
    { name: 'hidden', label: 'Hidden', showWhen: { field: 'choice', equals: 'yes' } },
    { name: 'last', label: 'Last' },
  ], steps: [['choice'], ['hidden', 'last']] }} validateAsync={validateAsync} onSubmit={onSubmit} />)
  await user.type(screen.getByRole('textbox', { name: 'Choice' }), 'no')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await screen.findByRole('textbox', { name: 'Last' })
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(validateAsync).toHaveBeenLastCalledWith({ last: '' }, expect.any(AbortSignal))
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  resolve({ last: 'obsolete' })
  expect(onSubmit).not.toHaveBeenCalled()
  expect(screen.queryByText('obsolete')).not.toBeInTheDocument()
})


test('an older async result cannot override a newer validation', async () => {
  const user = userEvent.setup()
  const requests: Array<(errors: Record<string, string>) => void> = []
  const validateAsync = vi.fn(() => new Promise<Record<string, string>>(resolve => requests.push(resolve)))
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [{ name: 'name', label: 'Name' }] }} validateAsync={validateAsync} onSubmit={onSubmit} />)
  const input = screen.getByRole('textbox', { name: 'Name' })
  await user.type(input, 'old')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  await user.type(input, ' new')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  await act(async () => { requests[1]({}); await Promise.resolve() })
  expect(onSubmit).toHaveBeenCalledTimes(1)
  await act(async () => { requests[0]({ name: 'stale' }); await Promise.resolve() })
  expect(onSubmit).toHaveBeenCalledTimes(1)
  expect(screen.queryByText('stale')).not.toBeInTheDocument()
})


test('aborts obsolete validations on edit, back navigation, and unmount', async () => {
  const user = userEvent.setup()
  const signals: AbortSignal[] = []
  const validateAsync = vi.fn((_values: Record<string, string>, signal: AbortSignal) => {
    signals.push(signal)
    if (signals.length === 1) return Promise.resolve({})
    return new Promise<Record<string, string>>(() => {})
  })
  const onSubmit = vi.fn()
  const { unmount } = render(<Form schema={{ fields: [
    { name: 'first', label: 'First' }, { name: 'second', label: 'Second' },
  ], steps: [['first'], ['second']] }} validateAsync={validateAsync} onSubmit={onSubmit} />)
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  await screen.findByRole('textbox', { name: 'Second' })
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(signals[1].aborted).toBe(false)
  await user.type(screen.getByRole('textbox', { name: 'Second' }), 'a')
  expect(signals[1].aborted).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  await user.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(signals[2].aborted).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(signals[3].aborted).toBe(false)
  unmount()
  expect(signals[3].aborted).toBe(true)
  expect(onSubmit).not.toHaveBeenCalled()
})

test('custom renderers preserve validation, associations and native fallback', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'custom', label: 'Custom', description: 'Help text', required: true },
    { name: 'native', label: 'Native' },
  ] }} renderers={{ custom: props => <input {...props} data-testid="custom-control" /> }} onSubmit={onSubmit} />)
  const custom = screen.getByRole('textbox', { name: /custom/i })
  expect(custom).toHaveAttribute('data-testid', 'custom-control')
  expect(custom).toHaveAccessibleDescription('Help text')
  const native = screen.getByRole('textbox', { name: /native/i })
  expect(native.tagName).toBe('INPUT')
  await user.tab()
  expect(custom).toHaveFocus()
  await user.tab()
  expect(native).toHaveFocus()
  await user.type(native, 'native value')
  await user.tab()
  expect(screen.getByRole('button', { name: /envoyer/i })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(custom).toHaveFocus()
  expect(custom).toHaveAttribute('aria-invalid', 'true')
  expect(custom).toHaveAccessibleDescription('Help text Ce champ est requis.')
  expect(onSubmit).not.toHaveBeenCalled()
  await user.type(custom, 'valid')
  await user.click(screen.getByRole('button', { name: /envoyer/i }))
  expect(onSubmit).toHaveBeenCalledWith({ custom: 'valid', native: 'native value' })
})

test('does not invoke inherited renderer names', () => {
  render(<Form schema={{ fields: [{ name: 'toString', label: 'Field' }] }} renderers={{}} onSubmit={vi.fn()} />)
  expect(screen.getByRole('textbox', { name: 'Field' }).tagName).toBe('INPUT')
})

test('groups visible fields accessibly, keeps flat values and hides empty groups', async () => {
  const user = userEvent.setup()
  const submit = vi.fn()
  render(<Form schema={{fields:[
    {name:'choice',label:'Choice'},
    {name:'first',label:'First',group:'Details',required:true,showWhen:{field:'choice',equals:'yes'}},
    {name:'second',label:'Second',group:'Details',showWhen:{field:'choice',equals:'yes'}},
    {name:'last',label:'Last'}
  ],steps:[['choice','first','second'],['last']]}} onSubmit={submit}/>)
  expect(screen.queryByRole('group',{name:'Details'})).not.toBeInTheDocument()
  await user.type(screen.getByRole('textbox',{name:'Choice'}),'yes')
  expect(screen.getByRole('group',{name:'Details'})).toBeInTheDocument()
  await user.click(screen.getByRole('button',{name:'Suivant'}))
  expect(screen.getByRole('textbox',{name:'First *'})).toHaveFocus()
  expect(screen.getByRole('alert')).toHaveTextContent('Ce champ est requis.')
  await user.type(screen.getByRole('textbox',{name:'First *'}),'A')
  await user.type(screen.getByRole('textbox',{name:'Second'}),'B')
  await user.click(screen.getByRole('button',{name:'Suivant'}))
  expect(screen.queryByRole('group',{name:'Details'})).not.toBeInTheDocument()
  await user.type(screen.getByRole('textbox',{name:'Last'}),'C')
  await user.click(screen.getByRole('button',{name:'Envoyer'}))
  expect(submit).toHaveBeenCalledWith({choice:'yes',first:'A',second:'B',last:'C'})
})

test('rejects group spanning a steps prop override', () => {
  expect(() => render(<Form schema={{fields:[{name:'a',label:'A',group:'Group'},{name:'b',label:'B',group:'Group'}]}} steps={[[ 'a' ], [ 'b' ]]} onSubmit={vi.fn()}/>)).toThrow(/Groups must be contiguous/)
})

test('validates and submits a required select while driving conditional fields', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'country', label: 'Country', type: 'select', required: true, description: 'Choose a country', options: [{ value: 'ht', label: 'Haïti' }, { value: 'jm', label: 'Jamaica' }] },
    { name: 'detail', label: 'Detail', required: true, showWhen: { field: 'country', equals: 'ht' } },
  ] }} onSubmit={onSubmit} />)
  const choice = screen.getByRole('combobox', { name: /country/i })
  expect(choice).toHaveAccessibleDescription('Choose a country')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).not.toHaveBeenCalled()
  expect(choice).toHaveAccessibleDescription('Choose a country Ce champ est requis.')
  await user.selectOptions(choice, 'ht')
  await user.type(screen.getByRole('textbox', { name: /detail/i }), 'Port-au-Prince')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenLastCalledWith({ country: 'ht', detail: 'Port-au-Prince' })
  await user.selectOptions(choice, 'jm')
  expect(screen.queryByRole('textbox', { name: /detail/i })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenLastCalledWith({ country: 'jm' })
})

test('rejects an initial select value absent from its options', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [{ name: 'country', label: 'Country', type: 'select', options: [{ value: 'ht', label: 'Haïti' }] }] }} initialValues={{ country: 'unknown' }} onSubmit={onSubmit} />)
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).not.toHaveBeenCalled()
  expect(screen.getByRole('alert')).toHaveTextContent('Choix invalide')
  expect(screen.getByRole('combobox', { name: 'Country' })).toHaveFocus()
  await user.selectOptions(screen.getByRole('combobox', { name: 'Country' }), 'ht')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenLastCalledWith({ country: 'ht' })
})

test('applies length limits to selected values and supports optional empty choices', async () => {
  const user = userEvent.setup()
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [{ name: 'choice', label: 'Choice', type: 'select', minLength: 3, options: [{ value: 'ab', label: 'Short' }, { value: 'abc', label: 'Long' }] }] }} onSubmit={onSubmit} />)
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenLastCalledWith({ choice: '' })
  await user.selectOptions(screen.getByRole('combobox', { name: 'Choice' }), 'ab')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(screen.getByRole('alert')).toHaveTextContent('Minimum : 3')
  expect(onSubmit).toHaveBeenCalledTimes(1)
  await user.selectOptions(screen.getByRole('combobox', { name: 'Choice' }), 'abc')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenLastCalledWith({ choice: 'abc' })
})

test('passes a selected value to async validation before advancing a wizard', async () => {
  const user = userEvent.setup()
  const validateAsync = vi.fn(async () => ({}))
  const onSubmit = vi.fn()
  render(<Form schema={{ fields: [
    { name: 'country', label: 'Country', type: 'select', required: true, options: [{ value: 'ht', label: 'Haïti' }] },
    { name: 'detail', label: 'Detail', required: true, showWhen: { field: 'country', equals: 'ht' } },
  ], steps: [['country'], ['detail']] }} validateAsync={validateAsync} onSubmit={onSubmit} />)
  await user.selectOptions(screen.getByRole('combobox', { name: /country/i }), 'ht')
  await user.click(screen.getByRole('button', { name: 'Suivant' }))
  expect(validateAsync).toHaveBeenCalledWith({ country: 'ht' }, expect.any(AbortSignal))
  await user.type(await screen.findByRole('textbox', { name: /detail/i }), 'Port-au-Prince')
  await user.click(screen.getByRole('button', { name: 'Envoyer' }))
  expect(onSubmit).toHaveBeenCalledWith({ country: 'ht', detail: 'Port-au-Prince' })
})
