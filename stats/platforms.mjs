import {fields,readingFields,platformModel,elapsed,partial} from './platform-model.mjs'

const root=document.getElementById('external')
const books={
  mia:['Меня тут нет','acquaintance'],leo:['Leo_8','leo-eight'],daniel:['Алукард','alucard'],
  upgrade:['Апгрейд','upgrade'],contract:['Контракт','contract'],novel:['Предохранитель','predokhranitel']
}
const names={at:'Author.Today',litres:'Литрес'}
const stages={moderation:'На модерации',published:'Опубликовано',draft:'Черновик',revision:'На доработке',rejected:'Отклонено'}
const colors=['cyan','mint','lilac','gold']
const n=v=>Number.isSafeInteger(v)?v.toLocaleString('ru-RU'):'—'
const date=s=>s.slice(8,10)+'.'+s.slice(5,7)+'.'+s.slice(0,4)
const stamp=s=>date(s)+' в '+s.slice(11,16)
const label=(v,key)=>key==='seconds'?elapsed(v):n(v)
const node=(tag,text,cls)=>{
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text!==undefined)e.textContent=text
  return e
}
const append=(parent,tag,text,cls)=>parent.appendChild(node(tag,text,cls))
const select=(group,title,choices,value,onchange)=>{
  const f=append(group,'select')
  f.setAttribute('aria-label',title)
  for(const [id,text] of choices)f.add(new Option(text,id))
  f.value=value
  f.onchange=()=>onchange(f.value)
  return f
}
function diff(el,value,before){
  if(!Number.isSafeInteger(value)||!Number.isSafeInteger(before))return
  const delta=value-before
  if(delta!==0)append(el,'small',(delta>0?'+':'')+n(delta),delta>0?'up':'down')
}
function titleCell(parent,row,detail){
  const cell=append(parent,'div',undefined,'edition')
  const [title,img]=books[row.book]
  if(img){
    const cover=append(cell,'img')
    cover.src='../assets/'+img+'.jpg'
    cover.alt=''
  }
  const info=append(cell,'div',title)
  if(detail)append(info,'small',detail)
}
function line(parent,row,keys,detail,compare=false){
  const record=append(parent,'div',undefined,'counter-line cols-'+Object.keys(keys).length)
  titleCell(record,row,detail)
  for(const [k,title] of Object.entries(keys)){
    const cell=append(record,'div',undefined,'counter-cell')
    append(cell,'span',title)
    const count=append(cell,'b',label(row[k],k))
    if(compare)diff(count,row[k],row.previous?.[k])
  }
}

let state={},platform,data,model
const redraw=focus=>{
  const previouslyFocused=focus||root.contains(document.activeElement)&&document.activeElement.getAttribute('aria-label')
  const opts=state[platform]??={book:'all',metric:'views',day:'latest',limit:30}
  const keys=fields[platform]
  if(opts.book!=='all'&&!data?.snapshots?.some(row=>row.book===opts.book))opts.book='all'
  model=platformModel(platform,data,opts.book)
  root.replaceChildren()
  const {current,previous,latest,totals,complete,ids}=model
  const top=append(root,'div',undefined,'controls')
  const heading=append(top,'div')
  append(heading,'h1',names[platform]).tabIndex=-1
  if(!current){
    append(heading,'p','Замеров пока нет. После первой сверки здесь появятся данные из кабинета.')
    return
  }
  append(heading,'p','Последний замер '+stamp(current.stamp)+' · Бангкок')
  if(ids.length>1) select(top,'Книга',[['all','Все книги'],...ids.map(id=>[id,books[id][0]])],opts.book,id=>{
    opts.book=id;opts.day='latest';redraw('Книга')
  })
  const selected=latest.filter(r=>opts.book==='all'||opts.book===r.book)
  const hasCounters=model.history.some(h=>h.entries.some(r=>Object.keys(keys).some(k=>r[k]!=null)))
  if(platform==='litres'){
    const section=append(root,'section',undefined,'panel stages')
    for(const row of selected){
      const card=append(section,'div',undefined,'stage')
      titleCell(card,row,'Проверено '+stamp(row.at)+' · Бангкок')
      append(card,'strong',stages[row.status],row.status==='published'?'up':'waiting')
    }
    if(!hasCounters)append(section,'p','В кабинете пока нет статистики. Когда Литрес откроет данные, здесь появятся доступные показатели.')
  }
  if(hasCounters){
    const summary=append(root,'section',undefined,'panel history')
    const metrics=append(summary,'div',undefined,'counters')
    Object.entries(keys).forEach(([k,title],i)=>{
      const button=append(metrics,'button',title,colors[i])
      button.setAttribute('aria-label',title)
      button.setAttribute('aria-pressed',k===opts.metric)
      const value=append(button,'strong',n(totals[k]))
      if(complete)diff(value,totals[k],previous[k])
      button.onclick=()=>{opts.metric=k;redraw(title)}
    })
    const h=append(summary,'div',undefined,'chart-title')
    const chartNames={views:'Просмотры',libraries:'В библиотеках',likes:'Отметки «Нравится»'}
    append(h,'h2',(chartNames[opts.metric]||keys[opts.metric])+' · динамика')
    const limits=append(h,'div',undefined,'toggle')
    for(const days of [7,30,90]){
      const text=days+' дней'
      const b=append(limits,'button',text)
      b.setAttribute('aria-pressed',days===opts.limit)
      b.setAttribute('aria-label',text)
      b.onclick=()=>{opts.limit=days;redraw(text)}
    }
    append(summary,'p',complete?'Изменения с '+stamp(previous.stamp)+' по Бангкоку':'Последние известные значения по выбранным книгам')
    const from=new Date(Date.parse(current.stamp.slice(0,10))-(opts.limit-1)*86400000).toISOString().slice(0,10)
    const list=model.history.filter(r=>r.stamp>=from)
    timeline(summary,list,opts.metric,keys[opts.metric])
    const perBook=append(root,'section',undefined,'panel editions')
    append(perBook,'h2','Показатели книг')
    append(perBook,'p','Всего на момент замера. Рядом с числом показано изменение с предыдущего замера книги.')
    for(const r of selected)line(perBook,r,keys,r.at!==current.stamp?stamp(r.at):'',true)
  }
  if(platform==='at')showReading(opts)
  const note=platform==='at'?'В комментарии входят и ответы автора. Открытие главы не подтверждает прочтение. ':''
  append(root,'footer',note+'Данные обновляются при сверке с кабинетом. Прочерк означает, что площадка не показала значение.')
  if(previouslyFocused)Array.from(root.querySelectorAll('[aria-label]')).find(e=>e.getAttribute('aria-label')===previouslyFocused)?.focus({preventScroll:true})
}

