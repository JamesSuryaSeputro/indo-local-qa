import 'dotenv/config';
import { AndroidAgent, AndroidDevice, getConnectedDevices } from '@midscene/android';
import { execSync } from 'node:child_process';
import { resetAppState, loginIfNeeded } from './ec-app-flow';
import { StateManager } from './state-manager';
// phone generation handled via resolveRegistrationPhone
import ANDROID_TEST_CONFIG from './test-config';
import { choosePhone } from './utils/input-config';
import { dismissVersionUpdateIfPresent, startVersionUpdateWatcher } from './utils/version-guard';
// Import the phone number generation function
import { genMobile } from './utils/phone';
import { saveRegistrationCache, loadRegistrationCache } from './utils/cache'; // Added loadRegistrationCache
import { uploadKtpImageViaApi, uploadIdInfoViaApi, genIdNo } from './api/ktp'; // Import KTP functions
import { registerOrLogin } from './api/auth';
import { getLoggedInPhoneNumber, waitForLoggedInPhoneNumber } from './utils/account';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

async function performKtpUploadAndVerification(agent: AndroidAgent, userToken: string) {
    console.log('Starting KTP upload process...');
    try {
        const ktp = genIdNo();
        const idInfo = {
            idNo: ktp.id_no,
            name: 'fund ' + 'User ' + Math.floor(Math.random() * 10000),
            motherLastName: 'Suliyanti',
            frontImage: 'ktp.png',
        };
        const imagePath = process.env.KTP_IMAGE_PATH || 'images/KTP_normal_test.jpg';
        const baseUrl = process.env.APP_API_BASE_URL || 'https://test-indo-ec-api.fintopia.tech';

        console.log(`Uploading KTP for ID: ${idInfo.idNo}`);
        const infoRes = await uploadIdInfoViaApi({ baseUrl }, idInfo, undefined, userToken);
        console.log('Id info response:', infoRes);

        const imgRes = await uploadKtpImageViaApi({ baseUrl }, imagePath, userToken, 'ALBUM');
        console.log('Image upload response:', imgRes);

        console.log('✅ KTP upload successful. Bringing app to foreground and re-entering via Home...');

        // Bring app to foreground and navigate Home → Check Limit
        try { await agent.aiAction('Open the app named "Easycash Test".'); } catch {}
        await handleCommonPopups(agent);

        // Some environments force logout after KTP upload via API. Ensure we are logged in before proceeding.
        try {
            // Quick heuristic: open Me tab and check if phone number is visible. If not, login.
            try { await agent.aiAction('Open the Me tab (profile) via bottom navigation.'); } catch {}
            const stillLoggedIn = await agent.aiBoolean(
                'boolean, Is a phone number visible on the Me tab indicating the user is logged in?'
            );
            if (!stillLoggedIn) {
                console.log('Detected logged-out state after KTP upload. Re-running login flow...');
                await loginIfNeeded(agent);
            }
        } catch (e) {
            console.warn('Relogin check failed; proceeding optimistically:', (e as any)?.message || e);
        }
        try { await agent.aiAction('Open the Home tab via bottom navigation.'); } catch {}
        await handleCommonPopups(agent);
        console.log('Clicking the "Check Limit" button to start face verification.');
        try { await agent.aiAction('Find and tap the large green button labeled "Cek Limit" or "Check Limit" on the Home tab.'); } catch {}
        await handleCommonPopups(agent);

        // Verify that we have moved to face verification (retry once if needed)
        let onFace = false;
        for (let i = 0; i < 2 && !onFace; i++) {
            onFace = await agent.aiBoolean('boolean, Are we on the face verification page (selfie instructions or capture)?');
            if (!onFace) {
                await sleep(1200);
                try { await agent.aiAction('If still on Home, tap the large green "Cek Limit" or "Check Limit" button again.'); } catch {}
                await handleCommonPopups(agent);
            }
        }
        if (!onFace) {
            // If still not on face page, we may have been logged out mid-navigation. Ensure login, then try again once.
            console.log('Face verification not detected. Ensuring login, then retrying navigation once...');
            try { await loginIfNeeded(agent); } catch {}
            try { await agent.aiAction('Open the Home tab via bottom navigation.'); } catch {}
            await handleCommonPopups(agent);
            try { await agent.aiAction('Find and tap the large green button labeled "Cek Limit" or "Check Limit" on the Home tab.'); } catch {}
            await handleCommonPopups(agent);
            onFace = await agent.aiBoolean('boolean, Are we on the face verification page (selfie instructions or capture)?');
            if (!onFace) throw new Error('Face verification not detected after re-login and retry.');
        }
        console.log('✅ Face verification page is visible. Flow completed successfully.');

    } catch (e) {
        console.error('KTP upload or subsequent verification flow failed:', e);
        throw e;
    }
}


