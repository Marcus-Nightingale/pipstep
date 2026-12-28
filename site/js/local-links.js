// GitHub Pages resolves extensionless links. Local files need the suffix.
if (location.protocol === 'file:') {
  for (const link of document.links) {
    if (/^(docs|playground)([?#]|$)/.test(link.getAttribute('href'))) {
      link.pathname += '.html'
    }
  }
}
