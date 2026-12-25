// A strict reader of the DXF files the app writes (release 12), for tests: it does not forgive anything a CAD program
// might not. `readDxf` turns the text into sections and entities; `dxfProblems` lists everything wrong with it (empty
// means the file is sound).

const SECTIONS = ['HEADER', 'TABLES', 'BLOCKS', 'ENTITIES']
const ENTITY_TYPES = ['LINE', 'POLYLINE', 'VERTEX', 'SEQEND', 'ARC', 'CIRCLE', 'TEXT']
const isFloatCode = (code) => (code >= 10 && code <= 59) || (code >= 110 && code <= 149) || (code >= 210 && code <= 239) || (code >= 1010 && code <= 1059)
const isIntCode = (code) => (code >= 60 && code <= 99) || (code >= 160 && code <= 179) || (code >= 270 && code <= 289) || (code >= 1060 && code <= 1071)

// -> { pairs: [{ code, value, line }], problems: [] }: the text as group code / value pairs
function pairsOf(text) {
  const problems = []
  if (typeof text !== 'string' || text.length === 0) return { pairs: [], problems: ['the file is empty'] }
  if (!text.endsWith('\n')) problems.push('the file does not end with a line break')
  const lines = text.replace(/\r?\n$/, '').split(/\r?\n/)
  if (lines.length % 2 !== 0) problems.push(`odd number of lines (${lines.length}): a group code has no value`)
  const pairs = []
  for (let i = 0; i < lines.length; i += 2) {
    const codeText = lines[i]
    const value = lines[i + 1] ?? ''
    if (!/^\s*-?\d+\s*$/.test(codeText)) {
      problems.push(`line ${i + 1}: "${codeText}" is not an integer group code`)
      continue
    }
    const code = Number(codeText)
    if (/NaN|Infinity/i.test(value)) problems.push(`line ${i + 2}: "${value}" is not a number`)
    if (isFloatCode(code) && !/^-?\d+\.\d+$/.test(value.trim())) problems.push(`line ${i + 2}: group ${code} holds "${value}", not a plain decimal number`)
    if (isIntCode(code) && !/^-?\d+$/.test(value.trim())) problems.push(`line ${i + 2}: group ${code} holds "${value}", not a whole number`)
    if ((code === 1 || code === 2 || code === 3 || code === 8) && value.length > 255) problems.push(`line ${i + 2}: text is longer than 255 characters`)
    if (/[^\x20-\x7e]/.test(value)) problems.push(`line ${i + 2}: "${value}" has a character that is not plain ASCII`)
    pairs.push({ code, value, line: i + 1 })
  }
  return { pairs, problems }
}

