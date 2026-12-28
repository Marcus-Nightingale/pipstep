const $ = selector => document.querySelector(selector)
const books = [
  ['The Left Hand of Darkness','Ursula K. Le Guin','#275165'],
  ['The Summer Book','Tove Jansson','#df662e'],
  ['A Room of One’s Own','Virginia Woolf','#82977a'],
  ['The Time Machine','H. G. Wells','#cb9937',true]
].map(([title,author,color,finished=false])=>({title,author,color,finished}))

function render() {
  const list = $('#list')
  list.replaceChildren()
  for (const book of books.filter(book=>book.finished===Boolean($('#shelf').selectedIndex))) {
    const row=document.createElement('li')
    const cover=document.createElement('div')
    cover.className='cover'
    cover.style.setProperty('--c',book.color)
    const name=document.createElement('span')
    name.textContent=book.title
    const author=document.createElement('small')
    author.textContent=book.author
    name.append(author)
    const move=document.createElement('button')
    move.title=(book.finished?'Read again':'Mark finished')+' · '+book.title
    move.setAttribute('aria-label',move.title)
    move.className=book.finished?'finished':'unread'
    move.onclick=()=>{
      book.finished=!book.finished
      render()
      $('#shelf').focus({preventScroll:true})
    }
    row.append(cover,name,move)
    list.append(row)
  }
  if (!list.children.length) list.textContent='No books on this shelf yet.'
  list.scrollTop=0
}
$('#entry').onsubmit=e=>{
  e.preventDefault()
  const title=$('#book').value.trim()
  if (!title) return $('#book').focus()
  books.unshift({title,author:'',color:'#924a33',finished:false})
  $('#entry').reset()
  $('#shelf').selectedIndex=0
  render()
  $('#book').focus()
}
$('#shelf').onchange=render
render()

const steps=[
  {target:'#book',title:'Start your reading list',text:'Type the title of a book you want to read.'},
  {target:'#save',title:'Save a book for later',text:'Add book puts it first on your To read shelf.'},
  {target:'#shelf',title:'Find finished books',text:'Switch shelves to revisit books you’ve read.'}
]
const rows=steps.map((step,index)=>{
  const button=document.createElement('button')
  button.type='button'
  button.setAttribute('aria-description', 'Preview step '+(index+1)+': '+step.title)
  button.onclick=()=>{
    show(index)
    if(matchMedia('(max-width:980px)').matches){
      preview.box.querySelector('.pip-next').focus({preventScroll:true})
      $('.stage').scrollIntoView({block:'center'})
    }
  }
  const line = (key,value)=>{
    const el = document.createElement('span')
    el.className='line-code'
    if(!key) el.textContent=value
    else {
      const literal=document.createElement('span')
      literal.className='literal'
      literal.textContent=JSON.stringify(value)
      el.append('    '+key+': ',literal,key==='text'?'':',')
    }
    button.append(el)
  }
  line(null,'  {')
  for(const [key,value] of Object.entries(step)) line(key,value)
  line(null,index===steps.length-1?'  }':'  },')
  $('#source-steps').append(button)
  return button
})
function updateOverlay(){
  const enabled=$('#dim').checked
  $('.stage').classList.toggle('dimmed',enabled)
  $('#end-code').textContent=`], { overlay: ${enabled} })`
  sourceText=Array.from(document.querySelectorAll('.line-code'),el=>el.textContent).join('\n')
}
let sourceText
updateOverlay()
$('#dim').onchange=()=>{
  updateOverlay()
  if(!target)show(0)
}
$('#copy-source').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(sourceText)
    $('#copy-source').textContent='Copied!'
    setTimeout(()=>$('#copy-source').textContent='Copy code',1500)
  }catch{prompt('Copy the reading list example',sourceText)}
}
const preview=Pipstep.card(steps,show,hide)
$('#tip').append(preview.box)
preview.box.setAttribute('role','region')
preview.box.setAttribute('aria-label','Tour preview')
preview.box.setAttribute('aria-live','polite')
preview.box.setAttribute('aria-atomic','true')
preview.box.querySelector('.pip-close').setAttribute('aria-label','Close preview')
let target
function place(){
  if(!target)return
  const base=$('#tip').getBoundingClientRect(), rect=target.getBoundingClientRect()
  const center=rect.left+rect.width/2-base.left
  const left=matchMedia('(max-width:480px)').matches?8:Math.max(12,Math.min(center-preview.box.offsetWidth/2,base.width-preview.box.offsetWidth-12))
  preview.box.style.left=left+'px'
  preview.box.style.top=(rect.bottom-base.top+18)+'px'
  preview.box.style.setProperty('--pip-pointer',center-left+'px')
}
function hide(){
  target?.removeAttribute('data-highlight')
  rows.forEach(row=>row.setAttribute("aria-pressed","false"))
  target=null
  preview.box.hidden=true
  if(preview.box.contains(document.activeElement)) $('#restart').focus({preventScroll:true})
}
function show(index){
  if(!steps[index])return hide()
  target?.removeAttribute('data-highlight')
  rows.forEach((row,i)=>row.setAttribute("aria-pressed",i===index))
  target=$(steps[index].target)
  target.setAttribute('data-highlight','')
  preview.box.hidden=false
  const moveFocus=index===0 && document.activeElement.matches('.pip-back')
  preview.update(index)
  place()
  if(moveFocus)preview.box.querySelector('.pip-next').focus()
}
new ResizeObserver(place).observe($('.stage'))
preview.box.onkeydown=e=>{if(e.key==='Escape')hide()}
$('#restart').onclick=()=>show(0)
$('.library').addEventListener('focusin', hide)
show(0)
$('#run').onclick=()=>{
  hide()
  $('#run').focus({preventScroll:true})
  function highlight(event){
    if(!event.target.matches('.pip-layer .pip-title'))return
    rows.forEach((row,i)=>row.setAttribute('aria-pressed',steps[i].title===event.target.textContent))
  }
  document.addEventListener('focusin',highlight)
  Pipstep.start(steps,{overlay:$('#dim').checked,onEnd:()=>{
    document.removeEventListener('focusin',highlight)
    rows.forEach(row=>row.setAttribute('aria-pressed','false'))
  }})
}
$('#copy').onclick=async()=>{
  const promptText=$('#prompt').textContent
  try{
    await navigator.clipboard.writeText(promptText)
    $('#copy').textContent='Copied!'
    setTimeout(()=>$('#copy').textContent='Copy prompt',1600)
  }catch{prompt('Copy this prompt',promptText)}
}
const methods=document.querySelectorAll('#install .method button')
const descriptions={
  package:$('#setup-description').textContent,
  manual:'The starter includes a working example. Open start.html in a browser to try it.',
  assisted:'The skill includes Pipstep and instructions for building a tour from your app’s existing controls.'
}
for(const button of methods){
  button.onclick=()=>{
    const mode=button.getAttribute('aria-controls')
    for(const option of methods){
      option.setAttribute('aria-pressed',option===button)
      document.getElementById(option.getAttribute('aria-controls')).hidden=option!==button
    }
    $('#setup-description').textContent=descriptions[mode]
    const download=$('#download')
    download.hidden=mode==='package'
    $('.install-links a[href$="#files"]').hidden=download.hidden
    $('.install-links a[href$="#modules"]').hidden=!download.hidden
    const agent=mode==='assisted'
    download.href=new URL(agent?'pipstep-onboarding.zip':'pipstep-starter.zip',download.href).href
    download.textContent=agent?'Download skill':'Download starter'
  }
}

