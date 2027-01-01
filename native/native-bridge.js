/*!
 * 탑골 장기왕 : 진짜 장기의 시작 — Android(Capacitor 9) 네이티브 브리지
 * ---------------------------------------------------------------------------
 * www/index.html 에서 앱 모듈(./src/main.js)보다 먼저 실행됩니다.
 * (vendor/capacitor.js → vendor/admob-plugin.js → vendor/native-purchases-plugin.js 뒤)
 *
 *  1) AdMob (@capacitor-community/admob 9.1.2)
 *     - 전면 광고 : window.__TAPGOL_NATIVE_ADS__.showInterstitial()
 *                   → AI 연습전 "2판 종료마다 1회" 등 main.js 의 showAdOverlay() 자리에서 호출
 *                   → 광고 제거(adfree) / VIP 보유 시 main.js 의 adFreeActive() 가 아예 호출하지 않음
 *     - 보상형   : window.__TAPGOL_NATIVE_ADS__.showRewarded()
 *                   → "📺 광고 보고 별 +1"(#star-ad-btn), "📺 광고 보고 1판 무료 체험"(#mc-trial) 에서 호출
 *  2) Google Play 인앱 결제 (@capgo/native-purchases 9.0.2 · Play Billing 9.1.0)
 *     - 상품 37개 (INAPP_PRODUCTS.md) — Play 상품 ID ↔ 게임 __TAPGOL__.grant() 키 매핑
 *     - 결제 성공 → window.__TAPGOL__.grant(key) 로 즉시 반영 (게임의 기존 지급 훅 그대로 사용)
 *     - 앱 시작 시 보유 복원(getPurchases) → 비소모성 상품을 grant 로 재적용
 *
 * AdMob 앱 ID·광고 단위 ID·테스트 모드는 android-app/native-config.json 한 곳에서 바꾸고
 * `node scripts/apply-config.mjs` 를 실행하면 www/native-config.json 과 strings.xml 에 반영됩니다.
 * (지금 값은 Google 공식 테스트 ID)
 */
