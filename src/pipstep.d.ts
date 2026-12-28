export interface Step {
  /** CSS selector or mounted control in the current document. */
  target: string | Element
  title: string
  text: string
}
export type EndReason = 'completed' | 'dismissed' | 'missing'
export interface Options {
  /** true uses --pip-overlay (default), false shows an outline, 0–1 sets darkness. */
  overlay?: boolean | number
  onEnd?: (reason: EndReason) => void
}
export interface Controller { next(): void; back(): void; close(): void }
/** Check structure and, by default, current DOM targets. Returns [] on success. */
export function validate(steps: unknown, options?: { checkTargets?: boolean }): string[]
/** Launch after mounting. One step creates a hint. */
export function start(steps: readonly Step[], options?: Options): Controller
