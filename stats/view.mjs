import {buildModel} from './model.mjs?v=4'

const $ = id => document.getElementById(id)
const format = new Intl.NumberFormat('ru-RU')
const num = n => format.format(n)
const clock = new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Bangkok',dateStyle:'short',timeStyle:'short'})
const shortDate = s => s.slice(8,10)+'.'+s.slice(5,7)
const formats = {download_epub:'EPUB', download_fb2zip:'FB2.ZIP'}
const metrics = {
  page_view:'Просмотры сайта', sample_open:'Открытия отрывков', sample_end:'Прокрутки до конца',
  at:'Переходы на АТ', download_epub:'Нажали EPUB', download_fb2zip:'Нажали FB2.ZIP'
}
const origins = {telegram:'Telegram', youtube:'YouTube', author_today:'Author.Today', vk:'ВКонтакте', litres:'Литрес', search:'Поиск', direct:'Без источника', other:'Другие'}
const titles = {
  mia:['Меня тут нет','acquaintance'], leo:['Leo_8','leo-eight'], daniel:['Алукард','alucard'],
  novel:['Предохранитель','predokhranitel'], contract:['Контракт','contract'], upgrade:['Апгрейд','upgrade']
}
const outgoing = {at_reader:'Из читалки',at_book:'Из карточек книг',at_author:'К автору',at_series:'К циклу'}

function el(tag, text, cls) {
  const e = document.createElement(tag)
  if (text !== undefined) e.textContent = text
  if (cls) e.className = cls
  return e
}
function meter(value, max) {
  const bar = el('progress')
  bar.max = Math.max(1,max)
  bar.value = value
  bar.setAttribute('aria-hidden','true')
  return bar
}

let report, model, step, cursor
let source = 'all', days = 7, metric = 'page_view'
for (const [id,title] of Object.entries(origins)) $('source').add(new Option(title,id))
for (const [id,label] of Object.entries(metrics)) {
  const button = el('button',label)
  button.dataset.metric = id
  button.append(el('strong'))
  button.onclick = () => { metric = id; renderTrend(true) }
  $('metrics').append(button)
}
for (const button of $('period').children) button.onclick = () => {
  days = Number(button.dataset.days)
  step = undefined
  render(true)
}
for (const button of $('scale').children) button.onclick = () => {
  step = button.dataset.step
  renderTrend(true)
}
function setSource(key) {
  source = key
  $('source').value = key
  render(true)
}
$('source').onchange = e => setSource(e.target.value)

