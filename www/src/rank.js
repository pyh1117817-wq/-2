// 탑골 장기왕 · 급·단 체계 (18급 → 17급 → ... → 1급 → 1단 → ... → 9단, 총 27단계)
export const TOTAL_LEVELS = 27; // 0..26
export const MAX_LEVEL = 26;
export const RANK_STORAGE_KEY = 'tapgol_janggi_rank_v1';
export const POINTS_PER_LEVEL = 100;

export function rankName(level) {
  const lv = Math.max(0, Math.min(MAX_LEVEL, level | 0));
  return lv < 18 ? `${18 - lv}급` : `${lv - 17}단`;
}

export function nextRankName(level) {
  return level >= MAX_LEVEL ? null : rankName(level + 1);
}

export function defaultRank() {
  return { level: 0, points: 0, wins: 0, losses: 0, draws: 0, games: 0 };
}

export function loadRank() {
  try {
    const raw = localStorage.getItem(RANK_STORAGE_KEY);
    if (!raw) return defaultRank();
    const d = JSON.parse(raw);
    return {
      level: Math.max(0, Math.min(MAX_LEVEL, Number(d.level) || 0)),
      points: Math.max(0, Math.min(99, Number(d.points) || 0)),
      wins: Number(d.wins) || 0,
      losses: Number(d.losses) || 0,
      draws: Number(d.draws) || 0,
      games: Number(d.games) || 0,
    };
  } catch { return defaultRank(); }
}

export function saveRank(r) {
  try { localStorage.setItem(RANK_STORAGE_KEY, JSON.stringify(r)); } catch { /* ignore */ }
}

/** 승리 +35pt (고급 AI +5, 온라인 +10 보너스) / 패배 -20pt (18급 0pt 하한) / 무승부 +5pt */
export function calcPointDelta(outcome, opts = {}) {
  if (outcome === 'win') {
    let d = 35;
    if (opts.online) d += 10;
    else if (opts.difficulty === '고급') d += 5;
    return d;
  }
  if (outcome === 'loss') return -20;
  if (outcome === 'draw') return 5;
  return 0;
}

/**
 * 대국 결과를 랭크에 반영. (local 2인 대전은 rank 반영 없음 → opts.apply === false)
 * @returns {{applied:boolean, before:{level,points,label}, after:{level,points,label}, delta:number, promoted:boolean, demoted:boolean, promotionText:string|null}}
 */
export function applyGameResult(rank, outcome, opts = {}) {
  const before = { level: rank.level, points: rank.points, label: rankName(rank.level) };
  if (opts.apply === false) {
    return { applied: false, before, after: { ...before }, delta: 0, promoted: false, demoted: false, promotionText: null };
  }
  const delta = calcPointDelta(outcome, opts);
  let level = rank.level;
  let points = rank.points + delta;
  let promoted = false, demoted = false;

  if (points < 0) {
    if (level > 0) { level -= 1; points = POINTS_PER_LEVEL + points; demoted = true; }
    else points = 0; // 18급 0pt 하한
  }
  while (points >= POINTS_PER_LEVEL && level < MAX_LEVEL) {
    points -= POINTS_PER_LEVEL;
    level += 1;
    promoted = true;
  }
  if (level >= MAX_LEVEL) { level = MAX_LEVEL; points = Math.min(points, 99); }

  const next = { ...rank, level, points };
  if (outcome === 'win') next.wins += 1;
  else if (outcome === 'loss') next.losses += 1;
  else if (outcome === 'draw') next.draws += 1;
  next.games += 1;

  const promotionText = promoted ? `축하합니다! ${rankName(level)} 승급!` : demoted ? `${rankName(level)}으로 강등` : null;
  saveRank(next);
  return {
    applied: true,
    delta,
    promoted,
    demoted,
    promotionText,
    before,
    after: { level, points, label: rankName(level) },
    rank: next,
  };
}

/** 체험/해금용 아바타 id 목록 관리(로컬) */
export const PROFILE_KEY = 'tapgol_janggi_profile_v1';
export function loadProfile() {
  const base = { nickname: '', avatar: 'kim_yeonggam', setup: '마상마상' };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? { ...base, ...JSON.parse(raw) } : base;
  } catch { return base; }
}
export function saveProfile(p) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}
