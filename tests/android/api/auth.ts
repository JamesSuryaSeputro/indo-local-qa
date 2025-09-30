import { postJsonWithResponse, HttpOptions } from './http';

export interface RegisterLoginParams {
  phone: string;
  otp: string;
  appInstanceId?: string;
  appsflyerId?: string;
  channelName?: string; // e.g., EASYCASH_GOOGLEPLAY_ID
  selectedSDKType?: string; // e.g., IDN_YQD
  adjustId?: string;
}

export async function registerOrLogin(opts: HttpOptions, p: RegisterLoginParams): Promise<{ token?: string; setCookie?: string; body: any }>{
  const path = '/api/v2/user/union/registerOrLogin';
  const headers: Record<string, string> = buildLoginHeaders();
  const body = {
    appInstanceId: p.appInstanceId || process.env.APP_INSTANCE_ID || 'fffb9cda97b55f43cf50cbb7b55f0005',
    adjustId: p.adjustId || process.env.APP_ADJUST_ID || 'c7ee88952b7b9b6a488c4369345eff48',
    mobileNumber: p.phone,
    appsflyerId: p.appsflyerId || process.env.APP_APPSFLYER_ID || '1752047904353-402722807259214680',
    channelName: p.channelName || process.env.APP_CHANNEL || 'EASYCASH_GOOGLEPLAY_ID',
    adjustInfo: 'tt: tn:Organic net:Organic',
    selectedSDKType: p.selectedSDKType || process.env.APP_SDK_TYPE || 'IDN_YQD',
    verificationCode: p.otp,
    appsFlyerInfo: '{"af_status":"Organic"}',
  };
  const { json, res } = await postJsonWithResponse(path, body, { ...opts, headers });
  const setCookie = res.headers.get('set-cookie') || undefined;
  const token = extractUserToken(setCookie);
  return { token, setCookie, body: json };
}

function extractUserToken(setCookie?: string): string | undefined {
  if (!setCookie) return undefined;
  const m = /userToken=([^;\s]+)/.exec(setCookie);
  return m?.[1];
}

function buildLoginHeaders(): Record<string, string> {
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
  return {
    'yqg-platform-package_name': packageName,
    'platformtype': 'ANDROID',
    'clienttype': 'NATIVE_ANDROID',
    'yqg-platform-language': locale,
    'user-agent': userAgent,
    'content-type': 'application/json; charset=UTF-8',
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
}

// Optional standalone runner: RUN_AUTH=1 tsx tests/android/api/auth.ts
if (process.env.RUN_AUTH === '1') {
  (async () => {
    try {
      // Enable HTTP debug if requested
      if (!process.env.HTTP_DEBUG && process.env.HTTP_LOG === '1') process.env.HTTP_DEBUG = '1';
      const baseUrl = process.env.APP_API_BASE_URL || 'https://test-indo-ec-api.fintopia.tech';
      const phone = process.env.TEST_PHONE;
      const otp = process.env.TEST_OTP || '141212';
      if (!phone) {
        console.error('TEST_PHONE is required. Set TEST_PHONE to the number to register/login.');
        process.exit(2);
      }
      const r = await registerOrLogin({ baseUrl }, { phone, otp });
      const masked = r.token ? (r.token.length > 6 ? r.token.slice(0, 6) + '***' : r.token) : undefined;
      console.log('Auth result:', { token: masked, hasSetCookie: !!r.setCookie, bodyCode: r.body?.code, bodyMsg: r.body?.msg });
    } catch (e: any) {
      console.error('Auth runner failed:', e?.stack || e?.message || e);
      process.exit(1);
    }
  })();
}
