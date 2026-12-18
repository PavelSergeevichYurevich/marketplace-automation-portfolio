import { zipSync, strToU8 } from '../assets/fflate.mjs'
import { sheets } from './tables.js'

const base = 'http://schemas.openxmlformats.org/'
const ns = base + 'spreadsheetml/2006/main'
const rel = base + 'officeDocument/2006/relationships'
const escapeXML = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const relationships = (entries) =>
  `<Relationships xmlns="${base}package/2006/relationships">${entries.map(([type, path], i) => `<Relationship Id="rId${i + 1}" Type="${rel}/${type}" Target="${path}"/>`).join('')}</Relationships>`
function cell(v) {
  return typeof v === 'number'
    ? `<c><v>${v}</v></c>`
    : `<c t="inlineStr"><is><t>${escapeXML(v)}</t></is></c>`
}
export function workbook(sources, report) {
  const files = {}
  const add = (path, xml) => (files[path] = strToU8(xml))
  const entries = Object.entries(sheets(sources, report))
  const paths = entries.map((_, i) => 'worksheets/sheet' + (i + 1) + '.xml')
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
  add(
    '[Content_Types].xml',
    `<Types xmlns="${base}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/>${paths.map((p) => `<Override PartName="/xl/${p}" ContentType="${mime}worksheet+xml"/>`).join('')}</Types>`,
  )
  add('_rels/.rels', relationships([['officeDocument', 'xl/workbook.xml']]))
  add(
    'xl/_rels/workbook.xml.rels',
    relationships(paths.map((p) => ['worksheet', p])),
  )
  add(
    'xl/workbook.xml',
    `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${entries.map(([name], i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
  )
  entries.forEach(([, rows], i) =>
    add(
      'xl/' + paths[i],
      `<worksheet xmlns="${ns}"><cols><col min="1" max="8" width="${i === 6 ? 45 : 28}" customWidth="1"/></cols><sheetData>${rows.map((row) => '<row>' + row.map(cell).join('') + '</row>').join('')}</sheetData></worksheet>`,
    ),
  )
  return zipSync(files)
}
