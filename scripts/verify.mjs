#!/usr/bin/env node
// 정적 검증 — 빌드 전에 JS 문법, JSON, 설정 일관성, 상품 ID(37개) ↔ 게임 소스/문서 일치, 필수 파일을 확인합니다.
// 실행: node scripts/verify.mjs   (실패 시 exit code 1)
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP_ID = 'com.aiinvestment.tapgoljanggi';
const APP_NAME = '탑골 장기왕 : 진짜 장기의 시작';
const EXPECTED_PRODUCTS = [
  'ad_free_5900', 'vip_pack_9900', 'taunt_pass_1500', 'char_hidden_5_pack_6900', 'char_hidden_all_pack', 'skin_all_pack',
  'char_hwallyeok_imo_2200', 'char_tapgol_seonsin_2200', 'char_pojangmacha_chonggak_2200', 'char_dongne_nyang_2200', 'char_legend_9dan_2200',
  'char_guanyu_2200', 'char_tapgol_red_2200', 'char_amhaeng_eosa_2200', 'char_gumiho_2200', 'char_alien_3200',
  'char_tapgol_pink_2200', 'char_tapgol_yellow_2200', 'char_zhuge_4900', 'char_samurai_4900',
  'skin_celadon_2200', 'skin_neon_2200', 'skin_jade_2900', 'skin_bottlecap_2200', 'skin_rustic_1900', 'skin_pebble_1500',
  'skin_banchan_1900', 'skin_coin_2200', 'skin_pixel_2200', 'skin_jelly_1900', 'skin_obsidian_2900',
  'coin_10', 'coin_30', 'coin_100', 'nick_change_4900', 'hunsu_5_1100', 'hunsu_25_3900',
];

let passed = 0;
const failures = [];
function check(name, cond, detail) {
  if (cond) { passed += 1; console.log(`  ✅ ${name}`); }
  else { failures.push(name + (detail ? ` — ${detail}` : '')); console.log(`  ❌ ${name}${detail ? ' — ' + detail : ''}`); }
  return !!cond;
}
function read(p) { return readFileSync(path.join(root, p), 'utf8'); }
function exists(p) { return existsSync(path.join(root, p)); }
function walk(dir, out = []) {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) return out;
  for (const name of readdirSync(abs)) {
    const rel = path.join(dir, name);
    if (statSync(path.join(root, rel)).isDirectory()) walk(rel, out);
    else out.push(rel);
  }
  return out;
}

