import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { Form } from './Form'
import { projectValues } from './projectValues'

afterEach(cleanup)
test('projects explicit paths and omits absent or inherited values', () => {
  const values = Object.assign(Object.create({ hidden: 'inherited' }), { first: 'Ada', last: 'Lovelace', extra: 'ignored' })
  expect(projectValues(values, [{field:'first',path:['person','first']},{field:'last',path:['person','last']},{field:'hidden',path:['private','hidden']},{field:'missing',path:['missing']}])).toEqual({person:{first:'Ada',last:'Lovelace'}})
})

test('rejects collisions and reserved keys even for absent fields', () => {
  for (const mappings of [
    [{field:'a',path:['x']},{field:'b',path:['x']}],
    [{field:'a',path:['x']},{field:'b',path:['x','y']}],
    [{field:'a',path:['x','y']},{field:'b',path:['x']}],
    [{field:'a',path:['x']},{field:'a',path:['y']}],
    [{field:'a',path:['__proto__']}], [{field:'a',path:['constructor']}], [{field:'a',path:['prototype']}], [{field:'a',path:[]}],
  ]) expect(() => projectValues({}, mappings)).toThrow()
  expect({}).not.toHaveProperty('polluted')
})

test('projects validated submitted values and excludes hidden fields', async () => {
  const user = userEvent.setup()
  const submitted = vi.fn()
  render(<Form schema={{fields:[{name:'choice',label:'Choice',required:true},{name:'detail',label:'Detail',showWhen:{field:'choice',equals:'yes'}}]}} onSubmit={values => submitted(projectValues(values,[{field:'choice',path:['form','choice']},{field:'detail',path:['form','detail']}]))}/>)
  await user.click(screen.getByRole('button',{name:'Envoyer'}))
  expect(submitted).not.toHaveBeenCalled()
  await user.type(screen.getByRole('textbox',{name:'Choice *'}),'no')
  await user.click(screen.getByRole('button',{name:'Envoyer'}))
  expect(submitted).toHaveBeenCalledWith({form:{choice:'no'}})
})
