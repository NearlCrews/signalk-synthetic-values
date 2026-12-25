# Configuration

Detailed reference for the Synthetic Values configuration panel, JSON-only options, notifications, duplicate-feed detection, and status messages. For installation and quick setup, see [README.md](../README.md).

## Configuration panel behavior

Once enabled under **Apps and Plugins, then Configuration**, the plugin replaces the default JSON form with a custom panel listing every Signal K path seen with two or more distinct sources. Each row displays the path name, source count, kind badge (`scalar`, `angular`, `attitude`, `position`, `other`, or `unknown`), and source chips.

- **Polling and freshness:** The section header reports when the list was last checked (for example, `Checked 5 seconds ago`). The panel polls `GET /plugins/signalk-synthetic-values/api/detected` every 10 seconds while the tab is visible, pauses while hidden, and warns after three consecutive missed polls. A request times out after eight seconds. The last successful list stays visible while the panel retries.
- **Discovery aging vs. staleness:** Sources that stop reporting age out of the detected list after one minute, whereas the combiner drops a source after its staleness timeout (default 1 second). Silent sources read `no data`, excluded sources read `excluded` immediately when unchecked (before save), and source counts show `2 of 3 sources live` when they differ. A configured row shows `no live sources` when all feeds stop, `too few sources` when too few independent readings remain, and `output suppressed` when the readings diverge.
- **Offline retention:** Configured paths remain visible while offline so they can still be tuned or removed. The per-source include/exclude checklist requires live sources and reappears once the path reports again.
- **Actions:** **Combine** queues a path with default settings; **Combine all** queues every recommended path after confirmation; **Remove** queues removal; **Tune** opens per-path settings (method, minimum sources, source checklist, and **Advanced** thresholds).
- **Save coalescing:** Edits coalesce for 300 ms and send the newest complete snapshot. Because Signal K Admin's panel callback only acknowledges that a save was requested, the save bar tracks `unsaved` until sent and then `requested`. **Save** flushes queued edits or retries failures; **Discard** reverts to the last requested snapshot. The browser warns before leaving with queued edits. Unknown top-level and per-path fields are preserved.
- **Detected but not recommended:** Unsupported shapes (text and arbitrary objects) and per-source GNSS/variation metadata (satellite count, DOP, differential age/reference, magnetic variation timestamp) are grouped separately and excluded from **Combine all**. Numeric metadata can still be combined manually.
- **Duplicate-feed badges and priority reminder:** Rows flag sources that share an NMEA 2000 device or change identically. Opted-in paths show a reminder linking to **Data, Priorities** and path-level overrides.

### Themes

The panel bundles `signalk-nearlcrews-ui` 0.15.0. **Match Admin** follows an explicit host theme and otherwise stays Light; **Match device** follows the operating-system preference. **Light**, **Dark**, and **Night** are direct choices shared across panels using the library. Night styles only the panel, not the surrounding Admin chrome.

## Source priorities

Only change priorities after checking the combined reading and its confidence
notifications against the raw sensors. Signal K uses the first source in a
group while it publishes.

1. Open **Data** → **Priorities** in Signal K Admin.
2. Move `signalk-synthetic-values` to the top of each group where you want
   the combined value to take priority.
3. Review **Fallback after** for the raw sources. Choose how long to wait
   before falling back if the combined output stops.
4. Add a path override when a single path needs a different order, then save.

## Global options

Top-level options live in `~/.signalk/plugin-config-data/signalk-synthetic-values.json`. The panel preserves valid values (and resets rejected out-of-range values to their default) but does not expose editors for them; edit the JSON file and restart Signal K to change them.

| Option | Default | Description |
| --- | --- | --- |
| `defaultStalenessTimeoutMs` | `1000` | Exclude a source once its last accepted reading reaches this age (ms). A rejected jump does not reset the timeout. Override per path with `stalenessTimeoutMs`. |
| `defaultEmitMinIntervalMs` | `1000` | Minimum interval (ms) between synthetic emits per path. Override per path with `emitMinIntervalMs`. |
| `defaultMinSources` | `2` | Minimum fresh sources required to emit. Set to `1` to pass through a single source. Override per path with `minSources`. |
| `maxSourcesPerPath` | `16` | Cap on tracked and detected sources per path (`1` to `64`). The panel's Minimum sources field enforces this ceiling. |
| `notifications` | `true` | Publish confidence notifications on `notifications.<path>` (visual only, never audible). Set `false` to disable. |

## Per-path options

The panel edits every option below except `outlierRejection`, `jumpRejection.persistSamples`, and `jumpRejection.persistMs`, which it preserves. Edit those three in `~/.signalk/plugin-config-data/signalk-synthetic-values.json` and restart Signal K. Clearing `jumpRejection.maxRate` disables jump rejection while keeping saved persist settings intact.

