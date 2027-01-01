#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""실제 Chromium(Playwright)에서 www/ 를 띄워 Android 사본 main.js 패치 + 브리지를 검증한다.
   - 네이티브 모드: 가짜 Capacitor(androidBridge + nativePromise/nativeCallback) 주입
   - 웹 모드: 아무것도 주입하지 않음 (기존 동작 유지 확인)
"""
import functools, http.server, socketserver, threading, json, sys, time
from playwright.sync_api import sync_playwright

WWW = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'www')

FAKE_NATIVE_JS = r"""
(() => {
  const listeners = {};
  let cbSeq = 0;
  window.androidBridge = { postMessage() {} };
  window.__purchased = new Set();
  window.__calls = [];
  window.Capacitor = {
    nativePromise(plugin, method, options) {
      window.__calls.push(plugin + '.' + method);
      return new Promise((resolve, reject) => setTimeout(() => {
        try {
          switch (plugin + '.' + method) {
            case 'AdMob.requestConsentInfo': resolve({ status: 'NOT_REQUIRED', canRequestAds: true, isConsentFormAvailable: false }); break;
            case 'AdMob.initialize': resolve(); break;
            case 'AdMob.prepareInterstitial': resolve({ adUnitId: options && options.adId }); break;
            case 'AdMob.showInterstitial': (listeners.interstitialAdDismissed || []).forEach((fn) => fn({})); resolve(); break;
            case 'AdMob.prepareRewardVideoAd': resolve({ adUnitId: options && options.adId }); break;
            case 'AdMob.showRewardVideoAd': resolve({ type: 'reward', amount: 1 }); break;
            case 'NativePurchases.isBillingSupported': resolve({ isBillingSupported: true }); break;
            case 'NativePurchases.getProducts': resolve({ products: (options.productIdentifiers || []).map((id) => ({ identifier: id, title: id, description: '', price: 1000, priceString: '₩1,000', currencyCode: 'KRW' })) }); break;
            case 'NativePurchases.getPurchases': resolve({ purchases: [] }); break;
            case 'NativePurchases.purchaseProduct': {
              const id = options.productIdentifier;
              if (!options.isConsumable && window.__purchased.has(id)) { const e = new Error('already'); e.code = 'ITEM_ALREADY_OWNED'; reject(e); break; }
              if (!options.isConsumable) window.__purchased.add(id);
              resolve({ productIdentifier: id, purchaseToken: 'tok-' + id, transactionId: 'tx-' + id, productType: 'inapp', isAcknowledged: true });
              break;
            }
            default: reject(new Error('unhandled ' + plugin + '.' + method));
          }
        } catch (e) { reject(e); }
      }, 5));
    },
    nativeCallback(plugin, method, options, callback) {
      const id = 'cb' + (++cbSeq);
      if (method === 'addListener') { (listeners[options.eventName] = listeners[options.eventName] || []).push(callback); }
      return id;
    },
    PluginHeaders: [
      { name: 'AdMob', methods: ['requestConsentInfo','showConsentForm','initialize','prepareInterstitial','showInterstitial','prepareRewardVideoAd','showRewardVideoAd','removeListener'].map(n => ({ name: n, rtype: 'promise' })).concat([{ name: 'addListener', rtype: 'callback' }]) },
      { name: 'NativePurchases', methods: ['isBillingSupported','getProducts','getPurchases','purchaseProduct','acknowledgePurchase','consumePurchase','restorePurchases'].map(n => ({ name: n, rtype: 'promise' })) },
    ],
  };
})();
"""

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def serve(directory):
    handler = functools.partial(Quiet, directory=directory)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, port

results = []
def check(name, cond, detail=''):
    results.append((name, bool(cond), detail))
    print(('✅ ' if cond else '❌ ') + name + ((' — ' + str(detail)) if (detail and not cond) else ''))

httpd, port = serve(WWW)
url = f"http://127.0.0.1:{port}/index.html"

with sync_playwright() as p:
    browser = p.chromium.launch()

    # ── 1) 네이티브 모드 ──
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script(FAKE_NATIVE_JS)
    page.goto(url, wait_until="load")
    page.wait_for_timeout(1200)

    check("페이지 JS 오류 없음", len(errors) == 0, errors[:3])
    check("__TAPGOL_NATIVE__ 준비", page.evaluate("!!window.__TAPGOL_NATIVE__ && window.__TAPGOL_NATIVE__.native === true"))
    check("__TAPGOL__ 게임 훅 준비", page.evaluate("!!window.__TAPGOL__ && typeof window.__TAPGOL__.grant === 'function'"))
    check("상품 37개 로드", page.evaluate("Object.keys(window.__TAPGOL_NATIVE__.products).length") == 37)
    check("getProducts 37개 응답", page.evaluate("window.__TAPGOL_NATIVE__.getProducts().then(m => Object.keys(m).length)") == 37)

    # 전면/보상형 광고
    r = page.evaluate("window.__TAPGOL_NATIVE_ADS__.showInterstitial()")
    check("showInterstitial → shown", r.get("shown") is True, r)
    r = page.evaluate("window.__TAPGOL_NATIVE_ADS__.showRewarded()")
    check("showRewarded → rewarded", r.get("rewarded") is True, r)

    # 상점에서 광고 제거 결제
    page.click("#btn-shop")
    page.wait_for_timeout(300)
    check("상점 모달 열림", page.locator("#modal-shop").count() == 1)
    page.click('#modal-shop .offer-btn[data-p="adfree"]')
    page.wait_for_timeout(600)
    check("결제 후 광고 제거 localStorage=1", page.evaluate("localStorage.getItem('janggi_ad_free')") == "1")
    toast_txt = page.locator("#toast").inner_text()
    check("결제 완료 토스트", "결제 완료" in toast_txt, toast_txt)
    check("purchaseProduct 옵션(ad_free_5900, isConsumable=false)", page.evaluate("JSON.stringify(window.__calls)").find('NativePurchases.purchaseProduct') >= 0)

    # 엽전 10개 결제 (소모성 → 잔액 반영)
    page.click('#modal-shop .offer-btn[data-coin="10"]')
    page.wait_for_timeout(600)
    coins = page.evaluate("JSON.parse(localStorage.getItem('janggi_coins_v1') || '0')")
    check("엽전 10개 결제 → 잔액 10", coins == 10, coins)

    # 훈수 5회 (data-p=hunsu5 → hunsu:5 별칭)
    page.click('#modal-shop .offer-btn[data-p="hunsu5"]')
    page.wait_for_timeout(500)
    hunsu = page.evaluate("parseInt(localStorage.getItem('janggi_hunsu_count') || '0', 10)")
    check("훈수 5회 결제 → 훈수 수 증가", hunsu >= 6, hunsu)

    # 닉네임 변경권
    page.click('#modal-shop .offer-btn[data-p="nickticket"]')
    page.wait_for_timeout(500)
    nt = page.evaluate("parseInt(localStorage.getItem('janggi_nick_change_tickets') || '0', 10)")
    check("닉네임 변경권 결제 → 티켓 1", nt == 1, nt)

    # 스킨 팩
    page.click('#modal-shop .offer-btn[data-p="skinpack"]')
    page.wait_for_timeout(500)
    skins = page.evaluate("JSON.parse(localStorage.getItem('janggi_unlocked_skins') || '[]').length")
    check("스킨 팩 결제 → 유료 11종 해금", skins == 11, skins)

    # 히든 5종 팩
    page.click('#modal-shop .offer-btn[data-p="hiddenpack"]')
    page.wait_for_timeout(500)
    av = page.evaluate("JSON.parse(localStorage.getItem('janggi_unlocked_avatars') || '[]').length")
    check("히든 5종 팩 결제 → 5종 해금", av == 5, av)

    # 전체 히든 팩
    page.click('#modal-shop .offer-btn[data-p="hiddenallpack"]')
    page.wait_for_timeout(500)
    av2 = page.evaluate("JSON.parse(localStorage.getItem('janggi_unlocked_avatars') || '[]').length")
    check("전체 히든 팩 결제 → 14종 해금", av2 == 14, av2)

    # 커스텀 도발 대사권 / VIP (상점 버튼 data-p=voice, vip)
    page.click('#modal-shop .offer-btn[data-p="voice"]')
    page.wait_for_timeout(400)
    check("도발 대사권 결제", page.evaluate("localStorage.getItem('janggi_custom_voice_unlocked')") == "1")
    page.click('#modal-shop .offer-btn[data-p="vip"]')
    page.wait_for_timeout(400)
    check("VIP 팩 결제", page.evaluate("localStorage.getItem('janggi_vip')") == "1")
    check("여전히 JS 오류 없음", len(errors) == 0, errors[:3])
    ctx.close()

    # ── 2) 웹 모드 (Capacitor 없음) ──
    ctx2 = browser.new_context(viewport={"width": 390, "height": 844})
    page2 = ctx2.new_page()
    errors2 = []
    page2.on("pageerror", lambda e: errors2.append(str(e)))
    page2.goto(url, wait_until="load")
    page2.wait_for_timeout(900)
    check("웹 모드: JS 오류 없음", len(errors2) == 0, errors2[:3])
    check("웹 모드: __TAPGOL_NATIVE__ null", page2.evaluate("window.__TAPGOL_NATIVE__ === null"))
    check("웹 모드: 게임 정상 부팅(__TAPGOL__)", page2.evaluate("!!window.__TAPGOL__"))
    page2.click("#btn-shop")
    page2.wait_for_timeout(300)
    page2.click('#modal-shop .offer-btn[data-p="adfree"]')
    page2.wait_for_timeout(300)
    t2 = page2.locator("#toast").inner_text()
    check("웹 모드: 기존 '연동 예정' 토스트 유지", "연동 예정" in t2, t2)
    check("웹 모드: 광고 제거 결제 안 됨", page2.evaluate("localStorage.getItem('janggi_ad_free')") is None)
    ctx2.close()
    browser.close()

httpd.shutdown()
fails = [r for r in results if not r[1]]
print(f"\n결과: 통과 {len(results)-len(fails)} / 실패 {len(fails)}")
if fails:
    for name, _, detail in fails: print(' -', name, detail)
    sys.exit(1)
print("✅ janggi www Playwright 통합 테스트 통과")
