#!/usr/bin/env node
// 네이티브 브리지 스모크 테스트 (Node vm, 외부 의존성 없음)
//   vendor/capacitor.js → admob-plugin.js → native-purchases-plugin.js → native/native-bridge.js 를
//   가짜 Capacitor 네이티브 브리지 환경에서 실제 순서대로 실행해 AdMob·결제·지급 키 매핑을 검증합니다.
// 실행: node scripts/smoke-bridge.mjs
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const www = path.join(root, 'www');
const EXPECTED_COUNT = 37;

let passed = 0;
const fails = [];
function expect(name, cond, detail) {
  if (cond) { passed += 1; console.log(`  ✅ ${name}`); }
  else { fails.push(name + (detail ? ' — ' + detail : '')); console.log(`  ❌ ${name}${detail ? ' — ' + detail : ''}`); }
}

function createBrowserContext({ native }) {
  const storage = new Map();
  const logs = [];
  const listeners = {};
  let callbackSeq = 0;
  const win = {};
  win.window = win; win.self = win; win.globalThis = win;
  win.console = { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push(a.join(' ')), error: (...a) => logs.push(a.join(' ')) };
  win.setTimeout = (fn, ms) => { const t = globalThis.setTimeout(fn, Math.min(ms || 0, 5)); if (t.unref) t.unref(); return t; };
  win.clearTimeout = (t) => { try { globalThis.clearTimeout(t); } catch (e) { /* ignore */ } };
  win.setInterval = (fn, ms) => { const t = globalThis.setInterval(fn, ms); if (t.unref) t.unref(); return t; };
  win.clearInterval = (t) => { try { globalThis.clearInterval(t); } catch (e) { /* ignore */ } };
  win.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  };
  win.fetch = async (url) => {
    if (String(url).includes('native-config.json')) return { ok: true, json: async () => JSON.parse(readFileSync(path.join(www, 'native-config.json'), 'utf8')) };
    throw new Error('unexpected fetch ' + url);
  };
  win.location = { search: '', reload: () => {} };
  win.navigator = { userAgent: 'node' };
  win.document = {
    readyState: 'complete',
    documentElement: { lang: 'ko' },
    getElementById: () => null,
    addEventListener: () => {},
    createElement: () => ({ style: {}, classList: { add() {}, remove() {} } }),
    body: { appendChild() {} },
  };
  const grants = [];
  win.__TAPGOL__ = { grant: (key) => { grants.push(key); }, state: () => ({}) };

  const nativeCalls = [];
  const purchased = new Set();
  if (native) {
    win.androidBridge = { postMessage() {} };
    win.Capacitor = {
      nativePromise(plugin, method, options) {
        nativeCalls.push({ plugin, method, options });
        return new Promise((resolve, reject) => {
          globalThis.setTimeout(() => {
            try {
              switch (plugin + '.' + method) {
                case 'AdMob.requestConsentInfo': resolve({ status: 'NOT_REQUIRED', canRequestAds: true, isConsentFormAvailable: false }); break;
                case 'AdMob.initialize': resolve(); break;
                case 'AdMob.prepareInterstitial': resolve({ adUnitId: options && options.adId }); break;
                case 'AdMob.showInterstitial': (listeners.interstitialAdDismissed || []).forEach((fn) => fn({})); resolve(); break;
                case 'AdMob.prepareRewardVideoAd': resolve({ adUnitId: options && options.adId }); break;
                case 'AdMob.showRewardVideoAd': resolve({ type: 'reward', amount: 1 }); break;
                case 'NativePurchases.isBillingSupported': resolve({ isBillingSupported: true }); break;
                case 'NativePurchases.getProducts':
                  resolve({ products: (options.productIdentifiers || []).map((id) => ({ identifier: id, title: id, description: '', price: 1000, priceString: '₩1,000', currencyCode: 'KRW' })) }); break;
                case 'NativePurchases.getPurchases':
                  resolve({ purchases: [{ productIdentifier: 'ad_free_5900' }, { productIdentifier: 'coin_10' }, { productIdentifier: 'char_samurai_4900' }] }); break;
                case 'NativePurchases.purchaseProduct': {
                  const id = options.productIdentifier;
                  const isConsumable = !!options.isConsumable;
                  if (!isConsumable && purchased.has(id)) { const e = new Error('Item already owned'); e.code = 'ITEM_ALREADY_OWNED'; reject(e); break; }
                  if (!isConsumable) purchased.add(id);
                  resolve({ productIdentifier: id, purchaseToken: 'tok-' + id + '-' + purchased.size, transactionId: 'tx-' + id, productType: 'inapp', isAcknowledged: true });
                  break;
                }
                default: reject(new Error('fake native: unhandled ' + plugin + '.' + method));
              }
            } catch (e) { reject(e); }
          }, 0);
        });
      },
      nativeCallback(plugin, method, options, callback) {
        const id = 'cb' + (++callbackSeq);
        if (method === 'addListener') { (listeners[options.eventName] = listeners[options.eventName] || []).push(callback); return id; }
        return id;
      },
      PluginHeaders: [
        { name: 'AdMob', methods: [
          { name: 'requestConsentInfo', rtype: 'promise' }, { name: 'showConsentForm', rtype: 'promise' },
          { name: 'initialize', rtype: 'promise' }, { name: 'prepareInterstitial', rtype: 'promise' },
          { name: 'showInterstitial', rtype: 'promise' }, { name: 'prepareRewardVideoAd', rtype: 'promise' },
          { name: 'showRewardVideoAd', rtype: 'promise' }, { name: 'addListener', rtype: 'callback' },
          { name: 'removeListener', rtype: 'promise' },
        ] },
        { name: 'NativePurchases', methods: [
          { name: 'isBillingSupported', rtype: 'promise' }, { name: 'getProducts', rtype: 'promise' },
          { name: 'getPurchases', rtype: 'promise' }, { name: 'purchaseProduct', rtype: 'promise' },
          { name: 'acknowledgePurchase', rtype: 'promise' }, { name: 'consumePurchase', rtype: 'promise' },
          { name: 'restorePurchases', rtype: 'promise' },
        ] },
      ],
    };
  }
  return { win, storage, logs, grants, nativeCalls, listeners };
}

