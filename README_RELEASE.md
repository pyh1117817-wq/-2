# 탑골 장기왕 : 진짜 장기의 시작 — Android(Capacitor 9) 릴리스 준비 문서

> 패키지명 `com.aiinvestment.tapgoljanggi` · 앱 이름 `탑골 장기왕 : 진짜 장기의 시작`
> 이 폴더(`janggi/android-app/`)는 기존 웹 빌드(`../dist/`, 라이브 `tapgol-janggi.surge.sh`)를 **읽기만 해서 복사**해 만든 독립 Android 프로젝트입니다. 기존 웹 소스(`../src`)·빌드(`../dist`)·배포는 손대지 않았습니다. 네이티브 연결(광고·결제)은 **`www/src/main.js` (Android 사본)에만** 패치로 들어갑니다.

## 1. 구성

```
android-app/
├─ package.json / package-lock.json     Capacitor 9.2.1 · AdMob 9.1.2 · native-purchases 9.0.2
├─ capacitor.config.json                appId · appName · webDir(www)
├─ native-config.json                   ★ AdMob 앱 ID·광고 단위 ID·테스트 모드 교체하는 단 한 곳
├─ native/native-bridge.js              ★ 네이티브 브리지 (AdMob 전면/보상형 + Play Billing 37상품 + grant 연결)
├─ www/                                 WebView 자산 (../dist 복사 + 브리지 삽입 + main.js 패치 + vendor 번들)
│  ├─ index.html                        브리지 스크립트 4개 삽입 (앱 모듈 ./src/main.js 바로 앞)
│  ├─ src/main.js                       네이티브 광고·결제 패치 12곳 적용 (브리지 없으면 기존 동작)
│  ├─ vendor/capacitor.js               @capacitor/core UMD
│  ├─ vendor/admob-plugin.js            @capacitor-community/admob UMD
│  ├─ vendor/native-purchases-plugin.js @capgo/native-purchases UMD
│  ├─ native/native-bridge.js           native/ 복사본
│  └─ native-config.json                native-config.json 런타임 사본
├─ android/                             Capacitor 가 생성한 Gradle 프로젝트 (커스터마이즈 완료)
│  ├─ app/build.gradle                  서명(환경변수) 조건부 + 버전 + R8
│  ├─ app/proguard-rules.pro            Capacitor/AdMob/Billing 유지 규칙
│  ├─ app/src/main/AndroidManifest.xml  AdMob APPLICATION_ID meta-data + BILLING 권한
│  ├─ app/src/main/res/...              적응형 아이콘·스플래시·strings.xml(admob_app_id)
│  └─ gradle/wrapper                    Gradle 9.8.2 · AGP 9.4.1 · compileSdk 37 · JDK 21
├─ scripts/
│  ├─ prepare-www.mjs                   ../dist → www 복사 + index.html 삽입 + main.js 패치 + config 반영
│  ├─ apply-config.mjs                  native-config.json → www/native-config.json + strings.xml
│  ├─ make_android_assets.py            아이콘(적응형)·스플래시 PNG 생성 (PIL)
│  ├─ verify.mjs                        정적 검증 (JS·JSON·설정·상품ID 37·게임 소스 가격 대조)
│  ├─ smoke-bridge.mjs                  브리지 스모크 테스트 (가짜 Capacitor vm, 38 체크)
│  ├─ e2e_www.py                        (선택) 실제 Chromium Playwright 통합 테스트 25 체크 — python3 + playwright 필요
│  ├─ cap.mjs / cap-userinfo-shim.cjs   `npx cap` 대체 (컨테이너에서도 동작)
├─ store-assets/icon_512.png            아이콘 원본 (= ../store-assets/icon_512.png)
├─ INAPP_PRODUCTS.md                    ★ 인앱 상품 ID 전체 표 (37개) + 등록 순서·흐름
├─ README_RELEASE.md                    이 문서
└─ .github/workflows/build-aab.yml      ★ GitHub Actions 서명/unsigned .aab 자동 빌드
```

