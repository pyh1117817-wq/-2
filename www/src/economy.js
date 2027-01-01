// ── 별(스태미나) · 엽전(1엽전 = ₩300) · 7일 출석체크 ──────────────────────────
//  · 별: 최대 5개 · 30분마다 1개 자동 충전(localStorage 타임스탬프 기반) · 온라인 1:1 대전 1판에 1개
//  · 엽전: 1엽전 = ₩300 · 1엽전 → 별 1개 / 훈수 1회 교환 · 충전 10/30/100엽전
//  · 출석: 하루 1회(KST 날짜 기준) · 1~5일차 1엽전 · 6일차 2엽전 · 7일차 3엽전(일주일 총 10엽전) · 7일차 후 다음 날 1일차 순환
//  모든 상태는 localStorage에만 저장(실제 결제는 Google Play 인앱결제 연동 예정).

export const STAR_MAX = 5;
export const STAR_REGEN_MS = 30 * 60 * 1000; // 30분마다 1개
export const STAR_AD_SECONDS = 3;            // 테스트용 광고 카운트다운(초) → 별 +1
export const COIN_KRW = 300;                 // 1엽전 = ₩300
export const ATTEND_REWARDS = [1, 1, 1, 1, 1, 2, 3]; // 1~7일차 지급 엽전(합계 10엽전 = ₩3,000)
export const COIN_PACKS = [
  { coins: 10, price: 3000 },
  { coins: 30, price: 8500 },
  { coins: 100, price: 25000 },
];

const STAR_KEY = 'janggi_stars_v1';
const COIN_KEY = 'janggi_coins_v1';
const ATTEND_KEY = 'janggi_attendance_v1';

function readJSON(key, def) {
  try { const raw = localStorage.getItem(key); return raw == null ? def : JSON.parse(raw); }
  catch { return def; }
}
function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ } }

// ── KST 날짜 helpers ('YYYY-MM-DD') ─────────────────────────────
export function kstDateStr(ts = Date.now()) {
  return new Date(ts + 9 * 3600 * 1000).toISOString().slice(0, 10);
}
export function shiftKstDate(dateStr, days) {
  const t = Date.parse(dateStr + 'T00:00:00Z') + days * 86400000;
  return new Date(t).toISOString().slice(0, 10);
}

// ── 별 (스태미나) ───────────────────────────────────────────────
function saveStars(st) { writeJSON(STAR_KEY, st); }

/** 저장된 별 상태를 현재 시각 기준으로 자동 충전 반영해 돌려준다 */
export function loadStars(now = Date.now()) {
  let st = readJSON(STAR_KEY, null);
  if (!st || typeof st !== 'object' || typeof st.n !== 'number' || typeof st.ts !== 'number' || !Number.isFinite(st.n) || !Number.isFinite(st.ts)) {
    st = { n: STAR_MAX, ts: now };
    saveStars(st);
    return st;
  }
  st.n = Math.max(0, Math.min(STAR_MAX, Math.floor(st.n)));
  if (st.n >= STAR_MAX) {
    st.ts = now; // 가득 찬 동안은 타이머를 새로 시작
  } else if (st.ts > now) {
    st.ts = now; // 시계 역행 보정
  } else {
    const gained = Math.floor((now - st.ts) / STAR_REGEN_MS);
    if (gained > 0) {
      const newN = Math.min(STAR_MAX, st.n + gained);
      st.ts = newN >= STAR_MAX ? now : st.ts + gained * STAR_REGEN_MS;
      st.n = newN;
    }
  }
  saveStars(st);
  return st;
}

export function getStars(now = Date.now()) { return loadStars(now).n; }

/** 다음 별까지 남은 ms (가득이면 0) */
export function msToNextStar(now = Date.now()) {
  const st = loadStars(now);
  if (st.n >= STAR_MAX) return 0;
  const elapsed = Math.max(0, now - st.ts);
  const remain = STAR_REGEN_MS - (elapsed % STAR_REGEN_MS);
  return Math.max(0, Math.min(STAR_REGEN_MS, remain));
}

