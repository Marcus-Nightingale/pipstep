const find = selector => document.querySelector(selector)
const chooseLanguage=setupTabs(find('.language-tabs'),(tab,user)=>{
  find('#package-setup').hidden=tab.id==='tab-html'
  if(user) history.replaceState(null,'','#'+tab.getAttribute('aria-controls'))
})
function revealAnchor(){
  const id=location.hash.slice(1)
  const tab=document.getElementById('tab-'+id)
  if(tab?.getAttribute('role')==='tab' || id==='start'){
    chooseLanguage(tab || find('#tab-modules'))
    find('#start').scrollIntoView()
  }
  const target=document.getElementById(id)
  if(target?.matches('details')){
    target.open=true
    target.scrollIntoView()
  }
}
chooseLanguage(find('#tab-modules'))
addEventListener('hashchange',revealAnchor)
addEventListener('load',revealAnchor)
const original = [
  {target:"[data-pipstep='title']", title:'Name the idea', text:'Give your idea a short name.'},
  {target:"[data-pipstep='notes']", title:'Add details', text:'Keep your next steps here.'}
]
const editor=find('#editor'), statusBox=find('#result')
function validateEditor(launch=false) {
  let steps, errors
  try {
    steps=JSON.parse(editor.value)
    errors=Pipstep.validate(steps)
    if (!errors.length && steps.some(s=>!find(s.target).matches('.sample-form input'))) {
      errors.push('Choose the Title or Notes field for this demo.')
    }
  } catch {
    errors=['Check the JSON syntax. Use double quotes and remove trailing commas.']
  }
  statusBox.classList.toggle('error',!!errors.length)
  editor.setAttribute('aria-invalid',String(!!errors.length))
  statusBox.textContent=errors.length?errors.join('\n'):`${steps.length} valid step${steps.length===1?'':'s'}. All targets found.`
  if(launch && !errors.length) run(find('#preview'),steps)
}
function reset(){
  editor.value=JSON.stringify(original,null,2)
  validateEditor()
}
function run(button,steps){
  button.focus({preventScroll:true})
  Pipstep.start(steps)
}
find('#check').onclick=()=>validateEditor()
find('#preview').onclick=()=>validateEditor(true)
find('#reset').onclick=reset
editor.oninput=()=>{statusBox.textContent='';editor.removeAttribute('aria-invalid')}
editor.setAttribute('aria-describedby','result')
reset()
for (const figure of document.querySelectorAll('figure')){
  const button=document.createElement('button')
  const pre=figure.querySelector('pre')
  pre.tabIndex=0
  button.textContent='Copy'
  button.setAttribute('aria-live','polite')
  button.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(pre.textContent)
      button.textContent='Copied!'
      setTimeout(()=>button.textContent='Copy',1600)
    }catch{
      const range=document.createRange()
      range.selectNodeContents(pre)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      button.textContent='Selected · Ctrl/Cmd+C'
    }
  }
  figure.querySelector('figcaption').append(button)
}
const links=[...document.querySelectorAll('aside nav a')]
const select=find('aside select')
for(const a of links)select.add(new Option(a.textContent,a.hash))
select.onchange=()=>{location.hash=select.value}
function markSection(){
  const active=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-2
    ?links.at(-1):links.filter(a=>find(a.hash).getBoundingClientRect().top<=115).at(-1)||links[0]
  for(const a of links){
    if(a===active)a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  }
  select.value=active.hash
}
addEventListener('scroll',markSection,{passive:true})
addEventListener('resize',markSection)
markSection()

const command=find('#install-command')
const packageSpec=command.textContent.slice('npm install '.length)
find('#manager').onchange=event=>{
  const tool=event.target.value.toLowerCase()
  command.textContent=(tool==='npm'?'npm install ':tool+' add ')+packageSpec
}

const digests=JSON.parse(find('#digests').textContent)
const result=find('#verify-result')
const picker=find('#verify-file')
picker.onchange=async()=>{
  const file=picker.files[0]
  result.textContent=''
  if(!file)return
  if(file.size>1024*1024){
    result.textContent='This file is larger than any current Pipstep download.'
    return
  }
  result.textContent='Checking…'
  try{
    const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
    if(file!==picker.files[0])return
    const hex=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('')
    const match=Object.keys(digests).find(name=>digests[name]===hex)
    result.textContent=match ? 'SHA-256 matches '+match+'.' :
      'No match for this release. Check the version or download a fresh copy. SHA-256: '+hex
  }catch{
    if(file===picker.files[0])result.textContent='Unable to check this file here. Use the terminal instructions below.'
  }
}

function apiExample(){
  const spanish=find('#language').value==='es'
  const options={placement:find('#placement').value}
  if(spanish) options.labels={next:'Siguiente',back:'Atrás',done:'Listo',close:'Cerrar',
    hint:'Consejo',tour:'Visita guiada',progress:'Paso {current} de {total}'}
  const steps=[
    {target:'[data-pipstep="placement"]',title:spanish?'Posición':'Placement',text:spanish?'Elige el lado que prefieras.':'Choose a preferred side for the card.'},
    {target:'[data-pipstep="language"]',title:spanish?'Idioma':'Language',text:spanish?'Cambia el idioma de los botones.':'Switch the language of the controls.'}
  ]
  find('#api-code').textContent="import { start } from 'pipstep'\nimport 'pipstep/pipstep.css'\n\nconst steps = "+JSON.stringify(steps,null,2)+
    '\nconst options = '+JSON.stringify(options,null,2)+'\nstart(steps, {\n  ...options,\n  onStart: i => console.log("start", i),\n  onStep: i => console.log("step", i),\n  onEnd: reason => console.log(reason)\n})'
  find('#api-run').onclick=e=>{
    e.currentTarget.focus()
    const events=[]
    const log=value=>{events.push(value);find('#api-log').textContent=events.join(' · ')}
    Pipstep.start(steps,{...options,onStart:i=>log('start '+i),onStep:i=>log('step '+i),onEnd:log})
    document.querySelector('.pip-layer')?.setAttribute('lang',spanish?'es':'en')
  }
}
find('#language').onchange=find('#placement').onchange=apiExample
apiExample()
