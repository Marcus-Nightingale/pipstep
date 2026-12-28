// Share arrow-key navigation and panel visibility across the docs and playground.
function setupTabs(list, onSelect) {
  const tabs = [...list.querySelectorAll('[role=tab]')]
  function select(tab, user = false) {
    for (const item of tabs) {
      const active = item === tab
      item.tabIndex = active ? 0 : -1
      item.setAttribute('aria-selected', active)
      document.getElementById(item.getAttribute('aria-controls')).hidden = !active
    }
    onSelect(tab, user)
  }
  tabs.forEach((tab, index) => {
    tab.onclick = () => select(tab, true)
    tab.onkeydown = event => {
      const keys = {ArrowRight:index+1, ArrowLeft:index-1, Home:0, End:tabs.length-1}
      if (!Object.hasOwn(keys, event.key)) return
      event.preventDefault()
      const next = tabs[(keys[event.key]+tabs.length)%tabs.length]
      next.focus()
      select(next, true)
    }
  })
  return select
}
