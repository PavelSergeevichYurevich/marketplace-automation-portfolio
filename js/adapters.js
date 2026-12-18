import { sample } from './data.js'

export function prepare(mode, scenario) {
  const sources = sample()
  for (const source of sources)
    source.method =
      mode === 1 || (mode === 2 && !source.platform) ? 'Файл' : 'API'
  if (scenario === 1) sources.at(-1).rows[0].price = null
  const rows = sources[0].rows
  if (scenario === 2) {
    const act = rows.filter((row) => row.doc === 'Акт 101' && row.instance === 1)
    rows.push(...act.map((row) => ({ ...row, instance: 2 })))
  }
  if (scenario === 4)
    rows.push({ ...rows.at(-1), doc: 'Справка 301', service: true, qty: 12 })
  if (scenario === 3) sources[1].rows = []
  if (scenario === 5 || scenario === 6) {
    sources[5].failed = true
    sources[5].rows = []
    if (scenario === 6) replaceSource(sources)
  }
  return sources
}

export function replaceSource(sources) {
  const source = sources.find((s) => s.failed)
  source.rows = sample().find((s) => s.name === source.name).rows
  source.method = 'Файл'
}