### 버전 (2027-01-01 npm 최신 호환 확인)

| 패키지 | 버전 | 비고 |
|---|---|---|
| `@capacitor/core` / `@capacitor/cli` / `@capacitor/android` | 9.2.1 | CLI 는 Node ≥ 24 요구 |
| `@capacitor-community/admob` | 9.1.2 | Capacitor 9 전용, Google Mobile Ads Next-Gen 1.7.0 + UMP 4.0.0 |
| `@capgo/native-purchases` | 9.0.2 | Capacitor 9 전용, Google Play Billing Library **9.1.0**, 무료·제3자 서비스 불필요 (RevenueCat 불필요) |
| Gradle / AGP | 9.8.2 / 9.4.1 | Capacitor 9 템플릿 기본값, **JDK 21**, compileSdk/targetSdk **37**, minSdk 26 |
| Android SDK 플랫폼 | `platforms;android-37.0` + `build-tools;37.0.0` | API 37 부터는 마이너 버전 포함 이름(`android-37.0`)이 실제 패키지 |

## 2. GitHub 푸시 & Secret 4개

### 2.1 저장소 만들기 (아직 안 함 — 메인이 진행)

```bash
cd work/apps-in-toss/janggi/android-app
git init -b main
git add -A
git commit -m "feat: 탑골 장기왕 Android(Capacitor 9) + AdMob + Play Billing + AAB 워크플로"
gh repo create tapgol-janggi-android --private --source=. --remote=origin --push
# 또는 저장소를 먼저 만들고:
# git remote add origin https://github.com/pyh1117817-wq/tapgol-janggi-android.git && git push -u origin main
```

- `.gitignore` 는 `node_modules/`, `android/.gradle`, `android/app/build`, `android/keystore`, `android/app/src/main/assets/public`(cap sync 산출물) 등을 제외합니다.

### 2.2 GitHub Secrets (Settings → Secrets and variables → Actions → **Secrets**)

