import type { AndroidAgent } from '@midscene/android';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Reads the currently logged-in phone number from the app's Me tab.
 * Returns digits-only form (e.g., 08xxxxxxxxxx) when possible.
 */
export async function getLoggedInPhoneNumber(agent: AndroidAgent): Promise<string | undefined> {
  try {
    await agent.aiAction('Open the "Me" tab in the bottom navigation bar.');
    await sleep(300);
    const hasPhone = await agent.aiBoolean('boolean, Is a phone number shown near the top of the Me tab?');
    if (!hasPhone) return undefined;

    const result = await agent.aiQuery(
      'Extract the visible user phone number. Reply strictly as JSON: {"phone":"<digits only starting with 08 if present>"}'
    );
    if (!result) return undefined;
    try {
      const parsed = JSON.parse(String(result));
      const raw = String(parsed.phone || '').replace(/\D+/g, '');
      return raw ? raw : undefined;
    } catch {
      // best-effort: strip non-digits
      const raw = String(result).replace(/\D+/g, '');
      return raw || undefined;
    }
  } catch {
    return undefined;
  }
}

/**
 * Waits until the Me tab shows a phone number and returns it.
 * Polls the UI periodically up to `timeoutMs`.
 */
export async function waitForLoggedInPhoneNumber(
  agent: AndroidAgent,
  opts: { timeoutMs?: number; pollMs?: number } = {}
): Promise<string> {
  const timeoutMs = opts.timeoutMs ?? 45_000;
  const pollMs = opts.pollMs ?? 1000;
  const start = Date.now();

  // Ensure we are on Me tab before starting
  try { await agent.aiAction('Open the "Me" tab in the bottom navigation bar.'); } catch {}

  while (Date.now() - start < timeoutMs) {
    const phone = await getLoggedInPhoneNumber(agent);
    if (phone) return phone;

    // Retry: re-open Me, small delay
    try { await agent.aiAction('Open the "Me" tab in the bottom navigation bar.'); } catch {}
    await sleep(pollMs);
  }
  throw new Error('Timed out waiting for logged-in phone number to appear on Me tab');
}
