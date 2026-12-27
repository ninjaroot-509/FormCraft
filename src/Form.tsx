import { useId, useState, type FormEvent } from 'react'
import { z } from 'zod'

export type FormSchema = {
  fields: { name: string; label: string; required?: boolean }[]
}

type Props = { schema: FormSchema; onSubmit: (values: Record<string, string>) => void }

export function Form({ schema, onSubmit }: Props) {
  const id = useId()
  const [values, setValues] = useState<Record<string, string>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    const result: Record<string, string> = {}
    for (const field of schema.fields) {
      const value = values[field.name] ?? ''
      const rule = field.required ? z.string().trim().min(1) : z.string()
      if (!rule.safeParse(value).success) nextErrors[field.name] = 'Ce champ est requis.'
      result[field.name] = value
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length === 0) onSubmit(result)
  }

  return <form onSubmit={submit} noValidate>
    {schema.fields.map((field, index) => {
      const inputId = `${id}-${index}`
      const errorId = `${inputId}-error`
      return <div key={field.name}>
        <label htmlFor={inputId}>{field.label}{field.required && ' *'}</label>
        <input id={inputId} name={field.name} value={values[field.name] ?? ''} required={field.required}
          aria-invalid={!!errors[field.name]} aria-describedby={errors[field.name] ? errorId : undefined}
          onChange={event => setValues({ ...values, [field.name]: event.target.value })} />
        {errors[field.name] && <p id={errorId} role="alert">{errors[field.name]}</p>}
      </div>
    })}
    <button type="submit">Envoyer</button>
  </form>
}
