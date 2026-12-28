# Pipstep

Pipstep adds keyboard-friendly product tours and single-step hints to websites with no runtime dependencies.

**[Live demo](https://mnightingale.dev/pipstep/) · [Playground](https://mnightingale.dev/pipstep/playground) · [Documentation](https://mnightingale.dev/pipstep/docs)**

Try the reading list tour in the demo, or select a step in the code to see what it highlights. In the playground you can write tips, preview a theme and copy the code for your own site.

## Install with npm

```sh
npm install pipstep
```

[View Pipstep on npm](https://www.npmjs.com/package/pipstep) · [Bun, pnpm and Yarn instructions](https://mnightingale.dev/pipstep/docs#modules)

## Add a tour

In a project that supports CSS imports, run this after your controls mount. Replace the selectors with IDs from your page.

```js
import { start } from 'pipstep'
import 'pipstep/pipstep.css'

document.querySelector('#help').onclick = () => {
  start([
    { target: '#create', title: 'Create a project', text: 'Start here.' },
    { target: '#files', title: 'Browse files', text: 'Find your work here.' }
  ])
}
```

### Plain HTML

[Download the starter](https://github.com/Marcus-Nightingale/pipstep/releases/download/v0.1.1/pipstep-starter.zip) and open `start.html` to run it locally. You can also use the [onboarding skill](./skills/pipstep-onboarding/SKILL.md) with a coding agent.

[Verify a download](https://mnightingale.dev/pipstep/docs#files) or compare its SHA-256 digest against [SHA256SUMS](https://github.com/Marcus-Nightingale/pipstep/releases/download/v0.1.1/SHA256SUMS). For example, run `shasum -a 256 pipstep-starter.zip` on macOS.

Copy pipstep.css and pipstep.js into your project. Load the stylesheet in the head and the script after your controls.

```html
<link rel="stylesheet" href="pipstep.css">
<button id="help">Show me around</button>
<button id="create">New project</button>
<button id="files">Files</button>
<script src="pipstep.js"></script>
<script>
  document.querySelector('#help').onclick = () => {
    Pipstep.start([
      { target: '#create', title: 'Create a project', text: 'Start here.' },
      { target: '#files', title: 'Browse files', text: 'Find your work here.' }
    ], { onEnd: reason => console.log(reason) })
  }
</script>
```

Each target is a CSS selector or a rendered element. Titles and descriptions are plain text. Start after the targets have mounted. A new tour closes the previous one. The returned controller has next(), back() and close(). The optional onEnd callback receives completed, dismissed or missing (an unavailable target ends the tour).

The native modal dialog blocks interaction with the underlying page. Use Left and Right to navigate, Tab to move between buttons and Escape or an outside click to dismiss. The spotlight follows scrolling and resizing. For best results use small, stationary targets and short descriptions. When space runs out the card can cover the target.

## Dim the page

The tour darkens the page around the current target by default. Try **Dim page** in the [playground](https://mnightingale.dev/pipstep/playground).

```js
Pipstep.start(steps, { overlay: 0.65 })
```

Use `true` for the theme color (42% by default), a number from 0 to 1 for darkness, or `false` or 0 for an outline alone. Background controls stay inert in each mode.

## Theme

Set variables on the root since the dialog attaches directly to the body. The overlay inherits your font. Change just the properties you need.

```css
:root {
  --pip-accent: #245ee8;
  --pip-on-accent: white;
  --pip-radius: 12px;
  --pip-width: 310px;
  --pip-bg: white;
  --pip-ink: #191a1c;
  --pip-muted: #60636b;
  --pip-overlay: rgb(15 18 25 / .42);
  --pip-highlight: 10px;
  --pip-shadow: 0 8px 30px #0002;
}
```

Use --pip-font for a different typeface. For more control style .pip-card, .pip-title, .pip-text, .pip-progress, .pip-back, .pip-next and .pip-close in your own CSS. Check text contrast when choosing colors.

## Accessibility checks

Start the tour from a focusable button. Each step focuses a heading with the step number and title. Its accessible description contains the tip. Tab moves from the heading to Next or Done, Shift+Tab to Close. The dialog keeps background controls inert. A single step uses the same API and omits the counter.

Name the highlighted feature in the tip. Someone using a screen reader may have no access to the underlying control while the dialog is open. Avoid asking people to interact with the highlighted control until they dismiss the tour.

Before shipping your theme, try keyboard-only navigation, long text at 200% zoom, forced colors and reduced motion. Check announcements and focus return with VoiceOver or NVDA. Keep the exit button visible and provide a way to reopen the tour.

## Use with a coding agent

Download [the portable skill](https://github.com/Marcus-Nightingale/pipstep/releases/download/v0.1.1/pipstep-onboarding.zip) and unzip it. Keep SKILL.md, assets/ and scripts/ together. Choose the path supported by your agent.

- **Native skill support** — install the folder in the agent’s supported skill location and ask it to use Pipstep onboarding.
- **Project access** — put the extracted folder in the workspace and paste [the agent prompt](./site/prompt.txt). No skill loader is needed.
- **Chat or read-only access** — share the prompt, relevant UI code and Pipstep files. Request a patch. A screenshot is enough for draft copy and suggested targets. Real selector checks require the mounted app.

The optional Node checker validates JSON structure. The browser library handles live target checks. No model-specific command, SDK or server is required.

## Coding agents and generated tours

[Compact integration guide](./llms.txt) · [JSON Schema](./src/tour.schema.json) · [Example tour](./examples/example.json) · [Types](./src/pipstep.d.ts)

Use **Copy AI prompt** in the playground after picking a theme. Give your coding assistant the source folder and the prompt. No model, network request or API key is needed at runtime.

For offline use, install the extracted library with `npm install ./path/to/pipstep`. The module can be imported during server rendering. Invoke start only after the browser mounts the controls.

```js
import { start, validate } from 'pipstep'
import 'pipstep/pipstep.css'

export function showHelp(steps) {
  const issues = validate(steps)
  if (issues.length) throw new Error(issues.join('\n'))
  return start(steps)
}
```

The JSON format is an array. Each object must contain exactly three nonblank strings named target, title and text. Use the schema for structured output. In JavaScript a target may also be an Element. For untrusted input, restrict targets to an approved list and review the copy. Validation checks structure and DOM matches, not the meaning or trustworthiness of a tip.

Call `Pipstep.validate(steps)` in the browser for a list of errors. It checks each selector for syntax and a single rendered match without opening a tour. It does not detect occlusion. Before mounting or in Node, use `validate(steps, {checkTargets:false})` for structure only. The start function throws TypeError for invalid structure. It resolves selectors at each step and uses the first match, so run the stricter validator first.

## Development

Use Node 24, npm 11 and Python 3. Install the test tools with `npm ci`.
The library has no runtime dependencies.

| Directory | Contents |
| --- | --- |
| `src/` | Library, stylesheet, types and JSON schema |
| `site/` | Site scripts, styles, branding and prompt |
| `examples/` | Starter page and example steps |
| `skills/` | Portable onboarding skill |
| `scripts/` | Browser build and release packaging |
| `tests/` | Unit, browser and distribution checks |

The three HTML entry points stay at the root for GitHub Pages.

Edit `src/pipstep.mjs` and run `npm run build` to regenerate the classic script.
Run `npm test` for Node tests. Run `npx playwright install chromium --only-shell`
once, then `npm run test:browser` for browser checks.

### Releases

1. Bump the package version and update versioned release links in the README, site and llms.txt.
2. Run `npm run release:build` to refresh the bundled skill, generate assets in `dist/` and update the docs checker.
3. Run `python3 tests/release.py` and both test suites. Commit the source and generated docs together.
4. Draft a GitHub Release tagged `v<version>` at that commit. Attach the three ZIPs, package tarball, runtime files, llms.txt and SHA256SUMS from `dist/` before publishing.
5. Publishing a stable release runs [Publish to npm](https://github.com/Marcus-Nightingale/pipstep/actions/workflows/publish.yml). The workflow checks the tag, verifies the release files and runs the tests. Only then does it publish the verified tarball to npm using OIDC. Prereleases skip publishing. A manual run verifies an existing release without publishing it.

Keep published versions immutable. To check an existing release, run the workflow manually with its tag. Rebuilding from a newer commit can change the package contents and hashes.

## License

Pipstep by Marcus Nightingale is distributed under the [MIT license](./LICENSE). The [Phosphor icons](https://github.com/phosphor-icons/core) are covered by their own [MIT notice](./THIRD_PARTY_NOTICES).