| Secret 이름 | 값 | 설명 |
|---|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 release.jks` 결과 문자열 | 업로드 키스토어(.jks) 전체를 base64 로 |
| `KEYSTORE_PASSWORD` | 키스토어 비밀번호 | |
| `KEY_ALIAS` | 키 별칭 (예: `upload`) | |
| `KEY_PASSWORD` | 키 비밀번호 | 보통 키스토어와 동일 |

4개가 모두 있으면 **서명된 `.aab`**, 하나라도 없으면 **unsigned `.aab`** 로 빌드되어 Artifact 로 올라갑니다.

```bash
keytool -genkeypair -v -keystore upload-keystore.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 upload-keystore.jks > upload-keystore.jks.b64   # 이 파일 내용을 ANDROID_KEYSTORE_BASE64 에
```

> 서명 키를 잃으면 같은 패키지명으로 앱을 업데이트할 수 없습니다. 키스토어와 비밀번호는 금고 등에 따로 보관하세요. `android/keystore/` 는 `.gitignore` 로 제외됩니다.

### 2.3 선택 사항 — 저장소 Variables (Settings → … → **Variables**)

| Variable | 용도 |
|---|---|
| `ADMOB_APP_ID` | 실제 AdMob 앱 ID (`ca-app-pub-…~…`) — 지정 시 `native-config.json` 값보다 우선 |
| `ADMOB_INTERSTITIAL_ID` | 실제 전면 광고 단위 ID |
| `ADMOB_REWARDED_ID` | 실제 보상형 광고 단위 ID |
| `ADMOB_TEST_MODE` | `false` 로 설정해야 실제 광고 ID 가 운영 광고로 동작 (기본 `true`) |
| `APP_VERSION_CODE` / `APP_VERSION_NAME` | Play 업로드마다 올리는 versionCode / versionName (기본 1 / 1.0.0) |

## 3. AdMob ID 교체 위치

AdMob 앱 ID 와 광고 단위 ID 를 바꾸는 곳은 **`native-config.json` 한 곳**입니다.

```json
{
  "admob": {
    "testMode": true,
    "appId": "ca-app-pub-3940256099942544~3347511713",
    "interstitialId": "ca-app-pub-3940256099942544/1033173712",
    "rewardedId": "ca-app-pub-3940256099942544/5224354917"
  },
  "ads": { "interstitialEveryN": 2, "preloadOnStart": true },
  "billing": { "enabled": true }
}
```

1. 값 3개를 실제 ID 로 바꾸고 `testMode` 를 `false` 로.
2. `node scripts/apply-config.mjs` 실행 → 자동 반영
   - `www/native-config.json` (런타임 브리지가 읽는 광고 단위 ID·테스트 모드)
   - `android/app/src/main/res/values/strings.xml` 의 `<string name="admob_app_id">` ← `AndroidManifest.xml` 의 `com.google.android.gms.ads.APPLICATION_ID` meta-data 가 참조
3. `node scripts/cap.mjs sync android` 로 WebView 자산에 복사.

현재 값은 **Google 공식 테스트 ID** 입니다 (앱 ID `…~3347511713`, 전면 `…/1033173712`, 보상형 `…/5224354917`).

## 4. 인앱 상품 ID 전체 표 (37개)

상세 내용·등록 순서·게임 소스 근거는 **[INAPP_PRODUCTS.md](./INAPP_PRODUCTS.md)** 참고. 단일 소스는 `native/native-bridge.js` 의 `PRODUCTS`.

### 단품·팩 (비소모성 6)

| # | 상품 ID | 지급 키 | 상품명 | 가격 |
|---|---|---|---|---|
| 1 | `ad_free_5900` | `adfree` | 광고 제거 단품 | ₩5,900 |
| 2 | `vip_pack_9900` | `vip` | 탑골 VIP 팩 | ₩9,900 |
| 3 | `taunt_pass_1500` | `voice` | 커스텀 도발 대사권 | ₩1,500 |
| 4 | `char_hidden_5_pack_6900` | `hiddenpack` | 히든 14종 중 5종 팩 | ₩6,900 |
| 5 | `char_hidden_all_pack` | `hiddenallpack` | 전체 히든 14종 팩 | ₩11,900 |
| 6 | `skin_all_pack` | `skinpack` | 유료 11종 올인원 스킨 팩 | ₩11,900 |

### 히든 캐릭터 14종 개별 (비소모성 14)

| # | 상품 ID | 지급 키 | 캐릭터 | 가격 |
|---|---|---|---|---|
| 7 | `char_hwallyeok_imo_2200` | `hidden:hwallyeok_imo` | 활력 이모 | ₩2,200 |
| 8 | `char_tapgol_seonsin_2200` | `hidden:tapgol_seonsin` | 탑골 신선 | ₩2,200 |
| 9 | `char_pojangmacha_chonggak_2200` | `hidden:pojangmacha_chonggak` | 포장마차 총각 | ₩2,200 |
| 10 | `char_dongne_nyang_2200` | `hidden:dongne_nyang` | 동네 냥이 | ₩2,200 |
| 11 | `char_legend_9dan_2200` | `hidden:legend_9dan` | 전설의 9단 | ₩2,200 |
| 12 | `char_guanyu_2200` | `hidden:guanyu` | 관우 | ₩2,200 |
| 13 | `char_tapgol_red_2200` | `hidden:tapgol_red` | 탑골 레드 | ₩2,200 |
| 14 | `char_amhaeng_eosa_2200` | `hidden:amhaeng_eosa` | 조선 암행어사 | ₩2,200 |
| 15 | `char_gumiho_2200` | `hidden:gumiho` | 구미호 누님 | ₩2,200 |
| 16 | `char_alien_3200` | `hidden:alien_king` | 외계 장기왕 | ₩3,200 |
| 17 | `char_tapgol_pink_2200` | `hidden:tapgol_pink` | 탑골 핑크 | ₩2,200 |
| 18 | `char_tapgol_yellow_2200` | `hidden:tapgol_yellow` | 탑골 옐로우 | ₩2,200 |
| 19 | `char_zhuge_4900` | `hidden:zhuge_liang` | 제갈량 | ₩4,900 |
| 20 | `char_samurai_4900` | `hidden:samurai` | 흑염 사무라이 | ₩4,900 |

### 장기알 스킨 11종 개별 (비소모성 11)

| # | 상품 ID | 지급 키 | 스킨 | 가격 |
|---|---|---|---|---|
| 21 | `skin_celadon_2200` | `skin:celadon` | 청자·백자 도자기 | ₩2,200 |
| 22 | `skin_neon_2200` | `skin:neon` | 네온 사이버 | ₩2,200 |
| 23 | `skin_jade_2900` | `skin:jade` | 황금 용상 옥알 | ₩2,900 |
| 24 | `skin_bottlecap_2200` | `skin:bottlecap` | 병뚜껑 장기알 | ₩2,200 |
| 25 | `skin_rustic_1900` | `skin:rustic` | 거친 수제 나무알 | ₩1,900 |
| 26 | `skin_pebble_1500` | `skin:pebble` | 신문지 돌멩이 | ₩1,500 |
| 27 | `skin_banchan_1900` | `skin:banchan` | 단무지·고추장알 | ₩1,900 |
| 28 | `skin_coin_2200` | `skin:coin` | 금·은 동전알 | ₩2,200 |
| 29 | `skin_pixel_2200` | `skin:pixel` | 8비트 픽셀알 | ₩2,200 |
| 30 | `skin_jelly_1900` | `skin:jelly` | 마블 젤리알 | ₩1,900 |
| 31 | `skin_obsidian_2900` | `skin:obsidian` | 흑금패 | ₩2,900 |

### 소모성 6 (구매 즉시 consume → 재구매 가능)

| # | 상품 ID | 지급 키 | 상품명 | 가격 |
|---|---|---|---|---|
| 32 | `coin_10` | `coin:10` | 10엽전 | ₩3,000 |
| 33 | `coin_30` | `coin:30` | 30엽전 | ₩8,500 |
| 34 | `coin_100` | `coin:100` | 100엽전 | ₩25,000 |
| 35 | `nick_change_4900` | `nickticket` | 닉네임 변경권 (1회용) | ₩4,900 |
| 36 | `hunsu_5_1100` | `hunsu:5` | 훈수 5회 | ₩1,100 |
| 37 | `hunsu_25_3900` | `hunsu:25` | 훈수 25회 | ₩3,900 |

**총 37개** (비소모성 31 + 소모성 6).

## 5. 기능 연결 포인트 (게임 ↔ 네이티브)

### 5.1 광고 (AdMob) — `www/src/main.js` 패치 3곳 + 브리지

| 게임 동작 | 원래 웹 빌드 (Android 사본에 브리지가 없을 때) | Android 빌드 (브리지 있을 때) |
|---|---|---|
| **AI 연습전 2판 종료마다 전면 광고** (`maybeAdAI` → `showAdOverlay`) · `maybeAd`(다시 하기 등) | 3초 카운트다운 오버레이 + `광고 제거하기 ₩5,900` 버튼 | `showAdOverlay` 가 `__TAPGOL_NATIVE_ADS__.showInterstitial()` 호출 → **실제 AdMob 전면 광고**(닫힘까지 대기) 후 `onDone()` 진행. 광고를 못 띄우면 기존 3초 오버레이로 자동 폴백. **광고 제거/VIP 보유 시 `adFreeActive()` 가 호출 자체를 막아 광고 없음** |
| **📺 광고 보고 별 +1** (`#star-ad-btn`, 별 부족 모달) | 3초 카운트다운 후 별 +1 | `__TAPGOL_NATIVE_ADS__.showRewarded()` → `{ rewarded:true }` 일 때만 `addStars(1)` + 모달 갱신 |
| **📺 광고 보고 1판 무료 체험** (`#mc-trial`, 히든 캐릭터 모달) | 토스트 후 즉시 체험 | `__TAPGOL_NATIVE_ADS__.showRewarded()` → 보상 획득 시에만 `S.trialAvatar` 설정 + `startAI('중급')` |

