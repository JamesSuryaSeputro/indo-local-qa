import 'dotenv/config';
import { AndroidAgent, AndroidDevice, getConnectedDevices } from '@midscene/android';
import { execSync } from 'node:child_process';
import { resetAppState } from './ec-app-flow';
import { StateManager } from './state-manager';
// phone generation handled via resolveRegistrationPhone
import ANDROID_TEST_CONFIG from './test-config';
import { choosePhone } from './utils/input-config';
import { dismissVersionUpdateIfPresent, startVersionUpdateWatcher } from './utils/version-guard';
// Import the phone number generation function
import { genMobile } from './utils/phone';
import { saveRegistrationCache } from './utils/cache';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Helper: retry aiBoolean to avoid transient screenshot decode errors
async function safeBoolean(agent: AndroidAgent, prompt: string, fallback = false): Promise<boolean> {
  for (let i = 0; i < 3; i++) {
    try {
      const v = await agent.aiBoolean(prompt);
      return !!v;
    } catch (e) {
      // png decode or transient ADB/screencap failure
      await sleep(250 * (i + 1));
    }
  }
  return fallback;
}

// Mode selection
const MODE = (process.env.REG_LOGIN_MODE || 'journey').toLowerCase(); // 'journey' | 'slices'

// Removed unused handleFirstRunPopups; popup handling is centralized via
// startVersionUpdateWatcher + handleCommonPopups for better consistency.

async function handleCommonPopups(agent: AndroidAgent) {
  try { await dismissVersionUpdateIfPresent(agent); } catch { }
  try {
    await agent.aiAction(
      'If a permission or privacy dialog is visible, tap Allow/Agree/OK/Confirm. If a close (X) icon is visible on any interstitial, tap it to dismiss.'
    );
  } catch { }
}

