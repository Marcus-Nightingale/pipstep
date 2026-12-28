const find = selector => document.querySelector(selector)
const original = [
  {target:'#style', title:'Choose your theme', text:'The playground previews colors and corners and generates the matching CSS.'},
  {target:'#library', title:'Take the library with you', text:'After the tour, use Library to download the browser and module files.'}
]
const editor=find('#editor'), statusBox=find('#result')
function validateEditor(launch=false) {
  let steps, errors
  try {
    steps=JSON.parse(editor.value)
    errors=Pipstep.validate(steps)
    if (!errors.length && steps.some(s=>!original.some(o=>o.target===s.target))) {
      errors.push('Use #style or #library for this demo.')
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
find('#run').onclick=e=>run(e.currentTarget,original)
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
  const spec=tool==='yarn' && packageSpec.startsWith('https:') ? 'pipstep@'+packageSpec : packageSpec
  command.textContent=(tool==='npm'?'npm install ':tool+' add ')+spec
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