function loadFile(ctx, rel) {
  vm.runInContext(readFileSync(path.join(www, rel), 'utf8'), ctx, { filename: rel });
}

const flush = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };

// ══════════════════════ 1) 네이티브(Android WebView) 모드 ══════════════════════
console.log('▶ 네이티브 모드 (가짜 Capacitor 브리지)');
{
  const env = createBrowserContext({ native: true });
  const ctx = vm.createContext(env.win);
  vm.runInContext(`window.Capacitor.isNativePlatform = () => true; window.Capacitor.getPlatform = () => 'android';`, ctx);
  for (const f of ['vendor/capacitor.js', 'vendor/admob-plugin.js', 'vendor/native-purchases-plugin.js', 'native/native-bridge.js']) loadFile(ctx, f);
  await flush();
  await new Promise((r) => setTimeout(r, 30));
  await flush();

  const api = env.win.__TAPGOL_NATIVE__;
  const ads = env.win.__TAPGOL_NATIVE_ADS__;
  expect('__TAPGOL_NATIVE__ 존재', !!api);
  expect('__TAPGOL_NATIVE_ADS__ 존재', !!ads);
  expect('native=true', api && api.native === true);
  expect('billingAvailable', api && api.available === true);
  expect('상품 37개 정의', Object.keys(api.products).length === EXPECTED_COUNT, String(Object.keys(api.products).length));
  expect('모든 상품 ID Play 규칙(소문자·숫자·_, ≤40자)', Object.keys(api.products).every((id) => /^[a-z][a-z0-9_]*$/.test(id) && id.length <= 40));

  // 상품 조회
  const prods = await api.getProducts();
  expect('getProducts → 37개', Object.keys(prods).length === EXPECTED_COUNT, String(Object.keys(prods).length));

  // 보유 복원: 비소모성(ad_free_5900, char_samurai_4900)만 grant → adfree, hidden:samurai (coin_10 소모성 제외)
  const restored = await api.restore();
  expect('restore() 는 비소모성만 grant (adfree, hidden:samurai)', env.grants.includes('adfree') && env.grants.includes('hidden:samurai'), JSON.stringify(env.grants));
  expect('restore() 는 소모성(coin_10)을 재지급하지 않음', !env.grants.includes('coin:10'));

  // 광고
  const rw = await ads.showRewarded();
  expect('showRewarded → { rewarded:true }', rw.rewarded === true, JSON.stringify(rw));
  const it = await ads.showInterstitial();
  expect('showInterstitial → { shown:true }', it.shown === true, JSON.stringify(it));
  const seq = env.nativeCalls.filter((c) => c.plugin === 'AdMob').map((c) => c.method);
  expect('AdMob 순서: consent → initialize → prepare → show', seq[0] === 'requestConsentInfo' && seq.indexOf('initialize') > 0 && seq.indexOf('prepareRewardVideoAd') > seq.indexOf('initialize') && seq.indexOf('showRewardVideoAd') > seq.indexOf('prepareRewardVideoAd'), seq.join(' > '));
  expect('AdMob initialize 1회', seq.filter((m) => m === 'initialize').length === 1);

  // 결제 키 → Play 상품 ID → grant 키 매핑 (대표 케이스 전부)
  const cases = [
    ['adfree', 'ad_free_5900', 'adfree', false],
    ['vip', 'vip_pack_9900', 'vip', false],
    ['voice', 'taunt_pass_1500', 'voice', false],
    ['hiddenpack', 'char_hidden_5_pack_6900', 'hiddenpack', false],
    ['hiddenallpack', 'char_hidden_all_pack', 'hiddenallpack', false],
    ['skinpack', 'skin_all_pack', 'skinpack', false],
    ['hidden:samurai', 'char_samurai_4900', 'hidden:samurai', false],
    ['hidden:zhuge_liang', 'char_zhuge_4900', 'hidden:zhuge_liang', false],
    ['hidden:alien_king', 'char_alien_3200', 'hidden:alien_king', false],
    ['skin:pebble', 'skin_pebble_1500', 'skin:pebble', false],
    ['skin:obsidian', 'skin_obsidian_2900', 'skin:obsidian', false],
    ['coin:10', 'coin_10', 'coin:10', true],
    ['coin:30', 'coin_30', 'coin:30', true],
    ['coin:100', 'coin_100', 'coin:100', true],
    ['nickticket', 'nick_change_4900', 'nickticket', true],
    ['hunsu5', 'hunsu_5_1100', 'hunsu:5', true],
    ['hunsu25', 'hunsu_25_3900', 'hunsu:25', true],
  ];
  for (const [input, pid, grantKey, consumable] of cases) {
    const before = env.grants.length;
    const res = await api.purchaseByKey(input);
    const call = env.nativeCalls.filter((c) => c.plugin === 'NativePurchases' && c.method === 'purchaseProduct').slice(-1)[0];
    const ok = res && res.ok && res.productId === pid && res.key === grantKey && env.grants.length === before + 1 && env.grants[env.grants.length - 1] === grantKey && call && call.options.productIdentifier === pid && call.options.isConsumable === consumable;
    expect(`purchaseByKey('${input}') → ${pid} → grant('${grantKey}')${consumable ? ' [소모성]' : ''}`, ok, JSON.stringify({ res, call: call && call.options }));
  }

  // 이미 보유(ITEM_ALREADY_OWNED) → 보유 복원 처리
  const again = await api.purchaseByKey('adfree');
  expect('이미 보유(ITEM_ALREADY_OWNED) → ok + alreadyOwned', again.ok === true && again.alreadyOwned === true, JSON.stringify(again));

  // 알 수 없는 키
  const unknown = await api.purchaseByKey('no_such_key');
  expect('알 수 없는 키 → UNKNOWN_PRODUCT', unknown.ok === false && unknown.reason === 'UNKNOWN_PRODUCT', JSON.stringify(unknown));

  // 모든 상품의 grant 키가 게임 __TAPGOL__.grant 가 아는 형식인지 (adfree/vip/voice/hiddenpack/hiddenallpack/skinpack/hidden:<id>/skin:<id>/hunsu:<n>/nickticket/coin:<n>)
  const grantable = /^(adfree|vip|voice|hiddenpack|hiddenallpack|skinpack|hidden:[a-z0-9_]+|skin:[a-z0-9_]+|hunsu:\d+|nickticket|coin:\d+)$/;
  const badKeys = Object.keys(api.products).map((id) => api.products[id].key).filter((k) => !grantable.test(k));
  expect('37개 상품의 지급 키가 모두 __TAPGOL__.grant 지원 형식', badKeys.length === 0, badKeys.join(','));

  // 상점 data-p 별칭 (hunsu5/hunsu25)
  expect('상점 별칭 hunsu5/hunsu25 → 상품 매핑', api.keyIndex.hunsu5 === 'hunsu_5_1100' && api.keyIndex.hunsu25 === 'hunsu_25_3900');
  expect('마지막 구매 기록 저장', !!env.storage.get('tapgol_janggi_last_purchase_v1'));
  expect('치명적 로그 없음', !env.logs.some((l) => /error/i.test(l)), env.logs.filter((l) => /error/i.test(l)).join(' | '));
}

// ══════════════════════ 2) 일반 웹 모드 (Capacitor 없음) ══════════════════════
console.log('▶ 일반 웹 모드 (브리지 no-op 확인)');
{
  const env = createBrowserContext({ native: false });
  const ctx = vm.createContext(env.win);
  loadFile(ctx, 'native/native-bridge.js');
  await flush();
  expect('웹에서는 __TAPGOL_NATIVE__ = null', env.win.__TAPGOL_NATIVE__ === null);
  expect('웹에서는 __TAPGOL_NATIVE_ADS__ = null', env.win.__TAPGOL_NATIVE_ADS__ === null);
}

console.log(`\n결과: 통과 ${passed} / 실패 ${fails.length}`);
if (fails.length) { for (const f of fails) console.log(' - ' + f); process.exit(1); }
console.log('✅ 탑골 장기왕 네이티브 브리지 스모크 테스트 통과');
