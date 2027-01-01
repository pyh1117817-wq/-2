// 탑골 장기왕 · Web Audio 착수음/목탁/징/큰북 효과음
// 소리 토글: localStorage 'tapgol_janggi_muted_v1'

const MUTE_KEY = 'tapgol_janggi_muted_v1';
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* ignore */ }

let ctx = null;
let noiseBuf = null;

export function isMuted() { return muted; }
export function setMuted(m) {
  muted = !!m;
  try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch { /* ignore */ }
}
export function toggleMuted() { setMuted(!muted); return muted; }

function ac() {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  } catch { return null; }
}

/**
 * 모바일 브라우저 오디오 잠금 해제 — 사용자 제스처(버튼 클릭) 핸들러 안에서 즉시 호출한다.
 *  · Web Audio 컨텍스트를 만들고/재개(resume)해 두어, 같은 제스처에서 시작하는 세레모니 효과음이 바로 나오게 한다.
 *  · HTMLAudioElement(캐릭터 MP3)는 호출부가 같은 제스처 안에서 play()를 호출하는 것으로 허용된다.
 */
export function unlockAudio() {
  try {
    const c = ac();
    if (c && c.state === 'suspended') { const p = c.resume(); if (p && typeof p.catch === 'function') p.catch(() => {}); }
    return !!c;
  } catch { return false; }
}

function noise(c, dur) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.4, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  return src;
}

function tone(c, { type = 'sine', freq = 220, freqEnd = null, dur = 0.15, gain = 0.2, delay = 0, attack = 0.005 }) {
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (freqEnd != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noiseBurst(c, { dur = 0.05, gain = 0.25, delay = 0, filter = 1800, type = 'bandpass', q = 0.9 }) {
  const t0 = c.currentTime + delay;
  const src = noise(c, dur);
  const f = c.createBiquadFilter();
  f.type = type; f.frequency.value = filter; f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start(t0); src.stop(t0 + dur + 0.02);
}

/** 장기알 착수 '탁!' (중간 무게 기본값) */
export function playMove() { playPlace('mid', false); }

/** 기물 포획 '딱-탁!' (중간 무게 기본값) */
export function playCapture() { playPlace('mid', true); }

/** 선택/UI 클릭: 짧은 목탁 */
export function playSelect() {
  const c = ac(); if (!c) return;
  try {
    noiseBurst(c, { dur: 0.02, gain: 0.1, filter: 2600 });
    tone(c, { type: 'sine', freq: 700, freqEnd: 520, dur: 0.045, gain: 0.08 });
  } catch { /* ignore */ }
}

/** 장군!: 묵직한 큰북 타격 + 쇠징 울림 */
export function playCheck() {
  const c = ac(); if (!c) return;
  try {
    // 큰북 (두 번)
    noiseBurst(c, { dur: 0.16, gain: 0.5, filter: 180, type: 'lowpass' });
    tone(c, { type: 'sine', freq: 92, freqEnd: 44, dur: 0.5, gain: 0.55 });
    noiseBurst(c, { dur: 0.14, gain: 0.34, filter: 150, type: 'lowpass', delay: 0.16 });
    tone(c, { type: 'sine', freq: 82, freqEnd: 40, dur: 0.45, gain: 0.4, delay: 0.16 });
    // 징(꽹과리) 배음
    tone(c, { type: 'sine', freq: 440, freqEnd: 432, dur: 1.1, gain: 0.16, delay: 0.02 });
    tone(c, { type: 'sine', freq: 660, freqEnd: 640, dur: 0.8, gain: 0.09, delay: 0.02 });
    tone(c, { type: 'triangle', freq: 1320, freqEnd: 1260, dur: 0.45, gain: 0.05, delay: 0.02 });
  } catch { /* ignore */ }
}

/** 외통수: 장군보다 길고 웅장하게 */
export function playCheckmate() {
  playCheck();
  const c = ac(); if (!c) return;
  try {
    tone(c, { type: 'sine', freq: 392, dur: 0.9, gain: 0.14, delay: 0.28 });
    tone(c, { type: 'sine', freq: 523, dur: 1.0, gain: 0.13, delay: 0.42 });
    tone(c, { type: 'sine', freq: 659, dur: 1.2, gain: 0.12, delay: 0.56 });
    noiseBurst(c, { dur: 0.3, gain: 0.3, filter: 120, type: 'lowpass', delay: 0.28 });
  } catch { /* ignore */ }
}

/** 멍군: 가벼운 방울 */
export function playMunggun() {
  const c = ac(); if (!c) return;
  try {
    tone(c, { type: 'sine', freq: 880, freqEnd: 1040, dur: 0.16, gain: 0.16 });
    tone(c, { type: 'sine', freq: 1320, dur: 0.2, gain: 0.08, delay: 0.05 });
  } catch { /* ignore */ }
}

export function playPass() {
  const c = ac(); if (!c) return;
  try {
    tone(c, { type: 'sine', freq: 440, freqEnd: 330, dur: 0.14, gain: 0.12 });
  } catch { /* ignore */ }
}

export function playChat() {
  const c = ac(); if (!c) return;
  try {
    tone(c, { type: 'sine', freq: 660, freqEnd: 880, dur: 0.09, gain: 0.1 });
  } catch { /* ignore */ }
}

export function playWin() {
  const c = ac(); if (!c) return;
  try {
    [523, 659, 784, 1047].forEach((f, i) => tone(c, { type: 'triangle', freq: f, dur: 0.3, gain: 0.16, delay: i * 0.11 }));
  } catch { /* ignore */ }
}

export function playLose() {
  const c = ac(); if (!c) return;
  try {
    [440, 370, 311, 262].forEach((f, i) => tone(c, { type: 'triangle', freq: f, dur: 0.32, gain: 0.13, delay: i * 0.13 }));
  } catch { /* ignore */ }
}

export function playPromote() {
  const c = ac(); if (!c) return;
  try {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(c, { type: 'sine', freq: f, dur: 0.4, gain: 0.14, delay: i * 0.09 }));
  } catch { /* ignore */ }
}

/** 진동 (지원 기기에서만, 조용히 무시) */
export function vibrate(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* ignore */ }
}

