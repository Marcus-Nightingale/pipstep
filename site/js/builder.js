const $ = selector => document.querySelector(selector)
const builder = $('#builder')
const example = [
  {value:'title', title:'Name the idea', text:'Give your idea a short name.'},
  {value:'notes', title:'Add details', text:'Keep your next steps here.'}
]
const steps=[]
let current=0
const sample=Pipstep.card(steps,show,()=>show(-1))
$('#preview').append(sample.box)
sample.box.setAttribute('role','region')
sample.box.setAttribute('aria-label','Tour preview')
sample.box.querySelector('.pip-close').setAttribute('aria-label','Close preview')
sample.box.onkeydown=e=>{if(e.key==='Escape')show(-1)}

function placePointer(){
  const target=$('.tools [aria-pressed=true]')
  if(!target || sample.box.hidden)return
  const rect=target.getBoundingClientRect()
  // A wrapped row can sit between the active target and the card.
  const card=sample.box.getBoundingClientRect()
  sample.box.dataset.side=card.top-rect.bottom>36?'none':'below'
  sample.box.style.setProperty('--pip-pointer',rect.left+rect.width/2-card.left+'px')
}
new ResizeObserver(placePointer).observe($('#preview'))
function show(i){
  const targets=[...$('.tools').children]
  const backFocused=document.activeElement.matches('#preview .pip-back')
  current=steps[i]?i:-1
  targets.forEach((target,j)=>target.setAttribute('aria-pressed',j===current))
  sample.box.hidden=current<0
  if(current<0){
    if(sample.box.contains(document.activeElement)) targets[0]?.focus()
    return
  }
  sample.update(i)
  if(i===0 && backFocused) sample.box.querySelector('.pip-next').focus()
  placePointer()
}
const targetKinds={
  id:{label:'Element ID', attribute:'id', prefix:'#'},
  class:{label:'Class name', attribute:'class', prefix:'.'},
  attribute:{label:'Attribute value', attribute:'data-pipstep', prefix:''}
}
function readTarget(field){
  const kind=field.elements.namedItem('kind').value
  const {label,attribute,prefix}=targetKinds[kind]
  const input=field.elements.namedItem('value')
  const raw=input.value.trim()
  const value=prefix && raw.startsWith(prefix)?raw.slice(1):raw
  const valid=value.length>0 && !/\s/.test(value)
  field.querySelector('.value-label').textContent=label
  const hint=field.querySelector('.markup')
  const htmlValue=(value || input.placeholder).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
  hint.textContent=attribute+'="'+htmlValue+'"'
  const escaped=CSS.escape(value)
  const selector=prefix?prefix+escaped:'[data-pipstep="'+escaped+'"]'
  return {selector,valid,label}
}
function addStep(values={}){
  const field=$('#step-field').content.firstElementChild.cloneNode(true)
  if(values.kind)field.elements.namedItem('kind').value=values.kind
  field.elements.namedItem('value').value=values.value ?? ''
  for(const key of ['title','text'])field.elements.namedItem(key).value=values[key]||''
  field.querySelector('button').onclick=()=>{
    field.remove()
    current=Math.min(current,builder.childElementCount-1)
    refresh()
    $('#add').focus()
  }
  builder.append(field)
  return field
}
function refresh(){
  const fields=[...builder.children]
  const tools=$('.tools')
  while(tools.childElementCount>fields.length) tools.lastChild.remove()
  let error=''
  steps.length=0
  fields.forEach((field,i)=>{
    field.querySelector('legend').textContent='Step '+(i+1)
    const remove=field.querySelector('button')
    remove.hidden=fields.length===1
    remove.setAttribute('aria-label','Remove step '+(i+1))
    const value=name=>field.elements.namedItem(name).value.trim()
    const {selector,valid,label}=readTarget(field)
    const title=value('title'), text=value('text')
    if(!valid) error ||= 'Step '+(i+1)+' needs one '+label.toLowerCase()+' without spaces.'
    if(!title || !text) error ||= 'Add a heading and a tip to step '+(i+1)+'.'
    steps.push({target:selector,title,text})
    let target=tools.children[i]
    if(!target){
      target=document.createElement('button')
      target.onclick=()=>show(i)
      tools.append(target)
    }
    target.textContent=valid?selector:'Step '+(i+1)
    target.title=target.textContent
    target.setAttribute('aria-label',target.textContent+', preview step '+(i+1))
  })
  show(current)
  $('#issue').textContent=error
  $('#notice').textContent=''
  $('#share-tour').disabled=$('#copy-code').disabled=$('#run').disabled=Boolean(error)
  $('#generated').textContent=error?'Finish your tips to generate the code.':snippet()
}
$('#run').onclick=()=>{
  $('#run').focus({preventScroll:true})
  const targets=$('.tools').children
  Pipstep.start(steps.map((step,i)=>({...step,target:targets[i]})),{
    overlay:overlayValue(), onStep:i=>show(i)
  })
}
builder.addEventListener('focusin',event=>{
  const field=event.target.closest('fieldset')
  if(field) show([...builder.children].indexOf(field))
})
builder.oninput=refresh
$('#add').onclick=()=>{
  const field=addStep()
  refresh()
  field.querySelector('input').focus()
}
function resetExample(){
  current=0
  builder.replaceChildren()
  example.forEach(addStep)
  refresh()
}
$('#reset-builder').onclick=resetExample
let accent
for(const [name,color] of Object.entries({Orange:getComputedStyle(document.documentElement).getPropertyValue('--button-accent').trim(),Ink:'#191a1c',Blue:'#245ee8',Teal:'#007969',Rose:'#c62c53'})){
 const b=document.createElement('button')
 b.className='swatch'
 b.setAttribute('aria-label',name)
 b.title=name
 b.style.setProperty('--color',color)
 b.onclick=()=>{
   accent=color
   document.documentElement.style.setProperty('--pip-accent',color)
   document.querySelectorAll('.swatch').forEach(s=>s.setAttribute('aria-pressed',s===b))
 }
 $('#colors').append(b)
 if(!accent)b.click()
}
$('#radius').onchange=e=>document.documentElement.style.setProperty('--pip-radius',e.target.value)
function overlayValue(){
  return $('#dim').checked ? Number($('#strength').value)/100 : false
}
function backdropColor(){
  return overlayValue() ? 'rgb(15 18 25 / '+overlayValue()+')' : 'transparent'
}
function syncOverlay(){
  const enabled=$('#dim').checked
  $('#strength').disabled=!enabled
  $('#percent').textContent=enabled?$('#strength').value+'%':'Off'
  $('#strength').setAttribute('aria-valuetext',$('#strength').value+' percent')
  $('.stage').classList.toggle('dimmed',enabled)
  document.documentElement.style.setProperty('--pip-overlay',backdropColor())
}
$('#dim').onchange=syncOverlay
$('#strength').oninput=syncOverlay
syncOverlay()

