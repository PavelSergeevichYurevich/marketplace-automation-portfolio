import { about, architecture, brand, icon } from './about.js'
import { Session } from './state.js'
import { scenarios, modes, labels, shops } from './data.js'
import { missing } from './validation.js'
import { messages } from './diagnostics.js'
import { summarize } from './core.js'
import {
  summary,
  details,
  controls,
  diagnostics,
  dates,
  groups,
  value,
} from './tables.js'
import { workbook } from './export.js'

const pages = {
  workspace: ['layout-dashboard', 'Рабочее пространство'],
  sources: ['database', 'Источники данных'],
  stock: ['package', 'Контроль остатков и утрат'],
  analytics: [
    'chart-column',
    'Аналитика и отчётность',
    'Сопоставлять продажи по периодам и магазинам, замечать отклонения и готовить управленческие отчёты.',
  ],
  range: [
    'boxes',
    'Управление ассортиментом',
    'Сравнивать оборачиваемость товаров и определять позиции для сезонного пополнения.',
  ],
  promos: [
    'tags',
    'Управление акциями',
    'Отбирать позиции для участия в акциях и проверять, сохраняется ли маржа после скидки.',
  ],
  prices: [
    'calculator',
    'Ценообразование',
    'Оценивать экономику товара и готовить массовое изменение цен с учётом закупочной стоимости.',
  ],
  plan: ['network', 'Архитектура и развитие'],
  about: ['info', 'О проекте'],
}
const app = document.querySelector('#app')
const session = new Session()
let platform = '',
  shop = '',
  metric = '',
  tab = 0
