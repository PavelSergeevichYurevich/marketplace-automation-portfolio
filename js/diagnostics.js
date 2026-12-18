export function messages(source, report) {
  const notes = []
  if (source.failed)
    notes.push(
      source.rows.length
        ? 'API недоступен, использован файл'
        : 'API недоступен',
    )
  else if (!source.rows.length) notes.push('Обязательный источник отсутствует')
  if (source.rows.some((r) => r.price === null))
    notes.push(
      'Нет цены для ' +
        source.rows
          .filter((r) => r.price === null)
          .map((r) => r.sku)
          .join(', '),
    )
  if (report) {
    for (const doc of report.documents.filter(
      (d) => d.name === source.name && d.reason,
    ))
      notes.push(doc.reason + ' исключён (' + doc.doc + ')')
    if (report.lines.some((r) => r.name === source.name && r.cost === null))
      notes.push('Известна только часть стоимости')
  }
  return notes.join('. ') || 'Без замечаний'
}