| Option | Default | Description |
| --- | --- | --- |
| `path` | required | Signal K path to combine. |
| `method` | `median` | Combining method: `median`, `trimmedMean`, or `mean`. Angular paths and position longitudes use the circular mean for `mean` and the circular medoid for `median` and `trimmedMean`. |
| `trimFraction` | `0.25` | Fraction in `[0, 0.5)` trimmed from each end under `trimmedMean` (`floor(N * trimFraction)`). Applies to scalars and position latitude/altitude only. |
| `outlierRejection` | `true` | Enable whole-source scaled-MAD outlier rejection (active when `N >= 4`). |
| `madThreshold` | `3` | Sigma-equivalent multiplier for scaled-MAD rejection (`> 0`). Zero rejects any spread; disable `outlierRejection` instead. |
| `rejectThreshold` | unset | Absolute rejection ceiling in kind units (meters for position, radians on worst axis for angular/attitude, value units for scalar). Applies regardless of `outlierRejection` and is the only rejection active for 2 or 3 sources. |
| `disagreeThreshold` | unset | Absolute spread threshold that flags sources as disagreeing while still emitting. Replaces the automatic split check below. |
| `angularSpreadThreshold` | `pi/2` | Maximum circular pairwise spread (rad) for angular and attitude paths before suppressing the synthetic value. Checked independently per attitude axis. |
| `angular` | `auto` | Override angular detection: `auto`, `yes`, or `no`. Both explicit overrides bypass path and metadata checks. |
| `includeSources` | unset | Allowlist of `sourceRef` values. Mutually exclusive with `excludeSources`. |
| `excludeSources` | unset | Denylist of `sourceRef` values. Mutually exclusive with `includeSources`. |
| `minSources` | global default | Per-path minimum fresh sources. |
| `stalenessTimeoutMs` | global default | Per-path staleness timeout (ms). |
| `emitMinIntervalMs` | global default | Per-path minimum emit interval (ms). |
| `jumpRejection` | unset | `{ maxRate, persistSamples, persistMs }` per-source spike rejection. Without `maxRate`, jump rejection is off. `persistSamples` counts arriving samples (default `3`); `persistMs` defaults to `5000`. |
| `slewLimit` | unset | Maximum output change per second in kind units. Bypassed once more than 10 s behind the combined value, and on shoaling depth paths (`belowKeel`, `belowTransducer`, `belowSurface`). |

## When no source is near the combined value

Scaled MAD requires four or more readings, so with three or more readings the plugin also runs a unit-free split check: if the nearest reading is farther than one quarter of the total spread from the combined value, the readings have split into groups and the published value sits in the gap. For example, sounders reading `2.0`, `2.1`, `30.0`, and `30.1` publish `16.05`, flag the path as disagreeing, and raise a notification. The value is still published because suppressing it requires a threshold in the path's own units.

- **Set `disagreeThreshold`** on paths whose sensors are legitimately mounted apart (such as bow and stern sounders). It replaces the automatic split check and escalates true breaches to `warn`.
- **Set `rejectThreshold`** to suppress rather than flag. It works below four sources, and once rejection leaves fewer than `minSources` agreeing readings, the path diverges and publishes nothing.

## Confidence notifications

The plugin publishes `notifications.<path>` alongside each combined path so chartplotters and dashboards can distinguish a clean consensus from a degraded one.

| State | When |
| --- | --- |
| `warn` | Sources diverge and nothing is emitted, or spread exceeds `disagreeThreshold`. |
| `alert` | No source is near the published value, outlier rejection dropped a sensor, only one source remains, slew limit is holding back output, or a combined path ran out of fresh sources. |
| `normal` | Combining normally (sent only to clear a previous notification). |

Following Signal K severity order, `warn` ranks above `alert`. `method` is `["visual"]` for `warn` and `[]` for `alert`, so the plugin never triggers audible alarms. `alarm` and `emergency` are never used. Set `notifications: false` to disable the channel entirely.

## Duplicate feeds

- **History matching:** Sources reporting identical changing values are grouped into one vote before combining, preventing a re-broadcasting gateway from outvoting an independent sensor.
- **16-hex CAN Name matching:** NMEA 2000 sources ending in the same 16 hex digits (for example, `canhat.c0788c00e7e04312` and `YDEN02.c0788c00e7e04312`) are grouped regardless of value, matching Signal K Server's source-priority rule. Shorter suffixes are left alone.
- **Signal K `.ccrp` GNSS offset:** In Signal K Server 2.31+ with GNSS antenna offset correction set to **both**, the server emits a `.ccrp` copy beside the raw fix. Because the copy is named by sensor label rather than source, the plugin cannot pair them automatically; the `navigation.position` row warns you to exclude either `.ccrp` or raw sources, or switch the server setting to **replace**.
- **NMEA 2000 PGN quantization echo:** Values quantized on a round trip over NMEA 2000 (for example, heading echoed back at PGN 127250's `0.0001 rad` resolution under a gateway source name) no longer match identically. Exclude the gateway source via `excludeSources` (or uncheck it in the panel), or avoid emitting the combined path back onto the bus for re-ingestion.

## Plugin status messages

The admin UI status line shows a single summary:

- **No multi-source paths detected yet (need 2+ sources on a path):** running, with no duplicate sources seen yet.
- **N multi-source paths detected. Add paths in the config panel to combine them:** duplicates found, none opted in.
- **Combining N of M paths:** M opted in, N currently emitting. Appends counts when needed: **waiting for sources**, **diverging**, **disagreeing**, **held back by the slew limit**, **on a single source**, and **with a rejected source**.

If a radian path cannot be classified automatically as bounded or full-circle, the status line prompts `Set angular wrapping on: <path>.` Set the path's `angular` option to `yes` or `no` to clear it. Enable the plugin's debug log for per-path state transition details.
