# Synthetic Values

[![npm version](https://img.shields.io/npm/v/signalk-synthetic-values.svg)](https://www.npmjs.com/package/signalk-synthetic-values)
[![npm downloads](https://img.shields.io/npm/dm/signalk-synthetic-values.svg)](https://www.npmjs.com/package/signalk-synthetic-values)
[![CI](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/ci.yml/badge.svg)](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/ci.yml)
[![Plugin CI](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/plugin-ci.yml/badge.svg)](https://github.com/NearlCrews/signalk-synthetic-values/actions/workflows/plugin-ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/LICENSE)
[![node](https://img.shields.io/badge/node-%3E%3D20.18-brightgreen.svg)](https://nodejs.org)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/nearlcrews)

Combine readings from multiple GPS receivers, depth sounders, compasses,
or motion sensors into one additional [Signal K](https://signalk.org/)
source. Compare the result with each original reading in the Data Browser.

> You choose which paths to combine. The plugin leaves source priorities
> unchanged. Check the results and confidence notifications before giving
> a combined reading priority over a primary sensor.

## What's new in 0.8.0

- **Check your server before upgrading.** Version 0.8.0 needs Signal K
  2.28.0 to receive every sensor on a path. Stay on 0.7.1 on older servers.
- **Count independent readings.** Two gateways carrying the same sensor count
  once. A rejected spike no longer makes an old reading appear fresh.
- **Review notification filters.** Suppressed output and disagreement
  use `warn`. Degraded readings and lost sources use `alert`.

[Release notes for 0.8.0](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/CHANGELOG.md#v080) · [Full changelog](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/CHANGELOG.md)

## Features

- Discover paths with multiple sources and select which sensors to combine.
- Combine numbers, bearings, positions, and attitude. Bearings wrap correctly
  across north, and positions can retain altitude.
- Adjust the method, minimum source count, and rejection thresholds per path.
- See visual confidence warnings when readings disagree or go stale.

## Screenshots

| Detected paths | Tuning | Data Browser |
| :---: | :---: | :---: |
| ![Paths and available sensors in the configuration panel](assets/screenshots/01-config-panel.png) | ![Combination method and thresholds for one path](assets/screenshots/03-tune.png) | ![Raw and synthetic readings side by side](assets/screenshots/04-data-browser.png) |

## Requirements

- The plugin needs Signal K 2.28.0 or newer.
- Node.js 20.18+ and two sensors publishing to the same path.
- The panel uses `signalk-nearlcrews-ui` 0.15.0 and requires Chromium or
  Edge 124+, Firefox 146+, or Safari 17.5+.

## Installation

In the Signal K admin UI, open the **App Store**, search for **Synthetic Values**,
and install the plugin. Restart Signal K if prompted.

To install with npm, run these commands and restart Signal K.

```bash
cd ~/.signalk
npm install signalk-synthetic-values
```

## Quick start

1. In the Signal K plugin settings, enable **Synthetic Values** and save.
2. Select **Combine** beside one recommended path. Open **Tune** to check
   the sensors and minimum source count.
3. In the Data Browser, compare `signalk-synthetic-values` with the original
   sources. Check what happens when a source stops reporting.
4. If you want the combined reading first, review the group and fallback
   settings under **Data** → **Priorities**.

## Documentation

- [Configuration and notifications](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/docs/configuration.md)
- [Source priorities](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/docs/configuration.md#source-priorities)
- [Development](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/docs/development.md)

## License

[Apache-2.0](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/LICENSE) · [Third-party notices](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/THIRD_PARTY_NOTICES.md)

## Support

[Report a bug](https://github.com/NearlCrews/signalk-synthetic-values/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/NearlCrews/signalk-synthetic-values/issues/new?template=feature_request.yml) · [Security policy](https://github.com/NearlCrews/signalk-synthetic-values/blob/main/.github/SECURITY.md)
