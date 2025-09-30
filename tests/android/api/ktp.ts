import { postJson, postMultipart, HttpOptions } from './http';
import fs from 'fs';

type GenderZh = '男' | '女';

export interface IdInfoPayload {
  idNo: string;
  name: string;
  motherLastName?: string;
  frontImage?: string; // optional metadata/name
}

// Sends the ID info JSON only.
export async function uploadIdInfoViaApi(
  opts: HttpOptions,
  idInfo: IdInfoPayload,
  _imagePath?: string,
  userTokenOverride?: string
) {
  const headers = buildAppHeaders(userTokenOverride);
  const json = await postJson('/api/loan/uploadIdentityInfoV3', { idInfo: JSON.stringify(idInfo) }, { ...opts, headers });
  return json;
}

// Uploads the KTP image to the new endpoint: /api/loan/ktp/upload
export async function uploadKtpImageViaApi(
  opts: HttpOptions,
  imagePath: string,
  userTokenOverride?: string,
  ktpUploadType: 'ALBUM' | 'TAKE_PHOTOS' = 'ALBUM'
) {
  const headers = buildAppHeaders(userTokenOverride);
  if (!imagePath || !fs.existsSync(imagePath)) {
    throw new Error(`KTP image not found at ${imagePath}`);
  }
  const buf = fs.readFileSync(imagePath);
  const fields = { ktpUploadType } as Record<string,string>;
  const files = [
    { field: 'ktpImage', filename: 'ktpImage', content: buf, contentType: 'application/octet-stream' },
  ];
  const json = await postMultipart('/api/loan/ktp/upload', fields, files, { ...opts, headers });
  return json;
}

// City code prefixes derived from reference; first 2 digits are region, then 4 random digits
const CITY_CODE_PREFIXES = [
  '11','12','13','14','15','16','17','18','19','21','31','32','33','34','35','36',
  '51','52','53','61','62','63','64','65','71','72','73','74','75','76','81','82',
  '91','92'
];

function randomAdultBirth(): Date {
  const now = new Date();
  const max = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate()).getTime();
  const min = new Date(now.getFullYear() - 60, 0, 1).getTime();
  const t = Math.floor(Math.random() * (max - min)) + min;
  return new Date(t);
}

function fmtDdMMyyWithGender(birth: Date, gender: GenderZh): string {
  const dd = birth.getDate();
  const mm = birth.getMonth() + 1;
  const yy = birth.getFullYear() % 100;
  const ddAdj = gender === '女' ? dd + 40 : dd;
  const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
  return `${pad(ddAdj)}${pad(mm)}${pad(yy)}`;
}

export function genIdNo(opts?: { birthday?: Date; gender?: GenderZh }): { id_no: string; gender: GenderZh } {
  const gender: GenderZh = opts?.gender || (Math.random() < 0.5 ? '男' : '女');
  const birth = opts?.birthday || randomAdultBirth();
  const prefix = CITY_CODE_PREFIXES[Math.floor(Math.random() * CITY_CODE_PREFIXES.length)];
  const four = Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('');
  const area = prefix + four;
  const b = fmtDdMMyyWithGender(birth, gender);
  const seq = Array.from({ length: 4 }, () => Math.floor(Math.random() * 10)).join('');
  const id_no = area + b + seq;
  return { id_no, gender };
}

// Backward-compatible helper
export function randomIdNo(): string {
  return genIdNo().id_no;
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

// Optional standalone runner: RUN_KTP=1 tsx tests/android/api/ktp.ts
if (process.env.RUN_KTP === '1') {
  (async () => {
    try {
      if (!process.env.HTTP_DEBUG && process.env.HTTP_LOG === '1') process.env.HTTP_DEBUG = '1';
      const baseUrl = process.env.APP_API_BASE_URL || 'https://test-indo-ec-api.fintopia.tech';
      let token = process.env.APP_API_USER_TOKEN || process.env.APP_API_TOKEN || '';
      const phone = process.env.TEST_PHONE;
      const otp = process.env.TEST_OTP || '141212';
      if (!token) {
        if (!phone) {
          console.error('Either provide APP_API_USER_TOKEN or set TEST_PHONE to fetch a token.');
          process.exit(2);
        }
        const { registerOrLogin } = await import('./auth');
        const r = await registerOrLogin({ baseUrl }, { phone, otp });
        token = r.token || '';
      }
      const ktp = genIdNo();
      const idInfo = {
        idNo: ktp.id_no,
        name: 'fund ' + 'User ' + Math.floor(Math.random() * 10000),
        motherLastName: 'Suliyanti',
        frontImage: 'ktp.png',
      };
      const imagePath = process.env.KTP_IMAGE_PATH || 'images/KTP normal.png';
      console.log('KTP Runner using idNo:', idInfo.idNo, 'image:', imagePath);
      const infoRes = await uploadIdInfoViaApi({ baseUrl }, idInfo, undefined, token);
      console.log('Id info response:', infoRes);
      const imgRes = await uploadKtpImageViaApi({ baseUrl }, imagePath, token, 'ALBUM');
      console.log('Image upload response:', imgRes);
    } catch (e: any) {
      console.error('KTP runner failed:', e?.stack || e?.message || e);
      process.exit(1);
    }
  })();
}
