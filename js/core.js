import { missing } from './validation.js'
import { priceName } from './data.js'

export function summarize(lines) {
  const metrics = [0, 1, 2].map((kind) => {
    const rows = lines.filter((r) => r.kind === kind)
    const known = rows.filter((r) => r.cost !== null)
    return {
      qty: rows.reduce((n, r) => n + r.qty, 0),
      cost:
        rows.length && !known.length
          ? null
          : known.reduce((n, r) => n + r.cost, 0),
      partial: known.length < rows.length,
    }
  })
  const unpriced = new Set(
    lines.filter((r) => r.price === null).map((r) => r.sku),
  ).size
  return { metrics, unpriced }
}

export function calculate(sources) {
  if (missing(sources).length) throw Error('Неполный комплект')
  const prices = new Map(
    sources.find((s) => s.name === priceName).rows.map((r) => [r.sku, r.price]),
  )
  const lines = [],
    documents = [],
    seen = new Set()
  for (const { name, platform, rows } of sources.filter((s) => s.platform)) {
    for (const row of rows) {
      const { sku, qty, kind, doc, service } = row
      if (doc) {
        const key = JSON.stringify([name, doc, sku, qty])
        const reason = service
          ? 'Служебный документ'
          : kind === 1 && seen.has(key)
            ? 'Дубликат акта'
            : ''
        documents.push({ name, platform, ...row, reason })
        if (reason) continue
        seen.add(key)
      }
      const price = prices.get(sku) ?? null
      const cost = qty === 0 ? 0 : price === null ? null : qty * price
      lines.push({ name, platform, ...row, price, cost })
    }
  }
  return { lines, documents, total: summarize(lines) }
}
