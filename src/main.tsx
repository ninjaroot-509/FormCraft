import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Form, type FormSchema } from './Form'

const schema: FormSchema = { fields: [{ name: 'name', label: 'Nom', required: true }] }
function App() {
  const [name, setName] = useState('')
  return <main><h1>FormCraft</h1><Form schema={schema} onSubmit={values => setName(values.name)} />{name && <p>Bonjour, {name} !</p>}</main>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
