# Development

Local development, build, testing, and integration checks for `signalk-synthetic-values`. For installation and usage, see [README.md](../README.md).

## Toolchain

- **Runtime floor:** Node.js 20.18 or newer (`@signalk/server-api` 2.28 or newer).
- **Development toolchain:** Node.js `^22.22.2 || ^24.15.0 || ^26.0.0` and npm 12.2.3 (`.node-version` selects Node 22.23.1).
- **Compiler and types:** TypeScript 7 with `@signalk/server-api` 2.38 and current `@types/node` for development. The runtime compiler uses the `@runtime-types/node` alias for Node 20 compatibility.

## Common scripts

```bash
git clone https://github.com/NearlCrews/signalk-synthetic-values.git
cd signalk-synthetic-values
npm ci                       # install locked dependencies
npm run build                # build and verify dist/ and the panel remote
npm test                     # Vitest suite, single run
npm run test:browser         # Chromium production-remote tests
npm run test:browser:cross   # Chromium, Firefox, WebKit, and mobile Chromium
npm run type-check           # runtime, tests, panel, and browser-fixture type checks
npm run lint                 # Biome, Markdown, and spelling checks
npm run lint:fix             # lint and auto-fix
npm run ci:workflows         # check workflow pins, triggers, audits, and browser installs
npm run knip                 # dead files, exports, and dependencies
npm run package:check        # inspect packed files, notices, and README link targets
npm run audit:runtime        # audit production dependencies
npm run audit:full           # audit the complete dependency tree
npm run screenshots          # refresh configuration-panel screenshots
npm run verify:commit        # lint, workflow contracts, and dead code
npm run verify               # complete non-browser validation
npm run verify:browser       # verify plus the browser matrix
npm run verify:release       # verify:browser plus the full dependency audit
npm run hooks                # enable repository Git hooks in this clone
```

## Git hooks

`npm run hooks` points Git at `.githooks`:

- **Pre-commit:** runs `npm run verify:commit`.
- **Pre-push:** runs `npm run verify`.

Hooks are opt-in and are not installed automatically during `npm ci`.

## Browser tests

Install Playwright browser engines once before running browser suites:

```bash
npx --no-install playwright install chromium firefox webkit
```

## Signal K server integration check

`npm run test:integration` verifies that a running Signal K server loads and enables the plugin, serves `/api/detected` and the configuration remote, and mounts the production panel in Signal K Admin. CI runs it against Signal K 2.28.0 and the latest release.

To run it against a local test server (install Playwright Chromium or pass `SIGNALK_BROWSER_CHANNEL=chrome`):

```bash
SIGNALK_URL=http://127.0.0.1:3000 \
SIGNALK_AUTHORIZATION='Bearer <token>' \
npm run test:integration
```

Run `npm run verify:release` before preparing a release. See [CONTRIBUTING.md](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/.github/CONTRIBUTING.md) for the pull request process.
