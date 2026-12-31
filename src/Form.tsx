import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent, type ComponentType, Fragment } from 'react'

export type FormSchema = {
  steps?: string[][]
  fields: { name: string; label: string; description?: string; group?: string; type?: 'text' | 'textarea' | 'select'; options?: { value: string; label: string }[]; required?: boolean; minLength?: number; maxLength?: number; showWhen?: { field: string; equals: string } }[]
}

function fieldError(field: FormSchema['fields'][number], value: string): string | undefined {
  if (field.required && !value.trim()) return 'Ce champ est requis.'
  if (value.length === 0) return undefined
  if (field.type === 'select' && !field.options?.some(option => option.value === value)) return 'Choix invalide.'
  if (field.minLength !== undefined && value.length < field.minLength) return `Minimum : ${field.minLength} caractères.`
  if (field.maxLength !== undefined && value.length > field.maxLength) return `Maximum : ${field.maxLength} caractères.`
}

export type TextFieldRenderProps = {
  id: string; name: string; value: string; required?: boolean; minLength?: number; maxLength?: number
  'aria-invalid': boolean; 'aria-describedby'?: string
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void
}
export type FieldRenderers = Record<string, ComponentType<TextFieldRenderProps>>

type Props = { renderers?: FieldRenderers; schema: FormSchema; initialValues?: Record<string, string>; steps?: string[][]; validateAsync?: (values: Record<string, string>, signal: AbortSignal) => Promise<Record<string, string>>; onSubmit: (values: Record<string, string>) => void }

