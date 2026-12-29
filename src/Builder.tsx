import { useState } from 'react'
import { Form, type FormSchema } from './Form'
import { exportFormSchema, parseFormSchema } from './schema'

type Props = { initialSchema: FormSchema }

export function Builder({ initialSchema }: Props) {
  const [schema, setSchema] = useState<FormSchema>(() => structuredClone(initialSchema))
  const [exported, setExported] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [newName, setNewName] = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [newStep, setNewStep] = useState(0)
  const [addError, setAddError] = useState('')

  function update(index: number, change: Partial<FormSchema['fields'][number]>) {
    setSchema(previous => ({ ...previous, fields: previous.fields.map((field, i) => i === index ? { ...field, ...change } : field) }))
    setExported('')
    setError('')
    setSubmitted(false)
  }

  function addField() {
    const steps = schema.steps?.map(group => [...group])
    const index = steps ? steps.slice(0, newStep + 1).reduce((total, group) => total + group.length, 0) : schema.fields.length
    const fields = [...schema.fields]
    fields.splice(index, 0, { name: newName, label: newLabel, type: 'text' })
    if (steps) steps[newStep].push(newName)
    const next = { ...schema, fields, ...(steps ? { steps } : {}) }
    try {
      exportFormSchema(next)
      setSchema(next); setNewName(''); setNewLabel(''); setAddError(''); setError(''); setExported(''); setSubmitted(false)
    } catch { setAddError('Nom ou libellé invalide, nom déjà utilisé ou schéma invalide.') }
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
    <fieldset>
      <legend>Ajouter un champ texte</legend>
      <label>Nom du nouveau champ <input value={newName} onChange={event => setNewName(event.target.value)} /></label>
      <label>Libellé du nouveau champ <input value={newLabel} onChange={event => setNewLabel(event.target.value)} /></label>
      {schema.steps && <label>Étape <select value={newStep} onChange={event => setNewStep(Number(event.target.value))}>
        {schema.steps.map((_, index) => <option key={index} value={index}>Étape {index + 1}</option>)}
      </select></label>}
      <button type="button" onClick={addField}>Ajouter le champ</button>
      {addError && <p role="alert">{addError}</p>}
    </fieldset>
    <button type="button" onClick={exportSchema}>Exporter le schéma</button>
    {error && <p role="alert">{error}</p>}
    {exported && <label>Schéma JSON <textarea readOnly value={exported} /></label>}
    <h2>Aperçu</h2>
    {validSchema ? <Form schema={validSchema} onSubmit={() => setSubmitted(true)} /> : <p>Complétez les champs pour afficher l’aperçu.</p>}
    {submitted && <p>Formulaire soumis dans l’aperçu.</p>}
  </section>
}
