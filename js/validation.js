import { shops, priceName } from './data.js'
export function missing(sources) {
  return [...shops, priceName].filter(
    (name) => !sources.some((s) => s.name === name && s.rows.length),
  )
}
