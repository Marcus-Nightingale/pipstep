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
  await page.click('#verify > summary')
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
  assert.equal(await page.locator('aside nav a').count(),7)
  assert.ok(await page.locator('#modules').isVisible())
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
  await page.click('#tab-typescript')
  assert.equal(await page.locator('#typescript pre code').textContent(),example.trim())
  await page.click('#typescript a[href*="format=ts"]')
  assert.equal(await page.locator('#ts-format').getAttribute('aria-selected'),'true')
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  const dir=mkdtempSync('tests/ts-')
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  writeFileSync(dir+'/generated.ts',await page.locator('#generated').textContent())
  const guide=readFileSync('llms.txt','utf8').split('```ts\n')[1].split('```')[0]
  writeFileSync(dir+'/guide.ts',guide)
  execFileSync(process.execPath,['node_modules/typescript/bin/tsc','--strict','--noEmit',
    '--module','esnext','--moduleResolution','bundler','--target','es2022',
    'examples/tour.ts',dir+'/generated.ts',dir+'/guide.ts'],{stdio:'inherit'})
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
    if(name==='index'){
      await page.click('#run')
      await scan()
      await page.keyboard.press('Escape')
      await page.click('#restart')
    }
    await page.setViewportSize({width:360,height:740})
    await page.click('.theme-switch')
    await scan()
  }
  assert.deepEqual(failures,[])
})

test('progress resumes, skips completed tours and supports explicit replay',async t=>{
  const page=await open(t)
  const events=await page.evaluate(()=>{
    const out=[]
    const steps=['#run','#book'].map(target=>({target,title:target,text:'Tip'}))
    const run=()=>Pipstep.start(steps,{progressKey:'books',onStart:i=>out.push('start '+i),
      onStep:(i,step)=>out.push(step.target),onEnd:r=>out.push(r)})
    const tour=run()
    tour.next()
    tour.close()
    run().next()
    run().close()
    Pipstep.resetProgress('books')
    run().close()
    return out
  })
  assert.deepEqual(events,['start 0','#run','#book','dismissed','start 1','#book','completed','skipped','start 0','#run','dismissed'])
})

test('late targets can arrive, time out or be cancelled',async t=>{
  const page=await open(t)
  await page.evaluate(()=>{
    window.reasons=[]
    window.wait=ms=>Pipstep.start([{target:'#late',title:'Late',text:'Test'}],{waitFor:ms,onEnd:r=>reasons.push(r)})
    wait(2000)
  })
  await page.keyboard.press('Escape')
  await page.evaluate(()=>wait(30))
  await page.waitForFunction(()=>reasons.includes('missing'))
  await page.evaluate(()=>{
    wait(2000)
    const el=document.createElement('button')
    el.id='late'
    el.textContent='Late'
    document.body.append(el)
  })
  await page.click('.pip-layer .pip-next')
  assert.deepEqual(await page.evaluate(()=>reasons),['dismissed','missing','completed'])
})

test('position preferences and automatic horizontal fallback',async t=>{
  const page=await open(t)
  await page.evaluate(()=>{
    const el=document.createElement('button')
    el.style.cssText='position:fixed;left:510px;top:360px;width:60px;height:40px'
    document.body.append(el)
    window.anchor=el
    window.showSide=placement=>{
      Pipstep.start([{target:el,title:'A',text:'B'}],{placement})
      return document.querySelector('.pip-layer .pip-card').dataset.side
    }
  })
  for(const side of ['above','below','left','right'])assert.equal(await page.evaluate(s=>showSide(s),side),side)
  await page.setViewportSize({width:1100,height:250})
  assert.equal(await page.evaluate(()=>{
    window.anchor.style.top='100px'
    return showSide('auto')
  }),'right')
})

test('playground round trips a shared link and treats tips as text',async t=>{
  const page=await open(t,'playground',360)
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}}))
  await page.click('#ts-format')
  await page.click('.theme-switch')
  await page.click('.swatch[aria-label=Rose]')
  await page.locator('#builder textarea').first().fill('Crème & <test> #1')
  await page.selectOption('#radius','24px')
  await page.click('#share-tour')
  const [url,code,css]=await page.evaluate(()=>[copied,$('#generated').textContent,theme()])
  await page.goto(new URL('playground.html',page.url()).href+'?shared=1'+new URL(url).hash)
  assert.equal(await page.locator('#generated').textContent(),code)
  assert.equal(await page.evaluate(()=>theme()),css)
  assert.equal(await page.locator('#ts-format').getAttribute('aria-selected'),'true')
  await page.evaluate(()=>location.hash='tour=bad')
  await page.getByText(/link is incomplete/).waitFor()
})

