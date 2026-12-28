import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chromium,firefox,webkit} from 'playwright'

for(const engine of [chromium,firefox,webkit]){
  test(engine.name()+' tracks layout shifts and rejects ambiguous targets',async t=>{
    const browser=await engine.launch()
    t.after(()=>browser.close())
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(5000)
    await page.setContent('<html lang="en"><title>Example</title><main><button id="one">First</button><button>Second</button><div id="empty"></div></main></html>')
    await page.addScriptTag({path:'src/pipstep.js'})
    await page.addStyleTag({path:'src/pipstep.css'})
    const ends=await page.evaluate(()=>{
      const reasons=[]
      const tip=target=>({target,title:'Try this',text:'A tip'})
      for(const target of ['button','#empty']){
        if(!Pipstep.validate([tip(target)]).length) throw Error(target)
        Pipstep.start([tip(target)],{onEnd:r=>reasons.push(r)})
      }
      document.querySelector('#one').focus()
      Pipstep.start([tip('#one')])
      document.querySelector('main').style.paddingTop='140px'
      return reasons
    })
    assert.deepEqual(ends,['missing','missing'])
    await page.waitForFunction(()=>Math.abs(document.querySelector('.pip-spot').getBoundingClientRect().top+5-document.querySelector('#one').getBoundingClientRect().top)<1)
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!document.querySelector('dialog') && document.activeElement.id==='one')
  })
}
