import { useId, useLayoutEffect, useReducer, useRef, useState, type PointerEvent } from 'react'
import { Form, type FormSchema } from './Form'
import { exportFormSchema, parseFormSchema } from './schema'

type History = { present: FormSchema; lastValid: FormSchema | null; past: FormSchema[]; future: FormSchema[] }
type HistoryAction = { type: 'edit'; change: FormSchema | ((schema: FormSchema) => FormSchema) } | { type: 'undo' | 'redo' }
const HISTORY_LIMIT = 50
const sameSchema = (a: FormSchema, b: FormSchema) => JSON.stringify(a) === JSON.stringify(b)
function isValid(schema: FormSchema) { try { exportFormSchema(schema); return true } catch { return false } }
function historyReducer(state: History, action: HistoryAction): History {
  if (action.type === 'edit') {
    const next = typeof action.change === 'function' ? action.change(state.present) : action.change
    if (sameSchema(next, state.present)) return state
    if (!isValid(next)) return { ...state, present: next, future: [] }
    const past = state.lastValid && !sameSchema(state.lastValid, next) ? [...state.past, state.lastValid].slice(-HISTORY_LIMIT) : state.past
    return { present: next, lastValid: next, past, future: [] }
  }
  if (action.type === 'undo') {
    if (state.lastValid && !sameSchema(state.present, state.lastValid)) return { ...state, present: state.lastValid, future: [] }
    const previous = state.past.at(-1)
    if (!previous) return state
    return { present: previous, lastValid: previous, past: state.past.slice(0, -1), future: state.lastValid ? [state.lastValid, ...state.future].slice(0, HISTORY_LIMIT) : state.future }
  }
  const next = state.future[0]
  if (!next) return state
  return { present: next, lastValid: next, past: state.lastValid ? [...state.past, state.lastValid].slice(-HISTORY_LIMIT) : state.past, future: state.future.slice(1) }
}

type IconName = 'undo' | 'redo' | 'up' | 'down' | 'delete' | 'grip'
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-2',
    redo: 'm15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h2',
    up: 'M12 19V5m-6 6 6-6 6 6',
    down: 'M12 5v14m-6-6 6 6 6-6',
    delete: 'M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5',
    grip: 'M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01',
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'grip' ? 3.5 : 1.8} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
}

type Props = { initialSchema: FormSchema }