function timeline(section,list,key,title,dayChoice){
  const area=append(section,'div',undefined,'trace '+(dayChoice?'mint':colors[Object.keys(fields[platform]).indexOf(key)]))
  const line=append(area,'div',undefined,'trace-bars')
  const markers=append(area,'div',undefined,'markers')
  const output=append(area,'p',undefined,'trace-value')
  output.setAttribute('aria-live','polite')
  const max=Math.max(1,...list.map(p=>p[key]??0))
  const stride=Math.max(1,Math.ceil(list.length/5))
  let selected
  const pick=i=>{
    if(selected) selected.classList.remove('picked')
    selected=line.children[i]
    selected.classList.add('picked')
    const p=list[i]
    const text=dayChoice?date(p.stamp)+(partial(p)?' · неполный день':''):stamp(p.stamp)
    output.replaceChildren(text+' · '+title.toLowerCase()+' ',node('b',label(p[key],key)))
    if(p[key]==null)output.append(' · Нет данных')
    line.setAttribute('aria-valuenow',i+1)
    line.setAttribute('aria-valuetext',output.textContent)
  }
  line.tabIndex=0
  line.setAttribute('role','slider')
  line.setAttribute('aria-label',dayChoice?'Время чтения по дням':'Выбрать замер')
  line.setAttribute('aria-valuemin','1')
  line.setAttribute('aria-valuemax',list.length)
  list.forEach((p,i)=>{
    const slot=append(line,'div')
    const chart=document.createElementNS('http://www.w3.org/2000/svg','svg')
    chart.setAttribute('preserveAspectRatio','none')
    chart.setAttribute('viewBox','0 0 100 100')
    const bar=document.createElementNS(chart.namespaceURI,'rect')
    const height=p[key]?Math.max(1.3,100*p[key]/max):0
    for(const [a,v] of Object.entries({x:0,width:100,y:100-height,height}))bar.setAttribute(a,v)
    chart.append(bar)
    slot.append(chart)
    if(dayChoice)slot.onclick=()=>dayChoice.change(p.stamp)
    else slot.onpointerenter=slot.onpointerdown=()=>pick(i)
    if(p[key]==null)slot.className='unknown'
    const tick=append(markers,'span')
    if((i%stride===0&&list.length-1-i>=stride)||i===list.length-1){
      const text=date(p.stamp).slice(0,5)
      append(tick,'small',text)
      if(!dayChoice&&list.length<18)append(tick,'small',p.stamp.slice(11,16))
    }
  })
  line.onkeydown=e=>{
    const index=Number(line.getAttribute('aria-valuenow'))-1
    const change={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:list.length-1}
    if(!Object.hasOwn(change,e.key))return
    e.preventDefault()
    const next=Math.max(0,Math.min(list.length-1,change[e.key]))
    if(dayChoice)dayChoice.change(list[next].stamp)
    else pick(next)
  }
  pick(dayChoice?list.findIndex(r=>r.stamp===dayChoice.stamp):list.length-1)
}

function showReading(opts){
  const section=append(root,'section',undefined,'panel daily')
  const header=append(section,'div',undefined,'chart-title')
  append(header,'h2','Чтение по дням')
  if(!model.daily.length){append(section,'p','Отчёт по главам пока недоступен.');return}
  const rows=model.daily.slice().reverse()
  const day=rows.find(r=>r.stamp===opts.day)||rows[0]
  const choices=rows.map(r=>[r.stamp,date(r.stamp)+(partial(r)?' · неполный день':'')])
  const choose=(id,focus)=>{opts.day=id===rows[0].stamp?'latest':id;redraw(focus)}
  select(header,'День чтения',choices,day.stamp,id=>choose(id,'День чтения'))
  const at=day.entries.map(r=>r.checked).sort().at(-1)
  append(section,'p','Сутки по Москве. Проверено '+stamp(at)+' по Бангкоку.')
  const points=model.daily.slice(-Math.max(opts.limit,rows.indexOf(day)+1))
  if(points.length>1){
    append(section,'p','Выбери столбец, чтобы посмотреть время чтения и открытия за день.')
    timeline(section,points,'seconds','Время чтения',{stamp:day.stamp,change:id=>choose(id,'Время чтения по дням')})
  }
  const reading=append(section,'div',undefined,'reading-summary')
  for(const [k,title] of Object.entries(readingFields)){
    const s=append(reading,'div',title)
    append(s,'b',label(day[k],k))
  }
  for(const r of day.entries)line(section,r,readingFields)
  append(section,'p','Суммарное время в формате мин:сек или ч:мин:сек.','legend')
}

export function showPlatform(name,points){
  platform=name
  data=points
  redraw()
}
export function resetPlatform(){
  state={}
  data=model=platform=undefined
  root.replaceChildren()
}
