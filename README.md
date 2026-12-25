# Synthetic Values

[![npm version](https://img.shields.io/npm/v/signalk-synthetic-values.svg)](https://www.npmjs.com/package/signalk-synthetic-values)
[![npm downloads](https://img.shields.io/npm/dm/signalk-synthetic-values.svg)](https://www.npmjs.com/package/signalk-synthetic-values)
[![CI](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/ci.yml/badge.svg)](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/ci.yml)
[![Signal K Plugin CI](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/plugin-ci.yml/badge.svg)](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/plugin-ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20.18-brightgreen.svg)](https://nodejs.org)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/nearlcrews)

A [Signal K](https://signalk.org) plugin that combines redundant sensors feeding the same path (multiple GPS receivers, depth sounders, compasses, or motion sensors) into a single robust reading, published as an additional source so you can compare it with the original readings.

> Synthetic Values is opt-in per path and does not replace your primary sensors or change Signal K source priorities automatically. Review combined values and confidence notifications before ranking the synthetic source first.

## What's new in 0.8.0

**Check your server before upgrading.** Synthetic Values now needs Signal K 2.28.0 or newer to receive every sensor on a path, even when the server prefers one source. If you use an older server, stay on 0.7.1.

- A rejected spike no longer keeps an old reading fresh. Two gateways carrying the same sensor count once when checking whether enough sources remain.
- A combined position retains altitude when available. The panel keeps the last detected paths visible if a refresh times out.
- Confidence notifications now use `warn` for suppressed output and breaches of `disagreeThreshold`, and `alert` for degraded readings or lost sources. Check any filters that depend on those states.

See the [0.8.0 changelog](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/CHANGELOG.md#v080) and the [full release history](https://github.com/NearlCrews/signalk-synthetic-values/releases).

## Features

- **Four value kinds.** Combines scalar values, full-circle angular bearings without 0/360-degree wrap artifacts, antimeridian-safe positions (preserving altitude), and axis-by-axis `navigation.attitude` objects.
- **Robust statistics and outlier rejection.** Defaults to median (circular medoid for angles and longitude), with trimmed mean and mean options, scaled-MAD rejection at 4+ sources, and absolute `rejectThreshold` ceilings at any source count.
- **Non-destructive extra source.** Publishes alongside raw sensors under `signalk-synthetic-values` so every original sensor remains visible and selectable.
- **Duplicate-feed deduplication.** Collapses identical changing feeds and matching 16-hex NMEA 2000 CAN Names to one vote before combining.
- **Staleness and availability sweeps.** Drops stale sources cleanly and updates status within one second when all sources go quiet without repeating old values.
- **Visual-only confidence notifications.** Flags divergence, disagreement, rejected sensors, slew limiting, and single-source fallbacks under `notifications.<path>` without audible alarms.
- **Accessible configuration panel.** Discovers multi-source paths live, supports Combine, Combine all, Remove, and per-path Tune controls, and offers `Match Admin`, `Match device`, Light, Dark, and Night themes.

## Screenshots

![Synthetic Values inside the current Signal K Admin plugin configuration screen](assets/screenshots/00-admin-hero.png)

## Requirements

- The plugin needs Signal K 2.28.0 or newer.
- Node.js 20.18 or newer at runtime.
- Custom panel built on `signalk-nearlcrews-ui` 0.15.0, requiring a browser with native CSS `@scope`: Chromium or Edge 124+, Firefox 146+, or Safari 17.5+.

## Installation

Install from the Signal K admin UI under **Apps and Plugins, then Store**, or from npm:

```bash
cd ~/.signalk
npm install signalk-synthetic-values
```

For source builds, Git hooks, and integration tests, see the [development guide](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/docs/development.md).

## Quick start

1. Open **Apps and Plugins, then Configuration**, select **Synthetic Values**, and press **Save** to enable detection.
2. In the detected multi-source paths list, click **Combine** on any path you want to fuse (or **Combine all** for recommended paths).
3. Use **Tune** on a combined row to adjust method, minimum sources, included/excluded sources, or advanced thresholds.

### Make the synthetic source win

Signal K ranks sources by group, with the first source winning while it publishes:

1. Open the Signal K admin UI and navigate to **Data, then Priorities**.
2. In each priority group that contains **signalk-synthetic-values**, drag it to the first position.
3. Review the lower-ranked raw sources' **Fallback after** values so backups take over after your preferred silence window.
4. Add a path-level override only when one path needs a different order from the rest of its group.
5. Save.

See the [configuration guide](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/docs/configuration.md) for panel polling, JSON-only global and per-path options, split detection, confidence notifications, duplicate feeds, and status messages.

## Documentation

- [Configuration guide](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/docs/configuration.md)
- [Development guide](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/docs/development.md)
- [Changelog](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/CHANGELOG.md)
- [Contributing](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/.github/CONTRIBUTING.md)
- [Security policy](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/.github/SECURITY.md)

## License

Apache-2.0: see the [license](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/LICENSE) for the full text. Bundled panel dependency attributions are listed in [third-party notices](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/THIRD_PARTY_NOTICES.md).

## Support

Written and maintained by [Nearl Crews](https://github.com/NearlCrews). Thanks to the [Signal K Project](https://signalk.org/) for the open marine data standard. Pairs well with [`signalk-nmea2000-emitter-cannon`](https://github.com/NearlCrews/signalk-nmea2000-emitter-cannon).

Find this plugin useful? You can support its continued development by [buying me a coffee](https://www.buymeacoffee.com/nearlcrews).

- [Report a bug](https://github.com/NearlCrews/signalk-synthetic-values/issues/new?template=bug_report.yml)
- [Request a feature](https://github.com/NearlCrews/signalk-synthetic-values/issues/new?template=feature_request.yml)
- [Security issues](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/.github/SECURITY.md)
