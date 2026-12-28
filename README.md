# Pipstep

Add a keyboard-friendly product tour or a single hint to a web app. Pipstep highlights existing controls, displays your tips and returns focus when the tour ends. It uses plain JavaScript and CSS, includes TypeScript declarations and has no runtime dependencies.

[Live demo](https://mnightingale.dev/pipstep/) · [Playground](https://mnightingale.dev/pipstep/playground) · [Documentation](https://mnightingale.dev/pipstep/docs) · [GitHub](https://github.com/Marcus-Nightingale/pipstep)

## Install with npm

```sh
npm install pipstep
```

Other package managers work too. Use `bun add pipstep`, `pnpm add pipstep` or `yarn add pipstep`.

## Add a tour

This example uses a bundler that supports CSS imports. Add a launch button and give each tour target a unique `data-pipstep` attribute.

```html
<button type="button" id="help">Show me around</button>
<button type="button" data-pipstep="create">New project</button>
<button type="button" data-pipstep="files">Files</button>
```

Run this in your app once the controls are mounted.

```js
import { start, validate } from 'pipstep'
import 'pipstep/pipstep.css'

const steps = [
  { target: '[data-pipstep="create"]', title: 'New project', text: 'Start a project from a template or a blank page.' },
  { target: '[data-pipstep="files"]', title: 'Files', text: 'Find your saved projects here.' }
]

document.querySelector('#help').addEventListener('click', () => {
  const issues = validate(steps)
  if (issues.length) return console.warn(issues)
  start(steps, { overlay: 0.65 })
})
```

Use one step for a hint without a counter. Each step takes a CSS selector or mounted element as its target, plus a plain-text title and tip.

The playground and onboarding skill default to `data-pipstep`. A control with `data-pipstep="save"` uses the selector `[data-pipstep="save"]`. IDs (`#save`) and unique classes (`.save-action`) work too. Each selector must match exactly one element in the document, and that element must be visible. [Try the live validator](https://mnightingale.dev/pipstep/docs#steps).

### TypeScript

The npm package includes declarations for `Step`, `Options`, `Controller` and `EndReason`. [Start with tour.ts](https://mnightingale.dev/pipstep/docs#typescript) or [generate a typed tour in the playground](https://mnightingale.dev/pipstep/playground?format=ts#tour-builder).

### Plain HTML

[Download the starter](https://github.com/Marcus-Nightingale/pipstep/releases/download/v0.2.1/pipstep-starter.zip) and open `start.html` for a working example. To use it on your own page, copy `pipstep.css` and `pipstep.js` beside your HTML file.

```html
<link rel="stylesheet" href="pipstep.css">
<script src="pipstep.js"></script>
```

Use the same steps and click handler without the imports. Call `Pipstep.validate(steps)` and `Pipstep.start(steps)` through the browser global. [See the full HTML example](https://mnightingale.dev/pipstep/docs#html).

## Controls and lifecycle

- `validate(steps)` reports invalid steps and selectors that fail to match a single visible target. For structure checks outside a browser, use `validate(steps, { checkTargets: false })`.
- `start(steps, options)` returns a controller with `next()`, `back()` and `close()`. Call `close()` when your view unmounts. Starting another tour dismisses the previous one.
- Pass `onEnd` in the options to receive `completed`, `dismissed`, `missing` or `skipped`. A missing target ends the tour.
- The page dims around the target by default. Set `overlay` to a number from 0 to 1 to adjust the darkness, or use `false` for an outline only.

### Optional settings

| Option | Behaviour |
| --- | --- |
| `placement` | Prefer `above`, `below`, `left` or `right`. The default is `auto`. |
| `labels` | Translate next, back, done, close, tour, hint and progress. Use `{current}` and `{total}` in progress. |
| `waitFor` | Wait up to this many milliseconds per target. Defaults to zero. For delayed targets, validate structure only before launch. |
| `progressKey` | Resume at the last displayed step and skip completed tours. Import `resetProgress` and call it with the same key before a replay. |
| `onStart(index)`, `onStep(index, step)` | Receive the first displayed index and each visit, respectively. Indices start at zero. |

Progress saving is opt-in. Only the index or completion marker goes into localStorage. Use a distinct key for each tour version and account.

[Try the API](https://mnightingale.dev/pipstep/docs#api) · [React, Vue, Svelte and Next.js](https://mnightingale.dev/pipstep/docs#frameworks)

## Styling

The library starts with a neutral button and inherits your font. To use the orange accent from the [playground](https://mnightingale.dev/pipstep/playground), add these overrides after importing the stylesheet.

```css
:root {
  --pip-accent: #b94608;
  --pip-on-accent: white;
  --pip-radius: 12px;
}
```

Set theme variables on the document root because the dialog attaches to the body. [Explore all theme options](https://mnightingale.dev/pipstep/docs#theme).

## Accessibility

Start the tour from a focusable control. Each step focuses its heading and associates it with the tip. Use the arrow keys to navigate, Tab to move between controls and Escape to dismiss.

The dialog keeps the rest of the page inert, even with dimming off. Name each highlighted control in the tip and explain what it does. Save tasks that require interacting with the page for after the tour. [Accessibility checklist](https://mnightingale.dev/pipstep/docs#accessibility).

## Use with a coding agent

[Download the onboarding skill](https://github.com/Marcus-Nightingale/pipstep/releases/download/v0.2.1/pipstep-onboarding.zip) or share the [plain prompt](https://mnightingale.dev/pipstep/site/prompt.txt) with your agent. The [tour builder](https://mnightingale.dev/pipstep/playground#tour-builder) also generates code and prompts. Review the copy and test the selectors in your app before shipping.

[Integration guide](https://mnightingale.dev/pipstep/llms.txt) · [JSON Schema](https://mnightingale.dev/pipstep/src/tour.schema.json) · [Example tour](https://mnightingale.dev/pipstep/examples/example.json) · [Types](https://mnightingale.dev/pipstep/src/pipstep.d.ts)

## Downloads and development

[Verify a download](https://mnightingale.dev/pipstep/docs#files) in your browser or compare its SHA-256 digest with [SHA256SUMS](https://github.com/Marcus-Nightingale/pipstep/releases/download/v0.2.1/SHA256SUMS). See the [contributor guide](https://github.com/Marcus-Nightingale/pipstep/blob/main/CONTRIBUTING.md) for build, test and release instructions.

## License

Pipstep by Marcus Nightingale is distributed under the [MIT license](https://github.com/Marcus-Nightingale/pipstep/blob/main/LICENSE). [Phosphor Icons](https://github.com/phosphor-icons/core) are covered by their own [MIT notice](https://github.com/Marcus-Nightingale/pipstep/blob/main/THIRD_PARTY_NOTICES).

[Changelog](https://github.com/Marcus-Nightingale/pipstep/blob/main/CHANGELOG.md) · [Roadmap](https://github.com/Marcus-Nightingale/pipstep/blob/main/ROADMAP.md)