export function Builder({ initialSchema }: Props) {
  const labelErrorPrefix = useId()
  const previewTitleId = useId()
  const [history, dispatchHistory] = useReducer(historyReducer, initialSchema, initial => {
    const present = structuredClone(initial)
    return { present, lastValid: isValid(present) ? present : null, past: [], future: [] }
  })
  const schema = history.present
  const setSchema = (change: FormSchema | ((schema: FormSchema) => FormSchema)) => dispatchHistory({ type: 'edit', change })
  const hasDraft = !!history.lastValid && !sameSchema(schema, history.lastValid)
  function travel(type: 'undo' | 'redo') {
    dispatchHistory({ type }); setExported(''); setError(''); setSubmitted(false); setPreviewVersion(previous => previous + 1)
    setRenameDrafts(new Map()); setRenameError(''); setRemoveError(''); setMoveStatus(''); setAddError(''); setGroupStatus('')
  }
  const [exported, setExported] = useState('')
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [newName, setNewName] = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [newStep, setNewStep] = useState(0)
  const [addError, setAddError] = useState('')
  const [removeError, setRemoveError] = useState('')
  const [moveStatus, setMoveStatus] = useState('')
  const [dragging, setDragging] = useState<{ source: string; target?: string } | null>(null)
  const fieldListRef = useRef<HTMLDivElement>(null)
  const scrollFrame = useRef<number | null>(null)
  const dragSession = useRef<{ source: string; pointerId: number; startX: number; startY: number; started: boolean; x?: number; y?: number; target?: string } | null>(null)
  useLayoutEffect(() => () => { if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current); dragSession.current = null }, [])
  const [renameDrafts, setRenameDrafts] = useState<Map<string, string>>(() => new Map())
  const [renameError, setRenameError] = useState('')
  const [previewVersion, setPreviewVersion] = useState(0)
  const [groupStart, setGroupStart] = useState(() => initialSchema.fields[0]?.name ?? '')
  const [groupEnd, setGroupEnd] = useState(() => initialSchema.fields[0]?.name ?? '')
  const [groupLegend, setGroupLegend] = useState('')
  const [groupStatus, setGroupStatus] = useState('')
  const [importText, setImportText] = useState('')
  const [importCandidate, setImportCandidate] = useState<FormSchema | null>(null)
  const [importError, setImportError] = useState('')
  const importInput = useRef<HTMLTextAreaElement>(null)
  const groupLegendInput = useRef<HTMLInputElement>(null)
  const focusAfterGroupRemoval = useRef(false)
  const newNameInput = useRef<HTMLInputElement>(null)
  const focusAfterRemoval = useRef(false)
  const renameInputs = useRef(new Map<string, HTMLInputElement>())
  const optionInputs = useRef(new Map<string, HTMLInputElement>())
  const focusAfterOptionChange = useRef<{ field: string; index: number } | null>(null)
  const focusAfterRename = useRef<string | null>(null)
  useLayoutEffect(() => {
    if (focusAfterGroupRemoval.current) { focusAfterGroupRemoval.current = false; groupLegendInput.current?.focus() }
    if (focusAfterRemoval.current) { focusAfterRemoval.current = false; newNameInput.current?.focus() }
    if (focusAfterRename.current !== null) { renameInputs.current.get(focusAfterRename.current)?.focus(); focusAfterRename.current = null }
    if (focusAfterOptionChange.current) { const target = focusAfterOptionChange.current; focusAfterOptionChange.current = null; optionInputs.current.get(`${target.field}:${target.index}`)?.focus() }
  }, [schema])

  function update(index: number, change: Partial<FormSchema['fields'][number]>) {
    setSchema(previous => ({ ...previous, fields: previous.fields.map((field, i) => i === index ? { ...field, ...change } : field) }))
    setExported('')
    setError('')
    setSubmitted(false)
  }

  function addField() {
    const steps = newStep === -1 ? [...(schema.steps?.map(group => [...group]) ?? [schema.fields.map(field => field.name)]), []] : schema.steps?.map(group => [...group])
    const destination = newStep === -1 ? (steps?.length ?? 1) - 1 : newStep
    const index = steps ? steps.slice(0, destination + 1).reduce((total, group) => total + group.length, 0) : schema.fields.length
    const fields = [...schema.fields]
    fields.splice(index, 0, { name: newName, label: newLabel, type: 'text' })
    if (steps) steps[destination].push(newName)
    const next = { ...schema, fields, ...(steps ? { steps } : {}) }
    try {
      exportFormSchema(next)
      setSchema(next); setNewName(''); setNewLabel(''); setNewStep(0); setAddError(''); setError(''); setExported(''); setSubmitted(false); setPreviewVersion(previous => previous + 1)
    } catch { setAddError('Nom ou libellé invalide, nom déjà utilisé ou schéma invalide.') }
  }

  function renameField(oldName: string) {
    const newName = renameDrafts.get(oldName) ?? oldName
    const fields = schema.fields.map(field => ({
      ...field,
      name: field.name === oldName ? newName : field.name,
      ...(field.showWhen ? { showWhen: { ...field.showWhen, field: field.showWhen.field === oldName ? newName : field.showWhen.field } } : {}),
    }))
    const steps = schema.steps?.map(step => step.map(name => name === oldName ? newName : name))
    const next = { ...schema, fields, ...(steps ? { steps } : {}) }
    try {
      exportFormSchema(next)
      focusAfterRename.current = newName
      setSchema(next); setRenameDrafts(previous => { const drafts = new Map(previous); drafts.delete(oldName); return drafts })
      setRenameError(''); setError(''); setExported(''); setSubmitted(false); setPreviewVersion(previous => previous + 1)
    } catch { setRenameError(`Impossible de renommer ${oldName} : nom invalide, déjà utilisé ou schéma invalide.`) }
  }

  function removeField(name: string) {
    const dependents = schema.fields.filter(field => field.showWhen?.field === name)
    if (dependents.length) {
      setRemoveError(`Impossible de supprimer ${name} : utilisé par ${dependents.map(field => field.name).join(', ')}.`)
      return
    }
    const fields = schema.fields.filter(field => field.name !== name)
    const steps = schema.steps?.map(group => group.filter(item => item !== name))
    const next = { ...schema, fields, ...(steps ? { steps } : {}) }
    try {
      exportFormSchema(next)
      focusAfterRemoval.current = true
      setRenameDrafts(previous => { const drafts = new Map(previous); drafts.delete(name); return drafts })
      setSchema(next); setRemoveError(''); setError(''); setExported(''); setSubmitted(false)
      setPreviewVersion(previous => previous + 1)
    } catch { setRemoveError('Suppression impossible : le formulaire ou une étape doit conserver au moins un champ valide.') }
  }

  function applyGroup() {
    const legend = groupLegend.trim()
    const start = schema.fields.findIndex(field => field.name === groupStart)
    const end = schema.fields.findIndex(field => field.name === groupEnd)
    if (!legend || start < 0 || end < start) {
      setGroupStatus('Choisissez une légende et une plage de champs valide.')
      return
    }
    const fields = schema.fields.map((field, index) => index >= start && index <= end ? { ...field, group: legend } : field)
    const next = { ...schema, fields }
    try {
      exportFormSchema(next)
      setSchema(next); setGroupStatus('Groupe enregistré.'); setExported(''); setError(''); setSubmitted(false); setPreviewVersion(previous => previous + 1)
    } catch { setGroupStatus('Groupe invalide : vérifiez la légende, la contiguïté et les étapes.') }
  }

  function removeGroup(legend: string) {
    const fields = schema.fields.map(field => {
      if (field.group !== legend) return field
      const { group: _group, ...rest } = field
      return rest
    })
    const next = { ...schema, fields }
    try {
      exportFormSchema(next)
      focusAfterGroupRemoval.current = true
      setSchema(next); setGroupStatus('Groupe supprimé, champs conservés.'); setExported(''); setError(''); setSubmitted(false); setPreviewVersion(previous => previous + 1)
    } catch { setGroupStatus('Suppression impossible : le schéma est invalide.') }
  }

  function moveFieldTo(index: number, target: number) {
    const field = schema.fields[index]
    const other = schema.fields[target]
    if (!field) return
    const group = schema.steps?.find(step => step.includes(field.name))
    if (!other || (schema.steps && (!group || !group.includes(other.name)))) {
      setMoveStatus(`Déplacement impossible pour ${field.name} : limite de l’étape.`)
      return
    }
    if (index === target) return
    const fields = [...schema.fields]
    fields.splice(index, 1)
    fields.splice(target, 0, field)
    const steps = schema.steps?.map(step => step === group ? fields.filter(item => step.includes(item.name)).map(item => item.name) : [...step])
    const next = { ...schema, fields, ...(steps ? { steps } : {}) }
    try {
      exportFormSchema(next)
      setSchema(next); setMoveStatus(`${field.name} déplacé à la position ${target + 1}.`)
      setExported(''); setError(''); setSubmitted(false); setPreviewVersion(previous => previous + 1)
    } catch { setMoveStatus(`Déplacement impossible pour ${field.name} : ordre ou schéma invalide.`) }
  }

  function moveField(index: number, direction: -1 | 1) { moveFieldTo(index, index + direction) }

  function fieldAt(x: number, y: number) {
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-field-name]')
    return element && fieldListRef.current?.contains(element) ? element.dataset.fieldName : undefined
  }

  function startDrag(event: PointerEvent<HTMLSpanElement>, source: string) {
    if (event.button !== 0 || schema.fields.length < 2) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragSession.current = { source, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, started: false }
  }

  function scrollDrag() {
    const session = dragSession.current
    if (!session?.started || session.x === undefined || session.y === undefined) { scrollFrame.current = null; return }
    const delta = session.y < 70 ? -12 : session.y > window.innerHeight - 70 ? 12 : 0
    if (!delta) { scrollFrame.current = null; return }
    const before = window.scrollY
    window.scrollBy(0, delta)
    session.target = fieldAt(session.x, session.y)
    setDragging({ source: session.source, target: session.target })
    scrollFrame.current = window.scrollY === before ? null : requestAnimationFrame(scrollDrag)
  }

  function moveDrag(event: PointerEvent<HTMLSpanElement>) {
    const session = dragSession.current
    if (!session || event.pointerId !== session.pointerId) return
    if (!session.started && Math.hypot(event.clientX - session.startX, event.clientY - session.startY) < 6) return
    session.started = true
    session.x = event.clientX; session.y = event.clientY
    if (scrollFrame.current === null) scrollFrame.current = requestAnimationFrame(scrollDrag)
    session.target = fieldAt(event.clientX, event.clientY)
    setDragging({ source: session.source, target: session.target })
  }

  function endDrag(event: PointerEvent<HTMLSpanElement>) {
    const session = dragSession.current
    if (!session || event.pointerId !== session.pointerId) return
    dragSession.current = null
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current)
    scrollFrame.current = null
    setDragging(null)
    session.target = fieldAt(event.clientX, event.clientY)
    if (!session.started || !session.target) return
    const source = schema.fields.findIndex(field => field.name === session.source)
    const target = schema.fields.findIndex(field => field.name === session.target)
    if (source >= 0 && target >= 0) moveFieldTo(source, target)
  }

  function cancelDrag() { dragSession.current = null; if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current); scrollFrame.current = null; setDragging(null) }

  let validSchema: FormSchema | undefined
  try { validSchema = parseFormSchema(exportFormSchema(schema)) } catch { /* Draft can be incomplete while editing. */ }

  function prepareImport() {
    try { setImportCandidate(parseFormSchema(importText)); setImportError('') }
    catch { setImportCandidate(null); setImportError('Import invalide : vérifiez le schéma JSON.') }
  }
  function cancelImport() { setImportCandidate(null); setImportError(''); importInput.current?.focus() }
  function confirmImport() {
    if (!importCandidate || !validSchema) return
    setSchema(importCandidate); setImportCandidate(null); setImportError(''); setExported(''); setError(''); setSubmitted(false)
    setRenameDrafts(new Map()); setRenameError(''); setRemoveError(''); setMoveStatus(''); setAddError(''); setGroupStatus('')
    setPreviewVersion(previous => previous + 1); importInput.current?.focus()
  }
  const fieldNames = (value: FormSchema) => value.fields.map(field => field.name).join(', ') || 'aucun'
  const stepSummary = (value: FormSchema) => (value.steps ?? [value.fields.map(field => field.name)]).map((step, index) => `Étape ${index + 1} : ${step.join(', ')}`).join(' ; ')
  const groupSummary = (value: FormSchema) => {
    const groups = new Map<string, string[]>()
    for (const field of value.fields) if (field.group) groups.set(field.group, [...(groups.get(field.group) ?? []), field.name])
    return [...groups].map(([label, names]) => `${label} : ${names.join(', ')}`).join(' ; ') || 'aucun'
  }
  const added = importCandidate?.fields.filter(field => !schema.fields.some(current => current.name === field.name)).map(field => field.name) ?? []
  const removed = schema.fields.filter(field => importCandidate && !importCandidate.fields.some(candidate => candidate.name === field.name)).map(field => field.name)
  const changed = importCandidate?.fields.filter(field => {
    const current = schema.fields.find(item => item.name === field.name)
    return current && !sameSchema({ fields: [current] }, { fields: [field] })
  }).map(field => field.name) ?? []

  function exportSchema() {
    try { setExported(exportFormSchema(schema)); setError('') }
    catch { setExported(''); setError('Le schéma est invalide. Vérifiez les libellés et les références.') }
  }

  return <section aria-label="Constructeur de formulaire" className="workspace">
    <div className="editor">
    <div className="editor-heading"><div><h2>Modifier les champs</h2><p>Glissez les champs ou utilisez les boutons pour changer leur ordre.</p></div>
    <div className="history-actions"><button type="button" className="icon-button" aria-label="Annuler" title="Annuler" disabled={!hasDraft && history.past.length === 0} onClick={() => travel('undo')}><Icon name="undo" /></button>
    <button type="button" className="icon-button" aria-label="Rétablir" title="Rétablir" disabled={hasDraft || history.future.length === 0} onClick={() => travel('redo')}><Icon name="redo" /></button></div></div>
    <p role="status" aria-label="Déplacement des champs" aria-live="polite" className="move-status">{moveStatus}</p>
    <div className="field-list" ref={fieldListRef}>
    {schema.fields.map((field, index) => <fieldset key={field.name} data-field-name={field.name} className={`field-card${dragging?.source === field.name ? ' is-dragging' : ''}${dragging?.target === field.name && dragging.source !== field.name ? ' is-drop-target' : ''}`}>
      <legend><span className="field-legend"><span>{field.name}</span><span aria-hidden="true" className="drag-handle" onPointerDown={event => startDrag(event, field.name)} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={cancelDrag} title="Glisser pour réordonner"><Icon name="grip" /></span></span></legend>
      <label>Nouveau nom <input ref={element => { if (element) renameInputs.current.set(field.name, element); else renameInputs.current.delete(field.name) }} value={renameDrafts.get(field.name) ?? field.name} onChange={event => {
        const value = event.target.value
        setRenameDrafts(previous => new Map(previous).set(field.name, value))
      }} /></label>
      <button type="button" onClick={() => renameField(field.name)}>Renommer {field.name}</button>
      <label>Libellé <input value={field.label} aria-invalid={!field.label.trim() || field.label.trim().length > 200} aria-describedby={!field.label.trim() || field.label.trim().length > 200 ? `${labelErrorPrefix}-label-${index}` : undefined} onChange={event => update(index, { label: event.target.value })} /></label>
      {(!field.label.trim() || field.label.trim().length > 200) && <p id={`${labelErrorPrefix}-label-${index}`}>Le libellé doit contenir entre 1 et 200 caractères hors espaces autour.</p>}
      <label>Texte d’aide facultatif <textarea maxLength={1000} value={field.description ?? ''} onChange={event => update(index, { description: event.target.value.trim() ? event.target.value : undefined })} /></label>
      <label>Type de champ <select value={field.type ?? 'text'} onChange={event => {
        const type = event.target.value as 'text' | 'textarea' | 'select'
        if (type === 'select') update(index, { type, options: [{ value: 'option1', label: 'Option 1' }] })
        else update(index, { type, options: undefined })
        if (type === 'select' || field.type === 'select') setPreviewVersion(previous => previous + 1)
      }}>
        <option value="text">Texte sur une ligne</option>
        <option value="textarea">Texte sur plusieurs lignes</option>
        <option value="select">Liste de choix</option>
      </select></label>
      {field.type === 'select' && <fieldset className="option-editor">
        <legend>Options</legend>
        <p>Changer le type retire les options du schéma ; Annuler permet de les restaurer. Modifier une valeur, ajouter ou supprimer une option réinitialise l’aperçu.</p>
        {(field.options ?? []).map((option, optionIndex) => {
          const duplicate = field.options?.some((other, otherIndex) => otherIndex !== optionIndex && other.value === option.value)
          const invalidValue = !option.value || option.value.trim() !== option.value || option.value.length > 200 || duplicate
          const invalidLabel = !option.label.trim() || option.label.trim().length > 200
          const optionErrorId = `${labelErrorPrefix}-option-${index}-${optionIndex}`
          return <fieldset key={optionIndex} className="option-card">
            <legend>Option {optionIndex + 1}</legend>
            <label>Valeur <input ref={element => { const key = `${field.name}:${optionIndex}`; if (element) optionInputs.current.set(key, element); else optionInputs.current.delete(key) }} maxLength={200} value={option.value} aria-invalid={!!invalidValue} aria-describedby={invalidValue ? optionErrorId : undefined} onChange={event => {
              const value = event.target.value
              update(index, { options: field.options?.map((item, i) => i === optionIndex ? { ...item, value } : item) })
              setPreviewVersion(previous => previous + 1)
            }} /></label>
            <label>Libellé <input maxLength={200} value={option.label} aria-invalid={invalidLabel} aria-describedby={invalidLabel ? optionErrorId : undefined} onChange={event => {
              const label = event.target.value
              update(index, { options: field.options?.map((item, i) => i === optionIndex ? { ...item, label } : item) })
            }} /></label>
            {(invalidValue || invalidLabel) && <p id={optionErrorId}>Valeur unique sans espaces autour et libellé non vide requis.</p>}
            <button type="button" disabled={(field.options?.length ?? 0) <= 1} onClick={() => {
              focusAfterOptionChange.current = { field: field.name, index: Math.max(0, optionIndex - 1) }
              update(index, { options: field.options?.filter((_, i) => i !== optionIndex) })
              setPreviewVersion(previous => previous + 1)
            }}>Supprimer l’option {optionIndex + 1}</button>
          </fieldset>
        })}
        <button type="button" disabled={(field.options?.length ?? 0) >= 100} onClick={() => {
          const options = field.options ?? []
          let suffix = 1
          while (options.some(option => option.value === `option${suffix}`)) suffix++
          focusAfterOptionChange.current = { field: field.name, index: options.length }
          update(index, { options: [...options, { value: `option${suffix}`, label: `Option ${suffix}` }] })
          setPreviewVersion(previous => previous + 1)
        }}>Ajouter une option</button>
      </fieldset>}
      <label><input type="checkbox" checked={field.required ?? false} onChange={event => update(index, { required: event.target.checked })} /> Champ requis</label>
      <label>Afficher si <select value={field.showWhen?.field ?? ''} onChange={event => {
        const source = event.target.value
        update(index, { showWhen: source ? { field: source, equals: field.showWhen?.equals ?? '' } : undefined })
        setPreviewVersion(previous => previous + 1)
      }}>
        <option value="">Toujours afficher</option>
        {schema.fields.slice(0, index).map(previous => <option key={previous.name} value={previous.name}>{previous.label} ({previous.name})</option>)}
      </select></label>
      {field.showWhen && <label>Valeur attendue <input maxLength={1000} value={field.showWhen.equals} onChange={event => {
        update(index, { showWhen: { field: field.showWhen!.field, equals: event.target.value } })
        setPreviewVersion(previous => previous + 1)
      }} /></label>}
      <div className="field-actions"><button type="button" className="icon-button" aria-label={`Monter ${field.name}`} title={`Monter ${field.name}`} onClick={() => moveField(index, -1)}><Icon name="up" /></button>
      <button type="button" className="icon-button" aria-label={`Descendre ${field.name}`} title={`Descendre ${field.name}`} onClick={() => moveField(index, 1)}><Icon name="down" /></button>
      <button type="button" className="icon-button delete-button" aria-label={`Supprimer ${field.name}`} title={`Supprimer ${field.name}`} onClick={() => removeField(field.name)}><Icon name="delete" /></button></div>
    </fieldset>)}
    </div>
    <fieldset>
      <legend>Groupes visuels</legend>
      <label>Légende du groupe <input ref={groupLegendInput} value={groupLegend} onChange={event => setGroupLegend(event.target.value)} /></label>
      <label>Premier champ <select value={schema.fields.some(field => field.name === groupStart) ? groupStart : ''} onChange={event => setGroupStart(event.target.value)}>{!schema.fields.some(field => field.name === groupStart) && <option value="">Choisir un champ</option>}{schema.fields.map(field => <option key={field.name} value={field.name}>{field.label} ({field.name})</option>)}</select></label>
      <label>Dernier champ <select value={schema.fields.some(field => field.name === groupEnd) ? groupEnd : ''} onChange={event => setGroupEnd(event.target.value)}>{!schema.fields.some(field => field.name === groupEnd) && <option value="">Choisir un champ</option>}{schema.fields.map(field => <option key={field.name} value={field.name}>{field.label} ({field.name})</option>)}</select></label>
      <button type="button" onClick={applyGroup}>Enregistrer le groupe</button>
      {[...new Set(schema.fields.map(field => field.group).filter((group): group is string => Boolean(group)))].map(group => <button key={group} type="button" onClick={() => removeGroup(group)}>Supprimer le groupe {group}</button>)}
      <p role="status" aria-live="polite">{groupStatus}</p>
    </fieldset>
    {renameError && <p role="alert">{renameError}</p>}
    {removeError && <p role="alert">{removeError}</p>}
    <fieldset>
      <legend>Ajouter un champ texte</legend>
      <label>Nom du nouveau champ <input ref={newNameInput} value={newName} onChange={event => setNewName(event.target.value)} /></label>
      <label>Libellé du nouveau champ <input value={newLabel} onChange={event => setNewLabel(event.target.value)} /></label>
      <label>Étape <select value={newStep} onChange={event => setNewStep(Number(event.target.value))}>
        {(schema.steps ?? [schema.fields.map(field => field.name)]).map((_, index) => <option key={index} value={index}>Étape {index + 1}</option>)}
        <option value={-1}>Nouvelle étape</option>
      </select></label>
      <button type="button" onClick={addField}>Ajouter le champ</button>
      {addError && <p role="alert">{addError}</p>}
    </fieldset>
    <fieldset>
      <legend>Importer un schéma</legend>
      <label>Schéma JSON à importer <textarea ref={importInput} value={importText} onChange={event => { setImportText(event.target.value); setImportCandidate(null); setImportError('') }} /></label>
      <button type="button" onClick={prepareImport}>Prévisualiser l’import</button>
      {importError && <p role="alert">{importError}</p>}
      {importCandidate && <section aria-label="Aperçu des changements" aria-live="polite">
        <h3>Aperçu des changements</h3>
        <p>Champs ajoutés : {added.join(', ') || 'aucun'}</p>
        <p>Champs supprimés : {removed.join(', ') || 'aucun'}</p>
        <p>Champs modifiés : {changed.join(', ') || 'aucun'}</p>
        {changed.map(name => <div key={name}><p>Avant {name} : {JSON.stringify(schema.fields.find(field => field.name === name))}</p><p>Après {name} : {JSON.stringify(importCandidate.fields.find(field => field.name === name))}</p></div>)}
        <p>Ordre actuel : {fieldNames(schema)}</p><p>Nouvel ordre : {fieldNames(importCandidate)}</p>
        <p>Étapes actuelles : {stepSummary(schema)}</p><p>Nouvelles étapes : {stepSummary(importCandidate)}</p>
        <p>Groupes actuels : {groupSummary(schema)}</p><p>Nouveaux groupes : {groupSummary(importCandidate)}</p>
        {!validSchema && <p>Corrigez le schéma actuel avant de le remplacer.</p>}
        <button type="button" disabled={!validSchema} onClick={confirmImport}>Confirmer le remplacement</button>
        <button type="button" onClick={cancelImport}>Annuler l’import</button>
      </section>}
    </fieldset>
    <button type="button" onClick={exportSchema}>Exporter le schéma</button>
    {error && <p role="alert">{error}</p>}
    {exported && <label>Schéma JSON <textarea readOnly value={exported} /></label>}
    </div>
    <aside className="preview" aria-labelledby={previewTitleId} tabIndex={0}>
    <div className="preview-heading"><h2 id={previewTitleId}>Aperçu</h2><p>Testez votre formulaire en direct.</p></div>
    {validSchema ? <Form key={previewVersion} schema={validSchema} onSubmit={() => setSubmitted(true)} /> : <p>Complétez les champs pour afficher l’aperçu.</p>}
    {submitted && <p role="status">Formulaire soumis dans l’aperçu.</p>}
    </aside>
  </section>
}
