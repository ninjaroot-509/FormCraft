import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Builder } from './Builder'
import type { FormSchema } from './Form'

const schema: FormSchema = { fields: [{ name: 'name', label: 'Nom', required: true }] }
createRoot(document.getElementById('root')!).render(<StrictMode><main><h1>FormCraft</h1><Builder initialSchema={schema} /></main></StrictMode>)
