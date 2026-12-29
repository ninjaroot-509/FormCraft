import { useState } from 'react'
import { Form, type FormSchema } from './Form'
import { exportFormSchema, parseFormSchema } from './schema'

type Props = { initialSchema: FormSchema }

export function Builder({ initialSchema }: Props) {
  const [schema, setSchema] = useState<FormSchema>(() => structuredClone(initialSchema))
  const [exported, setExported] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  function update(index: number, change: Partial<FormSchema['fields'][number]>) {
    setSchema(previous => ({ ...previous, fields: previous.fields.map((field, i) => i === index ? { ...field, ...change } : field) }))
    setExported('')
    setError('')
    setSubmitted(false)
  }

  let validSchema: FormSchema | undefined
  try { validSchema = parseFormSchema(exportFormSchema(schema)) } catch { /* Draft can be incomplete while editing. */ }

  function exportSchema() {
    try { setExported(exportFormSchema(schema)); setError('') }
    catch { setExported(''); setError('Le schéma est invalide. Vérifiez les libellés et les références.') }
  }

  return <section aria-label="Constructeur de formulaire">
    <h2>Modifier les champs</h2>
    {schema.fields.map((field, index) => <fieldset key={field.name}>
      <legend>{field.name}</legend>
      <label>Libellé <input value={field.label} onChange={event => update(index, { label: event.target.value })} /></label>
      <label><input type="checkbox" checked={field.required ?? false} onChange={event => update(index, { required: event.target.checked })} /> Champ requis</label>
    </fieldset>)}
    <button type="button" onClick={exportSchema}>Exporter le schéma</button>
    {error && <p role="alert">{error}</p>}
    {exported && <label>Schéma JSON <textarea readOnly value={exported} /></label>}
    <h2>Aperçu</h2>
    {validSchema ? <Form schema={validSchema} onSubmit={() => setSubmitted(true)} /> : <p>Complétez les champs pour afficher l’aperçu.</p>}
    {submitted && <p>Formulaire soumis dans l’aperçu.</p>}
  </section>
}
