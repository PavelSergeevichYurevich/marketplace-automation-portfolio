import test from 'node:test'
import assert from 'node:assert/strict'
import { prepare } from '../js/adapters.js'
import { calculate, summarize } from '../js/core.js'
import { controls, summary } from '../js/tables.js'
import { Session } from '../js/state.js'
import { workbook } from '../js/export.js'
import { unzipSync, strFromU8 } from '../assets/fflate.mjs'

const run = (n) => calculate(prepare(0, n))
const baseline = run(0)
const rows = summary(baseline.lines, [0, 1, 2])
test('Девять магазинов, количество и стоимость', () => {
  assert.deepEqual(
    rows.slice(1, 10).map((r) => r.slice(1, 7)),
    [
      [94, 43200, 1, 450, 0, 0],
      [57, 29550, 2, 1440, 0, 0],
      [104, 42480, 3, 450, 0, 0],
      [80, 36840, 4, 1800, 0, 0],
      [92, 42090, 1, 720, 0, 0],
      [60, 27480, 0, 0, 2, 300],
      [111, 52590, 0, 0, 3, 1350],
      [75, 35340, 0, 0, 4, 2880],
      [82, 39870, 0, 0, 1, 150],
    ],
  )
})
test('Итоги по площадкам и общему комплекту', () => {
  assert.deepEqual(rows.slice(10), [
    ['WB', 427, 194160, 11, 4860, 0, 0, 0],
    ['Ozon', 328, 155280, 0, 0, 10, 4680, 0],
    ['Всего', 755, 349440, 11, 4860, 10, 4680, 0],
  ])
})
test('Количество × цена', () => assert.equal(baseline.lines[0].cost, 42 * 450))
test('Нулевая цена известна', () => {
  const r = baseline.lines[3]
  assert.deepEqual([r.qty, r.price, r.cost], [4, 0, 0])
})
test('Нулевой остаток без цены', () => {
  const s = prepare(0, 1)
  s[0].rows[0].qty = 0
  assert.equal(calculate(s).lines[0].cost, 0)
})
test('Один SKU без цены, количество сохранено', () => {
  const r = run(1)
  assert.equal(r.total.unpriced, 1)
  assert.equal(r.lines[0].cost, null)
  assert.equal(summarize([r.lines[0]]).metrics[0].cost, null)
  assert.deepEqual(
    r.total.metrics.map((m) => [m.qty, m.cost, m.partial]),
    [
      [755, 180690, true],
      [11, 2610, true],
      [10, 3330, true],
    ],
  )
})
for (const [n, reason] of [
  [2, 'Дубликат акта'],
  [4, 'Служебный документ'],
])
  test(reason, () => {
    const r = run(n)
    assert.deepEqual(r.lines, baseline.lines)
    assert.equal(r.documents[1].reason, reason)
  })
test('Неполный комплект и отказ API', () => {
  for (const n of [3, 5]) assert.throws(() => run(n), /Неполный/)
  assert.throws(() => calculate(prepare(0, 0).slice(0, 9)), /Неполный/)
})
test('Замена в гибридном режиме', () => {
  const s = new Session()
  s.choose(2, 5)
  s.load()
  s.replace()
  s.run()
  assert.equal(s.sources[5].method, 'Файл')
  assert.deepEqual(s.report, baseline)
  assert.deepEqual(s.sources, prepare(2, 6))
})
test('Снятия без повторного вычитания', () => {
  const s = prepare(0, 0)
  s[5].rows.at(-1).qty += 7
  const m = calculate(s).total.metrics
  assert.equal(m[2].qty, 17)
  assert.deepEqual(m.slice(0, 2), baseline.total.metrics.slice(0, 2))
})
test('Повторный расчёт и смена сценария', () => {
  const s = new Session()
  s.load()
  s.run()
  s.run()
  assert.deepEqual(s.report, baseline)
  s.choose(1, 1)
  assert.deepEqual(s.report, run(1))
  s.choose(0, 3)
  assert.equal(s.report, null)
})
test('Сброс отчёта', () => {
  const s = new Session()
  s.load()
  s.run()
  s.reset()
  assert.deepEqual(s, new Session())
})
test('Экспорт текущих значений', () => {
  const s = prepare(1, 0)
  s[0].rows[0].qty++
  const files = unzipSync(workbook(s, calculate(s)))
  assert.equal(
    Object.keys(files).filter((k) => k.startsWith('xl/worksheets/')).length,
    7,
  )
  assert.match(strFromU8(files['xl/worksheets/sheet1.xml']), /<v>349890<\/v>/)
})

function multiline() {
  const sources = prepare(0, 0)
  const rows = sources[0].rows
  const first = rows.at(-1)
  const items = [first, { ...first }, { ...first, sku: 'SKU-101', qty: 2 }]
  rows.push(...items.slice(1))
  return { sources, rows, items }
}

test('Две одинаковые позиции внутри одного акта учитываются обе', () => {
  const { sources, items } = multiline()
  const report = calculate(sources)
  assert.deepEqual(report.documents[0].items, items)
  assert.deepEqual(report.total.metrics[1], { qty: 14, cost: 6750, partial: false })
  assert.equal(controls(report.documents).filter((r) => r[1] === 'Акт 101').length, 3)
})

test('Повтор исключается целиком при чередовании строк двух загрузок', () => {
  const { sources, rows, items } = multiline()
  const original = calculate(sources)
  const copy = items.map((item) => ({ ...item, instance: 2 })).reverse()
  rows.splice(5, 0, copy[0])
  rows.push(...copy.slice(1))
  const report = calculate(sources)
  assert.deepEqual(report.lines, original.lines)
  assert.deepEqual(report.documents[1].items, copy)
  assert.equal(report.documents[1].reason, 'Дубликат акта')
  const log = controls(report.documents).slice(1, 7)
  assert.deepEqual(log.map((r) => r[2]), [1, 1, 1, 2, 2, 2])
  assert.deepEqual(log.map((r) => r[5]), [
    'Учтён', 'Учтён', 'Учтён',
    'Исключён · Дубликат акта', 'Исключён · Дубликат акта', 'Исключён · Дубликат акта',
  ])
})

test('Решение о повторной загрузке не зависит от состава товарных строк', () => {
  const { sources, rows, items } = multiline()
  const original = calculate(sources)
  rows.push({ ...items[0], instance: 2 }, { ...items[1], instance: 2, qty: 30 })
  assert.deepEqual(calculate(sources).lines, original.lines)
})

test('Самостоятельные акты с одинаковыми позициями сохраняются', () => {
  const { sources, rows, items } = multiline()
  rows.push(...items.map((item) => ({ ...item, doc: 'Акт 201' })))
  const report = calculate(sources)
  assert.deepEqual(report.total.metrics[1], { qty: 18, cost: 9090, partial: false })
  assert.ok(report.documents.every((d) => !d.reason))
})

test('Одинаковые номера в разных магазинах независимы', () => {
  const { sources, items } = multiline()
  sources[1].rows.push(...items.map((item) => ({ ...item })))
  assert.equal(calculate(sources).total.metrics[1].qty, 18)
})

test('Служебный экземпляр исключается целиком и не блокирует обычный акт', () => {
  const { sources, rows, items } = multiline()
  const original = calculate(sources)
  rows.splice(4, 0, { ...items[0], instance: 2 }, { ...items[1], instance: 2, service: true })
  const report = calculate(sources)
  assert.deepEqual(report.lines, original.lines)
  assert.equal(report.documents[0].reason, 'Служебный документ')
  assert.equal(report.documents[0].items.length, 2)
  assert.equal(report.documents[1].reason, '')
})