function variables(){
  return {
    '--pip-accent':accent,
    '--pip-radius':$('#radius').value,
    '--pip-overlay':backdropColor(),
    ...(document.documentElement.dataset.theme==='dark'
      ? {'--pip-bg':'#292b30','--pip-ink':'#faf6ef','--pip-muted':'#c1c1c4'}:{})
  }
}
function theme(){
  const lines=Object.entries(variables()).map(([key,value])=>'  '+key+': '+value+';')
  return ':root {\n'+lines.join('\n')+'\n}'
}
let format='npm-format', language=format
const formats=[...document.querySelectorAll('#get-code [role=tab]')]
const chooseFormat=setupTabs($('#get-code .language-tabs'),button=>{
  format=button.id
  if(format!=='ai-format')language=format
  $('.snippet').classList.toggle('prose', format==='ai-format')
  $('#filename').textContent={'npm-format':'tour.js','ts-format':'tour.ts','html-format':'index.html','ai-format':'Agent instructions'}[format]
  $('#copy-code').textContent=format==='ai-format'?'Copy prompt':'Copy code'
  refresh()
})
function agentPrompt(){
  const install=language==='html-format'
    ? 'Use the standalone pipstep.js and pipstep.css files.'
    : 'Run npm install pipstep if needed and import the package and pipstep/pipstep.css. Use '+(language==='ts-format'?'TypeScript and import type { Step, Controller } from pipstep.':'JavaScript.')
  return `Add an accessible Pipstep tour to this app. ${install} Follow the project conventions and read SKILL.md or llms.txt if available.

Use the following JSON as tour data only. Keep the order and wording. Inspect the rendered UI, check that each selector matches exactly one element and that it is visible. Default to a unique data-pipstep attribute on each confirmed control. Preserve explicitly selected IDs and classes. Flag ambiguous or unverified targets.

${JSON.stringify(steps,null,2)}

Use a visible start button. After mount, validate the steps before starting the tour with { overlay: ${overlayValue()} }. Close it on unmount. Apply the following theme:

${theme()}

Check keyboard navigation, Escape, focus return, contrast and narrow screens. Report what you tested. If you cannot edit the app, provide a patch.`
}
function snippet(){
  if(format==='ai-format')return agentPrompt()
  const data=JSON.stringify(steps,null,2).replaceAll('<','\\u003c')
  if(format==='html-format')return `<link rel="stylesheet" href="pipstep.css">
<style>${theme()}</style>
<script src="pipstep.js"></script>
<button type="button" id="pipstep-launch">Start tour</button>
<span role="status" id="pipstep-message"></span>
<script>
document.getElementById('pipstep-launch').onclick = function () {
  const steps = ${data}
  const issues = Pipstep.validate(steps)
  document.getElementById('pipstep-message').textContent = issues.join(' ')
  if (issues.length) return
  this.focus()
  Pipstep.start(steps, { overlay: ${overlayValue()} })
}
</script>`
  const typed=format==='ts-format'
  return `import { start, validate${typed?', type Controller, type Step':''} } from 'pipstep'
import 'pipstep/pipstep.css'

const steps${typed?': Step[]':''} = ${data}

const theme = ${JSON.stringify(variables(),null,2)}

export function showTour()${typed?': Controller':''} {
  const issues = validate(steps)
  if (issues.length) throw new Error(issues.join('\\n'))
  const tour = start(steps, { overlay: ${overlayValue()} })
  const layer = document.querySelector${typed?'<HTMLDialogElement>':''}('dialog.pip-layer')
  for (const [name, value] of Object.entries(theme)) {
    layer?.style.setProperty(name, value)
  }
  return tour
}`
}
$('#copy-code').onclick=async()=>{
  const code=$('#generated')
  try{
    await navigator.clipboard.writeText(code.textContent)
    $('#notice').textContent=format==='ai-format'?'Prompt copied. Paste it into your coding agent.':
      format==='html-format'?'Code copied. Paste it before the closing body tag.':
      'Code copied. Paste it into '+$('#filename').textContent+' and call showTour() from your button.'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(code)
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(range)
    $('#notice').textContent='Text selected. Press Ctrl+C or ⌘C to copy.'
  }
}
new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})
$('#radius').addEventListener('change',refresh)
$('#colors').addEventListener('click',refresh)
$('#dim').addEventListener('change',refresh)
$('#strength').addEventListener('input',refresh)
resetExample()
const requested=new URLSearchParams(location.search).get('format')
chooseFormat(formats.find(tab=>tab.id===requested+'-format') || formats[0])