/** 타이머 임박: 째깍째깍 초침 소리 */
export function playTick(urgent = false) {
  const c = ac(); if (!c) return;
  try {
    noiseBurst(c, { dur: 0.018, gain: urgent ? 0.16 : 0.1, filter: urgent ? 2600 : 3600, type: 'bandpass' });
    tone(c, { type: 'square', freq: urgent ? 1500 : 1900, freqEnd: urgent ? 1100 : 1500, dur: 0.03, gain: urgent ? 0.07 : 0.045 });
  } catch { /* ignore */ }
}

/** 타이머 임박: 묵직한 심장 박동 (쿵...쿵...) */
export function playHeartbeat(intensity = 1) {
  const c = ac(); if (!c) return;
  try {
    const g1 = 0.34 * intensity + 0.12, g2 = 0.24 * intensity + 0.08;
    tone(c, { type: 'sine', freq: 68, freqEnd: 42, dur: 0.16, gain: g1, attack: 0.012 });
    tone(c, { type: 'sine', freq: 60, freqEnd: 38, dur: 0.14, gain: g2, delay: 0.17, attack: 0.012 });
    noiseBurst(c, { dur: 0.05, gain: 0.06 * intensity, filter: 120, type: 'lowpass' });
  } catch { /* ignore */ }
}

/** ── 장기알 착수음: 기물 무게 × 알 재질(스킨)별 합성 ─────────────────────
 *  · 무게(kind): heavy(궁·차·포) 낮고 묵직·큰 볼륨 / mid(마·상·사) 단단한 중간톤 / light(졸·병) 높고 가벼움
 *    → 모든 재질에 무게별 피치·볼륨 배율(lift)을 그대로 곱한다.
 *  · 재질(material, 스킨 id로 판별):
 *      wood      (wood, rustic)              비자나무판에 내리치는 묵직한 '탁!' — 임팩트 노이즈 + 180~420Hz 목재 공명
 *      porcelain (celadon, jade)             맑고 단단한 '또옥!/쨍!' — 1400~2800Hz 사인/트라이앵글 배음 + 짧은 잔향
 *      metal     (bottlecap, coin, obsidian) 찰진 '챙!/팅!' — 비화성 금속 배음 1800/2700/4100Hz + 날카로운 트랜지언트
 *      stone     (pebble)                    둔탁하고 무거운 '툭!' — 저역 bandpass 노이즈 + 120Hz 짧은 쿵
 *      jelly     (jelly, banchan)            말랑하고 통통 튀는 '뾱!/퐁!' — 빠른 upward pitch bend 220→560Hz
 *      neon      (neon)                      깔끔한 퓨처리스틱 펄스 클릭
 *      pixel     (pixel)                     8비트 스퀘어 칩튠 '띡/뾱!'
 *  · 포획(capture): 약 28ms 뒤 두 번째 충돌을 겹친 이중 임팩트('딱-탁!', '쨍-쨍!', '챙-챙!' …)
 */
