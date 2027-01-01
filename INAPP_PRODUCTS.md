# 탑골 장기왕 : 진짜 장기의 시작 — Google Play 인앱 상품 ID 전체 목록 (37개)

- 앱 패키지명: `com.aiinvestment.tapgoljanggi`
- 결제 플러그인: `@capgo/native-purchases@9.0.2` (Google Play Billing Library 9.1.0, Capacitor 9 호환)
- 단일 소스: `native/native-bridge.js` 의 `PRODUCTS` 객체 (Play 상품 ID → 게임 `__TAPGOL__.grant(key)` 지급 키)
- **총 37개** = 비소모성(영구·복원 대상) **31개** + 소모성(구매 시 즉시 consume, 재구매 가능) **6개**
- 모든 상품은 Play Console 에서 **인앱 상품(일회성)** 으로 만듭니다(구독 아님).

## 1) 단품·팩 (비소모성, 6개)

| # | Google Play 상품 ID | 게임 지급 키 (`__TAPGOL__.grant`) | 상품명 | 가격 | 내용 | 게임 소스 근거 |
|---|---|---|---|---|---|---|
| 1 | `ad_free_5900` | `adfree` | 광고 제거 단품 | ₩5,900 | 전면 광고 제거(영구, VIP 포함) | `main.js` shop `{ key: 'adfree', price: 5900 }`, `AD_FREE_KEY` |
| 2 | `vip_pack_9900` | `vip` | 탑골 VIP 팩 | ₩9,900 | 광고 제거 + 히든 캐릭터 1종 선택권 + 도발 대사권 | `main.js` shop `{ key: 'vip', price: 9900 }`, `VIP_KEY` |
| 3 | `taunt_pass_1500` | `voice` | 커스텀 도발 대사권 | ₩1,500 | 장군·멍군·외통수 대사를 직접 만들기(영구) | `main.js` shop `{ key: 'voice', price: 1500 }`, `VOICE_UNLOCK_KEY` |
| 4 | `char_hidden_5_pack_6900` | `hiddenpack` | 히든 14종 중 5종 팩 | ₩6,900 | 활력 이모·탑골 신선·포장마차 총각·동네 냥이·전설의 9단 | `characters.js` `HIDDEN_PACK_PRICE = 6900`, `HIDDEN_PACK_IDS` |
| 5 | `char_hidden_all_pack` | `hiddenallpack` | 전체 히든 14종 팩 | ₩11,900 | 히든 캐릭터 14종 전부 해금 | `characters.js` `HIDDEN_ALL_PACK_PRICE = 11900` |
| 6 | `skin_all_pack` | `skinpack` | 유료 11종 올인원 스킨 팩 | ₩11,900 | 유료 장기알 스킨 11종 전부 해금 | `skins.js` `SKIN_PACK_PRICE = 11900` |

## 2) 히든 캐릭터 14종 개별 (비소모성, 14개)

| # | Google Play 상품 ID | 게임 지급 키 | 캐릭터 | 가격 | `characters.js` id |
|---|---|---|---|---|---|
| 7 | `char_hwallyeok_imo_2200` | `hidden:hwallyeok_imo` | 활력 이모 | ₩2,200 | `hwallyeok_imo` |
| 8 | `char_tapgol_seonsin_2200` | `hidden:tapgol_seonsin` | 탑골 신선 | ₩2,200 | `tapgol_seonsin` |
| 9 | `char_pojangmacha_chonggak_2200` | `hidden:pojangmacha_chonggak` | 포장마차 총각 | ₩2,200 | `pojangmacha_chonggak` |
| 10 | `char_dongne_nyang_2200` | `hidden:dongne_nyang` | 동네 냥이 | ₩2,200 | `dongne_nyang` |
| 11 | `char_legend_9dan_2200` | `hidden:legend_9dan` | 전설의 9단 | ₩2,200 | `legend_9dan` |
| 12 | `char_guanyu_2200` | `hidden:guanyu` | 관우 | ₩2,200 | `guanyu` |
| 13 | `char_tapgol_red_2200` | `hidden:tapgol_red` | 탑골 레드 | ₩2,200 | `tapgol_red` |
| 14 | `char_amhaeng_eosa_2200` | `hidden:amhaeng_eosa` | 조선 암행어사 | ₩2,200 | `amhaeng_eosa` |
| 15 | `char_gumiho_2200` | `hidden:gumiho` | 구미호 누님 | ₩2,200 | `gumiho` |
| 16 | `char_alien_3200` | `hidden:alien_king` | 외계 장기왕 | ₩3,200 | `alien_king` |
| 17 | `char_tapgol_pink_2200` | `hidden:tapgol_pink` | 탑골 핑크 | ₩2,200 | `tapgol_pink` |
| 18 | `char_tapgol_yellow_2200` | `hidden:tapgol_yellow` | 탑골 옐로우 | ₩2,200 | `tapgol_yellow` |
| 19 | `char_zhuge_4900` | `hidden:zhuge_liang` | 제갈량 | ₩4,900 | `zhuge_liang` |
| 20 | `char_samurai_4900` | `hidden:samurai` | 흑염 사무라이 | ₩4,900 | `samurai` |

