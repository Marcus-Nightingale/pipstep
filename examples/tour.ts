import { start, validate, type Controller, type Step } from 'pipstep'
import 'pipstep/pipstep.css'

const steps: Step[] = [
  { target: '#title', title: 'Name the idea',
    text: 'Give your idea a short name.' },
  { target: '#notes', title: 'Add details',
    text: 'Keep your next steps here.' }
]

export function showTour(): Controller {
  const issues = validate(steps)
  if (issues.length) throw new Error(issues.join('\n'))
  return start(steps)
}

document.querySelector('#help')?.addEventListener('click', showTour)
