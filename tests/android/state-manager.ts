import { execSync } from 'node:child_process';
import type { AndroidAgent } from '@midscene/android';
import { loginIfNeeded } from './ec-app-flow';

export type UserTemplate = 'clean' | 'kycReady' | 'loggedIn';

export interface Preconditions {
  template?: UserTemplate;
  ktpVerified?: boolean;
  bankBound?: boolean;
  contactInfo?: boolean;
  workInfo?: boolean;
  loggedIn?: boolean;
}

export interface DeepLinkOptions {
  scheme?: string; // e.g., easycash
  host?: string;   // optional host segment if needed
  path: string;    // e.g., kyc/work-info
  query?: Record<string, string | number | boolean | undefined>;
}

const EASYCASH_PKG = process.env.EASYCASH_PKG || 'com.easycash.test';
const DEFAULT_SCHEME = process.env.EASYCASH_SCHEME || 'easycash';

export const openDeepLink = (deviceUdid: string, opts: DeepLinkOptions) => {
  const scheme = opts.scheme || DEFAULT_SCHEME;
  const host = opts.host ? `${opts.host}` : '';
  const q = opts.query
    ? '?' + Object.entries(opts.query)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const uri = `${scheme}://${host}${host ? '/' : ''}${opts.path}${q}`;
  execSync(`adb -s ${deviceUdid} shell am start -a android.intent.action.VIEW -d '${uri}'`, {
    stdio: 'inherit',
  });
};

export const launchApp = (deviceUdid: string, pkg = EASYCASH_PKG) => {
  execSync(`adb -s ${deviceUdid} shell monkey -p ${pkg} -c android.intent.category.LAUNCHER 1`, {
    stdio: 'inherit',
  });
};

export const clearAppData = (deviceUdid: string, pkg = EASYCASH_PKG) => {
  try {
    execSync(`adb -s ${deviceUdid} shell pm clear ${pkg}`);
  } catch (e) {
    // best-effort
  }
};

export class StateManager {
  constructor(private deviceUdid: string, private agent: AndroidAgent) {}

  async prepare(pre: Preconditions = {}) {
    // Lane B/C placeholders: invoke backend hooks or enable debug mocks via deeplink params
    // For now, we rely on loginIfNeeded and deep links; you can wire Test API here later.

    if (pre.loggedIn || pre.template === 'loggedIn' || pre.template === 'kycReady') {
      await loginIfNeeded(this.agent);
    }

    // Optionally set flags via a dedicated deeplink if your app supports it: easycash://test/state?ktpVerified=1&bankBound=1
    if (pre.ktpVerified || pre.bankBound || pre.contactInfo || pre.workInfo) {
      try {
        openDeepLink(this.deviceUdid, {
          path: 'test/state',
          query: {
            ktpVerified: !!pre.ktpVerified,
            bankBound: !!pre.bankBound,
            contactInfo: !!pre.contactInfo,
            workInfo: !!pre.workInfo,
          },
        });
      } catch (e) {
        // ignore if not supported
      }
    }
  }

  goto(path: string, query?: Record<string, string | number | boolean>) {
    openDeepLink(this.deviceUdid, { path, query });
  }
}