const PLACE_PROFILE = {
  heavy: {
    click: 980, clickQ: 1.15, clickGain: 0.5, clickDur: 0.025,
    body1: 236, body1End: 152, body1Dur: 0.09, body1Gain: 0.5,
    body2: 178, body2End: 104, body2Dur: 0.085, body2Gain: 0.38,
    knock: 420, knockEnd: 300, knockDur: 0.06, knockGain: 0.14, lift: 1,
    tone: 0.9, ring: 1500, bump: 120,
  },
  mid: {
    click: 1550, clickQ: 1.0, clickGain: 0.36, clickDur: 0.019,
    body1: 306, body1End: 208, body1Dur: 0.075, body1Gain: 0.4,
    body2: 232, body2End: 152, body2Dur: 0.07, body2Gain: 0.29,
    knock: 560, knockEnd: 400, knockDur: 0.05, knockGain: 0.1, lift: 1,
    tone: 1.0, ring: 1680, bump: 150,
  },
  light: {
    click: 1900, clickQ: 0.95, clickGain: 0.3, clickDur: 0.014,
    body1: 372, body1End: 268, body1Dur: 0.056, body1Gain: 0.32,
    body2: 286, body2End: 198, body2Dur: 0.052, body2Gain: 0.22,
    knock: 760, knockEnd: 560, knockDur: 0.04, knockGain: 0.07, lift: 1.12,
    tone: 1.12, ring: 1900, bump: 185,
  },
};

/** 스킨 id → 재질 그룹 (별칭 포함) */
const SKIN_MATERIAL = {
  wood: 'wood', classic: 'wood', rustic: 'wood', rough_wood: 'wood',
  celadon: 'porcelain', jade: 'porcelain', porcelain: 'porcelain',
  bottlecap: 'metal', coin: 'metal', obsidian: 'metal', obsidian_gold: 'metal', metal: 'metal',
  pebble: 'stone', stone: 'stone',
  jelly: 'jelly', banchan: 'jelly', danmuji: 'jelly', jelly_danmuji: 'jelly',
  neon: 'neon',
  pixel: 'pixel', pixel8: 'pixel',
};
export function materialOfSkin(skinId) { return SKIN_MATERIAL[skinId] || 'wood'; }

function slamWood(c, P, vol, delay, scale, gains) {
  // ① 알-판 임팩트 '딱' (bandpass 900~2400Hz, 12~25ms 초고속 감쇠)
  noiseBurst(c, { dur: P.clickDur, gain: P.clickGain * vol * gains, filter: P.click * scale, type: 'bandpass', q: P.clickQ, delay });
  // ①-b 살짝 낮은 2차 임팩트 — 알 모서리와 판결이 맞닿는 거친 소리
  noiseBurst(c, { dur: P.clickDur * 0.85, gain: P.clickGain * 0.45 * vol * gains, filter: Math.max(900, P.click * 0.62 * scale), type: 'bandpass', q: 0.8, delay: delay + 0.001 });
  // ② 목재 바디 공명 '탁/통' — 짧은 pitch drop (triangle + sine)
  tone(c, { type: 'triangle', freq: P.body1 * scale, freqEnd: P.body1End * scale, dur: P.body1Dur, gain: P.body1Gain * vol * gains, delay, attack: 0.002 });
  tone(c, { type: 'sine', freq: P.body2 * scale, freqEnd: P.body2End * scale, dur: P.body2Dur, gain: P.body2Gain * vol * gains, delay: delay + 0.001, attack: 0.003 });
  // ③ 판 위로 퍼지는 배음 울림
  tone(c, { type: 'sine', freq: P.knock * scale, freqEnd: P.knockEnd * scale, dur: P.knockDur, gain: P.knockGain * vol * gains, delay: delay + 0.002, attack: 0.002 });
}