// ── 1. JS 문법 검사 (node --check, ESM 파일은 임시 .mjs 로) ─────────────────
function syntaxCheck(rel) {
  const abs = path.join(root, rel);
  const src = readFileSync(abs, 'utf8');
  const isEsm = /^\s*(import|export)\s/m.test(src);
  if (!isEsm) {
    const r = spawnSync(process.execPath, ['--check', abs], { encoding: 'utf8' });
    return r.status === 0 ? null : (r.stderr || r.stdout || 'syntax error').trim();
  }
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'verify-esm-'));
  try {
    const copy = path.join(tmp, 'check.mjs');
    copyFileSync(abs, copy);
    const r = spawnSync(process.execPath, ['--check', copy], { encoding: 'utf8' });
    return r.status === 0 ? null : (r.stderr || r.stdout || 'syntax error').trim();
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const jsFiles = [
  ...walk('native'),
  ...walk('scripts').filter((f) => f.endsWith('.js') || f.endsWith('.mjs') || f.endsWith('.cjs')),
  ...walk('www/native'),
  ...walk('www/vendor'),
  ...walk('www/src').filter((f) => f.endsWith('.js')),
].filter((f) => f.endsWith('.js') || f.endsWith('.mjs') || f.endsWith('.cjs'));

console.log('▶ JS 문법 (node --check)');
for (const f of jsFiles) {
  const err = syntaxCheck(f);
  check(`node --check ${f}`, !err, err ? err.split('\n').slice(0, 3).join(' ') : '');
}

// ── 2. JSON 파싱 ───────────────────────────────────────────────────────────
console.log('▶ JSON');
for (const f of ['package.json', 'package-lock.json', 'capacitor.config.json', 'native-config.json', 'www/native-config.json', 'www/build-info.json']) {
  let ok = false; let detail = '';
  try { JSON.parse(read(f)); ok = true; } catch (e) { detail = e.message; }
  check(`JSON ${f}`, ok, detail);
}

// ── 3. capacitor.config / Android 프로젝트 일관성 ───────────────────────────
console.log('▶ Capacitor · Android 설정');
const capCfg = JSON.parse(read('capacitor.config.json'));
check('capacitor.config appId', capCfg.appId === APP_ID, capCfg.appId);
check('capacitor.config webDir = www', capCfg.webDir === 'www', String(capCfg.webDir));
check(`capacitor.config appName = ${APP_NAME}`, capCfg.appName === APP_NAME, String(capCfg.appName));

const gradle = exists('android/app/build.gradle') ? read('android/app/build.gradle') : '';
check('android/app/build.gradle namespace', gradle.includes(`namespace = "${APP_ID}"`));
check('android/app/build.gradle applicationId', gradle.includes(`applicationId "${APP_ID}"`));
check('android/app/build.gradle 서명 환경변수 4종', ['KEYSTORE_FILE', 'KEYSTORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD'].every((k) => gradle.includes(k)));
check('android/app/build.gradle keystore 없으면 unsigned (signingConfig 조건부)', gradle.includes('hasReleaseKeystore ? signingConfigs.release : null'));

const manifest = exists('android/app/src/main/AndroidManifest.xml') ? read('android/app/src/main/AndroidManifest.xml') : '';
check('AndroidManifest AdMob APPLICATION_ID meta-data', manifest.includes('com.google.android.gms.ads.APPLICATION_ID') && manifest.includes('@string/admob_app_id'));
check('AndroidManifest BILLING 권한', manifest.includes('com.android.vending.BILLING'));
check('AndroidManifest INTERNET 권한', manifest.includes('android.permission.INTERNET'));

const strings = exists('android/app/src/main/res/values/strings.xml') ? read('android/app/src/main/res/values/strings.xml') : '';
check('strings.xml app_name', strings.includes(`<string name="app_name">${APP_NAME}</string>`));
const nativeCfg = JSON.parse(read('native-config.json'));
const wwwCfg = JSON.parse(read('www/native-config.json'));
check('strings.xml admob_app_id == native-config appId', strings.includes(`<string name="admob_app_id">${nativeCfg.admob.appId}</string>`), nativeCfg.admob.appId);
check('www/native-config.json == native-config.json (admob)', JSON.stringify(wwwCfg.admob) === JSON.stringify(nativeCfg.admob));

check('MainActivity.java 패키지 경로', exists(`android/app/src/main/java/${APP_ID.replace(/\./g, '/')}/MainActivity.java`));

// ── 4. www 구성 + index.html 브리지 삽입 + main.js 네이티브 패치 ────────────
console.log('▶ www (WebView 자산) · main.js 패치');
const indexHtml = exists('www/index.html') ? read('www/index.html') : '';
check('www/index.html 존재', !!indexHtml);
for (const asset of ['./vendor/capacitor.js', './vendor/admob-plugin.js', './vendor/native-purchases-plugin.js', './native/native-bridge.js']) {
  check(`index.html → ${asset} 참조`, indexHtml.includes(`src="${asset}"`));
  check(`www/${asset.slice(2)} 파일 존재`, exists('www/' + asset.slice(2)));
}
check('브리지 스크립트가 앱 모듈(./src/main.js)보다 먼저', (() => {
  const bridgeIdx = indexHtml.indexOf('./native/native-bridge.js');
  const moduleIdx = indexHtml.indexOf('<script type="module" src="./src/main.js">');
  return bridgeIdx > 0 && moduleIdx > 0 && bridgeIdx < moduleIdx;
})());

const mainJs = read('www/src/main.js');
const countOf = (needle) => mainJs.split(needle).length - 1;
check('main.js: __nativeAdsApi 헬퍼 존재', mainJs.includes('function __nativeAdsApi()'));
check('main.js: __nativeBuy 헬퍼 존재', mainJs.includes('function __nativeBuy(key, label)'));
check('main.js: 전면광고 showAdOverlay → 네이티브 우선 패치', mainJs.includes("if (__na && typeof __na.showInterstitial === 'function' && !window.__tapgolAdFallback)"));
check('main.js: 별 +1(#star-ad-btn) → 보상형 패치', mainJs.includes('광고를 끝까지 보면 별을 받을 수 있어요'));
check('main.js: 캐릭터 무료 체험(#mc-trial) → 보상형 패치', mainJs.includes('광고를 끝까지 보면 무료 체험을 시작할 수 있어요'));
check('main.js: __nativeBuy 호출 10곳 이상', countOf('__nativeBuy(') >= 10, String(countOf('__nativeBuy(')));
check('main.js: 캐릭터/스킨/상점/대사권/엽전 결제 패치 모두 존재', [
  "__nativeBuy(`hidden:${c.id}`, c.name)",
  "__nativeBuy('hiddenpack', '히든 5종 팩')",
  "__nativeBuy('hiddenallpack', '전체 히든 14종 팩')",
  "__nativeBuy('skinpack', '유료 11종 스킨 팩')",
  "__nativeBuy(`skin:${id}`, skinById(id).name)",
  "__nativeBuy('voice', '커스텀 도발 대사권')",
  "__nativeBuy('vip', '탑골 VIP 팩')",
  "__nativeBuy(`coin:${pack.coins}`, `엽전 ${pack.coins}개`)",
  "__nativeBuy('hunsu:5', __label)",
  "__nativeBuy('hunsu:25', __label)",
].every((s) => mainJs.includes(s)));
check('main.js: 게임의 기존 테스트 훅 window.__TAPGOL__.grant 유지', mainJs.includes('window.__TAPGOL__ = {'));

// ── 5. 인앱 상품 ID (브리지 ↔ 문서 ↔ 게임 소스) ─────────────────────────────
console.log('▶ 인앱 상품 ID (37개)');
const bridgeSrc = read('native/native-bridge.js');
const block = (bridgeSrc.match(/var PRODUCTS = \{([\s\S]*?)\n  \};/) || [])[1] || '';
const defs = {};
for (const m of block.matchAll(/^\s{4}([a-z][a-z0-9_]*):\s*\{ key: '([^']+)', price: (\d+), consumable: (true|false)/gm)) {
  defs[m[1]] = { key: m[2], price: Number(m[3]), consumable: m[4] === 'true' };
}
const bridgeIds = Object.keys(defs);
check(`브리지 상품 ID ${EXPECTED_PRODUCTS.length}개 (중복 없음)`, bridgeIds.length === EXPECTED_PRODUCTS.length && new Set(bridgeIds).size === bridgeIds.length, String(bridgeIds.length));
check('기대 상품 ID 목록과 정확히 일치', JSON.stringify([...bridgeIds].sort()) === JSON.stringify([...EXPECTED_PRODUCTS].sort()), bridgeIds.filter((id) => !EXPECTED_PRODUCTS.includes(id)).join(',') || 'missing: ' + EXPECTED_PRODUCTS.filter((id) => !bridgeIds.includes(id)).join(','));
check('모든 상품 ID Play 규칙(소문자·숫자·_, ≤40자)', bridgeIds.every((id) => /^[a-z][a-z0-9_]*$/.test(id) && id.length <= 40));
check('소모성 6개 / 비소모성 31개', Object.values(defs).filter((d) => d.consumable).length === 6 && Object.values(defs).filter((d) => !d.consumable).length === 31);

const inappDoc = exists('INAPP_PRODUCTS.md') ? read('INAPP_PRODUCTS.md') : '';
check('INAPP_PRODUCTS.md 존재', !!inappDoc);
check('INAPP_PRODUCTS.md 에 37개 ID 모두', EXPECTED_PRODUCTS.every((id) => inappDoc.includes(id)), EXPECTED_PRODUCTS.filter((id) => !inappDoc.includes(id)).join(','));
const readme = exists('README_RELEASE.md') ? read('README_RELEASE.md') : '';
check('README_RELEASE.md 에 37개 ID 모두 (인앱 상품 ID 전체 표)', EXPECTED_PRODUCTS.every((id) => readme.includes(id)), EXPECTED_PRODUCTS.filter((id) => !readme.includes(id)).join(','));

// 게임 소스(../src)가 옆에 있으면 실제 캐릭터·스킨·엽전 가격과 대조 (CI 단독 저장소에서는 건너뜀)
const gameSrc = path.resolve(root, '..');
if (existsSync(path.join(gameSrc, 'src', 'characters.js'))) {
  console.log('▶ 게임 소스와 상품 가격 대조 (../src)');
  const charsSrc = readFileSync(path.join(gameSrc, 'src', 'characters.js'), 'utf8');
  const chars = {};
  for (const line of charsSrc.split('\n')) {
    const m = line.match(/id: '([a-z0-9_]+)'.*hidden: (true|false), price: (\d+)/);
    if (m) chars[m[1]] = { hidden: m[2] === 'true', price: Number(m[3]) };
  }
  const hiddenIds = Object.keys(chars).filter((id) => chars[id].hidden && chars[id].price > 0);
  check('characters.js 히든 유료 캐릭터 14종', hiddenIds.length === 14, String(hiddenIds.length));
  const bridgeHidden = Object.entries(defs).filter(([, d]) => d.key.startsWith('hidden:'));
  check('브리지 히든 캐릭터 14종 == characters.js 유료 히든', bridgeHidden.length === 14 && hiddenIds.every((cid) => bridgeHidden.some(([, d]) => d.key === 'hidden:' + cid && d.price === chars[cid].price)), bridgeHidden.map(([id, d]) => `${id}:${d.key}:${d.price}`).join(','));

  const skinsSrc = readFileSync(path.join(gameSrc, 'src', 'skins.js'), 'utf8');
  const skins = {};
  for (const line of skinsSrc.split('\n')) {
    const m = line.match(/id: '([a-z0-9_]+)', name: '[^']+', price: (\d+), paid: (true|false)/);
    if (m) skins[m[1]] = { price: Number(m[2]), paid: m[3] === 'true' };
  }
  const paidSkins = Object.keys(skins).filter((id) => skins[id].paid);
  check('skins.js 유료 스킨 11종', paidSkins.length === 11, String(paidSkins.length));
  const bridgeSkins = Object.entries(defs).filter(([, d]) => d.key.startsWith('skin:') && d.key !== 'skin:ui');
  check('브리지 스킨 11종 == skins.js 유료 스킨(가격 포함)', bridgeSkins.length === 11 && paidSkins.every((sid) => bridgeSkins.some(([, d]) => d.key === 'skin:' + sid && d.price === skins[sid].price)), bridgeSkins.map(([id, d]) => `${id}:${d.price}`).join(','));

  const econSrc = readFileSync(path.join(gameSrc, 'src', 'economy.js'), 'utf8');
  const packs = Array.from(econSrc.matchAll(/\{ coins: (\d+), price: (\d+) \}/g)).map((m) => ({ coins: Number(m[1]), price: Number(m[2]) }));
  check('economy.js COIN_PACKS 3종 == coin_10/30/100 가격', packs.length === 3 && packs.every((p) => defs['coin_' + p.coins] && defs['coin_' + p.coins].price === p.price), JSON.stringify(packs));

  const mainSrc = readFileSync(path.join(gameSrc, 'src', 'main.js'), 'utf8');
  check('main.js 가격 상수 일치 (adfree 5900 · vip 9900 · voice 1500 · nick 4900)', mainSrc.includes("key: 'adfree', name: '광고 제거 단품', price: 5900") && mainSrc.includes("key: 'vip', name: '탑골 VIP 팩', price: 9900") && mainSrc.includes("key: 'voice', name: '커스텀 도발 대사권', price: 1500") && mainSrc.includes('const NICK_CHANGE_PRICE = 4900;'));
  check('characters.js 팩 가격 상수 (5종 팩 6900 · 전체 팩 11900)', charsSrc.includes('HIDDEN_PACK_PRICE = 6900') && charsSrc.includes('HIDDEN_ALL_PACK_PRICE = 11900'));
  check('skins.js 스킨 팩 가격 상수 (11900)', skinsSrc.includes('SKIN_PACK_PRICE = 11900'));
  check('브리지 단품/팩 가격 일치', defs.ad_free_5900.price === 5900 && defs.vip_pack_9900.price === 9900 && defs.taunt_pass_1500.price === 1500 && defs.nick_change_4900.price === 4900 && defs.char_hidden_5_pack_6900.price === 6900 && defs.char_hidden_all_pack.price === 11900 && defs.skin_all_pack.price === 11900);
  check('브리지 훈수 가격 일치 (5회 1100 · 25회 3900)', defs.hunsu_5_1100.price === 1100 && defs.hunsu_25_3900.price === 3900);
} else {
  console.log('▶ 게임 소스 대조 건너뜀 (../src 없음 — Android 저장소 단독 체크아웃)');
}

// ── 6. GitHub Actions 워크플로 ──────────────────────────────────────────────
console.log('▶ GitHub Actions 워크플로');
const wfPath = '.github/workflows/build-aab.yml';
check('워크플로 파일 존재', exists(wfPath));
const wf = exists(wfPath) ? read(wfPath) : '';
for (const s of ['ANDROID_KEYSTORE_BASE64', 'KEYSTORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD']) check(`워크플로 시크릿 ${s}`, wf.includes(`secrets.${s}`));
check('워크플로 runs-on ubuntu-latest', wf.includes('runs-on: ubuntu-latest'));
check('워크플로 JDK 21', /java-version:\s*['"]?21['"]?/.test(wf));
check('워크플로 Android platform 37.0', wf.includes('platforms;android-37.0'));
check('워크플로 bundleRelease', wf.includes('bundleRelease'));
check('워크플로 upload-artifact', wf.includes('actions/upload-artifact'));
check('워크플로 정적 검증(npm run verify) 단계', wf.includes('npm run verify'));

// ── 7. 릴리스 문서 ──────────────────────────────────────────────────────────
console.log('▶ 릴리스 문서');
check('README_RELEASE.md 존재', exists('README_RELEASE.md'));
for (const s of ['ANDROID_KEYSTORE_BASE64', 'KEYSTORE_PASSWORD', 'KEY_ALIAS', 'KEY_PASSWORD']) check(`README_RELEASE.md 시크릿 ${s}`, readme.includes(s));
check('README_RELEASE.md 에 AdMob 교체 위치(native-config.json)', readme.includes('native-config.json'));
check('README_RELEASE.md 에 앱 패키지명', readme.includes(APP_ID));

// ── 결과 ────────────────────────────────────────────────────────────────────
console.log(`\n결과: 통과 ${passed} / 실패 ${failures.length}`);
if (failures.length) {
  console.log('실패 항목:'); for (const f of failures) console.log(' - ' + f);
  process.exit(1);
}
console.log('✅ 탑골 장기왕 android-app 정적 검증 통과');
