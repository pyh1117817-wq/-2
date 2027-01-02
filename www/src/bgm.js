// 탑골 장기왕 · 첫 화면(홈·로비·대기실) BGM — 가야금·대금·장구 퓨전 인스트루멘털 (미디엄 템포)
//  · 홈·대기실: volume 0.36 (은은하게 루프) · 대국 화면: 0.18 로 자연스럽게 덕킹
//  · 🔊 소리(음소거) 토글과 연동, 백그라운드 이탈(hidden) 시 pause → 복귀 시 재개
//  · 브라우저 자동재생 정책으로 play()가 거부되면 조용히 넘기고 첫 터치/클릭에서 즉시 시작
const BGM_SRC = './assets/bgm/tapgol_lobby_bgm.mp3';
export const BGM_VOL_LOBBY = 0.36;
export const BGM_VOL_GAME = 0.18;

let el = null;             // <audio id="bgm-audio">
let wantPlay = false;      // 화면이 BGM을 원하는 상태
let playing = false;       // 우리가 play()를 호출해 재생 중으로 간주하는 상태
let muted = false;
let hidden = false;
let targetVol = BGM_VOL_LOBBY;
let fadeTimer = null;
let gestureArmed = false;
let playCalls = 0;
let pauseCalls = 0;

function ensure() {
  if (el) return el;
  try {
    el = document.getElementById('bgm-audio');
    if (!el) {
      el = document.createElement('audio');
      el.id = 'bgm-audio';
      el.src = BGM_SRC;
      el.loop = true;
      el.preload = 'auto';
      el.style.display = 'none';
      document.body.appendChild(el);
    } else if (!el.getAttribute('src')) {
      el.setAttribute('src', BGM_SRC);
    }
    el.loop = true;
    try { el.volume = 0; } catch (e) { /* ignore */ }
  } catch (e) { el = null; }
  return el;
}

function fadeTo(target, ms = 450) {
  const a = ensure(); if (!a) return;
  clearInterval(fadeTimer);
  let from = 0;
  try { from = Number(a.volume) || 0; } catch (e) { from = 0; }
  const t0 = performance.now();
  if (ms <= 0) { try { a.volume = target; } catch (e) { /* ignore */ } return; }
  fadeTimer = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    try { a.volume = Math.max(0, Math.min(1, from + (target - from) * k)); } catch (e) { /* ignore */ }
    if (k >= 1) clearInterval(fadeTimer);
  }, 40);
}

function armGesture() {
  if (gestureArmed) return;
  gestureArmed = true;
  const start = () => {
    gestureArmed = false;
    window.removeEventListener('pointerdown', start, true);
    window.removeEventListener('keydown', start, true);
    window.removeEventListener('touchstart', start, true);
    if (wantPlay && !muted && !hidden) doPlay();
  };
  window.addEventListener('pointerdown', start, true);
  window.addEventListener('keydown', start, true);
  window.addEventListener('touchstart', start, true);
}

function doPlay() {
  const a = ensure(); if (!a) return;
  try {
    playCalls += 1;
    const p = a.play();
    playing = true;
    fadeTo(targetVol, 600);
    if (p && typeof p.then === 'function') {
      p.then(() => { playing = true; }).catch(() => { playing = false; armGesture(); });
    }
  } catch (e) { playing = false; armGesture(); }
}

function doPause() {
  const a = ensure(); if (!a) return;
  clearInterval(fadeTimer);
  try { a.pause(); } catch (e) { /* ignore */ }
  playing = false;
  pauseCalls += 1;
}

/** 화면 전환: 'home' | 'lobby' | 'waiting' → 0.36 / 'game' → 0.18 */
export function setBgmScene(scene) {
  wantPlay = true;
  targetVol = scene === 'game' ? BGM_VOL_GAME : BGM_VOL_LOBBY;
  if (muted || hidden) return;
  if (!playing) doPlay();
  else fadeTo(targetVol, 400);
}

/** 🔊 소리 토글 연동 — 음소거 시 즉시 pause, 해제 시 재생 */
export function setBgmMuted(m) {
  muted = !!m;
  if (muted) { doPause(); return; }
  if (wantPlay && !hidden) { if (!playing) doPlay(); else fadeTo(targetVol, 300); }
}

/** 백그라운드 이탈(hidden) 시 pause, 복귀 시 자동 재개 */
export function setBgmHidden(h) {
  hidden = !!h;
  if (hidden) { doPause(); return; }
  if (!muted && wantPlay) { if (!playing) doPlay(); else fadeTo(targetVol, 300); }
}

export function getBgmState() {
  const a = el || (typeof document !== 'undefined' ? document.getElementById('bgm-audio') : null);
  let vol = 0;
  try { vol = a ? Math.round((Number(a.volume) || 0) * 100) / 100 : 0; } catch (e) { vol = 0; }
  return {
    src: a ? (a.getAttribute('src') || '') : '',
    exists: !!a, playing, wantPlay, muted, hidden,
    volume: vol, targetVol, playingTarget: playing && !muted && !hidden,
    playCalls, pauseCalls, gestureArmed,
    currentTime: a ? a.currentTime : 0, duration: a && isFinite(a.duration) ? a.duration : 0,
  };
}