function clearFilters() {
  platform = shop = metric = ''
  tab = 0
}
const fmt = (v) => (typeof v === 'number' ? v.toLocaleString('ru-RU') : v)
function table([head, ...rows]) {
  return `<div class="scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${fmt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length ? '' : '<p>Нет записей по выбранным условиям.</p>'}`
}
function select(id, title, items, selected) {
  return `<label>${title}<select id="${id}">${items.map(([v, t]) => `<option value="${v}" ${String(v) === String(selected) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`
}
const indexed = (items) => items.map((t, i) => [i, t])
const options = (all, items) => [['', all], ...items.map((t) => [t, t])]
function catalog() {
  return `<article><small>Первый программный модуль</small><h2>Контроль остатков и утрат</h2>
 <p>Проверьте данные девяти магазинов, сопоставьте остатки с прайсом 1С и скачайте отчёт. Здесь работает упрощённая браузерная модель принятого ядра. Автономное Windows-приложение на PySide6 реализовано и прошло приёмку.</p>
 <a class="primary" href="#sources">Перейти к источникам ${icon('arrow-right')}</a></article>
 <h3>Каталог направлений</h3><div class="grid">${Object.entries(pages)
   .filter(([, p]) => p[2])
   .map(
     ([id, [i, t]]) =>
       `<a href="#${id}"><article>${icon(i)}<h3>${t}</h3>AI-процесс · Модуль в планах</article></a>`,
   )
   .join('')}</div>`
}
function registry() {
  const { sources, report } = session
  const absent = missing(sources)
  return `<article><h3>Реестр источников</h3>
 <p class="${absent.length ? 'warn' : 'ok'}">${absent.length ? 'Расчёт заблокирован. Нет данных для ' + absent.join(', ') : 'Проверка пройдена · Все 10 источников получены'}</p>
 ${session.scenario === 5 && session.mode === 2 ? '<button id="replace">Заменить Ozon-01 демофайлом</button>' : ''}
 <p>Выберите источник, чтобы раскрыть записи.</p>
 ${sources
   .map(
     (
       s,
     ) => `<details><summary><b>${s.name}</b><span>${s.type} · ${s.date}</span><span>${s.method} · Записей ${s.rows.length}</span><span class="${s.rows.length ? 'ok' : 'warn'}">${s.rows.length ? 'Получен' : 'Нет данных'}</span><span>${messages(s, report)}</span></summary>
 ${table(s.platform ? [['SKU', 'Тип', 'Шт.', 'Документ'], ...s.rows.map((r) => [r.sku, labels[r.kind], r.qty, r.service ? 'Служебный · ' + r.doc : r.doc || '—'])] : [['SKU', 'Цена, ₽'], ...s.rows.map((r) => [r.sku, r.price ?? 'Нет цены'])])}</details>`,
   )
   .join('')}
 <button id="run" class="primary" ${absent.length ? 'disabled' : ''}>Сформировать отчёт ${icon('arrow-right')}</button></article>`
}
function setup() {
  const { mode, scenario, sources } = session
  return `<article><div class="fields">
 ${select('mode', 'Способ получения', indexed(modes), mode)}
 ${select('scenario', 'Контрольный сценарий', indexed(scenarios), scenario)}</div>
 <p class="scenario-name">${scenarios[scenario]}</p>
 <p>${mode === 1 ? 'Ручная загрузка использует встроенные демонстрационные файлы.' : 'Имитация получения данных через API. Интеграция находится в разработке.'}
 ${mode === 2 ? 'Прайс поступает из файла. При сбое API магазин можно заменить демофайлом.' : ''}</p>
 <button class="primary" id="load">${icon('database')}${sources.length ? 'Пересобрать комплект' : 'Сформировать комплект'}</button>
 ${session.report ? '<a class="link" href="#stock">К отчёту →</a>' : ''}</article>${sources.length ? registry() : ''}`
}
function results() {
  const { report, sources } = session
  const matches = (r) =>
    (!platform || r.platform === platform) && (!shop || r.name === shop)
  const kinds = metric === '' ? [0, 1, 2] : [+metric]
  const lines = report.lines.filter((r) => matches(r) && kinds.includes(r.kind))
  const total = summarize(lines)
  const bars = groups(lines).filter((g) => shops.includes(g.name))
  const selected = metric === '' ? 0 : +metric
  const max = Math.max(1, ...bars.map((g) => g.metrics[selected].qty))
  const tabs = [
    'Сводка',
    'Детализация',
    'Без цены',
    'Контроль документов',
    'Диагностика',
  ]
  const views = [
    lines.length
      ? table(summary(lines, kinds)) +
        `<h3>Сравнение · ${labels[selected]}, шт.</h3>` +
        bars
          .map(
            (g) =>
              `<div class="bar">${g.name}<i style="width:${(100 * g.metrics[selected].qty) / max}%"></i>${g.metrics[selected].qty}</div>`,
          )
          .join('')
      : '',
    table(details(lines)),
    table(details(lines.filter((r) => r.price === null))),
    table(
      controls(
        report.documents.filter((r) => matches(r) && kinds.includes(r.kind)),
      ),
    ),
    '<p>Проверка источников выбранных магазинов и общего прайса по всем показателям.</p>' +
      table(
        diagnostics(
          sources.filter((s) => !s.platform || matches(s)),
          report,
        ),
      ),
  ]
  return `<article><div class="row"><b>${dates(sources)}</b><button id="export" class="primary">${icon('download')}Весь отчёт XLSX</button></div>
 <p><b>${scenarios[session.scenario]} · ${modes[session.mode]}</b></p>
 <p>Снятия Ozon учитываются отдельно от текущих остатков и утрат. Данных для расчёта компенсаций нет.</p>
 <div class="fields">${select('platform', 'Площадка', options('Все площадки', ['WB', 'Ozon']), platform)}
 ${select(
   'shop',
   'Магазин',
   options(
     'Все магазины',
     shops.filter((n) => n.startsWith(platform)),
   ),
   shop,
 )}
 ${select('metric', 'Показатель', [['', 'Все показатели'], ...indexed(labels)], metric)}</div></article>
 ${lines.length ? `<div class="grid metrics">${kinds.map((k) => `<article>${labels[k]}<strong>${total.metrics[k].qty} шт.</strong>${fmt(value(total.metrics[k]))} ₽</article>`).join('')}<article>Без цены<strong>${total.unpriced} SKU</strong></article></div>` : '<p>Нет записей по выбранным условиям.</p>'}
 <article><div class="tabs">${tabs.map((t, i) => `<button data-tab="${i}" class="${i === tab ? 'active' : ''}">${t}</button>`).join('')}</div>${views[tab]}</article>
 <a class="link" href="#sources">← Изменить сценарий или проверить источники</a>`
}
function render() {
  const hash = location.hash.slice(1)
  const id = Object.hasOwn(pages, hash) ? hash : 'about'
  if (id === 'about') {
    app.innerHTML = about()
    document.getElementById(hash)?.scrollIntoView()
    return
  }
  const [, title, task] = pages[id]
  const content = task
    ? `<article><small>Задача направления</small><h2>${title}</h2><p>${task}</p>Действует регламентированный AI-процесс. Самостоятельный программный модуль запланирован.</article>`
    : id === 'workspace'
      ? catalog()
      : id === 'plan'
        ? architecture
        : id === 'stock' && session.report
          ? results()
          : setup()
  app.innerHTML = `<div class="demo"><div class="status"><button id="menu" aria-label="Меню">${icon('menu')}</button>Демонстрационный прототип. Синтетические данные</div>
 <aside>${brand}${Object.entries(pages)
   .map(
     ([key, [i, t]]) =>
       `<a href="#${key}" class="${key === id ? 'active' : ''}">${icon(i)}${t}</a>`,
   )
   .join('')}</aside>
 <main><div class="row"><h2>${title}</h2>${session.sources.length ? '<button id="reset">' + icon('refresh-cw') + 'Новый отчёт</button>' : ''}</div>${content}</main></div>`
}
function go(hash) {
  if (location.hash === hash) {
    render()
    window.scrollTo(0, 0)
  } else location.hash = hash
}
app.onchange = ({ target: { id, value } }) => {
  if (id === 'mode' || id === 'scenario') {
    clearFilters()
    let mode = id === 'mode' ? +value : session.mode
    let scenario = id === 'scenario' ? +value : session.scenario
    if (id === 'scenario') {
      if (scenario === 6) mode = 2
      if (scenario === 5 && mode === 1) mode = 0
    } else if ((mode === 1 && scenario === 5) || (mode !== 2 && scenario === 6))
      scenario = 0
    session.choose(mode, scenario)
  }
  if (id === 'platform') {
    platform = value
    shop = ''
  }
  if (id === 'shop') shop = value
  if (id === 'metric') metric = value
  render()
  document.getElementById(id)?.focus({ preventScroll: true })
}
app.onclick = (e) => {
  const b = e.target.closest('button')
  if (!b) {
    if (e.target.closest('a'))
      document.querySelector('aside')?.classList.remove('show')
    return
  }
  switch (b.id) {
    case 'menu':
      document.querySelector('aside').classList.toggle('show')
      return
    case 'load':
      session.load()
      clearFilters()
      break
    case 'replace':
      session.replace()
      break
    case 'run':
      session.run()
      clearFilters()
      go('#stock')
      return
    case 'reset':
      session.reset()
      clearFilters()
      go('#sources')
      return
    case 'export': {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(
        new Blob([workbook(session.sources, session.report)], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
      )
      a.download = 'marketplace-demo.xlsx'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      return
    }
    default:
      tab = +b.dataset.tab
  }
  render()
}
window.onhashchange = () => {
  window.scrollTo(0, 0)
  render()
}
render()
