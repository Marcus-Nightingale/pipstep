import {readFile} from 'node:fs/promises'
import {validate} from '../assets/pipstep.mjs'
try {
  if(process.argv.length !== 3) throw Error('Usage: node check.mjs path/to/steps.json')
  const steps = JSON.parse(await readFile(process.argv[2], 'utf8'))
  const errors = validate(steps, {checkTargets:false})
  if(errors.length) throw Error(errors.join('\n'))
  console.log(`Valid structure for ${steps.length} step(s). Run validate(steps) in the mounted app to verify targets.`)
} catch(error) {
  console.error(error.message)
  process.exitCode = 1
}
