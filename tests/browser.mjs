import {test, before, after} from 'node:test'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFileSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import pkg from '../package.json' with {type:'json'}

let browser
before(async()=>{ browser = await chromium.launch() })
after(async()=>{ await browser?.close() })

async function open(t, name = 'index', width = 1100) {
  const page = await browser.newPage({viewport:{width,height:780}, reducedMotion:'reduce'})
  const errors = []
  page.setDefaultTimeout(4000)
  page.on('pageerror', error=>errors.push(error.message))
  page.on('requestfailed', request=>errors.push(request.url()))
  t.after(async()=>{ await page.close(); assert.deepEqual(errors,[]) })
  await page.goto(new URL('../'+name+'.html',import.meta.url).href)
  assert.ok(await page.evaluate(()=>document.body.scrollWidth <= innerWidth))
  return page
}

test('tour navigation, focus wrapping, Escape and focus return',async t=>{
  const page = await open(t)
  await page.click('#run')
  const dialog = page.getByRole('dialog',{name:'Guided tour'})
  const heading = dialog.getByRole('heading')
  assert.match(await heading.getAttribute('aria-label'),/Step 1 of 3/)
  const focused = selector=>page.evaluate(s=>document.activeElement.matches(s),selector)
  assert.ok(await focused('.pip-title'))
  await page.keyboard.press('Shift+Tab')
  assert.ok(await focused('.pip-close'))
  await page.keyboard.press('Shift+Tab')
  assert.ok(await focused('.pip-next'))
  await page.keyboard.press('ArrowRight')
  assert.match(await heading.getAttribute('aria-label'),/Step 2 of 3/)
  await page.keyboard.press('ArrowLeft')
  assert.match(await heading.getAttribute('aria-label'),/Step 1 of 3/)
  await page.keyboard.press('Escape')
  await dialog.waitFor({state:'detached'})
  assert.ok(await focused('#run'))
})

test('single hints render text literally and complete exactly once', async t=>{
  const page = await open(t)
  const result = await page.evaluate(()=>{
    const ends=[]
    const tip={target:document.querySelector('#run'),title:'<b>Hello</b>',text:'<img src=x>'}
    const tour=Pipstep.start([tip],{onEnd:reason=>ends.push(reason)})
    const dialog=document.querySelector('.pip-layer')
    const values=['.pip-title','.pip-text','.pip-progress','.pip-next'].map(s=>dialog.querySelector(s).textContent)
    tour.next()
    tour.close()
    return [values,ends,dialog.isConnected]
  })
  assert.deepEqual(result,[['<b>Hello</b>','<img src=x>','','Done'],['completed'],false])
})

test('duplicate, hidden and missing targets report issues and clean up',async t=>{
  const page=await open(t)
  const result=await page.evaluate(()=>{
    const tip=target=>({target,title:'Example',text:'Test'})
    const errors=Pipstep.validate(['[','button','#missing','#assisted'].map(tip))
    const ends=[]
    const opts={onEnd:e=>ends.push(e)}
    Pipstep.start([tip('#run')],opts)
    Pipstep.start([tip('#run'),tip('#missing')],opts).next()
    return [errors.length,ends,document.querySelectorAll('.pip-layer').length]
  })
  assert.deepEqual(result,[4,['dismissed','missing'],0])
})

test('mobile playground applies the chosen opacity and outline mode', async t=>{
  const page=await open(t,'playground',320)
  for(const dim of [false,true]){
    await page.setChecked('#dim',dim)
    if(dim) await page.locator('#strength').fill('75')
    await page.click('#run')
    const shadow=await page.locator('.pip-layer .pip-spot').evaluate(el=>getComputedStyle(el).boxShadow)
    if(dim) assert.match(shadow,/0\.75/)
    else assert.equal(shadow,'none')
    const box=await page.locator('.pip-layer .pip-card').boundingBox()
    assert.ok(box.x>=0 && box.x+box.width<=320 && box.y>=0 && box.y+box.height<=780)
    await page.keyboard.press('Escape')
  }
})