- 브리지는 시작 시 자동으로 광고를 띄우지 않습니다. UMP 동의(`requestConsentInfo` → 필요 시 `showConsentForm` → `canRequestAds`) → `AdMob.initialize()` → `prepare*` → `show*` 순서.
- `native-config.json` 의 `admob.testMode: true` 면 각 광고 요청에 `isTesting: true` 를 붙입니다.
- 광고 실패·취소는 토스트 안내만 하고 게임 진행을 막지 않습니다.

### 5.2 결제 (Google Play Billing) — `main.js` 패치 + 브리지

- Android 사본 `www/src/main.js` 의 각 구매 버튼이 `__nativeBuy(key, label)` → `window.__TAPGOL_NATIVE__.purchaseByKey(key)` → Play 상품 ID 매핑 → `NativePurchases.purchaseProduct(...)` → 성공 시 **게임의 기존 지급 훅 `window.__TAPGOL__.grant(key)`** 호출.
- 연결된 버튼: 상점 모달 전체(`data-p`·`data-coin`) · 캐릭터 모달(`#mc-buy`, `#mc-pack`, `#mc-pack-all`) · 스킨 모달(개별 구매·`#msk-pack`) · 도발 대사 모달(`#cv-buy`, `#cv-vip`).
- 브리지가 없는 일반 웹에서는 `__nativeBuy` 가 `false` → 원래의 "Google Play 결제 연동 예정이에요" 토스트가 그대로 나옵니다.
- 앱 시작 시 `getPurchases` 로 비소모성 상품을 자동 복원(재설치·기기 변경 대비). 이미 보유(ITEM_ALREADY_OWNED)도 보유 복원으로 처리.
- `__TAPGOL__.grant` 가 지원하는 지급 키: `adfree` · `vip` · `voice` · `hiddenpack` · `hiddenallpack` · `skinpack` · `hidden:<charId>` · `skin:<skinId>` · `hunsu:<n>` · `nickticket` · `coin:<n>` · `star:<n>` (게임 `main.js` 의 기존 테스트 훅 그대로).

