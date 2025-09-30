import { postJson, postFormUrlEncoded, HttpOptions } from './http';
import fs from 'fs';
import { registerOrLogin } from './auth';

export interface LivingInfoPayload {
  delta: string;
  livingImageList: string[];
}

export function genLivingInfoFromEnv(): LivingInfoPayload {
  let delta = process.env.LIVING_DELTA || process.env.APP_LIVING_DELTA || '';
  const deltaPath = process.env.LIVING_DELTA_PATH || process.env.APP_LIVING_DELTA_PATH;
  if (!delta && deltaPath && fs.existsSync(deltaPath)) {
    try {
      delta = fs.readFileSync(deltaPath, 'utf8');
    } catch (e: any) {
      console.warn('Failed to read LIVING_DELTA_PATH:', e?.message || e);
    }
  }
  const images = (process.env.LIVING_IMAGES || process.env.APP_LIVING_IMAGES || 'living_best.jpg,living_action1.jpg,living_env.jpg')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (!delta) {
    console.warn('LIVING_DELTA is empty. Set LIVING_DELTA in .env with the face SDK delta payload.');
  }
  return { delta, livingImageList: images };
}

export async function uploadLivingInfoViaApi(
  opts: HttpOptions,
  living: LivingInfoPayload,
  userTokenOverride?: string
) {
  const headers = buildAppHeaders(userTokenOverride);
  const json = await postJson('/api/loan/uploadLivingInfo', living, { ...opts, headers });
  return json;
}

// v6 API expects x-www-form-urlencoded with bizToken
export function genBizTokenFromEnv(): string {
  return (
    process.env.LIVING_BIZ_TOKEN ||
    process.env.BIZ_TOKEN ||
    process.env.APP_LIVING_BIZ_TOKEN ||
    ''
  );
}

export async function uploadLivingInfoViaApiV6(
  opts: HttpOptions,
  bizToken: string,
  userTokenOverride?: string
) {
  const headers = buildAppHeaders(userTokenOverride);
  const json = await postFormUrlEncoded('/api/loan/v6/uploadLivingInfo', { bizToken }, { ...opts, headers });
  return json;
}

