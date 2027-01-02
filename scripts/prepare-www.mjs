#!/usr/bin/env node
// 웹 빌드(../dist)를 복사해 Android WebView 용 www/ 를 만듭니다. (기존 dist/·라이브 배포는 건드리지 않음)
//   1) ../dist → www
//   2) Capacitor/AdMob/결제 플러그인 UMD 번들 → www/vendor
//   3) native/native-bridge.js → www/native/
//   4) www/index.html 에 브리지 스크립트 삽입 (앱 모듈 ./src/main.js 보다 먼저)
//   5) www/src/main.js (Android 사본에만!) 에 네이티브 광고·결제 연결 패치 적용
//      - 광고: showAdOverlay(전면) · #star-ad-btn(보상형) · #mc-trial(보상형)
//      - 결제: 상점/캐릭터/스킨/대사권 버튼 → window.__TAPGOL_NATIVE__.purchaseByKey(key)
//      (브리지가 없는 일반 웹에서는 모든 패치가 기존 코드로 그대로 폴백)
//   6) native-config.json → www/native-config.json 반영 (apply-config)
//
// 사용: node scripts/prepare-www.mjs [--source ../dist]
import { cpSync, rmSync, mkdirSync, existsSync, readFileSync, writeFileSync, copyFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { applyConfig } from './apply-config.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const srcIdx = args.indexOf('--source');
const webSrc = path.resolve(root, srcIdx >= 0 && args[srcIdx + 1] ? args[srcIdx + 1] : process.env.WEB_BUILD_DIR || '../dist');
const wwwDir = path.join(root, 'www');

if (!existsSync(path.join(webSrc, 'index.html'))) {
  console.error(`[prepare-www] 웹 빌드를 찾을 수 없습니다: ${webSrc} (index.html 없음)`);
  process.exit(1);
}

// 1) 웹 빌드 복사
rmSync(wwwDir, { recursive: true, force: true });
mkdirSync(wwwDir, { recursive: true });
cpSync(webSrc, wwwDir, { recursive: true });
console.log(`[prepare-www] web → www 복사: ${webSrc} → ${wwwDir}`);

// 2) 벤더 번들
const vendorDir = path.join(wwwDir, 'vendor');
mkdirSync(vendorDir, { recursive: true });
const vendorFiles = [
  ['@capacitor/core/dist/capacitor.js', 'capacitor.js'],
  ['@capacitor-community/admob/dist/plugin.js', 'admob-plugin.js'],
  ['@capgo/native-purchases/dist/plugin.js', 'native-purchases-plugin.js'],
];
for (const [from, to] of vendorFiles) {
  const src = path.join(root, 'node_modules', from);
  if (!existsSync(src)) {
    console.error(`[prepare-www] 플러그인 번들이 없습니다: ${from} — 먼저 npm install 을 실행하세요`);
    process.exit(1);
  }
  copyFileSync(src, path.join(vendorDir, to));
}
console.log('[prepare-www] vendor:', readdirSync(vendorDir).join(', '));

// 3) 네이티브 브리지 복사
const nativeSrc = path.join(root, 'native');
const nativeOut = path.join(wwwDir, 'native');
mkdirSync(nativeOut, { recursive: true });
for (const f of readdirSync(nativeSrc)) {
  if (f.endsWith('.js')) copyFileSync(path.join(nativeSrc, f), path.join(nativeOut, f));
}
console.log('[prepare-www] native:', readdirSync(nativeOut).join(', '));

// 4) index.html — 브리지 스크립트를 앱 모듈 스크립트 바로 앞에 삽입
const indexPath = path.join(wwwDir, 'index.html');
let html = readFileSync(indexPath, 'utf8');
const MODULE_ANCHOR = '<script type="module" src="./src/main.js"></script>';
const HEAD_SNIPPET = `<!-- [android-native] Capacitor + AdMob + Google Play Billing 브리지 (scripts/prepare-www.mjs 자동 삽입) -->
<script src="./vendor/capacitor.js"></script>
<script src="./vendor/admob-plugin.js"></script>
<script src="./vendor/native-purchases-plugin.js"></script>
<script src="./native/native-bridge.js"></script>
`;
if (!html.includes(MODULE_ANCHOR)) {
  console.error('[prepare-www] index.html 에서 앱 모듈 스크립트 앵커를 찾지 못했습니다');
  process.exit(1);
}
html = html.replace(MODULE_ANCHOR, HEAD_SNIPPET + MODULE_ANCHOR);
writeFileSync(indexPath, html, 'utf8');
console.log('[prepare-www] index.html 브리지 스크립트 삽입 완료');

// 5) www/src/main.js 패치 (Android 사본에만 적용)
const mainPath = path.join(wwwDir, 'src', 'main.js');
let mainJs = readFileSync(mainPath, 'utf8');

const patches = [
  {
    name: '네이티브 헬퍼 함수 주입',
    find: `function adFreeActive() { return isAdFree() || lsGet(VIP_KEY) === '1'; }`,
    replace: `// ── [android-native] Capacitor AdMob + Google Play Billing 브리지 연결 (www/native/native-bridge.js) ──
// 일반 웹(dist/·surge)에서는 window.__TAPGOL_NATIVE__ 가 없어 모든 헬퍼가 기존 동작으로 폴백합니다.
function __nativeAdsApi() { return (typeof window !== 'undefined' && window.__TAPGOL_NATIVE_ADS__) ? window.__TAPGOL_NATIVE_ADS__ : null; }
function __nativeBillingApi() { return (typeof window !== 'undefined' && window.__TAPGOL_NATIVE__) ? window.__TAPGOL_NATIVE__ : null; }
function __nativeBuy(key, label) {
  const api = __nativeBillingApi();
  if (!api || typeof api.purchaseByKey !== 'function') return false;
  api.purchaseByKey(key).then((r) => {
    if (r && r.ok) toast(\`✅ 결제 완료! \${label || ''}\${r.alreadyOwned ? ' (보유 복원)' : ''}\`);
    else if (r && r.cancelled) toast('결제를 취소했어요');
    else toast(\`결제할 수 없어요 (\${(r && r.reason) || 'ERROR'})\`);
  }).catch((e) => toast(\`결제 실패: \${(e && e.message) || e}\`));
  return true;
}

function adFreeActive() { return isAdFree() || lsGet(VIP_KEY) === '1'; }`,
  },
  {
    name: '전면 광고 오버레이 → AdMob 전면광고 우선 (실패 시 기존 오버레이 폴백)',
    find: `function showAdOverlay() {
  if ($('ad-overlay')) return;`,
    replace: `function showAdOverlay() {
  const __na = __nativeAdsApi();
  if (__na && typeof __na.showInterstitial === 'function' && !window.__tapgolAdFallback) {
    window.__tapgolAdFallback = true;
    Promise.resolve(__na.showInterstitial()).then((r) => {
      if (r && r.shown) { window.__tapgolAdFallback = false; return; }
      showAdOverlay(); // 네이티브 광고 실패 → 기존 3초 오버레이로 폴백 (플래그 유지로 재진입 방지)
      window.__tapgolAdFallback = false;
    }).catch(() => {
      showAdOverlay();
      window.__tapgolAdFallback = false;
    });
    return;
  }
  if ($('ad-overlay')) return;`,
  },
  {
    name: '별 +1 버튼 → AdMob 보상형 우선',
    find: `  $('star-ad-btn').onclick = () => {
    const btn = $('star-ad-btn'); if (!btn || S.starAdBusy) return;`,
    replace: `  $('star-ad-btn').onclick = () => {
    const __na = __nativeAdsApi();
    if (__na && typeof __na.showRewarded === 'function' && !S.starAdBusy) {
      S.starAdBusy = true;
      toast('📺 광고를 불러오는 중…');
      Promise.resolve(__na.showRewarded()).then((r) => {
        S.starAdBusy = false;
        if (r && r.rewarded) {
          const n = addStars(1); renderWallet();
          toast(\`📺 광고 시청 완료! 별 +1 (⭐ \${n}/\${STAR_MAX})\`);
          if ($('modal-stars')) openStarModal({ shortage: false });
        } else if (r && r.reason === 'cancelled') toast('광고를 끝까지 보면 별을 받을 수 있어요');
        else toast('지금은 광고를 볼 수 없어요. 잠시 후 다시 시도해 주세요.');
      }).catch(() => { S.starAdBusy = false; toast('광고를 표시하지 못했어요. 잠시 후 다시 시도해 주세요.'); });
      return;
    }
    const btn = $('star-ad-btn'); if (!btn || S.starAdBusy) return;`,
  },
  {
    name: '히든 캐릭터 1판 무료 체험 → AdMob 보상형 우선',
    find: `  $('mc-trial').onclick = () => {
    closeModal();
    S.trialAvatar = c.id;
    toast(\`광고 시청 완료! \${c.name} 1판 무료 체험을 시작합니다\`);
    startAI('중급');
  };`,
    replace: `  $('mc-trial').onclick = () => {
    const __startTrial = () => {
      closeModal();
      S.trialAvatar = c.id;
      toast(\`광고 시청 완료! \${c.name} 1판 무료 체험을 시작합니다\`);
      startAI('중급');
    };
    const __na = __nativeAdsApi();
    if (__na && typeof __na.showRewarded === 'function') {
      toast('📺 광고를 불러오는 중…');
      Promise.resolve(__na.showRewarded()).then((r) => {
        if (r && r.rewarded) __startTrial();
        else if (r && r.reason === 'cancelled') toast('광고를 끝까지 보면 무료 체험을 시작할 수 있어요');
        else toast('지금은 광고를 볼 수 없어요. 잠시 후 다시 시도해 주세요.');
      }).catch(() => toast('광고를 표시하지 못했어요. 잠시 후 다시 시도해 주세요.'));
      return;
    }
    __startTrial();
  };`,
  },
  {
    name: '캐릭터 개별 해금 버튼 → 네이티브 결제',
    find: `  $('mc-buy').onclick = () => toast('Google Play 결제는 연동 예정이에요! 지금은 소리 미리 듣기·광고 1판 무료 체험으로 만나보세요');`,
    replace: `  $('mc-buy').onclick = () => { if (__nativeBuy(\`hidden:\${c.id}\`, c.name)) return; toast('Google Play 결제는 연동 예정이에요! 지금은 소리 미리 듣기·광고 1판 무료 체험으로 만나보세요'); };`,
  },
  {
    name: '히든 5종 팩 버튼 → 네이티브 결제',
    find: "  $('mc-pack').onclick = () => toast(`히든 14종 중 5종 팩 ₩${HIDDEN_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`);",
    replace: "  $('mc-pack').onclick = () => { if (__nativeBuy('hiddenpack', '히든 5종 팩')) return; toast(`히든 14종 중 5종 팩 ₩${HIDDEN_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`); };",
  },
  {
    name: '전체 히든 팩 버튼 → 네이티브 결제',
    find: "  $('mc-pack-all').onclick = () => toast(`전체 히든 14종 팩 ₩${HIDDEN_ALL_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`);",
    replace: "  $('mc-pack-all').onclick = () => { if (__nativeBuy('hiddenallpack', '전체 히든 14종 팩')) return; toast(`전체 히든 14종 팩 ₩${HIDDEN_ALL_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`); };",
  },
  {
    name: '스킨 올인원 팩 버튼 → 네이티브 결제',
    find: "  $('msk-pack').onclick = () => toast(`유료 11종 올인원 스킨 팩 ₩${SKIN_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`);",
    replace: "  $('msk-pack').onclick = () => { if (__nativeBuy('skinpack', '유료 11종 스킨 팩')) return; toast(`유료 11종 올인원 스킨 팩 ₩${SKIN_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`); };",
  },
  {
    name: '스킨 개별 구매 버튼 → 네이티브 결제',
    find: "      toast(`Google Play 결제는 연동 예정이에요 (${skinById(id).name} ₩${skinById(id).price.toLocaleString()})`);",
    replace: "      if (__nativeBuy(`skin:${id}`, skinById(id).name)) return;\n      toast(`Google Play 결제는 연동 예정이에요 (${skinById(id).name} ₩${skinById(id).price.toLocaleString()})`);",
  },
  {
    name: '커스텀 도발 대사권 버튼 → 네이티브 결제',
    find: `  $('cv-buy').onclick = () => toast('Google Play 결제는 연동 예정이에요! (커스텀 도발 대사권 ₩1,500)');`,
    replace: `  $('cv-buy').onclick = () => { if (__nativeBuy('voice', '커스텀 도발 대사권')) return; toast('Google Play 결제는 연동 예정이에요! (커스텀 도발 대사권 ₩1,500)'); };`,
  },
  {
    name: '탑골 VIP 팩 버튼 → 네이티브 결제',
    find: `  $('cv-vip').onclick = () => toast('Google Play 결제는 연동 예정이에요! (탑골 VIP 팩 ₩9,900)');`,
    replace: `  $('cv-vip').onclick = () => { if (__nativeBuy('vip', '탑골 VIP 팩')) return; toast('Google Play 결제는 연동 예정이에요! (탑골 VIP 팩 ₩9,900)'); };`,
  },
  {
    name: '상점 모달 버튼 전체 → 네이티브 결제',
    find: `  $('modal-shop').querySelectorAll('.offer-btn').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.coin) {
      const pack = COIN_PACKS.find((p) => p.coins === parseInt(b.dataset.coin, 10)) || { coins: parseInt(b.dataset.coin, 10), price: 0 };
      toast(\`🪙 엽전 \${pack.coins}개 · ₩\${pack.price.toLocaleString()} · Google Play 결제 연동 예정이에요\`); return;
    }
    if (b.dataset.p && b.dataset.cid) { openCharModal(characterById(b.dataset.cid)); return; }
    if (b.dataset.p === 'skinpack') { toast(\`유료 11종 올인원 스킨 팩 ₩\${SKIN_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요\`); return; }
    if (b.dataset.p === 'nickticket') { toast(\`닉네임 변경권 ₩\${NICK_CHANGE_PRICE.toLocaleString()} (1회용) · Google Play 결제 연동 예정이에요\`); return; }
    if (b.dataset.p === 'hiddenpack' || b.dataset.p === 'hiddenallpack') {
      toast(\`\${b.querySelector('span').textContent} · Google Play 결제 연동 예정이에요\`); return;
    }
    toast(\`Google Play 결제는 연동 예정이에요 (\${b.querySelector('span').textContent})\`);
  }));`,
    replace: `  $('modal-shop').querySelectorAll('.offer-btn').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.coin) {
      const pack = COIN_PACKS.find((p) => p.coins === parseInt(b.dataset.coin, 10)) || { coins: parseInt(b.dataset.coin, 10), price: 0 };
      if (__nativeBuy(\`coin:\${pack.coins}\`, \`엽전 \${pack.coins}개\`)) return;
      toast(\`🪙 엽전 \${pack.coins}개 · ₩\${pack.price.toLocaleString()} · Google Play 결제 연동 예정이에요\`); return;
    }
    if (b.dataset.p && b.dataset.cid) { openCharModal(characterById(b.dataset.cid)); return; }
    const __pKey = b.dataset.p || '';
    const __label = b.querySelector('span') ? b.querySelector('span').textContent : __pKey;
    if (__pKey === 'hunsu5') { if (__nativeBuy('hunsu:5', __label)) return; }
    else if (__pKey === 'hunsu25') { if (__nativeBuy('hunsu:25', __label)) return; }
    else if (__pKey === 'skinpack') { if (__nativeBuy('skinpack', __label)) return; }
    else if (__pKey === 'nickticket') { if (__nativeBuy('nickticket', __label)) return; }
    else if (__pKey === 'adfree' || __pKey === 'vip' || __pKey === 'voice' || __pKey === 'hiddenpack' || __pKey === 'hiddenallpack') { if (__nativeBuy(__pKey, __label)) return; }
    toast(\`Google Play 결제는 연동 예정이에요 (\${__label})\`);
  }));`,
  },
  {
    name: '훈수 5회 구매 버튼(#mh-buy5) → 네이티브 결제',
    find: `  $('mh-buy5').onclick = () => toast('Google Play 결제는 연동 예정이에요 (훈수 5회 ₩1,100)');`,
    replace: `  $('mh-buy5').onclick = () => { if (__nativeBuy('hunsu:5', '훈수 5회')) return; toast('Google Play 결제는 연동 예정이에요 (훈수 5회 ₩1,100)'); };`,
  },
  {
    name: '훈수 25회 구매 버튼(#mh-buy25) → 네이티브 결제',
    find: `  $('mh-buy25').onclick = () => toast('Google Play 결제는 연동 예정이에요 (훈수 25회 ₩3,900)');`,
    replace: `  $('mh-buy25').onclick = () => { if (__nativeBuy('hunsu:25', '훈수 25회')) return; toast('Google Play 결제는 연동 예정이에요 (훈수 25회 ₩3,900)'); };`,
  },
];

let patched = 0;
for (const p of patches) {
  const count = mainJs.split(p.find).length - 1;
  if (count !== 1) {
    console.error(`[prepare-www] 패치 앵커 실패: "${p.name}" — 일치 ${count}회 (정확히 1회여야 함). 웹 빌드가 바뀌었는지 확인하세요.`);
    process.exit(1);
  }
  mainJs = mainJs.replace(p.find, p.replace);
  patched += 1;
}
writeFileSync(mainPath, mainJs, 'utf8');
console.log(`[prepare-www] www/src/main.js 패치 ${patched}/${patches.length}개 적용`);

// 6) native-config.json 반영
applyConfig(root);
console.log('[prepare-www] 완료 — 다음: node scripts/cap.mjs sync android');
