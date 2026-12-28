const builder = $('#builder')
const example = [
  {id:'title', title:'Name the idea', text:'Use a short title you can recognize later.'},
  {id:'notes', title:'Add details', text:'Keep questions and next steps in Notes.'}
]
function addStep(values={}){
  const field=document.createElement('fieldset')
  field.innerHTML='<legend></legend><label>Element ID<input required name="id" placeholder="save" spellcheck="false"></label><label>Heading<input required name="title" placeholder="Save your work"></label><label>Tip<textarea name="text" rows="2" required placeholder="Save keeps a copy of your changes."></textarea></label><button type="button">Remove step</button>'
  for(const key of ['id','title','text'])field.elements.namedItem(key).value=values[key]||''
  field.querySelector('button').onclick=()=>{
    field.remove()
    refresh()
    $('#add').focus()
  }
  builder.append(field)
  return field
}
function refresh(){
  const fields=[...builder.children]
  let error=''
  const tour=fields.map((field,i)=>{
    field.querySelector('legend').textContent='Step '+(i+1)
    field.querySelector('button').hidden=fields.length===1
    const value=name=>field.elements.namedItem(name).value.trim()
    const id=value('id').replace(/^#/,'')
    if(!id||/\s/.test(id)||!value('title')||!value('text'))error ||= 'Complete step '+(i+1)+' with an ID without spaces, a heading and a tip.'
    return {target:'#'+CSS.escape(id),title:value('title'),text:value('text')}
  })
  $('#notice').textContent=error
  $('#copy-code').disabled=$('#test-tour').disabled=Boolean(error)
  $('#generated').textContent=error?'Finish your tips to generate the code.':snippet(tour)
}
function snippet(tour){
  const data=JSON.stringify(tour,null,2).replaceAll('<','\\u003c')
  if($('#html-guide').hidden){
    const typed=!$('#ts-guide').hidden
    return `import { start, validate${typed?", type Controller, type Step":""} } from 'pipstep'
import 'pipstep/pipstep.css'

const steps${typed?": Step[]":""} = ${data}

export function showTour()${typed?": Controller":""} {
  const issues = validate(steps)
  if (issues.length) throw new Error(issues.join('\\n'))
  return start(steps, { overlay: ${overlayValue()} })
}`
  }
  return `<link rel="stylesheet" href="pipstep.css">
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
}
const formats=document.querySelectorAll('#tour-builder .method button')
for(const button of formats){
  button.onclick=()=>{
    for(const option of formats){
      option.setAttribute('aria-pressed',option===button)
      document.getElementById(option.getAttribute('aria-controls')).hidden=option!==button
    }
    refresh()
  }
}
function resetExample(){
  builder.replaceChildren()
  example.forEach(addStep)
  refresh()
}
builder.oninput=refresh
$('#add').onclick=()=>{
  const field=addStep()
  refresh()
  field.querySelector('input').focus()
}
$('#reset-builder').onclick=resetExample
$('#copy-code').onclick=async()=>{
  const code=$('#generated')
  try{
    await navigator.clipboard.writeText(code.textContent)
    $('#notice').textContent=!$('#html-guide').hidden
      ? 'Code copied. Paste it before the closing body tag.'
      : 'Code copied. Paste it into '+($('#ts-guide').hidden?'tour.js':'tour.ts')+' and call showTour() from your button.'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(code)
    window.getSelection().removeAllRanges()
    window.getSelection().addRange(range)
    $('#notice').textContent='Code selected. Press Ctrl+C or ⌘C to copy.'
  }
}
$('#test-tour').onclick=()=>{
  const tour=[...builder.children].map(field=>({
    target:field.elements.namedItem('id'),
    title:field.elements.namedItem('title').value.trim(),
    text:field.elements.namedItem('text').value.trim()
  }))
  $('#notice').textContent='Preview highlights the ID fields here. Your page will highlight the matching elements.'
  $('#test-tour').focus({preventScroll:true})
  Pipstep.start(tour, {overlay:overlayValue()})
}
resetExample()
new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})

$('#radius').addEventListener('change',refresh)
$('#colors').addEventListener('click',refresh)

$('#dim').addEventListener('change',refresh)
$('#strength').addEventListener('input',refresh)

if(new URLSearchParams(location.search).get('format')==='ts') $('#ts-format').click()