// -> { problems, header: { $NAME: [values] }, layers: [{ name, color }], entities: [{ type, layer, codes: [[code, value]], points?, closed? }], counts }
export function readDxf(text) {
  const { pairs, problems } = pairsOf(text)
  const header = {}
  const layers = []
  const tables = {}
  const entities = []
  const sectionsSeen = []

  let at = 0
  const last = pairs[pairs.length - 1]
  if (!(last?.code === 0 && last.value === 'EOF')) problems.push('the file does not end with 0 / EOF')
  const eof = pairs.findIndex((p) => p.code === 0 && p.value === 'EOF')
  if (eof !== -1 && eof !== pairs.length - 1) problems.push('there is something after EOF')

  while (at < pairs.length && !(pairs[at].code === 0 && pairs[at].value === 'EOF')) {
    if (!(pairs[at].code === 0 && pairs[at].value === 'SECTION')) {
      problems.push(`line ${pairs[at].line}: expected SECTION, found ${pairs[at].code} / ${pairs[at].value}`)
      at += 1
      continue
    }
    const name = pairs[at + 1]?.code === 2 ? pairs[at + 1].value : null
    if (!SECTIONS.includes(name)) problems.push(`line ${pairs[at].line}: unknown section ${name}`)
    sectionsSeen.push(name)
    at += 2
    const body = []
    while (at < pairs.length && !(pairs[at].code === 0 && (pairs[at].value === 'ENDSEC' || pairs[at].value === 'EOF'))) body.push(pairs[at++])
    if (!(pairs[at]?.code === 0 && pairs[at].value === 'ENDSEC')) {
      problems.push(`section ${name} is never closed with ENDSEC`)
      break
    }
    at += 1

    // each section's records: a record starts at a group 0
    const records = []
    body.forEach((pair) => {
      if (pair.code === 0) records.push({ type: pair.value, line: pair.line, codes: [] })
      else if (records.length > 0) records[records.length - 1].codes.push([pair.code, pair.value])
      else if (name !== 'HEADER') problems.push(`line ${pair.line}: group ${pair.code} before any record in ${name}`)
    })

    if (name === 'HEADER') {
      let current = null
      body.forEach((pair) => {
        if (pair.code === 9) {
          current = pair.value
          header[current] = []
        } else if (current) header[current].push([pair.code, pair.value])
        else problems.push(`line ${pair.line}: header value with no variable name`)
      })
    }

    if (name === 'TABLES') {
      let table = null
      records.forEach((record) => {
        if (record.type === 'TABLE') {
          table = { name: record.codes.find(([c]) => c === 2)?.[1], declared: Number(record.codes.find(([c]) => c === 70)?.[1]), entries: [], closed: false }
          tables[table.name] = table
        } else if (record.type === 'ENDTAB') {
          if (!table) problems.push('ENDTAB with no TABLE')
          else table.closed = true
          table = null
        } else if (table) table.entries.push(record)
        else problems.push(`line ${record.line}: ${record.type} outside a table`)
      })
      if (table) problems.push(`table ${table.name} is never closed with ENDTAB`)
      Object.values(tables).forEach((t) => {
        if (t.entries.length !== t.declared) problems.push(`table ${t.name} says it has ${t.declared} entries and has ${t.entries.length}`)
      })
    }

    if (name === 'BLOCKS') {
      let open = false
      records.forEach((record) => {
        if (record.type === 'BLOCK') open = true
        else if (record.type === 'ENDBLK') {
          if (!open) problems.push('ENDBLK with no BLOCK')
          open = false
        }
      })
      if (open) problems.push('a BLOCK is never closed with ENDBLK')
    }

    if (name === 'ENTITIES') {
      let polyline = null
      records.forEach((record) => {
        if (!ENTITY_TYPES.includes(record.type)) {
          problems.push(`line ${record.line}: unknown entity ${record.type}`)
          return
        }
        const code = (c) => record.codes.filter(([k]) => k === c).map(([, v]) => v)
        const entity = { type: record.type, line: record.line, layer: code(8)[0], codes: record.codes }
        if (entity.layer === undefined) problems.push(`line ${record.line}: ${record.type} has no layer`)
        const need = (...needed) => needed.forEach((c) => code(c).length === 0 && problems.push(`line ${record.line}: ${record.type} has no group ${c}`))
        const num = (c) => Number(code(c)[0])
        if (record.type === 'LINE') {
          need(10, 20, 11, 21)
          entity.points = [[num(10), num(20)], [num(11), num(21)]]
        }
        if (record.type === 'ARC') {
          need(10, 20, 40, 50, 51)
          Object.assign(entity, { centre: [num(10), num(20)], radius: num(40), from: num(50), to: num(51) })
          if (!(entity.radius > 0)) problems.push(`line ${record.line}: ARC with no radius`)
        }
        if (record.type === 'CIRCLE') {
          need(10, 20, 40)
          Object.assign(entity, { centre: [num(10), num(20)], radius: num(40) })
          if (!(entity.radius > 0)) problems.push(`line ${record.line}: CIRCLE with no radius`)
        }
        if (record.type === 'TEXT') {
          need(10, 20, 40, 1)
          Object.assign(entity, { at: [num(10), num(20)], height: num(40), text: code(1)[0] ?? '', turn: code(50).length ? num(50) : 0, align: [code(72)[0], code(73)[0]] })
          if (!(entity.height > 0)) problems.push(`line ${record.line}: TEXT with no height`)
          if (code(72).length > 0 && (code(11).length === 0 || code(21).length === 0)) problems.push(`line ${record.line}: aligned TEXT has no alignment point`)
        }
        if (record.type === 'POLYLINE') {
          if (polyline) problems.push(`line ${record.line}: POLYLINE inside a POLYLINE`)
          polyline = Object.assign(entity, { points: [], closed: (Number(code(70)[0]) & 1) === 1, sequenceEnded: false })
          if (code(66)[0] !== '1') problems.push(`line ${record.line}: POLYLINE without the vertices-follow flag`)
          entities.push(entity)
          return
        }
        if (record.type === 'VERTEX') {
          need(10, 20)
          if (!polyline) problems.push(`line ${record.line}: VERTEX outside a POLYLINE`)
          else {
            polyline.points.push([num(10), num(20)])
            if (entity.layer !== polyline.layer) problems.push(`line ${record.line}: VERTEX on a different layer from its POLYLINE`)
          }
          return
        }
        if (record.type === 'SEQEND') {
          if (!polyline) problems.push(`line ${record.line}: SEQEND with no POLYLINE`)
          else {
            polyline.sequenceEnded = true
            if (polyline.points.length < (polyline.closed ? 3 : 2)) problems.push(`line ${polyline.line}: POLYLINE with too few vertices`)
            polyline = null
          }
          return
        }
        if (polyline) problems.push(`line ${record.line}: ${record.type} inside a POLYLINE (it has no SEQEND)`)
        entities.push(entity)
      })
      if (polyline) problems.push(`line ${polyline.line}: POLYLINE with no SEQEND`)
    }
  }

  // sections: each once, in order
  if (sectionsSeen.join() !== SECTIONS.join()) problems.push(`sections are ${sectionsSeen.join(', ')}; expected ${SECTIONS.join(', ')}`)

  // the layer table, and every entity on a layer in it
  const layerRecords = tables.LAYER?.entries ?? []
  layerRecords.forEach((record) => layers.push({ name: record.codes.find(([c]) => c === 2)?.[1], color: Number(record.codes.find(([c]) => c === 62)?.[1]) }))
  const names = layers.map((l) => l.name)
  if (new Set(names).size !== names.length) problems.push('two layers have the same name')
  if (!names.includes('0')) problems.push('there is no layer 0')
  layers.forEach((layer) => {
    if (!/^[A-Z0-9$_-]{1,31}$/.test(layer.name ?? '')) problems.push(`layer name "${layer.name}" is not one a CAD program accepts`)
    if (!(layer.color >= 1 && layer.color <= 255)) problems.push(`layer ${layer.name} has no colour`)
  })
  entities.forEach((entity) => {
    if (entity.layer !== undefined && !names.includes(entity.layer)) problems.push(`line ${entity.line}: ${entity.type} is on layer ${entity.layer}, which is not in the LAYER table`)
  })

  // handles, when there are any, are unique
  const handles = pairs.filter((p) => p.code === 5 || p.code === 105).map((p) => p.value)
  if (new Set(handles).size !== handles.length) problems.push('two things have the same handle')

  // a table's linetype must exist
  const lineTypes = (tables.LTYPE?.entries ?? []).map((r) => r.codes.find(([c]) => c === 2)?.[1])
  layerRecords.forEach((record) => {
    const lineType = record.codes.find(([c]) => c === 6)?.[1]
    if (lineType && !lineTypes.includes(lineType)) problems.push(`a layer uses the linetype ${lineType}, which is not in the LTYPE table`)
  })

  const counts = {}
  entities.forEach((entity) => {
    counts[entity.layer] = (counts[entity.layer] ?? 0) + 1
  })
  return { problems, header, layers, entities, counts, tables }
}

// everything wrong with the file (an empty list for a sound one)
export const dxfProblems = (text) => readDxf(text).problems