### 5.3 콘솔 디버그 API

```js
window.__TAPGOL_NATIVE__.native                 // true
Object.keys(window.__TAPGOL_NATIVE__.products)  // 37개 상품 ID
window.__TAPGOL_NATIVE__.keyIndex               // { adfree: 'ad_free_5900', 'hidden:samurai': 'char_samurai_4900', ... }
await window.__TAPGOL_NATIVE__.getProducts()    // Play 가격 포함
await window.__TAPGOL_NATIVE__.purchaseByKey('adfree')
await window.__TAPGOL_NATIVE__.restore()
window.__TAPGOL_NATIVE_ADS__.showRewarded()     // Promise<{ rewarded, reason? }>
window.__TAPGOL_NATIVE_ADS__.showInterstitial() // Promise<{ shown, reason? }>
```

## 6. GitHub Actions 워크플로 (`.github/workflows/build-aab.yml`)

- 트리거: `main`/`master` 푸시 · 수동 `workflow_dispatch` (`bundleRelease`/`assembleRelease`/`assembleDebug` 선택)
- 러너: `ubuntu-latest` · Node 24 · Temurin JDK 21 · Android SDK `platforms;android-37.0`, `build-tools;37.0.0`, `platform-tools`
- 단계: checkout@v7 → setup-node@v7 → setup-java@v6 → setup-android@v4 → `npm ci` → `npm run verify`(정적 검증 + 브리지 스모크) → `apply-config`(Variables 우선) → `cap.mjs sync android` → keystore base64 디코드(시크릿 있을 때만) → `./gradlew --no-daemon bundleRelease` → 산출물 찾기 → `actions/upload-artifact@v7` (보관 30일)
- Artifact 이름: `tapgol-janggi-android-<run_number>-signed|unsigned` · 파일 `app-release.aab`(서명) 또는 `app-release-unsigned.aab`(unsigned)