test('interactive API example launches a translated tour',async t=>{
  const docs=await open(t,'docs',360)
  await docs.selectOption('#language','es')
  await docs.click('#api-run')
  await docs.getByRole('button',{name:'Siguiente'}).click()
  await docs.getByRole('button',{name:'Listo'}).click()
  assert.match(await docs.locator('#api-log').innerText(),/start 0 .*step 0 .*step 1 .*completed/)
})

test('docs tabs, deep links and live form use the same targets',async t=>{
  const page=await open(t,'docs',375)
  await page.locator('#tab-modules').press('ArrowRight')
  assert.ok(await page.locator('#typescript').isVisible())
  await page.locator('#tab-typescript').press('End')
  assert.ok(await page.locator('#html').isVisible())
  assert.ok(await page.locator('#manager').isHidden())
  await page.reload()
  assert.ok(await page.locator('#html').isVisible())
  await page.evaluate(()=>location.hash='modules')
  await page.locator('#modules').waitFor()
  const targets=JSON.parse(await page.locator('#editor').inputValue()).map(step=>step.target)
  assert.deepEqual(targets,["[data-pipstep='title']","[data-pipstep='notes']"])
  await page.click('#preview')
  assert.equal(await page.locator('dialog .pip-title').innerText(),'Name the idea')
  await page.click('dialog .pip-next')
  assert.equal(await page.locator('dialog .pip-title').innerText(),'Add details')
  await page.keyboard.press('Escape')
  await page.fill('#editor','[{"target":"#missing","title":"A","text":"B"}]')
  await page.click('#check')
  assert.match(await page.locator('#result').innerText(),/matched 0/)
  await page.evaluate(()=>location.hash='agents')
  await page.locator('#agents[open]').waitFor()
})

test('editor, real tour and agent prompt follow the same edits',async t=>{
  const page=await open(t,'playground',1180)
  const [left,right]=await Promise.all(['.preview-pane','.fields'].map(s=>page.locator(s).boundingBox()))
  assert.ok(left.x+left.width<=right.x)
  await page.locator('#builder input[name=value]').last().fill('new-note')
  await page.locator('#builder input[name=title]').last().fill('A new note')
  await page.locator('#builder textarea').last().fill('Add a <note> here.')
  assert.equal(await page.locator('#preview .pip-title').innerText(),'A new note')
  await page.click('#run')
  await page.click('dialog .pip-next')
  assert.equal(await page.locator('dialog .pip-text').innerText(),'Add a <note> here.')
  await page.keyboard.press('Escape')
  await page.click('[aria-label=Teal]')
  await page.click('#ts-format')
  await page.click('#ai-format')
  const prompt=await page.locator('#generated').textContent()
  for(const part of ['TypeScript','data-pipstep','new-note','A new note','Add a <note> here.','#007969']){
    assert.ok(prompt.includes(part))
  }
  await page.click('#add')
  assert.ok(await page.locator('#run').isDisabled())
  await page.getByRole('button',{name:'Remove step 3'}).click()
  await page.getByRole('button',{name:'Remove step 2'}).click()
  await page.click('#run')
  assert.equal(await page.locator('dialog .pip-next').innerText(),'Done')
  await page.click('dialog .pip-next')
  await page.click('#reset-builder')
  assert.equal(await page.locator('#builder fieldset').count(),2)
})

