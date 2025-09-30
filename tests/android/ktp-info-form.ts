import type { AndroidAgent } from '@midscene/android';
import { AndroidAgent as Agent, AndroidDevice, getConnectedDevices } from '@midscene/android';
import { dismissVersionUpdateIfPresent } from './utils/version-guard';
import { loginIfNeeded } from './ec-app-flow';
import { randomIdNo } from './api/ktp';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function safeAction(agent: AndroidAgent, prompt: string) {
  try { return await agent.aiAction(prompt); }
  catch (e: any) {
    const msg = e?.message || String(e);
    if (/pngjs|image\/png|screenshot|Bitmap/i.test(msg)) {
      await sleep(300);
      try { return await agent.aiAction(prompt); } catch {}
      return;
    }
    throw e;
  }
}

async function safeBoolean(agent: AndroidAgent, question: string, fallback = false): Promise<boolean> {
  try { return await agent.aiBoolean(question); }
  catch (e: any) {
    const msg = e?.message || String(e);
    if (/pngjs|image\/png|screenshot|Bitmap/i.test(msg)) {
      await sleep(300);
      try { return await agent.aiBoolean(question); } catch {}
      return fallback;
    }
    return fallback;
  }
}

export async function fillKtpInfoForm(agent: AndroidAgent) {
  // Detect the form presence first
  const onInfo = await safeBoolean(
    agent,
    'boolean, Are we on the KTP information form with fields for Name, NIK/ID Number, Date of Birth, and Mother\'s maiden name?'
  );
  if (!onInfo) return false;

  const uiName = 'fund ' + 'User ' + Math.floor(Math.random() * 10000);
  const uiNik = randomIdNo();
  const uiMother = 'Suliyanti';

  await safeAction(agent, `Tap the Full Name field and input "${uiName}".`);
  await safeAction(agent, `Tap the NIK or ID Number field and input "${uiNik}".`);
  await safeAction(agent, 'Open the Date of Birth picker, set the date to 1 January 1995, and confirm the selection.');
  await safeAction(agent, `Tap the Mother\'s maiden name field and input "${uiMother}".`);
  await safeAction(agent, 'Tap the "Next Step" or "Lanjut" button to continue.');
  await safeAction(agent, 'If a confirmation dialog appears, tap "Confirm" or "OK" to proceed.');

  return true;
}

// Optional standalone runner: RUN_KTP_INFO=1 tsx tests/android/ktp-info-form.ts
if (process.env.RUN_KTP_INFO === '1') {
  (async () => {
    try {
      const devices = await getConnectedDevices();
      if (!devices || devices.length === 0) throw new Error('No Android devices found via ADB.');
      const device = new AndroidDevice(devices[0].udid);
      const agent = new Agent(device, {
        aiActionContext:
          'Allow/agree permission popups. Avoid back navigation. Prefer tapping close (X) on modals.',
      });
      await device.connect();
      try { await loginIfNeeded(agent as unknown as AndroidAgent); } catch {}
      await dismissVersionUpdateIfPresent(agent as unknown as AndroidAgent);

      // Try to land on the KTP info page from Home
      try { await safeAction(agent as unknown as AndroidAgent, 'Go to Home tab in bottom navigation.'); } catch {}
      try { await safeAction(agent as unknown as AndroidAgent, 'Tap the large green "Cek Limit" or "Check Limit" button.'); } catch {}
      await dismissVersionUpdateIfPresent(agent as unknown as AndroidAgent);

      const ok = await fillKtpInfoForm(agent as unknown as AndroidAgent);
      console.log(ok ? '✅ KTP info form filled successfully' : 'ℹ️ KTP info form not detected');
    } catch (e: any) {
      console.error('KTP info runner failed:', e?.stack || e?.message || e);
      process.exit(1);
    }
  })();
}
