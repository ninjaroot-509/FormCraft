/** A local mapping from a flat field name to a non-empty sequence of object keys. */
export type ValuePath = { field: string; path: readonly string[] }
export type NestedValues = { [key: string]: string | NestedValues }

type Node = { children: Map<string, Node>; terminal: boolean }

/** Project explicitly mapped own values. Missing fields are omitted, including hidden fields. */
export function projectValues(values: Record<string, string>, mappings: readonly ValuePath[]): NestedValues {
  const root: Node = { children: new Map(), terminal: false }
  const fields = new Set<string>()
  for (const { field, path } of mappings) {
    if (typeof field !== 'string' || !field || fields.has(field)) throw new Error('Field mappings must be unique and non-empty')
    fields.add(field)
    if (!Array.isArray(path) || !path.length || path.length > 32) throw new Error('Paths must contain 1 to 32 keys')
    let node = root
    for (const key of path) {
      if (typeof key !== 'string' || !key || key === 'prototype' || Object.hasOwn(Object.prototype, key)) throw new Error('Invalid or reserved path key')
      if (node.terminal) throw new Error('Colliding paths')
      if (!node.children.has(key)) node.children.set(key, { children: new Map(), terminal: false })
      node = node.children.get(key)!
    }
    if (node.terminal || node.children.size) throw new Error('Colliding paths')
    node.terminal = true
  }
  const result: NestedValues = {}
  for (const { field, path } of mappings) {
    if (!Object.hasOwn(values, field)) continue
    if (typeof values[field] !== 'string') throw new Error('Values must be strings')
    let target = result
    for (const key of path.slice(0, -1)) {
      if (!Object.hasOwn(target, key)) target[key] = {}
      target = target[key] as NestedValues
    }
    target[path[path.length - 1]] = values[field]
  }
  return result
}
