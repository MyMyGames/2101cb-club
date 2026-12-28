export const fields = {
  at:{views:'Просмотры',libraries:'В библиотеках',likes:'Нравится',comments:'Комментарии'},
  litres:{views:'Просмотры',downloads:'Скачивания',ratings:'Оценки',reviews:'Отзывы'}
}
export const readingFields={cards:'Карточки',opens:'Открытия текста',seconds:'Время чтения'}

function summarize(rows,keys) {
  return Object.fromEntries(Object.keys(keys).map(k=>{
    const known=rows.length&&rows.every(r=>Number.isSafeInteger(r[k]))
    return [k,known?rows.reduce((total,row)=>total+row[k],0):null]
  }))
}
function grouped(rows,key,keys){
  const buckets=new Map()
  for (const r of rows){
    if(!buckets.has(r[key])) buckets.set(r[key],new Map())
    buckets.get(r[key]).set(r.book,r)
  }
  return [...buckets.keys()].sort().map(stamp=>{
    const entries=[...buckets.get(stamp).values()]
    return {stamp,entries,...summarize(entries,keys)}
  })
}
export function platformModel(platform,data,book='all'){
  const filter=r=>book==='all'||r.book===book
  const snapshots=data?.snapshots||[]
  const reading=data?.reading||[]
  const ids=[...new Set(snapshots.map(r=>r.book))]
  const history=grouped(snapshots.filter(filter),'at',fields[platform])
  const daily=grouped(reading.filter(filter),'day',readingFields)
  const current=history.at(-1)
  const previous=history.at(-2)
  const latest=ids.map(id=>{
    const rows=snapshots.filter(r=>r.book===id).sort((a,b)=>a.at.localeCompare(b.at))
    return {...rows.at(-1),previous:rows.at(-2)}
  })
  const latestByBook=latest.filter(filter)
  const totals=summarize(latestByBook,fields[platform])
  const complete=Boolean(current&&previous&&current.entries.length===latestByBook.length&&
    previous.entries.length===current.entries.length&&current.entries.every(x=>previous.entries.some(y=>y.book===x.book)))
  return {ids,history,daily,current,previous,latest,totals,complete}
}

export function elapsed(seconds){
  if(!Number.isSafeInteger(seconds)) return '—'
  const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60
  const pad=v=>String(v).padStart(2,'0')
  return h?h+':'+pad(m)+':'+pad(s):m+':'+pad(s)
}

export function partial(group) {
  return group.entries.some(row=>new Date(Date.parse(row.checked)+3*3600000).toISOString().slice(0,10)<=group.stamp)
}
