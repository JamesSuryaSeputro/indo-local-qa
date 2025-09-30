import 'dotenv/config';
import { AndroidAgent, AndroidDevice, getConnectedDevices } from '@midscene/android';
import { loginIfNeeded } from './ec-app-flow';
import { getLoggedInPhoneNumber } from './utils/account';
import { loadRegistrationCache } from './utils/cache';
import { genLivingInfoFromEnv, uploadLivingInfoViaApi } from './api/face';
import { registerOrLogin } from './api/auth';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  // Ensure HTTP request/response logging is enabled
  if (!process.env.HTTP_DEBUG && process.env.HTTP_LOG !== '0') process.env.HTTP_DEBUG = '1';
  const devices = await getConnectedDevices();
  if (!devices || devices.length === 0) throw new Error('No Android devices found via ADB.');

  const device = new AndroidDevice(devices[0].udid);
  await device.connect();

  const agent = new AndroidAgent(device, {
    aiActionContext:
      'If any permission, location, user agreement, or notification popup shows up, choose allow/agree/confirm. Prefer closing interstitials.',
  });

  // Step 1: Resolve phone number with robust fallbacks per user guidance
  // Order: TEST_PHONE env -> cached registration -> UI (Me tab) -> login then UI
  try {
    await agent.aiAction('If currently on the Face verification page, press the back button or top-left back arrow to exit.');
  } catch {}
  await sleep(200);

  let phone = process.env.TEST_PHONE?.trim() || '';
  if (!phone) {
    const cache = loadRegistrationCache();
    if (cache?.lastPhone) phone = cache.lastPhone;
  }
  if (!phone) {
    try { await agent.aiAction('Open the Me tab in the bottom navigation.'); } catch {}
    await sleep(200);
    try { phone = (await getLoggedInPhoneNumber(agent)) || ''; } catch {}
  }
  if (!phone) {
    // If still not available, log in first then extract
    try {
      await loginIfNeeded(agent);
      await sleep(300);
      try { await agent.aiAction('Open the Me tab in the bottom navigation.'); } catch {}
      await sleep(200);
      try { phone = (await getLoggedInPhoneNumber(agent)) || ''; } catch {}
    } catch {}
  }
  if (!phone) throw new Error('Failed to resolve phone. Provide TEST_PHONE in env or ensure Me tab shows a phone number.');
  process.env.TEST_PHONE = phone;
  console.log('Phone (from Me tab):', phone);

  // Step 2: Prepare API base and token
  const baseUrl = process.env.APP_API_BASE_URL || 'https://test-indo-ec-api.fintopia.tech';
  let token = process.env.APP_API_USER_TOKEN || process.env.APP_API_TOKEN || '';
  if (!token) {
    const otp = process.env.TEST_OTP || '141212';
    const r = await registerOrLogin({ baseUrl }, { phone, otp });
    token = r.token || '';
    if (!token) throw new Error('registerOrLogin did not return a userToken.');
    const masked = token.length > 6 ? token.slice(0, 6) + '***' : token;
    console.log('Obtained userToken via API:', masked);
  }

  // Step 3: Build liveness payload from env and upload via API
  const living = genLivingInfoFromEnv();
  if (!living.delta) console.warn('LIVING_DELTA is empty; face verification call may fail. Provide LIVING_DELTA or LIVING_DELTA_PATH.');
  console.log('Uploading living info to /api/loan/uploadLivingInfo ...');
  console.log('Request payload (living):', living);
  const res = await uploadLivingInfoViaApi({ baseUrl }, living, token);
  console.log('Liveness upload response:', res);

  // Step 4: Verify effect in app
  try {
    await agent.aiAction('Open the Me tab in the bottom navigation.');
    const isLoggedOut = await agent.aiBoolean('boolean, Is a "Login" button visible indicating the user is logged out?');
    console.log('Logout detected after API?', isLoggedOut);
    if (isLoggedOut) {
      // Consider success condition hit; now log in again
      console.log('Logging in again after API-induced logout...');
      try { await loginIfNeeded(agent); } catch {}
      await sleep(500);
    }
  } catch (e: any) {
    console.warn('Post-API logout check failed:', e?.message || e);
  }

  // Step 5: Go to Home and tap Check limit to validate we moved past Face verification
  try {
    await agent.aiAction('Open the Home tab in the bottom navigation.');
    await sleep(300);
    await agent.aiAction('Tap the "Check limit" or "Cek limit" button to proceed.');
    await sleep(500);
    const stillOnFace = await agent.aiBoolean('boolean, Is the Face verification page currently visible?');
    console.log('Still on Face verification page?', stillOnFace);
    if (stillOnFace) {
      // Retry once after ensuring login
      try { await loginIfNeeded(agent); } catch {}
      await agent.aiAction('Open the Home tab in the bottom navigation.');
      await sleep(200);
      await agent.aiAction('Tap the "Check limit" or "Cek limit" button to proceed.');
      await sleep(400);
      const still = await agent.aiBoolean('boolean, Is the Face verification page currently visible?');
      console.log('Still on Face verification after retry?', still);
    }
  } catch (e: any) {
    console.warn('Home navigation / Check limit validation encountered an issue:', e?.message || e);
  }
}

main().catch((e) => {
  console.error('Face API flow failed:', e?.stack || e?.message || e);
  process.exit(99);
});