(function () {
  'use strict';

  // ── 0. 기본 설정 (native-config.json 을 못 읽었을 때의 안전한 기본값 = Google 테스트 ID) ──
  var DEFAULT_CONFIG = {
    admob: {
      testMode: true,
      appId: 'ca-app-pub-3940256099942544~3347511713',
      interstitialId: 'ca-app-pub-3940256099942544/1033173712',
      rewardedId: 'ca-app-pub-3940256099942544/5224354917'
    },
    ads: { interstitialEveryN: 2, preloadOnStart: true },
    billing: { enabled: true }
  };

  // ── 1. 인앱 상품 정의 (Google Play Console 에 똑같은 ID 로 등록) ──────────────
  //  key        : 게임 window.__TAPGOL__.grant(key) 에 넘기는 지급 키 (main.js 의 테스트 훅과 동일)
  //  consumable : true → 결제 즉시 consume(재구매 가능: 엽전·훈수·닉네임 변경권)
  //               false → acknowledge 후 영구 보유(복원 대상)
  var PRODUCTS = {
    // ── 단품·팩 (영구, 비소모성) ──
    ad_free_5900: { key: 'adfree', price: 5900, consumable: false, title: '광고 제거 단품', titleEn: 'Remove Ads' },
    vip_pack_9900: { key: 'vip', price: 9900, consumable: false, title: '탑골 VIP 팩', titleEn: 'Tapgol VIP Pack' },
    taunt_pass_1500: { key: 'voice', price: 1500, consumable: false, title: '커스텀 도발 대사권', titleEn: 'Custom Taunt Pass' },
    char_hidden_5_pack_6900: { key: 'hiddenpack', price: 6900, consumable: false, title: '히든 14종 중 5종 팩', titleEn: 'Hidden Characters 5-Pack' },
    char_hidden_all_pack: { key: 'hiddenallpack', price: 11900, consumable: false, title: '전체 히든 14종 팩', titleEn: 'All 14 Hidden Characters Pack' },
    skin_all_pack: { key: 'skinpack', price: 11900, consumable: false, title: '유료 11종 올인원 스킨 팩', titleEn: 'All 11 Paid Skins Pack' },
    // ── 히든 캐릭터 14종 개별 (영구) ──
    char_hwallyeok_imo_2200: { key: 'hidden:hwallyeok_imo', price: 2200, consumable: false, title: '활력 이모', titleEn: 'Vitality Auntie' },
    char_tapgol_seonsin_2200: { key: 'hidden:tapgol_seonsin', price: 2200, consumable: false, title: '탑골 신선', titleEn: 'Tapgol Sage' },
    char_pojangmacha_chonggak_2200: { key: 'hidden:pojangmacha_chonggak', price: 2200, consumable: false, title: '포장마차 총각', titleEn: 'Pojangmacha Guy' },
    char_dongne_nyang_2200: { key: 'hidden:dongne_nyang', price: 2200, consumable: false, title: '동네 냥이', titleEn: 'Neighborhood Cat' },
    char_legend_9dan_2200: { key: 'hidden:legend_9dan', price: 2200, consumable: false, title: '전설의 9단', titleEn: 'Legend 9-Dan' },
    char_guanyu_2200: { key: 'hidden:guanyu', price: 2200, consumable: false, title: '관우', titleEn: 'Guan Yu' },
    char_tapgol_red_2200: { key: 'hidden:tapgol_red', price: 2200, consumable: false, title: '탑골 레드', titleEn: 'Tapgol Red' },
    char_amhaeng_eosa_2200: { key: 'hidden:amhaeng_eosa', price: 2200, consumable: false, title: '조선 암행어사', titleEn: 'Royal Inspector' },
    char_gumiho_2200: { key: 'hidden:gumiho', price: 2200, consumable: false, title: '구미호 누님', titleEn: 'Nine-Tails Gumiho' },
    char_alien_3200: { key: 'hidden:alien_king', price: 3200, consumable: false, title: '외계 장기왕', titleEn: 'Alien Janggi King' },
    char_tapgol_pink_2200: { key: 'hidden:tapgol_pink', price: 2200, consumable: false, title: '탑골 핑크', titleEn: 'Tapgol Pink' },
    char_tapgol_yellow_2200: { key: 'hidden:tapgol_yellow', price: 2200, consumable: false, title: '탑골 옐로우', titleEn: 'Tapgol Yellow' },
    char_zhuge_4900: { key: 'hidden:zhuge_liang', price: 4900, consumable: false, title: '제갈량', titleEn: 'Zhuge Liang' },
    char_samurai_4900: { key: 'hidden:samurai', price: 4900, consumable: false, title: '흑염 사무라이', titleEn: 'Black Flame Samurai' },
    // ── 장기알 스킨 11종 개별 (영구) ──
    skin_celadon_2200: { key: 'skin:celadon', price: 2200, consumable: false, title: '청자·백자 도자기', titleEn: 'Celadon Porcelain' },
    skin_neon_2200: { key: 'skin:neon', price: 2200, consumable: false, title: '네온 사이버', titleEn: 'Neon Cyber' },
    skin_jade_2900: { key: 'skin:jade', price: 2900, consumable: false, title: '황금 용상 옥알', titleEn: 'Golden Jade' },
    skin_bottlecap_2200: { key: 'skin:bottlecap', price: 2200, consumable: false, title: '병뚜껑 장기알', titleEn: 'Bottle Cap' },
    skin_rustic_1900: { key: 'skin:rustic', price: 1900, consumable: false, title: '거친 수제 나무알', titleEn: 'Rustic Wood' },
    skin_pebble_1500: { key: 'skin:pebble', price: 1500, consumable: false, title: '신문지 돌멩이', titleEn: 'Newsprint Pebble' },
    skin_banchan_1900: { key: 'skin:banchan', price: 1900, consumable: false, title: '단무지·고추장알', titleEn: 'Pickled Radish & Chili' },
    skin_coin_2200: { key: 'skin:coin', price: 2200, consumable: false, title: '금·은 동전알', titleEn: 'Gold & Silver Coin' },
    skin_pixel_2200: { key: 'skin:pixel', price: 2200, consumable: false, title: '8비트 픽셀알', titleEn: '8-Bit Pixel' },
    skin_jelly_1900: { key: 'skin:jelly', price: 1900, consumable: false, title: '마블 젤리알', titleEn: 'Marble Jelly' },
    skin_obsidian_2900: { key: 'skin:obsidian', price: 2900, consumable: false, title: '흑금패', titleEn: 'Obsidian Gold' },
    // ── 소모성 (구매할 때마다 지급) ──
    coin_10: { key: 'coin:10', price: 3000, consumable: true, title: '엽전 10개', titleEn: '10 Coins' },
    coin_30: { key: 'coin:30', price: 8500, consumable: true, title: '엽전 30개', titleEn: '30 Coins' },
    coin_100: { key: 'coin:100', price: 25000, consumable: true, title: '엽전 100개', titleEn: '100 Coins' },
    nick_change_4900: { key: 'nickticket', price: 4900, consumable: true, title: '닉네임 변경권 (1회용)', titleEn: 'Nickname Change Ticket' },
    hunsu_5_1100: { key: 'hunsu:5', price: 1100, consumable: true, title: '훈수 5회', titleEn: 'Hints x5' },
    hunsu_25_3900: { key: 'hunsu:25', price: 3900, consumable: true, title: '훈수 25회', titleEn: 'Hints x25' }
  };
  // main.js 상점 버튼의 data-p 값 → 지급 키 별칭 (hunsu5/hunsu25 는 상점 버튼 이름)
  var KEY_ALIASES = { hunsu5: 'hunsu:5', hunsu25: 'hunsu:25' };
  var LAST_PURCHASE_KEY = 'tapgol_janggi_last_purchase_v1';

  function buildKeyIndex() {
    var map = {};
    Object.keys(PRODUCTS).forEach(function (pid) { map[PRODUCTS[pid].key] = pid; });
    Object.keys(KEY_ALIASES).forEach(function (alias) { if (!map[alias] && map[KEY_ALIASES[alias]]) map[alias] = map[KEY_ALIASES[alias]]; });
    return map;
  }
  var KEY_TO_PRODUCT = buildKeyIndex();

  // ── 2. 플랫폼/플러그인 감지 (일반 브라우저에서는 아무 것도 하지 않음) ─────────
  var win = typeof window !== 'undefined' ? window : {};
  var cap = win.Capacitor || null;
  var isNative = !!(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  var plugins = (cap && cap.Plugins) || {};
  var AdMob = isNative ? (plugins.AdMob || null) : null;
  var Billing = isNative ? (plugins.NativePurchases || null) : null;

  function log() {
    try { var a = Array.prototype.slice.call(arguments); a.unshift('[tapgol-native]'); console.log.apply(console, a); } catch (e) { /* ignore */ }
  }
  function warn() {
    try { var a = Array.prototype.slice.call(arguments); a.unshift('[tapgol-native]'); console.warn.apply(console, a); } catch (e) { /* ignore */ }
  }
  function codeOf(err) { return err ? String(err.code || err.message || err) : 'UNKNOWN'; }
  function isCancelError(err) {
    var c = codeOf(err).toUpperCase();
    return c.indexOf('USER_CANCELED') >= 0 || c.indexOf('USER_CANCELLED') >= 0 || c.indexOf('REWARDED_AD_CANCELLED') >= 0 || c.indexOf('CANCEL') >= 0;
  }

  // ── 3. 설정 로드 (www/native-config.json) ────────────────────────────────
  var configPromise = null;
  function loadConfig() {
    if (configPromise) return configPromise;
    configPromise = new Promise(function (resolve) {
      var done = function (cfg) {
        resolve({
          admob: Object.assign({}, DEFAULT_CONFIG.admob, (cfg && cfg.admob) || {}),
          ads: Object.assign({}, DEFAULT_CONFIG.ads, (cfg && cfg.ads) || {}),
          billing: Object.assign({}, DEFAULT_CONFIG.billing, (cfg && cfg.billing) || {})
        });
      };
      if (typeof fetch !== 'function') { done(null); return; }
      fetch('./native-config.json', { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(done)
        .catch(function () { done(null); });
    });
    return configPromise;
  }

  // ── 4. 게임 지급 훅 (window.__TAPGOL__.grant) ─────────────────────────────
  var pendingGrants = [];
  function grantKey(key) {
    var tg = win.__TAPGOL__;
    if (tg && typeof tg.grant === 'function') {
      try { tg.grant(key); return true; } catch (e) { warn('grant 실패:', key, codeOf(e)); return false; }
    }
    // 게임 초기화(__TAPGOL__ 생성) 전이면 잠시 보관했다가 준비되면 적용
    pendingGrants.push(key);
    return false;
  }
  function flushPendingGrants() {
    if (!pendingGrants.length) return;
    var tg = win.__TAPGOL__;
    if (!tg || typeof tg.grant !== 'function') return;
    var list = pendingGrants.splice(0, pendingGrants.length);
    for (var i = 0; i < list.length; i++) { try { tg.grant(list[i]); } catch (e) { /* ignore */ } }
  }
  if (isNative) {
    var flushTimer = setInterval(function () {
      if (win.__TAPGOL__) { flushPendingGrants(); clearInterval(flushTimer); }
    }, 200);
    try { setTimeout(function () { clearInterval(flushTimer); }, 30000); } catch (e) { /* ignore */ }
  }

  // ══════════════════════════ AdMob ══════════════════════════
  var adsReady = false;
  var adsInitPromise = null;
  var interstitialEventsBound = false;
  var interstitialWaiters = [];

  function ensureAds() {
    if (!AdMob) return Promise.resolve(false);
    if (adsReady) return Promise.resolve(true);
    if (adsInitPromise) return adsInitPromise;
    adsInitPromise = (async function () {
      try {
        var info = await AdMob.requestConsentInfo();
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') {
          info = await AdMob.showConsentForm();
        }
        if (info && info.canRequestAds === false) {
          warn('canRequestAds=false (동의 거부 상태) — 광고를 요청하지 않습니다');
          adsInitPromise = null;
          return false;
        }
      } catch (e) { warn('consent info 실패(계속 진행):', codeOf(e)); }
      try {
        await AdMob.initialize();
        adsReady = true;
        log('AdMob initialize 완료');
        return true;
      } catch (e) {
        warn('AdMob initialize 실패:', codeOf(e));
        adsInitPromise = null;
        return false;
      }
    })();
    return adsInitPromise;
  }

  function bindInterstitialEvents() {
    if (!AdMob || interstitialEventsBound) return;
    interstitialEventsBound = true;
    try {
      Promise.resolve(AdMob.addListener('interstitialAdDismissed', function () { flushInterstitialWaiters({ shown: true }); })).catch(function () {});
      Promise.resolve(AdMob.addListener('interstitialAdFailedToShow', function (err) { flushInterstitialWaiters({ shown: false, reason: 'FAILED_TO_SHOW', detail: codeOf(err) }); })).catch(function () {});
    } catch (e) { warn('interstitial 이벤트 등록 실패:', codeOf(e)); }
  }
  function flushInterstitialWaiters(result) {
    var list = interstitialWaiters.splice(0, interstitialWaiters.length);
    for (var i = 0; i < list.length; i++) { try { list[i](result); } catch (e) { /* ignore */ } }
  }

  /** 보상형 광고 1회 → { rewarded:boolean, reason? } (예외를 던지지 않음) */
  async function showRewarded() {
    if (!AdMob) return { rewarded: false, reason: 'unavailable' };
    var ok = await ensureAds();
    if (!ok) return { rewarded: false, reason: 'unavailable' };
    var cfg = await loadConfig();
    var adId = cfg.admob.rewardedId;
    var opts = { adId: adId };
    if (cfg.admob.testMode) opts.isTesting = true;
    try {
      await AdMob.prepareRewardVideoAd(opts);
      var reward = await AdMob.showRewardVideoAd({ adId: adId });
      log('보상형 광고 보상 획득:', reward && reward.type, reward && reward.amount);
      return { rewarded: true, type: reward && reward.type, amount: reward && reward.amount };
    } catch (e) {
      if (isCancelError(e)) return { rewarded: false, reason: 'cancelled' };
      warn('보상형 광고 실패:', codeOf(e));
      return { rewarded: false, reason: 'failed', detail: codeOf(e) };
    }
  }

  /** 전면 광고 1회 → { shown:boolean, reason? } (광고가 닫힌 뒤 resolve) */
  async function showInterstitial() {
    if (!AdMob) return { shown: false, reason: 'unavailable' };
    var ok = await ensureAds();
    if (!ok) return { shown: false, reason: 'unavailable' };
    var cfg = await loadConfig();
    var adId = cfg.admob.interstitialId;
    var opts = { adId: adId };
    if (cfg.admob.testMode) opts.isTesting = true;
    bindInterstitialEvents();
    var waitPromise = new Promise(function (resolve) {
      interstitialWaiters.push(resolve);
      setTimeout(function () {
        var idx = interstitialWaiters.indexOf(resolve);
        if (idx >= 0) { interstitialWaiters.splice(idx, 1); resolve({ shown: true, timedOut: true }); }
      }, 120000);
    });
    try {
      await AdMob.prepareInterstitial(opts);
      await AdMob.showInterstitial({ adId: adId });
      return await waitPromise;
    } catch (e) {
      flushInterstitialWaiters({ shown: false, reason: 'failed', detail: codeOf(e) });
      warn('전면 광고 실패:', codeOf(e));
      return { shown: false, reason: 'failed', detail: codeOf(e) };
    }
  }

  // ══════════════════════════ Google Play Billing ══════════════════════════
  var billingSupported = null;
  var productCache = {};

  async function ensureBilling() {
    if (!Billing) return false;
    if (billingSupported !== null) return billingSupported;
    try {
      var res = await Billing.isBillingSupported();
      billingSupported = !!(res && res.isBillingSupported);
    } catch (e) {
      warn('isBillingSupported 실패:', codeOf(e));
      billingSupported = false;
    }
    return billingSupported;
  }

  /** 스토어 상품 정보(현지 통화 가격 포함) → { productId: product } */
  async function getProducts() {
    if (!(await ensureBilling())) return {};
    try {
      var res = await Billing.getProducts({ productIdentifiers: Object.keys(PRODUCTS), productType: 'inapp' });
      var list = (res && res.products) || [];
      var map = {};
      for (var i = 0; i < list.length; i++) { if (list[i] && list[i].identifier) map[list[i].identifier] = list[i]; }
      productCache = map;
      return map;
    } catch (e) {
      warn('getProducts 실패:', codeOf(e));
      return {};
    }
  }

  /** 보유 복원 — 비소모성 구매만 grant 로 재적용(멱등). 적용한 지급 키 배열 반환 */
  async function restoreOwned() {
    if (!(await ensureBilling())) return [];
    var granted = [];
    try {
      var res = await Billing.getPurchases({ productType: 'inapp' });
      var purchases = (res && res.purchases) || [];
      for (var i = 0; i < purchases.length; i++) {
        var p = purchases[i];
        if (!p || !p.productIdentifier) continue;
        var def = PRODUCTS[p.productIdentifier];
        if (!def || def.consumable) continue; // 소모성은 이미 consume 되어 재지급하지 않음
        if (grantKey(def.key)) granted.push(def.key);
      }
    } catch (e) {
      warn('getPurchases 실패:', codeOf(e));
    }
    return granted;
  }

  function resolveProductId(keyOrProductId) {
    if (PRODUCTS[keyOrProductId]) return keyOrProductId;
    if (KEY_TO_PRODUCT[keyOrProductId]) return KEY_TO_PRODUCT[keyOrProductId];
    return null;
  }

  function rememberPurchase(productId, result) {
    try {
      var rec = {
        productId: productId,
        key: PRODUCTS[productId].key,
        transactionId: (result && result.transactionId) || null,
        at: Date.now()
      };
      win.localStorage.setItem(LAST_PURCHASE_KEY, JSON.stringify(rec));
    } catch (e) { /* ignore */ }
  }

  /**
   * 결제 실행 (게임 키 또는 Play 상품 ID) → { ok, productId, key, granted, alreadyOwned?, cancelled?, reason? }
   *  - 성공 시 window.__TAPGOL__.grant(def.key) 로 게임에 즉시 반영
   *  - PLAY 에서 "이미 보유(ITEM_ALREADY_OWNED)" 면 보유 복원으로 처리
   */
  async function purchase(keyOrProductId) {
    var productId = resolveProductId(keyOrProductId);
    if (!productId) return { ok: false, reason: 'UNKNOWN_PRODUCT', input: String(keyOrProductId) };
    var def = PRODUCTS[productId];
    if (!(await ensureBilling())) return { ok: false, productId: productId, reason: 'BILLING_UNAVAILABLE' };
    try {
      var result = await Billing.purchaseProduct({
        productIdentifier: productId,
        productType: 'inapp',
        quantity: 1,
        isConsumable: !!def.consumable
      });
      var granted = grantKey(def.key);
      flushPendingGrants();
      rememberPurchase(productId, result);
      log('결제 성공:', productId, '→ grant(' + def.key + ')', granted ? '즉시' : '대기');
      return { ok: true, productId: productId, key: def.key, granted: granted, transactionId: (result && result.transactionId) || null };
    } catch (e) {
      var code = codeOf(e);
      if (code.toUpperCase().indexOf('ITEM_ALREADY_OWNED') >= 0) {
        var granted2 = grantKey(def.key);
        flushPendingGrants();
        return { ok: true, alreadyOwned: true, productId: productId, key: def.key, granted: granted2 };
      }
      if (isCancelError(e)) return { ok: false, productId: productId, cancelled: true, reason: 'USER_CANCELED' };
      warn('결제 실패:', productId, code);
      return { ok: false, productId: productId, reason: code };
    }
  }
  function purchaseByKey(key) { return purchase(key); }

  // ══════════════════════════ 공개 API ══════════════════════════
  var adsApi = {
    platform: isNative ? 'android' : 'web',
    native: isNative,
    available: !!AdMob,
    showRewarded: showRewarded,
    showInterstitial: showInterstitial
  };
  var billingApi = {
    platform: isNative ? 'android' : 'web',
    native: isNative,
    available: !!Billing,
    products: PRODUCTS,
    keyIndex: KEY_TO_PRODUCT,
    loadConfig: loadConfig,
    getProducts: getProducts,
    restore: restoreOwned,
    purchase: purchase,
    purchaseByKey: purchaseByKey,
    ads: adsApi
  };
  if (isNative) {
    win.__TAPGOL_NATIVE_ADS__ = adsApi;
    win.__TAPGOL_NATIVE__ = billingApi;
  } else {
    // 일반 브라우저(웹 빌드)에서는 네이티브 API 를 노출하지 않아 게임이 기존 웹 흐름 그대로 동작합니다.
    win.__TAPGOL_NATIVE_ADS__ = null;
    win.__TAPGOL_NATIVE__ = null;
  }

  // ══════════════════════════ 앱 시작 시퀀스 ══════════════════════════
  async function boot() {
    if (!isNative) return;
    try {
      await loadConfig();
      // 게임 초기화(__TAPGOL__) 대기 후 보유 복원 + 상품 가격 캐시
      var waited = 0;
      while (!win.__TAPGOL__ && waited < 10000) { await new Promise(function (r) { setTimeout(r, 100); }); waited += 100; }
      flushPendingGrants();
      await restoreOwned();
      await getProducts();
      log('boot 완료 — 보유 복원·상품 캐시 준비');
    } catch (e) { warn('boot 실패:', codeOf(e)); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    setTimeout(boot, 0);
  }
})();
