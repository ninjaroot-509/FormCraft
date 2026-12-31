import './style.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Builder } from './Builder'
import type { FormSchema } from './Form'

const schema: FormSchema = { fields: [{ name: 'name', label: 'Nom', required: true }] }
createRoot(document.getElementById('root')!).render(<StrictMode><main><header className="page-header"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6 7h12M6 12h8M6 17h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span><div><h1>FormCraft</h1><p>Construisez et prévisualisez votre formulaire.</p></div></header><Builder initialSchema={schema} /></main></StrictMode>)
