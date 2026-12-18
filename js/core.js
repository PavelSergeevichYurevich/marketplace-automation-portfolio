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
  const lines = []
  const documents = []
  const acceptedActs = new Set()
  for (const { name, platform, rows } of sources.filter((s) => s.platform)) {
    const instances = new Map()
    const excluded = new Set()
    for (const row of rows) {
      const { doc, instance, kind } = row
      if (!doc) continue
      const key = JSON.stringify([doc, instance])
      if (!instances.has(key)) {
        instances.set(key, { name, platform, doc, instance, kind, items: [] })
      }
      instances.get(key).items.push(row)
    }

    // Одно решение на экземпляр, даже если его строки идут вперемешку.
    for (const document of instances.values()) {
      const { doc, kind, items } = document
      const act = JSON.stringify([name, doc])
      let reason = ''
      if (items.some((item) => item.service)) reason = 'Служебный документ'
      else if (platform === 'WB' && kind === 1) {
        if (acceptedActs.has(act)) reason = 'Дубликат акта'
        else acceptedActs.add(act)
      }
      documents.push({ ...document, reason })
      if (reason) for (const item of items) excluded.add(item)
    }

    for (const row of rows) {
      if (excluded.has(row)) continue
      const { sku, qty } = row
      const price = prices.get(sku) ?? null
      const cost = qty === 0 ? 0 : price === null ? null : qty * price
      lines.push({ name, platform, ...row, price, cost })
    }
  }
  return { lines, documents, total: summarize(lines) }
}
