import { useId, useState, type FormEvent } from 'react'
import { z } from 'zod'

export type FormSchema = {
  fields: { name: string; label: string; required?: boolean }[]
}

type Props = { schema: FormSchema; onSubmit: (values: Record<string, string>) => void }

export function Form({ schema, onSubmit }: Props) {
  const id = useId()
  const [values, setValues] = useState<Map<string, string>>(() => new Map())
  const [errors, setErrors] = useState<Map<string, string>>(() => new Map())

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = new Map<string, string>()
    const result = new Map<string, string>()
    for (const field of schema.fields) {
      const value = values.get(field.name) ?? ''
      const rule = field.required ? z.string().trim().min(1) : z.string()
      if (!rule.safeParse(value).success) nextErrors.set(field.name, 'Ce champ est requis.')
      result.set(field.name, value)
    }
    setErrors(nextErrors)
    if (nextErrors.size === 0) onSubmit(Object.fromEntries(result))
  }

  return <form onSubmit={submit} noValidate>
    {schema.fields.map((field, index) => {
      const inputId = `${id}-${index}`
      const errorId = `${inputId}-error`
      return <div key={field.name}>
        <label htmlFor={inputId}>{field.label}{field.required && ' *'}</label>
        <input id={inputId} name={field.name} value={values.get(field.name) ?? ''} required={field.required}
          aria-invalid={errors.has(field.name)} aria-describedby={errors.has(field.name) ? errorId : undefined}
          onChange={event => setValues(new Map(values).set(field.name, event.target.value))} />
        {errors.has(field.name) && <p id={errorId} role="alert">{errors.get(field.name)}</p>}
      </div>
    })}
    <button type="submit">Envoyer</button>
  </form>
}