function clinkPorcelain(c, P, vol, delay, scale, gains) {
  const f = P.ring * scale;
  // 날카로운 도자기 트랜지언트 '딱'
  noiseBurst(c, { dur: 0.012, gain: 0.3 * vol * gains, filter: f * 1.5, type: 'bandpass', q: 1.6, delay });
  // 맑은 배음 '또옥!/쨍!' — 1400~2800Hz 사인/트라이앵글 + 살짝 어긋난 2번째 사인으로 쨍한 맥놀이
  tone(c, { type: 'sine', freq: f, dur: 0.22, gain: 0.26 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'sine', freq: f * 1.012, dur: 0.2, gain: 0.1 * vol * gains, delay: delay + 0.002, attack: 0.001 });
  tone(c, { type: 'triangle', freq: f * 1.5, dur: 0.16, gain: 0.14 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'sine', freq: f * 1.86, dur: 0.12, gain: 0.07 * vol * gains, delay: delay + 0.001, attack: 0.001 });
  // 짧은 몸통 '톡' (단단함)
  tone(c, { type: 'triangle', freq: P.body1 * 1.1 * scale, freqEnd: P.body1 * 0.8 * scale, dur: 0.035, gain: 0.14 * vol * gains, delay, attack: 0.002 });
}

function clangMetal(c, P, vol, delay, scale, gains) {
  // 날카로운 금속 트랜지언트 '챙'
  noiseBurst(c, { dur: 0.01, gain: 0.4 * vol * gains, filter: 3600 * scale, type: 'bandpass', q: 2.2, delay });
  // 비화성 금속 배음 1800 / 2700 / 4100Hz + 저역 금속 몸통 → 찰진 '챙!/팅!'
  tone(c, { type: 'triangle', freq: 1800 * scale, dur: 0.17, gain: 0.2 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'sine', freq: 1800 * scale * 1.007, dur: 0.15, gain: 0.1 * vol * gains, delay: delay + 0.002, attack: 0.001 });
  tone(c, { type: 'sine', freq: 2700 * scale, dur: 0.13, gain: 0.15 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'sine', freq: 4100 * scale, dur: 0.09, gain: 0.09 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'triangle', freq: 620 * scale, freqEnd: 480 * scale, dur: 0.05, gain: 0.16 * vol * gains, delay, attack: 0.002 });
  tone(c, { type: 'sine', freq: P.body2 * 2.6 * scale, dur: 0.06, gain: 0.1 * vol * gains, delay, attack: 0.002 });
}

function thudStone(c, P, vol, delay, scale, gains) {
  // ① 저역 bandpass 노이즈 '툭' — 둔탁한 돌 부딪힘
  noiseBurst(c, { dur: 0.05, gain: 0.5 * vol * gains, filter: 380 * scale, type: 'bandpass', q: 0.7, delay });
  noiseBurst(c, { dur: 0.012, gain: 0.14 * vol * gains, filter: 1200 * scale, type: 'bandpass', q: 0.9, delay });
  // ② 120Hz 짧은 쿵 (돌의 무게)
  tone(c, { type: 'sine', freq: P.bump * scale, freqEnd: P.bump * 0.55 * scale, dur: 0.08, gain: 0.46 * vol * gains, delay, attack: 0.002 });
  tone(c, { type: 'triangle', freq: P.body2 * scale, freqEnd: P.body2 * 0.6 * scale, dur: 0.045, gain: 0.22 * vol * gains, delay, attack: 0.002 });
  tone(c, { type: 'sine', freq: P.body1 * 0.9 * scale, freqEnd: P.body1 * 0.5 * scale, dur: 0.05, gain: 0.16 * vol * gains, delay: delay + 0.002, attack: 0.003 });
}