## 3) 장기알 스킨 11종 개별 (비소모성, 11개)

| # | Google Play 상품 ID | 게임 지급 키 | 스킨 | 가격 | `skins.js` id |
|---|---|---|---|---|---|
| 21 | `skin_celadon_2200` | `skin:celadon` | 청자·백자 도자기 | ₩2,200 | `celadon` |
| 22 | `skin_neon_2200` | `skin:neon` | 네온 사이버 | ₩2,200 | `neon` |
| 23 | `skin_jade_2900` | `skin:jade` | 황금 용상 옥알 | ₩2,900 | `jade` |
| 24 | `skin_bottlecap_2200` | `skin:bottlecap` | 병뚜껑 장기알 | ₩2,200 | `bottlecap` |
| 25 | `skin_rustic_1900` | `skin:rustic` | 거친 수제 나무알 | ₩1,900 | `rustic` |
| 26 | `skin_pebble_1500` | `skin:pebble` | 신문지 돌멩이 | ₩1,500 | `pebble` |
| 27 | `skin_banchan_1900` | `skin:banchan` | 단무지·고추장알 | ₩1,900 | `banchan` |
| 28 | `skin_coin_2200` | `skin:coin` | 금·은 동전알 | ₩2,200 | `coin` |
| 29 | `skin_pixel_2200` | `skin:pixel` | 8비트 픽셀알 | ₩2,200 | `pixel` |
| 30 | `skin_jelly_1900` | `skin:jelly` | 마블 젤리알 | ₩1,900 | `jelly` |
| 31 | `skin_obsidian_2900` | `skin:obsidian` | 흑금패 | ₩2,900 | `obsidian` |

## 4) 소모성 6개 (구매 즉시 consume → 재구매 가능)

| # | Google Play 상품 ID | 게임 지급 키 | 상품명 | 가격 | 내용 | 게임 소스 근거 |
|---|---|---|---|---|---|---|
| 32 | `coin_10` | `coin:10` | 10엽전 | ₩3,000 | 엽전 10개(1엽전=₩300) | `economy.js` `COIN_PACKS` `{ coins: 10, price: 3000 }` |
| 33 | `coin_30` | `coin:30` | 30엽전 | ₩8,500 | 엽전 30개 | `economy.js` `{ coins: 30, price: 8500 }` |
| 34 | `coin_100` | `coin:100` | 100엽전 | ₩25,000 | 엽전 100개 | `economy.js` `{ coins: 100, price: 25000 }` |
| 35 | `nick_change_4900` | `nickticket` | 닉네임 변경권 | ₩4,900 | 확정 닉네임 1회 변경 | `main.js` `NICK_CHANGE_PRICE = 4900`, `NICK_TICKET_KEY` |
| 36 | `hunsu_5_1100` | `hunsu:5` | 훈수 5회 | ₩1,100 | 관전 훈수 5회 충전 | `main.js` shop `{ key: 'hunsu5', price: 1100 }` |
| 37 | `hunsu_25_3900` | `hunsu:25` | 훈수 25회 | ₩3,900 | 관전 훈수 25회 충전 | `main.js` shop `{ key: 'hunsu25', price: 3900 }` |

> 합계 검산: 6 + 14 + 11 + 6 = **37개**. 소모성 `coin_10/30/100`, `nick_change_4900`, `hunsu_5_1100`, `hunsu_25_3900` 6개, 나머지 31개는 비소모성.
> `node scripts/verify.mjs` 가 위 37개 ID 와 게임 소스(`../src/characters.js`·`skins.js`·`economy.js`·`main.js`)의 캐릭터·스킨·엽전·단품 가격을 대조하고, `INAPP_PRODUCTS.md`·`README_RELEASE.md` 에 37개 ID 가 모두 적혀 있는지 검사합니다.

## 상품 ID 정하는 규칙 (브리프 예시와 일치)

- 브리프에 예시로 주어진 ID 를 그대로 사용: `ad_free_5900`, `vip_pack_9900`, `nick_change_4900`, `taunt_pass_1500`, `coin_10`, `coin_30`, `coin_100`, `char_zhuge_4900`, `char_samurai_4900`, `char_alien_3200`, `char_hidden_all_pack`, `skin_all_pack`.
- 나머지도 같은 규칙으로 확장:
  - 히든 캐릭터 개별 = `char_<characters.js id>_<가격>` (제갈량·흑염 사무라이·외계 장기왕만 브리프 예시 ID 사용)
  - 스킨 개별 = `skin_<skins.js id>_<가격>`
  - 히든 5종 팩 = `char_hidden_5_pack_6900` (₩6,900)
  - 훈수 = `hunsu_5_1100`, `hunsu_25_3900`