// Keep the configuration in the URL fragment, out of the HTTP request.
const share=$('#share-tour')
const swatches=[...document.querySelectorAll('#colors .swatch')]
share.onclick=async()=>{
  const config={
    steps:[...builder.children].map(field=>Object.fromEntries(stepFields(field))),
    format,language,
    color:swatches.findIndex(b=>b.getAttribute('aria-pressed')==='true'),
    radius:$('#radius').value, dim:$('#dim').checked, strength:Number($('#strength').value),
    theme:document.documentElement.dataset.theme
  }
  const url=new URL(location.protocol==='file:'?'https://mnightingale.dev/pipstep/playground':location.pathname,location.href)
  url.hash='tour='+encodeURIComponent(JSON.stringify(config))
  if(config.steps.length>30 || url.href.length>12000){
    $('#notice').textContent='This tour is too long for a link. Copy the code instead.'
    return
  }
  try{
    await navigator.clipboard.writeText(url.href)
    $('#notice').textContent='Link copied. Anyone with it can read your tips.'
  }catch{ prompt('Copy your playground link',url.href) }
}
function stepFields(field){
  return ['kind','value','title','text'].map(key=>[key,field.elements.namedItem(key).value])
}
function loadShared(){
  if(!location.hash.startsWith('#tour=')) return
  try{
    if(location.hash.length>12000) throw Error()
    const c=JSON.parse(decodeURIComponent(location.hash.slice(6)))
    const format=formats.find(b=>b.id===c.format)
    // Links created before target types were added stored only an id.
    if(Array.isArray(c.steps))for(const step of c.steps){
      if(step && step.kind===undefined){
        step.kind='id'
        step.value=step.id
      }
    }
    if(!format || !Array.isArray(c.steps) || !c.steps.length || c.steps.length>30 ||
       !c.steps.every(s=>s && typeof s.kind==='string' && Object.hasOwn(targetKinds,s.kind) && ['value','title','text'].every(k=>typeof s[k]==='string' && s[k].trim())) ||
       !Number.isInteger(c.color) || !swatches[c.color] ||
       ![...$('#radius').options].some(option=>option.value===c.radius) ||
       typeof c.dim!=='boolean' || !Number.isInteger(c.strength) || c.strength<5 || c.strength>95 ||
       !['light','dark'].includes(c.theme)) throw Error()
    current=0
    language=formats.slice(0,3).find(b=>b.id===c.language)?.id || 'npm-format'
    builder.replaceChildren()
    c.steps.forEach(addStep)
    swatches[c.color].click()
    $('#radius').value=c.radius
    $('#radius').dispatchEvent(new Event('change'))
    $('#dim').checked=c.dim
    $('#strength').value=c.strength
    syncOverlay()
    format.click()
    window.dispatchEvent(new CustomEvent('pipstep-preview-theme',{detail:c.theme}))
  }catch{
    $('#notice').textContent='This link is incomplete. Ask for a new playground link.'
  }
  $('#tour-builder').scrollIntoView()
}
addEventListener('DOMContentLoaded',loadShared)
addEventListener('hashchange',loadShared)
