import type { Clock } from './clock';
import type { SampleValue } from './metrics';

export interface EmitApp {
  handleMessage(id: string, delta: unknown): void;
}

/**
 * Signal K notification states this plugin uses, in the order the
 * specification ranks them. `normal` clears a previous one, `alert` says the
 * plugin is degraded but still producing, and `warn`, the higher of the two,
 * says the published value cannot be trusted. `alarm` and `emergency` are
 * deliberately never used: a data-quality problem is not a vessel emergency,
 * and taking the top of the scale for one would train an operator to ignore it.
 */
export type NotificationState = 'normal' | 'alert' | 'warn';

// Notification delivery per state. A warning is worth showing on a chartplotter;
// an alert stays discoverable in the notifications tree without interrupting.
// `sound` is never requested, so this plugin cannot make the boat beep.
const METHODS: Record<NotificationState, string[]> = {
  normal: [],
  alert: [],
  warn: ['visual'],
};

export class Emitter {
  private lastEmit = new Map<string, number>();
  private lastNotification = new Map<string, { state: NotificationState; message: string }>();

  constructor(
    private app: EmitApp,
    private pluginId: string,
    private clock: Clock
  ) {}

  due(path: string, minIntervalMs: number, now = this.clock.now()): boolean {
    const last = this.lastEmit.get(path);
    return last === undefined || now - last >= minIntervalMs;
  }

  emit(path: string, value: SampleValue, now = this.clock.now()): void {
    this.app.handleMessage(this.pluginId, {
      updates: [
        {
          $source: this.pluginId,
          values: [{ path, value }],
        },
      ],
    });
    // Recorded only after the send, so a failed one remains immediately retryable.
    this.lastEmit.set(path, now);
  }

  /**
   * Publish `notifications.<path>` describing the confidence in the synthetic
   * value, so a consumer that only reads the value has somewhere to learn that
   * the sources disagree or that a sensor has been rejected. Repeats are
   * suppressed: only a change of state or message reaches the bus, and a
   * `normal` that was never preceded by anything is not sent at all.
   */
  notify(path: string, state: NotificationState, message: string): void {
    const previous = this.lastNotification.get(path);
    if (previous === undefined && state === 'normal') return;
    if (previous?.state === state && previous.message === message) return;
    this.app.handleMessage(this.pluginId, {
      updates: [
        {
          $source: this.pluginId,
          values: [
            {
              path: `notifications.${path}`,
              value: { state, method: METHODS[state], message },
            },
          ],
        },
      ],
    });
    this.lastNotification.set(path, { state, message });
  }

  /**
   * Clear every notification still standing. A stopped plugin publishes nothing
   * further, so whatever it leaves behind stays on the bus until the server
   * restarts.
   */
  clearNotifications(message: string, onError?: (error: unknown) => void): void {
    for (const [path, { state }] of this.lastNotification) {
      if (state === 'normal') continue;
      try {
        this.notify(path, 'normal', message);
      } catch (error) {
        if (!onError) throw error;
        onError(error);
      }
    }
  }

  reset(): void {
    this.lastEmit.clear();
    this.lastNotification.clear();
  }
}