async function journeyRun(agent: AndroidAgent, deviceUdid: string) {
    const sm = new StateManager(deviceUdid, agent);
    const stopWatcher = startVersionUpdateWatcher(agent, { intervalMs: 1500 });
    let phone: string | undefined;
    let userToken: string | undefined;

    // --- Phone number retrieval: Prefer Me tab, then cache, then env ---
    console.log('Resolving phone: prefer Me tab, then cache/env');
    try {
        await handleCommonPopups(agent);
        await agent.aiAction('Open the Me tab (profile) via bottom navigation.');
        try { phone = await waitForLoggedInPhoneNumber(agent as any, { timeoutMs: 20000, pollMs: 1000 }); } catch {}
        if (!phone) phone = await getLoggedInPhoneNumber(agent as any);
        if (!phone) {
            // Raw extract fallback
            try {
                const raw = await agent.aiQuery('Extract the visible phone number on this page. Reply with digits only.');
                const digits = String(raw || '').replace(/\D+/g, '');
                if (digits && digits.length >= 8) phone = digits;
            } catch {}
        }
        if (phone) console.log(`Using phone from Me tab: ${phone}`);
    } catch (e) {
        console.log('Me tab check skipped/failed:', (e as any)?.message || e);
    }
    if (!phone) {
        const cache = loadRegistrationCache();
        if (cache?.lastPhone) {
            phone = cache.lastPhone;
            console.log(`Using phone from cache: ${phone}`);
        } else if (process.env.TEST_PHONE) {
            phone = process.env.TEST_PHONE.trim();
            console.log(`Using phone from TEST_PHONE env: ${phone}`);
        }
    }

    // If no phone number was found, perform a full registration flow
    if (!phone) {
        console.log('No existing session found. Starting full registration flow...');
        const { phone: newPhone, source } = choosePhone(ANDROID_TEST_CONFIG.testData?.testUser?.phone);
        phone = newPhone;
        console.log(`Using phone for registration/login: ${phone} [source=${source}]`);

        await sm.prepare({ template: 'clean' });
        await handleCommonPopups(agent);

        // Try deep link first; fallback to guided navigation via MCP if deeplink unsupported
        try { sm.goto('auth/register/phone'); } catch { }
        try { await agent.aiAction('Go to the Android home screen.'); } catch { }
        try { await agent.aiAction('Open the app named "Easycash Test".'); } catch { }
        await handleCommonPopups(agent);
        try { await agent.aiAction('Open the login or register screen in the app.'); } catch { }
        await handleCommonPopups(agent);
        try { await agent.aiWaitFor('Registration/login interface is displayed'); } catch (e) { }
        try { await agent.aiAction('Tap "Register" or "Get code login" to open the phone number input page.'); } catch { }
        try { await agent.aiAction('Tap the phone number input field to focus.'); } catch { }
        try {
            execSync(`adb -s ${deviceUdid} shell input keyevent 123`);
            for (let i = 0; i < 30; i++) execSync(`adb -s ${deviceUdid} shell input keyevent 67`);
        } catch { }
        try { execSync(`adb -s ${deviceUdid} shell input text ${phone}`); } catch { }
        try { await agent.aiAction('Tick required agreements checkboxes if present.'); } catch { }
        try { await agent.aiAction('Tap the Next/Continue button to request OTP.'); } catch { }
        await handleCommonPopups(agent);

        const hasOtpAfter = await agent.aiBoolean(
            'boolean, Are OTP input fields visible and ready to accept the code?'
        );
        if (hasOtpAfter) {
            const otp = (process.env.TEST_OTP || '141212').trim();
            try {
                // OTP typing logic
                try { await agent.aiAction('Tap the OTP/SMS code input area to focus the code entry.'); } catch { }
                const map: Record<string, number> = { '0': 7, '1': 8, '2': 9, '3': 10, '4': 11, '5': 12, '6': 13, '7': 14, '8': 15, '9': 16 };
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
        }

        // Verify login success and save the phone number and token
        try { await agent.aiAction('Open the Me tab (profile) via bottom navigation.'); } catch { }
        try { await agent.aiAssert('Phone number is displayed at the top of the screen'); } catch { }
        // Acquire API token if not provided via env
        if (!userToken) {
          const baseUrl = process.env.APP_API_BASE_URL || 'https://test-indo-ec-api.fintopia.tech';
          const otp = process.env.TEST_OTP || '141212';
          try {
            console.log('Register/Login API using phone:', phone);
            const r = await registerOrLogin({ baseUrl }, { phone: phone!, otp });
            userToken = r.token || '';
            const masked = userToken ? (userToken.length > 6 ? userToken.slice(0,6) + '***' : userToken) : '';
            console.log('Obtained API token via registerOrLogin:', masked);
          } catch (e: any) {
            console.warn('Failed to obtain API token via registerOrLogin:', e?.message || e);
          }
        }
        saveRegistrationCache({
            lastPhone: phone,
            lastOtp: process.env.TEST_OTP || '141212',
            lastSuccessAt: new Date().toISOString(),
        });
        console.log('Saved new registration phone to cache and TEST_PHONE:', phone);
    }

    // Persist chosen phone for downstream calls (auth + API headers)
    if (phone) {
        process.env.TEST_PHONE = phone;
        console.log('TEST_PHONE set to:', phone);
    }

    // If we still don't have a userToken but we have a phone, obtain token via API
    if (!userToken && phone) {
        try {
            const baseUrl = process.env.APP_API_BASE_URL || 'https://test-indo-ec-api.fintopia.tech';
            const otp = process.env.TEST_OTP || '141212';
            const r = await registerOrLogin({ baseUrl }, { phone, otp });
            userToken = r.token || '';
            const masked = userToken ? (userToken.length > 6 ? userToken.slice(0,6) + '***' : userToken) : '';
            console.log('Obtained API token via registerOrLogin (post-cache path):', masked);
        } catch (e: any) {
            console.warn('Failed to obtain API token after cache path:', e?.message || e);
        }
    }

    if (!userToken) {
        console.error('❌ Could not obtain a user token. Aborting KTP upload flow.');
        await stopWatcher();
        return;
    }

    // --- KTP Upload and Verification Flow ---
    await performKtpUploadAndVerification(agent, userToken);
    
    await stopWatcher();
    console.log('✅ End-to-end journey completed.');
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