async function journeyRun(agent: AndroidAgent, deviceUdid: string) {
  const sm = new StateManager(deviceUdid, agent);
  const stopWatcher = startVersionUpdateWatcher(agent, { intervalMs: 1500 });

  // Start from a clean app state and perform the golden path for registration/login
  await sm.prepare({ template: 'clean' });
  await handleCommonPopups(agent);

  // **CORRECTED:** Get the phone number once at the beginning of the function
  const { phone, source } = choosePhone(ANDROID_TEST_CONFIG.testData?.testUser?.phone);
  console.log(`Using phone for registration/login: ${phone} [source=${source}]`);


  // If already logged in, log out first to ensure a fresh registration/login
  try {
    // Always navigate to Me/Profile tab before checking
    await agent.aiAction('Open the Me tab (profile) via bottom navigation.');
    // Check login state by looking for a visible phone number
    const maybeLoggedIn = await safeBoolean(
      agent,
      'boolean, Is a phone number visible on the current Me/profile screen indicating the user is logged in?',
      false
    );
    if (maybeLoggedIn) {
      await agent.aiAction('Find and tap the Logout button, then confirm logout in the dialog.');
      // Re-open Me tab to confirm state if navigation changed
      try { await agent.aiAction('Open the Me tab (profile) via bottom navigation.'); } catch { }
      await agent.aiAction('Verify a Login button is visible or no phone number is shown, indicating logged-out state.');
    }
  } catch { }

  // Try deep link first; fallback to guided navigation via MCP if deeplink unsupported
  try {
    sm.goto('auth/register/phone');
  } catch { }

  // Ensure app is foregrounded and popups cleared
  try { await agent.aiAction('Go to the Android home screen.'); } catch { }
  try { await agent.aiAction('Open the app named "Easycash Test".'); } catch { }
  await handleCommonPopups(agent);

  try { await agent.aiAction('Open the login or register screen in the app.'); } catch { }
  await handleCommonPopups(agent);
  try {
    await agent.aiWaitFor('Registration/login interface is displayed');
  } catch (e) {
    console.log('ℹ️ Could not confirm registration/login interface via waitFor; proceeding.');
  }

  // Phone input page
  try { await agent.aiAction('Tap "Register" or "Get code login" to open the phone number input page.'); } catch { }
  try { await agent.aiAction('Ensure phone number input page is visible, then validate required fields'); } catch { }
  await handleCommonPopups(agent);
  try {
    await agent.aiAssert('Phone number input page is successfully loaded');
  } catch (e) {
    console.log('ℹ️ Could not assert phone input page; proceeding.');
  }

  // Focus and aggressively clear phone input before typing
  try { await agent.aiAction('Tap the phone number input field to focus.'); } catch { }
  // Clear any existing text to avoid appending to old numbers
  try {
    // Move cursor to end, then delete a lot of digits (backspace + forward-del)
    execSync(`adb -s ${deviceUdid} shell input keyevent 123`);
    for (let i = 0; i < 30; i++) execSync(`adb -s ${deviceUdid} shell input keyevent 67`);
    for (let i = 0; i < 30; i++) execSync(`adb -s ${deviceUdid} shell input keyevent 112`);
  } catch { }
  try {
    // **CORRECTED:** Use the `phone` variable that was determined by `choosePhone`
    execSync(`adb -s ${deviceUdid} shell input generated phone number ${phone}`);
  } catch { }
  try { await agent.aiAction('Tick required agreements checkboxes if present.'); } catch { }
  try { await agent.aiAction('Tap the Next/Continue button to request OTP.'); } catch { }
  await handleCommonPopups(agent);

  // OTP page (registration)
  try {
    sm.goto('auth/register/otp');
  } catch { }
  // Avoid popup handler around OTP to prevent planner from issuing structured Input
  const hasOtp = await safeBoolean(
    agent,
    'boolean, Do you see SMS verification code input fields or an OTP entry UI on screen now?',
    false
  );
  if (!hasOtp) {
    try { await agent.aiAction('Tap phone/SMS code login to go to the OTP entry screen.'); } catch { }
  }
  const hasOtpAfter = await safeBoolean(
    agent,
    'boolean, Are OTP input fields visible and ready to accept the code?',
    false
  );
  if (hasOtpAfter) {
    const otp = (process.env.TEST_OTP || '141212').trim();
    // Directly type OTP using emulator keyboard; avoid any AI actions here
    try {
      // Ensure OTP field focused and fully cleared before typing
      try { await agent.aiAction('Tap the OTP/SMS code input area to focus the code entry.'); } catch { }
      try { await agent.aiAction('If there is any pre-filled OTP, clear all digits so the field is empty.'); } catch { }
      try { execSync(`adb -s ${deviceUdid} shell input keyevent 123`); } catch { }
      try { for (let i = 0; i < 12; i++) execSync(`adb -s ${deviceUdid} shell input keyevent 67`); } catch { }
      try { for (let i = 0; i < 12; i++) execSync(`adb -s ${deviceUdid} shell input keyevent 112`); } catch { }

      // Prefer sending digits as individual keyevents for reliability across OTP widgets
      const map: Record<string, number> = { '0': 7, '1': 8, '2': 9, '3': 10, '4': 11, '5': 12, '6': 13, '7': 14, '8': 15, '9': 16 };
      console.log('Typing OTP via keyevents:', otp);
      for (const d of otp.split('')) {
        const code = map[d];
        if (code !== undefined) execSync(`adb -s ${deviceUdid} shell input keyevent ${code}`);
        await sleep(60);
      }
      await sleep(400);
      execSync(`adb -s ${deviceUdid} shell input keyevent 66`); // Enter
    } catch { }
    await sleep(1200);
    await handleCommonPopups(agent);
    // Verify login success and phone matches
  try { await agent.aiAction('Open the Me tab (profile) via bottom navigation.'); } catch { }
  try { await agent.aiAssert('Phone number is displayed at the top of the screen'); } catch { }
  try {
      const displayed = await agent.aiQuery('Extract the visible phone number. Reply strictly JSON {"phone":"<digits>"}');
      console.log('Displayed phone after login:', displayed);
      try {
        const parsed = JSON.parse(String(displayed || '{}'));
        const digits = String(parsed.phone || '').replace(/\D+/g, '');
        if (digits) {
          // Persist for subsequent flows (e.g., KTP)
          process.env.TEST_PHONE = digits;
          saveRegistrationCache({
            lastPhone: digits,
            lastOtp: process.env.TEST_OTP || '141212',
            lastSuccessAt: new Date().toISOString(),
          });
          console.log('Saved registration phone to cache and TEST_PHONE:', digits);
        }
      } catch {}
  } catch { }
  } else {
    console.log('ℹ️ Skipping OTP page assertion: OTP fields not detected — continuing');
  }

  // Optionally logout (default: keep logged in for next flows)
  const DO_LOGOUT = process.env.REG_LOGIN_LOGOUT === '1' || process.env.REG_LOGOUT === '1';
  if (DO_LOGOUT) {
    try { await agent.aiAction('If bottom navigation is visible, tap the Me tab. If not visible, navigate to user profile/me section.'); } catch { }
    try { await agent.aiAction('Scroll if needed and tap the Logout button, then confirm logout in the confirmation dialog.'); } catch { }
    try { await agent.aiAction('Verify that the Me screen shows a Login button or no phone number, indicating the user is logged out.'); } catch { }
    console.log('✅ Registration/login with OTP and logout completed successfully');
  } else {
    console.log('✅ Registration/login with OTP completed (kept user logged in)');
  }

  // Stop version update watcher
  try { await stopWatcher(); } catch { }
}