test('changing installation method keeps the versioned release URL',async t=>{
  const page=await open(t)
  const base='https://github.com/Marcus-Nightingale/pipstep/releases/download/v'+pkg.version+'/'
  assert.equal(await page.locator('#with-npm').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#package .install-command code').innerText(),'npm install pipstep')
  assert.ok(await page.locator('#download').isHidden())
  for(const [id,name] of [['with-agent','onboarding'],['by-hand','starter']]){
    await page.click('#'+id)
    assert.ok(await page.locator('#download').isVisible())
    assert.ok(await page.locator('#package').isHidden())
    assert.equal(await page.locator('#download').getAttribute('href'),base+'pipstep-'+name+'.zip')
  }
  await page.click('#with-npm')
  assert.ok(await page.locator('#package').isVisible())
  assert.ok(await page.locator('#download').isHidden())
})

test('docs recognize an intact download and reject a modified file',async t=>{
  const page=await open(t,'docs',360)
  const file=readFileSync('llms.txt')
  const input=page.locator('#verify-file')
  for(const changed of [false,true]){
    await input.setInputFiles({name:'llms.txt',mimeType:'text/plain',buffer:changed?file.subarray(1):file})
    await page.locator('#verify-result').filter({hasText:changed?'No match':'SHA-256 matches llms.txt'}).waitFor()
  }
})

test('docs provide the registry command for each package manager', async t=>{
  const page=await open(t,'docs')
  assert.equal(await page.locator('#manager').inputValue(),'npm')
  assert.equal(await page.locator('#install-command').textContent(),'npm install pipstep')
  assert.ok(await page.evaluate(()=>document.querySelector('#modules').nextElementSibling.id==='typescript'))
  for(const [manager,command] of Object.entries({
    npm:'npm install pipstep', Bun:'bun add pipstep',
    pnpm:'pnpm add pipstep', Yarn:'yarn add pipstep'
  })){
    await page.selectOption('#manager',manager)
    assert.equal(await page.locator('#install-command').textContent(),command)
  }
})

test('builder defaults to npm and keeps edits across HTML export', async t=>{
  const page=await open(t,'playground',360)
  const generated=page.locator('#generated')
  await page.locator('#builder input[name=title]').first().fill('My first tip')
  const code=await generated.innerText()
  assert.match(code,/import .* from 'pipstep'/)
  assert.match(code,/import 'pipstep\/pipstep.css'/)
  assert.match(code,/My first tip/)
  assert.match(await page.evaluate(()=>agentPrompt()),/npm install pipstep/)
  await page.click('#ts-format')
  assert.match(await generated.innerText(),/const steps: Step\[\]/)
  assert.match(await generated.innerText(),/My first tip/)
  assert.match(await page.evaluate(()=>agentPrompt()),/npm install pipstep.*TypeScript/)
  await page.click('#html-format')
  assert.match(await generated.innerText(),/<script src="pipstep.js">/)
  assert.match(await generated.innerText(),/My first tip/)
  await page.click('#npm-format')
  assert.equal(await generated.innerText(),code)
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
})

test('light is the default on dark devices and explicit choices persist',async t=>{
  for(const file of ['index','docs','playground']){
    const page=await open(t,file,320)
    const mode=page.getByRole('button',{name:'Dark mode'})
    await page.emulateMedia({colorScheme:'dark'})
    await page.reload()
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light')
    assert.equal(await mode.getAttribute('aria-pressed'),'false')
    await mode.press('Enter')
    await page.reload()
    assert.equal(await mode.getAttribute('aria-pressed'),'true')
    await page.emulateMedia({colorScheme:'light'})
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark')
    await mode.click()
    await page.reload()
    assert.equal(await page.locator('html').getAttribute('data-theme'),'light')
    assert.equal(await page.evaluate(()=>document.getAnimations().length),0)
  }
})

test('back to top clears the section URL and restores keyboard focus',async t=>{
  for(const file of ['index','docs','playground']){
    const page=await open(t,file,360)
    const back=page.getByRole('button',{name:'Back to top'})
    assert.ok(await back.isHidden())
    await page.evaluate(()=>{location.hash='main';window.scrollTo(0,document.body.scrollHeight)})
    await back.waitFor({state:'visible'})
    await back.press('Enter')
    await back.waitFor({state:'hidden'})
    assert.deepEqual(await page.evaluate(()=>[scrollY, location.hash,document.activeElement.matches('header .brand')]),[0,'',true])
  }
})

test('dark playground keeps the selected accent when the theme changes',async t=>{
  const page=await open(t,'playground',390)
  await page.getByRole('button',{name:'Teal'}).click()
  const toggle=page.getByRole('button',{name:'Dark mode'})
  await toggle.click()
  assert.match(await page.evaluate(()=>theme()),/--pip-bg: #292b30;/)
  await toggle.click()
  assert.doesNotMatch(await page.evaluate(()=>theme()),/--pip-bg/)
  assert.match(await page.evaluate(()=>theme()),/--pip-accent: #007969;/)
})

test('TypeScript docs and playground exports compile in strict mode', async t=>{
  const page=await open(t,'docs',320)
  const example=readFileSync('examples/tour.ts','utf8')
  assert.equal(await page.locator('#typescript pre code').textContent(),example.trim())
  await page.click('#typescript a[href*="format=ts"]')
  assert.equal(await page.locator('#ts-format').getAttribute('aria-pressed'),'true')
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  const dir=mkdtempSync('tests/ts-')
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  writeFileSync(dir+'/generated.ts',await page.locator('#generated').textContent())
  writeFileSync(dir+'/global.d.ts',"declare module 'pipstep/pipstep.css'")
  execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--strict','--noEmit',
    '--module','esnext','--moduleResolution','bundler','--target','es2022',
    'examples/tour.ts',dir+'/generated.ts',dir+'/global.d.ts'],{stdio:'inherit'})
})

test('copy guidance follows the selected format and HTML follows the theme',async t=>{
  const page=await open(t,'playground')
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{}}}))
  for(const [format,hint] of [['npm','tour.js'],['ts','tour.ts'],['html','body tag']]){
    await page.click('#'+format+'-format')
    await page.click('#copy-code')
    assert.ok((await page.locator('#notice').innerText()).includes(hint))
  }
  await page.click('.theme-switch')
  assert.match(await page.locator('#generated').innerText(),/--pip-bg/)
})

test('axe checks each page and the open tour',async t=>{
  const failures=[]
  for(const name of ['index','docs','playground']){
    const page=await open(t,name)
    await page.addScriptTag({path:'node_modules/axe-core/axe.min.js'})
    async function scan(){
      failures.push(...await page.evaluate(async()=> (await axe.run({preload:false,runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']})).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>n.target)])))
    }
    await scan()
    if(name==='index'){await page.click('#run');await scan()}
  }
  assert.deepEqual(failures,[])
})
