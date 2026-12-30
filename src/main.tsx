import './style.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Builder } from './Builder'
import type { FormSchema } from './Form'

const schema: FormSchema = { fields: [{ name: 'name', label: 'Nom', required: true }] }
createRoot(document.getElementById('root')!).render(<StrictMode><main><header className="page-header"><h1>FormCraft</h1><p>Construisez et prévisualisez votre formulaire.</p></header><Builder initialSchema={schema} /></main></StrictMode>)
