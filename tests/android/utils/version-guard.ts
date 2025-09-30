import type { AndroidAgent } from '@midscene/android';
import { execSync } from 'node:child_process';

/**
 * Dismisses the version update modal if it is visible by tapping the
 * "Don't Remind Me" button (or localized equivalents). Falls back to closing
 * with the X icon if the specific button is not available.
 * Safe to call repeatedly; returns true if it acted.
 */
export const dismissVersionUpdateIfPresent = async (agent: AndroidAgent): Promise<boolean> => {
  try {
    const visible = await agent.aiBoolean(
      'boolean, Is there a version update modal on screen with a big blue "Update Now" button and a secondary option like "Don\'t Remind Me" or its localized equivalent?'
    );
    if (!visible) return false;

    // Try to hit the exact "Don't Remind Me" (multi-language) button.
    const tryLabels = [
      "Don't Remind Me",
      'Don\u2019t Remind Me', // curly apostrophe variant
      'Do not remind',
      'Do not remind me',
      '不再提醒',
      '以后不再提醒',
      'Jangan Ingatkan Lagi',
      'Jangan ingatkan',
      'Tidak usah diingatkan',
    ];

    for (const label of tryLabels) {
      try {
        await agent.aiAction(
          `On the version update popup, tap the secondary button labeled "${label}" if visible.`
        );
        const stillThere = await agent.aiBoolean(
          'boolean, Is the version update modal still visible?'
        );
        if (!stillThere) return true;
      } catch {}
    }

    // Fallback: tap the X close icon in the top-right, if present.
    try {
      await agent.aiAction('Tap the X close icon on the update modal to dismiss it.');
      const stillThere = await agent.aiBoolean('boolean, Is the version update modal still visible?');
      if (!stillThere) return true;
    } catch {}

    return false;
  } catch {
    return false;
  }
};

export interface VersionWatcherOptions {
  intervalMs?: number; // how often to poll for the modal
}

/**
 * Starts a background watcher that periodically attempts to dismiss the
 * version update modal by choosing "Don't Remind Me". Returns a stop function.
 *
 * Notes:
 * - Uses best-effort AI actions; keep interval conservative to avoid clashing
 *   with foreground steps.
 */
export const startVersionUpdateWatcher = (
  agent: AndroidAgent,
  opts: VersionWatcherOptions = {}
) => {
  const intervalMs = opts.intervalMs ?? 2000;
  let stopped = false;
  let running = false;
  const tid = setInterval(async () => {
    if (stopped || running) return;
    try {
      running = true;
      await dismissVersionUpdateIfPresent(agent);
    } finally {
      running = false;
    }
  }, intervalMs);

  return async () => {
    stopped = true;
    clearInterval(tid);
    // Final best-effort sweep on stop
    try { await dismissVersionUpdateIfPresent(agent); } catch {}
  };
};

/**
 * Helper to run a block with the version update watcher enabled.
 */
export const withVersionUpdateGuard = async <T>(
  agent: AndroidAgent,
  fn: () => Promise<T>,
  opts?: VersionWatcherOptions
): Promise<T> => {
  const stop = startVersionUpdateWatcher(agent, opts);
  try {
    return await fn();
  } finally {
    await stop();
  }
};

