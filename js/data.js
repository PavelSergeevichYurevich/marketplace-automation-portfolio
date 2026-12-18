export const period = '01–15.12.2026'
export const shops = Array.from({ length: 9 }, (_, i) =>
  i < 5 ? 'WB-0' + (i + 1) : 'Ozon-0' + (i - 4),
)
export const priceName = 'Прайс 1С'
export const scenarios = [
  'Корректный комплект',
  'Отсутствует закупочная цена',
  'Дубликат акта WB',
  'Отсутствует обязательный источник',
  'Служебный документ',
  'Недоступность одного источника API',
  'Замена недоступного источника демонстрационным файлом',
]
export const modes = ['API', 'Ручная загрузка', 'Гибридный режим']
export const labels = ['Остатки', 'Утраты WB', 'Снятые остатки Ozon']
export function sample() {
  const prices = [450, 720, 150, 0].map((price, i) => ({
    sku: 'SKU-10' + i,
    price,
  }))
  const stock = [
    [42, 30, 18, 4],
    [32, 20, 5, 0],
    [64, 14, 24, 2],
    [13, 37, 29, 1],
    [55, 22, 10, 5],
    [36, 14, 8, 2],
    [61, 32, 14, 4],
    [29, 27, 19, 0],
    [43, 26, 12, 1],
  ]
  const sources = shops.map((name, i) => {
    const wb = i < 5
    const rows = stock[i].map((qty, j) => ({
      sku: prices[j].sku,
      qty,
      kind: 0,
    }))
    rows.push({
      sku: prices[i % 3].sku,
      qty: (i % 4) + 1,
      kind: wb ? 1 : 2,
      instance: 1,
      doc: (wb ? 'Акт ' : 'Снятие ') + (101 + i),
    })
    return {
      name,
      platform: wb ? 'WB' : 'Ozon',
      type: wb ? 'Остатки и акты' : 'Остатки и снятия',
      date: '15.12.2026',
      rows,
    }
  })
  return [
    ...sources,
    {
      name: priceName,
      type: 'Закупочные цены',
      date: '14.12.2026',
      rows: prices,
    },
  ]
}
