// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { createElement, createRef, type ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RawPathConfig } from '../../src/config.js';
import {
  DetectedPathList,
  type DetectedPathListProps,
} from '../../src/configpanel/components/DetectedPathList.js';
import type { DetectedRow } from '../../src/configpanel/hooks/useDetected.js';
import { detectedRow, inShell } from './helpers.js';

// The list announces through the shell's live regions, and the panel root holds
// one stable heading ref, so every case mounts it the same way.
const headingRef = createRef<HTMLHeadingElement>();

type ListProps = Omit<DetectedPathListProps, 'headingRef' | 'pollingSince'> &
  Partial<Pick<DetectedPathListProps, 'headingRef' | 'pollingSince'>>;

// Polling has been running since the epoch unless a case says otherwise.
function list(props: ListProps): ReactElement {
  return inShell(createElement(DetectedPathList, { headingRef, pollingSince: 0, ...props }));
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const scalRow = detectedRow({
  path: 'navigation.speedOverGround',
  sources: ['gps.1', 'gps.2'],
  kind: 'scalar',
  optedIn: false,
});

const angRow = detectedRow({
  path: 'navigation.headingTrue',
  sources: ['compass.1', 'compass.2', 'compass.3'],
  kind: 'angular',
  optedIn: true,
});

const posRow = detectedRow({
  path: 'navigation.position',
  sources: ['gps.1', 'gps.2', 'gps.3', 'gps.4'],
  kind: 'position',
  optedIn: false,
});

const otherRow = detectedRow({
  path: 'vessel.name',
  sources: ['ais.0', 'ais.1'],
  kind: 'other',
  optedIn: false,
});

const explicitlyNonCombinableRow = detectedRow({
  path: 'navigation.gnss.methodQuality',
  sources: ['gps.1', 'gps.2'],
  kind: 'scalar',
  optedIn: false,
  combinable: false,
  advisory: 'This value cannot be combined.',
});

// Combinable by type (scalar) but flagged not recommended by the server: GNSS
// fix metadata. It belongs in the not-recommended group, not "Combine all".
const gnssRow = detectedRow({
  path: 'navigation.gnss.satellites',
  sources: ['gps.1', 'gps.2'],
  kind: 'scalar',
  optedIn: false,
  combinable: true,
  recommended: false,
  advisory: 'GNSS fix metadata. Averaging it across receivers is not meaningful.',
});

function emptyMap(): Map<string, RawPathConfig> {
  return new Map();
}

function mapOf(...paths: string[]): Map<string, RawPathConfig> {
  return new Map(paths.map((p) => [p, { path: p }]));
}

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------

describe('DetectedPathList: empty state', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders the first-run explanatory copy', () => {
    render(
      list({
        detected: [],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    expect(screen.getByText(/checking for multi-source paths/i)).toBeInTheDocument();
    expect(screen.getByText(/leave your instruments running/i)).toBeInTheDocument();
  });

  it('offers a refresh in the empty state once the first poll has landed', () => {
    render(
      list({
        detected: [],
        configByPath: new Map(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: 1000,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    expect(screen.getByText(/no duplicate paths detected yet/i)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /refresh/i }).length).toBeGreaterThanOrEqual(2);
  });

  it('renders the Refresh button in the empty state', () => {
    render(
      list({
        detected: [],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    expect(screen.getByRole('button', { name: /refresh/i })).toBeInTheDocument();
  });

  it('keeps a configured path visible while it has no detected sources', () => {
    render(
      list({
        detected: [],
        configByPath: mapOf('navigation.offlinePath'),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    expect(screen.getByText('navigation.offlinePath')).toBeInTheDocument();
    expect(screen.getByText(/waiting for live sources/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /remove/i })).toBeInTheDocument();
    expect(screen.queryByText(/no duplicate paths detected yet/i)).not.toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Loading state
// ---------------------------------------------------------------------------

describe('DetectedPathList: loading state', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders a busy refresh control while loading and blocks activation', () => {
    const onRefresh = vi.fn().mockResolvedValue(true);
    render(
      list({
        detected: [],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: true,
        error: null,
        onRefresh,
      })
    );
    const refresh = screen.getByRole('button', {
      name: /refresh detected paths/i,
    });
    expect(refresh).toHaveAttribute('aria-busy', 'true');
    expect(refresh).toHaveAttribute('aria-disabled', 'true');
    expect(refresh).toHaveAccessibleDescription('Checking');
    fireEvent.click(refresh);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Error state
// ---------------------------------------------------------------------------

describe('DetectedPathList: error state', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders a danger banner with the error message', () => {
    render(
      list({
        detected: [],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: 'network error',
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    expect(screen.getByText(/network error/i)).toBeInTheDocument();
  });

  it('renders a Retry button that calls onRefresh', () => {
    const onRefresh = vi.fn().mockResolvedValue(true);
    render(
      list({
        detected: [],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: 'network error',
        onRefresh,
      })
    );
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    fireEvent.click(retryBtn);
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it('never renders a silent empty list on error', () => {
    const { container } = render(
      list({
        detected: [],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: 'timeout',
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    // The "no duplicate paths detected yet" empty-state copy must NOT appear when
    // there is an error. An error banner must be present instead.
    expect(container.textContent).not.toMatch(/no duplicate paths detected yet/i);
    expect(screen.getByText(/timeout/i)).toBeInTheDocument();
  });

  it('keeps the retained list mounted below the error banner', () => {
    // useDetected preserves the previous rows on a failed poll; a transient
    // blip must not unmount them (losing open disclosures and focus).
    render(
      list({
        detected: [scalRow, angRow],
        configByPath: mapOf(angRow.path),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: 1000,
        loading: false,
        error: 'network error',
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    expect(screen.getByText(/network error/i)).toBeInTheDocument();
    expect(screen.getByText(scalRow.path)).toBeInTheDocument();
    expect(screen.getByText(angRow.path)).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

describe('DetectedPathList: sort order', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('shows not-yet-combined combinable rows first, by source count descending', () => {
    // posRow has 4 sources, scalRow has 2 sources; both not combined.
    // angRow is combined (in configByPath).
    const rows = [angRow, scalRow, posRow, otherRow];
    // Each row renders the path in a monospace span with title=path.
    const { container: sortContainer } = render(
      list({
        detected: rows,
        configByPath: mapOf(angRow.path),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    const pathLabels = Array.from(sortContainer.querySelectorAll('[data-detected-path-row]'))
      .map((el) => (el as HTMLElement).querySelector('code')?.textContent)
      .filter(Boolean) as string[];
    // Not-yet-combined combinable rows should come first in order: posRow (4 src), scalRow (2 src)
    expect(pathLabels.indexOf(posRow.path)).toBeLessThan(pathLabels.indexOf(scalRow.path));
    // posRow and scalRow should both be before angRow (combined)
    expect(pathLabels.indexOf(posRow.path)).toBeLessThan(pathLabels.indexOf(angRow.path));
    expect(pathLabels.indexOf(scalRow.path)).toBeLessThan(pathLabels.indexOf(angRow.path));
  });

  it('places not-recommended rows under a collapsed disclosure group', () => {
    const rows = [scalRow, otherRow];
    render(
      list({
        detected: rows,
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    const disclosure = screen.getByRole('button', {
      name: /detected but not recommended/i,
    });
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  });

  it('groups a recommended:false GNSS path under not-recommended and out of Combine all', () => {
    const onAddAll = vi.fn();
    render(
      list({
        detected: [scalRow, gnssRow],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll,
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    // Only the one recommended row counts toward "Combine all".
    expect(screen.getByRole('button', { name: /combine all \(1\)/i })).toBeInTheDocument();
    // The GNSS metadata row is under the not-recommended disclosure.
    expect(screen.getByText(/detected but not recommended \(1\)/i)).toBeInTheDocument();
  });

  it('groups a combinable:false scalar path under not-recommended and out of Combine all', () => {
    render(
      list({
        detected: [scalRow, explicitlyNonCombinableRow],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );

    expect(screen.getByRole('button', { name: /combine all \(1\)/i })).toBeInTheDocument();
    expect(screen.getByText(/detected but not recommended \(1\)/i)).toBeInTheDocument();
  });

  it('combined rows appear after not-yet-combined combinable rows', () => {
    const rows = [scalRow, angRow]; // angRow is in configByPath (combined)
    const { container: combinedContainer } = render(
      list({
        detected: rows,
        configByPath: mapOf(angRow.path),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    const pathLabels = Array.from(combinedContainer.querySelectorAll('[data-detected-path-row]'))
      .map((el) => (el as HTMLElement).querySelector('code')?.textContent)
      .filter(Boolean) as string[];
    // scalRow (not combined) must come before angRow (combined)
    expect(pathLabels.indexOf(scalRow.path)).toBeLessThan(pathLabels.indexOf(angRow.path));
  });
});

// ---------------------------------------------------------------------------
// Combine all
// ---------------------------------------------------------------------------

describe('DetectedPathList: Combine all', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('shows "Combine all" when there are combinable, not-yet-configured rows', () => {
    render(
      list({
        detected: [scalRow, posRow],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    expect(screen.getByRole('button', { name: /combine all/i })).toBeInTheDocument();
  });

  it('"Combine all" shows a count confirmation with the correct number', () => {
    render(
      list({
        detected: [scalRow, posRow, angRow], // angRow already in configByPath
        configByPath: mapOf(angRow.path),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    const btn = screen.getByRole('button', { name: /combine all/i });
    fireEvent.click(btn);
    // After click, a confirmation showing "2" (scalRow and posRow) should appear.
    expect(screen.getByText(/combine all 2 detected paths\?/i)).toBeInTheDocument();
  });

  it('"Combine all" calls onAddAll with only combinable, not-yet-configured rows', () => {
    const onAddAll = vi.fn();
    render(
      list({
        detected: [scalRow, posRow, angRow, otherRow],
        configByPath: mapOf(angRow.path),
        onAdd: vi.fn(),
        onAddAll,
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    // Click "Combine all" to get to the confirmation.
    fireEvent.click(screen.getByRole('button', { name: /combine all/i }));
    // Click the confirm button.
    fireEvent.click(screen.getByRole('button', { name: 'Combine 2 paths' }));
    // onAddAll should be called with exactly scalRow and posRow (not angRow, not otherRow).
    expect(onAddAll).toHaveBeenCalledOnce();
    const calledWith: DetectedRow[] = onAddAll.mock.calls[0][0] as DetectedRow[];
    const calledPaths = calledWith.map((r) => r.path).sort();
    expect(calledPaths).toEqual([posRow.path, scalRow.path].sort());
  });

  it('Cancel dismisses the confirmation without calling onAddAll', () => {
    const onAddAll = vi.fn();
    render(
      list({
        detected: [scalRow, posRow],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll,
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    const requestButton = screen.getByRole('button', { name: /combine all/i });
    requestButton.focus();
    fireEvent.click(requestButton);
    expect(requestButton).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));
    expect(onAddAll).not.toHaveBeenCalled();
    expect(requestButton).toHaveFocus();
    expect(requestButton).not.toHaveAttribute('aria-disabled');
  });

  it('"Combine all" is absent or disabled when all combinable rows are already configured', () => {
    render(
      list({
        detected: [scalRow, angRow],
        configByPath: mapOf(scalRow.path, angRow.path),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    const btn = screen.queryByRole('button', { name: /combine all/i });
    // Either absent or disabled.
    if (btn !== null) {
      expect(btn).toBeDisabled();
    } else {
      expect(btn).toBeNull();
    }
  });
});

// ---------------------------------------------------------------------------
// optedIn consistency rule
// ---------------------------------------------------------------------------

describe('DetectedPathList: optedIn consistency', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('treats a row as opted-in when its path is in configByPath, regardless of row.optedIn', () => {
    // scalRow has optedIn: false, but we put it in configByPath.
    // The list should render it as combined (Remove button, no primary Combine button for that path).
    render(
      list({
        detected: [scalRow],
        configByPath: mapOf(scalRow.path),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: null,
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(true),
      })
    );
    // Should see Remove button (opted-in state) not a Combine button for this path.
    expect(screen.getByRole('button', { name: /remove/i })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// Live region
// ---------------------------------------------------------------------------

describe('DetectedPathList: live region', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('renders a role="status" live region and updates its text when detected count changes', async () => {
    const props = {
      detected: [scalRow],
      configByPath: emptyMap(),
      onAdd: vi.fn(),
      onAddAll: vi.fn(),
      onRemove: vi.fn(),
      onUpdate: vi.fn(),
      lastChecked: Date.now(),
      loading: false,
      error: null,
      onRefresh: vi.fn().mockResolvedValue(true),
    };

    const { rerender } = render(list(props));

    // The role="status" live region must exist from the first render.
    expect(screen.getByRole('status')).toBeInTheDocument();

    // Re-render with two detected rows so the count changes from 1 to 2.
    rerender(
      list({
        ...props,
        detected: [scalRow, angRow],
      })
    );

    // The shell's region holds its first message for one beat after mount.
    const region = screen.getByRole('status');
    await vi.waitFor(() => expect(region.textContent).toMatch(/2 paths? detected/i));
  });

  it('announces a completed manual refresh even when the list is unchanged', async () => {
    const onRefresh = vi.fn().mockResolvedValue(true);
    render(
      list({
        detected: [scalRow],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: Date.now(),
        loading: false,
        error: null,
        onRefresh,
      })
    );

    fireEvent.click(screen.getByRole('button', { name: /refresh detected paths/i }));

    expect(onRefresh).toHaveBeenCalledOnce();
    expect(await screen.findByText(/detected paths refreshed/i)).toBeInTheDocument();
  });

  it('does not announce success after a failed manual refresh', async () => {
    render(
      list({
        detected: [scalRow],
        configByPath: emptyMap(),
        onAdd: vi.fn(),
        onAddAll: vi.fn(),
        onRemove: vi.fn(),
        onUpdate: vi.fn(),
        lastChecked: Date.now(),
        loading: false,
        error: null,
        onRefresh: vi.fn().mockResolvedValue(false),
      })
    );

    fireEvent.click(screen.getByRole('button', { name: /refresh detected paths/i }));
    await Promise.resolve();

    expect(screen.getByRole('status')).toHaveTextContent('');
  });
});

// PriorityBanner tests live in presentational.test.ts with the other
// presentational components.

// ---------------------------------------------------------------------------
// Focus and announcements
// ---------------------------------------------------------------------------

describe('DetectedPathList: nothing leaves focus on the document body', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const props = (overrides: Partial<Parameters<typeof DetectedPathList>[0]>) => ({
    detected: [scalRow],
    configByPath: new Map<string, RawPathConfig>(),
    onAdd: vi.fn(),
    onAddAll: vi.fn(),
    onRemove: vi.fn(),
    onUpdate: vi.fn(),
    lastChecked: 1000,
    loading: false,
    error: null,
    onRefresh: vi.fn().mockResolvedValue(true),
    ...overrides,
  });

  it('moves focus to the section heading when a successful Retry unmounts the banner', async () => {
    const onRefresh = vi.fn().mockResolvedValue(true);
    const { rerender } = render(list(props({ error: 'network error', onRefresh })));
    const retry = screen.getByRole('button', { name: /retry/i });
    retry.focus();
    fireEvent.click(retry);
    await vi.waitFor(() => expect(onRefresh).toHaveBeenCalled());
    // The successful refresh clears the error, which unmounts the banner and
    // the button that was focused.
    rerender(list(props({ error: null, onRefresh })));
    await vi.waitFor(() => {
      expect(document.activeElement).not.toBe(document.body);
    });
    // The shell's regions hold their first message for a beat after mounting,
    // which a fast runner reaches before the hold ends.
    expect(await screen.findByText(/detected paths loaded/i)).toBeInTheDocument();
  });

  it('leaves focus alone on an ordinary refresh, which unmounts nothing', async () => {
    const onRefresh = vi.fn().mockResolvedValue(true);
    render(list(props({ onRefresh })));
    const refresh = screen.getByRole('button', { name: /refresh detected paths/i });
    refresh.focus();
    fireEvent.click(refresh);
    await vi.waitFor(() => expect(screen.getByText(/detected paths refreshed/i)).toBeVisible());
    expect(document.activeElement).toBe(refresh);
  });

  it('announces the path when a row is combined or removed', async () => {
    const onAdd = vi.fn();
    const onRemove = vi.fn();
    const { rerender } = render(list(props({ onAdd, onRemove })));
    fireEvent.click(screen.getByRole('button', { name: `Combine ${scalRow.path}` }));
    expect(onAdd).toHaveBeenCalledWith(scalRow.path);
    expect(await screen.findByText(`Combining ${scalRow.path}.`)).toBeInTheDocument();

    rerender(
      list(
        props({
          onAdd,
          onRemove,
          configByPath: new Map<string, RawPathConfig>([[scalRow.path, { path: scalRow.path }]]),
        })
      )
    );
    fireEvent.click(screen.getByRole('button', { name: `Remove ${scalRow.path}` }));
    expect(onRemove).toHaveBeenCalledWith(scalRow.path);
    expect(await screen.findByText(`Removed ${scalRow.path}.`)).toBeInTheDocument();
  });
});

describe('DetectedPathList: the freshness note', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const base = {
    detected: [scalRow],
    configByPath: new Map<string, RawPathConfig>(),
    onAdd: vi.fn(),
    onAddAll: vi.fn(),
    onRemove: vi.fn(),
    onUpdate: vi.fn(),
    loading: false,
    error: null,
    onRefresh: vi.fn().mockResolvedValue(true),
  };

  it('warns when the list has not been checked for three polls while polling', () => {
    render(list({ ...base, lastChecked: Date.now() - 60_000, pollingSince: Date.now() - 120_000 }));
    expect(screen.getByText(/out of date/i)).toBeInTheDocument();
  });

  it('does not warn while polling is paused for a hidden tab', () => {
    render(list({ ...base, lastChecked: Date.now() - 60_000, pollingSince: null }));
    expect(screen.queryByText(/out of date/i)).toBeNull();
    // The age still reads true; only the warning waits for polling to resume.
    expect(document.body.textContent).toContain('Checked ');
  });

  it('does not warn just after polling resumes, before the first check lands', () => {
    render(list({ ...base, lastChecked: Date.now() - 60_000, pollingSince: Date.now() }));
    expect(screen.queryByText(/out of date/i)).toBeNull();
  });
});
