// ── 유료(히든) 캐릭터 전용 중앙 승리 세레모니 ────────────────────────────────
//  · 대상: char.hidden === true (유료 히든 14종). 무료 5종은 기존 결과 모달만 표시.
//  · normal (약 2.4초): 보드 중앙 아바타 팝인 → 둥실둥실 부유 + 회전 후광 링 + 금빛/테마 파티클,
//                       상단 "승리!" 리본 + 하단 이름·talk.win 말풍선 (+ 시그니처의 은은한 축소판 움직임).
//  · mate   (약 3.4초): 풀스크린 암전 → 회전 집중선 + 3연속 황금 충격파 + 화면 진동 →
//                       사이드 스우시 → 중앙 줌-슬램 → 오라 맥동·좌우/상하 스웨이 → 빛 반사 쉐인 →
//                       불타는 "외통수!" 타이틀 + 외통수 대사 자막 + mate 음성 재생.
//  · 캐릭터별 테마(색·파티클·필살 효과) 차별화 + 시그니처 외통수 액션:
//      - samurai      : 화면 중앙을 대각선으로 가르는 백은/붉은 카타나 일섬 빔 + 화이트 플래시 + 붉은 잔상 + 갈라진 벚꽃잎
//      - zhuge_liang  : 흰 학 깃털 부채가 화면 가로로 촥—! 펼쳐지며 스쳐 지나가는 스윕 + 황금 동남풍 소용돌이·별가루
//      - tapgol_red/pink/yellow: 나머지 두 전대원 컷인 합류(3인 합동 대형) + 3중 합동 발칸포 조준 → 3색 합체 빔 "콰아앙—!" + "발칸포 발사!"
//  · SSR(₩4,900: samurai·zhuge_liang)은 왕관·추가 충격파로 한 단계 더 화려.
//  · 오버레이 아무 곳이나 탭/클릭(또는 건너뛰기 버튼·Esc/Space) 시 즉시 스킵 → 결과 모달.
import { characterById } from './characters.js';
import { playCharacterVoice } from './voice.js';

const MATE_REASONS = new Set(['checkmate', 'king_captured', 'stalemate']);
export function ceremonyKindForReason(reason) {
  return MATE_REASONS.has(reason) ? 'mate' : 'normal';
}

const THEMES = {
  samurai: { colors: ['#ff2e3a', '#ff6b4a', '#ffd76a', '#ff9ec4', '#ffffff'], accent: '#ff3545', accent2: '#ffd15a', effect: 'slash' },
  zhuge_liang: { colors: ['#ffd45a', '#ffe9a8', '#7fe3c8', '#fff6d0'], accent: '#ffcf5a', accent2: '#7fe3c8', effect: 'vortex' },
  tapgol_pink: { colors: ['#ff7fb5', '#ffb3d1', '#ffe0ec', '#ff4d8d'], accent: '#ff5c9a', accent2: '#ffd1e3', effect: 'petalHeart' },
  tapgol_yellow: { colors: ['#ffe14a', '#fff59a', '#ffb300', '#ffffff'], accent: '#ffd400', accent2: '#fff3a0', effect: 'bolt' },
  tapgol_red: { colors: ['#ff3b2e', '#ff7a45', '#ffd166', '#ffffff'], accent: '#ff3b2e', accent2: '#ffd166', effect: 'bolt' },
  alien_king: { colors: ['#7dfcff', '#9dff6a', '#c48bff', '#ffffff'], accent: '#59ffd0', accent2: '#b388ff', effect: 'beam' },
  guanyu: { colors: ['#4fe08a', '#c8ffdc', '#ffd76a', '#ffffff'], accent: '#3fd47c', accent2: '#ffd76a', effect: 'guandao' },
  gumiho: { colors: ['#c78bff', '#ff9ad5', '#ffe3fa', '#ffd76a'], accent: '#c78bff', accent2: '#ff9ad5', effect: 'wisp' },
  amhaeng_eosa: { colors: ['#9ec9ff', '#e6f2ff', '#ffd76a', '#ffffff'], accent: '#8ab8ff', accent2: '#ffe4a0', effect: 'star' },
  legend_9dan: { colors: ['#ffd45a', '#fff3c4', '#c9a24b', '#ffffff'], accent: '#ffcf5a', accent2: '#fff0b0', effect: 'star' },
  tapgol_seonsin: { colors: ['#ffe6a0', '#bff5e0', '#ffffff', '#9ad7ff'], accent: '#ffe6a0', accent2: '#9ad7ff', effect: 'star' },
  hwallyeok_imo: { colors: ['#ffd23f', '#ff8b3d', '#fff3b0', '#ffffff'], accent: '#ffc23a', accent2: '#ff8b3d', effect: 'spark' },
  pojangmacha_chonggak: { colors: ['#ff8a4c', '#ffd0a0', '#ffe9c9', '#ff5252'], accent: '#ff8a4c', accent2: '#ffd76a', effect: 'spark' },
  dongne_nyang: { colors: ['#ffd76a', '#ffa94d', '#fff1c9', '#ff8fb3'], accent: '#ffd76a', accent2: '#ffa94d', effect: 'cat' },
};

// 전대물 3인방 — 발칸포 합동 세레모니
const SENTAI_IDS = ['tapgol_red', 'tapgol_pink', 'tapgol_yellow'];
const SENTAI_MEMBER = {
  tapgol_red: { name: '탑골 레드', img: 'avatar_red.webp', color: '#ff3b2e' },
  tapgol_pink: { name: '탑골 핑크', img: 'avatar_pink.webp', color: '#ff5c9a' },
  tapgol_yellow: { name: '탑골 옐로우', img: 'avatar_yellow.webp', color: '#ffd400' },
};
const SENTAI_FIRE_AT = 1750; // mate 시작 기준 ms — 발칸포 발사

function themeOf(ch) {
  return THEMES[ch.id] || { colors: ['#ffd76a', '#fff0b8', '#ffffff', '#ffb347'], accent: '#ffd76a', accent2: '#fff0b8', effect: 'star' };
}

// 시그니처 외통수 액션 테이블 — 나머지 히든 캐릭터도 각자 고유 Canvas 이펙트
const SIGNATURE = {
  samurai: 'slash-beam',        // 대각선 카타나 일섬 빔 + 화이트 플래시 + 붉은 잔상 + 갈라진 벚꽃잎
  zhuge_liang: 'fan-sweep',     // 흰 학 깃털 부채 횡 스윕 + 황금 동남풍 소용돌이·별가루
  guanyu: 'guandao-arc',        // 청록+황금 청룡언월도 횡베기 아크 + 용 비늘 스파크
  gumiho: 'foxfire-nine',       // 보라/진분홍 여우불 9개 + 매혹 스월
  amhaeng_eosa: 'mapae-stamp',  // 황금 마패 원형 스탬프 쾅! + 방사형 황금 천광
  alien_king: 'ufo-glitch',     // 상단 UFO 네온 초록 트랙터 빔 + 글리치 파동
  tapgol_seonsin: 'sage-cloud', // 묵직한 신령 구름 + 황금 번개 도술
  hwallyeok_imo: 'vitality-pop',// 활력 에너지 팡! + 황금 병뚜껑·별 폭발
  pojangmacha_chonggak: 'street-flame', // 포장마차 불꽃
  dongne_nyang: 'cat-paw',      // 황금 냥냥 발자국 펀치
  legend_9dan: 'general-pieces',// 전설의 9단 금빛 장기말 폭주
};

const SENTAI_SIGNATURE = { tapgol_red: 'vulcan', tapgol_pink: 'vulcan', tapgol_yellow: 'vulcan' };
export const CEREMONY_SIGNATURES = { ...SIGNATURE, ...SENTAI_SIGNATURE };

function signatureOf(ch, kind) {
  if (kind !== 'mate') return (ch.id === 'samurai' || ch.id === 'zhuge_liang') ? SIGNATURE[ch.id] : null;
  return CEREMONY_SIGNATURES[ch.id] || null;
}

/** 캐릭터별 시그니처 외통수 액션 이름 (테스트·검증용) */
export function signatureFor(id, kind = 'mate') {
  return signatureOf(characterById(id), kind);
}

let active = null;

export function getCeremonyState() {
  if (!active) return { active: false, kind: null, charId: null, name: null, ssr: false, skipped: false, signature: null, preview: false };
  return {
    active: true, kind: active.kind, charId: active.char.id, name: active.char.name,
    ssr: active.ssr, effect: active.theme.effect, signature: active.signature,
    startedAt: active.startedAt, skipped: active.skipped, preview: !!active.preview,
  };
}

export function skipCeremony() {
  if (active) active.finish(true);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;

function drawStar4(ctx, x, y, r, rot, color, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 === 0 ? r : r * 0.28;
    const a = (i / 8) * TAU - Math.PI / 2;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

function drawHeart(ctx, x, y, s, rot, color, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 16, s / 16); ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-2, 1, -9, -3, -9, -7);
  ctx.bezierCurveTo(-9, -11, -4, -12, 0, -7);
  ctx.bezierCurveTo(4, -12, 9, -11, 9, -7);
  ctx.bezierCurveTo(9, -3, 2, 1, 0, 5);
  ctx.closePath(); ctx.fill(); ctx.restore();
}

