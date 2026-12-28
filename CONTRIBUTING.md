# Developing Pipstep

For a suspected vulnerability, follow the [security policy](./SECURITY.md) and report it privately.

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
Run `npm test` for Node tests. Run `npx playwright install chromium firefox webkit --only-shell`
once, then `npm run test:browser` for browser, accessibility and bundle size checks. GitHub Actions runs a separate Safari smoke test on macOS.

## Releases

1. Bump the package version and update versioned release links in the README, site and llms.txt.
2. Run `npm run release:build` to refresh the bundled skill, generate assets in `dist/` and update the docs checker.
3. Run `python3 tests/release.py` and both test suites. Commit the source and generated docs together.
4. Draft a GitHub Release tagged `v<version>` at that commit. Attach the three ZIPs, package tarball, runtime files, llms.txt and SHA256SUMS from `dist/` before publishing.
5. Publishing a stable release runs [Publish to npm](https://github.com/Marcus-Nightingale/pipstep/actions/workflows/publish.yml). The workflow checks the tag, verifies the release files and runs the tests. Only then does it publish the verified tarball to npm using OIDC. Prereleases skip publishing. A manual run verifies an existing release without publishing it.

Keep published versions immutable. To check an existing release, run the workflow manually with its tag. Rebuilding from a newer commit can change the package contents and hashes.
