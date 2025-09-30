import 'dotenv/config';
import type { Options } from '@wdio/types';

const EASYCASH_PKG = process.env.EASYCASH_PKG || 'com.easycash.test';
const ANDROID_UDID = process.env.ANDROID_UDID || '';
const APP_ACTIVITY = process.env.APP_ACTIVITY || 'com.easycash.MainActivity';

export const config: Options.Testrunner = {
  runner: 'local',
  specs: ['./tests/android-appium/specs/**/*.ts'],
  exclude: [],
  maxInstances: 1,

  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:udid': ANDROID_UDID,
      'appium:appPackage': EASYCASH_PKG,
      // IMPORTANT: set APP_ACTIVITY in your .env to the app's launch activity
      'appium:appActivity': APP_ACTIVITY,
      'appium:autoGrantPermissions': true,
      'appium:newCommandTimeout': 180,
      'appium:appWaitActivity': '*',
      'appium:noReset': false,
      'appium:fullReset': false,
    },
  ],

  logLevel: 'info',
  bail: 0,
  baseUrl: 'http://localhost',
  waitforTimeout: 20000,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 1,

  framework: 'mocha',
  reporters: ['spec'],
  services: [
    // Starts a local Appium server automatically when running tests
    ['appium', {
      args: {
        // use default settings; customize if needed
      },
      command: 'appium',
    }],
  ],

  mochaOpts: {
    ui: 'bdd',
    timeout: 300_000,
  },

  before: async () => {
    // Enable ts-node if needed for specs
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      require('ts-node').register({ transpileOnly: true });
    } catch {}
  },
};

export default config;