function buildAppHeaders(userTokenOverride?: string): Record<string, string> {
  const userToken = userTokenOverride || process.env.APP_API_USER_TOKEN || process.env.APP_API_TOKEN || '';
  const packageName = process.env.APP_PACKAGE_NAME || 'com.lingyue.idnEasycash.debug';
  const locale = process.env.APP_LOCALE || 'id';
  const userAgent = process.env.APP_USER_AGENT || 'YqdEasyCashID/37523 (Linux; Android 15; samsung SM-S911B; ; EASYCASH_GOOGLEPLAY_ID)';
  const adjustId = process.env.APP_ADJUST_ID || 'c7ee88952b7b9b6a488c4369345eff48';
  const appInstanceId = process.env.APP_INSTANCE_ID || 'fffb9cda97b55f43cf50cbb7b55f0005';
  const appsflyerId = process.env.APP_APPSFLYER_ID || '1752047904353-402722807259214680';
  const channel = process.env.APP_CHANNEL || 'EASYCASH_GOOGLEPLAY_ID';
  const sdkType = process.env.APP_SDK_TYPE || 'IDN_YQD';
  const build = process.env.APP_BUILD || '37523';
  const deviceToken = process.env.APP_DEVICE_TOKEN || 'and_emp:b7ecb0a96eac42fd';
  const terminalInfo = process.env.APP_TERMINAL_INFO || '{"activity":"default","appChannel":"fintopia","appName":"easycash","appType":"android","appVersion":"37523","deviceKey":"and_emp:b7ecb0a96eac42fd","idfa":"","lang":"java","productName":"easycash_android","productType":"easycash","subAppChannel":"default","systemVersion":"15","terminalType":"app"}';
  const opsBuild = process.env.APP_OS_BUILD || 'Build/AP3A.240905.015.A2';
  const firebaseToken = process.env.APP_FIREBASE_TOKEN;
  const envInfo = process.env.APP_ENVIRONMENT_INFO;
  const appOpenTime = process.env.APP_CURRENT_OPEN_TIME;
  const blackbox = process.env.APP_BLACKBOX;
  const sentryTrace = process.env.SENTRY_TRACE;
  const sentryBaggage = process.env.SENTRY_BAGGAGE;

  const headers: Record<string, string> = {
    'yqg-platform-package_name': packageName,
    'platformtype': 'ANDROID',
    'clienttype': 'NATIVE_ANDROID',
    'yqg-platform-language': locale,
    'locale': locale,
    'user-agent': userAgent,
    'adjustid': adjustId,
    'appinstanceid': appInstanceId,
    'appsflyerid': appsflyerId,
    'channel': channel,
    'yqg-platform-sdk-type': sdkType,
    'build': build,
    'yqg-platform-device-token': deviceToken,
    'yqg-platform-terminal-info': terminalInfo,
    'operationsysbuild': opsBuild,
  };
  if (userToken) {
    headers['Cookie'] = `userToken=${userToken}`;
    headers['yqg-platform-user-token'] = userToken;
  }
  if (firebaseToken) headers['yqg-platform-firebase-token'] = firebaseToken;
  if (envInfo) headers['yqg-platform-environment-info'] = envInfo;
  if (appOpenTime) headers['app-current-open-time'] = appOpenTime;
  if (blackbox) headers['blackbox'] = blackbox;
  if (sentryTrace) headers['sentry-trace'] = sentryTrace;
  if (sentryBaggage) headers['baggage'] = sentryBaggage;
  return headers;
}

// Optional standalone runner: RUN_LIVENESS=1 tsx "tests/android/api/liveness verification.ts"
if (process.env.RUN_LIVENESS === '1') {
  (async () => {
    try {
      if (!process.env.HTTP_DEBUG && process.env.HTTP_LOG === '1') process.env.HTTP_DEBUG = '1';
      const baseUrl = process.env.APP_API_BASE_URL || 'https://test-indo-ec-api.fintopia.tech';

      let token = process.env.APP_API_USER_TOKEN || process.env.APP_API_TOKEN || '';
      if (!token) {
        let phone = process.env.TEST_PHONE;
        const otp = process.env.TEST_OTP || '141212';
        if (!phone) {
          phone = '085887083095';
          console.warn('APP_API_USER_TOKEN not set; using fallback TEST_PHONE:', phone);
        }
        try {
          const r = await registerOrLogin({ baseUrl }, { phone, otp });
          token = r.token || '';
          if (!token) {
            console.error('Failed to obtain user token from registerOrLogin.');
            process.exit(2);
          }
        } catch (e: any) {
          console.error('Auth (registerOrLogin) failed:', e?.message || e);
          process.exit(2);
        }
      }

      // Prefer v6 bizToken flow if available; fallback to legacy JSON
      const bizToken = genBizTokenFromEnv();
      if (bizToken) {
        console.log('Uploading living info via v6 (bizToken)...');
        const res = await uploadLivingInfoViaApiV6({ baseUrl }, bizToken, token);
        console.log('Living info v6 response:', res);
      } else {
        const living = genLivingInfoFromEnv();
        if (!living.delta) {
          console.error('Missing both LIVING_BIZ_TOKEN (preferred) and LIVING_DELTA (legacy). Provide one to proceed.');
          process.exit(3);
        }
        console.log('Uploading living info via legacy JSON (delta)...');
        const res = await uploadLivingInfoViaApi({ baseUrl }, living, token);
        console.log('Living info legacy response:', res);
      }
    } catch (e: any) {
      console.error('Liveness runner failed:', e?.stack || e?.message || e);
      process.exit(1);
    }
  })();
}
