import { z } from 'zod'
import type { FormSchema } from './Form'

const field = z.strictObject({
  name: z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/)
    .refine(name => !Object.hasOwn(Object.prototype, name), 'Reserved field name'),
  label: z.string().trim().min(1).max(200),
  required: z.boolean().optional(),
})

const schema = z.strictObject({ fields: z.array(field).min(1).max(100) })
  .refine(({ fields }) => new Set(fields.map(item => item.name)).size === fields.length,
    'Field names must be unique')

/** Parse untrusted JSON before passing it to Form. Throws on invalid input. */
export function parseFormSchema(json: string): FormSchema {
  if (json.length > 100_000) throw new Error('Schema is too large')
  return schema.parse(JSON.parse(json))
}
