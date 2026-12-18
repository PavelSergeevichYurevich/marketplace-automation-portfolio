import { labels, period } from './data.js'
import { summarize } from './core.js'
import { messages } from './diagnostics.js'

export const value = (m) =>
  m.cost === null
    ? 'Неизвестно'
    : m.partial
      ? m.cost + ' (известная часть)'
      : m.cost
export function groups(lines) {
  const names = [
    ...new Set(lines.map((r) => r.name)),
    ...new Set(lines.map((r) => r.platform)),
    'Всего',
  ]
  return names.map((name) => ({
    name,
    ...summarize(
      lines.filter(
        (r) => name === 'Всего' || r.name === name || r.platform === name,
      ),
    ),
  }))
}
export function summary(lines, kinds) {
  return [
    [
      'Источник',
      ...kinds.flatMap((k) => [labels[k] + ', шт.', labels[k] + ', ₽']),
      'Без цены, SKU',
    ],
    ...groups(lines).map((g) => [
      g.name,
      ...kinds.flatMap((k) => [g.metrics[k].qty, value(g.metrics[k])]),
      g.unpriced,
    ]),
  ]
}
export function details(lines) {
  return [
    [
      'Магазин',
      'SKU',
      'Показатель',
      'Документ',
      'Шт.',
      'Цена, ₽',
      'Стоимость, ₽',
    ],
    ...lines.map((r) => [
      r.name,
      r.sku,
      labels[r.kind],
      r.doc || '—',
      r.qty,
      r.price ?? 'Нет цены',
      r.cost ?? 'Неизвестно',
    ]),
  ]
}
export function controls(docs) {
  return [
    ['Магазин', 'Документ', 'Экземпляр', 'SKU', 'Шт.', 'Решение'],
    ...docs.flatMap((d) =>
      d.items.map((item) => [
        d.name,
        d.doc,
        d.instance,
        item.sku,
        item.qty,
        d.reason ? 'Исключён · ' + d.reason : 'Учтён',
      ]),
    ),
  ]
}
export function diagnostics(sources, report) {
  return [
    ['Источник', 'Дата', 'Способ', 'Записей', 'Диагностика'],
    ...sources.map((s) => [
      s.name,
      s.date,
      s.method,
      s.rows.length,
      messages(s, report),
    ]),
  ]
}
export function dates(sources) {
  return (
    'Период ' +
    period +
    ' · WB и Ozon ' +
    sources[0].date +
    ' · Прайс 1С ' +
    sources.at(-1).date
  )
}
export function sheets(sources, report) {
  const { lines, documents } = report
  return {
    Сводка: [
      [dates(sources)],
      ['Демонстрационный прототип. Синтетические данные'],
      ...summary(lines, [0, 1, 2]),
    ],
    'Детализация остатков': details(lines.filter((r) => !r.kind)),
    'Утраты WB': details(lines.filter((r) => r.kind === 1)),
    'Снятые остатки Ozon': details(lines.filter((r) => r.kind === 2)),
    'Товары без цены': details(lines.filter((r) => r.price === null)),
    'Контроль документов': controls(documents),
    Диагностика: diagnostics(sources, report),
  }
}
