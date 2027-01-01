#!/usr/bin/env node
// native-config.json 한 곳의 AdMob 설정을 다음 두 위치에 반영합니다.
//   1) www/native-config.json                      → 앱 런타임 브리지가 읽는 광고 단위 ID/테스트 모드
//   2) android/app/src/main/res/values/strings.xml → admob_app_id (AndroidManifest meta-data 가 참조)
//
// GitHub Actions 에서는 아래 환경변수가 있으면 파일 값보다 우선합니다.
//   ADMOB_APP_ID, ADMOB_INTERSTITIAL_ID, ADMOB_REWARDED_ID, ADMOB_TEST_MODE(true|false)
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const APP_ID_RE = /^ca-app-pub-\d{16}~\d{10}$/;
const UNIT_ID_RE = /^ca-app-pub-\d{16}\/\d{10}$/;
const TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';

export function applyConfig(root) {
  const cfgPath = path.join(root, 'native-config.json');
  const raw = JSON.parse(readFileSync(cfgPath, 'utf8'));
  const env = process.env;

  const testModeRaw = env.ADMOB_TEST_MODE != null && env.ADMOB_TEST_MODE !== '' ? env.ADMOB_TEST_MODE : raw.admob?.testMode;
  const testMode = String(testModeRaw).toLowerCase() === 'true' || testModeRaw === true;

  const appId = env.ADMOB_APP_ID || raw.admob?.appId;
  const interstitialId = env.ADMOB_INTERSTITIAL_ID || raw.admob?.interstitialId;
  const rewardedId = env.ADMOB_REWARDED_ID || raw.admob?.rewardedId;

  const errors = [];
  if (!APP_ID_RE.test(appId || '')) errors.push(`AdMob 앱 ID 형식이 아닙니다: ${appId}`);
  if (!UNIT_ID_RE.test(interstitialId || '')) errors.push(`AdMob 전면 광고 단위 ID 형식이 아닙니다: ${interstitialId}`);
  if (!UNIT_ID_RE.test(rewardedId || '')) errors.push(`AdMob 보상형 광고 단위 ID 형식이 아닙니다: ${rewardedId}`);
  if (!testMode && appId === TEST_APP_ID) {
    errors.push('ADMOB_TEST_MODE=false 인데 앱 ID 가 Google 테스트 ID 입니다. 실제 AdMob 앱 ID 를 넣으세요.');
  }
  if (errors.length) {
    throw new Error('[apply-config] ' + errors.join(' / '));
  }

  const runtimeConfig = {
    admob: { testMode, appId, interstitialId, rewardedId },
    ads: {
      interstitialEveryN: Number(raw.ads?.interstitialEveryN ?? 2),
      preloadOnStart: raw.ads?.preloadOnStart !== false,
    },
    billing: { enabled: raw.billing?.enabled !== false },
  };

  // 1) www/native-config.json
  const wwwDir = path.join(root, 'www');
  if (!existsSync(wwwDir)) mkdirSync(wwwDir, { recursive: true });
  writeFileSync(path.join(wwwDir, 'native-config.json'), JSON.stringify(runtimeConfig, null, 2) + '\n', 'utf8');

  // 2) android strings.xml → admob_app_id
  const stringsPath = path.join(root, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml');
  if (existsSync(stringsPath)) {
    let xml = readFileSync(stringsPath, 'utf8');
    const tag = `<string name="admob_app_id">${appId}</string>`;
    if (/<string name="admob_app_id">[^<]*<\/string>/.test(xml)) {
      xml = xml.replace(/<string name="admob_app_id">[^<]*<\/string>/, tag);
    } else {
      xml = xml.replace('</resources>', `    ${tag}\n</resources>`);
    }
    writeFileSync(stringsPath, xml, 'utf8');
  } else {
    console.warn('[apply-config] strings.xml 없음 — android 플랫폼이 아직 생성되지 않았습니다:', stringsPath);
  }

  console.log(`[apply-config] admob appId=${appId} testMode=${testMode} interstitial=${interstitialId} rewarded=${rewardedId}`);
  return runtimeConfig;
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    applyConfig(root);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
