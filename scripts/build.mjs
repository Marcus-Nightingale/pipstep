import {readFileSync, writeFileSync} from 'node:fs'
const source = readFileSync(new URL('../src/pipstep.mjs', import.meta.url), 'utf8')
const output = `// Generated from pipstep.mjs by node scripts/build.mjs
;(() => {
'use strict'
${source.replace(/^export function /gm, 'function ')}
window.Pipstep = {start, validate, card, resetProgress}
})()
`
const file = new URL('../src/pipstep.js', import.meta.url)
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== output) throw Error('Run node scripts/build.mjs to refresh pipstep.js')
} else writeFileSync(file, output)
