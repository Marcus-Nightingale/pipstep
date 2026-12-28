export interface Step {
  /** CSS selector or mounted control in the current document. */
  target: string | Element
  title: string
  text: string
}
export type EndReason = 'completed' | 'dismissed' | 'missing' | 'skipped'
export type Placement = 'auto' | 'above' | 'below' | 'left' | 'right'
export interface Labels {
  next?: string
  back?: string
  done?: string
  close?: string
  hint?: string
  tour?: string
  /** Use {current} and {total} for step numbers. */
  progress?: string
}
export interface Options {
  placement?: Placement
  labels?: Labels
  /** Milliseconds to wait for each target. Defaults to 0. */
  waitFor?: number
  /** Opt in to saving progress on this origin. */
  progressKey?: string
  onStart?: (index: number) => void
  onStep?: (index: number, step: Step) => void
  /** true uses --pip-overlay (default), false shows an outline, 0–1 sets darkness. */
  overlay?: boolean | number
  onEnd?: (reason: EndReason) => void
}
export interface Controller { next(): void; back(): void; close(): void }
/** Check structure and, by default, current DOM targets. Returns [] on success. */
export function validate(steps: unknown, options?: { checkTargets?: boolean }): string[]
/** Launch after mounting. One step creates a hint. */
export function start(steps: readonly Step[], options?: Options): Controller
/** Clear the saved step or completion flag for this tour. */
export function resetProgress(key: string): void