for (const button of document.querySelectorAll('.copy-example')){
  button.onclick=async()=>{
    const pre=button.previousElementSibling
    try{
      await navigator.clipboard.writeText(pre.textContent)
      button.textContent='Copied!'
      setTimeout(()=>button.textContent='Copy code',1500)
    }catch{
      const range=document.createRange()
      range.selectNodeContents(pre)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      button.textContent='Selected · Ctrl/Cmd+C'
    }
  }
}

const weeks=[[18,25,19,33,29,38,22],[11,21,24,28,17,31,19],[20,14,18,19,24,16,23]]
function drawWeek(){
  const index=$('#period').selectedIndex
  const total=weeks[index].reduce((sum,n)=>sum+n)
  $('#orders strong').textContent=total
  const chart=$('#week')
  chart.replaceChildren()
  const description=weeks[index].map((n,i)=>{
    const day=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]
    const bar=document.createElement('span')
    bar.style.setProperty('--height',n*2.5+'%')
    const vs=$('#compare').checked?weeks[index+1][i]:0
    bar.style.setProperty('--previous',vs*2.5+'%')
    bar.textContent=day
    bar.title=day+' '+n+(vs?' compared with '+vs:'')
    chart.append(bar)
    return bar.title
  })
  chart.setAttribute('aria-label','Daily orders. '+description.join(', '))
}
$('#compare').onchange=$('#period').onchange=drawWeek
drawWeek()
const periodTip={target:'#period',title:'Choose a week',text:'Switch weeks to see earlier orders without leaving the dashboard.'}
const comparison={target:'#compare',title:'Compare two weeks',text:'Turn on Compare to see the previous week in grey beside each orange bar.'}
const orderTip={target:'#orders',title:'What counts as an order?',text:'This total counts paid orders for the selected week, including orders with multiple items.'}
const examples=[[periodTip,orderTip,comparison],[comparison,{target:'#week',title:'Look for changes',text:'Each pair of bars compares the same weekday across two weeks.'}],[orderTip]]
const choices=document.querySelectorAll('#examples .method button')
let chosen=0
choices.forEach((button,i)=>button.onclick=()=>{
  chosen=i
  choices.forEach(b=>b.setAttribute('aria-pressed',b===button))
  $('#try-example').textContent=['Start dashboard tour','Show new feature','Show hint'][i]
  $('#compare').checked=i===1
  drawWeek()
})
$('#try-example').onclick=e=>{
  hide()
  e.currentTarget.focus()
  Pipstep.start(examples[chosen])
}