function channels() {
  const root = $('channels')
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset.channel : ''
  const total = model.sources.reduce((n,s)=>n+s.page_view,0)
  const head = el('div',undefined,'channel top')
  for (const label of ['Источник','','Просм.','Открыли','На АТ']) head.append(el('span',label))
  head.children[2].title = 'Просмотры сайта'
  head.children[3].title = 'Открыли отрывок'
  root.replaceChildren(head)
  for (const s of model.sources) {
    if (!s.page_view && !s.at && !s.sample_open && !s.sample_end && source!==s.id &&
        !s.hero_select && !s.cover_open && !s.soon_view && !s.download_epub && !s.download_fb2zip) continue
    const row = el('button',undefined,'channel')
    row.dataset.channel = s.id
    row.append(el('span',origins[s.id]),meter(s.page_view,total),el('span',num(s.page_view)),el('span',num(s.sample_open)),el('span',num(s.at)))
    row.setAttribute('aria-pressed',s.id===source)
    row.setAttribute('aria-label',`${origins[s.id]}. Просмотры ${s.page_view}, открытия отрывков ${s.sample_open}, переходы на АТ ${s.at}, нажатия EPUB ${s.download_epub}, FB2.ZIP ${s.download_fb2zip}`)
    row.onclick = ()=>setSource(s.id === source ? 'all' : s.id)
    root.append(row)
  }
  if (root.children.length===1) root.append(el('p','За этот период событий пока нет.'))
  if (source!=='all') {
    const clear = el('button','Сбросить фильтр','all-channels')
    clear.onclick = ()=>{setSource('all');$('source').focus()}
    root.append(clear)
  }
  if (focused) [...root.children].find(r=>r.dataset.channel===focused)?.focus({preventScroll:true})
}
function books() {
  $('books').replaceChildren()
  for (const b of model.books) {
    const [title,jpg] = titles[b.id]
    const soon = ['upgrade','contract'].includes(b.id)
    const novel = b.id === 'novel'
    const line = el('div',undefined,'book')
    const name = el('div',undefined,'book-name')
    const cover = el('img')
    cover.src = '../assets/'+jpg+'.jpg'
    cover.alt = ''
    const meta = el('div',title)
    meta.append(el('small',novel?'Роман':soon?'Анонс':'На Author.Today'))
    name.append(cover,meta)
    line.append(name)
    const cells = soon ?
      [['soon_view','Показы анонса'],['sample_open','Открыли отрывок'],['sample_end','До конца'],['cover_open','Открыли обложку']] :
      [novel ? ['cover_open','Открыли обложку'] : ['hero_select','Выбор героя'],
        ['sample_open','Открыли отрывок'],['sample_end','До конца'],['at_book','На АТ из карточки'],['at_reader','На АТ из читалки']]
    for (const [id,label] of cells) {
      const item = el('div',undefined,'stat'+(b[id]?'':' zero'))
      item.append(el('b',num(b[id])),el('span',label))
      line.append(item)
    }
    if (soon) line.classList.add('soon')
    if (!soon && !novel) {
      const files = el('div',undefined,'book-files')
      for (const [id,label] of Object.entries(formats)) {
        const item = el('span',label)
        item.dataset.metric = id
        item.append(el('b',num(b[id])))
        files.append(item)
      }
      line.append(files)
    }
    $('books').append(line)
  }
  $('books').append(el('p','Для EPUB и FB2.ZIP считаем нажатия на сайте. Одно нажатие не гарантирует, что файл сохранился.'))
}

function svg(tag, attrs, text) {
  const e = document.createElementNS('http://www.w3.org/2000/svg',tag)
  for (const [k,v] of Object.entries(attrs)) e.setAttribute(k,v)
  if (text!==undefined) e.textContent=text
  return e
}