/** 별 n개 추가 (최대 5) */
export function addStars(n = 1, now = Date.now()) {
  const st = loadStars(now);
  const wasFull = st.n >= STAR_MAX;
  st.n = Math.max(0, Math.min(STAR_MAX, st.n + (n | 0)));
  if (wasFull || st.n >= STAR_MAX) st.ts = now;
  saveStars(st);
  return st.n;
}

/** 별 1개 차감 (0개면 false) */
export function spendStar(now = Date.now()) {
  const st = loadStars(now);
  if (st.n < 1) return false;
  const wasFull = st.n >= STAR_MAX;
  st.n -= 1;
  if (wasFull) st.ts = now; // 가득 찬 상태에서 차감하면 이 시점부터 30분 타이머 시작
  saveStars(st);
  return true;
}

// ── 엽전 ────────────────────────────────────────────────────────
export function getCoins() {
  const v = readJSON(COIN_KEY, 0);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}
export function setCoins(n) { writeJSON(COIN_KEY, Math.max(0, Math.floor(n || 0))); return getCoins(); }
export function addCoins(n = 1) { return setCoins(getCoins() + (n | 0)); }
export function spendCoins(n = 1) {
  const cur = getCoins();
  if (cur < n) return false;
  setCoins(cur - n);
  return true;
}

// ── 7일 출석체크 ────────────────────────────────────────────────
export function loadAttendance() {
  const a = readJSON(ATTEND_KEY, null);
  if (!a || typeof a !== 'object' || typeof a.day !== 'number') return { lastDate: null, day: 0 };
  return { lastDate: typeof a.lastDate === 'string' ? a.lastDate : null, day: Math.max(0, Math.min(7, Math.floor(a.day))) };
}

/** 오늘 출석 상태 — { claimedToday, nextDay, claimedDays[], reward, today } */
export function attendanceStatus(now = Date.now()) {
  const a = loadAttendance();
  const today = kstDateStr(now);
  const yesterday = shiftKstDate(today, -1);
  if (a.lastDate === today) {
    const day = Math.max(1, Math.min(7, a.day));
    return {
      claimedToday: true, nextDay: day, today,
      claimedDays: Array.from({ length: day }, (_, i) => i + 1),
      reward: 0, lastDate: a.lastDate, lastDay: day,
    };
  }
  if (a.lastDate === yesterday) {
    if (a.day >= 7) {
      // 7일차 수령 후 다음 날 → 1일차로 순환
      return { claimedToday: false, nextDay: 1, today, claimedDays: [], reward: ATTEND_REWARDS[0], lastDate: a.lastDate, lastDay: 7 };
    }
    const nextDay = a.day + 1;
    return {
      claimedToday: false, nextDay, today,
      claimedDays: Array.from({ length: a.day }, (_, i) => i + 1),
      reward: ATTEND_REWARDS[nextDay - 1], lastDate: a.lastDate, lastDay: a.day,
    };
  }
  // 처음이거나 하루 이상 건너뛰면 1일차부터 새로 시작
  return { claimedToday: false, nextDay: 1, today, claimedDays: [], reward: ATTEND_REWARDS[0], lastDate: a.lastDate, lastDay: a.day };
}

/** 오늘 출석 수령 → 엽전 지급. 이미 받았으면 ok:false */
export function claimAttendance(now = Date.now()) {
  const st = attendanceStatus(now);
  if (st.claimedToday) return { ok: false, day: st.nextDay, reward: 0, claimedToday: true };
  const day = Math.max(1, Math.min(7, st.nextDay));
  const reward = ATTEND_REWARDS[day - 1];
  writeJSON(ATTEND_KEY, { lastDate: st.today, day });
  addCoins(reward);
  return { ok: true, day, reward, claimedToday: true };
}