- Play 상품 ID 규칙(소문자·숫자·`_`, 40자 이내)을 모두 만족합니다.

## Google Play Console 등록 순서 (권장: 매출이 큰 것부터)

1. **1순위 (핵심 9개)**: `ad_free_5900`, `vip_pack_9900`, `coin_10`, `coin_30`, `coin_100`, `char_zhuge_4900`, `char_samurai_4900`, `char_alien_3200`, `char_hidden_all_pack`
2. **2순위 (팩·권한 5개)**: `char_hidden_5_pack_6900`, `skin_all_pack`, `taunt_pass_1500`, `nick_change_4900`, `hunsu_5_1100`, `hunsu_25_3900` → (6개)
3. **3순위 (개별 22개)**: ₩2,200 히든 캐릭터 11종 + 스킨 11종

- Play Console → 앱 `탑골 장기왕 : 진짜 장기의 시작` → **수익 창출 → 제품 → 인앱 상품 → 상품 만들기** → 표의 상품 ID 를 그대로 붙여넣기(생성 후 변경 불가) → 이름·설명·가격 입력 → 활성화.
- 테스트: 내부 테스트 트랙에 서명 `.aab` 업로드 → `설정 → 라이선스 테스트` 에 Gmail 등록 → 같은 계정으로 Play 에서 설치 → 테스트 결제(무료).

## 결제 흐름 (브리지 + Android 사본 main.js 패치)

1. 사용자가 상점/캐릭터/스킨/대사권 화면에서 상품 버튼을 누르면, Android 사본의 `main.js` 패치 `__nativeBuy(key, label)` 가 `window.__TAPGOL_NATIVE__.purchaseByKey(key)` 를 호출합니다.
   - 상점 모달: `data-p`(adfree·vip·voice·hiddenpack·hiddenallpack·skinpack·nickticket·hunsu5→`hunsu:5`·hunsu25→`hunsu:25`·hidden:\<id\>) / `data-coin`(coin:10/30/100)
   - 캐릭터 모달: `#mc-buy`(`hidden:<charId>`) · `#mc-pack`(hiddenpack) · `#mc-pack-all`(hiddenallpack)
   - 스킨 모달: 스킨별 구매 버튼(`skin:<skinId>`) · `#msk-pack`(skinpack)
   - 도발 대사 모달: `#cv-buy`(voice) · `#cv-vip`(vip)
2. `NativePurchases.purchaseProduct({ productIdentifier, productType: 'inapp', quantity: 1, isConsumable })`
   - 비소모성: acknowledge 자동 처리(플러그인 기본값 `autoFinishTransactions: true`) → `getPurchases` 복원 대상
   - 소모성: consume 자동 처리 → 같은 상품을 다시 구매 가능
3. 성공 → `window.__TAPGOL__.grant(지급 키)` (게임의 기존 지급 훅, `main.js` `grant(product)` 그대로) → `renderHome()` 등 게임 UI 즉시 갱신 + `✅ 결제 완료!` 토스트
4. 이미 보유(`ITEM_ALREADY_OWNED`) → 오류 대신 `grant` 를 다시 적용해 보유를 복원하고 `(보유 복원)` 토스트
5. 취소(`USER_CANCELED`) → `결제를 취소했어요` 토스트. 그 외 오류 코드는 토스트로 표시
6. 앱 시작 시 `getPurchases({ productType: 'inapp' })` → **비소모성** 상품만 `grant` 재적용(소모성은 이미 consume 됨). 로컬 데이터가 지워진 재설치·기기 변경에서도 해금 복원.
7. 일반 웹(브리지 없음)에서는 `__nativeBuy` 가 `false` 를 돌려주어 원래의 "Google Play 결제 연동 예정" 토스트가 그대로 나옵니다.

## 수동 확인 (Chrome 원격 디버깅 WebView 콘솔)

```js
window.__TAPGOL_NATIVE__.native            // true
Object.keys(window.__TAPGOL_NATIVE__.products).length  // 37
await window.__TAPGOL_NATIVE__.getProducts()           // Play 가격 포함 37개
window.__TAPGOL_NATIVE__.purchaseByKey('adfree')        // 결제 → grant('adfree') → 광고 제거
window.__TAPGOL_NATIVE__.purchaseByKey('coin:10')       // 소모성 엽전 10개
await window.__TAPGOL_NATIVE__.restore()                // 보유 복원
await window.__TAPGOL_NATIVE_ADS__.showRewarded()        // 보상형 1회 → { rewarded }
await window.__TAPGOL_NATIVE_ADS__.showInterstitial()    // 전면 1회 → { shown }
```