export function Form({ schema, initialValues, steps, validateAsync, onSubmit, renderers }: Props) {
  const groups = steps ?? schema.steps ?? [schema.fields.map(field => field.name)]
  const names = groups.flat()
  if (!groups.length || groups.some(group => !group.length) || names.length !== schema.fields.length || new Set(names).size !== names.length || schema.fields.some((field, index) => names[index] !== field.name)) {
    throw new Error("Steps must contain every field exactly once in schema order")
  }
  const groupSteps = new Map<string, number>()
  let lastGroup: string | undefined
  for (const [index, field] of schema.fields.entries()) {
    const group = field.group
    const stepIndex = groups.findIndex(items => items.includes(field.name))
    if (group && groupSteps.has(group) && (lastGroup !== group || groupSteps.get(group) !== stepIndex)) {
      throw new Error('Groups must be contiguous and contained within one step')
    }
    if (group) groupSteps.set(group, stepIndex)
    lastGroup = group
  }
  const [step, setStep] = useState(0)
  const [pending, setPending] = useState(false)
  const [asyncFailure, setAsyncFailure] = useState(false)
  const request = useRef(0)
  const busy = useRef(false)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => { request.current++; controller.current?.abort(); controller.current = null; busy.current = false }, [])
  function invalidate() { request.current++; controller.current?.abort(); controller.current = null; busy.current = false; setPending(false); setAsyncFailure(false) }
  const id = useId()
  const [values, setValues] = useState<Map<string, string>>(() => new Map(Object.entries(initialValues ?? {})))
  const [errors, setErrors] = useState<Map<string, string>>(() => new Map())
  const visibleNames = new Set<string>()
  const visibleFields = schema.fields.filter(field => {
    const condition = field.showWhen
    const visible = !condition || (visibleNames.has(condition.field) && (values.get(condition.field) ?? '') === condition.equals)
    if (visible) visibleNames.add(field.name)
    return visible
  })

  const currentFields = visibleFields.filter(field => groups[step].includes(field.name))

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    const nextErrors = new Map<string, string>()
    const result = new Map<string, string>()
    for (const field of step === groups.length - 1 ? visibleFields : currentFields) {
      const value = values.get(field.name) ?? ''
      const error = fieldError(field, value)
      if (error) nextErrors.set(field.name, error)
      result.set(field.name, value)
    }
    setErrors(nextErrors)
    const firstInvalid = currentFields.find(field => nextErrors.has(field.name))
    if (firstInvalid) document.getElementById(`${id}-${schema.fields.indexOf(firstInvalid)}`)?.focus()
    if (nextErrors.size === 0 && validateAsync) {
      const token = ++request.current
      const active = new AbortController()
      controller.current = active
      busy.current = true
      setPending(true)
      setAsyncFailure(false)
      try {
        const currentValues = Object.fromEntries(currentFields.map(field => [field.name, values.get(field.name) ?? '']))
        const asyncErrors = await validateAsync(currentValues, active.signal)
        if (token !== request.current) return
        for (const field of currentFields) {
          if (Object.hasOwn(asyncErrors, field.name) && asyncErrors[field.name]) nextErrors.set(field.name, asyncErrors[field.name])
        }
        setErrors(new Map(nextErrors))
        const invalid = currentFields.find(field => nextErrors.has(field.name))
        if (invalid) document.getElementById(`${id}-${schema.fields.indexOf(invalid)}`)?.focus()
      } catch {
        if (token !== request.current) return
        setAsyncFailure(true)
        return
      } finally {
        if (token === request.current) { controller.current = null; busy.current = false; setPending(false) }
      }
    }
    if (nextErrors.size === 0) {
      if (step < groups.length - 1) setStep(step + 1)
      else onSubmit(Object.fromEntries(result))
    }
  }

  const sections: Array<{ group?: string; fields: typeof currentFields }> = []
  for (const field of currentFields) {
    const previous = sections.at(-1)
    if (field.group && previous?.group === field.group) previous.fields.push(field)
    else sections.push({ group: field.group, fields: [field] })
  }
  function renderField(field: FormSchema['fields'][number]) {
      const index = schema.fields.indexOf(field)
      const inputId = `${id}-${index}`
      const errorId = `${inputId}-error`
      const descriptionId = `${inputId}-description`
      const describedBy = [field.description ? descriptionId : undefined, errors.has(field.name) ? errorId : undefined].filter(Boolean).join(' ') || undefined
      const inputProps = {
        id: inputId, name: field.name, value: values.get(field.name) ?? '', required: field.required,
        minLength: field.minLength, maxLength: field.maxLength,
        'aria-invalid': errors.has(field.name), 'aria-describedby': describedBy,
        onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
          invalidate()
          const value = event.target.value
          setValues(previous => new Map(previous).set(field.name, value))
          setErrors(previous => {
            if (!previous.has(field.name)) return previous
            const next = new Map(previous)
            const error = fieldError(field, value)
            if (error) next.set(field.name, error)
            else next.delete(field.name)
            return next
          })
        },
      }
      const Renderer = renderers && Object.hasOwn(renderers, field.name) ? renderers[field.name] : undefined
      const { minLength: _minLength, maxLength: _maxLength, ...selectProps } = inputProps
      return <div key={field.name}>
        <label htmlFor={inputId}>{field.label}{field.required && ' *'}</label>
        {Renderer ? <Renderer {...inputProps} /> : field.type === 'textarea' ? <textarea {...inputProps} /> : field.type === 'select' ? <select {...selectProps}><option value="">Choisir une option</option>{field.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select> : <input {...inputProps} />}
        {field.description && <p id={descriptionId}>{field.description}</p>}
        {errors.has(field.name) && <p id={errorId} role="alert">{errors.get(field.name)}</p>}
      </div>
  }
  return <form onSubmit={submit} noValidate>
    {groups.length > 1 && <p role="status" aria-live="polite">Étape {step + 1} sur {groups.length}</p>}
    {sections.map(section => section.group
      ? <fieldset key={`group:${section.group}`}><legend>{section.group}</legend>{section.fields.map(renderField)}</fieldset>
      : <Fragment key={`field:${section.fields[0].name}`}>{section.fields.map(renderField)}</Fragment>)}
    {asyncFailure && <p role="alert">La validation a échoué. Veuillez réessayer.</p>}
    {step > 0 && <button type="button" onClick={() => { invalidate(); setErrors(new Map()); setStep(step - 1) }}>Précédent</button>}
    <button type="submit" disabled={pending}>{step < groups.length - 1 ? "Suivant" : "Envoyer"}</button>
  </form>
}
