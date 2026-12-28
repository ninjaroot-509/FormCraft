import { useId, useState, type ChangeEvent, type FormEvent } from 'react'
import { z } from 'zod'

export type FormSchema = {
  fields: { name: string; label: string; type?: 'text' | 'textarea'; required?: boolean; showWhen?: { field: string; equals: string } }[]
}

type Props = { schema: FormSchema; onSubmit: (values: Record<string, string>) => void }

export function Form({ schema, onSubmit }: Props) {
  const id = useId()
  const [values, setValues] = useState<Map<string, string>>(() => new Map())
  const [errors, setErrors] = useState<Map<string, string>>(() => new Map())
  const visibleNames = new Set<string>()
  const visibleFields = schema.fields.filter(field => {
    const condition = field.showWhen
    const visible = !condition || (visibleNames.has(condition.field) && (values.get(condition.field) ?? '') === condition.equals)
    if (visible) visibleNames.add(field.name)
    return visible
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = new Map<string, string>()
    const result = new Map<string, string>()
    for (const field of visibleFields) {
      const value = values.get(field.name) ?? ''
      const rule = field.required ? z.string().trim().min(1) : z.string()
      if (!rule.safeParse(value).success) nextErrors.set(field.name, 'Ce champ est requis.')
      result.set(field.name, value)
    }
    setErrors(nextErrors)
    if (nextErrors.size === 0) onSubmit(Object.fromEntries(result))
  }

  return <form onSubmit={submit} noValidate>
    {visibleFields.map(field => {
      const index = schema.fields.indexOf(field)
      const inputId = `${id}-${index}`
      const errorId = `${inputId}-error`
      const inputProps = {
        id: inputId, name: field.name, value: values.get(field.name) ?? '', required: field.required,
        'aria-invalid': errors.has(field.name), 'aria-describedby': errors.has(field.name) ? errorId : undefined,
        onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
          const value = event.target.value
          setValues(previous => new Map(previous).set(field.name, value))
          if (!field.required || value.trim()) {
            setErrors(previous => {
              if (!previous.has(field.name)) return previous
              const next = new Map(previous)
              next.delete(field.name)
              return next
            })
          }
        },
      }
      return <div key={field.name}>
        <label htmlFor={inputId}>{field.label}{field.required && ' *'}</label>
        {field.type === 'textarea' ? <textarea {...inputProps} /> : <input {...inputProps} />}
        {errors.has(field.name) && <p id={errorId} role="alert">{errors.get(field.name)}</p>}
      </div>
    })}
    <button type="submit">Envoyer</button>
  </form>
}