function drawPetal(ctx, x, y, s, rot, color, alpha) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
  ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.58, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = alpha * 0.55; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(-s * 0.2, -s * 0.14, s * 0.4, s * 0.22, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

/** 흰 학 깃털 부채(백우선) — pivot 아래에서 위로 펼쳐진다. open: 0(접힘)~1(활짝) */
function drawFeatherFan(ctx, px, py, sc, open, rot, alpha) {
  if (alpha <= 0.01) return;
  const feathers = 9;
  const spread = (20 + open * 98) * Math.PI / 180;
  const L = 104 * sc;
  ctx.save(); ctx.translate(px, py); ctx.rotate(rot); ctx.globalAlpha = alpha;
  // 부채 자루(금장 손잡이)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#6b3f12'; ctx.lineWidth = 8 * sc;
  ctx.beginPath(); ctx.moveTo(0, 20 * sc); ctx.lineTo(0, -4 * sc); ctx.stroke();
  ctx.strokeStyle = '#ffd45a'; ctx.lineWidth = 3 * sc;
  ctx.beginPath(); ctx.moveTo(0, 16 * sc); ctx.lineTo(0, 0); ctx.stroke();
  // 깃털들
  for (let i = 0; i < feathers; i++) {
    const k = i - (feathers - 1) / 2;
    const a = -Math.PI / 2 + k * (spread / (feathers - 1));
    const len = L * (0.86 + 0.14 * Math.cos((k / feathers) * Math.PI));
    const cxF = Math.cos(a) * len * 0.56, cyF = Math.sin(a) * len * 0.56;
    ctx.save();
    ctx.translate(cxF, cyF); ctx.rotate(a);
    ctx.shadowColor = 'rgba(255,225,150,.9)'; ctx.shadowBlur = 16 * sc;
    ctx.fillStyle = i % 2 ? '#ffffff' : '#f6f2e6';
    ctx.beginPath(); ctx.ellipse(0, 0, len * 0.5, len * 0.155, 0, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(196,166,110,.85)'; ctx.lineWidth = Math.max(1, 1.2 * sc);
    ctx.beginPath(); ctx.moveTo(-len * 0.46, 0); ctx.lineTo(len * 0.46, 0); ctx.stroke();
    // 깃가지 결
    ctx.strokeStyle = 'rgba(210,190,150,.55)'; ctx.lineWidth = Math.max(0.8, 0.8 * sc);
    for (let j = -3; j <= 3; j++) {
      const xx = j * len * 0.11;
      ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx + len * 0.05, -len * 0.11); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(xx, 0); ctx.lineTo(xx + len * 0.05, len * 0.11); ctx.stroke();
    }
    ctx.restore();
  }
  // 중심 금장 깃털축
  ctx.fillStyle = '#ffd45a'; ctx.shadowColor = '#ffcf5a'; ctx.shadowBlur = 14 * sc;
  ctx.beginPath(); ctx.arc(0, -4 * sc, 7 * sc, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#7fe3c8'; ctx.beginPath(); ctx.arc(0, -4 * sc, 3 * sc, 0, TAU); ctx.fill();
  ctx.restore();
}

function startCanvas({ overlay, canvas, canvasFx, kind, theme, ssr, dur, slamAt, charId, sig }) {
  const ctx = canvas.getContext('2d');
  const fxc = canvasFx ? canvasFx.getContext('2d') : null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W = 1, H = 1;
  const resize = () => {
    W = overlay.clientWidth || window.innerWidth;
    H = overlay.clientHeight || window.innerHeight;
    for (const c of [canvas, canvasFx]) {
      if (!c) continue;
      c.width = Math.max(1, Math.round(W * dpr));
      c.height = Math.max(1, Math.round(H * dpr));
    }
  };
  resize();
  window.addEventListener('resize', resize);

  const isSamurai = charId === 'samurai';
  const isZhuge = charId === 'zhuge_liang';
  const isSentai = SENTAI_IDS.includes(charId);
  const colors = theme.colors;
  const pick = () => colors[Math.floor(Math.random() * colors.length)];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const cx = () => W / 2;
  const cyOf = () => H * 0.42;
  const SLASH_THETA = -0.47;   // 사무라이 일섬 대각선(오른쪽 위로 베어 올림)
  const FAN_T0 = 640;          // 제갈량 부채 스윕 시작(ms)
  const FAN_DUR = 1500;

  // 만화 집중선(회전) — 각 선의 각도·내측 반경·굵기·위상 고정
  const lines = [];
  for (let i = 0; i < 64; i++) {
    lines.push({ a: (i / 64) * TAU + rnd(-0.025, 0.025), inner: rnd(0.29, 0.43), w: rnd(0.0035, 0.012), ph: rnd(0, TAU), al: rnd(0.35, 1) });
  }

  const parts = [];  // mate 버스트 파티클
  const motes = [];  // normal 부유 파티클
  let spawned = false;
  const fanFx = { active: false, x: 0, y: 0, p: 0, open: 0 };
  let smokeAcc = 0;

  const burstShape = () => {
    if (isSamurai) return Math.random() < 0.55 ? 'petal' : 'spark';
    switch (sig) {
      case 'guandao-arc': return Math.random() < 0.55 ? 'scale' : 'spark';
      case 'foxfire-nine': return Math.random() < 0.5 ? 'orb' : 'star';
      case 'mapae-stamp': return Math.random() < 0.5 ? 'spark' : 'star';
      case 'ufo-glitch': return Math.random() < 0.55 ? 'star' : 'orb';
      case 'sage-cloud': return 'spark';
      case 'vitality-pop': return Math.random() < 0.5 ? 'cap' : (Math.random() < 0.6 ? 'star' : 'spark');
      case 'street-flame': return Math.random() < 0.55 ? 'spark' : 'orb';
      case 'cat-paw': return Math.random() < 0.45 ? 'star' : 'orb';
      case 'general-pieces': return Math.random() < 0.6 ? 'star' : 'spark';
    }
    switch (theme.effect) {
      case 'petalHeart': return Math.random() < 0.38 ? 'heart' : 'petal';
      case 'bolt': return 'spark';
      case 'spark': return Math.random() < 0.6 ? 'spark' : 'orb';
      case 'beam': return Math.random() < 0.55 ? 'star' : 'orb';
      case 'vortex': return Math.random() < 0.5 ? 'star' : 'orb';
      case 'wisp': return Math.random() < 0.6 ? 'orb' : 'star';
      default: return Math.random() < 0.55 ? 'star' : 'petal';
    }
  };

  const pushPart = (o) => { if (parts.length < 280) parts.push(o); };

  const spawnBurst = (count) => {
    const mx = cx(), my = cyOf();
    for (let i = 0; i < count; i++) {
      const a = rnd(0, TAU);
      const sp = rnd(0.10, 0.52) * (W / 390);
      pushPart({
        x: mx + Math.cos(a) * rnd(4, 18), y: my + Math.sin(a) * rnd(4, 18),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.86 - rnd(0.02, 0.16),
        g: rnd(0.00010, 0.00034), drag: rnd(0.0004, 0.0010),
        life: rnd(950, 2300), age: 0, size: rnd(3, 8.5) * (W / 390),
        color: pick(), rot: rnd(0, TAU), spin: rnd(-0.006, 0.006), tw: rnd(0, TAU),
        shape: burstShape(), swirl: rnd(-0.0012, 0.0012),
      });
    }
  };

  // 사무라이: 일섬에 베인 선을 따라 벚꽃잎이 양옆(법선 방향)으로 갈라지며 흩날림
  const spawnSplitPetals = (count) => {
    const mx = cx(), my = cyOf(), sc = W / 390;
    const nx = -Math.sin(SLASH_THETA), ny = Math.cos(SLASH_THETA); // 베인 선의 법선
    for (let i = 0; i < count; i++) {
      const u = rnd(-1, 1);
      const x0 = mx + u * W * 0.55;
      const y0 = my + Math.tan(SLASH_THETA) * (x0 - mx) + rnd(-10, 10) * sc;
      const side = i % 2 === 0 ? 1 : -1;
      const sp = rnd(0.05, 0.20) * (W / 390);
      pushPart({
        x: clamp(x0, -10, W + 10), y: clamp(y0, 0, H), vx: side * nx * sp + rnd(-0.02, 0.02),
        vy: side * ny * sp + rnd(0.01, 0.05), g: 0.00006, drag: 0.0007,
        life: rnd(1200, 2600), age: 0, size: rnd(3.6, 8) * sc,
        color: i % 3 === 0 ? '#ff5a6a' : (i % 3 === 1 ? '#ff9ec4' : '#ffd0df'), rot: rnd(0, TAU), spin: rnd(-0.006, 0.006),
        tw: rnd(0, TAU), shape: 'petal', swirl: rnd(-0.0006, 0.0006),
      });
    }
  };

  const addMote = (initial) => {
    motes.push({
      x: rnd(0, W), y: initial ? rnd(H * 0.2, H * 1.02) : H * rnd(0.86, 1.04),
      vx: rnd(-0.03, 0.03), vy: -rnd(0.025, 0.075) * (H / 844),
      size: rnd(2.2, 5.6) * (W / 390), color: pick(), tw: rnd(0, TAU), rot: rnd(0, TAU), spin: rnd(-0.002, 0.002),
      shape: isSamurai ? (Math.random() < 0.4 ? 'petal' : 'spark')
        : theme.effect === 'petalHeart' ? (Math.random() < 0.3 ? 'heart' : 'petal')
        : (theme.effect === 'vortex' || theme.effect === 'beam' || theme.effect === 'star') ? 'star' : 'orb',
    });
  };
  if (kind === 'normal') {
    const n0 = ssr ? 30 : 24;
    for (let i = 0; i < n0; i++) addMote(true);
  }

  let raf = 0;
  let last = performance.now();
  const t0 = last;

  const drawSpeedLines = (t) => {
    const mx = cx(), my = cyOf();
    const rMin = Math.min(W, H);
    const R = Math.hypot(W, H) * 0.62;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(t * 0.00095);
    for (const l of lines) {
      const appear = clamp((t - 60) / 320, 0, 1);
      const inner = l.inner * rMin;
      const spread = l.w * 1.8 * (0.55 + 0.45 * Math.sin(t * 0.02 + l.ph));
      const a1 = l.a - spread, a2 = l.a + spread;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a1) * inner, Math.sin(a1) * inner);
      ctx.lineTo(Math.cos(a2) * R, Math.sin(a2) * R);
      ctx.lineTo(Math.cos(l.a) * R, Math.sin(l.a) * R);
      ctx.closePath();
      ctx.fillStyle = `rgba(255,244,214,${(0.11 + 0.19 * Math.abs(Math.sin(t * 0.004 + l.ph))) * l.al * appear})`;
      ctx.fill();
    }
    ctx.restore();
  };

  // 관우(청룡언월도) 참격 아크 — 기존 테마 필살
  const drawSlash = (t) => {
    const dt = t - slamAt;
    if (dt < 0 || dt > 1250) return;
    const mx = cx(), my = cyOf(), sc = W / 390;
    for (let k = 0; k < 3; k++) {
      const p = clamp((dt - k * 85) / 900, 0, 1);
      if (p <= 0 || p >= 1) continue;
      const rad = (52 + p * 205) * sc;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(-0.22 + k * 0.2);
      ctx.lineCap = 'round';
      ctx.shadowColor = theme.accent; ctx.shadowBlur = 26;
      ctx.globalAlpha = 0.55 * (1 - p);
      ctx.strokeStyle = theme.accent; ctx.lineWidth = 26 * (1 - p * 0.55) * sc;
      ctx.beginPath(); ctx.arc(0, 0, rad, -1.02, 0.46); ctx.stroke();
      ctx.globalAlpha = 0.92 * (1 - p);
      ctx.shadowColor = '#ffffff'; ctx.shadowBlur = 16;
      ctx.strokeStyle = k === 0 ? '#ffffff' : theme.accent2; ctx.lineWidth = 8 * (1 - p * 0.5) * sc;
      ctx.beginPath(); ctx.arc(0, 0, rad, -1.02, 0.46); ctx.stroke();
      ctx.restore();
    }
  };

  // 제갈량: 황금 동남풍 소용돌이 (부채 궤적을 따라 함께 이동)
  const drawVortex = (t, fanX) => {
    const dt = t - slamAt;
    if (dt < 0) return;
    const prog = clamp(dt / 2400, 0, 1);
    const mx = fanX != null ? (W * 0.5 + (fanX - W * 0.5) * 0.42) : cx();
    const my = cyOf(), sc = W / 390;
    ctx.save(); ctx.globalAlpha = (1 - prog * 0.85);
    for (let arm = 0; arm < 3; arm++) {
      for (let j = 0; j < 20; j++) {
        const ang = arm * (TAU / 3) + j * 0.25 + t * 0.0032 + Math.sin(j * 0.6 + arm) * 0.12;
        const rad = (34 + j * 12.5 + 16 * Math.sin(t * 0.004 + j * 0.7)) * sc;
        const x = mx + Math.cos(ang) * rad * 1.28, y = my + Math.sin(ang) * rad * 0.82;
        const col = j % 3 === 0 ? '#fff6d0' : (j % 3 === 1 ? theme.accent : theme.accent2);
        ctx.globalAlpha = (1 - prog * 0.85) * (0.35 + 0.6 * (j / 20));
        if (j % 4 === 0) drawStar4(ctx, x, y, (5 + (j % 3) * 1.6) * sc, t * 0.004 + j, col, ctx.globalAlpha);
        else { ctx.beginPath(); ctx.arc(x, y, (1.7 + (j % 3) * 0.9) * sc, 0, TAU); ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 10; ctx.fill(); ctx.shadowBlur = 0; }
      }
    }
    ctx.restore();
  };

  // 외계 장기왕: UFO 네온 빔
  const drawBeam = (t) => {
    const dt = t - slamAt;
    if (dt < 0) return;
    const mx = cx(), my = cyOf(), sc = W / 390;
    const prog = clamp(dt / 2400, 0, 1);
    const fade = 1 - prog * 0.7;
    const pulse = 0.72 + 0.28 * Math.sin(t * 0.013);
    ctx.save();
    const g = ctx.createLinearGradient(0, 0, 0, my + 90 * sc);
    g.addColorStop(0, `rgba(125,252,255,${0.34 * fade * pulse})`);
    g.addColorStop(0.55, `rgba(157,255,106,${0.22 * fade * pulse})`);
    g.addColorStop(1, `rgba(196,139,255,${0.05 * fade})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(mx - 46 * sc, -20); ctx.lineTo(mx + 46 * sc, -20);
    ctx.lineTo(mx + 168 * sc, my + 95 * sc); ctx.lineTo(mx - 168 * sc, my + 95 * sc);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const rr = ((dt * 0.16 + i * 78) % 235) * sc;
      ctx.globalAlpha = fade * (1 - rr / (235 * sc)) * 0.8;
      ctx.strokeStyle = i % 2 ? theme.accent2 : theme.accent; ctx.lineWidth = 2.5 * sc;
      ctx.beginPath(); ctx.ellipse(mx, my + 20 * sc, rr * 0.86, rr * 0.3, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  };

  // 구미호: 여우불 궤도
  const drawWisps = (t) => {
    const dt = t - slamAt;
    if (dt < 0) return;
    const mx = cx(), my = cyOf(), sc = W / 390;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const ang = i * (TAU / 5) + t * 0.0024;
      const rad = (118 + 22 * Math.sin(t * 0.003 + i)) * sc;
      const x = mx + Math.cos(ang) * rad, y = my + Math.sin(ang) * rad * 0.9;
      const col = i % 2 ? theme.accent2 : theme.accent;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, 26 * sc);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.3, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.86; ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(x, y, 26 * sc, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.35; ctx.strokeStyle = col; ctx.lineWidth = 5 * sc; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(mx, my, rad, ang - 0.42, ang); ctx.stroke();
    }
    ctx.restore();
  };

  // 번개/스파크(탑골 옐로우·레드)
  const drawBolts = (t) => {
    const dt = t - slamAt;
    if (dt < 0 || dt > 1200) return;
    const mx = cx(), my = cyOf(), sc = W / 390;
    const seedBase = Math.floor(t / 85);
    const fades = dt < 420 ? 1 : clamp(1 - (dt - 420) / 780, 0, 1);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let b = 0; b < 4; b++) {
      const s = Math.sin((seedBase + 1) * (12.9898 + b * 4.1414)) * 43758.5453;
      const r1 = s - Math.floor(s);
      const side = b % 2 === 0 ? 1 : -1;
      const startAng = -0.9 + r1 * 1.8;
      const sx = mx + side * Math.cos(startAng) * Math.max(W, H) * 0.55;
      const sy = my + Math.sin(startAng) * H * 0.5 - H * 0.16;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      const N = 7;
      for (let i = 1; i <= N; i++) {
        const p = i / N;
        const jitter = Math.sin((seedBase * 7 + b * 31 + i * 13.37)) * 22 * sc * (1 - p * 0.5);
        const x = sx + (mx - sx) * p + jitter;
        const y = sy + (my - sy) * p + Math.cos(seedBase + i * 3.1 + b) * 15 * sc * (1 - p * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.shadowColor = theme.accent; ctx.shadowBlur = 22;
      ctx.strokeStyle = b % 2 ? theme.accent2 : '#ffffff'; ctx.globalAlpha = fades * 0.9;
      ctx.lineWidth = (b === 0 ? 6 : 3.4) * sc; ctx.stroke();
      ctx.globalAlpha = fades * 0.55; ctx.strokeStyle = theme.accent; ctx.lineWidth = 12 * sc; ctx.stroke();
    }
    ctx.restore();
  };

  // ════════ 전경(fx) 캔버스: 시그니처 필살기 ════════

  // 사무라이: 화면 중앙을 대각선으로 가르는 카타나 일섬 빔 (mate=풀스크린Piercing / normal=은은한 축소판)
  const drawSlashBeam = (t) => {
    const mini = kind !== 'mate';
    const startAt = mini ? 620 : slamAt;
    const durS = mini ? 720 : 950;
    const dt = t - startAt;
    if (dt < 0 || dt > durS) return;
    const p = dt / durS;
    const sc = W / 390;
    const mx = cx(), my = cyOf();
    const maxR = mini ? (ssr ? 158 : 128) * sc : Math.hypot(W, H) * 0.66;
    const growP = clamp(p / 0.24, 0, 1);
    const ext = maxR * (1 - Math.pow(1 - growP, 2.2));
    const fade = mini ? (1 - p) * 0.7 : Math.pow(1 - p, 0.85);
    fxc.save();
    fxc.translate(mx, my); fxc.rotate(SLASH_THETA);
    fxc.lineCap = 'round';
    fxc.globalCompositeOperation = 'lighter';
    // 붉은 잔상(베인 선 아래로 슬쩍 밀려 남는 두 갈래)
    fxc.globalAlpha = fade * 0.72; fxc.strokeStyle = '#ff2030'; fxc.shadowColor = '#ff2a30'; fxc.shadowBlur = 26 * sc;
    fxc.lineWidth = (mini ? 7 : 30) * sc;
    fxc.beginPath(); fxc.moveTo(-ext, 5 * sc); fxc.lineTo(ext, 5 * sc); fxc.stroke();
    fxc.globalAlpha = fade * 0.5; fxc.strokeStyle = '#ff7a4a'; fxc.lineWidth = (mini ? 4 : 14) * sc;
    fxc.beginPath(); fxc.moveTo(-ext * 0.96, 13 * sc); fxc.lineTo(ext * 0.96, 13 * sc); fxc.stroke();
    // 황금 테두리
    fxc.globalAlpha = fade; fxc.strokeStyle = '#ffd76a'; fxc.shadowColor = '#ffd76a'; fxc.shadowBlur = 30 * sc;
    fxc.lineWidth = (mini ? 3.4 : 13) * sc;
    fxc.beginPath(); fxc.moveTo(-ext, 0); fxc.lineTo(ext, 0); fxc.stroke();
    // 백은 카타나 칼날 코어
    fxc.globalAlpha = clamp(fade * 1.2, 0, 1); fxc.strokeStyle = '#ffffff'; fxc.shadowColor = '#ffffff'; fxc.shadowBlur = 38 * sc;
    fxc.lineWidth = (mini ? 2 : 5.6) * sc;
    fxc.beginPath(); fxc.moveTo(-ext, 0); fxc.lineTo(ext, 0); fxc.stroke();
    // 베인 순간, 선을 따라 번쩍이는 화이트 플래시
    if (!mini && dt < 300) {
      const fp = 1 - dt / 300;
      fxc.globalAlpha = fp * 0.85; fxc.fillStyle = `rgba(255,255,255,${0.55 * fp})`; fxc.shadowColor = '#ffffff'; fxc.shadowBlur = 60;
      fxc.beginPath(); fxc.ellipse(0, 0, ext, (4 + 16 * fp) * sc, 0, 0, TAU); fxc.fill();
      // 칼끝 스파크
      for (let i = 0; i < 5; i++) {
        const sx = (i % 2 ? 1 : -1) * ext * rnd(0.2, 0.98);
        drawStar4(fxc, sx, 0, (7 + 6 * fp) * sc, i * 1.3 + dt * 0.01, '#fff6d0', fp);
      }
    }
    fxc.restore();
  };

  // 제갈량: 흰 학 깃털 부채가 화면 가로로 촥—! 펼쳐지며 스쳐 지나가는 스윕
  const drawFanSweep = (t) => {
    const mini = kind !== 'mate';
    const startAt = mini ? 600 : FAN_T0;
    const durF = mini ? 900 : FAN_DUR;
    const dt = t - startAt;
    if (dt < 0 || dt > durF) return;
    const p = dt / durF;
    const sc = W / 390;
    const ease = 1 - Math.pow(1 - p, 2.1);
    const open = clamp(dt / (mini ? 200 : 260), 0, 1);
    const fadeOut = p > 0.8 ? clamp((1 - p) / 0.2, 0, 1) : 1;
    if (mini) {
      const px = W * 0.5 + (p - 0.5) * W * 0.9;
      const py = cyOf() + 46 * sc + 16 * Math.sin(p * Math.PI);
      const rot = -0.3 + 0.6 * Math.sin(p * Math.PI);
      drawFeatherFan(fxc, px, py, sc * 0.44, open, rot, 0.72 * fadeOut);
      fanFx.active = false;
    } else {
      const px = -110 * sc + ease * (W + 220 * sc);
      const py = cyOf() + 58 * sc - 26 * sc * Math.sin(p * Math.PI);
      const rot = -0.34 + 0.58 * Math.sin(p * Math.PI);
      drawFeatherFan(fxc, px, py, sc * 1.0, open, rot, fadeOut);
      fanFx.active = p < 0.92; fanFx.x = px; fanFx.y = py; fanFx.p = p; fanFx.open = open;
      // 부채가 지나간 자리에 황금 동남풍 잔영 아크
      fxc.save(); fxc.globalCompositeOperation = 'lighter'; fxc.lineCap = 'round';
      const progArc = clamp(p / 0.5, 0, 1);
      const ax = W * 0.5 + (px - W * 0.5) * 0.5;
      for (let i = 0; i < 3; i++) {
        fxc.globalAlpha = fadeOut * 0.34 * (1 - i * 0.2);
        fxc.strokeStyle = i === 1 ? theme.accent2 : theme.accent; fxc.lineWidth = (9 - i * 2.4) * sc;
        fxc.shadowColor = theme.accent; fxc.shadowBlur = 20 * sc;
        fxc.beginPath(); fxc.ellipse(ax, cyOf() + 10 * sc, (56 + i * 26) * sc * (0.5 + progArc * 0.5), (26 + i * 12) * sc, -0.18, Math.PI * 0.15, Math.PI * 0.85); fxc.stroke();
      }
      fxc.restore();
    }
  };

  // 전대물 3인방: 3중 합동 발칸포 조준 → 3색 합체 빔 "콰아앙—!"
  const drawVulcan = (t) => {
    if (kind !== 'mate') return;
    const sc = W / 390;
    const mx = cx(), cy0 = cyOf();
    const riseT0 = 980, chargeT0 = 1180, fireAt = SENTAI_FIRE_AT, fireEnd = 2760, lowerEnd = 3260;
    if (t < riseT0 || t > lowerEnd) return;
    const raise = clamp((t - riseT0) / 240, 0, 1);
    const easeOut = 1 - Math.pow(1 - raise, 3);
    const baseY = cy0 + 142 * sc;
    const lower = t > fireEnd ? Math.pow(clamp((t - fireEnd) / (lowerEnd - fireEnd), 0, 1), 2) : 0;
    const yy = baseY + (1 - easeOut) * 150 * sc + lower * 170 * sc;
    const firing = t >= fireAt && t <= fireEnd;
    const fireP = clamp((t - fireAt) / (fireEnd - fireAt), 0, 1);
    const recoil = firing ? Math.sin(Math.min(1, (t - fireAt) / 130) * Math.PI) * 9 * sc : 0;
    const alpha = t < riseT0 + 160 ? raise : (t > fireEnd ? 1 - clamp((t - fireEnd) / 260, 0, 1) : 1);
    if (alpha <= 0.01) return;
    const colArrs = ['#ff3b2e', '#ff5c9a', '#ffd400'];

    fxc.save();
    fxc.globalAlpha = alpha;

    // ── 발사 빔 (포구에서 화면 앞쪽 아래로 콰아앙—!) ──
    if (firing) {
      const fade = Math.min(1, (1 - fireP) * 2.4) * (1 - Math.pow(fireP, 3));
      const pulse = 0.86 + 0.14 * Math.sin(t * 0.06);
      const topY = yy + 6 * sc;
      const botY = H + 40;
      const topHalf = 74 * sc;
      const botHalf = Math.max(W * 0.98, 330 * sc);
      fxc.save();
      fxc.globalCompositeOperation = 'lighter';
      const bg = fxc.createLinearGradient(mx - botHalf, 0, mx + botHalf, 0);
      bg.addColorStop(0, `rgba(255,59,46,${fade * pulse})`);
      bg.addColorStop(0.34, `rgba(255,92,154,${fade * pulse})`);
      bg.addColorStop(0.68, `rgba(255,212,0,${fade * pulse})`);
      bg.addColorStop(1, `rgba(255,247,194,${0.92 * fade * pulse})`);
      fxc.fillStyle = bg;
      fxc.beginPath();
      fxc.moveTo(mx - topHalf, topY); fxc.lineTo(mx + topHalf, topY);
      fxc.lineTo(mx + botHalf, botY); fxc.lineTo(mx - botHalf, botY);
      fxc.closePath(); fxc.fill();
      // 백색 코어 빔
      fxc.fillStyle = `rgba(255,255,255,${0.92 * fade})`;
      fxc.shadowColor = '#ffffff'; fxc.shadowBlur = 50 * sc;
      fxc.beginPath();
      fxc.moveTo(mx - topHalf * 0.42, topY); fxc.lineTo(mx + topHalf * 0.42, topY);
      fxc.lineTo(mx + botHalf * 0.38, botY); fxc.lineTo(mx - botHalf * 0.38, botY);
      fxc.closePath(); fxc.fill();
      fxc.restore();
      // 포구 화염 링 + 섬광
      for (let i = 0; i < 3; i++) {
        const rr = ((t - fireAt) * 0.55 + i * 38) * sc - 40 * sc;
        if (rr <= 0) continue;
        fxc.save(); fxc.globalCompositeOperation = 'lighter';
        fxc.globalAlpha = alpha * clamp(1 - rr / (230 * sc), 0, 1) * 0.9;
        fxc.strokeStyle = colArrs[i]; fxc.lineWidth = 5 * sc; fxc.shadowColor = colArrs[i]; fxc.shadowBlur = 20;
        fxc.beginPath(); fxc.arc(mx, yy, rr, 0, TAU); fxc.stroke();
        fxc.restore();
      }
    }

    // ── 발칸포 본체: 3중 합동 캐논 포구 (레드·핑크·옐로우) ──
    fxc.save();
    fxc.translate(0, -recoil);
    // 하우징
    fxc.fillStyle = '#191c28';
    fxc.strokeStyle = '#454c66'; fxc.lineWidth = 2 * sc;
    fxc.beginPath();
    fxc.moveTo(mx - 78 * sc, yy - 10 * sc);
    fxc.lineTo(mx + 78 * sc, yy - 10 * sc);
    fxc.lineTo(mx + 104 * sc, yy + 100 * sc);
    fxc.lineTo(mx - 104 * sc, yy + 100 * sc);
    fxc.closePath(); fxc.fill(); fxc.stroke();
    // 전대 엠블럼 줄무늬
    fxc.fillStyle = '#ff3b2e'; fxc.fillRect(mx - 82 * sc, yy + 78 * sc, 54 * sc, 6 * sc);
    fxc.fillStyle = '#ff5c9a'; fxc.fillRect(mx - 27 * sc, yy + 78 * sc, 54 * sc, 6 * sc);
    fxc.fillStyle = '#ffd400'; fxc.fillRect(mx + 28 * sc, yy + 78 * sc, 54 * sc, 6 * sc);
    // 3개 포구
    const charge = clamp((t - chargeT0) / (fireAt - chargeT0), 0, 1);
    for (let i = 0; i < 3; i++) {
      const bx = mx + (i - 1) * 54 * sc;
      fxc.beginPath(); fxc.arc(bx, yy, 27 * sc, 0, TAU);
      fxc.fillStyle = '#0a0c14'; fxc.fill();
      fxc.shadowColor = colArrs[i]; fxc.shadowBlur = (16 + 16 * charge) * sc;
      fxc.strokeStyle = colArrs[i]; fxc.lineWidth = 6 * sc; fxc.stroke();
      fxc.shadowBlur = 0;
      fxc.beginPath(); fxc.arc(bx, yy, 15 * sc, 0, TAU);
      fxc.fillStyle = '#04050a'; fxc.fill();
      // 조준 충전: 포구 안에서 차오르는 에너지
      if (!firing && t < fireAt) {
        const r = (4 + 11 * charge) * sc * (0.85 + 0.15 * Math.sin(t * 0.03 + i));
        const gr = fxc.createRadialGradient(bx, yy, 0, bx, yy, r * 1.8);
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.4, colArrs[i]); gr.addColorStop(1, 'rgba(0,0,0,0)');
        fxc.globalAlpha = alpha * (0.35 + 0.65 * charge);
        fxc.fillStyle = gr; fxc.beginPath(); fxc.arc(bx, yy, r * 1.8, 0, TAU); fxc.fill();
        fxc.globalAlpha = alpha;
      }
      // 발사 순간 포구 섬광
      if (firing) {
        const f0 = clamp(1 - (t - fireAt) / 420, 0, 1);
        if (f0 > 0) {
          fxc.save(); fxc.globalCompositeOperation = 'lighter';
          fxc.globalAlpha = alpha * f0;
          fxc.fillStyle = '#ffffff'; fxc.shadowColor = colArrs[i]; fxc.shadowBlur = 30 * sc;
          fxc.beginPath(); fxc.arc(bx, yy, (13 + 9 * f0) * sc, 0, TAU); fxc.fill();
          fxc.restore();
        }
      }
    }
    // 조준 크로스헤어 (충전 중)
    if (t >= chargeT0 && t < fireAt) {
      const cr = (58 + 26 * charge) * sc;
      fxc.save(); fxc.globalAlpha = alpha * (0.3 + 0.55 * charge);
      fxc.strokeStyle = '#fff7c2'; fxc.lineWidth = 2 * sc; fxc.shadowColor = '#ffd400'; fxc.shadowBlur = 12;
      fxc.beginPath(); fxc.arc(mx, yy, cr, t * 0.006, t * 0.006 + Math.PI * 1.4); fxc.stroke();
      fxc.beginPath(); fxc.arc(mx, yy, cr, t * 0.006 + Math.PI, t * 0.006 + Math.PI * 2.4); fxc.stroke();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        fxc.beginPath(); fxc.moveTo(mx + Math.cos(a) * (cr - 10 * sc), yy + Math.sin(a) * (cr - 10 * sc));
        fxc.lineTo(mx + Math.cos(a) * (cr + 10 * sc), yy + Math.sin(a) * (cr + 10 * sc)); fxc.stroke();
      }
      fxc.restore();
    }
    fxc.restore();
    fxc.restore();
  };


  // ════════ 추가 시그니처 필살기 (나머지 히든 캐릭터) ════════
  const drawPaw = (g, x, y, size, rot, color, alpha) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = alpha; g.fillStyle = color;
    g.shadowColor = color; g.shadowBlur = 14;
    g.beginPath(); g.ellipse(0, size * 0.22, size * 0.5, size * 0.4, 0, 0, TAU); g.fill(); // 메인 패드
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i - 1.5) * 0.36;
      const tx = Math.cos(a) * size * 0.58, ty = Math.sin(a) * size * 0.62;
      g.beginPath(); g.ellipse(tx, ty, size * 0.13, size * 0.19, a + Math.PI / 2, 0, TAU); g.fill();
    }
    g.restore();
  };

  // 관우: 청록+황금 청룡언월도 횡베기 아크
  const drawGuandaoArc = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0 || dt > 1150) return;
    const p = clamp(dt / 820, 0, 1);
    const sc = W / 390, mx = cx(), my = cyOf();
    const sweep = 1 - Math.pow(1 - p, 2.2);
    const fade = Math.pow(1 - p, 0.8);
    fxc.save(); fxc.globalCompositeOperation = 'lighter'; fxc.lineCap = 'round';
    const rad0 = 252 * sc, cyArc = my + rad0 * 0.72;
    const a0 = -Math.PI * 0.87, a1 = a0 + Math.PI * 0.74 * sweep;
    for (let k = 0; k < 3; k++) {
      const rad = rad0 + k * 24 * sc;
      fxc.globalAlpha = fade * (k === 0 ? 0.95 : 0.5);
      fxc.strokeStyle = k === 0 ? '#eafff4' : (k === 1 ? '#3fd47c' : '#ffd76a');
      fxc.lineWidth = (k === 0 ? 6 : 20 - k * 6) * sc;
      fxc.shadowColor = k === 1 ? '#3fd47c' : '#ffd76a'; fxc.shadowBlur = 26;
      fxc.beginPath(); fxc.arc(mx, cyArc, rad, a0, a1); fxc.stroke();
    }
    const tx = mx + Math.cos(a1) * rad0, ty = cyArc + Math.sin(a1) * rad0;
    drawStar4(fxc, tx, ty, (15 + 8 * Math.sin(t * 0.03)) * sc, dt * 0.02, '#fffbe0', fade);
    drawStar4(fxc, tx, ty, 9 * sc, -dt * 0.03, '#5fe89a', fade * 0.9);
    fxc.restore();
  };

  // 구미호: 보라/진분홍 여우불 9개 + 매혹 스월
  const drawFoxfire = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0) return;
    const sc = W / 390, mx = cx(), my = cyOf();
    const prog = clamp(dt / 2500, 0, 1);
    ctx.save();
    for (let k = 0; k < 3; k++) {
      ctx.save(); ctx.translate(mx, my); ctx.rotate(t * 0.0016 * (k % 2 ? -1 : 1) + k * 2.1);
      ctx.globalAlpha = (1 - prog * 0.8) * 0.32; ctx.strokeStyle = k % 2 ? '#ff5ca8' : '#c78bff';
      ctx.lineWidth = (10 - k * 2) * sc; ctx.shadowColor = '#c78bff'; ctx.shadowBlur = 22; ctx.lineCap = 'round';
      for (let arm = 0; arm < 2; arm++) {
        ctx.beginPath(); ctx.arc(0, 0, (150 + k * 34) * sc, arm * Math.PI + k * 0.4, arm * Math.PI + k * 0.4 + 1.9); ctx.stroke();
      }
      ctx.restore();
    }
    for (let i = 0; i < 9; i++) {
      const ang = i * (TAU / 9) + t * 0.0024 + Math.sin(i * 1.7) * 0.25;
      const rad = (138 + 30 * Math.sin(t * 0.003 + i * 0.9) + (i % 3) * 26) * sc;
      const x = mx + Math.cos(ang) * rad;
      const y = my + Math.sin(ang) * rad * 0.86 - 10 * Math.sin(t * 0.005 + i) * sc;
      const col = i % 2 ? '#c78bff' : '#ff4fa3';
      for (let tr = 3; tr >= 1; tr--) {
        const ta = ang - tr * 0.16;
        const tx = mx + Math.cos(ta) * rad, ty = my + Math.sin(ta) * rad * 0.86 - 10 * Math.sin(t * 0.005 + i) * sc;
        ctx.globalAlpha = 0.14 * (1 - prog * 0.5); ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(tx, ty, (18 - tr * 3) * sc, 0, TAU); ctx.fill();
      }
      const rr = (24 + 4 * Math.sin(t * 0.012 + i)) * sc;
      const gr = ctx.createRadialGradient(x, y, 0, x, y, rr * 1.9);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.32, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (1 - prog * 0.45) * (0.82 + 0.16 * Math.sin(t * 0.01 + i * 2));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, rr * 1.9, 0, TAU); ctx.fill();
    }
    ctx.restore();
  };

  // 암행어사: 황금빛 마패 원형 스탬프 쾅! + 방사형 황금 천광
  const drawMapaeStamp = (t) => {
    if (kind !== 'mate') return;
    const sc = W / 390, mx = cx(), my = cyOf();
    const dt = t - (slamAt + 80);
    if (dt < -10 || dt > 2350) return;
    const fade = dt > 1900 ? clamp(1 - (dt - 1900) / 450, 0, 1) : 1;
    const slam = clamp(dt / 190, 0, 1);
    const pop = 1 + 1.9 * Math.pow(1 - slam, 2);
    fxc.save();
    fxc.save(); fxc.translate(mx, my); fxc.globalCompositeOperation = 'lighter';
    fxc.rotate(Math.sin(t * 0.0006) * 0.12 + t * 0.0003);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const rIn = 60 * sc, rOut = Math.hypot(W, H) * 0.7 * (0.72 + 0.28 * Math.sin(t * 0.005 + i * 1.9));
      const wdt = 0.035 + 0.02 * Math.abs(Math.sin(t * 0.004 + i));
      fxc.globalAlpha = fade * (0.16 + 0.16 * Math.abs(Math.sin(t * 0.006 + i * 0.9)));
      fxc.fillStyle = i % 2 ? '#ffe08a' : '#ffd45a'; fxc.shadowColor = '#ffd45a'; fxc.shadowBlur = 18;
      fxc.beginPath(); fxc.moveTo(Math.cos(a - wdt) * rIn, Math.sin(a - wdt) * rIn);
      fxc.lineTo(Math.cos(a - wdt * 0.4) * rOut, Math.sin(a - wdt * 0.4) * rOut);
      fxc.lineTo(Math.cos(a + wdt * 0.4) * rOut, Math.sin(a + wdt * 0.4) * rOut);
      fxc.lineTo(Math.cos(a + wdt) * rIn, Math.sin(a + wdt) * rIn);
      fxc.closePath(); fxc.fill();
    }
    fxc.restore();
    fxc.translate(mx, my + 4 * sc); fxc.rotate(-0.13); fxc.scale(pop, pop); fxc.globalAlpha = fade;
    const R = 92 * sc;
    fxc.shadowColor = '#ffcf4a'; fxc.shadowBlur = 34 * sc;
    const g = fxc.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R);
    g.addColorStop(0, '#ffe694'); g.addColorStop(0.55, '#f2b62e'); g.addColorStop(1, '#a56a0c');
    fxc.fillStyle = g; fxc.beginPath(); fxc.arc(0, 0, R, 0, TAU); fxc.fill();
    fxc.shadowBlur = 0;
    fxc.fillStyle = '#7a4a08';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      fxc.beginPath(); fxc.arc(Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9, R * 0.045, 0, TAU); fxc.fill();
    }
    fxc.strokeStyle = '#6b3f06'; fxc.lineWidth = 6 * sc; fxc.beginPath(); fxc.arc(0, 0, R * 0.83, 0, TAU); fxc.stroke();
    fxc.strokeStyle = '#fff0b0'; fxc.lineWidth = 2 * sc; fxc.beginPath(); fxc.arc(0, 0, R * 0.78, 0, TAU); fxc.stroke();
    fxc.fillStyle = '#4a2606'; fxc.textAlign = 'center'; fxc.textBaseline = 'middle';
    fxc.font = `900 ${Math.round(R * 0.78)}px 'Noto Serif KR', 'Nanum Myeongjo', 'Batang', serif`;
    fxc.fillText('馬', 0, R * 0.04);
    fxc.restore();
    if (dt >= 0 && dt < 500) {
      const q = clamp(dt / 500, 0, 1);
      fxc.save(); fxc.globalCompositeOperation = 'lighter';
      fxc.globalAlpha = (1 - q) * 0.9; fxc.strokeStyle = '#ffe9a8'; fxc.lineWidth = 7 * sc * (1 - q * 0.6);
      fxc.shadowColor = '#ffd45a'; fxc.shadowBlur = 24;
      fxc.beginPath(); fxc.arc(mx, my + 4 * sc, (96 + q * 190) * sc, 0, TAU); fxc.stroke();
      fxc.restore();
    }
  };

  // 외계 장기왕: 상단 UFO 네온 초록 트랙터 빔 + 글리치 파동
  const drawUfoGlitch = (t) => {
    if (kind !== 'mate') return;
    const sc = W / 390, mx = cx(), my = cyOf();
    const dt = t - slamAt;
    if (dt < 0) return;
    const prog = clamp(dt / 2500, 0, 1);
    const fade = 1 - Math.pow(prog, 2.2);
    const inScale = clamp(dt / 240, 0, 1);
    const uy = (52 + 14 * Math.sin(t * 0.006)) * sc;
    fxc.save();
    fxc.globalAlpha = Math.min(1, fade * 1.2);
    fxc.save(); fxc.globalCompositeOperation = 'lighter';
    const bg = fxc.createLinearGradient(0, uy, 0, my + 70 * sc);
    bg.addColorStop(0, `rgba(140,255,120,${0.42 * fade})`);
    bg.addColorStop(0.55, `rgba(90,255,210,${0.25 * fade})`);
    bg.addColorStop(1, `rgba(120,220,255,${0.05 * fade})`);
    fxc.fillStyle = bg;
    fxc.beginPath();
    fxc.moveTo(mx - 34 * sc, uy + 6 * sc); fxc.lineTo(mx + 34 * sc, uy + 6 * sc);
    fxc.lineTo(mx + 150 * sc, my + 80 * sc); fxc.lineTo(mx - 150 * sc, my + 80 * sc);
    fxc.closePath(); fxc.fill();
    for (let i = 0; i < 4; i++) {
      const rr = ((dt * 0.2 + i * 62) % (290 * sc));
      fxc.globalAlpha = Math.min(1, fade) * (1 - rr / (290 * sc)) * 0.85;
      fxc.strokeStyle = i % 2 ? '#9dff6a' : '#7dfcff'; fxc.lineWidth = 2.6 * sc; fxc.shadowColor = '#9dff6a'; fxc.shadowBlur = 14;
      const yy = uy + 20 * sc + rr;
      const half = (34 * sc + (yy - uy) * 0.42);
      fxc.beginPath(); fxc.ellipse(mx, yy, half, half * 0.28, 0, 0, TAU); fxc.stroke();
    }
    fxc.restore();
    fxc.save(); fxc.translate(mx, uy); fxc.scale(0.8 + 0.2 * inScale, 0.8 + 0.2 * inScale); fxc.rotate(Math.sin(t * 0.004) * 0.05);
    fxc.shadowColor = '#9dff6a'; fxc.shadowBlur = 26 * sc;
    fxc.fillStyle = '#26394a';
    fxc.beginPath(); fxc.ellipse(0, 0, 74 * sc, 17 * sc, 0, 0, TAU); fxc.fill();
    fxc.globalAlpha = Math.min(1, fade * 1.2);
    fxc.fillStyle = '#9dfcff'; fxc.shadowBlur = 18 * sc;
    fxc.beginPath(); fxc.ellipse(0, -8 * sc, 30 * sc, 18 * sc, 0, Math.PI, TAU); fxc.fill();
    fxc.shadowBlur = 0;
    const lights = ['#9dff6a', '#7dfcff', '#c48bff', '#9dff6a', '#7dfcff'];
    for (let i = 0; i < 5; i++) {
      fxc.fillStyle = lights[i]; fxc.shadowColor = lights[i]; fxc.shadowBlur = 12;
      fxc.beginPath(); fxc.arc(-52 * sc + i * 26 * sc, 5 * sc, (4 + (i === Math.floor(t * 0.008) % 5 ? 2 : 0)) * sc, 0, TAU); fxc.fill();
    }
    fxc.restore();
    const seed = Math.floor(t / 70);
    for (let i = 0; i < 7; i++) {
      const r1 = Math.abs(Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453) % 1;
      const r2 = Math.abs(Math.sin(seed * 4.1414 + i * 27.17) * 24634.6345) % 1;
      const gy = r1 * H;
      const gh = (4 + r2 * 16) * sc;
      const dx = (r2 - 0.5) * 46 * sc * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.03 + i)));
      fxc.globalAlpha = fade * (0.18 + 0.3 * r2);
      fxc.fillStyle = i % 2 ? '#7dfcff' : '#c48bff';
      fxc.shadowColor = fxc.fillStyle; fxc.shadowBlur = 10;
      fxc.fillRect(dx, gy, W, gh);
      fxc.globalAlpha = fade * 0.16; fxc.fillStyle = '#9dff6a';
      fxc.fillRect(-dx * 0.6, gy + gh * 0.48, W, 2 * sc);
    }
    fxc.restore();
  };

  // 탑골 신선: 묵직한 신령 구름 + 황금 번개 도술
  const drawSageClouds = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0) return;
    const sc = W / 390, my = cyOf();
    const prog = clamp(dt / 2600, 0, 1);
    ctx.save();
    const clouds = [
      { y: -0.52, sp: 0.055, s: 1.25, off: 0.0 }, { y: -0.32, sp: 0.042, s: 0.95, off: 0.45 },
      { y: 0.34, sp: 0.062, s: 1.05, off: 0.22 }, { y: 0.52, sp: 0.046, s: 0.82, off: 0.72 },
    ];
    for (const c of clouds) {
      const span = W + 260 * sc;
      const x = ((c.off * span + dt * c.sp * (0.7 + 0.3 * Math.sin(c.off * 20))) % span) - 130 * sc;
      const y = my + c.y * (H * 0.42);
      const s = c.s * sc;
      ctx.globalAlpha = (1 - prog * 0.75) * 0.5;
      ctx.fillStyle = '#b9c4dc'; ctx.shadowColor = '#ffe6a0'; ctx.shadowBlur = 22 * sc;
      ctx.beginPath();
      for (let k = 0; k < 5; k++) ctx.ellipse(x + (k - 2) * 22 * s, y - (k % 2) * 10 * s, 30 * s, 20 * s, 0, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ffe6a0'; ctx.lineWidth = 2 * sc;
      ctx.beginPath(); ctx.ellipse(x, y - 2 * s, 68 * s, 28 * s, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    }
    ctx.restore();
  };
  const drawSageBolts = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0 || dt > 2400) return;
    const sc = W / 390, mx = cx(), my = cyOf();
    const seedBase = Math.floor(dt / 120);
    const fade = clamp(1 - (dt - 900) / 1500, 0, 1);
    fxc.save(); fxc.lineCap = 'round'; fxc.lineJoin = 'round';
    for (let b = 0; b < 3; b++) {
      if (Math.abs(Math.sin(seedBase * 7.7 + b * 3.3)) < 0.28) continue;
      const sx = mx + Math.sin(seedBase * 2.1 + b * 2.4) * W * 0.42;
      const sy = my - H * 0.16 + Math.cos(seedBase + b) * 20 * sc;
      const tx = mx + Math.sin(b * 2.2) * 46 * sc, ty = my + Math.cos(b * 1.7) * 30 * sc;
      fxc.beginPath(); fxc.moveTo(sx, sy);
      for (let i = 1; i <= 7; i++) {
        const p = i / 7;
        const jx = Math.sin(seedBase * 3 + b * 11 + i * 9.3) * 20 * sc * (1 - p * 0.4);
        fxc.lineTo(sx + (tx - sx) * p + jx, sy + (ty - sy) * p);
      }
      fxc.shadowColor = '#ffd45a'; fxc.shadowBlur = 24;
      fxc.strokeStyle = '#ffd45a'; fxc.globalAlpha = fade * 0.7; fxc.lineWidth = 9 * sc; fxc.stroke();
      fxc.strokeStyle = '#fff8d0'; fxc.globalAlpha = fade; fxc.lineWidth = 3.2 * sc; fxc.stroke();
    }
    fxc.restore();
  };

  // 활력 이모: 활력 에너지 팡! (삐죽 별 폭발 + 에너지 링)
  const drawPopBurst = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0 || dt > 900) return;
    const p = clamp(dt / 800, 0, 1);
    const sc = W / 390, mx = cx(), my = cyOf();
    const e = 1 - Math.pow(1 - p, 2.4);
    const R = (30 + e * 128) * sc;
    const fade = Math.pow(1 - p, 0.9);
    fxc.save(); fxc.translate(mx, my); fxc.globalCompositeOperation = 'lighter'; fxc.rotate(t * 0.001);
    fxc.globalAlpha = fade * 0.9; fxc.fillStyle = '#ffd23f'; fxc.shadowColor = '#ffb300'; fxc.shadowBlur = 30 * sc;
    fxc.beginPath();
    for (let i = 0; i < 36; i++) {
      const rr = i % 2 === 0 ? R * (0.82 + 0.18 * Math.sin(t * 0.02 + i)) : R * 0.52;
      const a = (i / 36) * TAU;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (i === 0) fxc.moveTo(x, y); else fxc.lineTo(x, y);
    }
    fxc.closePath(); fxc.fill();
    fxc.globalAlpha = fade; fxc.fillStyle = '#fff7c2'; fxc.shadowColor = '#ffffff'; fxc.shadowBlur = 26 * sc;
    fxc.beginPath();
    for (let i = 0; i < 36; i++) {
      const rr = i % 2 === 0 ? R * 0.6 : R * 0.34;
      const a = (i / 36) * TAU;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (i === 0) fxc.moveTo(x, y); else fxc.lineTo(x, y);
    }
    fxc.closePath(); fxc.fill();
    fxc.restore();
    for (let k = 0; k < 2; k++) {
      const q = clamp((dt - k * 110) / 640, 0, 1);
      if (q <= 0) continue;
      fxc.save(); fxc.globalCompositeOperation = 'lighter';
      fxc.globalAlpha = (1 - q) * 0.85; fxc.strokeStyle = k ? '#ff8b3d' : '#ffe14a'; fxc.lineWidth = 7 * sc * (1 - q * 0.5);
      fxc.shadowColor = '#ffd23f'; fxc.shadowBlur = 20;
      fxc.beginPath(); fxc.arc(mx, my, (50 + q * 220) * sc, 0, TAU); fxc.stroke(); fxc.restore();
    }
  };

  // 포장마차 총각: 활활 타오르는 포장마차 불꽃
  const drawFlame = (g, x, baseY, h, w, phase, t, color, alpha) => {
    const wob = Math.sin(t * 0.011 + phase) * w * 0.32;
    g.globalAlpha = alpha; g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - w * 0.5, baseY);
    g.bezierCurveTo(x - w * 0.95, baseY - h * 0.42, x - w * 0.25 + wob, baseY - h * 0.72, x + wob, baseY - h);
    g.bezierCurveTo(x + w * 0.25 + wob, baseY - h * 0.72, x + w * 0.95, baseY - h * 0.42, x + w * 0.5, baseY);
    g.closePath(); g.fill();
  };
  const drawStreetFlame = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0) return;
    const s = W / 390;
    const prog = clamp(dt / 2600, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const baseY = H + 8;
    for (let i = 0; i < 8; i++) {
      const x = (i + 0.5) / 8 * W + Math.sin(i * 2.3) * 12 * s;
      const flick = 0.72 + 0.28 * Math.sin(t * 0.014 + i * 1.7);
      const h = (226 + (i % 3) * 62 + 34 * Math.sin(t * 0.01 + i)) * flick * (0.6 + 0.4 * prog) * s;
      const w = (52 + (i % 2) * 16) * s;
      drawFlame(ctx, x, baseY, h, w, i * 1.3, t, '#ff3b1e', 0.4 * (1 - prog * 0.5));
      drawFlame(ctx, x + Math.sin(t * 0.02 + i) * 6 * s, baseY, h * 0.72, w * 0.68, i * 1.3 + 0.8, t, '#ff8a1c', 0.5 * (1 - prog * 0.4));
      drawFlame(ctx, x + Math.sin(t * 0.025 + i * 2) * 4 * s, baseY, h * 0.42, w * 0.4, i * 1.3 + 1.6, t, '#ffe45a', 0.55 * (1 - prog * 0.3));
    }
    ctx.restore();
  };

  // 동네 냥이: 황금 냥냥 발자국 펀치
  const drawCatPaw = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0 || dt > 2500) return;
    const sc = W / 390, mx = cx(), my = cyOf();
    const fadeAll = dt > 2000 ? clamp(1 - (dt - 2000) / 500, 0, 1) : 1;
    const marks = 7;
    fxc.save();
    for (let i = 0; i < marks; i++) {
      const mt = dt - 140 - i * 105;
      if (mt < 0) continue;
      const q = clamp(mt / 190, 0, 1);
      const px = W * 0.1 + (i / (marks - 1)) * W * 0.8;
      const py = my + 116 * sc + Math.sin(i * 1.25 + 0.4) * 46 * sc - Math.max(0, 1 - mt / 700) * 26 * sc;
      const rot = (i % 2 ? 1 : -1) * 0.32;
      const sz = (24 + (i % 2) * 4) * sc * (q < 1 ? 0.4 + 0.85 * Math.sin(q * Math.PI * 0.62) : 1);
      drawPaw(fxc, px, py, sz, rot, '#ffd76a', fadeAll * (0.9 - i * 0.06) * (1 - clamp((mt - 1200) / 1100, 0, 1) * 0.7));
    }
    const p = clamp(dt / 200, 0, 1);
    const pop = 1 + 1.6 * Math.pow(1 - p, 2);
    fxc.save(); fxc.translate(mx, my + 34 * sc); fxc.rotate(-0.12); fxc.scale(pop, pop);
    fxc.shadowColor = '#ffd76a'; fxc.shadowBlur = 30 * sc;
    drawPaw(fxc, 0, 0, 66 * sc, 0, '#ffd45a', fadeAll * 0.98);
    drawPaw(fxc, 0, 0, 38 * sc, 0, '#fff3c4', fadeAll * 0.8);
    fxc.restore();
    fxc.restore();
    if (dt < 460) {
      const q = clamp(dt / 460, 0, 1);
      fxc.save(); fxc.globalCompositeOperation = 'lighter';
      fxc.globalAlpha = (1 - q) * 0.9; fxc.strokeStyle = '#fff1c9'; fxc.lineWidth = 6 * sc * (1 - q * 0.5);
      fxc.shadowColor = '#ffd76a'; fxc.shadowBlur = 20;
      fxc.beginPath(); fxc.arc(mx, my + 30 * sc, (64 + q * 160) * sc, 0, TAU); fxc.stroke(); fxc.restore();
    }
  };

  // 전설의 9단: 금빛 장기말 9개 폭주
  const drawGeneralPieces = (t) => {
    if (kind !== 'mate') return;
    const dt = t - slamAt;
    if (dt < 0) return;
    const sc = W / 390, mx = cx(), my = cyOf();
    const p = clamp(dt / 620, 0, 1);
    const e = 1 - Math.pow(1 - p, 2.6);
    const fade = dt > 2300 ? clamp(1 - (dt - 2300) / 500, 0, 1) : 1;
    const chars = ['車', '馬', '包', '象', '士', '車', '馬', '包', '將'];
    fxc.save(); fxc.textAlign = 'center'; fxc.textBaseline = 'middle';
    for (let i = 0; i < 9; i++) {
      const dir = i % 2 ? 1 : -1;
      const ang = (i / 9) * TAU - Math.PI / 2 + t * 0.0009 * dir;
      const dist = ((114 + (i % 3) * 32) * e + 8 * Math.sin(t * 0.006 + i)) * sc;
      const x = mx + Math.cos(ang) * dist * 0.88;
      const y = my + Math.sin(ang) * dist * 0.92;
      const R = (20 + (i % 2) * 3) * sc;
      for (let tr = 2; tr >= 1; tr--) {
        const ta = ang - tr * 0.08 * dir; const td = dist * (1 - tr * 0.05);
        fxc.globalAlpha = fade * 0.16 * (3 - tr) / 2;
        fxc.fillStyle = '#ffd45a';
        fxc.beginPath(); fxc.arc(mx + Math.cos(ta) * td * 0.88, my + Math.sin(ta) * td * 0.92, R * 0.9, 0, TAU); fxc.fill();
      }
      fxc.save(); fxc.translate(x, y); fxc.rotate(Math.sin(t * 0.004 + i) * 0.25 + t * 0.0012 * dir);
      fxc.globalAlpha = fade; fxc.shadowColor = '#ffcf5a'; fxc.shadowBlur = 18 * sc;
      const g = fxc.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R);
      g.addColorStop(0, '#fff6cf'); g.addColorStop(0.6, '#f4c445'); g.addColorStop(1, '#b97e13');
      fxc.fillStyle = g; fxc.beginPath(); fxc.arc(0, 0, R, 0, TAU); fxc.fill();
      fxc.shadowBlur = 0;
      fxc.strokeStyle = '#6b3f06'; fxc.lineWidth = 2.6 * sc; fxc.beginPath(); fxc.arc(0, 0, R * 0.82, 0, TAU); fxc.stroke();
      fxc.fillStyle = '#3a1d04';
      fxc.font = `900 ${Math.round(R * 1.12)}px 'Noto Serif KR', 'Nanum Myeongjo', 'Batang', serif`;
      fxc.fillText(chars[i], 0, R * 0.04);
      fxc.restore();
    }
    fxc.restore();
    if (dt < 520) {
      const q = clamp(dt / 520, 0, 1);
      fxc.save(); fxc.globalCompositeOperation = 'lighter';
      fxc.globalAlpha = (1 - q) * 0.85; fxc.strokeStyle = '#ffe9a8'; fxc.lineWidth = 5 * sc;
      fxc.shadowColor = '#ffd45a'; fxc.shadowBlur = 20;
      fxc.beginPath(); fxc.arc(mx, my, (80 + q * 210) * sc, 0, TAU); fxc.stroke(); fxc.restore();
    }
  };

  const frame = (now) => {
    const dt = Math.min(48, now - last); last = now;
    const t = now - t0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (fxc) { fxc.setTransform(dpr, 0, 0, dpr, 0, 0); fxc.clearRect(0, 0, W, H); }
    const endFade = clamp((dur - t) / 260, 0, 1);

    // ── 전경 fx: 시그니처 필살기 ──
    if (fxc) {
      fxc.save(); fxc.globalAlpha = endFade;
      if (sig === 'slash-beam') drawSlashBeam(t);
      else if (sig === 'fan-sweep') drawFanSweep(t);
      else if (sig === 'vulcan') drawVulcan(t);
      else if (sig === 'guandao-arc') drawGuandaoArc(t);
      else if (sig === 'mapae-stamp') drawMapaeStamp(t);
      else if (sig === 'ufo-glitch') drawUfoGlitch(t);
      else if (sig === 'sage-cloud') drawSageBolts(t);
      else if (sig === 'vitality-pop') drawPopBurst(t);
      else if (sig === 'cat-paw') drawCatPaw(t);
      else if (sig === 'general-pieces') drawGeneralPieces(t);
      fxc.restore();
    }
    if (kind === 'mate') {
      if (sig === 'foxfire-nine') drawFoxfire(t);
      else if (sig === 'street-flame') drawStreetFlame(t);
      else if (sig === 'sage-cloud') drawSageClouds(t);
    }

    if (kind === 'mate') {
      ctx.globalAlpha = 1;
      drawSpeedLines(t);
      if (t >= slamAt) {
        if (!spawned) {
          spawned = true;
          spawnBurst(ssr ? 110 : 76);
          if (isSamurai) spawnSplitPetals(44);
        }
        const eff = theme.effect;
        if (eff === 'slash' && sig !== 'guandao-arc') drawSlash(t);
        if (isZhuge) drawVortex(t, fanFx.active || t < FAN_T0 + FAN_DUR ? (fanFx.active ? fanFx.x : W * 0.5) : null);
        if (eff === 'beam' && sig !== 'ufo-glitch') drawBeam(t);
        if (eff === 'wisp' && sig !== 'foxfire-nine') drawWisps(t);
        if (eff === 'bolt') drawBolts(t);

        // 사무라이: 일섬에 갈라진 벚꽃잎 + 붉은 불티가 양옆으로 계속 흩날림
        if (isSamurai && Math.random() < 0.5) {
          const sc = W / 390;
          const nx = -Math.sin(SLASH_THETA), ny = Math.cos(SLASH_THETA);
          const side = Math.random() < 0.5 ? -1 : 1;
          const u = rnd(-1, 1);
          const x0 = cx() + u * W * 0.55; const y0 = cyOf() + Math.tan(SLASH_THETA) * (x0 - cx());
          const sp = rnd(0.04, 0.14) * sc;
          pushPart({
            x: clamp(x0, -10, W + 10), y: clamp(y0, 0, H), vx: side * nx * sp, vy: side * ny * sp + rnd(0.02, 0.06),
            g: 0.00007, drag: 0.0006, life: rnd(1200, 2400), age: 0, size: rnd(3.4, 7.5) * sc,
            color: Math.random() < 0.6 ? (Math.random() < 0.5 ? '#ff9ec4' : '#ffd0df') : '#ff5a4a',
            rot: rnd(0, TAU), spin: rnd(-0.006, 0.006), tw: rnd(0, TAU),
            shape: Math.random() < 0.72 ? 'petal' : 'spark', swirl: rnd(-0.0005, 0.0005),
          });
        }
        // 제갈량: 부채 궤적을 따라 금빛 별가루
        if (isZhuge && fanFx.active && Math.random() < 0.85) {
          const sc = W / 390;
          pushPart({
            x: fanFx.x + rnd(-24, 24) * sc, y: fanFx.y - rnd(10, 70) * sc,
            vx: rnd(-0.22, 0.05), vy: rnd(-0.10, 0.04), g: -0.00002, drag: 0.0009,
            life: rnd(900, 1900), age: 0, size: rnd(3.2, 7) * sc,
            color: Math.random() < 0.6 ? '#ffe9a8' : (Math.random() < 0.5 ? '#ffd45a' : '#7fe3c8'),
            rot: rnd(0, TAU), spin: rnd(-0.006, 0.006), tw: rnd(0, TAU),
            shape: Math.random() < 0.55 ? 'star' : 'orb', swirl: rnd(-0.0008, 0.0008),
          });
        }
        // 전대물: 발칸포 발사 스파크·연기
        if (isSentai) {
          if (t >= SENTAI_FIRE_AT) {
            const ft = t - SENTAI_FIRE_AT;
            if (ft < 850) {
              smokeAcc += dt;
              while (smokeAcc > 16) {
                smokeAcc -= 16;
                const sc = W / 390;
                const bxx = cx() + rnd(-90, 90) * sc, byy = cyOf() + 148 * sc;
                const fromMuzzle = Math.random() < 0.55;
                if (fromMuzzle) {
                  pushPart({
                    x: bxx, y: byy, vx: rnd(-0.42, 0.42), vy: rnd(0.15, 0.62), g: 0.00025, drag: 0.0012,
                    life: rnd(420, 1100), age: 0, size: rnd(4, 10) * sc,
                    color: ['#ffffff', '#ffd400', '#ff5c9a', '#ff6a3a'][Math.floor(Math.random() * 4)],
                    rot: rnd(0, TAU), spin: 0, tw: rnd(0, TAU), shape: 'spark', swirl: 0,
                  });
                } else {
                  pushPart({
                    x: cx() + rnd(-160, 160) * sc, y: H * rnd(0.55, 0.98), vx: rnd(-0.06, 0.06), vy: rnd(-0.10, -0.02),
                    g: 0, drag: 0.0005, life: rnd(900, 1900), age: 0, size: rnd(16, 34) * sc,
                    color: '#b9b4c8', rot: rnd(0, TAU), spin: rnd(-0.001, 0.001), tw: rnd(0, TAU), shape: 'smoke', swirl: 0,
                  });
                }
              }
            }
          }
        }
        // 핑크 등 페탈 테마: 벚꽃잎 계속 흩날림
        if (!isSamurai && (charId === 'tapgol_pink' || eff === 'petalHeart') && Math.random() < 0.5) {
          const sc = W / 390;
          pushPart({
            x: rnd(0, W), y: -rnd(4, 30), vx: rnd(-0.05, 0.07), vy: rnd(0.06, 0.16),
            g: 0.00002, drag: 0.0002, life: rnd(1500, 2800), age: 0, size: rnd(3.5, 7.5) * sc,
            color: pick(), rot: rnd(0, TAU), spin: rnd(-0.004, 0.004), tw: rnd(0, TAU),
            shape: Math.random() < 0.3 ? 'heart' : 'petal', swirl: rnd(0.0003, 0.0011),
          });
        }
      }
    } else {
      // normal: 은은한 금빛·테마 파티클이 아래에서 둥실 상승
      if (motes.length < (ssr ? 48 : 38) && Math.random() < 0.35) addMote(false);
    }

    // 버스트/부유 파티클 렌더
    const list = kind === 'mate' ? parts : motes;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (kind === 'mate') {
        p.age += dt;
        if (p.age >= p.life) { list.splice(i, 1); continue; }
        const sw = p.swirl * dt;
        const cos = Math.cos(sw), sin = Math.sin(sw);
        const vx = p.vx * cos - p.vy * sin, vy = p.vx * sin + p.vy * cos;
        p.vx = vx * (1 - p.drag * dt); p.vy = vy * (1 - p.drag * dt) + p.g * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
        p.tw += dt * 0.004;
        if (p.y < -20) { list.splice(i, 1); continue; }
      }
      const k = kind === 'mate' ? clamp(1 - p.age / p.life, 0, 1) : clamp((p.y + 20) / (H * 0.3), 0, 1) * clamp((dur - t) / 220, 0, 1);
      const tw = kind === 'mate' ? 0.65 + 0.35 * Math.sin(p.tw + p.age * 0.012) : 0.4 + 0.45 * Math.abs(Math.sin(p.tw));
      const alpha = clamp((kind === 'mate' ? clamp(p.age / 90, 0, 1) : 1) * k * tw * endFade, 0, 1);
      if (alpha <= 0.01) continue;
      switch (p.shape) {
        case 'petal': drawPetal(ctx, p.x, p.y, p.size * 1.05, p.rot, p.color, alpha); break;
        case 'heart': drawHeart(ctx, p.x, p.y, p.size * 1.9, p.rot * 0.6, p.color, alpha); break;
        case 'star': drawStar4(ctx, p.x, p.y, p.size * 1.25, p.rot, p.color, alpha); break;
        case 'scale': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.ellipse(0, 0, p.size * 0.9, p.size * 0.55, 0, 0, TAU); ctx.fill();
          ctx.globalAlpha = alpha * 0.7; ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(0, p.size * 0.35, p.size * 0.9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
          ctx.restore(); break;
        }
        case 'cap': {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = alpha;
          const r = p.size * 1.1;
          ctx.fillStyle = '#ffd23f'; ctx.shadowColor = '#ffb300'; ctx.shadowBlur = 10;
          ctx.beginPath();
          for (let j = 0; j < 20; j++) { const rr = j % 2 ? r : r * 0.82; const a = (j / 20) * TAU; const xx = Math.cos(a) * rr, yy = Math.sin(a) * rr; if (j === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy); }
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ff8b3d'; ctx.beginPath(); ctx.arc(0, 0, r * 0.32, 0, TAU); ctx.fill();
          ctx.restore(); break;
        }
        case 'smoke': {
          const grow = 1 + (p.age / p.life) * 2.2;
          ctx.save(); ctx.globalAlpha = alpha * 0.28; ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * grow, 0, TAU); ctx.fill(); ctx.restore(); break;
        }
        case 'spark': {
          ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1.2, p.size * 0.32); ctx.lineCap = 'round';
          ctx.shadowColor = p.color; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 16, p.y - p.vy * 16); ctx.stroke(); ctx.restore(); break;
        }
        default:
          ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.55, 0, TAU); ctx.fill(); ctx.restore();
      }
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
  };
}

/**
 * 유료 히든 캐릭터 승리 세레모니 표시.
 * @param {{char: object, kind: 'normal'|'mate', onDone?: Function, preview?: boolean}} opts
 *  · preview: true → 잠긴 캐릭터 모달 위에서 구경용으로만 재생(경기 결과·급수·별·코인·결과 모달 없음).
 *    끝나거나 탭하면 오버레이만 사라지고 원래 모달로 복귀. 외통수 음성은 호출부(클릭 핸들러)가
 *    사용자 제스처 안에서 미리 재생하므로(세레모니·음성 동시 시작) 여기서는 다시 재생하지 않는다.
 */
export function showVictoryCeremony({ char, kind = 'normal', onDone, preview = false }) {
  if (active) active.finish(true);
  const isPreview = !!preview;
  const ch = (char && char.id) ? char : characterById(char);
  const k = kind === 'mate' ? 'mate' : 'normal';
  const ssr = (ch.price || 0) >= 4900;
  const theme = themeOf(ch);
  const dur = k === 'mate' ? 3400 : 2400;
  const slamAt = k === 'mate' ? 660 : 0;
  const startedAt = performance.now();
  const signature = signatureOf(ch, k);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const img = ch.img || 'avatar_kim.webp';
  const winQuip = (ch.talk && ch.talk.win) || '';
  const mateLine = (ch.voice && ch.voice.mate) || '외통수!';
  // 전대물 3인방: 외통수 세레모니에서 나머지 두 색깔 전대원이 양옆으로 컷인 합류
  const sentaiMate = k === 'mate' && SENTAI_IDS.includes(ch.id);
  const allies = sentaiMate ? SENTAI_IDS.filter((id) => id !== ch.id).map((id) => ({ id, ...SENTAI_MEMBER[id] })) : [];

  const overlay = document.createElement('div');
  overlay.id = 'victory-ceremony';
  overlay.className = `ceremony cer-${k}${ssr ? ' cer-ssr' : ''}${sentaiMate ? ' cer-sentai-cer' : ''}${isPreview ? ' cer-preview' : ''}`;
  overlay.dataset.ceremony = k;
  overlay.dataset.preview = isPreview ? '1' : '0';
  overlay.dataset.char = ch.id;
  overlay.dataset.ssr = ssr ? '1' : '0';
  overlay.dataset.signature = signature || '';
  overlay.style.setProperty('--acc', theme.accent);
  overlay.style.setProperty('--acc2', theme.accent2);
  overlay.innerHTML = `
    <div class="cer-stage" id="ceremony-stage">
      <canvas class="cer-canvas" id="ceremony-canvas" aria-hidden="true"></canvas>
      <div class="cer-vignette" aria-hidden="true"></div>
      ${k === 'normal' ? '<div class="cer-rays" aria-hidden="true"></div><div class="cer-halo" id="ceremony-halo" aria-hidden="true"></div>' : ''}
      ${k === 'mate' ? `
        <div class="cer-shock w1" style="animation-delay:${slamAt}ms"></div>
        <div class="cer-shock w2" style="animation-delay:${slamAt + 130}ms"></div>
        <div class="cer-shock w3" style="animation-delay:${slamAt + 260}ms"></div>
        ${ssr ? `<div class="cer-shock w-ssr" style="animation-delay:${slamAt + 40}ms"></div>
        <div class="cer-shock w-ssr2" style="animation-delay:${slamAt + 420}ms"></div>` : ''}` : ''}
      <div class="cer-aura" aria-hidden="true"></div>
      ${sentaiMate ? `<div class="cer-sentai" id="ceremony-sentai" aria-hidden="true">
        ${allies.map((a, i) => `<img class="cer-ally ${i === 0 ? 'a' : 'b'}" id="ceremony-ally-${i === 0 ? 'a' : 'b'}" src="./assets/art/${esc(a.img)}" alt="${esc(a.name)}" data-ally="${a.id}" style="--ally:${a.color};" draggable="false" />`).join('')}
      </div>` : ''}
      <div class="cer-char-wrap">
        <div class="cer-char" id="ceremony-char">
          ${ssr ? '<div class="cer-crown" id="ceremony-crown" aria-hidden="true">♛</div>' : ''}
          <div class="cer-avatar">
            <img src="./assets/art/${esc(img)}" alt="${esc(ch.name)}" draggable="false" decoding="async" />
            <div class="cer-shine" aria-hidden="true"></div>
          </div>
        </div>
      </div>
      <canvas class="cer-canvas cer-canvas-fx" id="ceremony-fx" aria-hidden="true"></canvas>
      <div class="cer-flash" aria-hidden="true"></div>
      ${k === 'normal' ? `
        <div class="cer-ribbon" id="ceremony-ribbon"><span>승리!</span></div>
        <div class="cer-info">
          <div class="cer-name" id="ceremony-name">${esc(ch.name)}</div>
          <div class="cer-quip" id="ceremony-quip"><span class="cer-quip-tail" aria-hidden="true"></span>“${esc(winQuip)}”</div>
        </div>` : `
        <div class="cer-mate-title" id="ceremony-mate-title"><span data-text="외통수!">외통수!</span></div>
        <div class="cer-info mate">
          <div class="cer-sub" id="ceremony-sub"><b class="cer-sub-name">${esc(ch.name)}</b><span class="cer-sub-text">“${esc(mateLine)}”</span></div>
        </div>`}
      ${sentaiMate ? '<div class="cer-vulcan-cry" id="ceremony-vulcan-cry">발칸포 발사!</div>' : ''}
      <button class="cer-skip" id="ceremony-skip" type="button">${isPreview ? '탭하여 돌아가기 ▸' : '탭하여 계속 ▸'}</button>
    </div>`;
  document.body.appendChild(overlay);

  const stage = overlay.querySelector('#ceremony-stage');
  const canvas = overlay.querySelector('#ceremony-canvas');
  const canvasFx = overlay.querySelector('#ceremony-fx');
  const stopCanvas = startCanvas({ overlay, canvas, canvasFx, kind: k, theme, ssr, dur, slamAt, charId: ch.id, sig: signature });

  const timers = [];
  const addShake = (at, len) => {
    timers.push(setTimeout(() => { stage.classList.add('shake'); }, at));
    timers.push(setTimeout(() => { stage.classList.remove('shake'); }, at + len));
  };
  if (k === 'mate') {
    addShake(slamAt, 560);
    // 미리보기는 클릭 핸들러가 제스처 안에서 외통수 음성을 즉시 재생한다 → 여기서 또 재생하면 앞 부분이 잘리고 늦게 들리므로 건너뜀
    if (!isPreview) timers.push(setTimeout(() => { try { playCharacterVoice(ch.id, 'mate'); } catch { /* ignore */ } }, slamAt + 40));
    if (sentaiMate) addShake(SENTAI_FIRE_AT, 620); // 발칸포 발사 화면 진동
    // 발사 순간 스파크 보강용
    timers.push(setTimeout(() => { try { overlay.classList.add('fired'); } catch { /* ignore */ } }, SENTAI_FIRE_AT));
  }

  const self = { kind: k, char: ch, ssr, theme, startedAt, skipped: false, signature, preview: isPreview, finish: null };
  active = self;
  let done = false;
  const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(true); } };
  const finish = (skipped) => {
    if (done) return;
    done = true; self.skipped = !!skipped;
    for (const id of timers) clearTimeout(id);
    clearTimeout(endTimer);
    window.removeEventListener('keydown', onKey);
    try { stopCanvas(); } catch { /* ignore */ }
    try { overlay.remove(); } catch { /* ignore */ }
    if (active === self) active = null;
    // 미리보기에서는 오버레이만 닫히면 끝 — 결과 모달 등 게임 결과를 여는 콜백은 호출부에서 넘기지 않는다
    if (typeof onDone === 'function') { try { onDone(); } catch (err) { console.error(err); } }
  };
  self.finish = finish;
  overlay.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); finish(true); }, { passive: false });
  window.addEventListener('keydown', onKey);
  const endTimer = setTimeout(() => finish(false), dur);
  return self;
}