## 7. 로컬 빌드·갱신 명령

```bash
cd work/apps-in-toss/janggi/android-app
# 웹 빌드(../dist)를 새로 만든 뒤에만: dist → www 복사 + 패치 + config 반영
node scripts/prepare-www.mjs
# 정적 검증 + 브리지 스모크 테스트
npm run verify        # = node scripts/verify.mjs && node scripts/smoke-bridge.mjs
# (선택) 실제 브라우저 통합 테스트 — python3 + playwright 설치 시
python3 scripts/e2e_www.py
# Android 프로젝트로 복사 + 플러그인 동기화
node scripts/cap.mjs sync android
# 로컬에서 실제 빌드하려면 JDK 21 + Android SDK 필요 (이 작업 환경에는 없음 → GitHub Actions 에서 수행)
cd android && ./gradlew bundleRelease
```

- 아이콘·스플래시 재생성: `python3 scripts/make_android_assets.py` (원본 `store-assets/icon_512.png`, PIL 필요)
- 웹 게임을 수정했다면 `../dist` 를 다시 만든 뒤 `node scripts/prepare-www.mjs` 로 패치를 다시 적용하세요(패치 앵커가 1개라도 다르면 prepare-www 가 실패하며 멈춥니다).

## 8. 검증 결과 (2027-01-01, 이 환경)

- `node scripts/verify.mjs` → **통과 95 / 실패 0** (JS 문법, JSON, 설정, 상품 ID 37개, 게임 소스 `../src` 가격 대조 — 캐릭터 14종·스킨 11종·엽전 3종·단품/팩 상수, 워크플로, 문서) — CI 에서는 `../src` 가 없어 그 소스 대조 절차(~10여 항목)는 건너뜁니다.
- `node scripts/smoke-bridge.mjs` → **통과 38 / 실패 0** (가짜 Capacitor 브리지에서 AdMob 순서·보상형·전면·37상품 중 17가지 키→Play ID→grant 매핑·보유 복원·ITEM_ALREADY_OWNED·웹 모드 no-op)
- `python3 scripts/e2e_www.py` (실제 Chromium/Playwright) → **통과 25 / 실패 0** (상점에서 광고 제거·엽전 10·훈수 5회·닉네임 변경권·스킨 팩·히든 5종 팩·전체 히든 팩·대사권·VIP 결제 → 각각 실제 게임 localStorage 지급 반영 확인, 웹 모드에서는 기존 '연동 예정' 토스트 유지)
- `python3 -c "import yaml; …"` 로 `.github/workflows/build-aab.yml` YAML 파싱 성공
- `node --check` 통과: `native/native-bridge.js`, `scripts/*.mjs`, `scripts/*.cjs`, `www/native/native-bridge.js`, `www/vendor/*.js`, `www/src/*.js`(ESM, 패치된 main.js 포함)
- 이 환경에는 JDK/Android SDK 가 없어 **Gradle `.aab` 빌드는 실행하지 못했습니다** → GitHub Actions 첫 빌드로 확인합니다.

## 9. 남은 일 (사람이 해야 하는 것)

1. GitHub 비공개 저장소 생성 + 푸시 (§2.1), Secret 4개 등록 (§2.2)
2. Actions `Build Android AAB` 실행 → Artifact 에서 `.aab` 확인
3. Play Console: AdMob 앱·광고 단위 생성 → `native-config.json` 에 실제 ID 반영, 인앱 상품 37개 생성 (`INAPP_PRODUCTS.md` 의 권장 순서대로)
4. 내부 테스트 트랙에 `.aab` 업로드 → 라이선스 테스터 계정으로 광고·결제 테스트(특히 AI 2판당 전면광고, 별 +1 보상형, 광고 제거 후 광고 없음, 엽전 충전 후 잔액 반영)
5. 실제 출시(프로덕션) 제출은 메인/사용자 확인 후
