// Apply the saved preference before the first paint, even on a deep link.
(() => {
  const root = document.documentElement
  const system = matchMedia('(prefers-color-scheme: dark)')
  const motion = matchMedia('(prefers-reduced-motion: no-preference)')
  const key = 'pipstep-theme'
  let choice
  try { choice = localStorage.getItem(key) } catch { /* Storage may be disabled. */ }

  function apply() {
    const dark = choice === 'dark' || (choice !== 'light' && system.matches)
    root.dataset.theme = dark ? 'dark' : 'light'
    const toggle = document.querySelector('.theme-switch')
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(dark))
      toggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode'
    }
  }
  apply()
  system.addEventListener('change', apply)
  addEventListener('storage', event => {
    if (event.key === key || event.key === null) {
      choice = event.newValue
      apply()
    }
  })

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.theme-switch')
    const top = document.querySelector('.back-top')
    apply()
    toggle.hidden = false
    toggle.onclick = () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark'
      apply()
      try { localStorage.setItem(key, choice) } catch { /* Keep this page usable. */ }
    }

    function updateTop() {
      top.hidden = scrollY < Math.min(460, innerHeight * .65)
    }
    addEventListener('scroll', updateTop, {passive:true})
    addEventListener('resize', updateTop)
    updateTop()
    top.onclick = () => {
      document.querySelector('header .brand').focus({preventScroll:true})
      if (location.hash) history.replaceState(history.state, '', location.href.split('#')[0])
      scrollTo({top:0, behavior:motion.matches ? 'smooth' : 'instant'})
    }

    if (motion.matches && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          entry.target.classList.add('arrive')
          observer.unobserve(entry.target)
        }
      })
      document.querySelectorAll('.setup h2, .layout section h2').forEach(title => observer.observe(title))
    }
  })
})()