function boingJelly(c, P, vol, delay, scale, gains) {
  // 빠른 upward pitch bend 220→560Hz: 말랑하고 통통 튀는 '뾱!/퐁!'
  const f0 = 220 * scale, f1 = 560 * scale;
  tone(c, { type: 'sine', freq: f0, freqEnd: f1, dur: 0.085, gain: 0.4 * vol * gains, delay, attack: 0.004 });
  tone(c, { type: 'triangle', freq: f0 * 1.5, freqEnd: f1 * 1.5, dur: 0.06, gain: 0.12 * vol * gains, delay: delay + 0.004, attack: 0.004 });
  // 젤리 표면의 작은 '뽁' — 부드러운 저역 노이즈
  noiseBurst(c, { dur: 0.018, gain: 0.16 * vol * gains, filter: 620 * scale, type: 'lowpass', q: 0.7, delay });
  // 살짝 남는 젤리 떨림(짧은 잔향)
  tone(c, { type: 'sine', freq: f1 * 1.02, freqEnd: f1 * 0.94, dur: 0.07, gain: 0.09 * vol * gains, delay: delay + 0.055, attack: 0.004 });
}

function pulseNeon(c, P, vol, delay, scale, gains) {
  // 깔끔한 퓨처리스틱 펄스 클릭: 짧은 사인 블립 + 아래로 스윕하는 펄스 + 디지털 클릭
  const f = 1320 * scale;
  noiseBurst(c, { dur: 0.008, gain: 0.16 * vol * gains, filter: 3200 * scale, type: 'bandpass', q: 1.4, delay });
  tone(c, { type: 'sine', freq: f, dur: 0.05, gain: 0.24 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'square', freq: f * 0.5, freqEnd: f * 0.34, dur: 0.045, gain: 0.07 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'triangle', freq: f * 1.5, freqEnd: f * 1.1, dur: 0.03, gain: 0.1 * vol * gains, delay: delay + 0.004, attack: 0.001 });
  tone(c, { type: 'sine', freq: 440 * scale, freqEnd: 220 * scale, dur: 0.07, gain: 0.1 * vol * gains, delay, attack: 0.002 });
}

function chipPixel(c, P, vol, delay, scale, gains) {
  // 8비트 스퀘어 칩튠 '띡/뾱!'
  const f = 440 * scale;
  noiseBurst(c, { dur: 0.006, gain: 0.12 * vol * gains, filter: 4200 * scale, type: 'bandpass', q: 1.2, delay });
  tone(c, { type: 'square', freq: f * 1.25, freqEnd: f * 0.75, dur: 0.055, gain: 0.16 * vol * gains, delay, attack: 0.001 });
  tone(c, { type: 'square', freq: f * 2.5, freqEnd: f * 1.5, dur: 0.03, gain: 0.08 * vol * gains, delay: delay + 0.012, attack: 0.001 });
  tone(c, { type: 'triangle', freq: P.body2 * scale, freqEnd: P.body2 * 0.7 * scale, dur: 0.04, gain: 0.12 * vol * gains, delay, attack: 0.001 });
}

export function playPlace(kind = 'mid', capture = false, skin = 'wood') {
  const c = ac(); if (!c) return;
  try {
    const P = PLACE_PROFILE[kind] || PLACE_PROFILE.mid;
    const vol = (capture ? 1.18 : 1) * P.lift;
    const mat = materialOfSkin(skin);
    const rough = (skin === 'rustic' || skin === 'rough_wood');
    // 거친 수제 나무알: 임팩트는 살짝 둔하게, 나무 몸통 울림은 더 길고 두껍게
    const woodP = rough ? { ...P, click: P.click * 0.82, clickGain: P.clickGain * 0.92, body1Dur: P.body1Dur * 1.2, body2Dur: P.body2Dur * 1.18, body2Gain: P.body2Gain * 1.18 } : P;
    const hit = (delay = 0, scale = 1, gains = 1) => {
      if (mat === 'porcelain') clinkPorcelain(c, P, vol, delay, scale, gains);
      else if (mat === 'metal') clangMetal(c, P, vol, delay, scale, gains);
      else if (mat === 'stone') thudStone(c, P, vol, delay, scale, gains);
      else if (mat === 'jelly') boingJelly(c, P, vol, delay, scale, gains);
      else if (mat === 'neon') pulseNeon(c, P, vol, delay, scale, gains);
      else if (mat === 'pixel') chipPixel(c, P, vol, delay, scale, gains);
      else slamWood(c, woodP, vol, delay, scale, gains);
    };
    hit(0, 1, 1);
    // 포획: 두 알이 부딪히는 이중 임팩트 — 약 28ms 뒤 두 번째 충돌을 약간 높은 톤으로 겹침
    if (capture) hit(0.028, 1.1, 0.82);
  } catch { /* ignore */ }
}