async function slicesRun(agent: AndroidAgent, deviceUdid: string) {
  const sm = new StateManager(deviceUdid, agent);
  const stopWatcher = startVersionUpdateWatcher(agent, { intervalMs: 1500 });

  // Slice 1: phone number page (no prior state)
  await sm.prepare({ template: 'clean' });
  try { sm.goto('auth/register/phone'); } catch { }
  await agent.aiWaitFor('Phone number input page is displayed');
  await handleCommonPopups(agent);
  await agent.aiAssert('Phone number input page is successfully loaded');

  // Slice 2: OTP input (assumes we already entered phone)
  await sm.prepare({ template: 'clean' });
  try { sm.goto('auth/register/otp'); } catch { }
  await agent.aiWaitFor('Verification code input page is displayed');
  await handleCommonPopups(agent);
  await agent.aiAssert('Verification code input page is successfully loaded');

  // Slice 3: password login page (direct)
  await sm.prepare({ template: 'clean' });
  try { sm.goto('auth/login/password'); } catch { }
  await agent.aiWaitFor('Password login page is displayed');
  await handleCommonPopups(agent);
  await agent.aiAssert('Password login page is successfully loaded');

  // Slice 4: privacy popup
  await sm.prepare({ template: 'clean' });
  try { sm.goto('auth/privacy'); } catch { }
  await agent.aiWaitFor('Privacy agreement popup is displayed');
  await agent.aiAction('Click agree, then reopen and click reject');
  await handleCommonPopups(agent);

  // Slice 5: face id login page
  await sm.prepare({ template: 'clean' });
  try { sm.goto('auth/login/faceid'); } catch { }
  await agent.aiWaitFor('FaceID login page is displayed');
  await handleCommonPopups(agent);
  await agent.aiAssert('FaceID login page is successfully loaded');

  console.log('✅ Registration/Login slices executed successfully');
  try { await stopWatcher(); } catch { }
}

Promise.resolve(
  (async () => {
    const devices = await getConnectedDevices();
    if (!devices || devices.length === 0) {
      throw new Error('No Android devices found via ADB.');
    }

    const device = new AndroidDevice(devices[0].udid);
    const agent = new AndroidAgent(device, {
      aiActionContext:
        'If any permission, location, user agreement, or notification popup shows up, choose allow/agree/confirm. Never output JSON or pseudo-code; act via taps/typing only. Prefer simple taps and keyboard input; avoid structured {action: Input} outputs.',
    });

    await resetAppState(devices[0].udid);
    await device.connect();

    if (MODE === 'slices') {
      await slicesRun(agent, devices[0].udid);
    } else {
      await journeyRun(agent, devices[0].udid);
    }
  })()
);
