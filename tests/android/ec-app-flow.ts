import 'dotenv/config';
import { AndroidAgent, AndroidDevice, getConnectedDevices } from '@midscene/android';
import { execSync } from 'node:child_process';
import { dismissVersionUpdateIfPresent, startVersionUpdateWatcher } from './utils/version-guard';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EASYCASH_PKG = process.env.EASYCASH_PKG || 'com.easycash.test';

export const resetAppState = async (deviceUdid: string) => {
    try {
        execSync(`adb -s ${deviceUdid} shell pm clear ${EASYCASH_PKG}`, { stdio: 'inherit' });
    } catch (e: any) {
        console.warn('Failed to clear app state; proceeding anyway:', e?.message || e);
    }
};

// Removed fetchLoginCredentials and all queryOne usage

export const loginIfNeeded = async (agent: AndroidAgent) => {
    const stopWatcher = startVersionUpdateWatcher(agent, { intervalMs: 1500 });
    try {
        // Check if we're already in the Easycash Test app
        const inApp = await agent.aiBoolean(
            'boolean, Are we currently inside the Easycash Test app interface? Look for app branding, navigation elements, or app-specific UI.'
        );

    if (!inApp) {
        // Navigate to home and open the app
        await agent.aiAction('go to home screen, scroll down and click app named Easycash Test');
        await agent.aiAction('if there is any pop up, close it by clicking x button');
    }

    // Handle any permission dialogs that may appear
    await agent.aiAction(
        'If there is a notification permission dialog or any other permission popup, tap "Allow" or "While using the app" to dismiss it. If multiple dialogs appear, continue allowing until they disappear.'
    );
    try { await dismissVersionUpdateIfPresent(agent); } catch {}
    await sleep(500);

    // Open Me tab
    await agent.aiAction('Click on the "Me" tab in the bottom navigation bar');

    // Determine login state
    const needsLogin = await agent.aiBoolean(
        'boolean, Is a "Login" button visible on the screen now?'
    );

    if (needsLogin) {
        // Use static or environment variable-based test data
        const phone = process.env.TEST_PHONE || '085887083095';
        const otp = process.env.TEST_OTP || '141212';

        await agent.aiAction('Click Login button on the top right');
        await agent.aiWaitFor(
            `Input ${phone} in mobile number field, then click next step button in the middle`
        );

        const phone_number = await agent.aiQuery(
            '{phoneNumber: Number}, print the phone number'
        );

        await agent.aiAction(`Input ${otp} as OTP`);
        await sleep(500);

        // Navigate back to Me tab to verify
        await agent.aiWaitFor('click Me in the navbar');
        await agent.aiAssert('Phone number is displayed at the top of the screen');
        console.log('Logged in with phone number', phone_number);

        // Optionally, mark user as used in DB (pseudo)
        // Removed: await queryOne('UPDATE test_users SET last_used_at = NOW() WHERE phone = ?', [phone]);
    } else {
        // Already logged in, assert presence of phone number
        await agent.aiAssert('Phone number is displayed at the top of the screen');
        console.log('User is already logged in.');
    }
    } finally {
        try { await stopWatcher(); } catch {}
    }
};

// Optional runner: only executes when explicitly enabled
if (process.env.RUN_EC_APP_FLOW === '1') {
    Promise.resolve(
        (async () => {
            const devices = await getConnectedDevices();
            const page = new AndroidDevice(devices[0].udid);

            const agent = new AndroidAgent(page, {
                aiActionContext:
                    'If any location, permission, user agreement, etc. popup, click agree. If login page pops up, close it.',
            });

            await resetAppState(devices[0].udid);
            await page.connect();
            await loginIfNeeded(agent);

            // Close the app and return home
            await agent.aiAction('Close the app and back to the home screen');
            // watcher is stopped inside loginIfNeeded
        })()
    );
}
