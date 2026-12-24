import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { createRoot } from 'react-dom/client';
import { createHostShareScope, loadPanelRemote } from 'signalk-nearlcrews-ui/host-harness';
import { NON_NUMERIC_ADVISORY } from '../../src/combinability.js';
import {
  DEFAULT_EMIT_INTERVAL_MS,
  DEFAULT_MAX_SOURCES_PER_PATH,
  DEFAULT_MIN_SOURCES,
  DEFAULT_STALENESS_MS,
  PLUGIN_ID,
} from '../../src/config.js';
import type { DetectedRow } from '../../src/detected.js';

declare const __REMOTE_URL__: string;

interface PanelConfiguration {
  defaultStalenessTimeoutMs: number;
  defaultEmitMinIntervalMs: number;
  defaultMinSources: number;
  maxSourcesPerPath: number;
  paths: Array<Record<string, unknown> & { path: string }>;
  futureFixtureSetting?: { enabled: boolean };
}

const parameters = new URLSearchParams(window.location.search);
const unconfigured = parameters.has('unconfigured');
const failFirstSave = parameters.has('save-failure');
// Detection keeps failing while this is set, which is the only way to render
// the panel's detection error banner and its Retry control. Without a mode
// that produces it, that control never appears in any browser check.
const failDetection = parameters.has('detected-failure');
if (parameters.has('unsupported-css-scope')) {
  Object.defineProperty(window, 'CSSScopeRule', {
    configurable: true,
    value: undefined,
  });
}

// Typed as the route's own row, so a field the route gains cannot be missing here.
const detectedPayload: { paths: DetectedRow[] } = {
  paths: [
    {
      path: 'navigation.speedOverGround',
      sources: ['gps.1', 'gps.2'],
      // gps.2 is listed by discovery but is no longer fresh to the combiner,
      // which is the case the row has to keep visually distinct.
      freshSources: ['gps.1'],
      kind: 'scalar',
      optedIn: true,
      combinable: true,
      recommended: true,
      duplicateGroups: [],
    },
    {
      path: 'navigation.headingTrue',
      sources: ['compass.1', 'compass.2', 'compass.rebroadcast'],
      freshSources: [],
      kind: 'angular',
      optedIn: false,
      combinable: true,
      recommended: true,
      duplicateGroups: [['compass.1', 'compass.rebroadcast']],
    },
    {
      // Four sources so the row exercises the chip overflow disclosure.
      path: 'navigation.position',
      sources: ['gps.1', 'gps.2', 'gps.3', 'gps.4'],
      freshSources: [],
      kind: 'position',
      optedIn: false,
      combinable: true,
      recommended: true,
      duplicateGroups: [],
    },
    {
      path: 'navigation.gnss.satellites',
      sources: ['gps.1', 'gps.2'],
      freshSources: [],
      kind: 'scalar',
      optedIn: false,
      combinable: true,
      recommended: false,
      duplicateGroups: [],
      advisory: 'GNSS fix metadata. Averaging it across receivers is not meaningful.',
    },
    {
      path: 'vessel.name',
      sources: ['ais.1', 'ais.2'],
      freshSources: [],
      kind: 'other',
      optedIn: false,
      combinable: false,
      recommended: false,
      duplicateGroups: [],
      advisory: NON_NUMERIC_ADVISORY,
    },
  ],
};

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

window.fetch = async (input): Promise<Response> => {
  const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(rawUrl, window.location.origin);
  if (url.pathname.endsWith('/detected')) {
    const requestCount = Number(document.body.dataset.detectedRequestCount ?? 0) + 1;
    document.body.dataset.detectedRequestCount = String(requestCount);
    if (failDetection) return jsonResponse({ error: 'Fixture detection failed' }, 500);
    return jsonResponse(detectedPayload);
  }
  return jsonResponse({ error: `Unhandled fixture request: ${url.pathname}` }, 404);
};

try {
  const container = await loadPanelRemote({
    packageName: PLUGIN_ID,
    type: 'module',
    url: __REMOTE_URL__,
  });
  await container.init(createHostShareScope(React, ReactDOM));
  const factory = await container.get('./PluginConfigurationPanel');
  if (!factory) throw new Error('Remote did not expose ./PluginConfigurationPanel.');
  const Panel = factory().default;
  const rootElement = document.querySelector('#root');
  if (!(rootElement instanceof HTMLElement)) throw new Error('Fixture root is missing.');

  const initialConfiguration: PanelConfiguration = {
    defaultStalenessTimeoutMs: DEFAULT_STALENESS_MS,
    defaultEmitMinIntervalMs: DEFAULT_EMIT_INTERVAL_MS,
    defaultMinSources: DEFAULT_MIN_SOURCES,
    maxSourcesPerPath: DEFAULT_MAX_SOURCES_PER_PATH,
    paths: [{ path: 'navigation.speedOverGround' }],
    futureFixtureSetting: { enabled: true },
  };

  function HostFixture(): React.ReactElement {
    const [configuration, setConfiguration] = React.useState<PanelConfiguration | undefined>(
      unconfigured ? undefined : initialConfiguration
    );
    const saveAttempts = React.useRef(0);

    const save = (nextConfiguration: unknown): void => {
      saveAttempts.current += 1;
      document.body.dataset.saveAttemptCount = String(saveAttempts.current);
      if (failFirstSave && saveAttempts.current === 1) {
        throw new Error('Fixture save failed');
      }
      document.body.dataset.saveCount = String(Number(document.body.dataset.saveCount ?? 0) + 1);
      document.body.dataset.savedConfiguration = JSON.stringify(nextConfiguration);
      setConfiguration(nextConfiguration as PanelConfiguration);
    };

    return <Panel configuration={configuration} save={save} />;
  }

  createRoot(rootElement).render(
    <React.StrictMode>
      <HostFixture />
    </React.StrictMode>
  );
  document.body.dataset.fixtureReady = 'true';
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const errorElement = document.querySelector<HTMLElement>('#fixture-error');
  if (errorElement) {
    errorElement.hidden = false;
    errorElement.textContent = message;
  }
  document.body.dataset.fixtureReady = 'false';
}
