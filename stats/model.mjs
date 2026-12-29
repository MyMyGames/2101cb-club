const books = ['mia', 'leo', 'daniel', 'novel', 'contract', 'upgrade']
const sources = ['telegram', 'youtube', 'author_today', 'vk', 'litres', 'search', 'other', 'direct']
const launch = '2026-12-28'
const dayMs = 86400000
const hourLabel = hour => String(hour).padStart(2, '0')
const isoDay = time => new Date(time).toISOString().slice(0, 10)

function counters() {
  return {
    page_view: 0, sample_open: 0, sample_end: 0,
    at: 0, at_book: 0, at_reader: 0, at_series: 0, at_author: 0,
    hero_select: 0, cover_open: 0, soon_view: 0,
    download_epub: 0, download_fb2zip: 0,
  }
}

function add(group, event, count) {
  group[event] += count
  if (event.startsWith('at_')) group.at += count
}

function groups(ids) {
  return new Map(ids.map(id => [id, { id, ...counters() }]))
}

export function buildModel(report, { days = 7, source = 'all' } = {}) {
  days = Number(days)
  if (![1, 7, 30, 90].includes(days)) throw new RangeError('Неизвестный период')
  if (source !== 'all' && !sources.includes(source)) throw new RangeError('Неизвестный источник')

  // The collector already groups rows by Bangkok day and hour. Only the
  // generation timestamp is UTC. Use it instead of the viewer's local clock.
  const { generatedAt, since, rows } = report
  const now = Date.parse(generatedAt) + 7 * 3600000
  if (!Number.isFinite(now) || !Array.isArray(rows) || !/^\d{4}-\d\d-\d\d$/.test(since) ||
      !Number.isFinite(Date.parse(since)) || isoDay(since) !== since) {
    throw new TypeError('Некорректный отчёт')
  }
  const end = isoDay(now)
  const hourNow = new Date(now).getUTCHours()
  const first = Math.max(Date.parse(launch), Date.parse(since), Date.parse(end) - (days - 1) * dayMs)
  const start = isoDay(first)
  const buckets = []
  if (days === 1 && start <= end) {
    for (let h = 0; h <= hourNow; h++) buckets.push(hourLabel(h))
  } else {
    for (let t = first; t <= now; t += dayMs) buckets.push(isoDay(t))
  }

  const totals = counters()
  const bySource = groups(sources)
  const byBook = groups(books)
  const byTime = groups(buckets)
  const byHour = groups(Array.from({length:24}, (_,h) => hourLabel(h)))
  for (const row of rows) {
    if (!row) continue
    const { day, hour, source: origin, event, book, count } = row
    if (typeof day !== 'string' || day < start || day > end ||
        !Number.isInteger(hour) || hour < 0 || hour > 23 || (day === end && hour > hourNow) ||
        !bySource.has(origin) || (book !== 'none' && !byBook.has(book)) ||
        typeof event !== 'string' || event === 'at' || !Object.hasOwn(totals, event) ||
        (event.startsWith('download_') && !['mia', 'leo', 'daniel'].includes(book)) ||
        !Number.isSafeInteger(count) || count <= 0) continue
    const period = byTime.get(days === 1 ? hourLabel(hour) : day)
    if (!period) continue
    // Keep all source rows available when the user narrows the other panels.
    add(bySource.get(origin), event, count)
    if (source !== 'all' && origin !== source) continue
    add(totals, event, count)
    add(period, event, count)
    add(byHour.get(hourLabel(hour)), event, count)
    if (book !== 'none') add(byBook.get(book), event, count)
  }
  return {
    totals, start, end,
    books: [...byBook.values()],
    sources: [...bySource.values()].sort((a, b) => b.page_view - a.page_view),
    trend: [...byTime.values()],
    hours: [...byHour.values()],
  }
}