function drawChart(list,reset=false) {
  const root = $('plot'), w = root.clientWidth, h = root.clientHeight
  if (!w || !list.length) {root.replaceChildren();$('reading').textContent='';return}
  const maximum = Math.max(...list.map(i=>i.value))
  const unit = Math.max(1,10**(Math.floor(Math.log10(maximum||1))-1))
  const interval = Math.max(1,Math.ceil(maximum / (4*unit))*unit)
  const top = maximum<=4 ? Math.max(maximum,2) : interval*4
  const left = Math.max(24,num(top).length*8+9), right=15, y0=h-28, full=y0-11
  const bin = (w-left-right)/list.length, barWidth=Math.max(1,Math.min(76,bin*.69))
  const xpos = i=>left+bin*(i+.5)
  const ordinate = v=>y0-v/top*full
  if(reset||cursor===undefined||cursor>=list.length) {
    cursor = list.findLastIndex(i=>i.value>0)
    if(cursor<0) cursor=list.length-1
  }
  const focused=root.contains(document.activeElement)
  const chart=svg('svg',{viewBox:`0 0 ${w} ${h}`,role:'slider',tabindex:0,'aria-label':metrics[metric],
    'aria-valuemin':1,'aria-valuemax':list.length})
  for(let v=0;v<=top;v+=interval) {
    const y=ordinate(v)
    chart.append(svg('line',{x1:left,y1:y,x2:w-right,y2:y}),svg('text',{x:left-9,y:y+4,'text-anchor':'end'},num(v)))
  }
  const guide=svg('rect',{class:'guide',y:3,width:Math.min(90,bin),height:y0-3,rx:4})
  chart.append(guide)
  const stride = Math.max(1,Math.ceil(52/bin))
  const bars=list.map(({label,value},i)=>{
    const height=value?Math.max(2,y0-ordinate(value)):0
    const r=svg('rect',{x:xpos(i)-barWidth/2,y:y0-height,width:barWidth,height,rx:Math.min(4,barWidth*.18)})
    chart.append(r)
    if ((i%stride===0 && list.length-1-i>=stride)||i===list.length-1)
      chart.append(svg('text',{x:xpos(i),y:h-6,'text-anchor':'middle'},label))
    return r
  })
  const pick=index=>{
    bars[cursor]?.classList.remove('hot')
    cursor=Math.max(0,Math.min(list.length-1,index))
    bars[cursor].classList.add('hot')
    guide.setAttribute('x',xpos(cursor)-Math.min(90,bin)/2)
    const item=list[cursor]
    chart.setAttribute('aria-valuenow',cursor+1)
    chart.setAttribute('aria-valuetext',item.full+', '+num(item.value))
    $('reading').replaceChildren(item.full+' · ',el('strong',num(item.value)))
    if(!maximum) $('reading').append(' · За этот период событий нет')
  }
  chart.onpointerdown=chart.onpointermove=e=>pick(Math.floor((e.clientX-chart.getBoundingClientRect().left-left)/bin))
  chart.onkeydown=e=>{
    const moves={ArrowLeft:cursor-1,ArrowDown:cursor-1,ArrowRight:cursor+1,ArrowUp:cursor+1,Home:0,End:list.length-1}
    if(Object.hasOwn(moves,e.key)){e.preventDefault();pick(moves[e.key])}
  }
  root.replaceChildren(chart)
  pick(cursor)
  if(focused) chart.focus({preventScroll:true})
}
function renderTrend(reset) {
  const hourly=step==='hourly'
  for (const b of $('metrics').children) {
    b.setAttribute('aria-pressed',b.dataset.metric===metric)
    b.querySelector('strong').textContent=num(model.totals[b.dataset.metric])
  }
  for(const b of $('scale').children)b.setAttribute('aria-pressed',b.dataset.step===step)
  $('scale').hidden=days===1
  $('trend-name').textContent=metrics[metric]
  $('plot').dataset.metric=$('reading').dataset.metric=metric
  const range = model.start===model.end?shortDate(model.end):shortDate(model.start)+' – '+shortDate(model.end)
  const label = range+' · '+(origins[source]||'Все источники')
  $('chart-note').textContent = label+(hourly&&model.start!==model.end?' · Сумма за каждый час по Бангкоку':'')
  $('referral-label').textContent=$('book-label').textContent=label
  const series = hourly && days>1 ? model.hours : model.trend
  const points = series.map(item=>({label:hourly?item.id+':00':shortDate(item.id),
    full:hourly?item.id+':00 – '+item.id+':59':item.id.split('-').reverse().join('.'),value:item[metric]}))
  drawChart(points,reset)
}
function render(reset) {
  model=buildModel(report,{days,source})
  step ??= model.trend.length<4||days===1?'hourly':'daily'
  for(const b of $('period').children)b.setAttribute('aria-pressed',Number(b.dataset.days)===days)
  $('clock').textContent='Обновлено '+clock.format(new Date(report.generatedAt))+' · Бангкок (UTC+7)'
  renderTrend(reset)
  channels()
  books()
  $('outgoing').replaceChildren()
  for (const [id,label] of Object.entries(outgoing)) {
    const row=el('div',undefined,'outrow')
    row.append(el('span',label),meter(model.totals[id],model.totals.at),el('b',num(model.totals[id])))
    $('outgoing').append(row)
  }
}
new ResizeObserver(()=>{if(model)renderTrend(false)}).observe($('plot'))

export function display(data) {
  const first=!report
  report=data
  render(first)
}
export function clear() {
  model=report=cursor=step=undefined
  days=7
  source=$('source').value='all'
  metric='page_view'
  for(const id of ['channels','outgoing','books','plot','reading','clock','chart-note','book-label','referral-label']) $(id).replaceChildren()
  for(const v of $('metrics').querySelectorAll('strong')) v.textContent=''
}
