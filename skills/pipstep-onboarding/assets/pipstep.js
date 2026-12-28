// Generated from pipstep.mjs by node scripts/build.mjs
;(() => {
'use strict'
// Pipstep · MIT
/** Check a tour without showing it. Disable DOM checks for build-time validation. */
function validate(steps, {checkTargets = true} = {}) {
  if (!Array.isArray(steps) || !steps.length) return ['Expected a non-empty array of steps.']
  const errors = []
  for (const [index, step] of steps.entries()) {
    const error = message => errors.push(`Step ${index+1}: ${message}`)
    if (!step || typeof step !== 'object' || Array.isArray(step)) {
      error('Expected an object with target, title and text.')
      continue
    }
    for (const key of Object.keys(step)) {
      if (!['target','title','text'].includes(key)) error(`Unknown field "${key}". Use target, title and text.`)
    }
    for (const key of ['title','text']) {
      if (typeof step[key] !== 'string' || !step[key].trim()) error(`${key} must be a non-empty string.`)
    }
    let node = step.target
    if (typeof node === 'string' && node.trim()) {
      if (!checkTargets) continue
      if (typeof document === 'undefined') {
        error('DOM unavailable. Use {checkTargets:false} outside the browser.')
        continue
      }
      let matches
      try { matches = document.querySelectorAll(node) }
      catch { error(`Invalid CSS selector "${node}".`); continue }
      if (matches.length !== 1) {
        error(`"${node}" matched ${matches.length} elements. Expected one.`)
        continue
      }
      node = matches[0]
    } else if (typeof Element === 'undefined' || !(node instanceof Element)) {
      error('target must be a non-empty CSS selector or Element.')
      continue
    }
    if (checkTargets && !rendered(node)) error('Target is hidden or detached.')
  }
  return errors
}

function rendered(node) {
  return node?.ownerDocument === document && Array.from(node.getClientRects()).some(r => r.width && r.height) &&
    getComputedStyle(node).visibility === 'visible'
}

function card(steps, go, close, labels = {}) {
  const box = document.createElement('div')
  box.className = 'pip-card'
  box.innerHTML = `<button type="button" class="pip-close" aria-label="Close tour"><svg class="ph" width="18" height="18" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor"><path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/></svg></button>
    <div class="pip-title" role="heading" aria-level="2"></div>
    <div class="pip-text"></div>
    <div class="pip-actions"><span class="pip-progress"></span>
    <button type="button" class="pip-back">Back</button>
    <button type="button" class="pip-next"></button></div>`
  const [exit, back, next] = box.querySelectorAll('button')
  const title = box.querySelector('.pip-title')
  const progress = box.querySelector('.pip-progress')
  exit.setAttribute('aria-label', labels.close || 'Close tour')
  back.textContent = labels.back || 'Back'
  let index
  exit.onclick = close
  back.onclick = () => go(index - 1)
  next.onclick = () => go(index + 1)
  function update(i) {
    index = i
    box.querySelector('.pip-title').textContent = steps[i].title
    box.querySelector('.pip-text').textContent = steps[i].text
    back.hidden = i === 0
    next.textContent = i === steps.length - 1 ? labels.done || 'Done' : labels.next || 'Next'
    progress.textContent = steps.length > 1 ? (labels.progress || 'Step {current} of {total}')
      .replaceAll('{current}', i+1).replaceAll('{total}', steps.length) : ''
  }
  return {box, title, update}
}

function progress(key, value) {
  if (!key) return
  const id = 'pipstep:' + key
  try {
    if (value === undefined) return localStorage.getItem(id)
    if (value === null) localStorage.removeItem(id)
    else localStorage.setItem(id, String(value))
  } catch { /* Storage is optional, including in private browsing. */ }
}

function resetProgress(key) { progress(key, null) }

let active
function start(steps, {
  onStart, onStep, onEnd, overlay = true, labels = {}, placement = 'auto',
  waitFor = 0, progressKey
} = {}) {
  const sides = ['below','above','right','left']
  if (placement !== 'auto' && !sides.includes(placement)) throw new TypeError('Invalid placement.')
  if (!Number.isFinite(waitFor) || waitFor < 0 || waitFor > 2147483647) throw new TypeError('Invalid waitFor timeout.')
  if (progressKey !== undefined && (typeof progressKey !== 'string' || !progressKey.trim())) throw new TypeError('Invalid progressKey.')
  if (!labels || typeof labels !== 'object' || Object.values(labels).some(s => typeof s !== 'string' || !s.trim())) throw new TypeError('Invalid labels.')
  for (const cb of [onStart,onStep,onEnd]) {
    if (cb !== undefined && typeof cb !== 'function') throw new TypeError('Invalid callback.')
  }
  if (typeof overlay !== 'boolean' && !(Number.isFinite(overlay) && overlay >= 0 && overlay <= 1)) {
    throw new TypeError('overlay must be true, false or a number from 0 to 1.')
  }
  const issues = validate(steps, {checkTargets:false})
  if (issues.length) throw new TypeError(issues.join('\n'))
  if (typeof document === 'undefined') throw new Error('Call start() in the browser after mounting.')
  const saved = progress(progressKey)
  if (saved === 'done') {
    onEnd?.('skipped')
    const noop = () => {}
    return {close:noop,next:noop,back:noop}
  }
  active?.close()
  const layer = document.createElement('dialog')
  layer.className = 'pip-layer'
  const spot = document.createElement('div')
  spot.className = 'pip-spot'
  if (!overlay) {
    spot.style.boxShadow = 'none'
    spot.style.outline = '2px solid var(--pip-accent, #191a1c)'
  } else if (typeof overlay === 'number') {
    spot.style.setProperty('--pip-overlay', `rgb(15 18 25 / ${overlay})`)
  }
  const view = card(steps, go, close, labels)
  const {box} = view
  let title = view.title
  const previous = document.activeElement
  layer.append(spot, box)
  document.body.append(layer)
  layer.setAttribute('aria-label', steps.length > 1 ? labels.tour || 'Guided tour' : labels.hint || 'Hint')
  title.tabIndex = -1
  title.autofocus = true
  title.setAttribute('aria-describedby', 'pip-description')
  box.querySelector('.pip-progress').setAttribute('aria-hidden', 'true')
  box.querySelector('.pip-text').id = 'pip-description'
  let index, target, frame, last, timer, ended = false, started = false
  function escape(event) {
    if (!layer.open && event.key === 'Escape') close()
  }
  document.addEventListener('keydown', escape)

  const api = {close, next: () => go(index+1), back: () => go(index-1)}
  active = api
  function finish(reason) {
    if (ended) return
    ended = true
    active = null
    document.removeEventListener('keydown', escape)
    clearTimeout(timer)
    if (reason === 'completed') progress(progressKey, 'done')
    cancelAnimationFrame(frame)
    layer.close()
    layer.remove()
    if (started) previous?.focus?.()
    if (started && previous && previous !== document.body) previous.scrollIntoView?.({block:"nearest",behavior:"instant"})
    onEnd?.(reason)
  }
  function close() { finish('dismissed') }
  // Layout shifts and CSS transforms can move a target without resizing it.
  function position() {
    if (ended) return
    if (!rendered(target)) return finish('missing')
    frame = requestAnimationFrame(position)
    const r = target.getBoundingClientRect()
    const w = layer.clientWidth, h = layer.clientHeight
    const bounds = [r.left,r.top,r.width,r.height,w,h,box.offsetWidth,box.scrollHeight]
    if (last && bounds.every((v,i) => v === last[i])) return
    last = bounds
    const clamp = (v, max) => Math.max(12, Math.min(v, max - 12))
    const x = r.left + r.width/2
    Object.assign(spot.style, {left:r.left-5+'px', top:r.top-5+'px',
      width:r.width+10+'px', height:r.height+10+'px'})
    const width = box.offsetWidth
    const height = Math.max(box.scrollHeight, box.offsetHeight)
    const cy = r.top + r.height/2
    const space = {below:h-r.bottom-height, above:r.top-height,
      right:w-r.right-width, left:r.left-width}
    const order = placement === 'auto' ? sides : [placement,...sides]
    const side = order.find(s => space[s] >= 32 && height <= h-24)
    const horizontal = side === 'left' || side === 'right'
    const left = clamp(side === 'left' ? r.left-width-20 :
      side === 'right' ? r.right+20 : x-width/2, w-width)
    box.dataset.side = side || 'none'
    const above = side === 'above' || (!side && space.above > space.below)
    const top = clamp(horizontal ? cy-height/2 : above ? r.top-height-20 : r.bottom+20, h-box.offsetHeight)
    box.style.left = left+'px'
    box.style.top = top+'px'
    box.style.setProperty('--pip-pointer', (horizontal ? cy-top : x-left)+'px')
  }
  function go(i) {
    if (ended || i < 0 || timer !== undefined) return
    if (i >= steps.length) return finish('completed')
    cancelAnimationFrame(frame)
    const t = steps[i].target
    function resolve() {
      if (ended) return
      let matches
      try { matches = typeof t === 'string' ? document.querySelectorAll(t) : [t] }
      catch { return finish('missing') }
      if (matches.length > 1) return finish('missing')
      if (!rendered(matches[0])) {
        if (!waitFor) return finish('missing')
        if (timer === undefined) {
          // Do not leave the previous highlight over a changing page.
          if (layer.open) layer.close()
          timer = setTimeout(() => finish('missing'), waitFor)
        }
        frame = requestAnimationFrame(resolve)
        return
      }
      clearTimeout(timer)
      timer = undefined
      target = matches[0]
      show(i)
    }
    resolve()
  }
  function show(i) {
    index = i
    view.update(i)
    const counter = box.querySelector('.pip-progress').textContent
    title.setAttribute('aria-label', (counter ? counter+'. ' : '') + steps[i].title)
    // Replace the heading so keyboard navigation always produces a focus event.
    const heading = title.cloneNode(true)
    title.replaceWith(heading)
    title = heading
    if (!layer.open) layer.showModal()
    target.scrollIntoView({behavior:'instant', block:'nearest', inline:'nearest'})
    cancelAnimationFrame(frame)
    last = null
    box.scrollTop = 0
    position()
    heading.focus({preventScroll:true})
    progress(progressKey, index)
    const first = !started
    started = true
    try {
      if (first) onStart?.(i)
      if (!ended && index === i) onStep?.(i, steps[i])
    } catch (error) {
      close()
      throw error
    }
  }
  layer.oncancel = e => { e.preventDefault(); close() }
  layer.onclick = e => { if (e.target === layer) close() }
  layer.onkeydown = e => {
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing) return
    if (['ArrowRight','ArrowLeft'].includes(e.key)) {
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat) e.key === 'ArrowRight' ? api.next() : api.back()
    }
    if (e.key === 'Tab') {
      const buttons = [...box.querySelectorAll('button:not([hidden])')]
      const i = buttons.indexOf(document.activeElement)
      e.preventDefault()
      const j = i < 0 ? (e.shiftKey ? 0 : buttons.length-1) : (i+(e.shiftKey?-1:1)+buttons.length)%buttons.length
      buttons[j].focus()
    }
  }
  const resume = Number(saved)
  go(Number.isInteger(resume) && resume >= 0 && resume < steps.length ? resume : 0)
  return api
}

window.Pipstep = {start, validate, card, resetProgress}
})()
