import { display as displaySite, clear as clearSite } from './view.mjs?v=4'
import { showPlatform, resetPlatform } from './platforms.mjs?v=3'

const api='https://club-stats-production.up.railway.app/dashboard/'
const $=id=>document.getElementById(id)
const code=$('code'), loginStatus=$('login-status'), problem=$('problem')
let ticket, timer, loading=false, lastUpdate=0
const interval=120000
let latest
function chooseSection() {
  if(!latest) return
  const section=['#at','#litres'].includes(location.hash)?location.hash:'#site'
  for(const a of $('sections').children){
    if(a.hash===section) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  $('own-site').hidden=section!=='#site'
  $('external').hidden=section==='#site'
  if(section==='#site') displaySite(latest)
  else showPlatform(section.slice(1),latest.platforms?.[section.slice(1)])
}
function display(data){latest=data;chooseSection()}
window.addEventListener('hashchange',chooseSection)

async function call(path, bearer) {
  const response=await fetch(api+path,{
    method:path==='report'?'GET':'POST',
    headers:{Authorization:'Bearer '+bearer},
    credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
    signal:AbortSignal.timeout(20000)
  })
  if(!response.ok) throw Object.assign(new Error('Request failed'),{status:response.status})
  if(response.status!==204) return response.json()
}
function screen(open) {
  $('gate').hidden=$('back').hidden=open
  $('report').hidden=$('tools').hidden=!open
}
function reveal(visible) {
  code.type=visible?'text':'password'
  $('reveal').setAttribute('aria-label',visible?'Скрыть код':'Показать код')
  $('reveal').querySelector('use').setAttribute('href',visible?'#off':'#eye')
}
$('reveal').onclick=()=>{reveal(code.type==='password');code.focus()}

function lock(message='') {
  const old=ticket
  ticket=undefined
  clearTimeout(timer)
  code.value=''
  reveal(false)
  loading=false
  $('refresh').disabled=false
  screen(false)
  latest=undefined
  clearSite()
  resetPlatform()
  problem.textContent=''
  loginStatus.textContent=message
  if(old) call('logout',old).catch(()=>{})
}
function expire() {lock('Сеанс завершён. Введи код ещё раз.')}
async function refresh() {
  if(!ticket||loading) return
  loading=$('refresh').disabled=true
  const current=ticket
  try{
    const data=await call('report',current)
    if(current!==ticket) return
    display(data)
    lastUpdate=Date.now()
    problem.textContent=''
  }catch(error){
    if(current!==ticket) return
    if(error.status===401) expire()
    else problem.textContent='Не удалось обновить отчёт. Показаны последние полученные данные.'
  }finally{
    if(current===ticket) loading=$('refresh').disabled=false
  }
}
$('login').onsubmit=async e=>{
  e.preventDefault()
  if ($('submit').disabled||ticket) return
  const value=code.value.replace(/[\s-]/g,'').toUpperCase()
  if(!/^[A-HJ-NP-Z2-9]{24}$/.test(value)) {
    loginStatus.textContent='Проверь код. Нужны 24 символа без учёта пробелов.'
    code.focus()
    return
  }
  $('submit').disabled=true
  reveal(false)
  loginStatus.textContent='Открываю отчёт…'
  try{
    const session=await call('session',value)
    ticket=session.token
    code.value=''
    timer=setTimeout(expire,8*3600000)
    const current=ticket
    const report=await call('report',current)
    if(current!==ticket) return
    screen(true)
    display(report)
    loginStatus.textContent=''
    lastUpdate=Date.now()
    $('report').querySelector('div:not([hidden]) > .controls h1')?.focus({preventScroll:true})
  }catch(error){
    lock(error.status===401?'Код не подошёл. Проверь его и попробуй снова.':
      error.status===429?'Слишком много попыток. Повтори через минуту.':
      'Не удалось подключиться к отчёту. Попробуй ещё раз.')
  }finally{
    $('submit').disabled=false
  }
}
$('leave').onclick=()=>{lock('Ты вышел из отчёта.');code.focus()}
$('refresh').onclick=refresh
$('submit').disabled=false
setInterval(()=>{if(!document.hidden) refresh()},interval)
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && Date.now()-lastUpdate>interval) refresh()
})
window.addEventListener('pagehide',()=>lock())
