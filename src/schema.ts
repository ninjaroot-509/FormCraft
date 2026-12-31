import { z } from 'zod'
import type { FormSchema } from './Form'

const field = z.strictObject({
  name: z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/)
    .refine(name => !Object.hasOwn(Object.prototype, name), 'Reserved field name'),
  label: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(1000).optional(),
  group: z.string().trim().min(1).max(200).optional(),
  type: z.enum(['text', 'textarea', 'select']).optional(),
  options: z.array(z.strictObject({
    value: z.string().min(1).max(200).refine(value => value.trim() === value, 'Option value must not have surrounding whitespace'),
    label: z.string().trim().min(1).max(200),
  })).min(1).max(100).optional(),
  required: z.boolean().optional(),
  minLength: z.number().int().min(0).max(100_000).optional(),
  maxLength: z.number().int().min(0).max(100_000).optional(),
  showWhen: z.strictObject({ field: z.string(), equals: z.string().max(1000) }).optional(),
}).refine(item => item.minLength === undefined || item.maxLength === undefined || item.minLength <= item.maxLength,
  'Minimum length must not exceed maximum length')
  .refine(item => item.type === 'select'
    ? !!item.options
    : item.options === undefined, 'Only select fields require options')
  .refine(item => !item.options || new Set(item.options.map(option => option.value)).size === item.options.length,
    'Option values must be unique')

const schema = z.strictObject({ fields: z.array(field).min(1).max(100), steps: z.array(z.array(z.string()).min(1).max(100)).min(1).max(100).optional() })
  .refine(({ fields, steps }) => !steps || (steps.flat().length === fields.length &&
    fields.every((item, index) => steps.flat()[index] === item.name)),
    'Steps must contain every field exactly once in schema order')
  .refine(({ fields, steps }) => {
    const seen = new Map<string, number>()
    let previous: string | undefined
    return fields.every(item => {
      const group = item.group
      const step = steps ? steps.findIndex(names => names.includes(item.name)) : 0
      const valid = !group || !seen.has(group) || (previous === group && seen.get(group) === step)
      if (group) seen.set(group, step)
      previous = group
      return valid
    })
  }, 'Groups must be contiguous and contained within one step')
  .refine(({ fields }) => new Set(fields.map(item => item.name)).size === fields.length,
    'Field names must be unique')
  .refine(({ fields }) => fields.every((item, index) => !item.showWhen ||
    fields.slice(0, index).some(previous => previous.name === item.showWhen?.field)),
    'Conditions must reference a preceding field')

const MAX_SCHEMA_LENGTH = 100_000

/** Parse untrusted JSON before passing it to Form. Throws on invalid input. */
export function parseFormSchema(json: string): FormSchema {
  if (json.length > MAX_SCHEMA_LENGTH) throw new Error('Schema is too large')
  return schema.parse(JSON.parse(json))
}

/** Validate and serialize a schema into JSON accepted by parseFormSchema. */
export function exportFormSchema(value: FormSchema): string {
  const json = JSON.stringify(schema.parse(value))
  if (json.length > MAX_SCHEMA_LENGTH) throw new Error('Schema is too large')
  return json
}