test('copied JavaScript and HTML launch themed tours in a clean page',async t=>{
  const page=await open(t,'playground')
  await page.click('[aria-label=Teal]')
  await page.selectOption('#radius','24px')
  await page.locator('#builder textarea').first().fill('Tip </script> with markup')
  for(const format of ['npm','html']){
    await page.click('#'+format+'-format')
    const code=await page.locator('#generated').textContent()
    const app=await browser.newPage()
    t.after(()=>app.close())
    app.setDefaultTimeout(3000)
    // Model the bundler's CSS import with a stylesheet link and an empty module.
    const module=`<link rel="stylesheet" href="pipstep.css">
      <script type="importmap">{"imports":{"pipstep":"/pipstep.mjs","pipstep/pipstep.css":"data:text/javascript,export{}"}}</script>
      <script type="module">${code}\nshowTour()</script>`
    await app.route('https://example.test/**',route=>{
      const file=new URL(route.request().url()).pathname.slice(1)
      if(['pipstep.css','pipstep.js','pipstep.mjs'].includes(file))return route.fulfill({path:'src/'+file})
      return route.fulfill({contentType:'text/html',body:'<input data-pipstep="title"><input data-pipstep="notes">'+(format==='html'?code:module)})
    })
    await app.goto('https://example.test/')
    if(format==='html')await app.click('#pipstep-launch')
    assert.equal(await app.locator('dialog .pip-text').innerText(),'Tip </script> with markup')
    assert.deepEqual(await app.locator('dialog .pip-card').evaluate(card=>[
      getComputedStyle(card).borderRadius,getComputedStyle(card).getPropertyValue('--pip-accent').trim()
    ]),['24px','#007969'])
  }
})

test('target choices follow edits through all exports and shared links',async t=>{
  const page=await open(t,'playground',320)
  const fields=page.locator('#builder fieldset')
  assert.deepEqual(await page.locator('.tools button').allTextContents(),['[data-pipstep="title"]','[data-pipstep="notes"]'])
  await page.click('#add')
  assert.equal(await fields.last().locator('select').inputValue(),'attribute')
  await fields.first().locator('select').selectOption('id')
  await page.click('#reset-builder')
  assert.equal(await fields.first().locator('select').inputValue(),'attribute')
  await fields.last().locator('select').selectOption('class')
  await fields.last().locator('input[name=value]').fill('.save-action')
  const expected=['[data-pipstep="title"]','.save-action']
  assert.deepEqual(await page.locator('.tools button').allTextContents(),expected)
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  for(const format of ['npm','ts','html','ai']){
    await page.click('#'+format+'-format')
    const text=await page.locator('#generated').textContent()
    for(const selector of expected)assert.ok(text.includes(JSON.stringify(selector)))
  }
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}}))
  await page.click('#share-tour')
  const url=new URL(await page.evaluate(()=>copied))
  const local=new URL('playground.html',page.url()).href
  await page.goto(local+'?mixed'+url.hash)
  assert.deepEqual(await page.locator('.tools button').allTextContents(),expected)
  const old=JSON.parse(decodeURIComponent(url.hash.slice(6)))
  old.steps=[{id:'legacy',title:'Hello',text:'Old link'}]
  await page.goto(local+'?legacy#tour='+encodeURIComponent(JSON.stringify(old)))
  assert.equal(await page.locator('.tools button').innerText(),'#legacy')
  await fields.first().locator('select').selectOption('class')
  await fields.first().locator('input[name=value]').fill('two classes')
  assert.ok(await page.locator('#copy-code').isDisabled())
})

test('only unique selectors launch, even when a duplicate is hidden',async t=>{
  const page=await open(t,'docs')
  for(const target of ['#title','.idea-notes','[data-pipstep="title"]']){
    const result=await page.evaluate(target=>{
      const steps=[{target,title:'Test',text:'Tip'}]
      const node=document.querySelector(target)
      const errors=Pipstep.validate(steps)
      const tour=Pipstep.start(steps)
      const opened=!!document.querySelector('dialog.pip-layer[open]')
      tour.close()
      const duplicate=node.cloneNode()
      duplicate.hidden=true
      document.body.append(duplicate)
      const duplicateErrors=Pipstep.validate(steps)
      let reason
      Pipstep.start(steps,{onEnd:r=>reason=r})
      duplicate.remove()
      return {errors,opened,duplicateErrors,reason}
    },target)
    assert.deepEqual(result.errors,[])
    assert.ok(result.opened)
    assert.match(result.duplicateErrors[0],/matched 2 elements/)
    assert.equal(result.reason,'missing')
  }
  await page.fill('#editor','[{"target":".idea-field","title":"Test","text":"Tip"}]')
  await page.click('#preview')
  assert.match(await page.locator('#result').innerText(),/matched 2 elements/)
  assert.equal(await page.locator('dialog.pip-layer').count(),0)
})
