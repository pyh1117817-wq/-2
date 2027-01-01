// 탑골 장기왕 : 진짜 장기의 시작 — 메인 컨트롤러
import {
  W, H, idx, xy, other, SETUPS, SETUP_INFO, PIECES, pieceChar, pieceName,
  createInitialState, cloneState, legalMoves, applyMove, applyPass, canPass,
  getStatus, isKingInCheck, findKing, calcScore, decideByScore,
  chooseAIMove, chooseSmartLoseMove, sqName, moveNotation, isAttacked,
} from './engine.js';
import { CHARACTERS, FREE_CHARACTERS, HIDDEN_CHARACTERS, AI_CHARACTERS, HIDDEN_PACK_IDS, HIDDEN_PACK_PRICE, HIDDEN_ALL_PACK_PRICE, characterById, talkOf, isUnlocked, unlockCharacter, loadUnlocked, saveUnlocked, avatarImg, avatarSrc } from './characters.js';
import {
  STAR_MAX, STAR_REGEN_MS, STAR_AD_SECONDS, COIN_KRW, ATTEND_REWARDS, COIN_PACKS,
  loadStars, getStars, msToNextStar, addStars, spendStar,
  getCoins, addCoins, spendCoins,
  attendanceStatus, claimAttendance,
} from './economy.js';
import { rankName, nextRankName, loadRank, loadProfile, saveProfile, applyGameResult, MAX_LEVEL, PROFILE_KEY } from './rank.js';
import * as Audio from './audio.js';
import { playCharacterVoice, previewCharacterVoice, speakCustom, setVoiceEnabled, loadVoiceManifest, stopVoicePlayback } from './voice.js';
import { showVictoryCeremony, ceremonyKindForReason, getCeremonyState, skipCeremony } from './ceremony.js';
import { hasProfanity, CUSTOM_LINE_MAX } from './profanity.js';
import { SKINS, SKIN_PACK_PRICE, skinById, isSkinUnlocked, unlockSkin, loadUnlockedSkins, saveUnlockedSkins, getSelectedSkin, setSelectedSkin } from './skins.js';
import {
  createRoom, getRoomById, getRoomByCode, findWaitingPublicRooms, joinRoom, updateRoom,
  expireRoom, sendMessage, getMessages, sendReport, createRealtime,
  findPlayingRooms, getRecentHunsu,
  findNickname, registerNickname, findNicknameInRooms,
} from './supabase.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// ── localStorage helpers ───────────────────────────────────────
const UID_KEY = 'tapgol_janggi_uid_v1';
const BLOCK_KEY = 'tapgol_janggi_blocked_v1';
const GAMES_KEY = 'janggi_games_finished';
const AI_GAMES_KEY = 'janggi_ai_games_finished'; // AI 연습전 종료 판 수 — 2판 종료마다 1번 전면 광고
const LINES_KEY = 'janggi_custom_lines_v1';
const VOICE_UNLOCK_KEY = 'janggi_custom_voice_unlocked';
const AD_FREE_KEY = 'janggi_ad_free';
const VIP_KEY = 'janggi_vip';
const MUTE_KEY = 'tapgol_janggi_muted_v1';
const NICK_TICKET_KEY = 'janggi_nick_change_tickets'; // 닉네임 변경권(₩4,900) 보유 개수
const NICK_RE = /^[가-힣a-zA-Z0-9]{2,12}$/;             // 닉네임 규칙: 한글·영문·숫자 2~12자 (서버 RLS와 동일)

function lsGet(k, def = null) { try { const v = localStorage.getItem(k); return v == null ? def : v; } catch { return def; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } }

function getUid() {
  let uid = lsGet(UID_KEY);
  if (!uid) {
    uid = 'u-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    lsSet(UID_KEY, uid);
  }
  return uid;
}
const randomId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function getBlocked() { try { const a = JSON.parse(lsGet(BLOCK_KEY, '[]')); return Array.isArray(a) ? a : []; } catch { return []; } }
function addBlocked(entry) { const a = getBlocked(); if (!a.some((b) => b.id === entry.id || (b.nick && b.nick === entry.nick))) a.push(entry); lsSet(BLOCK_KEY, JSON.stringify(a)); }
function isBlockedId(id, nick) { return getBlocked().some((b) => (id && b.id === id) || (nick && b.nick === nick)); }

function isAdFree() { return lsGet(AD_FREE_KEY) === '1'; }
function isVoiceUnlocked() { return lsGet(VOICE_UNLOCK_KEY) === '1'; }
function getCustomLines() {
  try { const d = JSON.parse(lsGet(LINES_KEY, '{}') || '{}'); return { check: d.check || '', munggun: d.munggun || '', mate: d.mate || '' }; }
  catch { return { check: '', munggun: '', mate: '' }; }
}
function saveCustomLines(lines) { lsSet(LINES_KEY, JSON.stringify(lines)); }

// ── 닉네임 변경권(₩4,900, 1회용) ────────────────────────────────
function getNickTickets() { const n = parseInt(lsGet(NICK_TICKET_KEY, '0'), 10); return Number.isFinite(n) && n > 0 ? n : 0; }
function setNickTickets(n) { lsSet(NICK_TICKET_KEY, String(Math.max(0, n | 0))); }
function addNickTickets(n) { setNickTickets(getNickTickets() + (n | 0)); }
const NICK_CHANGE_PRICE = 4900;

// ── 전역 상태 ──────────────────────────────────────────────────
const S = {
  profile: loadProfile(),
  rank: loadRank(),
  screen: 'home',
  trialAvatar: null,
  previewSkin: null,
  game: null,
  flipped: false,
  selected: null,
  targets: [],
  hint: null,
  landed: null,
  inCheck: false,
  bubble: {},
  noChat: false,
  chat: { messages: [], lastId: 0, unread: 0, open: false, lastSentAt: 0, lastBody: '', sameCount: 0, localSeq: 0 },
  online: null, // { sync }
  waiting: null, // { room, isPublic, poll, botTimer }
  setupPhase: null, // 포진(차림) 선택 단계 { active, mode, mySide, pick, oppPick, confirmed, oppConfirmed, deadline, ... }
  gamesFinished: Number(lsGet(GAMES_KEY, '0')) || 0,
  aiGamesFinished: Number(lsGet(AI_GAMES_KEY, '0')) || 0, // AI 연습전 2판 종료마다 1회 광고
  starAdBusy: false, // 별 부족 모달의 '광고 보고 별 +1' 카운트다운 중
  nick: { for: null, status: null, busy: false }, // 중복 확인 결과 { for: 확인한 닉네임, status: 'ok'|'mine'|'taken'|'error' }
  afterNickConfirm: null, // 닉네임 확정 직후 이어서 실행할 동작(온라인 매칭 등)
  stampTimer: null,
  subtitleTimer: null,
  shakeTimer: null,
};

// ── 아바타/프로필 helpers ───────────────────────────────────────
function effectiveAvatar() {
  if (S.trialAvatar) return S.trialAvatar;
  return S.profile.avatar || 'kim_yeonggam';
}
function mySkin() { return S.previewSkin || getSelectedSkin(); }
const TIMER_KEY = 'janggi_timer_sec';
const TIMER_OPTS = [{ v: 45, label: '45초' }, { v: 30, label: '30초' }, { v: 60, label: '60초' }, { v: 0, label: '무제한' }];
function myTimerSec() {
  const raw = lsGet(TIMER_KEY);
  if (raw == null) return 45;
  const v = parseInt(raw, 10);
  return [0, 30, 45, 60].includes(v) ? v : 45;
}
function renderTimerOpts() {
  const host = $('timer-opts'); if (!host) return;
  const cur = myTimerSec();
  host.innerHTML = TIMER_OPTS.map((o) => `<button class="timer-opt ${cur === o.v ? 'selected' : ''}" data-sec="${o.v}">${o.label}</button>`).join('');
  host.querySelectorAll('.timer-opt').forEach((b) => b.addEventListener('click', () => {
    lsSet(TIMER_KEY, b.dataset.sec); Audio.playSelect(); renderTimerOpts();
    toast(b.dataset.sec === '0' ? '턴 시간 무제한 (AI 연습용)' : `턴 시간 ${b.dataset.sec}초로 설정했어요`);
  }));
}

/** 게임의 턴 제한 시간(초) — 온라인은 방에 저장된 값, 그 외엔 내 설정 */
function gameTimerSec() {
  const g = S.game;
  if (g && g.state && typeof g.state.timerSec === 'number') return g.state.timerSec;
  return myTimerSec();
}
function applyGameTimer() {
  const sec = gameTimerSec();
  S.timer.unlimited = sec <= 0;
  S.timer.duration = sec > 0 ? sec * 1000 : Infinity;
  S.timer.sec = sec;
}
function skinOfSide(side) {
  const g = S.game;
  const sk = g && g.players && g.players[side] ? g.players[side].skin : null;
  return sk && SKINS.some((x) => x.id === sk) ? sk : 'wood';
}
function myLines() {
  if (!isVoiceUnlocked()) return null;
  const l = getCustomLines();
  const out = {};
  if (l.check) out.check = l.check;
  if (l.munggun) out.munggun = l.munggun;
  if (l.mate) out.mate = l.mate;
  return Object.keys(out).length ? out : null;
}
function ensureNickname() {
  let n = (S.profile.nickname || '').trim();
  if (!n) { n = '탑골용사' + Math.floor(10 + Math.random() * 89); S.profile.nickname = n; saveProfile(S.profile); }
  return n;
}
function setAvatarHTML(el, avatarId, { aura = false, locked = false } = {}) {
  if (!el) return;
  const c = characterById(avatarId);
  el.innerHTML = locked ? `<div class="avatar-wrap" style="position:relative"><div class="avatar-frame" style="width:100%;height:100%">${avatarImg(c.id)}</div></div>` : avatarImg(c.id);
  el.classList.toggle('aura', aura);
}
function renderAvatarInto(el, avatarId, { aura = false } = {}) {
  if (!el) return;
  el.innerHTML = avatarImg(avatarId);
  el.classList.toggle('aura', !!aura);
}

// ══════════════════════════ 홈 화면 ══════════════════════════
function renderHome() {
  const p = S.profile, r = S.rank;
  const nickEl = $('nickname-input');
  if (document.activeElement !== nickEl) nickEl.value = p.nickname || '';
  renderAvatarInto($('home-avatar'), p.avatar, { aura: characterById(p.avatar).hidden && isUnlocked(p.avatar) });
  const badge = $('home-rank-badge');
  badge.textContent = rankName(r.level);
  badge.className = 'rank-badge' + (r.level >= 18 ? ' dan' : '');
  $('home-record').textContent = `승 ${r.wins} · 패 ${r.losses} · 무 ${r.draws}`;
  const pct = r.level >= MAX_LEVEL ? 100 : r.points;
  $('home-rank-fill').style.width = pct + '%';
  $('home-rank-next').textContent = r.level >= MAX_LEVEL ? '9단 · 최고 급수 달성!' : `다음 ${nextRankName(r.level)}까지 ${100 - r.points}pt`;
  renderCharStrip();
  renderTimerOpts();
  updateNickUI();
  const cv = $('btn-custom-voice');
  cv.innerHTML = `🎤 도발 대사 <span class="mini-tag ${isVoiceUnlocked() ? 'on' : ''}">${isVoiceUnlocked() ? '사용 중' : '₩1,500'}</span>`;
  const st = $('skin-tag');
  if (st) {
    const sk = skinById(mySkin());
    st.textContent = (S.previewSkin ? '미리보기 · ' : '') + sk.name;
    st.classList.toggle('on', !!S.previewSkin || sk.id !== 'wood');
  }
  const hs = $('btn-home-sound');
  if (hs) { hs.textContent = Audio.isMuted() ? '🔇' : '🔊'; hs.classList.toggle('muted', Audio.isMuted()); }
  renderWallet();
}

// ── 홈 상단 슬림 월렛 바: ⭐ 별(30분당 1개 충전) · 🪙 엽전 · 📅 7일 출석 ──
function renderWallet() {
  const starsEl = $('wallet-stars-value'), timerEl = $('wallet-star-timer'), coinsEl = $('wallet-coins-value'), dot = $('wallet-attend-dot');
  if (!starsEl) return;
  const st = loadStars();
  starsEl.textContent = `⭐ ${st.n}/${STAR_MAX}`;
  if (timerEl) {
    if (st.n >= STAR_MAX) { timerEl.textContent = '가득'; timerEl.classList.remove('counting'); }
    else { timerEl.textContent = fmtMMSS(Math.ceil(msToNextStar() / 1000)); timerEl.classList.add('counting'); }
  }
  if (coinsEl) coinsEl.textContent = `🪙 엽전 ${getCoins()}`;
  if (dot) dot.classList.toggle('hidden', attendanceStatus().claimedToday);
}

// ── 별 · 엽전 · 출석 모달 ─────────────────────────────────────────
function starNextText(st) {
  return st.n >= STAR_MAX ? '가득 찼어요 (최대 5개)' : `${fmtMMSS(Math.ceil(msToNextStar() / 1000))} 후 ⭐ 1개 충전`;
}

/** 별 모달 — 부족할 때(shortage:true)는 매칭 대신 이 모달이 뜨고, 홈 배지로는 현황 모달이 뜼다 */
function openStarModal({ shortage = false } = {}) {
  const st = loadStars();
  const coins = getCoins();
  openModal(`<div class="modal-card star-card" id="modal-stars" data-shortage="${shortage ? '1' : '0'}">
    <button class="modal-close" id="mstar-close">✕</button>
    <h3 class="modal-title">${shortage ? '⭐ 별이 부족해요' : '⭐ 별 · 스태미나'}</h3>
    <p class="modal-sub">${shortage ? '온라인 1:1 대전 · 빠른 매칭을 하려면 별 1개가 필요해요' : '온라인 1:1 대전 1판에 별 1개 · 30분마다 1개씩 저절로 충전돼요'}</p>
    <div class="star-hero">
      <span class="star-count" id="star-count">⭐ ${st.n}/${STAR_MAX}</span>
      <span class="star-next" id="star-next">${esc(starNextText(st))}</span>
    </div>
    <div class="offer-list">
      <button class="offer-btn ad" id="star-ad-btn"><span>📺 광고 보고 별 +1</span><small>짧은 광고를 보면 별 1개를 바로 채워 드려요 (테스트 ${STAR_AD_SECONDS}초 카운트다운)</small></button>
      <button class="offer-btn" id="star-exchange-btn"><span>🪙 1엽전 → 별 1개 교환</span><small>보유 엽전 ${coins}개 · 1엽전 = ₩${COIN_KRW.toLocaleString()}</small></button>
      <button class="offer-btn pack" id="star-shop-btn"><span>🛍 엽전 충전 상점</span><small>10엽전 ₩3,000 · 30엽전 ₩8,500 · 100엽전 ₩25,000 (Google Play 결제 연동 예정)</small></button>
    </div>
    <p class="modal-sub" style="margin:10px 0 0">AI 연습전 · 2인 함께 · 관전은 별을 쓰지 않아요.</p>
  </div>`);
  $('mstar-close').onclick = () => { closeModal(); renderWallet(); };
  $('star-ad-btn').onclick = () => {
    const __na = __nativeAdsApi();
    if (__na && typeof __na.showRewarded === 'function' && !S.starAdBusy) {
      S.starAdBusy = true;
      toast('📺 광고를 불러오는 중…');
      Promise.resolve(__na.showRewarded()).then((r) => {
        S.starAdBusy = false;
        if (r && r.rewarded) {
          const n = addStars(1); renderWallet();
          toast(`📺 광고 시청 완료! 별 +1 (⭐ ${n}/${STAR_MAX})`);
          if ($('modal-stars')) openStarModal({ shortage: false });
        } else if (r && r.reason === 'cancelled') toast('광고를 끝까지 보면 별을 받을 수 있어요');
        else toast('지금은 광고를 볼 수 없어요. 잠시 후 다시 시도해 주세요.');
      }).catch(() => { S.starAdBusy = false; toast('광고를 표시하지 못했어요. 잠시 후 다시 시도해 주세요.'); });
      return;
    }
    const btn = $('star-ad-btn'); if (!btn || S.starAdBusy) return;
    S.starAdBusy = true;
    let remain = STAR_AD_SECONDS;
    const sub = btn.querySelector('small');
    btn.disabled = true; btn.classList.add('counting');
    const paint = () => { if (sub) sub.textContent = remain > 0 ? `광고 보는 중… ${remain}초` : '광고 시청 완료!'; };
    btn.querySelector('span').textContent = '📺 광고 시청 중…';
    paint();
    const timer = setInterval(() => {
      remain -= 1;
      paint();
      if (remain <= 0) {
        clearInterval(timer);
        S.starAdBusy = false;
        const n = addStars(1);
        renderWallet();
        toast(`📺 광고 시청 완료! 별 +1 (⭐ ${n}/${STAR_MAX})`);
        if ($('modal-stars')) openStarModal({ shortage: false });
      }
    }, 1000);
  };
  $('star-exchange-btn').onclick = () => {
    if (loadStars().n >= STAR_MAX) { toast('⭐ 별이 이미 가득 찼어요'); return; }
    if (!spendCoins(1)) { toast('🪙 엽전이 부족해요 · 상점에서 엽전을 충전할 수 있어요'); return; }
    const n = addStars(1);
    Audio.playSelect(); renderWallet();
    toast(`🪙 1엽전을 ⭐ 별 1개로 교환했어요 (⭐ ${n}/${STAR_MAX})`);
    if ($('modal-stars')) openStarModal({ shortage: false });
  };
  $('star-shop-btn').onclick = () => { closeModal(); openShopModal({ focus: 'coins' }); };
}

/** 7일 출석체크 모달 — 하루 1회(KST) · 1~5일차 1엽전, 6일차 2엽전, 7일차 3엽전(총 10엽전) */
function openAttendanceModal() {
  const att = attendanceStatus();
  const claimed = new Set(att.claimedDays);
  const cells = ATTEND_REWARDS.map((rew, i) => {
    const day = i + 1;
    const isClaimed = claimed.has(day);
    const isToday = !att.claimedToday && att.nextDay === day;
    const isTodayDone = att.claimedToday && att.nextDay === day;
    return `<div class="attend-day ${isClaimed ? 'claimed' : ''} ${isToday ? 'today' : ''} ${isTodayDone ? 'today done' : ''} ${day === 7 ? 'grand' : ''}" data-day="${day}">
      <span class="ad-day">${day}일차</span>
      <span class="ad-coin">🪙 ${rew}</span>
      <span class="ad-mark">${isClaimed || isTodayDone ? '✓ 받음' : (isToday ? '오늘' : '대기')}</span>
    </div>`;
  }).join('');
  const reward = att.claimedToday ? 0 : ATTEND_REWARDS[att.nextDay - 1];
  openModal(`<div class="modal-card attend-card" id="modal-attend">
    <button class="modal-close" id="matt-close">✕</button>
    <h3 class="modal-title">📅 7일 출석체크</h3>
    <p class="modal-sub">하루 1회 · 1~5일차 1엽전 · 6일차 2엽전 · 7일차 3엽전 (일주일 총 10엽전 = ₩3,000) · 7일차 후 다시 1일차로 돌아가요</p>
    <div class="attend-grid" id="attend-grid">${cells}</div>
    <div class="attend-foot">보유 엽전 <b id="attend-coins">${getCoins()}</b>개 · 오늘 ${att.claimedToday ? `${att.nextDay}일차 출석을 이미 받았어요` : `${att.nextDay}일차 출석 대기 중`}</div>
    <button class="attend-claim-btn" id="attend-claim" ${att.claimedToday ? 'disabled' : ''}>${att.claimedToday ? '오늘 출석 완료 · 내일 또 오세요!' : `오늘 출석 받기 · +${reward}엽전`}</button>
  </div>`);
  $('matt-close').onclick = () => { closeModal(); renderHome(); };
  $('attend-claim').onclick = () => {
    const res = claimAttendance();
    if (!res.ok) { toast('오늘은 이미 출석을 받았어요'); return; }
    Audio.playSelect();
    const day = res.day;
    toast(`📅 ${day}일차 출석 완료! 🪙 엽전 +${res.reward}개`);
    renderWallet();
    openAttendanceModal();
  };
}

function renderCharStrip() {
  const strip = $('char-strip');
  strip.innerHTML = CHARACTERS.map((c) => {
    const unlocked = isUnlocked(c.id);
    const selected = S.profile.avatar === c.id;
    if (c.hidden && !unlocked) {
      return `<button class="char-card locked premium${c.price >= 4900 ? ' card-ssr-gold' : ''}" data-char="${c.id}" data-locked="1">
        <span class="lock-tag">🔒 ₩${c.price.toLocaleString()}</span>
        <span class="card-preview" data-preview="${c.id}" role="button" aria-label="${esc(c.name)} 대사 미리 듣기" title="대사 미리 듣기">🔊</span>
        <div class="avatar-wrap"><div class="avatar-frame">${avatarImg(c.id)}</div></div>
        <div class="char-name">${esc(c.name)}</div><div class="char-desc">🔊 대사 미리 듣기</div>
      </button>`;
    }
    return `<button class="char-card ${selected ? 'selected' : ''} ${c.hidden ? 'premium' : ''}${c.price >= 4900 ? ' card-ssr-gold' : ''}" data-char="${c.id}">
      ${c.hidden ? '<span class="lock-tag">히든</span>' : ''}
      <div class="avatar-frame ${c.hidden ? 'aura' : ''}">${avatarImg(c.id)}</div>
      <div class="char-name">${esc(c.name)}</div><div class="char-desc">${esc(c.desc)}</div>
    </button>`;
  }).join('');
  strip.querySelectorAll('.char-card').forEach((el) => {
    el.addEventListener('click', (e) => {
      const pv = e.target.closest && e.target.closest('.card-preview');
      if (pv) {
        e.stopPropagation();
        const res = previewCharacterVoice(pv.dataset.preview, 'check');
        if (res.muted) toast(`🔇 ${res.text} — 소리를 켜면 목소리를 들려드려요`);
        else toast(`🔊 ${res.text}`);
        return;
      }
      const id = el.dataset.char;
      const c = characterById(id);
      if (c.hidden && !isUnlocked(id)) { openCharModal(c); return; }
      S.profile.avatar = id; saveProfile(S.profile); Audio.playSelect(); renderHome();
    });
  });
}

// ── 포진(차림) 4종 메타 — 홈이 아니라 매칭 성사 직후·대국 시작 직전에 고른다 ──
const SETUP_META = {
  '상마마상': { name: '바깥상', desc: '상이 양쪽 바깥 · 마는 안쪽' },
  '마상상마': { name: '안상', desc: '상이 양쪽 안쪽 · 마는 바깥' },
  '상마상마': { name: '왼상', desc: '두 날개 상이 왼쪽 · 마가 오른쪽' },
  '마상마상': { name: '오른상', desc: '두 날개 마가 왼쪽 · 상이 오른쪽' },
};
const SETUP_ORDER = ['상마마상', '마상상마', '상마상마', '마상마상'];
const SETUP_SECONDS = 10; // 포진 선택 제한 시간(초) — 지나면 현재 선택값으로 자동 확정
function defaultSetupPick() { return SETUPS.includes(S.profile.setup) ? S.profile.setup : '마상상마'; }
function setupMiniHTML(st) {
  return String(st).split('').map((c, i) =>
    `<span class="sp-sq ${c === '마' ? 'ma' : 'sang'}">${c}</span>${i === 1 ? '<i class="sp-gap"></i>' : ''}`).join('');
}

const AI_DESC = { '초급': '쉬움 · 청년 도전자', '중급': '보통 · 동네 고수', '고급': '어려움 · 김영감' };
function renderAiLevels() {
  const wrap = $('ai-levels');
  wrap.innerHTML = ['초급', '중급', '고급'].map((lv) => {
    const c = characterById(AI_CHARACTERS[lv]);
    return `<button class="ai-lv-btn lv-${lv}" data-level="${lv}">
      <div class="avatar-frame">${avatarImg(c.id)}</div>
      <b>${lv}</b><small>${esc(c.name)}</small>
    </button>`;
  }).join('');
  wrap.querySelectorAll('.ai-lv-btn').forEach((el) => el.addEventListener('click', () => {
    const lv = el.dataset.level; Audio.playSelect();
    closeModal();
    maybeAdAI(() => startAI(lv));
  }));
}

/** 🤖 AI 연습전 — 작은 보조 버튼에서 여는 난이도 선택 모달 (메인 화면은 온라인 1:1 대전이 주인공) */
function openAiPracticeModal() {
  openModal(`<div class="modal-card" id="modal-ai">
    <button class="modal-close" id="mai-close">✕</button>
    <h3 class="modal-title">🤖 AI 연습전</h3>
    <p class="modal-sub">연습 대전 · 급수는 오직 온라인 1:1 대전에서만 올라요 · 난이도를 골라 주세요</p>
    <div class="ai-levels" id="ai-levels"></div>
  </div>`);
  $('mai-close').onclick = closeModal;
  renderAiLevels();
}

// ══════════════════════ 닉네임 (중복 확인 · 1회 확정 잠금 · 변경권) ══════════════════════
function normalizeNick(v) { return String(v ?? '').trim(); }
function nickRuleError(n) {
  if (!n) return '닉네임을 입력해 주세요';
  if (!NICK_RE.test(n)) return '닉네임은 한글·영문·숫자 2~12자로 입력해 주세요';
  return '';
}
function isNickLocked() { return !!(S.profile.nicknameLocked && S.profile.nickname); }
function setNickMsg(text, kind = '') {
  const el = $('nick-msg'); if (!el) return;
  el.textContent = text || '';
  el.className = 'nick-msg' + (kind ? ' ' + kind : '');
}

/** 닉네임 중복 확인: janggi_nicknames(대소문자 무시) → 사용 불가 시 기존 대국 방 닉네임으로 fallback */
async function checkNicknameAvailability(name) {
  const uid = getUid();
  try {
    const row = await findNickname(name);
    if (row) {
      if (row.user_token === uid) return { status: 'mine', msg: '본인이 이미 등록한 닉네임입니다' };
      return { status: 'taken', msg: '이미 사용 중인 닉네임입니다' };
    }
    return { status: 'ok', msg: '사용 가능한 닉네임입니다' };
  } catch (e) {
    // fallback: janggi_nicknames 테이블 사용 불가 → janggi_rooms에 쓰인 닉네임 확인
    try {
      const rows = await findNicknameInRooms(name);
      const lower = name.toLowerCase();
      const taken = (rows || []).some((r) =>
        ((r.cho_nick || '').toLowerCase() === lower && r.cho_id && r.cho_id !== uid) ||
        ((r.han_nick || '').toLowerCase() === lower && r.han_id && r.han_id !== uid));
      return taken ? { status: 'taken', msg: '이미 사용 중인 닉네임입니다' } : { status: 'ok', msg: '사용 가능한 닉네임입니다' };
    } catch (e2) {
      return { status: 'error', msg: '중복 확인에 실패했어요. 잠시 후 다시 시도해 주세요' };
    }
  }
}

/** 서버(janggi_nicknames)에 닉네임 등록. 이미 내 토큰이 선점한 닉네임이면 통과 */
async function registerNicknameOnServer(name) {
  const uid = getUid();
  try {
    await registerNickname(name, uid);
    return { ok: true };
  } catch (e) {
    if (e && (e.status === 409 || /duplicate|unique/i.test(e.message || ''))) {
      try {
        const row = await findNickname(name);
        if (row && row.user_token === uid) return { ok: true, mine: true };
      } catch { /* ignore */ }
      return { ok: false, reason: 'taken' };
    }
    return { ok: false, reason: 'error' };
  }
}

/** 홈 프로필 카드의 닉네임 영역을 상태에 맞게 갱신 (잠금 배지 ↔ 입력/중복확인/확정) */
function updateNickUI() {
  const p = S.profile;
  const locked = isNickLocked();
  const editWrap = $('nick-edit-wrap'), lockedWrap = $('nick-locked-wrap'), input = $('nickname-input');
  if (!editWrap || !lockedWrap || !input) return;
  editWrap.classList.toggle('hidden', locked);
  lockedWrap.classList.toggle('hidden', !locked);
  input.readOnly = locked; input.disabled = locked;
  if (locked) $('nick-locked-name').textContent = p.nickname;
  const cur = normalizeNick(locked ? p.nickname : input.value);
  const checked = !locked && S.nick && S.nick.for === cur && (S.nick.status === 'ok' || S.nick.status === 'mine');
  $('btn-nick-check').classList.toggle('hidden', checked);
  $('btn-nick-confirm').classList.toggle('hidden', !checked);
  $('btn-nick-check').disabled = !!(S.nick && S.nick.status === 'checking' && S.nick.for === cur);
  if (locked) setNickMsg(`🔒 확정 · 변경은 변경권(₩${NICK_CHANGE_PRICE.toLocaleString()})`, 'lock');
  else if (S.nick && S.nick.for === cur && S.nick.status !== 'checking') {
    if (S.nick.status === 'ok') setNickMsg('사용 가능한 닉네임입니다', 'ok');
    else if (S.nick.status === 'mine') setNickMsg('본인이 이미 등록한 닉네임입니다', 'ok');
    else if (S.nick.status === 'taken') setNickMsg('이미 사용 중인 닉네임입니다', 'bad');
    else setNickMsg(S.nick.msg || '중복 확인에 실패했어요. 다시 시도해 주세요', 'bad');
  } else if (cur) setNickMsg('중복 확인을 누르고 확정해 주세요 (확정 후 변경 불가)', 'hint');
  else setNickMsg('닉네임을 정하고 확정하세요 · 한 번 정하면 변경 불가', 'hint');
}

function focusNickCard() {
  const card = $('home-profile-card'), input = $('nickname-input');
  try { card && card.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ignore */ }
  try { input && !input.disabled && input.focus(); } catch { /* ignore */ }
}

async function doNickCheck() {
  if (isNickLocked()) return;
  const name = normalizeNick($('nickname-input').value);
  S.profile.nickname = name; saveProfile(S.profile);
  const err = nickRuleError(name);
  if (err) { S.nick = { for: name, status: 'invalid', msg: err }; updateNickUI(); return; }
  S.nick = { for: name, status: 'checking' };
  setNickMsg('중복 확인 중…', 'hint');
  $('btn-nick-check').disabled = true;
  const r = await checkNicknameAvailability(name);
  if (isNickLocked()) return;
  if (normalizeNick($('nickname-input').value) !== name) { updateNickUI(); return; }
  S.nick = { for: name, status: r.status, msg: r.msg };
  updateNickUI();
  if (r.status === 'taken') toast('이미 사용 중인 닉네임입니다');
  else if (r.status === 'error') toast(r.msg);
}

/** 확정 확인 모달 — 한 번 정한 닉네임은 변경할 수 없다는 안내 + 최종 확인 */
function openNickConfirmModal(name) {
  openModal(`<div class="modal-card" id="modal-nick-confirm">
    <h3 class="modal-title">🔒 닉네임 확정</h3>
    <p class="modal-sub">‘<b>${esc(name)}</b>’(으)로 닉네임을 확정합니다.</p>
    <div class="nick-warn">⚠️ 한 번 정한 닉네임은 변경할 수 없습니다.<br><span>바꾸려면 상점의 닉네임 변경권(₩${NICK_CHANGE_PRICE.toLocaleString()})이 필요해요.</span></div>
    <div class="btn-row"><button class="btn" id="ncf-cancel">취소</button><button class="btn green" id="ncf-ok">이 닉네임으로 확정</button></div>
  </div>`);
  $('ncf-cancel').onclick = () => { S.afterNickConfirm = null; closeModal(); };
  $('ncf-ok').onclick = async () => {
    const btn = $('ncf-ok'); if (!btn || btn.disabled) return;
    btn.disabled = true; btn.textContent = '확정 중…';
    const res = await registerNicknameOnServer(name);
    if (!res.ok) {
      closeModal(); S.afterNickConfirm = null;
      S.nick = { for: name, status: res.reason === 'taken' ? 'taken' : 'error' };
      updateNickUI();
      toast(res.reason === 'taken' ? '이미 사용 중인 닉네임입니다' : '닉네임 확정에 실패했어요. 잠시 후 다시 시도해 주세요');
      return;
    }
    S.profile.nickname = name; S.profile.nicknameLocked = true;
    S.profile.nicknameConfirmedAt = new Date().toISOString();
    saveProfile(S.profile);
    S.nick = { for: null, status: null };
    closeModal(); renderHome();
    toast(`닉네임 확정 완료! ‘${name}’ · 이제 변경할 수 없어요`);
    const pending = S.afterNickConfirm; S.afterNickConfirm = null;
    if (pending) pending();
  };
}

/** 온라인 대전·관전은 확정(잠금)된 닉네임이 있어야 시작. 없으면 중복 확인 → 확정을 거쳐 이어서 실행 */
async function withLockedNickname(action) {
  if (isNickLocked()) { action(); return; }
  const input = $('nickname-input');
  const name = normalizeNick((input && !input.disabled ? input.value : '') || S.profile.nickname);
  const err = nickRuleError(name);
  if (err) {
    S.nick = { for: name, status: 'invalid', msg: err }; updateNickUI();
    toast(name ? err : '먼저 닉네임을 정해 주세요');
    focusNickCard(); return;
  }
  if (!(S.nick && S.nick.for === name && (S.nick.status === 'ok' || S.nick.status === 'mine'))) {
    setNickMsg('중복 확인 중…', 'hint');
    const r = await checkNicknameAvailability(name);
    S.nick = { for: name, status: r.status, msg: r.msg };
    updateNickUI();
    if (r.status === 'taken' || r.status === 'error') {
      toast(r.status === 'taken' ? '이미 사용 중인 닉네임입니다. 다른 닉네임을 정해 주세요' : r.msg);
      focusNickCard(); return;
    }
  }
  S.afterNickConfirm = action;
  openNickConfirmModal(name);
}

// ── 닉네임 변경권(₩4,900, 1회용) ───────────────────────────────
function openNickChangeNeedModal() {
  const tickets = getNickTickets();
  openModal(`<div class="modal-card" id="modal-nick-ticket">
    <button class="modal-close" id="nct-close">✕</button>
    <h3 class="modal-title">🔒 닉네임 변경</h3>
    <p class="modal-sub">한 번 정한 닉네임은 변경할 수 없어요.</p>
    <div class="nick-warn">닉네임을 바꾸려면 <b>닉네임 변경권(₩${NICK_CHANGE_PRICE.toLocaleString()})</b>이 필요합니다.<br><span>보유 변경권: ${tickets}개</span></div>
    <div class="btn-row"><button class="btn" id="nct-cancel">닫기</button><button class="btn primary" id="nct-shop">🛍 상점 열기</button></div>
  </div>`);
  $('nct-close').onclick = closeModal; $('nct-cancel').onclick = closeModal;
  $('nct-shop').onclick = () => { closeModal(); openShopModal(); };
}

function openNickChangeModal() {
  if (!isNickLocked()) return;
  const tickets = getNickTickets();
  if (tickets <= 0) { openNickChangeNeedModal(); return; }
  openModal(`<div class="modal-card" id="modal-nick-change">
    <button class="modal-close" id="ncg-close">✕</button>
    <h3 class="modal-title">✏️ 닉네임 변경</h3>
    <p class="modal-sub">현재 <b>${esc(S.profile.nickname)}</b> 🔒 · 보유 변경권 <b>${tickets}개</b> (변경 확정 시 1개 사용)</p>
    <div class="cv-field"><label>새 닉네임 <span>한글·영문·숫자 2~12자</span></label><input id="nick-change-input" maxlength="12" placeholder="새 닉네임 입력" autocomplete="off" /></div>
    <div class="nick-msg" id="nick-change-msg"></div>
    <div class="btn-row">
      <button class="btn" id="btn-nick-change-check">중복 확인</button>
      <button class="btn green hidden" id="btn-nick-change-confirm">변경 확정</button>
    </div>
    <p class="cv-lock-note">⚠️ 변경 확정 시 변경권 1개가 차감되고 새 닉네임으로 다시 잠깁니다. 이전 닉네임은 다시 쓸 수 없어요.</p>
  </div>`);
  const input = $('nick-change-input'), msgEl = $('nick-change-msg');
  let st = { for: null, status: null, msg: '' };
  const setMsg = (t, k = '') => { msgEl.textContent = t || ''; msgEl.className = 'nick-msg' + (k ? ' ' + k : ''); };
  const ui = () => {
    const cur = normalizeNick(input.value);
    const ok = !!cur && st.for === cur && (st.status === 'ok' || st.status === 'mine');
    $('btn-nick-change-check').classList.toggle('hidden', ok);
    $('btn-nick-change-confirm').classList.toggle('hidden', !ok);
    if (st.for === cur && st.status === 'ok') setMsg('사용 가능한 닉네임입니다', 'ok');
    else if (st.for === cur && st.status === 'mine') setMsg('본인이 이미 등록한 닉네임입니다', 'ok');
    else if (st.for === cur && st.status === 'taken') setMsg('이미 사용 중인 닉네임입니다', 'bad');
    else if (st.for === cur && st.status === 'error') setMsg(st.msg || '중복 확인에 실패했어요. 다시 시도해 주세요', 'bad');
    else if (st.for === cur && st.status === 'invalid') setMsg(st.msg || '닉네임 규칙을 확인해 주세요', 'bad');
    else if (cur) setMsg('중복 확인을 누르면 사용 가능 여부를 알려드려요', 'hint');
    else setMsg('새 닉네임을 입력해 주세요', 'hint');
  };
  input.addEventListener('input', () => { st = { for: null, status: null, msg: '' }; ui(); });
  $('ncg-close').onclick = closeModal;
  $('btn-nick-change-check').onclick = async () => {
    const name = normalizeNick(input.value);
    const err = nickRuleError(name);
    if (err) { st = { for: name, status: 'invalid', msg: err }; ui(); return; }
    if (name.toLowerCase() === normalizeNick(S.profile.nickname).toLowerCase()) { st = { for: name, status: 'invalid', msg: '지금 쓰는 닉네임이에요. 다른 닉네임을 입력해 주세요' }; ui(); return; }
    setMsg('중복 확인 중…', 'hint');
    $('btn-nick-change-check').disabled = true;
    const r = await checkNicknameAvailability(name);
    $('btn-nick-change-check').disabled = false;
    if (!$('modal-nick-change')) return;
    st = { for: name, status: r.status, msg: r.msg };
    ui();
  };
  $('btn-nick-change-confirm').onclick = () => {
    const name = normalizeNick(input.value);
    if (name && st.for === name && (st.status === 'ok' || st.status === 'mine')) openNickChangeConfirmModal(name);
  };
  ui();
}

function openNickChangeConfirmModal(name) {
  openModal(`<div class="modal-card" id="modal-nick-change-ok">
    <h3 class="modal-title">🔒 닉네임 변경 확정</h3>
    <div class="nick-warn">닉네임 변경권 <b>1개</b>를 사용해<br>‘<b>${esc(name)}</b>’(으)로 변경합니다.<br><span>변경 후에는 다시 변경할 수 없습니다.</span></div>
    <div class="btn-row"><button class="btn" id="nco-cancel">취소</button><button class="btn green" id="nco-ok">변경 확정</button></div>
  </div>`);
  $('nco-cancel').onclick = () => openNickChangeModal();
  $('nco-ok').onclick = async () => {
    const btn = $('nco-ok'); if (!btn || btn.disabled) return;
    if (getNickTickets() <= 0) { toast('닉네임 변경권이 필요합니다'); openNickChangeNeedModal(); return; }
    btn.disabled = true; btn.textContent = '변경 중…';
    const res = await registerNicknameOnServer(name);
    if (!res.ok) {
      toast(res.reason === 'taken' ? '이미 사용 중인 닉네임입니다' : '닉네임 변경에 실패했어요. 잠시 후 다시 시도해 주세요');
      openNickChangeModal(); return;
    }
    setNickTickets(getNickTickets() - 1); // 서버 등록 성공 후에만 변경권 1개 차감
    S.profile.nickname = name; S.profile.nicknameLocked = true;
    S.profile.nicknameChangedAt = new Date().toISOString();
    saveProfile(S.profile);
    closeModal(); renderHome();
    toast(`닉네임을 ‘${name}’(으)로 변경했어요 · 변경권 ${getNickTickets()}개 남음`);
  };
}

// ══════════════════════════ 모달 ══════════════════════════
function openModal(html, { dismissible = true } = {}) {
  const root = $('modal-root');
  root.innerHTML = html;
  root.classList.remove('hidden');
  root.onclick = (e) => { if (e.target === root && dismissible) closeModal(); };
}
function closeModal() {
  const root = $('modal-root');
  root.classList.add('hidden'); root.innerHTML = ''; root.onclick = null;
}

// ── 🎬 유료 히든 승리 세레모니 재생 · 미리보기 ──────────────────────
/**
 * 승리 세레모니 재생 래퍼.
 *  · preview: true → 잠긴 캐릭터 모달 위에서 구경용으로만 재생. 실제 경기 결과·급수·별·코인·결과 모달은 건드리지 않고,
 *    끝나거나 탭하면 오버레이만 닫혀 원래 모달로 복귀한다.
 */
function playVictoryCeremony(char, kind = 'normal', opts = {}) {
  const c = (char && char.id) ? char : characterById(char);
  if (!c) return null;
  const k = kind === 'mate' ? 'mate' : 'normal';
  const preview = !!opts.preview;
  // preview일 때는 onDone을 넘기지 않는다 — 결과 모달·게임 상태를 여는 콜백이 묶여 있어도 절대 열리지 않고 오버레이만 닫힌다
  const onDone = (!preview && typeof opts.onDone === 'function') ? opts.onDone : undefined;
  return showVictoryCeremony({ char: c, kind: k, preview, onDone });
}

/** 캐릭터 목소리 즉시 재생 — 버튼 클릭(사용자 제스처) 안에서 호출해 세레모니와 음성을 동시에 시작한다. */
function playCharVoice(char, kind = 'check') {
  try {
    const c = (char && char.id) ? char : characterById(char);
    if (!c) return null;
    return playCharacterVoice(c.id, kind); // noTts 캐릭터(흑염 사무라이·외계 장기왕)도 MP3만 재생, TTS 대체 없음
  } catch { return null; }
}

/**
 * 🎬 미리보기 버튼 클릭 처리 — 무료 5종은 제외(유료 히든 전용 특권).
 *  같은 클릭 핸들러 안에서 오디오 잠금 해제 → 캐릭터 음성(외통수=mate MP3 / 일반 승리=장군 MP3) 즉시 재생 →
 *  세레모니를 바로 시작해 모바일에서도 음성과 세레모니가 100% 동시에 나오게 한다.
 */
function previewCeremony(char, kind = 'normal') {
  const c = (char && char.id) ? char : characterById(char);
  if (!c || !c.hidden) return null;
  const k = kind === 'mate' ? 'mate' : 'normal';
  try { if (typeof Audio.unlockAudio === 'function') Audio.unlockAudio(); } catch { /* ignore */ }
  playCharVoice(c, k === 'mate' ? 'mate' : 'check');
  return playVictoryCeremony(c, k, { preview: true });
}

/** 유료 히든 카드용 세레모니 미리보기 버튼 HTML — 무료 5종에는 표시하지 않는다 */
function cerPreviewBtnsHTML(c) {
  if (!c || !c.hidden) return '';
  return `<div class="cer-preview-box" data-cer-preview-for="${c.id}">
      <div class="cer-preview-cap">🎬 승리 세레모니 미리보기<small>누르면 목소리와 함께 바로 재생 · 경기 결과·급수·별·엽전은 그대로</small></div>
      <div class="cer-preview-btns">
        <button class="cer-pv-btn normal" type="button" data-cer-kind="normal" aria-label="${esc(c.name)} 일반 승리 세레모니 미리보기">🎬 일반 승리</button>
        <button class="cer-pv-btn mate" type="button" data-cer-kind="mate" aria-label="${esc(c.name)} 외통수 세레모니 미리보기">💥 외통수</button>
      </div>
    </div>`;
}

/** 선택 모달 카드 안 미니 미리보기 버튼(무료 5종은 없음) */
function cerPreviewChipsHTML(c) {
  if (!c || !c.hidden) return '';
  return `<span class="card-cer-row">
        <span class="card-cer-btn normal" data-cer-kind="normal" role="button" aria-label="${esc(c.name)} 일반 승리 세레모니 미리보기" title="🎬 일반 승리 세레모니 미리보기">🎬 일반 승리</span>
        <span class="card-cer-btn mate" data-cer-kind="mate" role="button" aria-label="${esc(c.name)} 외통수 세레모니 미리보기" title="💥 외통수 세레모니 미리보기">💥 외통수</span>
      </span>`;
}

// ── 히든 캐릭터 모달 ───────────────────────────────────────────
function openCharModal(c) {
  const topPane = `<div class="char-modal-top">
      <div class="avatar-frame glow">${avatarImg(c.id)}</div>
      <div class="char-modal-name" id="mc-name">${esc(c.name)}</div>
      <div class="char-modal-meta"><span class="char-modal-price">🔒 ₩${c.price.toLocaleString()}</span><span class="char-modal-badge">히든 캐릭터</span></div>
      <div class="char-modal-desc">${esc(c.desc)} · 🔊 버튼으로 실제 목소리를 먼저 들어 보세요</div>
    </div>`;
  openModal(`<div class="modal-card" id="modal-char">
    <button class="modal-close" id="mc-close">✕</button>
    ${topPane}
    <div class="char-voice-bubble hidden" id="mc-voice-bubble"><span class="cvb-mic">🔊</span><span id="mc-preview-text"></span></div>
    <div class="offer-list">
      <button class="offer-btn preview" id="mc-preview"><span>🔊 장군 대사 미리 듣기</span><small>눌러서 이 캐릭터의 실제 목소리(장군 대사)를 바로 들어 보세요!</small></button>
      ${cerPreviewBtnsHTML(c)}
      <button class="offer-btn ad" id="mc-trial">📺 광고 보고 1판 무료 체험<small>지금 바로 1판을 이 캐릭터로 두어 보세요! (인게임 프로필에 원본 모습 표시)</small></button>
      <button class="offer-btn" id="mc-buy">₩${c.price.toLocaleString()} 해금 (Google Play 연동 예정)<small>한 번 해금하면 영구 사용 · 실제 결제는 Google Play 인앱결제 연동 예정</small></button>
      <button class="offer-btn pack" id="mc-pack">히든 14종 중 5종 팩 ₩${HIDDEN_PACK_PRICE.toLocaleString()}<small>활력 이모 · 탑골 신선 · 포장마차 총각 · 동네 냥이 · 전설의 9단 5종 해금</small></button>
      <button class="offer-btn pack" id="mc-pack-all">전체 히든 14종 팩 ₩${HIDDEN_ALL_PACK_PRICE.toLocaleString()}<small>히든 14종 전부 해금 · 개별 구매(₩${HIDDEN_CHARACTERS.reduce((s, c) => s + c.price, 0).toLocaleString()})보다 훨씬 유리</small></button>
    </div>
    <p class="modal-sub" style="margin:10px 0 0">상표권 걱정 없는 오리지널 캐릭터입니다.</p>
  </div>`);
  $('mc-close').onclick = closeModal;
  $('mc-preview').onclick = () => {
    const res = previewCharacterVoice(c.id, 'check');
    const bubble = $('mc-voice-bubble'), txt = $('mc-preview-text');
    if (txt) txt.textContent = `“${res.text}”`;
    if (bubble) bubble.classList.remove('hidden');
    if (res.muted) toast('🔇 소리가 꺼져 있어요 — 소리를 켜면 목소리를 들을 수 있어요');
  };
  // 🎬 미리보기 버튼: 이 클릭 핸들러 안에서 음성 재생 + 세레모니를 동시에 시작(끝나거나 탭하면 원래 이 모달로 복귀)
  $('modal-char').querySelectorAll('.cer-pv-btn').forEach((btn) => {
    btn.onclick = (e) => {
      if (e) { e.preventDefault(); e.stopPropagation(); }
      previewCeremony(c, btn.dataset.cerKind);
    };
  });
  $('mc-trial').onclick = () => {
    const __startTrial = () => {
      closeModal();
      S.trialAvatar = c.id;
      toast(`광고 시청 완료! ${c.name} 1판 무료 체험을 시작합니다`);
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
  };
  $('mc-buy').onclick = () => { if (__nativeBuy(`hidden:${c.id}`, c.name)) return; toast('Google Play 결제는 연동 예정이에요! 지금은 소리 미리 듣기·광고 1판 무료 체험으로 만나보세요'); };
  $('mc-pack').onclick = () => { if (__nativeBuy('hiddenpack', '히든 5종 팩')) return; toast(`히든 14종 중 5종 팩 ₩${HIDDEN_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`); };
  $('mc-pack-all').onclick = () => { if (__nativeBuy('hiddenallpack', '전체 히든 14종 팩')) return; toast(`전체 히든 14종 팩 ₩${HIDDEN_ALL_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`); };
}

// ── 캐릭터 19종 선택 모달 (무료 5 + 히든 14 · 역동적 HD 일러스트) ────
function openCharSelectModal() {
  const cards = CHARACTERS.map((c) => {
    const unlocked = isUnlocked(c.id);
    const selected = S.profile.avatar === c.id;
    const locked = c.hidden && !unlocked;
    if (locked) {
      return `<button class="pick-card locked premium${c.price >= 4900 ? ' card-ssr-gold' : ''}" data-char="${c.id}" data-locked="1">
        <span class="lock-tag">🔒 ₩${c.price.toLocaleString()}</span>
        <span class="card-preview" data-preview="${c.id}" role="button" aria-label="${esc(c.name)} 대사 미리 듣기" title="대사 미리 듣기">🔊</span>
        <div class="avatar-wrap"><div class="avatar-frame">${avatarImg(c.id)}</div></div>
        <div class="pick-name">${esc(c.name)}</div><div class="pick-desc">🔊 대사 미리 듣기</div>
        ${cerPreviewChipsHTML(c)}
      </button>`;
    }
    return `<button class="pick-card ${selected ? 'selected' : ''} ${c.hidden ? 'premium' : ''}${c.price >= 4900 ? ' card-ssr-gold' : ''}" data-char="${c.id}">
      ${c.hidden ? '<span class="lock-tag owned">히든</span>' : (selected ? '<span class="lock-tag sel">선택됨</span>' : '')}
      <div class="avatar-frame ${c.hidden ? 'aura' : ''}">${avatarImg(c.id)}</div>
      <div class="pick-name">${esc(c.name)}</div><div class="pick-desc">${esc(c.desc)}</div>
      ${cerPreviewChipsHTML(c)}
    </button>`;
  }).join('');
  openModal(`<div class="modal-card char-pick-card" id="modal-char-select">
    <button class="modal-close" id="mcs-close">✕</button>
    <h3 class="modal-title">🎭 캐릭터 19종</h3>
    <p class="modal-sub">무료 5종 + 히든 14종 · 마음에 드는 캐릭터를 골라 대국에 나서 보세요 · 🔒 잠긴 히든은 🔊로 대사를 먼저 들어 보고 🎬 일반 승리 / 💥 외통수로 세레모니를 미리 볼 수 있어요</p>
    <div class="pick-grid">${cards}</div>
  </div>`);
  $('mcs-close').onclick = closeModal;
  $('modal-char-select').querySelectorAll('.pick-card').forEach((el) => {
    el.addEventListener('click', (e) => {
      const cere = e.target.closest && e.target.closest('.card-cer-btn');
      if (cere) {
        e.stopPropagation(); e.preventDefault();
        previewCeremony(characterById(el.dataset.char), cere.dataset.cerKind);
        return;
      }
      const pv = e.target.closest && e.target.closest('.card-preview');
      if (pv) {
        e.stopPropagation();
        const res = previewCharacterVoice(pv.dataset.preview, 'check');
        if (res.muted) toast(`🔇 ${res.text} — 소리를 켜면 목소리를 들려드려요`);
        else toast(`🔊 ${res.text}`);
        return;
      }
      const id = el.dataset.char;
      const c = characterById(id);
      if (c.hidden && !isUnlocked(id)) { closeModal(); openCharModal(c); return; }
      S.profile.avatar = id; saveProfile(S.profile); Audio.playSelect(); renderHome(); openCharSelectModal();
    });
  });
}

// ── 상점 모달 (통일 가격표 + 🪙 엽전 교환·충전) ───────────────────
function shopOwnedText() {
  return `보유: ⭐ ${getStars()}/${STAR_MAX} · 🪙 엽전 ${getCoins()} · ${isAdFree() ? '광고 제거 ✓' : '광고 제거 ✗'} · ${isVoiceUnlocked() ? '대사권 ✓' : '대사권 ✗'} · 히든 ${HIDDEN_CHARACTERS.filter((c) => isUnlocked(c.id)).length}/${HIDDEN_CHARACTERS.length} · 스킨 ${1 + loadUnlockedSkins().length}/12 · 닉네임 변경권 ${getNickTickets()}개`;
}
function openShopModal({ focus = null } = {}) {
  const products = [
    { key: 'adfree', name: '광고 제거 단품', price: 5900, desc: '영구 · 전면 광고 없이 대국' },
    { key: 'vip', name: '탑골 VIP 팩', price: 9900, desc: '광고 제거 + 히든 캐릭터 1종 선택권 + 커스텀 도발 대사권' },
    { key: 'hiddenpack', name: '히든 14종 중 5종 팩', price: HIDDEN_PACK_PRICE, desc: '활력 이모 · 탑골 신선 · 포장마차 총각 · 동네 냥이 · 전설의 9단' },
    { key: 'hiddenallpack', name: '전체 히든 14종 팩', price: HIDDEN_ALL_PACK_PRICE, desc: '히든 14종 전부 해금 (관우 · 탑골 레드 · 조선 암행어사 · 구미호 누님 · 외계 장기왕 · 탑골 핑크 · 탑골 옐로우 · 제갈량 · 흑염 사무라이 포함)' },
    { key: 'voice', name: '커스텀 도발 대사권', price: 1500, desc: '장군·멍군·외통수 대사를 직접 만들기 (영구)' },
    { key: 'nickticket', name: '닉네임 변경권', price: NICK_CHANGE_PRICE, desc: '1회용 · 확정한 닉네임을 1번 바꿀 수 있어요 (중복 확인 후 교체)' },
    { key: 'hunsu5', name: '훈수 5회', price: 1100, desc: '관전 중 대국자에게 훈수 보내기 5회 (3분 쿨타임)' },
    { key: 'hunsu25', name: '훈수 25회', price: 3900, desc: '관전 훈수 25회 충전 · 더 넉넉하게' },
  ];
  const coins = getCoins();
  openModal(`<div class="modal-card" id="modal-shop">
    <button class="modal-close" id="ms-close">✕</button>
    <h3 class="modal-title">🛍 탑골 상점</h3>
    <p class="modal-sub">실제 결제는 Google Play 인앱결제 연동 예정입니다.</p>
    <div class="offer-list">
      ${products.map((p) => `<button class="offer-btn ${p.key === 'vip' || p.key === 'hiddenpack' || p.key === 'hiddenallpack' ? 'pack' : ''}" data-p="${p.key}"><span>${p.name} · ₩${p.price.toLocaleString()}</span><small>${esc(p.desc)}</small></button>`).join('')}
      ${HIDDEN_CHARACTERS.map((c) => `<button class="offer-btn" data-p="hidden:${c.id}" data-cid="${c.id}"><span>${esc(c.name)} · ₩${c.price.toLocaleString()}</span><small>히든 캐릭터 개별 해금</small></button>`).join('')}
      <button class="offer-btn pack" data-p="skinpack"><span>유료 11종 올인원 스킨 팩 · ₩${SKIN_PACK_PRICE.toLocaleString()}</span><small>장기알 스킨 11종 전부 해금 (개별 구매 합계 ₩25,400)</small></button>
    </div>

    <!-- 🪙 엽전 상점 (1엽전 = ₩300) -->
    <div class="coin-shop" id="shop-coins">
      <div class="coin-head"><b>🪙 엽전 상점</b><span>1엽전 = ₩${COIN_KRW.toLocaleString()} · 보유 <b id="shop-coin-balance">${coins}</b>엽전</span></div>
      <div class="coin-exchange">
        <button class="coin-btn" id="coin-to-star">🪙 1엽전 → ⭐ 별 1개</button>
        <button class="coin-btn" id="coin-to-hunsu">🪙 1엽전 → 🗣️ 훈수 1회</button>
      </div>
      <div class="coin-packs">
        ${COIN_PACKS.map((p) => `<button class="offer-btn coin-pack" data-coin="${p.coins}"><span>${p.coins}엽전 · ₩${p.price.toLocaleString()}</span><small>1엽전당 ₩${Math.round(p.price / p.coins).toLocaleString()} · Google Play 결제 연동 예정</small></button>`).join('')}
      </div>
    </div>

    <p class="modal-sub" style="margin:8px 0 0">🀄 장기알 스킨은 아래 ‘장기알 스킨’에서 미리보기·적용할 수 있어요.</p>
    <div class="btn-row"><button class="btn" id="ms-skins">🀄 장기알 스킨 보러 가기</button></div>
    <p class="modal-sub" id="shop-owned" style="margin:10px 0 0">${shopOwnedText()}</p>
    <p class="modal-sub" style="margin:6px 0 0">닉네임은 한 번 확정하면 바꿀 수 없어요. 변경권(₩${NICK_CHANGE_PRICE.toLocaleString()})을 쓰면 새 닉네임으로 1회 변경할 수 있습니다.</p>
  </div>`);
  $('ms-close').onclick = closeModal;
  $('ms-skins').onclick = () => openSkinModal();
  const syncCoinUI = () => {
    const c = getCoins();
    if ($('shop-coin-balance')) $('shop-coin-balance').textContent = String(c);
    if ($('shop-owned')) $('shop-owned').textContent = shopOwnedText();
    renderWallet();
  };
  $('coin-to-star').onclick = () => {
    if (loadStars().n >= STAR_MAX) { toast('⭐ 별이 이미 가득 찼어요'); return; }
    if (!spendCoins(1)) { toast('🪙 엽전이 부족해요 · 아래에서 엽전을 충전할 수 있어요'); return; }
    const n = addStars(1);
    Audio.playSelect(); syncCoinUI();
    toast(`🪙 1엽전 → ⭐ 별 1개 교환 완료 (⭐ ${n}/${STAR_MAX})`);
  };
  $('coin-to-hunsu').onclick = () => {
    if (!spendCoins(1)) { toast('🪙 엽전이 부족해요 · 아래에서 엽전을 충전할 수 있어요'); return; }
    setHunsuCount(getHunsuCount() + 1);
    Audio.playSelect(); syncCoinUI(); updateHunsuUI();
    toast('🪙 1엽전 → 🗣️ 훈수 1회 교환 완료');
  };
  $('modal-shop').querySelectorAll('.offer-btn').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.coin) {
      const pack = COIN_PACKS.find((p) => p.coins === parseInt(b.dataset.coin, 10)) || { coins: parseInt(b.dataset.coin, 10), price: 0 };
      if (__nativeBuy(`coin:${pack.coins}`, `엽전 ${pack.coins}개`)) return;
      toast(`🪙 엽전 ${pack.coins}개 · ₩${pack.price.toLocaleString()} · Google Play 결제 연동 예정이에요`); return;
    }
    if (b.dataset.p && b.dataset.cid) { openCharModal(characterById(b.dataset.cid)); return; }
    const __pKey = b.dataset.p || '';
    const __label = b.querySelector('span') ? b.querySelector('span').textContent : __pKey;
    if (__pKey === 'hunsu5') { if (__nativeBuy('hunsu:5', __label)) return; }
    else if (__pKey === 'hunsu25') { if (__nativeBuy('hunsu:25', __label)) return; }
    else if (__pKey === 'skinpack') { if (__nativeBuy('skinpack', __label)) return; }
    else if (__pKey === 'nickticket') { if (__nativeBuy('nickticket', __label)) return; }
    else if (__pKey === 'adfree' || __pKey === 'vip' || __pKey === 'voice' || __pKey === 'hiddenpack' || __pKey === 'hiddenallpack') { if (__nativeBuy(__pKey, __label)) return; }
    toast(`Google Play 결제는 연동 예정이에요 (${__label})`);
  }));
  if (focus === 'coins') {
    const sec = $('shop-coins');
    try { sec && sec.scrollIntoView({ block: 'center' }); } catch { /* ignore */ }
  }
}

// ── 장기알 스킨 선택 모달 (12종 · 미리보기 적용) ────────────────
function skinSampleHTML(skinId) {
  return `<div class="skin-mini">
    <div class="piece cho r" data-skin="${skinId}" style="--cell:44px"><div class="disc"><span class="ch">車</span></div></div>
  </div>
  <div class="skin-mini">
    <div class="piece han r" data-skin="${skinId}" style="--cell:44px"><div class="disc"><span class="ch">包</span></div></div>
  </div>`;
}
function openSkinModal() {
  const sel = getSelectedSkin();
  const prev = S.previewSkin;
  const cards = SKINS.map((sk) => {
    const owned = isSkinUnlocked(sk.id);
    const isSel = sel === sk.id;
    const isPrev = prev === sk.id;
    const badge = sk.id === 'wood' ? '<span class="skin-price-badge owned">무료</span>' : owned ? '<span class="skin-price-badge owned">보유</span>' : `<span class="skin-price-badge paid">₩${sk.price.toLocaleString()}</span>`;
    return `<div class="skin-card ${isSel ? 'selected' : ''} ${isPrev ? 'previewing' : ''}">
      ${badge}
      <div class="skin-samples">${skinSampleHTML(sk.id)}</div>
      <div class="skin-name">${esc(sk.name)}</div>
      <div class="skin-desc">${esc(sk.desc)}</div>
      <div class="skin-btns">
        ${owned
          ? `<button class="use ${isSel && !isPrev ? 'on' : ''}" data-act="use" data-skin="${sk.id}">${isSel ? '사용 중' : '적용'}</button>`
          : `<button class="prev ${isPrev ? 'on' : ''}" data-act="prev" data-skin="${sk.id}">${isPrev ? '미리보기 중' : '미리보기 적용'}</button><button class="buy" data-act="buy" data-skin="${sk.id}">₩${sk.price.toLocaleString()}</button>`}
      </div>
    </div>`;
  }).join('');
  const prevSkin = prev ? skinById(prev) : null;
  openModal(`<div class="modal-card" id="modal-skin">
    <button class="modal-close" id="msk-close">✕</button>
    <h3 class="modal-title">🀄 장기알 스킨 12종</h3>
    <p class="modal-sub">내 장기알(초 또는 한)에만 적용돼요 · 상대 기물은 상대 스킨, 판은 전통 비자나무 그대로</p>
    ${prevSkin ? `<div class="skin-preview-note">👀 미리보기 적용 중: <b>${esc(prevSkin.name)}</b> (다음 대국에서 내 기물에만 적용)</div>` : ''}
    <div class="skin-grid">${cards}</div>
    <div class="offer-list">
      <button class="offer-btn pack" id="msk-pack">유료 11종 올인원 스킨 팩 ₩${SKIN_PACK_PRICE.toLocaleString()}<small>유료 스킨 11종 전부 해금 · Google Play 연동 예정</small></button>
    </div>
  </div>`);
  $('msk-close').onclick = closeModal;
  $('msk-pack').onclick = () => { if (__nativeBuy('skinpack', '유료 11종 스킨 팩')) return; toast(`유료 11종 올인원 스킨 팩 ₩${SKIN_PACK_PRICE.toLocaleString()} · Google Play 결제 연동 예정이에요`); };
  $('modal-skin').querySelectorAll('.skin-btns button').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.skin, act = b.dataset.act;
    if (act === 'use') {
      setSelectedSkin(id); S.previewSkin = null; Audio.playSelect();
      toast(`${skinById(id).name} 스킨을 적용했어요`); renderHome(); openSkinModal();
    } else if (act === 'prev') {
      S.previewSkin = (S.previewSkin === id) ? null : id; Audio.playSelect();
      toast(S.previewSkin ? `${skinById(id).name} 미리보기 적용! 다음 대국에서 내 기물에만 보여요` : '미리보기를 해제했어요');
      renderHome(); openSkinModal();
    } else if (act === 'buy') {
      if (__nativeBuy(`skin:${id}`, skinById(id).name)) return;
      toast(`Google Play 결제는 연동 예정이에요 (${skinById(id).name} ₩${skinById(id).price.toLocaleString()})`);
    }
  }));
}

// ── 커스텀 도발 대사 모달 ───────────────────────────────────────
function openCustomVoiceModal() {
  const cur = getCustomLines();
  const ch = characterById(effectiveAvatar());
  const unlocked = isVoiceUnlocked();
  openModal(`<div class="modal-card" id="modal-custom">
    <button class="modal-close" id="mcv-close">✕</button>
    <h3 class="modal-title">🎤 나만의 도발 대사</h3>
    <p class="modal-sub">${unlocked ? '대사권 사용 중 · 대국에서 내 캐릭터 목소리로 재생됩니다' : '구매 전에도 적어 보고 미리 들어볼 수 있어요!'}</p>
    <div class="cv-field"><label>장군! 대사 <span id="cnt-check">0/${CUSTOM_LINE_MAX}</span></label><input id="cv-check" maxlength="${CUSTOM_LINE_MAX}" placeholder="예: 허허~ 장군일세! 잘 봐두게!" /></div>
    <div class="cv-field"><label>멍군! 대사 <span id="cnt-munggun">0/${CUSTOM_LINE_MAX}</span></label><input id="cv-munggun" maxlength="${CUSTOM_LINE_MAX}" placeholder="예: 에이~ 그 정도론 어림없네! 멍군!" /></div>
    <div class="cv-field"><label>외통수! 대사 <span id="cnt-mate">0/${CUSTOM_LINE_MAX}</span></label><input id="cv-mate" maxlength="${CUSTOM_LINE_MAX}" placeholder="예: 끝났다. 외통수다." /></div>
    <div class="cv-voice-line"><div class="avatar-frame" id="cv-avatar">${avatarImg(ch.id)}</div><div>미리 듣기 목소리: <b id="cv-voice-name">${esc(ch.name)}</b> (pitch ${ch.voice.pitch} · rate ${ch.voice.rate})<br><span id="cv-preview-text">🔊 미리 듣기를 누르면 이 목소리로 바로 들려드려요</span></div></div>
    <div class="cv-error" id="cv-error"></div>
    <div class="btn-row">
      <button class="btn" id="cv-preview">🔊 미리 듣기</button>
      <button class="btn green" id="cv-save">저장</button>
    </div>
    <div class="offer-list">
      <button class="offer-btn" id="cv-buy">₩1,500 구매하기 (Google Play 연동 예정)<small>커스텀 도발 대사권 · 영구 해금 · 욕설·비하 표현은 사용할 수 없어요</small></button>
      <button class="offer-btn pack" id="cv-vip">탑골 VIP 팩 ₩9,900<small>광고 제거 + 히든 캐릭터 1종 선택권 + 커스텀 도발 대사권 올인원</small></button>
    </div>
    ${unlocked ? '' : `<p class="cv-lock-note">저장한 대사는 대사권 해금(₩1,500) 후 실제 대국에서 재생됩니다.</p>`}
  </div>`);
  const inputs = { check: $('cv-check'), munggun: $('cv-munggun'), mate: $('cv-mate') };
  inputs.check.value = cur.check; inputs.munggun.value = cur.munggun; inputs.mate.value = cur.mate;
  const updateCounts = () => { for (const k of Object.keys(inputs)) $('cnt-' + k).textContent = `${inputs[k].value.length}/${CUSTOM_LINE_MAX}`; };
  Object.values(inputs).forEach((el) => el.addEventListener('input', updateCounts));
  updateCounts();

  const readLines = () => ({ check: inputs.check.value.trim(), munggun: inputs.munggun.value.trim(), mate: inputs.mate.value.trim() });
  const validate = (lines) => {
    for (const k of ['check', 'munggun', 'mate']) if (lines[k] && hasProfanity(lines[k])) return false;
    return true;
  };
  const setErr = (msg) => { $('cv-error').textContent = msg || ''; };

  $('mcv-close').onclick = closeModal;
  $('cv-preview').onclick = () => {
    const lines = readLines();
    if (!validate(lines)) { setErr('욕설·비하 표현은 대사에 넣을 수 없습니다'); return; }
    setErr('');
    const c = characterById(effectiveAvatar());
    const list = [lines.check, lines.munggun, lines.mate].filter(Boolean);
    if (!list.length) { setErr('먼저 대사를 적어 주세요'); return; }
    $('cv-preview-text').textContent = `🔊 ${c.name}의 목소리로 미리 듣는 중: “${list[0]}”`;
    if (Audio.isMuted()) { toast('🔇 소리가 꺼져 있어 화면에만 표시했어요'); }
    list.forEach((t, i) => setTimeout(() => {
      if ($('modal-custom')) { $('cv-preview-text').textContent = `🔊 ${c.name}: “${t}”`; speakCustom(t, c.voice.pitch, c.voice.rate); }
    }, i * 1000));
  };
  $('cv-save').onclick = () => {
    const lines = readLines();
    if (!validate(lines)) { setErr('욕설·비하 표현은 대사에 넣을 수 없습니다'); return; }
    setErr('');
    saveCustomLines(lines);
    toast(isVoiceUnlocked() ? '내 대사를 저장했어요! 이제 대국에서 들려요' : '저장했어요 · 대사권(₩1,500) 해금 후 대국에서 재생됩니다');
    closeModal(); renderHome();
  };
  $('cv-buy').onclick = () => { if (__nativeBuy('voice', '커스텀 도발 대사권')) return; toast('Google Play 결제는 연동 예정이에요! (커스텀 도발 대사권 ₩1,500)'); };
  $('cv-vip').onclick = () => { if (__nativeBuy('vip', '탑골 VIP 팩')) return; toast('Google Play 결제는 연동 예정이에요! (탑골 VIP 팩 ₩9,900)'); };
}

// ── 공용 확인/신고/기보 모달 ───────────────────────────────────
function openConfirm({ title, text, okText = '확인', cancelText = '취소', danger = false, onOk }) {
  openModal(`<div class="modal-card">
    <h3 class="modal-title">${esc(title)}</h3>
    <p class="modal-sub">${esc(text)}</p>
    <div class="btn-row"><button class="btn" id="cf-cancel">${esc(cancelText)}</button><button class="btn ${danger ? 'primary' : 'green'}" id="cf-ok">${esc(okText)}</button></div>
  </div>`);
  $('cf-cancel').onclick = closeModal;
  $('cf-ok').onclick = () => { closeModal(); onOk && onOk(); };
}

function openRecordModal() {
  const g = S.game; if (!g) return;
  const sc = calcScore(g.state.board);
  const list = g.moves.length
    ? g.moves.map((mv, i) => `<div class="rec-item ${mv.side}"><span class="no">${i + 1}</span><span class="side">${mv.side === 'cho' ? '楚' : '漢'}</span><span>${esc(moveNotation(mv, mv.side).replace(/^[楚漢] · /, ''))}</span></div>`).join('')
    : '<div class="empty-note">아직 둔 수가 없어요</div>';
  openModal(`<div class="modal-card">
    <button class="modal-close" id="mr-close">✕</button>
    <h3 class="modal-title">📜 기보</h3>
    <p class="modal-sub">점수: 초 ${fmt(sc.cho)}점 vs 한 ${fmt(sc.han)}점 (한 +1.5 덤) · 좌표 ${'a~i(왼쪽→오른쪽), 1~10(위→아래)'}</p>
    <div class="record-list">${list}</div>
  </div>`);
  $('mr-close').onclick = closeModal;
}

function currentReportTarget() {
  const g = S.game; if (!g) return { id: null, nick: '상대', body: '' };
  if (g.mode === 'spectate') {
    const last = [...S.chat.messages].reverse().find((m) => m.sender_id !== getUid() && (m.channel || 'players') === 'spectator');
    return last ? { id: last.sender_id, nick: last.sender_nick || '관전자', body: last.body || '' } : { id: null, nick: '관전자', body: '' };
  }
  const oppSide = other(g.mySide || 'cho');
  const opp = g.players[oppSide] || {};
  const lastOppMsg = [...S.chat.messages].reverse().find((m) => (m.kind === 'hunsu' || m.sender_side !== g.mySide));
  return { id: opp.id, nick: opp.nick || '상대', body: lastOppMsg ? lastOppMsg.body : '' };
}

function openReportModal() {
  const g = S.game; if (!g) return;
  const target = currentReportTarget();
  const reasons = ['욕설·비하', '부적절한 언급', '도배·스팸', '기타'];
  openModal(`<div class="modal-card" id="modal-report">
    <button class="modal-close" id="mrp-close">✕</button>
    <h3 class="modal-title">🚨 신고하기</h3>
    <p class="modal-sub">${esc(target.nick)} 님을 신고합니다. 운영진이 확인 후 조치합니다.</p>
    <div class="report-reasons">
      ${reasons.map((r, i) => `<label class="report-reason ${i === 0 ? 'sel' : ''}"><input type="radio" name="rp-reason" value="${esc(r)}" ${i === 0 ? 'checked' : ''} /> ${esc(r)}</label>`).join('')}
    </div>
    <input class="report-extra" id="rp-extra" maxlength="120" placeholder="추가로 알려주실 내용 (선택)" />
    <div class="btn-row"><button class="btn" id="rp-cancel">취소</button><button class="btn primary" id="rp-submit">신고하기</button></div>
  </div>`);
  $('modal-report').querySelectorAll('.report-reason').forEach((el) => el.addEventListener('click', () => {
    $('modal-report').querySelectorAll('.report-reason').forEach((x) => x.classList.remove('sel'));
    el.classList.add('sel');
  }));
  $('mrp-close').onclick = closeModal; $('rp-cancel').onclick = closeModal;
  $('rp-submit').onclick = async () => {
    const reason = ($('modal-report').querySelector('input[name="rp-reason"]:checked') || {}).value || '기타';
    const extra = $('rp-extra').value.trim();
    try {
      await sendReport({
        room_id: g.room ? g.room.id : null,
        reporter_id: getUid(),
        target_nick: target.nick,
        reason,
        message_body: extra || target.body || '',
      });
    } catch (e) { /* 전송 실패해도 접수 안내 */ }
    closeModal();
    toast('신고가 접수되었습니다');
  };
}

function confirmBlock() {
  const g = S.game; if (!g) return;
  const target = currentReportTarget();
  openConfirm({
    title: '🚫 상대 차단',
    text: `${target.nick} 님을 영구 차단할까요? 다시 매칭되지 않고, 상대의 채팅·대사·말풍선도 보이지 않습니다.`,
    okText: '차단하기', danger: true,
    onOk: () => {
      addBlocked({ id: target.id, nick: target.nick });
      S.noChat = true; updateNoChatUI(); renderChat();
      toast('차단했어요. 이 상대와는 다시 매칭되지 않아요');
    },
  });
}

// ══════════════════════════ 화면 전환 ══════════════════════════
function showScreen(name) {
  S.screen = name;
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + name));
}

function goHome() {
  stopOnlineSync(); stopWaiting(); stopTimer(); closeModal(); clearSetupPhase();
  S.game = null; S.trialAvatar = null;
  showScreen('home'); renderHome();
}

// ══════════════════════════ 보드/이펙트 ══════════════════════════
function boardSVG() {
  const svg = $('board-svg');
  const L = [];
  const line = (x1, y1, x2, y2, w = 4.6, op = 0.9) => L.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2e1808" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round"/>`);
  // 바깥 테두리 (이중)
  L.push('<rect x="14" y="14" width="872" height="972" rx="16" fill="none" stroke="#2e1808" stroke-width="10"/>');
  L.push('<rect x="28" y="28" width="844" height="944" rx="9" fill="none" stroke="#4a2710" stroke-width="3.2"/>');
  // 세로줄 9개 (양 끝줄은 테두리와 겹치지 않게 안쪽)
  for (let c = 0; c < 9; c++) {
    const x = 50 + c * 100;
    if (c === 0 || c === 8) line(x, 50, x, 950, 6);
    else line(x, 50, x, 950, 4.2);
  }
  // 가로줄 10개
  for (let r = 0; r < 10; r++) {
    const y = 50 + r * 100;
    if (r === 0 || r === 9) line(50, y, 850, y, 6);
    else line(50, y, 850, y, 4.2);
  }
  // 궁성 X자 (한: y50~250 / 초: y750~950)
  for (const y0 of [50, 750]) {
    L.push(`<line x1="350" y1="${y0}" x2="550" y2="${y0 + 200}" stroke="#2e1808" stroke-width="4.2" stroke-opacity=".9"/>`);
    L.push(`<line x1="550" y1="${y0}" x2="350" y2="${y0 + 200}" stroke="#2e1808" stroke-width="4.2" stroke-opacity=".9"/>`);
  }
  // 포/졸 자리 작은 표시(장식)
  const marks = [[1, 2], [7, 2], [1, 7], [7, 7]];
  for (const [cx, cy] of marks) {
    const x = 50 + cx * 100, y = 50 + cy * 100;
    L.push(`<circle cx="${x}" cy="${y}" r="5" fill="none" stroke="#4a2710" stroke-width="2.4" opacity=".65"/>`);
  }
  svg.innerHTML = L.join('');
}

function displayXY(x, y) { return S.flipped ? [8 - x, 9 - y] : [x, y]; }
function setSquarePos(el, i) { const [x, y] = xy(i); const [dx, dy] = displayXY(x, y); el.style.setProperty('--x', dx); el.style.setProperty('--y', dy); }
function squareVars(i) { const [x, y] = xy(i); const [dx, dy] = displayXY(x, y); return { x: dx, y: dy }; }

function barIdForSide(side) {
  // flipped(내가 한)이면 bottom = han, top = cho
  const bottomSide = S.flipped ? 'han' : 'cho';
  return side === bottomSide ? 'bar-bottom' : 'bar-top';
}

const INIT_COUNT = { r: 2, c: 2, n: 2, e: 2, a: 2, p: 5 };
function capturedBy(board, side) {
  const opp = other(side);
  const cur = {};
  for (const p of board) if (p && p.s === opp) cur[p.t] = (cur[p.t] || 0) + 1;
  const out = [];
  for (const t of ['r', 'c', 'n', 'e', 'a', 'p']) {
    const lost = (INIT_COUNT[t] || 0) - (cur[t] || 0);
    for (let i = 0; i < lost; i++) out.push({ s: opp, t });
  }
  return out;
}

function renderBars() {
  const g = S.game; if (!g) return;
  const sc = calcScore(g.state.board);
  for (const side of ['cho', 'han']) {
    const el = $(barIdForSide(side));
    if (!el) continue;
    const pl = g.players[side] || {};
    const active = !g.over && g.state.turn === side;
    el.dataset.side = side;
    el.classList.toggle('active', active);
    const caps = capturedBy(g.state.board, side);
    // 잡은 기물은 슬림 1줄 프로필 바 안에 인라인으로: 최대 4개 + 나머지는 +N
    const capsHtml = caps.length
      ? caps.slice(0, 4).map((c) => `<span class="cap-piece ${c.s === 'han' ? 'han' : 'cho'}">${esc(pieceChar(c))}</span>`).join('')
        + (caps.length > 4 ? `<span class="pb-caps-more">+${caps.length - 4}</span>` : '')
      : '';
    const rankLabel = pl.rank || '18급';
    const isDan = /단$/.test(rankLabel);
    const isMe = (g.mode !== 'local') && side === g.mySide;
    const tag = g.mode === 'spectate' ? (side === 'cho' ? '초 · 관전' : '한 · 관전') : g.mode === 'local' ? (side === 'cho' ? '2P · 초' : '2P · 한') : g.mode === 'ai' ? (isMe ? '나' : 'AI') : (isMe ? '나' : '상대');
    const scoreTxt = `${side === 'cho' ? '초' : '한'} ${fmt(sc[side])}`;
    const bonus = side === 'han' ? '<small>+1.5 덤</small>' : '';
    const avatar = pl.avatar || (side === 'cho' ? 'kim_yeonggam' : 'park_halmae');
    const aura = characterById(avatar).hidden && isUnlocked(avatar);
    el.innerHTML = `
      <div class="avatar-frame ${aura ? 'aura' : ''}">${avatarImg(avatar)}</div>
      <div class="pb-main">
        <div class="pb-row1">
          <span class="pb-nick">${esc(pl.nick || '')}</span>
          <span class="rank-badge ${side === 'han' ? 'han-side' : ''} ${isDan ? 'dan' : ''}">${esc(rankLabel)}</span>
          <span class="pb-tag">${tag}</span>
          <span class="pb-caps">${capsHtml}</span>
          <span class="pb-score">${scoreTxt}${bonus}</span>
          <span class="timer-num" id="timernum-${side}">${gameTimerSec() > 0 ? gameTimerSec() + 's' : '∞'}</span>
        </div>
        <div class="timer-track"><div class="timer-fill" id="timer-${side}" style="width:100%"></div></div>
      </div>
      <div class="bubble" id="bubble-${side}">${S.bubble[side] && Date.now() < S.bubble[side].until ? esc(S.bubble[side].text) : ''}</div>`;
    if (S.bubble[side] && Date.now() < S.bubble[side].until) $('bubble-' + side).classList.add('show');
  }
  tickTimer();
}

function renderPieces() {
  const g = S.game; if (!g) return;
  const host = $('layer-pieces');
  const st = g.state;
  const parts = [];
  for (let i = 0; i < W * H; i++) {
    const p = st.board[i];
    if (!p) continue;
    const v = squareVars(i);
    const cls = ['piece', p.s, p.t];
    if (S.selected === i) cls.push('selected');
    if (S.inCheck && !g.over && p.t === 'k' && p.s === st.turn) cls.push('checking');
    if (S.landed === i) cls.push('landed');
    parts.push(`<div class="${cls.join(' ')}" data-idx="${i}" data-skin="${skinOfSide(p.s)}" style="--x:${v.x};--y:${v.y}"><div class="disc"><span class="ch">${esc(pieceChar(p))}</span></div></div>`);
  }
  host.innerHTML = parts.join('');
}

function renderMarks() {
  const g = S.game; if (!g) return;
  const host = $('layer-marks');
  const st = g.state;
  const parts = [];
  const pos = (i) => { const v = squareVars(i); return `--x:${v.x};--y:${v.y}`; };
  // 직전 수
  if (st.lastMove && !st.lastMove.pass) {
    parts.push(`<div class="mk last" style="${pos(st.lastMove.from)}"></div>`);
    parts.push(`<div class="mk last" style="${pos(st.lastMove.to)}"></div>`);
  }
  // 힌트
  if (S.hint) {
    parts.push(`<div class="mk hint-from" style="${pos(S.hint.from)}"></div>`);
    parts.push(`<div class="mk hint-to" style="${pos(S.hint.to)}"></div>`);
  }
  // 선택 기물의 이동 가능 칸
  for (const t of S.targets) {
    const occupied = !!st.board[t.to];
    parts.push(`<div class="mk ${occupied ? 'ring' : 'dot'}" style="${pos(t.to)}"></div>`);
  }
  // 클릭 히트영역 90칸
  for (let i = 0; i < W * H; i++) parts.push(`<div class="hit" data-idx="${i}" style="${pos(i)}"></div>`);
  host.innerHTML = parts.join('');
}

function renderStatus() {
  const g = S.game; if (!g) return;
  const el = $('status-line');
  if (g.mode === 'spectate') {
    const side = g.state.turn;
    el.classList.toggle('check', !g.over && S.inCheck);
    if (g.over) { el.textContent = g.winner ? `👀 대국 종료 — ${g.winner === 'cho' ? '초 楚' : '한 漢'} 승리!` : '👀 대국 종료 — 무승부!'; return; }
    el.textContent = g.room && g.room.status === 'waiting' ? '👀 상대 입장을 기다리는 방이에요' : `👀 관전 중 · ${side === 'cho' ? '초 楚' : '한 漢'} 차례${S.inCheck ? ' — 장군!' : ''}`;
    return;
  }
  if (S.setupPhase && S.setupPhase.active) {
    el.classList.remove('check');
    el.textContent = S.setupPhase.confirmed ? '포진 확정 — 상대를 기다리는 중…' : '포진 선택 중 — 대국 시작 전';
    return;
  }
  if (g.over) {
    el.classList.remove('check');
    el.textContent = g.winner ? `${g.winner === 'cho' ? '초' : '한'} 승리!` : '무승부!';
    return;
  }
  const side = g.state.turn;
  const sideName = side === 'cho' ? '초 楚' : '한 漢';
  const inCheck = S.inCheck;
  el.classList.toggle('check', inCheck);
  if (g.pending) { el.textContent = '동기화 중…'; return; }
  if (inCheck) {
    el.textContent = `장군! ${sideName} ${g.mode === 'local' ? '' : (side === g.mySide ? '내 ' : '상대 ')}궁이 위험해요 — 멍군하세요!`;
  } else {
    let whose = '';
    if (g.mode === 'ai' || g.mode === 'bot' || g.mode === 'online') whose = side === g.mySide ? '(내 차례)' : '(상대 차례)';
    el.textContent = `${sideName} 차례 ${whose}`;
  }
}

function renderToolbar() {
  const g = S.game; if (!g) return;
  const online = g.mode === 'online' || g.mode === 'bot' || g.mode === 'spectate';
  const spec = g.mode === 'spectate';
  $('tool-undo').disabled = online || !!g.over;
  $('tool-pass').disabled = !!g.over || spec;
  $('tool-hint').disabled = !!g.over || spec;
  $('tool-resign').disabled = !!g.over || spec;
  $('tool-mute').textContent = Audio.isMuted() ? '🔇 음소거' : '🔊 소리';
}

function renderAll() {
  const g = S.game; if (!g) return;
  S.inCheck = !g.over && isKingInCheck(g.state.board, g.state.turn);
  renderBars(); renderPieces(); renderMarks(); renderStatus(); renderToolbar();
  updateNoChatUI();
}

// ── 이펙트 ─────────────────────────────────────────────────────
function spawnRing(i, theme = null, delay = 0, colorOverride = null, size = '') {
  if (i < 0) return;
  const th = theme || skinById('wood').fx;
  const el = document.createElement('div');
  el.className = 'ring-wave ' + (th.shape === 'square' ? 'square' : 'round') + (size ? ' ' + size : ''); setSquarePos(el, i);
  el.style.borderColor = colorOverride || th.ring;
  el.style.boxShadow = `0 0 14px ${colorOverride ? colorOverride : th.glow}`;
  el.style.animationDelay = delay + 'ms';
  $('particles').appendChild(el);
  setTimeout(() => el.remove(), 1300 + delay);
}
function spawnParticles(i, colors, count = 14, spread = 95) {
  const host = $('particles');
  if (i < 0) return;
  const v = squareVars(i);
  for (let k = 0; k < count; k++) {
    const el = document.createElement('div');
    el.className = 'particle';
    el.style.setProperty('--x', v.x); el.style.setProperty('--y', v.y);
    const ang = Math.random() * Math.PI * 2, dist = spread * (0.35 + Math.random() * 0.8);
    el.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
    el.style.setProperty('--dy', (Math.sin(ang) * dist).toFixed(1) + 'px');
    const sz = (4 + Math.random() * 7).toFixed(1) + 'px';
    el.style.width = sz; el.style.height = sz;
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    el.style.setProperty('--dur', (0.5 + Math.random() * 0.5).toFixed(2) + 's');
    host.appendChild(el);
    setTimeout(() => el.remove(), 1300);
  }
}
function flashVignette(ms = 600, theme = null) {
  const v = $('vignette');
  const th = theme || skinById('wood').fx;
  v.style.boxShadow = th.vignette;
  v.classList.remove('show'); void v.offsetWidth; v.classList.add('show');
  clearTimeout(v._t);
  v._t = setTimeout(() => v.classList.remove('show'), ms);
}
function shakeBoard() {
  const f = $('board-frame');
  f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
  clearTimeout(S.shakeTimer);
  S.shakeTimer = setTimeout(() => f.classList.remove('shake'), 620);
}
function showStamp(text, kind = 'check', skinId = 'wood') {
  const st = $('stamp');
  const th = skinById(skinId).fx;
  st.textContent = text;
  st.className = 'stamp ' + th.stamp + (kind === 'mate' ? ' mate' : kind === 'munggun' ? ' munggun-stamp' : '');
  void st.offsetWidth;
  st.classList.add('show');
  clearTimeout(S.stampTimer);
  S.stampTimer = setTimeout(() => st.classList.remove('show'), kind === 'mate' ? 1300 : 960);
}

/** 장군!: 수를 둔 플레이어의 스킨 테마로 이펙트 (논블로킹 · 0.75~0.95초) */
function fxCheck(kingIdx, skinId = 'wood') {
  const th = skinById(skinId).fx;
  shakeBoard(); flashVignette(700, th); showStamp('장군!', 'check', skinId);
  spawnRing(kingIdx, th, 0); spawnRing(kingIdx, th, 160); spawnRing(kingIdx, th, 320);
  spawnParticles(kingIdx, th.particles, 10, 75);
  Audio.vibrate([120, 40, 180]);
  Audio.playCheck();
}
/** 외통수!: 같은 스킨 테마로 더 크고 길게(1.2초) + 강한 진동 */
function fxMate(kingIdx, skinId = 'wood') {
  const th = skinById(skinId).fx;
  shakeBoard(); flashVignette(1250, th); showStamp('외통수!', 'mate', skinId);
  spawnRing(kingIdx, th, 0); spawnRing(kingIdx, th, 130); spawnRing(kingIdx, th, 260); spawnRing(kingIdx, th, 420); spawnRing(kingIdx, th, 560);
  spawnParticles(kingIdx, th.particles, 34, 155);
  Audio.vibrate([180, 50, 180, 50, 260, 50, 220]);
  Audio.playCheckmate();
}
function fxMunggun(kingIdx, skinId = 'wood') {
  const th = skinById(skinId).fx;
  const t = $('munggun-toast');
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  spawnRing(kingIdx, th, 0, '#3a9bff');
  spawnParticles(kingIdx, th.particles, 6, 55);
  Audio.vibrate([40]);
  Audio.playMunggun();
}
function fxCapture(i, skinId = 'wood') {
  const th = skinById(skinId).fx;
  spawnRing(i, th, 0);
  spawnParticles(i, th.particles, 12, 65);
  Audio.vibrate([25]);
}

function showBubble(side, text, ms = 2500) {
  if (!text) return;
  S.bubble[side] = { text, until: Date.now() + ms };
  const b = $('bubble-' + side);
  if (b) {
    b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    clearTimeout(b._t);
    b._t = setTimeout(() => {
      b.classList.remove('show');
      if (S.bubble[side] && S.bubble[side].until <= Date.now()) delete S.bubble[side];
    }, ms);
  }
}

function showSubtitle(side, text) {
  const g = S.game; if (!g || !text) return;
  const pl = g.players[side] || {};
  const ch = characterById(pl.avatar || 'kim_yeonggam');
  const box = $('subtitle');
  $('sub-name').textContent = ch.name;
  $('sub-text').textContent = `“${text}”`;
  box.classList.remove('show'); void box.offsetWidth; box.classList.add('show');
  clearTimeout(S.subtitleTimer);
  S.subtitleTimer = setTimeout(() => box.classList.remove('show'), 2700);
}

/** 캐릭터 목소리 + 말풍선 + 자막 (소리 꺼져도 자막/말풍선은 항상 표시) */
function speakLine(side, kind) {
  const g = S.game; if (!g) return;
  const pl = g.players[side]; if (!pl) return;
  const oppSide = g.mySide ? other(g.mySide) : null;
  const isOpp = oppSide && side === oppSide;
  const hardBlocked = isOpp && isBlockedId(pl.id, pl.nick);
  const ch = characterById(pl.avatar || 'kim_yeonggam');
  if (hardBlocked) return; // 영구 차단한 상대: 대사/음성/말풍선 숨김 (기본 장군 이펙트는 별도로 계속)
  const customText = (pl.lines && pl.lines[kind]) ? pl.lines[kind] : null;
  const text = customText || ch.voice[kind] || ch.voice.check;
  if (customText) {
    // 유저 커스텀 대사 → 기존 speechSynthesis (sanitizeForTTS 적용, 음소거 시 내부에서 스킵)
    speakCustom(customText, ch.voice.pitch, ch.voice.rate);
  } else {
    // 기본 캐릭터 고정 대사 → AI 사람 목소리 MP3 (HTMLAudioElement, 실패 시에만 TTS fallback)
    playCharacterVoice(ch.id, kind);
  }
  showBubble(side, text, 2600);
  showSubtitle(side, text);
}

// ── 기물별 착수 타격감 (사운드·미세 보드 반동·파동·햅틱) ─────────────
/** 대국 시작 인사 연출 — 상대(2인 함께는 초) 캐릭터가 자기 말투로 먼저 인사한다 */
function greetAtStart() {
  const g = S.game; if (!g || g.mode === 'spectate' || g.greeted) return;
  g.greeted = true;
  const side = (g.mode === 'local') ? 'cho' : other(g.mySide || 'cho');
  const pl = (g.players && g.players[side]) || {};
  const ch = characterById(pl.avatar || (side === 'cho' ? 'kim_yeonggam' : 'park_halmae'));
  const text = (talkOf(ch.id).quick || [])[3] || '';
  if (!text) return;
  showBubble(side, text, 2800);
  showSubtitle(side, text);
}

function pieceFeel(t) { return (t === 'r' || t === 'c' || t === 'k') ? 'heavy' : (t === 'p' ? 'light' : 'mid'); }
function boardBump(kind) {
  const b = $('board'); if (!b) return;
  b.style.setProperty('--bump', kind === 'heavy' ? '1.5px' : kind === 'mid' ? '1px' : '0.5px');
  b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  clearTimeout(b._bumpT); b._bumpT = setTimeout(() => b.classList.remove('bump'), 170);
}

// ── 이벤트 효과 (착수/포획/장군/멍군/외통수) ─────────────────────
function applyMoveEffects({ prevState, state, move, mover, status }) {
  if (move.pass) { Audio.playPass(); return; }
  const prevChecked = prevState ? isKingInCheck(prevState.board, mover) : false;
  const nextSide = state.turn;
  const moverSkin = skinOfSide(mover);
  const feel = pieceFeel(move.piece && move.piece.t);
  const th = skinById(moverSkin).fx;
  Audio.playPlace(feel, !!move.capture, moverSkin); // 기물 무게 × 착수한 알 스킨(재질) 소리 (온라인도 양쪽 각자 스킨으로 재생)
  boardBump(feel);
  // 착수 파동: 무거운 기물은 넓게(2겹), 가벼운 기물은 작게
  if (feel === 'heavy') { spawnRing(move.to, th, 0, null, 'wide'); spawnRing(move.to, th, 70); }
  else if (feel === 'mid') { spawnRing(move.to, th, 0); }
  else { spawnRing(move.to, th, 0, null, 'small'); }
  if (move.capture) {
    spawnParticles(move.to, th.particles, feel === 'heavy' ? 16 : 12, 65);
    Audio.vibrate(feel === 'heavy' ? [35] : feel === 'mid' ? [24] : [14]);
  } else {
    Audio.vibrate(feel === 'heavy' ? [22] : feel === 'mid' ? [14] : [8]);
  }
  const mate = status && status.over && (status.reason === 'checkmate' || status.reason === 'king_captured');
  const check = mate || (state.lastMove && state.lastMove.check);
  if (mate) {
    const kIdx = findKing(state.board, nextSide);
    fxMate(kIdx >= 0 ? kIdx : move.to, moverSkin);
    speakLine(mover, 'mate');
  } else if (check) {
    const kIdx = findKing(state.board, nextSide);
    fxCheck(kIdx >= 0 ? kIdx : move.to, moverSkin);
    speakLine(mover, 'check');
  } else if (prevChecked) {
    fxMunggun(findKing(state.board, mover), moverSkin);
    speakLine(mover, 'munggun');
  }
}

// ══════════════════════════ 타이머 ══════════════════════════
function clearUrgentVisuals() {
  for (const side of ['cho', 'han']) {
    const f = $('timer-' + side), n = $('timernum-' + side);
    if (f) f.classList.remove('urgent', 'critical');
    if (n) n.classList.remove('urgent');
  }
  const pv = $('pulse-vignette'); if (pv) pv.classList.remove('show', 'beat');
  for (const id of ['bar-top', 'bar-bottom']) { const b = $(id); if (b) b.classList.remove('urgent-side'); }
}
function resetTimer() {
  stopTimer();
  applyGameTimer();
  S.timer.start = performance.now();
  S.timer.timeoutHandled = false;
  S.timer.lastTickAt = 0; S.timer.lastBeatAt = 0;
  S.timer.handle = setInterval(tickTimer, 200);
  tickTimer();
}
function stopTimer() {
  if (S.timer.handle) { clearInterval(S.timer.handle); S.timer.handle = null; }
  clearUrgentVisuals();
}
function tickTimer() {
  const g = S.game;
  if (!g || g.over || (S.setupPhase && S.setupPhase.active)) { clearUrgentVisuals(); return; }
  const activeSide = g.state.turn;
  const unlimited = !!S.timer.unlimited;
  const remainMs = unlimited ? Infinity : Math.max(0, S.timer.duration - (performance.now() - S.timer.start));
  const frac = unlimited ? 1 : remainMs / S.timer.duration;
  const secLeft = unlimited ? null : Math.ceil(remainMs / 1000);
  for (const side of ['cho', 'han']) {
    const el = $('timer-' + side), num = $('timernum-' + side);
    const isActive = side === activeSide;
    if (el) el.style.width = (isActive ? Math.max(0, frac) * 100 : 100) + '%';
    if (num) num.textContent = unlimited ? '∞' : `${isActive ? secLeft : Math.ceil(S.timer.duration / 1000)}s`;
    const urgent = !unlimited && isActive && secLeft <= 10;
    const critical = !unlimited && isActive && secLeft <= 5;
    if (el) { el.classList.toggle('urgent', urgent); el.classList.toggle('critical', critical); }
    if (num) num.classList.toggle('urgent', urgent);
    const bar = $(barIdForSide(side));
    if (bar) bar.classList.toggle('urgent-side', urgent);
  }
  // 30수 미만: 심장 박동 소리·붉은 효과 없이 붉은 숫자·째깍 소리만
  // 30수 이상 + 10초 이하: 심장 박동 소리 + 장기판 얇은 빨간 테두리 두근두근 펄스(전체 덮는 비네트는 없음)
  const lateGame = g.moves.length >= 30;
  const pv = $('pulse-vignette');
  const tense = lateGame && !unlimited && secLeft !== null && secLeft <= 10 && remainMs > 0;
  if (pv) { pv.classList.toggle('show', tense); if (!tense) pv.classList.remove('beat'); }

  // 임박 사운드 — 전체 음소거 시 audio 모듈이 조용히 스킵
  if (!unlimited && remainMs > 0 && secLeft <= 10) {
    const now = performance.now();
    const tickGap = secLeft <= 5 ? 500 : 1000;
    if (!S.timer.lastTickAt || now - S.timer.lastTickAt >= tickGap) {
      S.timer.lastTickAt = now; Audio.playTick(secLeft <= 5);
    }
    if (lateGame) {
      const beatGap = secLeft <= 3 ? 470 : secLeft <= 5 ? 600 : secLeft <= 7 ? 800 : 1000;
      if (!S.timer.lastBeatAt || now - S.timer.lastBeatAt >= beatGap) {
        S.timer.lastBeatAt = now; Audio.playHeartbeat(secLeft <= 5 ? 1 : 0.72);
        // 장기판 테두리 펄스를 심장 박동 간격(두근-두근)에 맞춰 재시작
        if (pv) { pv.style.setProperty('--beat-gap', (beatGap / 1000) + 's'); pv.classList.remove('beat'); void pv.offsetWidth; pv.classList.add('beat'); }
      }
    }
  }

  if (remainMs <= 0 && !S.timer.timeoutHandled && !g.pending && !g.aiThinking) {
    const canHandle = g.mode === 'online' ? activeSide === g.mySide : g.mode === 'local' ? true : activeSide === g.mySide;
    if (canHandle) { S.timer.timeoutHandled = true; handleTimeout(); }
  }
}
S.timer = { duration: 45000, sec: 45, unlimited: false, start: performance.now(), handle: null, timeoutHandled: false, lastTickAt: 0, lastBeatAt: 0 };

/** 시간 초과: 1회·2회 경고 후 자동 한수 쉼, 3회째 시간패 (장군 중이면 바로 시간패) */
function handleTimeout() {
  const g = S.game; if (!g || g.over) return;
  const side = g.state.turn;
  const t = g.state.timeouts ? { ...g.state.timeouts } : { cho: 0, han: 0 };
  t[side] = (t[side] || 0) + 1;
  g.state = { ...g.state, timeouts: t };
  const strike = t[side];
  if (strike >= 3) {
    const winner = other(side);
    toast('⏰ 3회 시간 초과 — 시간패!');
    if (g.mode === 'online' && g.room) {
      const patch = { status: 'finished', winner, end_reason: 'timeout', board_state: serializeState(g.state), updated_at: new Date().toISOString() };
      updateRoom(g.room.id, patch, { expectTurn: side, expectStatus: 'playing' }).then((row) => { if (row) g.room = row; }).catch(() => {});
    }
    finishGame(winner, 'timeout', { delay: 350 });
    return;
  }
  if (!canPass(g.state)) {
    const winner = other(side);
    toast('⏰ 시간 초과 — 장군을 받는 중이라 시간패!');
    if (g.mode === 'online' && g.room) {
      const patch = { status: 'finished', winner, end_reason: 'timeout', board_state: serializeState(g.state), updated_at: new Date().toISOString() };
      updateRoom(g.room.id, patch, { expectTurn: side, expectStatus: 'playing' }).then((row) => { if (row) g.room = row; }).catch(() => {});
    }
    finishGame(winner, 'timeout', { delay: 350 });
    return;
  }
  toast(`⏰ 시간 초과! 자동으로 한수 쉽니다 (${strike}/2)`);
  doPass(true, true);
}

// ══════════════════════════ 포진(차림) 선택 — 매칭 성사 직후 ══════════════════════════
// 홈이 아니라 매칭이 잡힌 직후·대국 시작 직전에 보드 위 다크 월넛 오버레이로 4종 차림을 고른다.
// 양쪽 확정 또는 10초 카운트다운이 끝나면 현재 선택값(기본: 기존 선택 or 마상상마)으로 자동 확정 → 즉시 첫 수 시작.
function stopSetupTicker() {
  const sp = S.setupPhase;
  if (sp) {
    if (sp.timer) { clearInterval(sp.timer); sp.timer = null; }
    if (sp.botTimer) { clearTimeout(sp.botTimer); sp.botTimer = null; }
  }
}
function clearSetupPhase() {
  stopSetupTicker();
  S.setupPhase = null;
  const host = $('setup-overlay');
  if (host) { host.classList.add('hidden'); host.innerHTML = ''; }
}

function buildSetupState(choSetup, hanSetup, gameIdHint = null) {
  const g = S.game;
  const old = (g && g.state) || {};
  const st = createInitialState(choSetup, hanSetup);
  st.gameId = old.gameId || gameIdHint || randomId();
  st.timerSec = typeof old.timerSec === 'number' ? old.timerSec : myTimerSec();
  st.timeouts = { cho: 0, han: 0 };
  return st;
}

/** 포진 선택 중 보드 미리보기 — 내 선택을 바꿀 때마다 현재 차림을 바로 보여 준다 */
function applySetupPreview() {
  const sp = S.setupPhase, g = S.game;
  if (!sp || !sp.active || !g) return;
  const myPick = SETUPS.includes(sp.pick) ? sp.pick : defaultSetupPick();
  const oppPick = SETUPS.includes(sp.oppPick) ? sp.oppPick : '마상마상';
  const choPick = sp.mySide === 'cho' ? myPick : oppPick;
  const hanPick = sp.mySide === 'cho' ? oppPick : myPick;
  g.state = buildSetupState(choPick, hanPick);
  g.moves = [];
  clearSelection(); S.hint = null; S.landed = null;
  renderAll();
}

function renderSetupOverlay() {
  const sp = S.setupPhase, g = S.game;
  const host = $('setup-overlay'); if (!host) return;
  if (!sp || !sp.active || !g) { host.classList.add('hidden'); host.innerHTML = ''; return; }
  const mySide = sp.mySide, oppSide = other(mySide);
  const me = g.players[mySide] || {};
  const opp = g.players[oppSide] || {};
  const myAvatar = me.avatar || effectiveAvatar();
  const oppAvatar = opp.avatar || (oppSide === 'cho' ? 'kim_yeonggam' : 'park_halmae');
  const modeTag = sp.mode === 'online' ? '온라인 1:1 대전' : sp.mode === 'bot' ? '빠른 매칭 성사' : sp.mode === 'ai' ? 'AI 연습전' : '2인 함께';
  const sideTxt = mySide === 'cho' ? '초 楚' : '한 漢';
  const picks = SETUP_ORDER.map((st) => {
    const meta = SETUP_META[st];
    const sel = sp.pick === st;
    return `<button class="setup-pick ${sel ? 'selected' : ''}" data-setup="${st}" id="setup-pick-${st}" ${sp.confirmed ? 'disabled' : ''}>
      <span class="sp-top"><b>${esc(meta.name)}</b>${sel ? '<em class="sp-check">✓</em>' : ''}</span>
      <span class="sp-mini">${setupMiniHTML(st)}</span>
      <span class="sp-name">${esc(st)}</span>
      <span class="sp-desc">${esc(meta.desc)}</span>
    </button>`;
  }).join('');
  const remain = Math.max(0, Math.ceil((sp.deadline - Date.now()) / 1000));
  host.innerHTML = `<div class="setup-card${remain <= 3 ? ' urgent' : ''}" id="setup-card">
    <div class="setup-head">
      <span class="setup-kicker">${esc(modeTag)}</span>
      <h3 class="setup-title">포진 선택</h3>
      <div class="setup-count"><span id="setup-count-num">${remain}</span><small>초</small></div>
    </div>
    <div class="setup-vs">
      <div class="sv-side opp">
        <div class="avatar-frame">${avatarImg(oppAvatar, { alt: '' })}</div>
        <div class="sv-info"><b class="sv-nick" id="setup-opp-nick">${esc(opp.nick || '상대')}</b><span class="sv-rank" id="setup-opp-rank">${esc(opp.rank || '18급')}</span></div>
      </div>
      <span class="sv-vs">VS</span>
      <div class="sv-side me">
        <div class="avatar-frame">${avatarImg(myAvatar, { alt: '' })}</div>
        <div class="sv-info"><b class="sv-nick" id="setup-my-nick">${esc(me.nick || '나')}</b><span class="sv-side-badge ${mySide === 'cho' ? 'cho' : 'han'}" id="setup-my-side">${sideTxt}</span></div>
      </div>
    </div>
    <div class="setup-picks" id="setup-picks">${picks}</div>
    <div class="setup-status" id="setup-status"></div>
    <button class="setup-confirm-btn" id="setup-confirm">확정 (대국 시작)</button>
  </div>`;
  host.classList.remove('hidden');
  host.querySelectorAll('.setup-pick').forEach((b) => b.addEventListener('click', () => {
    const cur = S.setupPhase;
    if (!cur || !cur.active || cur.confirmed) return;
    if (!SETUPS.includes(b.dataset.setup)) return;
    cur.pick = b.dataset.setup;
    Audio.playSelect();
    applySetupPreview();
    renderSetupOverlay();
  }));
  const btn = $('setup-confirm');
  if (btn) btn.addEventListener('click', () => { Audio.playSelect(); confirmSetup(false); });
  updateSetupStatus();
}

/** 오버레이의 상태 문구·확정 버튼만 갱신 (전체 재렌더 없이) */
function updateSetupStatus() {
  const sp = S.setupPhase, g = S.game; if (!sp || !sp.active || !g) return;
  const st = $('setup-status'), btn = $('setup-confirm'), card = $('setup-card');
  if (!st || !btn) return;
  let msg = '10초 안에 고르지 않으면 현재 선택으로 자동 시작돼요';
  let btnTxt = '확정 (대국 시작)';
  if (sp.mode === 'online') {
    if (sp.confirmed && sp.oppConfirmed) msg = '양쪽 확정 완료 — 대국을 시작합니다!';
    else if (sp.confirmed) { msg = '확정 완료 · 상대의 선택을 기다리는 중…'; btnTxt = '확정 완료'; }
    else if (sp.oppConfirmed) msg = '상대가 포진을 확정했어요!';
    else msg = '양쪽 모두 확정하거나 10초가 지나면 자동 시작!';
  } else if (sp.mode === 'bot') {
    const oppNick = (g.players[other(sp.mySide)] || {}).nick || '상대';
    msg = sp.oppConfirmed ? `${oppNick} 포진 확정 ✓` : '상대도 포진을 고르는 중… · 10초 후 자동 시작';
  } else if (sp.mode === 'local') {
    msg = '2인 함께 · 초(플레이어 1)의 포진을 골라 주세요 · 10초 후 자동 시작';
  }
  st.textContent = msg;
  btn.textContent = btnTxt;
  btn.disabled = !!sp.confirmed;
  if (card) card.classList.toggle('confirmed', !!sp.confirmed);
  for (const b of document.querySelectorAll('#setup-picks .setup-pick')) b.disabled = !!sp.confirmed;
  renderStatus();
}

function startSetupTicker() {
  const sp = S.setupPhase; if (!sp) return;
  if (sp.timer) clearInterval(sp.timer);
  sp.timer = setInterval(() => {
    const cur = S.setupPhase;
    if (!cur || cur !== sp || !cur.active) { clearInterval(sp.timer); sp.timer = null; return; }
    const remainMs = Math.max(0, cur.deadline - Date.now());
    const sec = Math.ceil(remainMs / 1000);
    const num = $('setup-count-num'); if (num) num.textContent = String(sec);
    const card = $('setup-card'); if (card) card.classList.toggle('urgent', remainMs <= 3000);
    if (remainMs <= 0) handleSetupDeadline();
  }, 100);
}

function handleSetupDeadline() {
  const sp = S.setupPhase; if (!sp || !sp.active) return;
  sp.pastDeadline = true;
  if (!sp.confirmed) { confirmSetup(true); return; }
  if (sp.mode !== 'online') return;
  // 상대가 끊겼거나 응답이 없으면 유예(1.5초) 후 상대 컬럼에 저장된 현재 선택값으로 강제 확정
  if (!sp.oppConfirmed && !sp.forced && Date.now() - sp.deadline >= 1500) {
    sp.forced = true;
    forceFinalizeOnlineSetup();
  }
}

function openSetupPhase(opts) {
  clearSetupPhase();
  const deadline = typeof opts.deadline === 'number' ? opts.deadline : Date.now() + SETUP_SECONDS * 1000;
  const sp = {
    active: true, mode: opts.mode, mySide: opts.mySide || 'cho',
    pick: SETUPS.includes(opts.pick) ? opts.pick : defaultSetupPick(),
    oppPick: SETUPS.includes(opts.oppPick) ? opts.oppPick : '마상마상',
    confirmed: false, auto: false, oppConfirmed: false,
    deadline, timer: null, botTimer: null, finalizing: false, forced: false, pastDeadline: false,
  };
  S.setupPhase = sp;
  applySetupPreview();
  renderSetupOverlay();
  startSetupTicker();
  if (opts.mode === 'bot') {
    // 봇 상대는 1~2초 뒤 자기 포진을 조용히 확정한다
    sp.botTimer = setTimeout(() => {
      if (S.setupPhase !== sp || !sp.active) return;
      sp.oppConfirmed = true; updateSetupStatus();
    }, 900 + Math.random() * 1100);
  }
}

/** 오버레이 닫고 실제 대국 시작 (타이머·첫 수 시작) */
function endSetupPhase() {
  stopSetupTicker();
  S.setupPhase = null;
  const host = $('setup-overlay');
  if (host) { host.classList.add('hidden'); host.innerHTML = ''; }
}

function finishLocalSetup() {
  const sp = S.setupPhase, g = S.game; if (!sp || !g) return;
  const myPick = SETUPS.includes(sp.pick) ? sp.pick : defaultSetupPick();
  const oppPick = SETUPS.includes(sp.oppPick) ? sp.oppPick : '마상마상';
  const choPick = sp.mySide === 'cho' ? myPick : oppPick;
  const hanPick = sp.mySide === 'cho' ? oppPick : myPick;
  S.profile.setup = myPick; saveProfile(S.profile);
  g.state = buildSetupState(choPick, hanPick);
  g.moves = []; g.history = []; g.over = false; g.winner = null; g.reason = null;
  clearSelection(); S.hint = null; S.landed = null;
  endSetupPhase();
  renderAll();
  if (g.mode !== 'spectate') resetTimer();
  if ((g.mode === 'ai' || g.mode === 'bot') && g.state.turn !== g.mySide) scheduleTurnLoop();
  greetAtStart();
}

/** 온라인: 상대가 최종 확정한 방 상태를 받아 대국 시작 */
function adoptFinalSetup(room) {
  const g = S.game, sp = S.setupPhase;
  if (!g || !sp) return;
  const bs = room.board_state || {};
  g.room = room;
  g.state = deserializeState(bs, room.turn || 'cho');
  g.moves = (room.moves || []).slice();
  g.over = room.status === 'finished';
  clearSelection(); S.hint = null; S.landed = null;
  endSetupPhase();
  renderAll();
  resetTimer();
  greetAtStart();
}

/** 조건부 PATCH + updated_at 낙관적 동시성(재시도) — 양쪽 동시 확정에도 플래그 유실 없음 */
async function patchRoomWithRetry(roomId, mutate, tries = 8) {
  for (let i = 0; i < tries; i++) {
    let cur = null;
    try { cur = await getRoomById(roomId); } catch (e) { cur = null; }
    if (!cur) return null;
    let patch = null;
    try { patch = mutate(cur); } catch (e) { patch = null; }
    if (!patch) return null;
    try {
      const row = await updateRoom(roomId, { ...patch, updated_at: new Date().toISOString() }, { expectUpdatedAt: cur.updated_at });
      if (row) return row;
    } catch (e) { /* 충돌·일시 오류 → 다시 읽고 재시도 */ }
    await new Promise((res) => setTimeout(res, 110 + Math.random() * 160));
  }
  return null;
}

/** 포진 확정 (버튼 클릭 또는 10초 자동 확정) */
async function confirmSetup(auto = false) {
  const sp = S.setupPhase, g = S.game;
  if (!sp || !sp.active || sp.confirmed) return;
  sp.confirmed = true; sp.auto = !!auto;
  S.profile.setup = sp.pick; saveProfile(S.profile);
  if (sp.mode !== 'online') {
    if (sp.mode === 'bot') sp.oppConfirmed = true;
    finishLocalSetup();
    return;
  }
  updateSetupStatus();
  const side = sp.mySide, pick = sp.pick, roomId = g.room && g.room.id;
  if (!roomId) return;
  try {
    await patchRoomWithRetry(roomId, (cur) => {
      const bs = cur.board_state || {};
      const curSp = bs.setupPhase || {};
      if (curSp.done || curSp.active === false) return null; // 이미 대국이 시작됨
      const col = side === 'cho' ? 'cho_setup' : 'han_setup';
      if (curSp[side] && cur[col] === pick) return null;
      return { [col]: pick, board_state: { ...bs, setupPhase: { ...curSp, [side]: true } } };
    });
  } catch (e) { /* 아래에서 방 상태를 다시 읽어 동기화 */ }
  if (!S.game || S.setupPhase !== sp || !sp.active) return;
  try { const r = await getRoomById(roomId); if (r) handleRemoteRoom(r); } catch (e) { /* realtime/폴링이 이어서 처리 */ }
}

/** 양쪽 확정 완료 → 최종 보드로 방을 확정하고 양쪽 대국을 시작한다 */
function finalizeOnlineSetup(room) {
  const sp = S.setupPhase, g = S.game;
  if (!sp || !sp.active || !g || sp.mode !== 'online') return;
  const bs = room.board_state || {};
  const spg = bs.setupPhase || {};
  if (spg.done) { adoptFinalSetup(room); return; }
  if (sp.finalizing) return;
  sp.finalizing = true;
  const choSetup = SETUPS.includes(room.cho_setup) ? room.cho_setup : '마상마상';
  const hanSetup = SETUPS.includes(room.han_setup) ? room.han_setup : '마상마상';
  const st = buildSetupState(choSetup, hanSetup, bs.gameId);
  const finalBS = { ...serializeState(st), setupPhase: { active: false, done: true, cho: true, han: true, deadline: sp.deadline } };
  patchRoomWithRetry(g.room.id, (cur) => {
    const cbs = cur.board_state || {};
    if (cbs.setupPhase && cbs.setupPhase.done) return null;
    return { cho_setup: choSetup, han_setup: hanSetup, board_state: finalBS, moves: [], turn: 'cho', status: 'playing', winner: null, end_reason: null };
  }).then(async (row) => {
    if (S.game !== g || S.setupPhase !== sp || !sp.active) return;
    sp.finalizing = false;
    if (row) { g.room = row; adoptFinalSetup(row); return; }
    try { const r = await getRoomById(g.room.id); if (r) handleRemoteRoom(r); } catch (e) { /* ignore */ }
  }).catch(() => { sp.finalizing = false; });
}

/** 상대가 10초 안에 확정하지 않으면 상대 컬럼의 현재 선택값(기본값)으로 강제 확정 */
async function forceFinalizeOnlineSetup() {
  const sp = S.setupPhase, g = S.game;
  if (!sp || !sp.active || !g || sp.mode !== 'online' || !g.room || sp.finalizing) return;
  sp.finalizing = true;
  try {
    const row = await patchRoomWithRetry(g.room.id, (cur) => {
      const bs = cur.board_state || {};
      const cs = bs.setupPhase || {};
      if (cs.done) return null;
      const choSetup = SETUPS.includes(cur.cho_setup) ? cur.cho_setup : '마상마상';
      const hanSetup = SETUPS.includes(cur.han_setup) ? cur.han_setup : '마상마상';
      const st = buildSetupState(choSetup, hanSetup, bs.gameId);
      return {
        cho_setup: choSetup, han_setup: hanSetup,
        board_state: { ...serializeState(st), setupPhase: { active: false, done: true, cho: true, han: true, deadline: sp.deadline } },
        moves: [], turn: 'cho', status: 'playing', winner: null, end_reason: null,
      };
    });
    if (S.game !== g || S.setupPhase !== sp || !sp.active) return;
    sp.finalizing = false;
    if (row) { g.room = row; adoptFinalSetup(row); }
    else { const r = await getRoomById(g.room.id); if (r) handleRemoteRoom(r); }
  } catch (e) { sp.finalizing = false; }
}

// ══════════════════════════ 게임 시작 ══════════════════════════
function myPlayer() {
  return { id: getUid(), nick: ensureNickname(), rank: rankName(S.rank.level), avatar: effectiveAvatar(), lines: myLines(), skin: mySkin(), isMe: true };
}

function serializeState(st) {
  return {
    board: st.board, setup: st.setup, lastMove: st.lastMove, passCount: st.passCount || 0, gameId: st.gameId || null,
    timerSec: typeof st.timerSec === 'number' ? st.timerSec : myTimerSec(),
    timeouts: st.timeouts || { cho: 0, han: 0 },
  };
}
function deserializeState(bs, turn) {
  return {
    board: bs.board, setup: bs.setup || { cho: '마상마상', han: '마상마상' },
    lastMove: bs.lastMove || null, passCount: bs.passCount || 0, turn, gameId: bs.gameId || null,
    timerSec: typeof bs.timerSec === 'number' ? bs.timerSec : 45,
    timeouts: bs.timeouts && typeof bs.timeouts === 'object' ? bs.timeouts : { cho: 0, han: 0 },
  };
}

function beginGame({ mode, level = null, mySide = null, state, players, room = null, bot = null, setup = null }) {
  stopOnlineSync(); stopWaiting(); closeModal(); stopTimer(); clearSetupPhase();
  state.gameId = state.gameId || randomId();
  S.game = {
    mode, level, state, moves: [], history: [], players, mySide,
    over: false, winner: null, reason: null, pending: false, aiThinking: false,
    room, bot, resultShown: false, started: !setup,
  };
  S.flipped = mySide === 'han';
  S.selected = null; S.targets = []; S.hint = null; S.landed = null; S.bubble = {};
  S.noChat = false;
  S.chat = { messages: [], lastId: 0, unread: 0, open: false, lastSentAt: 0, lastBody: '', sameCount: 0, localSeq: 0 };
  $('thinking').classList.add('hidden');
  $('hunsu-banner').classList.remove('show');
  $('subtitle').classList.remove('show');
  const hasChat = mode === 'online' || mode === 'bot' || mode === 'spectate';
  $('chat-panel').classList.toggle('hidden', !hasChat);
  $('chat-body').classList.add('hidden');
  $('chat-toggle').classList.remove('open');
  $('chat-messages').innerHTML = '';
  $('chat-input').value = '';
  $('chat-input').placeholder = mode === 'spectate' ? '관전자들과 자유롭게 이야기하세요' : '자유롭게 이야기하세요';
  $('quick-row').classList.toggle('hidden', mode === 'spectate');
  renderQuickChips(); // 캐릭터 고유 말투 퀵 멘트 (내 캐릭터 기준)
  $('toolbar').classList.toggle('spec-mode', mode === 'spectate');
  updateChatBadge(); updateHunsuUI();
  showScreen('game');
  boardSVG();
  applyGameTimer();
  if (setup) {
    // 매칭 성사 직후: 보드 위 다크 월넛 포진 선택 오버레이 (확정/10초 후 대국 시작)
    openSetupPhase(setup);
  } else {
    renderAll();
    if (mode === 'spectate') stopTimer(); else resetTimer();
    if (mode === 'ai' || mode === 'bot') {
      if (state.turn !== mySide) scheduleTurnLoop();
    }
    greetAtStart();
  }
}

function startAI(level) {
  const aiAvatar = AI_CHARACTERS[level] || 'dongne_gosu';
  const aiChar = characterById(aiAvatar);
  if (S.trialAvatar) { /* 체험 캐릭터 유지 */ } else ensureNickname();
  const hanSetup = SETUPS[Math.floor(Math.random() * SETUPS.length)];
  const st = createInitialState(defaultSetupPick(), hanSetup);
  st.gameId = randomId(); st.timerSec = myTimerSec(); st.timeouts = { cho: 0, han: 0 };
  const me = myPlayer();
  const opp = { id: 'ai:' + level, nick: aiChar.name, rank: level, avatar: aiAvatar, lines: null, skin: 'wood', isAI: true };
  beginGame({
    mode: 'ai', level, mySide: 'cho', state: st, players: { cho: me, han: opp },
    setup: { mode: 'ai', mySide: 'cho', pick: defaultSetupPick(), oppPick: hanSetup },
  });
  updateChatPanelVisibility();
}

function startLocal() {
  ensureNickname();
  const st = createInitialState(defaultSetupPick(), '마상마상');
  st.gameId = randomId(); st.timerSec = myTimerSec(); st.timeouts = { cho: 0, han: 0 };
  const me = myPlayer();
  const p2 = { id: 'local-2p', nick: '한(2P)', rank: '2인', avatar: 'park_halmae', lines: null, skin: 'wood' };
  beginGame({
    mode: 'local', mySide: null, state: st, players: { cho: me, han: p2 },
    setup: { mode: 'local', mySide: 'cho', pick: defaultSetupPick(), oppPick: '마상마상' },
  });
}

const BOT_NICKS = ['광안리훈수꾼', '수원포장마차', '동래장기초보', '마포고수', '청주박씨', '강릉아재', '해운대바람', '서면퇴근길', '부산역기사', '남포동어부', '대구약령시', '전주비빔왕', '제주돌하르방', '인천차이나', '울산고래', '판교개발자'];
function makeBotIdentity() {
  const nick = BOT_NICKS[Math.floor(Math.random() * BOT_NICKS.length)];
  const lv = Math.max(0, Math.min(MAX_LEVEL, S.rank.level + [-2, -1, 0, 1][Math.floor(Math.random() * 4)]));
  const rank = rankName(lv);
  const free = FREE_CHARACTERS.map((c) => c.id);
  return { id: 'player-' + randomId(), nick, rank, avatar: free[Math.floor(Math.random() * free.length)] };
}

function startBotGame(room = null) {
  ensureNickname();
  consumeStarForGame(); // 빠른 매칭(봇 폴백 포함) 1판 → 별 1개 차감
  const ident = makeBotIdentity();
  const botSetup = SETUPS[Math.floor(Math.random() * SETUPS.length)];
  const st = createInitialState(defaultSetupPick(), botSetup);
  st.gameId = randomId(); st.timerSec = myTimerSec(); st.timeouts = { cho: 0, han: 0 };
  const me = myPlayer();
  const opp = { id: ident.id, nick: ident.nick, rank: ident.rank, avatar: ident.avatar, lines: null, skin: 'wood', isBot: true };
  beginGame({
    mode: 'bot', mySide: 'cho', state: st, players: { cho: me, han: opp }, room, bot: { identity: ident },
    setup: { mode: 'bot', mySide: 'cho', pick: defaultSetupPick(), oppPick: botSetup },
  });
}

function updateChatPanelVisibility() {
  const g = S.game; if (!g) return;
  const show = g.mode === 'online' || g.mode === 'bot';
  $('chat-panel').classList.toggle('hidden', !show);
  $('quick-row').classList.toggle('hidden', false);
}

// ── 착수/이동 ─────────────────────────────────────────────────
function canActNow() {
  const g = S.game;
  if (!g || g.over || g.pending || g.aiThinking) return false;
  if (S.setupPhase && S.setupPhase.active) return false; // 포진 선택 중에는 둘 수 없음
  if (g.mode === 'spectate') return false;
  if (g.mode === 'local') return true;
  return g.state.turn === g.mySide;
}

function clearSelection() { S.selected = null; S.targets = []; }

function selectSquare(i) {
  const g = S.game;
  S.selected = i;
  S.targets = legalMoves(g.state, g.state.turn).filter((m) => m.from === i);
  S.hint = null;
  Audio.playSelect();
  renderPieces(); renderMarks();
}

function onSquareClick(i) {
  const g = S.game; if (!g || g.over) return;
  if (!canActNow()) {
    if (g.aiThinking || g.pending) return;
    // 내 차례가 아니면 선택만 해제
    if (S.selected != null) { clearSelection(); renderPieces(); renderMarks(); }
    return;
  }
  const p = g.state.board[i];
  if (S.selected != null) {
    const t = S.targets.find((m) => m.to === i);
    if (t) { doMove(S.selected, i); return; }
    if (p && p.s === g.state.turn) { selectSquare(i); return; }
    clearSelection(); renderPieces(); renderMarks(); return;
  }
  if (p && p.s === g.state.turn) selectSquare(i);
}

function resolveOutcome(status, state) {
  if (status.reason === 'draw_pass') {
    const d = decideByScore(state.board);
    if (d.winner) return { winner: d.winner, reason: d.winner === 'cho' ? 'score_cho' : 'score_han', score: d.score };
    return { winner: null, reason: 'draw', score: d.score };
  }
  if (status.reason === 'bigjang') return { winner: null, reason: 'bigjang' };
  return { winner: status.winner, reason: status.reason };
}

function doMove(from, to) {
  const g = S.game; if (!g || g.over) return;
  if (!canActNow()) return;
  const lm = legalMoves(g.state, g.state.turn);
  const move = lm.find((m) => m.from === from && m.to === to);
  if (!move) return;
  commitMove(move);
}

function commitMove(move) {
  const g = S.game; if (!g || g.over) return;
  const prevState = g.state;
  const mover = prevState.turn;
  if (g.mode === 'ai' || g.mode === 'local') g.history.push({ state: cloneState(prevState), moves: g.moves.slice() });
  const ns = applyMove(prevState, move);
  ns.gameId = prevState.gameId || null;
  g.state = ns;
  const entry = {
    from: move.from, to: move.to, piece: { s: move.piece.s, t: move.piece.t },
    capture: move.capture ? { s: move.capture.s, t: move.capture.t } : null, side: mover, pass: false,
  };
  g.moves.push(entry);
  clearSelection(); S.hint = null; S.landed = move.to;
  const status = getStatus(ns);
  S.inCheck = isKingInCheck(ns.board, ns.turn);
  renderAll();
  applyMoveEffects({ prevState, state: ns, move: entry, mover, status });
  setTimeout(() => { if (S.landed === move.to) { S.landed = null; renderPieces(); } }, 340);
  resetTimer(); updateStatusForStatus(status);

  if (status.over) {
    const o = resolveOutcome(status, ns);
    if (g.mode === 'online') sendOnlineMove(entry, ns, status, o);
    else finishGame(o.winner, o.reason, { delay: (status.reason === 'checkmate' || status.reason === 'king_captured') ? 1200 : 480 });
  } else if (g.mode === 'online') {
    sendOnlineMove(entry, ns, status, null);
  } else if ((g.mode === 'ai' || g.mode === 'bot') && ns.turn !== g.mySide) {
    scheduleTurnLoop();
  }
}

function updateStatusForStatus(status) {
  const g = S.game; if (!g) return;
  S.inCheck = status ? status.inCheck : isKingInCheck(g.state.board, g.state.turn);
  renderStatus();
}

function doPass(silent = false, fromTimeout = false) {
  const g = S.game; if (!g || g.over) return;
  if (!canActNow()) { if (!silent) toast('지금은 쉴 수 없어요'); return; }
  if (!canPass(g.state)) { if (!silent) toast('장군을 받는 중에는 한수 쉴 수 없어요'); return; }
  const prevState = g.state; const mover = prevState.turn;
  if (g.mode === 'ai' || g.mode === 'local') g.history.push({ state: cloneState(prevState), moves: g.moves.slice() });
  const ns = applyPass(prevState); ns.gameId = prevState.gameId || null;
  if (fromTimeout) ns.passCount = 0; // 시간 초과 자동 쉼은 연속 쉼 무승부에 포함하지 않음
  g.state = ns;
  const entry = { from: -1, to: -1, piece: null, capture: null, side: mover, pass: true };
  g.moves.push(entry);
  clearSelection(); S.hint = null; S.landed = null;
  const status = getStatus(ns);
  renderAll(); Audio.playPass(); resetTimer(); updateStatusForStatus(status);
  if (status.over) {
    const o = resolveOutcome(status, ns);
    if (g.mode === 'online') sendOnlineMove(entry, ns, status, o);
    else finishGame(o.winner, o.reason, { delay: 480 });
  } else if (g.mode === 'online') {
    sendOnlineMove(entry, ns, status, null);
  } else if ((g.mode === 'ai' || g.mode === 'bot') && ns.turn !== g.mySide) {
    scheduleTurnLoop();
  }
}

function scheduleTurnLoop() {
  const g = S.game; if (!g || g.over) return;
  const think = $('thinking');
  if (g.mode === 'ai') {
    g.aiThinking = true; think.innerHTML = '<span class="spin"></span> 상대가 생각 중…'; think.classList.remove('hidden');
    const delay = 240 + Math.random() * 260;
    setTimeout(() => {
      if (S.game !== g || g.over) { if (S.game === g) { g.aiThinking = false; think.classList.add('hidden'); } return; }
      setTimeout(() => {
        if (S.game !== g || g.over) return;
        const m = chooseAIMove(g.state, g.level);
        g.aiThinking = false; think.classList.add('hidden');
        if (m) commitMove(m);
      }, 20);
    }, delay);
  } else if (g.mode === 'bot') {
    g.aiThinking = true; think.innerHTML = '<span class="spin"></span> 상대가 두는 중…'; think.classList.remove('hidden');
    const delay = 1400 + Math.random() * 2400; // 1.4 ~ 3.8초
    setTimeout(() => {
      if (S.game !== g || g.over) { if (S.game === g) { g.aiThinking = false; think.classList.add('hidden'); } return; }
      setTimeout(() => {
        if (S.game !== g || g.over) return;
        const m = chooseSmartLoseMove(g.state, g.moves.length);
        g.aiThinking = false; think.classList.add('hidden');
        if (m) commitMove(m);
      }, 20);
    }, delay);
  }
}

function doUndo() {
  const g = S.game; if (!g || g.over) return;
  if (g.mode === 'online' || g.mode === 'bot') { toast('온라인 대국에서는 무르기를 할 수 없어요'); return; }
  if (g.aiThinking || g.pending) { toast('잠시만요, 상대가 생각 중이에요'); return; }
  if (!g.history.length) { toast('무를 수가 없어요'); return; }
  if (g.mode === 'ai') {
    while (g.history.length) {
      const snap = g.history.pop();
      g.state = cloneState(snap.state); g.moves = snap.moves;
      if (g.state.turn === g.mySide) break;
    }
  } else {
    const snap = g.history.pop();
    g.state = cloneState(snap.state); g.moves = snap.moves;
  }
  g.state.gameId = g.state.gameId || null;
  g.over = false; g.winner = null; g.reason = null;
  clearSelection(); S.hint = null; S.landed = null;
  renderAll(); resetTimer();
  Audio.playSelect();
  toast('한 수 무렀어요');
}

function doHint() {
  const g = S.game; if (!g || g.over || !canActNow()) { toast('지금은 힌트를 볼 수 없어요'); return; }
  $('tool-hint').disabled = true;
  setTimeout(() => {
    if ($('tool-hint')) $('tool-hint').disabled = !!g.over;
    if (S.game !== g || g.over) return;
    const m = chooseAIMove(g.state, '중급');
    if (!m) return;
    S.hint = { from: m.from, to: m.to };
    renderMarks();
    $('status-line').textContent = `💡 힌트: ${pieceChar(m.piece)} ${sqName(m.from)} → ${sqName(m.to)}`;
    setTimeout(() => { if (S.hint === S.hint && S.hint && S.hint.from === m.from && S.hint.to === m.to) { S.hint = null; renderMarks(); renderStatus(); } }, 5000);
  }, 30);
}

function doResign() {
  const g = S.game; if (!g || g.over) return;
  const side = g.mode === 'local' ? g.state.turn : g.mySide;
  openConfirm({
    title: '🏳 기권하시겠어요?', text: `${side === 'cho' ? '초' : '한'} 측 기권으로 대국이 끝납니다.`, okText: '기권', danger: true,
    onOk: () => {
      const loser = side;
      const winner = other(loser);
      if (g.mode === 'online' && g.room) {
        const patch = { status: 'finished', winner, end_reason: 'resign', updated_at: new Date().toISOString() };
        updateRoom(g.room.id, patch, { expectStatus: 'playing' }).then((row) => { if (row) g.room = row; }).catch(() => {});
      }
      finishGame(winner, 'resign', { delay: 300 });
    },
  });
}

// ── 온라인 전송 ─────────────────────────────────────────────────
async function sendOnlineMove(entry, ns, status, outcome) {
  const g = S.game; if (!g || g.mode !== 'online' || !g.room) return;
  g.pending = true; renderStatus();
  const moverSide = entry.side;
  try {
    const patch = {
      board_state: serializeState(ns), moves: g.moves, turn: ns.turn, updated_at: new Date().toISOString(),
    };
    if (status.over && outcome) { patch.status = 'finished'; patch.winner = outcome.winner; patch.end_reason = outcome.reason; }
    const row = await updateRoom(g.room.id, patch, { expectTurn: moverSide, expectStatus: 'playing' });
    if (row) {
      g.room = row;
      if (status.over && outcome) finishGame(outcome.winner, outcome.reason, { delay: (status.reason === 'checkmate' || status.reason === 'king_captured') ? 1200 : 480 });
    } else {
      // 충돌: 서버 상태로 재동기화
      const r = await getRoomById(g.room.id);
      if (r) adoptRoomState(r);
      toast('상대와 동기화를 다시 맞췄어요');
    }
  } catch (e) {
    toast('전송에 실패했어요. 다시 시도합니다');
    try { const r = await getRoomById(g.room.id); if (r) adoptRoomState(r); } catch (e2) { /* ignore */ }
  } finally {
    g.pending = false; renderStatus();
  }
}

// 충돌 시 서버 상태로 맞춤(효과 없이 조용히)
function adoptRoomState(room) {
  const g = S.game; if (!g || g.mode !== 'online') return;
  g.room = room;
  if (room.board_state) {
    g.state = deserializeState(room.board_state, room.turn);
    g.moves = (room.moves || []).slice();
  }
  clearSelection(); S.hint = null;
  renderAll();
  if (room.status === 'finished' && !g.over) finishGame(room.winner ?? null, room.end_reason || 'resign', { delay: 400 });
}

// ── 온라인 동기화(Realtime + 1.5초 폴링 fallback) ───────────────
function stopOnlineSync() {
  if (S.online && S.online.sync) {
    const s = S.online.sync;
    if (s.rt) s.rt.stop();
    if (s.poll) clearInterval(s.poll);
  }
  S.online = null;
}
function startOnlineSync(room) {
  stopOnlineSync();
  const sync = { roomId: room.id, rt: null, poll: null, ticks: 0, rtConnected: false };
  sync.rt = createRealtime({
    onRoomUpdate: (rec) => { if (rec && rec.id === room.id) handleRemoteRoom(rec); },
    onMessageInsert: (m) => { if (m && m.room_id === room.id) handleIncomingMessage(m); },
    onStatus: (ok) => { sync.rtConnected = ok; },
  });
  sync.rt.start();
  sync.poll = setInterval(async () => {
    const g = S.game;
    if (!g || g.mode !== 'online' || !g.room || g.room.id !== sync.roomId) return;
    sync.ticks++;
    if (sync.rtConnected && sync.ticks % 4 !== 0) return; // realtime 정상이면 6초마다 안전 확인
    try {
      const r = await getRoomById(sync.roomId);
      if (r) handleRemoteRoom(r);
      const msgs = await getMessages(sync.roomId, S.chat.lastId);
      (msgs || []).forEach(handleIncomingMessage);
    } catch (e) { /* ignore */ }
  }, 1500);
  S.online = { sync };
}

function handleRemoteRoom(room) {
  const g = S.game; if (!g || g.mode !== 'online' || !g.room || room.id !== g.room.id) return;
  g.room = room;
  const remoteGameId = room.board_state && room.board_state.gameId;
  if (remoteGameId && g.state.gameId && remoteGameId !== g.state.gameId) {
    // 재대국 시작
    closeModal();
    const mySide = room.cho_id === getUid() ? 'cho' : 'han';
    startOnlineFromRoom(room, mySide);
    return;
  }
  // ── 포진 선택 단계(온라인): 양쪽 확정/자동 확정 동기화 ──
  const sp = S.setupPhase;
  if (sp && sp.active && sp.mode === 'online') {
    const spg = (room.board_state && room.board_state.setupPhase) || {};
    const myCol = sp.mySide === 'cho' ? 'cho_setup' : 'han_setup';
    const oppCol = sp.mySide === 'cho' ? 'han_setup' : 'cho_setup';
    if (spg.done) { adoptFinalSetup(room); return; }
    if (SETUPS.includes(room[oppCol])) sp.oppPick = room[oppCol];
    sp.oppConfirmed = !!spg[other(sp.mySide)];
    if (sp.confirmed && !spg[sp.mySide]) {
      // 내 확정 표시가 다른 패치에 덮였으면 다시 올린다
      patchRoomWithRetry(room.id, (cur) => {
        const cbs = cur.board_state || {};
        const cs = cbs.setupPhase || {};
        if (cs.done || cs[sp.mySide]) return null;
        return { [myCol]: sp.pick, board_state: { ...cbs, setupPhase: { ...cs, [sp.mySide]: true } } };
      }).then((row) => { if (row && S.game === g && S.setupPhase === sp) handleRemoteRoom(row); }).catch(() => { /* 폴링이 재시도 */ });
      return;
    }
    updateSetupStatus();
    if (spg.cho && spg.han) { finalizeOnlineSetup(room); return; }
    applySetupPreview();
    return;
  }
  if (g.over) return;
  const remoteMoves = room.moves || [];
  if (remoteMoves.length > g.moves.length) {
    const newEntries = remoteMoves.slice(g.moves.length);
    let lastPrev = g.state;
    let lastMove = null;
    for (const mv of newEntries) {
      lastPrev = g.state;
      if (mv.pass) g.state = applyPass(g.state);
      else g.state = applyMove(g.state, { from: mv.from, to: mv.to });
      g.state.gameId = remoteGameId || g.state.gameId;
      g.moves.push(mv);
      lastMove = mv;
    }
    g.state.turn = room.turn;
    clearSelection(); S.hint = null;
    const mover = lastMove.side;
    const status = getStatus(g.state);
    S.landed = lastMove.pass ? null : lastMove.to;
    S.inCheck = isKingInCheck(g.state.board, g.state.turn);
    renderAll();
    applyMoveEffects({ prevState: lastPrev, state: g.state, move: lastMove, mover, status });
    setTimeout(() => { if (S.landed === lastMove.to) { S.landed = null; renderPieces(); } }, 340);
    resetTimer(); updateStatusForStatus(status);
    if (room.status === 'finished') {
      const o = status.over ? resolveOutcome(status, g.state) : { winner: room.winner ?? null, reason: room.end_reason || 'finished' };
      finishGame(o.winner, o.reason, { delay: 900 });
    } else if (status.over) {
      const o = resolveOutcome(status, g.state);
      finishGame(o.winner, o.reason, { delay: 900 });
    }
    return;
  }
  if (room.status === 'finished' && !g.over) {
    finishGame(room.winner ?? null, room.end_reason || 'resign', { delay: 450 });
  }
}

// ══════════════════════════ 온라인 로비 ══════════════════════════
function setLobbyStatus(msg, ok = false) {
  const el = $('lobby-status');
  el.textContent = msg || '';
  el.classList.toggle('ok', ok);
}
function renderLobbyMe() {
  const r = S.rank;
  $('lobby-me').innerHTML = `
    <div class="avatar-frame ${characterById(S.profile.avatar).hidden && isUnlocked(S.profile.avatar) ? 'aura' : ''}">${avatarImg(S.profile.avatar)}</div>
    <div style="flex:1;min-width:0"><div class="me-name">${esc(S.profile.nickname || '닉네임 없음')}</div>
    <div class="record-line" style="margin:3px 0 0">${esc(characterById(S.profile.avatar).name)} · 승 ${r.wins} 패 ${r.losses} 무 ${r.draws}</div></div>
    <span class="rank-badge ${r.level >= 18 ? 'dan' : ''}">${rankName(r.level)}</span>`;
}
function goLobby() {
  ensureNickname();
  setLobbyStatus('');
  $('waiting-panel').classList.add('hidden');
  renderLobbyMe();
  showScreen('lobby');
  refreshSpecList();
}

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function genCode() { let s = ''; for (let i = 0; i < 6; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]; return s; }

async function createPublicRoomWithRetry(isPublic = true) {
  ensureNickname();
  const uid = getUid();
  const pick = defaultSetupPick();
  const st = createInitialState(pick, '마상마상'); st.gameId = randomId(); st.timerSec = myTimerSec(); st.timeouts = { cho: 0, han: 0 };
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = genCode();
    try {
      const row = await createRoom({
        room_code: code, status: 'waiting',
        cho_id: uid, cho_nick: S.profile.nickname, cho_rank: rankName(S.rank.level), cho_avatar: effectiveAvatar(), cho_setup: pick,
        cho_lines: myLines(), cho_skin: mySkin(), turn: 'cho', board_state: serializeState(st), moves: [], is_public: isPublic,
      });
      return row;
    } catch (e) { if (e.status === 409 || /duplicate|unique/i.test(e.message || '')) continue; throw e; }
  }
  throw new Error('방 코드를 만들지 못했어요');
}

async function tryJoinRoom(room) {
  ensureNickname();
  const uid = getUid();
  const hanPick = defaultSetupPick();
  const st = createInitialState(room.cho_setup || '마상마상', hanPick); st.gameId = randomId();
  st.timerSec = room.board_state && typeof room.board_state.timerSec === 'number' ? room.board_state.timerSec : 45;
  st.timeouts = { cho: 0, han: 0 };
  // 매칭 성사 직후 = play 전 10초 포진 선택 단계. 양쪽 확정/자동 확정 후 실제 보드로 확정된다.
  const bs = {
    ...serializeState(st),
    setupPhase: { active: true, cho: false, han: false, deadline: Date.now() + SETUP_SECONDS * 1000 },
  };
  const patch = {
    han_id: uid, han_nick: S.profile.nickname, han_rank: rankName(S.rank.level), han_avatar: effectiveAvatar(),
    han_setup: hanPick, han_lines: myLines(), han_skin: mySkin(),
    status: 'playing', turn: 'cho', board_state: bs, moves: [], updated_at: new Date().toISOString(),
  };
  try {
    const row = await joinRoom(room.id, patch);
    return row || null;
  } catch (e) { return null; }
}

// ── ⭐ 별(스태미나) — 온라인 1:1 대전 · 빠른 매칭 1판에 별 1개 ──
/** 매칭 시작 전 확인 — 별이 0이면 '별 부족' 모달을 띄우고 false */
function ensureStarForMatch() {
  if (getStars() >= 1) return true;
  Audio.playSelect();
  openStarModal({ shortage: true });
  return false;
}
/** 실제 대국이 시작될 때 별 1개 차감 (실패해도 게임은 진행) */
function consumeStarForGame() {
  const ok = spendStar();
  renderWallet();
  if (!ok) toast('⭐ 별이 부족해요 — 광고·엽전으로 충전해 주세요');
  return ok;
}

async function createRoomAndWait(isPublic) {
  if (S.waiting) return;
  if (!ensureStarForMatch()) return;
  try {
    const row = await createPublicRoomWithRetry(isPublic);
    showWaiting(row, isPublic);
  } catch (e) { setLobbyStatus('방을 만들지 못했어요: ' + (e.message || e)); }
}

function showWaiting(row, isPublic) {
  S.waiting = { room: row, isPublic, poll: null, botTimer: null };
  $('waiting-panel').classList.remove('hidden');
  $('waiting-code').textContent = row.room_code;
  $('waiting-sub').textContent = isPublic ? '6초 동안 상대를 기다립니다…' : '방 코드나 초대 링크를 알려 주면 상대가 입장합니다';
  updateInviteLinks(); setLobbyStatus('');
  S.waiting.poll = setInterval(async () => {
    if (!S.waiting) return;
    try {
      const cur = await getRoomById(S.waiting.room.id);
      if (!cur) return;
      if (cur.status === 'playing' && cur.han_id) {
        const room = cur; stopWaiting();
        maybeAd(() => startOnlineFromRoom(room, 'cho'));
      } else if (cur.status === 'finished') {
        stopWaiting(); $('waiting-panel').classList.add('hidden');
        setLobbyStatus('방이 종료되었어요. 다시 시도해 주세요');
      }
    } catch (e) { /* ignore */ }
  }, 1200);
}

function stopWaiting() {
  if (!S.waiting) return;
  clearInterval(S.waiting.poll); clearTimeout(S.waiting.botTimer);
  S.waiting = null;
  if ($('waiting-panel')) $('waiting-panel').classList.add('hidden');
}

async function cancelWait() {
  if (!S.waiting) return;
  const room = S.waiting.room;
  stopWaiting();
  try { await expireRoom(room.id); } catch (e) { /* ignore */ }
  setLobbyStatus('대기를 취소했어요');
}

async function quickMatch() {
  if (S.waiting) return;
  if (!ensureStarForMatch()) return;
  ensureNickname();
  setLobbyStatus('대기 중인 상대를 찾는 중…');
  try {
    const rooms = await findWaitingPublicRooms();
    const now = Date.now();
    for (const r of rooms || []) {
      if (r.cho_id === getUid()) continue;
      if (isBlockedId(r.cho_id, r.cho_nick)) continue;
      const created = r.created_at ? new Date(r.created_at).getTime() : now;
      if (now - created > 10 * 60 * 1000) { expireRoom(r.id); continue; }
      const joined = await tryJoinRoom(r);
      if (joined) { setLobbyStatus(''); maybeAd(() => startOnlineFromRoom(joined, 'han')); return; }
    }
    // 실사용자 없음 → 공개 방 생성 후 약 6초 대기, 이후 사람 같은 AI로 폴백
    const row = await createPublicRoomWithRetry(true);
    showWaiting(row, true);
    S.waiting.botTimer = setTimeout(async () => {
      if (!S.waiting || S.waiting.room.id !== row.id) return;
      const waitRef = S.waiting;
      try {
        const cur = await getRoomById(row.id);
        if (!S.waiting || S.waiting !== waitRef) return;
        if (cur && cur.status === 'waiting') {
          stopWaiting();
          try { await expireRoom(row.id); } catch (e) { /* ignore */ }
          toast('상대를 찾았어요! 대국을 시작합니다');
          startBotGame(row);
        }
      } catch (e) {
        if (S.waiting === waitRef) { stopWaiting(); startBotGame(row); }
      }
    }, 6000);
  } catch (e) {
    setLobbyStatus('매칭 중 문제가 생겼어요: ' + (e.message || e));
  }
}

async function joinByCode(codeArg) {
  if (S.waiting) return;
  const raw = (typeof codeArg === 'string' && codeArg.trim()) ? codeArg : ($('join-code-input').value || '');
  const code = raw.trim().toUpperCase();
  if (code.length < 4) { setLobbyStatus('방 코드 6자리를 입력해 주세요'); return; }
  if (!ensureStarForMatch()) return;
  ensureNickname();
  setLobbyStatus('방을 찾는 중…');
  try {
    const room = await getRoomByCode(code);
    if (!room) { setLobbyStatus('그런 방 코드를 찾을 수 없어요'); return; }
    if (room.cho_id === getUid()) { setLobbyStatus('내가 만든 방이에요. 상대를 기다려 주세요'); return; }
    if (isBlockedId(room.cho_id, room.cho_nick)) { setLobbyStatus('차단한 상대의 방이에요'); return; }
    if (room.status === 'finished') { setLobbyStatus('이미 종료된 방이에요'); return; }
    if (room.status === 'playing') { setLobbyStatus('이미 대국이 시작된 방이에요'); return; }
    const joined = await tryJoinRoom(room);
    if (!joined) { setLobbyStatus('다른 분이 먼저 입장했어요. 새 방을 만들어 보세요'); return; }
    setLobbyStatus('');
    maybeAd(() => startOnlineFromRoom(joined, 'han'));
  } catch (e) { setLobbyStatus('입장에 실패했어요: ' + (e.message || e)); }
}

function startOnlineFromRoom(room, mySide) {
  consumeStarForGame(); // 온라인 1:1 대전 1판 → 별 1개 차감
  const st = deserializeState(room.board_state, room.turn || 'cho');
  const players = {
    cho: { id: room.cho_id, nick: room.cho_nick || '초', rank: room.cho_rank || '18급', avatar: room.cho_avatar || 'kim_yeonggam', lines: room.cho_lines || null, skin: room.cho_skin || 'wood' },
    han: { id: room.han_id || 'han', nick: room.han_nick || '한', rank: room.han_rank || '18급', avatar: room.han_avatar || 'park_halmae', lines: room.han_lines || null, skin: room.han_skin || 'wood' },
  };
  const bs = room.board_state || {};
  const spg = bs.setupPhase;
  if (spg && spg.active && !spg.done) {
    // 매칭 성사 직후: 보드 위에서 서로의 포진을 고르는 단계 (양쪽 확정 또는 10초 후 시작)
    const myCol = mySide === 'cho' ? 'cho_setup' : 'han_setup';
    const oppCol = mySide === 'cho' ? 'han_setup' : 'cho_setup';
    beginGame({
      mode: 'online', mySide, state: st, players, room,
      setup: {
        mode: 'online', mySide,
        pick: SETUPS.includes(room[myCol]) ? room[myCol] : defaultSetupPick(),
        oppPick: SETUPS.includes(room[oppCol]) ? room[oppCol] : '마상마상',
        deadline: typeof spg.deadline === 'number' ? spg.deadline : Date.now() + SETUP_SECONDS * 1000,
      },
    });
    loadRoomMessages(room.id);
    startOnlineSync(room);
    renderLobbyMe();
    return;
  }
  beginGame({ mode: 'online', mySide, state: st, players, room });
  loadRoomMessages(room.id);
  startOnlineSync(room);
  const status = getStatus(st);
  if (status.over || room.status === 'finished') {
    const o = status.over ? resolveOutcome(status, st) : { winner: room.winner ?? null, reason: room.end_reason || 'finished' };
    finishGame(o.winner, o.reason, { delay: 300 });
  }
  renderLobbyMe();
}

async function onlineRematch() {
  const g = S.game; if (!g || g.mode !== 'online' || !g.room) return;
  const room = g.room; const uid = getUid();
  if (!room.han_id) { toast('상대가 없어 다시 할 수 없어요'); return; }
  const newGameId = randomId();
  const newChoSetup = SETUPS.includes(room.han_setup) ? room.han_setup : '마상마상';
  const newHanSetup = SETUPS.includes(room.cho_setup) ? room.cho_setup : '마상마상';
  const st = createInitialState(newChoSetup, newHanSetup); st.gameId = newGameId;
  st.timerSec = room.board_state && typeof room.board_state.timerSec === 'number' ? room.board_state.timerSec : myTimerSec();
  st.timeouts = { cho: 0, han: 0 };
  // 재대국도 진영 스왑 후 다시 포진 선택 단계를 거친다 (10초 자동 확정)
  const bs = { ...serializeState(st), setupPhase: { active: true, cho: false, han: false, deadline: Date.now() + SETUP_SECONDS * 1000 } };
  const patch = {
    cho_id: room.han_id, cho_nick: room.han_nick, cho_rank: room.han_rank, cho_avatar: room.han_avatar, cho_setup: newChoSetup, cho_lines: room.han_lines, cho_skin: room.han_skin,
    han_id: room.cho_id, han_nick: room.cho_nick, han_rank: room.cho_rank, han_avatar: room.cho_avatar, han_setup: newHanSetup, han_lines: room.cho_lines, han_skin: room.cho_skin,
    status: 'playing', turn: 'cho', board_state: bs, moves: [], winner: null, end_reason: null, updated_at: new Date().toISOString(),
  };
  try {
    const row = await updateRoom(room.id, patch, { expectStatus: 'finished' });
    if (row) {
      closeModal();
      const mySide = row.cho_id === uid ? 'cho' : 'han';
      startOnlineFromRoom(row, mySide);
    }
  } catch (e) { toast('다시 하기 요청에 실패했어요'); }
}

// ══════════════════════════ 채팅 ══════════════════════════
// 캐릭터 19종 고유 말투 — 퀵 멘트 바는 내 캐릭터(또는 체험 캐릭터)의 말투 4종(칭찬·놀람·재촉·인사)
const QUICK_CHIPS_FALLBACK = ['한수 잘 뒀습니다!', '좋은 수네요', '어서 두세요~', 'ㅎㅎ'];

function myQuickChips() {
  const t = talkOf(effectiveAvatar());
  return (t && Array.isArray(t.quick) && t.quick.length) ? t.quick : QUICK_CHIPS_FALLBACK;
}

function renderQuickChips() {
  const host = $('quick-row'); if (!host) return;
  host.innerHTML = myQuickChips().map((t) => `<button class="quick-chip" data-q="${esc(t)}">${esc(t)}</button>`).join('');
  host.querySelectorAll('.quick-chip').forEach((b) => b.addEventListener('click', () => handleQuickChip(b.dataset.q)));
}
function handleQuickChip(text) {
  const g = S.game; if (!g) return;
  if (g.mode === 'online' || g.mode === 'bot') sendChat(text);
  else { showBubble(g.state.turn === 'cho' || g.mode === 'local' ? (g.mode === 'local' ? g.state.turn : g.mySide) : g.mySide, text, 2500); Audio.playChat(); }
}

function updateChatBadge() {
  const b = $('chat-badge');
  if (!b) return;
  if (S.chat.unread > 0) { b.textContent = String(S.chat.unread); b.classList.remove('hidden'); }
  else b.classList.add('hidden');
}

function toggleChatPanel(force) {
  const body = $('chat-body');
  const open = force != null ? force : body.classList.contains('hidden');
  body.classList.toggle('hidden', !open);
  $('chat-toggle').classList.toggle('open', open);
  S.chat.open = open;
  if (open) { S.chat.unread = 0; updateChatBadge(); renderChat(); scrollChatBottom(); }
}

function scrollChatBottom() { const el = $('chat-messages'); if (el) el.scrollTop = el.scrollHeight; }

function renderChat() {
  const g = S.game; if (!g) return;
  const host = $('chat-messages'); if (!host) return;
  const isSpec = g.mode === 'spectate';
  const msgs = S.chat.messages;
  const parts = [];
  if (isSpec) parts.push('<div class="chat-msg sys">👀 관전자 전용 채팅 · 대국자에게는 보이지 않아요</div>');
  else if (S.noChat) parts.push('<div class="chat-msg sys">🔕 대화가 차단되어 상대의 채팅·훈수가 숨겨집니다</div>');
  for (const m of msgs) {
    const mine = (g.mode === 'online' || isSpec) ? m.sender_id === getUid() : !!m.mine;
    const isHunsu = m.kind === 'hunsu';
    if (!isSpec && S.noChat && !mine) continue; // 상대 채팅 + 관전 훈수 차단
    if (isHunsu && !isSpec) {
      parts.push(`<div class="chat-msg hunsu"><span class="badge-gold">🗣️ 훈수</span><span class="who">${esc(m.sender_nick || '관전자')}</span><span class="txt">${esc(m.body)}</span></div>`);
      continue;
    }
    const sideCls = isSpec ? 'spec' : (m.sender_side === 'han' || (g.mode === 'bot' && !mine)) ? 'han' : 'cho';
    parts.push(`<div class="chat-msg ${sideCls} ${mine ? 'mine' : ''}"><span class="who">${esc(m.sender_nick || '')}</span><span class="txt">${esc(m.body)}</span></div>`);
  }
  if (!msgs.length) parts.push(`<div class="chat-msg sys">${isSpec ? '첫 관전 평을 남겨 보세요!' : '첫 메시지를 보내 보세요!'}</div>`);
  host.innerHTML = parts.join('');
  scrollChatBottom();
}

function addMessage(m) {
  if (m.id != null && S.chat.messages.some((x) => x.id === m.id)) return false;
  S.chat.messages.push(m);
  if (typeof m.id === 'number' && m.id > S.chat.lastId) S.chat.lastId = m.id;
  renderChat();
  return true;
}

function handleIncomingMessage(m) {
  const g = S.game; if (!g) return;
  const isSpec = g.mode === 'spectate';
  const channel = m.channel || 'players';
  if (typeof m.id === 'number' && m.id > S.chat.lastId) S.chat.lastId = m.id;
  if (isSpec) {
    if (channel !== 'spectator') return; // 대국자 채팅은 관전자에게 노출 안 함
    const mine = m.sender_id === getUid();
    const added = addMessage(m);
    if (added && !mine) { Audio.playChat(); if (!S.chat.open) { S.chat.unread += 1; updateChatBadge(); } }
    return;
  }
  if (channel !== 'players') return; // 관전자 채팅은 대국자에게 노출 안 함
  const mine = g.mode === 'online' ? m.sender_id === getUid() : !!m.mine;
  const mySide = g.mySide || 'cho';
  if (m.kind === 'hunsu') {
    if (S.noChat) { addMessage(m); return; } // 대화 차단 ON → 훈수도 함께 차단
    const added = addMessage(m);
    if (added) {
      showHunsuBanner(m); Audio.playChat();
      if (!S.chat.open) { S.chat.unread += 1; updateChatBadge(); }
    }
    return;
  }
  if (!mine) {
    if (S.noChat) { addMessage(m); return; }
    const added = addMessage(m);
    if (added) {
      showBubble(m.sender_side || other(mySide), m.body, 2500);
      Audio.playChat();
      if (!S.chat.open) { S.chat.unread += 1; updateChatBadge(); }
    }
    return;
  }
  const added = addMessage(m);
  if (added) showBubble(m.sender_side || mySide, m.body, 2500);
}

async function loadRoomMessages(roomId) {
  try {
    const msgs = await getMessages(roomId, 0);
    S.chat.messages = []; S.chat.lastId = 0;
    for (const m of msgs || []) {
      if (m.id > S.chat.lastId) S.chat.lastId = m.id;
      if ((m.channel || 'players') === 'players') S.chat.messages.push(m);
    }
    renderChat();
  } catch (e) { /* ignore */ }
}

async function sendChat(text) {
  const g = S.game; if (!g) return;
  const body = String(text || '').trim();
  if (!body) return;
  const now = Date.now();
  if (now - S.chat.lastSentAt < 450) return; // 최소한의 연속 전송 방지
  if (body === S.chat.lastBody && now - S.chat.lastSentAt < 8000) S.chat.sameCount += 1; else S.chat.sameCount = 1;
  if (S.chat.sameCount > 3) { toast('같은 말은 조금만 반복해 주세요'); return; }
  S.chat.lastSentAt = now; S.chat.lastBody = body;
  const isSpec = g.mode === 'spectate';
  const isRemote = (g.mode === 'online' || isSpec) && g.room;
  if (isRemote) {
    try {
      const payload = isSpec
        ? { room_id: g.room.id, sender_id: getUid(), sender_nick: ensureNickname(), sender_side: 'spec', body, channel: 'spectator', kind: 'chat' }
        : { room_id: g.room.id, sender_id: getUid(), sender_nick: ensureNickname(), sender_side: g.mySide, body, channel: 'players', kind: 'chat' };
      const row = await sendMessage(payload);
      if (row) handleIncomingMessage(row);
    } catch (e) { toast('메시지 전송 실패'); }
  } else {
    const msg = { id: 'local-' + (++S.chat.localSeq), sender_id: getUid(), sender_nick: ensureNickname(), sender_side: g.mySide || 'cho', body, mine: true, channel: 'players', kind: 'chat' };
    handleIncomingMessage(msg);
  }
}

// ══════════════════════════ 관전 모드 · 훈수 아이템 ══════════════════════════
const HUNSU_COUNT_KEY = 'janggi_hunsu_count';
const HUNSU_TS_KEY = 'janggi_hunsu_last_ts';
const HUNSU_COOLDOWN = 180;

function getHunsuCount() {
  const v = lsGet(HUNSU_COUNT_KEY);
  if (v == null) { lsSet(HUNSU_COUNT_KEY, '1'); return 1; } // 신규 기본 체험 1회
  return Math.max(0, parseInt(v, 10) || 0);
}
function setHunsuCount(n) { lsSet(HUNSU_COUNT_KEY, String(Math.max(0, n | 0))); }
function getHunsuRemain() {
  const ts = Number(lsGet(HUNSU_TS_KEY, '0')) || 0;
  return Math.max(0, HUNSU_COOLDOWN - Math.floor((Date.now() - ts) / 1000));
}
function fmtMMSS(sec) { const m = Math.floor(sec / 60), s = sec % 60; return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }

function updateHunsuUI() {
  const g = S.game;
  const bar = $('spec-bar'); if (!bar) return;
  const inSpec = !!(g && g.mode === 'spectate');
  bar.classList.toggle('hidden', !inSpec);
  if (!inSpec) return;
  const cnt = getHunsuCount();
  const remain = getHunsuRemain();
  const ended = !!g.over;
  $('hunsu-count').textContent = `🗣️ 훈수 ${cnt}`;
  $('hunsu-cooldown').textContent = remain > 0 ? `⏳ ${fmtMMSS(remain)}` : '';
  const btn = $('btn-hunsu');
  btn.disabled = ended || remain > 0;
  btn.textContent = cnt <= 0 ? '🗣️ 훈수 없음 (상점)' : '🗣️ 훈수 보내기';
}

function showHunsuBanner(m) {
  const el = $('hunsu-banner'); if (!el) return;
  el.innerHTML = `<span class="hb-tag">🗣️ 훈수</span>${esc(m.sender_nick || '관전자')}: ${esc(m.body)}`;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3200);
}

function openHunsuModal() {
  const g = S.game; if (!g || g.mode !== 'spectate') return;
  const cnt = getHunsuCount(), remain = getHunsuRemain();
  if (remain > 0) { toast(`훈수 쿨타임! 다음 훈수까지 ${fmtMMSS(remain)}`); return; }
  openModal(`<div class="modal-card" id="modal-hunsu">
    <button class="modal-close" id="mh-close">✕</button>
    <h3 class="modal-title">🗣️ 훈수 보내기</h3>
    <p class="modal-sub">보유 훈수 <b>${cnt}회</b> · 한 번 보내면 3분 쿨타임! 두 대국자 모두에게 황금색 훈수로 보입니다.</p>
    <div class="cv-field"><label>훈수 한마디 <span>최대 60자</span></label><input id="hunsu-input" maxlength="60" placeholder="예: 지금 포를 옮기면 차가 잡혀요!" /></div>
    <div class="cv-error" id="hunsu-err"></div>
    <div class="btn-row"><button class="btn" id="mh-cancel">취소</button><button class="btn primary" id="mh-send" ${cnt <= 0 ? 'disabled' : ''}>${cnt <= 0 ? '훈수 부족' : '🗣️ 보내기'}</button></div>
    <div class="offer-list">
      <button class="offer-btn" id="mh-buy5">훈수 5회 · ₩1,100<small>Google Play 연동 예정</small></button>
      <button class="offer-btn pack" id="mh-buy25">훈수 25회 · ₩3,900<small>Google Play 연동 예정 · 더 넉넉하게</small></button>
    </div>
  </div>`);
  $('mh-close').onclick = closeModal; $('mh-cancel').onclick = closeModal;
  $('mh-buy5').onclick = () => toast('Google Play 결제는 연동 예정이에요 (훈수 5회 ₩1,100)');
  $('mh-buy25').onclick = () => toast('Google Play 결제는 연동 예정이에요 (훈수 25회 ₩3,900)');
  $('mh-send').onclick = () => sendHunsu($('hunsu-input').value);
  $('hunsu-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') sendHunsu($('hunsu-input').value); });
}

async function sendHunsu(raw) {
  const g = S.game; if (!g || g.mode !== 'spectate' || !g.room) return;
  const body = String(raw || '').trim();
  const err = (m) => { if ($('hunsu-err')) $('hunsu-err').textContent = m; };
  if (!body) { err('훈수 내용을 적어 주세요'); return; }
  const remain = getHunsuRemain();
  if (remain > 0) { err(`쿨타임 중이에요 (${fmtMMSS(remain)})`); return; }
  if (getHunsuCount() <= 0) { err('훈수가 없어요. 상점에서 충전해 주세요'); return; }
  try {
    const recent = await getRecentHunsu(g.room.id, getUid());
    if (recent && recent.length) {
      const t = new Date(recent[0].created_at).getTime();
      const elapsed = Math.floor((Date.now() - t) / 1000);
      const serverRemain = HUNSU_COOLDOWN - elapsed;
      if (serverRemain > 0) {
        lsSet(HUNSU_TS_KEY, String(Date.now() - elapsed * 1000));
        err(`쿨타임 중이에요 (${fmtMMSS(serverRemain)})`);
        updateHunsuUI();
        return;
      }
    }
  } catch (e) { /* 서버 체크 실패 시 로컬 기준으로 진행 */ }
  try {
    const row = await sendMessage({
      room_id: g.room.id, sender_id: getUid(), sender_nick: ensureNickname(), sender_side: 'spec', body,
      channel: 'players', kind: 'hunsu',
    });
    setHunsuCount(getHunsuCount() - 1);
    lsSet(HUNSU_TS_KEY, String(Date.now()));
    closeModal();
    toast('훈수를 보냈어요! 두 대국자 모두에게 보입니다');
    updateHunsuUI();
  } catch (e) { err('전송 실패 — 다시 시도해 주세요'); }
}

async function refreshSpecList() {
  const host = $('spec-list'); if (!host) return;
  host.innerHTML = '<div class="empty-note">불러오는 중…</div>';
  try {
    const allRooms = await findPlayingRooms();
    // 포진 선택 단계(아직 첫 수 전) 방은 관전 목록에서 숨긴다
    const rooms = (allRooms || []).filter((r) => !(r.board_state && r.board_state.setupPhase && r.board_state.setupPhase.active));
    if (!rooms.length) { host.innerHTML = '<div class="empty-note">지금 진행 중인 대국이 없어요. 먼저 한 판 시작해 보세요!</div>'; return; }
    host.innerHTML = rooms.map((r) => {
      const ca = characterById(r.cho_avatar || 'kim_yeonggam'), ha = characterById(r.han_avatar || 'park_halmae');
      const sc = r.board_state && r.board_state.board ? calcScore(r.board_state.board) : { cho: 0, han: 0 };
      return `<div class="spec-item" data-id="${esc(r.id)}">
        <div class="mini-av">${avatarImg(ca.id, { alt: '' })}</div><div class="mini-av">${avatarImg(ha.id, { alt: '' })}</div>
        <div class="spec-vs"><b>${esc(r.cho_nick || '초')}</b> ${esc(r.cho_rank || '')} <span style="color:#a4825a">vs</span> <b>${esc(r.han_nick || '한')}</b> ${esc(r.han_rank || '')}
          <span class="spec-sub">점수 초 ${fmt(sc.cho)} : 한 ${fmt(sc.han)} · 방 ${esc(r.room_code)} · ${Number(r.moves ? r.moves.length : 0)}수 진행</span></div>
        <button data-spec="${esc(r.room_code)}">👀 관전</button>
      </div>`;
    }).join('');
    host.querySelectorAll('button[data-spec]').forEach((b) => b.addEventListener('click', () => spectateByCode(b.dataset.spec)));
  } catch (e) { host.innerHTML = '<div class="empty-note">관전 목록을 불러오지 못했어요</div>'; }
}

async function spectateByCode(code) {
  try {
    const room = await getRoomByCode(String(code || '').trim().toUpperCase());
    if (!room) { toast('그런 방을 찾을 수 없어요'); return; }
    spectateRoom(room);
  } catch (e) { toast('관전 입장 실패: ' + (e.message || e)); }
}

function spectateRoom(room) {
  if (!S.profile.nickname || !S.profile.nickname.trim()) ensureNickname();
  const st = deserializeState(room.board_state || createInitialState(), room.turn || 'cho');
  const players = {
    cho: { id: room.cho_id, nick: room.cho_nick || '초', rank: room.cho_rank || '18급', avatar: room.cho_avatar || 'kim_yeonggam', lines: room.cho_lines || null, skin: room.cho_skin || 'wood' },
    han: { id: room.han_id || 'han', nick: room.han_nick || '한', rank: room.han_rank || '18급', avatar: room.han_avatar || 'park_halmae', lines: room.han_lines || null, skin: room.han_skin || 'wood' },
  };
  beginGame({ mode: 'spectate', mySide: null, state: st, players, room });
  S.game.moves = (room.moves || []).slice();
  S.game.over = room.status === 'finished';
  S.game.winner = room.winner || null; S.game.reason = room.end_reason || null;
  S.inCheck = !S.game.over && isKingInCheck(st.board, st.turn);
  renderAll();
  loadSpectatorMessages(room.id);
  startSpectateSync(room);
  toast('👀 관전 모드 — 기물은 조작할 수 없어요');
}

async function loadSpectatorMessages(roomId) {
  try {
    const msgs = await getMessages(roomId, 0);
    S.chat.messages = []; S.chat.lastId = 0;
    for (const m of msgs || []) {
      if (m.id > S.chat.lastId) S.chat.lastId = m.id;
      if ((m.channel || 'players') === 'spectator') S.chat.messages.push(m);
    }
    renderChat();
  } catch (e) { /* ignore */ }
}

function startSpectateSync(room) {
  stopOnlineSync();
  const sync = { roomId: room.id, rt: null, poll: null, ticks: 0, rtConnected: false };
  sync.rt = createRealtime({
    onRoomUpdate: (rec) => { if (rec && rec.id === room.id) handleSpectateRoom(rec); },
    onMessageInsert: (m) => { if (m && m.room_id === room.id && (m.channel || 'players') === 'spectator') handleIncomingMessage(m); },
    onStatus: (ok) => { sync.rtConnected = ok; },
  });
  sync.rt.start();
  sync.poll = setInterval(async () => {
    const g = S.game; if (!g || g.mode !== 'spectate' || !g.room) return;
    sync.ticks++; if (sync.rtConnected && sync.ticks % 4 !== 0) return;
    try {
      const r = await getRoomById(sync.roomId);
      if (r) handleSpectateRoom(r);
      const msgs = await getMessages(sync.roomId, S.chat.lastId);
      (msgs || []).forEach((m) => {
        if ((m.channel || 'players') === 'spectator') handleIncomingMessage(m);
        else if (m.id > S.chat.lastId) S.chat.lastId = m.id;
      });
    } catch (e) { /* ignore */ }
  }, 1500);
  S.online = { sync };
}

function handleSpectateRoom(room) {
  const g = S.game; if (!g || g.mode !== 'spectate' || !g.room || room.id !== g.room.id) return;
  g.room = room;
  if (room.board_state && room.board_state.board) {
    const st = deserializeState(room.board_state, room.turn || 'cho');
    const prevLen = g.moves.length;
    g.state = st; g.moves = (room.moves || []).slice();
    if (g.moves.length > prevLen && g.moves.length) {
      const last = g.moves[g.moves.length - 1];
      S.landed = last.pass ? null : last.to;
      setTimeout(() => { if (S.landed === last.to) { S.landed = null; renderPieces(); } }, 340);
    }
  }
  const wasOver = g.over;
  g.over = room.status === 'finished'; g.winner = room.winner || null; g.reason = room.end_reason || null;
  S.inCheck = !g.over && isKingInCheck(g.state.board, g.state.turn);
  renderAll(); updateHunsuUI();
  if (g.over && !wasOver) toast(room.winner ? `대국 종료 — ${room.winner === 'cho' ? '초' : '한'} 승리!` : '대국 종료 — 무승부!');
}

function goLobbyFromSpec() {
  stopOnlineSync(); stopTimer(); closeModal();
  S.game = null;
  goLobby();
}

function updateNoChatUI() {
  const btn = $('btn-nochat'); if (!btn) return;
  btn.classList.toggle('on', S.noChat);
  btn.setAttribute('aria-pressed', S.noChat ? 'true' : 'false');
  btn.textContent = S.noChat ? '🔕 대화 차단됨' : '🔕 대화 차단';
}
function toggleNoChat() {
  S.noChat = !S.noChat;
  if (S.noChat) { S.chat.unread = 0; updateChatBadge(); }
  updateNoChatUI(); renderChat();
  toast(S.noChat ? '상대 채팅·말풍선을 차단했어요 (장군/대사 연출은 그대로)' : '대화 차단을 해제했어요');
}

// ══════════════════════════ 결과 ══════════════════════════
function reasonLabel(reason, winner, g) {
  const map = {
    checkmate: '외통수로 승부가 났습니다', king_captured: '궁을 잡았습니다', stalemate: '둘 수 있는 수가 없어 외통수!',
    resign: '기권으로 대국이 끝났습니다', score_cho: '점수 판정 (초 우세)', score_han: '점수 판정 (한 우세)',
    draw: '점수 동률 — 무승부', draw_pass: '한수 쉼 무승부', bigjang: '빅장(궁 대치) — 무승부',
    finished: '대국이 종료되었습니다', expired: '방이 만료되었습니다', timeout: '시간 초과 — 시간패!',
  };
  return map[reason] || '대국이 끝났습니다';
}

function finishGame(winner, reason, opts = {}) {
  const g = S.game; if (!g || g.over) return;
  g.over = true; g.winner = winner; g.reason = reason;
  stopTimer(); clearSelection(); S.hint = null; S.landed = null;
  renderAll();
  const sc = calcScore(g.state.board);
  let outcome = null;
  if (g.mode !== 'local') {
    const me = g.mySide || 'cho';
    outcome = winner === null ? 'draw' : (winner === me ? 'win' : 'loss');
  }
  // 급수(18급→9단)·랭크 포인트는 오직 온라인 1:1 대전(방 코드·빠른 매칭) 결과에서만 변동.
  // AI 연습전(ai)·로컬 2인(local)은 절대 반영하지 않는다.
  const ranked = (g.mode === 'online' || g.mode === 'bot');
  let rankRes = null;
  if (outcome && ranked) {
    rankRes = applyGameResult(S.rank, outcome, { online: true });
    S.rank = rankRes.rank;
  }
  S.gamesFinished += 1; lsSet(GAMES_KEY, String(S.gamesFinished));
  if (g.mode === 'ai') { S.aiGamesFinished += 1; lsSet(AI_GAMES_KEY, String(S.aiGamesFinished)); } // AI 연습전 2판 종료마다 광고 1회
  S.trialAvatar = null; // 체험은 1판만
  if (outcome === 'win') Audio.playWin(); else if (outcome === 'loss') Audio.playLose();
  g.resultShown = true;
  // 유료(히든) 캐릭터 승리 세레모니: 내가 이겼을 때(로컬은 승자) 히든 캐릭터면 결과 모달 전에 중앙 세레모니
  //  · 외통수(체크메이트·궁 포획·스테일메이트) = mate(약 3.4초, 화려) / 기권·시간승·일반 승 = normal(약 2.4초)
  const ceremony = ceremonyFor(g, winner, reason, outcome);
  setTimeout(() => {
    if (S.game !== g) return;
    if (ceremony) {
      playVictoryCeremony(ceremony.char, ceremony.kind, { onDone: () => { if (S.game === g) showResultModal({ outcome, winner, reason, sc, rankRes }); } });
    } else {
      showResultModal({ outcome, winner, reason, sc, rankRes });
    }
  }, opts.delay ?? 480);
}

/** 승리 세레모니 대상 판정 — 유료 히든(char.hidden)만. 무료 캐릭터는 null(기존 결과 모달 유지). */
function ceremonyFor(g, winner, reason, outcome) {
  if (!winner || !g.players) return null;
  let side = null;
  if (g.mode === 'local') {
    side = winner; // 로컬 2인: 이긴 쪽 캐릭터가 세레모니
  } else {
    const me = g.mySide || 'cho';
    if (outcome !== 'win' || winner !== me) return null; // 내가 이겼을 때만
    side = me;
  }
  const pl = g.players[side] || {};
  const ch = characterById(pl.avatar || (side === 'cho' ? 'kim_yeonggam' : 'park_halmae'));
  if (!ch.hidden) return null;
  return { char: ch, kind: ceremonyKindForReason(reason), side };
}

function showResultModal({ outcome, winner, reason, sc, rankRes }) {
  const g = S.game;
  const label = outcome === 'win' ? '승리' : outcome === 'loss' ? '패배' : outcome === 'draw' ? '무승부' : (winner ? (winner === 'cho' ? '초 승리' : '한 승리') : '무승부');
  const cls = outcome === 'win' ? 'win' : outcome === 'loss' ? 'lose' : outcome === 'draw' ? 'draw' : (winner ? 'win' : 'draw');
  const maxS = 73.5;
  const choPct = Math.min(100, (sc.cho / maxS) * 100), hanPct = Math.min(100, (sc.han / maxS) * 100);
  let rankHtml = '';
  if (rankRes && rankRes.applied) {
    const r = rankRes;
    rankHtml = `<div class="result-rank" id="result-rank">
      <div class="result-rank-top">
        <span class="rank-badge ${r.before.level >= 18 ? 'dan' : ''}">${esc(r.before.label)}</span>
        ${r.promoted || r.demoted ? `<span style="font-weight:900;color:#a4825a">→</span><span class="rank-badge ${r.after.level >= 18 ? 'dan' : ''} gold">${esc(r.after.label)}</span>` : ''}
        <span class="delta ${r.delta >= 0 ? 'plus' : 'minus'}">${r.delta >= 0 ? '+' : ''}${r.delta}pt</span>
      </div>
      <div class="rr-gauge"><div class="progress-track"><div class="progress-fill" id="rr-fill"></div></div>
        <div class="rr-labels"><span id="rr-left">${esc(r.before.label)} ${r.before.points}pt</span><span id="rr-right">${r.promoted ? '승급!' : (nextRankName(r.after.level) ? '다음 ' + esc(nextRankName(r.after.level)) : '최고 급수')}</span></div>
      </div>
      ${r.promotionText ? `<div class="promote-banner ${r.demoted ? 'demote' : ''}" id="promote-banner">${r.promoted ? '🎉 ' : ''}${esc(r.promotionText)}</div>` : ''}
    </div>`;
  }
  const againLabel = g.mode === 'online' ? '다시 하기' : '다시 하기';
  // 연습 대국(AI 연습전·로컬 2인)은 급수·포인트를 반영하지 않는다는 배지
  const isPractice = g.mode !== 'online' && g.mode !== 'bot';
  const practiceHtml = isPractice
    ? `<div class="practice-badge" id="practice-badge">${g.mode === 'local' ? '👥 로컬 2인' : '🤖 AI 연습전'} · 연습 대국 — 급수 미반영</div>`
    : '';
  const choPl = g.players && g.players.cho ? g.players.cho : {};
  const hanPl = g.players && g.players.han ? g.players.han : {};
  const choAv = choPl.avatar || 'kim_yeonggam', hanAv = hanPl.avatar || 'park_halmae';
  const avAura = (id) => (characterById(id).hidden && isUnlocked(id)) ? 'aura' : '';
  const avatarsHtml = `<div class="result-avatars">
      <div class="ra-side"><div class="avatar-frame ${avAura(choAv)}">${avatarImg(choAv)}</div><span class="ra-nick">${esc(choPl.nick || '초')}</span></div>
      <span class="ra-vs">VS</span>
      <div class="ra-side"><div class="avatar-frame ${avAura(hanAv)}">${avatarImg(hanAv)}</div><span class="ra-nick">${esc(hanPl.nick || '한')}</span></div>
    </div>`;
  // 승리/패배 한마디 — 캐릭터 19종 고유 말투 (내 진영 캐릭터 기준 · 로컬은 승자 캐릭터 · 무승부는 draw)
  const quipSide = g.mySide ? g.mySide : (winner || 'cho');
  const quipPl = (g.players && g.players[quipSide]) || {};
  const quipChar = characterById(quipPl.avatar || 'kim_yeonggam');
  const quipKind = outcome === 'loss' ? 'lose' : outcome === 'draw' ? 'draw' : (winner === null ? 'draw' : 'win');
  const quip = (quipChar.talk && quipChar.talk[quipKind]) || '';
  const quipHtml = quip ? `<div class="result-quip" id="result-quip"><div class="avatar-frame">${avatarImg(quipChar.id, { alt: '' })}</div><div class="rq-body"><b class="rq-name">${esc(quipChar.name)}</b><span class="rq-text" id="result-quip-text">“${esc(quip)}”</span></div></div>` : '';
  openModal(`<div class="modal-card result-card" id="modal-result">
    <div class="result-stamp ${cls}">${label}</div>
    ${avatarsHtml}
    <div class="result-reason">${esc(reasonLabel(reason, winner, g))}</div>
    ${quipHtml}
    ${practiceHtml}
    <div class="score-compare">
      <div class="score-row cho"><span class="who">초 楚</span><div class="bar"><i id="res-bar-cho"></i></div><span class="val">${fmt(sc.cho)}점</span></div>
      <div class="score-row han"><span class="who">한 漢</span><div class="bar"><i id="res-bar-han"></i></div><span class="val">${fmt(sc.han)}점 <small>(+1.5 덤)</small></span></div>
    </div>
    ${rankHtml}
    <div class="btn-row">
      <button class="btn primary" id="btn-again">${againLabel}</button>
      <button class="btn" id="btn-lobby">로비로</button>
    </div>
  </div>`, { dismissible: false });

  requestAnimationFrame(() => {
    if ($('res-bar-cho')) $('res-bar-cho').style.width = choPct + '%';
    if ($('res-bar-han')) $('res-bar-han').style.width = hanPct + '%';
    if (rankRes && rankRes.applied) {
      const fill = $('rr-fill');
      if (fill) {
        fill.style.width = rankRes.before.points + '%';
        const target = rankRes.promoted ? 100 : rankRes.after.points;
        requestAnimationFrame(() => { fill.style.width = target + '%'; });
        if (rankRes.promoted) {
          setTimeout(() => {
            const f = $('rr-fill');
            if (f) { f.style.transition = 'none'; f.style.width = rankRes.after.points + '%'; }
            if ($('rr-left')) $('rr-left').textContent = `${rankRes.after.label} ${rankRes.after.points}pt`;
            fireConfetti();
            Audio.playPromote();
          }, 1250);
        }
      }
    }
  });

  $('btn-again').onclick = () => { closeModal(); doRematch(); };
  $('btn-lobby').onclick = () => { closeModal(); goHome(); };
}

function doRematch() {
  const g = S.game; if (!g) return;
  if (g.mode === 'online') { if (!ensureStarForMatch()) return; maybeAd(() => onlineRematch()); return; }
  if (g.mode === 'ai') { const lv = g.level; maybeAdAI(() => startAI(lv)); return; }
  if (g.mode === 'local') { maybeAd(() => startLocal()); return; }
  if (g.mode === 'bot') { const room = g.room; if (!ensureStarForMatch()) return; maybeAd(() => startBotGame(room)); return; }
}

function fireConfetti() {
  const colors = ['#f6cf5c', '#e8812c', '#3fae86', '#e05a4a', '#5b8ad6', '#ffd97a'];
  for (let i = 0; i < 40; i++) {
    const el = document.createElement('div');
    el.className = 'confetti-piece';
    el.style.left = (Math.random() * 100) + 'vw';
    el.style.top = '-20px';
    el.style.background = colors[Math.floor(Math.random() * colors.length)];
    el.style.setProperty('--dur', (1.2 + Math.random() * 1.2).toFixed(2) + 's');
    el.style.animationDelay = (Math.random() * 0.4).toFixed(2) + 's';
    el.style.borderRadius = Math.random() < 0.4 ? '50%' : '2px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }
}

// ── [android-native] Capacitor AdMob + Google Play Billing 브리지 연결 (www/native/native-bridge.js) ──
// 일반 웹(dist/·surge)에서는 window.__TAPGOL_NATIVE__ 가 없어 모든 헬퍼가 기존 동작으로 폴백합니다.
function __nativeAdsApi() { return (typeof window !== 'undefined' && window.__TAPGOL_NATIVE_ADS__) ? window.__TAPGOL_NATIVE_ADS__ : null; }
function __nativeBillingApi() { return (typeof window !== 'undefined' && window.__TAPGOL_NATIVE__) ? window.__TAPGOL_NATIVE__ : null; }
function __nativeBuy(key, label) {
  const api = __nativeBillingApi();
  if (!api || typeof api.purchaseByKey !== 'function') return false;
  api.purchaseByKey(key).then((r) => {
    if (r && r.ok) toast(`✅ 결제 완료! ${label || ''}${r.alreadyOwned ? ' (보유 복원)' : ''}`);
    else if (r && r.cancelled) toast('결제를 취소했어요');
    else toast(`결제할 수 없어요 (${(r && r.reason) || 'ERROR'})`);
  }).catch((e) => toast(`결제 실패: ${(e && e.message) || e}`));
  return true;
}

// ══════════════════════════ 전면 광고 ══════════════════════════
function adFreeActive() { return isAdFree() || lsGet(VIP_KEY) === '1'; }

/** AI 연습전 전면 광고: 2판 종료마다 1번 — 1판째 면제, 2판째 표시, 3판째 면제, 4판째 표시…
 *  (종료 판 수 기준: aiGamesFinished=1 → 면제, 2 → 표시, 3 → 면제, 4 → 표시) */
function aiAdDue() {
  if (adFreeActive()) return false;
  return S.aiGamesFinished >= 2 && S.aiGamesFinished % 2 === 0;
}
function maybeAdAI(next) {
  if (!aiAdDue()) { next(); return; }
  showAdOverlay(next);
}

function maybeAd(next) {
  if (isAdFree() || S.gamesFinished < 2) { next(); return; }
  showAdOverlay(next);
}

function showAdOverlay(onDone) {
  const __na = __nativeAdsApi();
  if (__na && typeof __na.showInterstitial === 'function' && !window.__tapgolAdFallback) {
    window.__tapgolAdFallback = true;
    Promise.resolve(__na.showInterstitial()).then((r) => {
      window.__tapgolAdFallback = false;
      if (r && r.shown) { onDone && onDone(); return; }
      showAdOverlay(onDone); // 네이티브 광고 실패 → 기존 3초 오버레이로 폴백
    }).catch(() => { window.__tapgolAdFallback = false; showAdOverlay(onDone); });
    return;
  }
  if ($('ad-overlay')) return;
  const el = document.createElement('div');
  el.id = 'ad-overlay';
  el.className = 'ad-overlay';
  el.innerHTML = `<div class="ad-box">
    <div class="ad-label">광고 · 탑골 상점</div>
    <div class="ad-art">🀄<br><b>탑골 장기왕</b><span>광고를 보고 계속 두세요!</span></div>
    <div class="ad-count" id="ad-count">3</div>
    <button class="btn primary ad-close" id="ad-close" disabled>광고 닫기</button>
    <button class="ghost-btn ad-remove" id="ad-remove">광고 제거하기 ₩5,900</button>
  </div>`;
  document.body.appendChild(el);
  let remain = 3;
  const numEl = $('ad-count'), closeBtn = $('ad-close');
  const timer = setInterval(() => {
    remain -= 1;
    if (remain <= 0) {
      clearInterval(timer);
      numEl.textContent = '광고 종료';
      closeBtn.disabled = false;
      closeBtn.textContent = '닫고 대국 시작 ▶';
    } else numEl.textContent = String(remain);
  }, 1000);
  closeBtn.onclick = () => {
    if (closeBtn.disabled) return;
    clearInterval(timer); el.remove(); onDone && onDone();
  };
  $('ad-remove').onclick = () => { openShopModal(); };
}

// ══════════════════════════ 토스트 ══════════════════════════
let toastTimer = null;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

// ══════════════════════════ 친구 초대 공유 ══════════════════════════
function inviteUrl(code) { return `${location.origin}${location.pathname}?room=${encodeURIComponent(code)}`; }
function inviteText(code) { return `탑골 장기왕 : 진짜 장기의 시작 — 한 판 두자! 방 코드 ${code}`; }
function updateInviteLinks() {
  const panel = $('waiting-panel');
  if (!panel || panel.classList.contains('hidden')) return;
  const code = $('waiting-code').textContent.trim();
  const sms = $('btn-send-sms');
  if (sms) sms.href = `sms:?body=${encodeURIComponent(inviteText(code) + ' ' + inviteUrl(code))}`;
}
async function copyText(textToCopy) {
  try { await navigator.clipboard.writeText(textToCopy); return true; } catch { /* fallthrough */ }
  try {
    const ta = document.createElement('textarea'); ta.value = textToCopy; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); return true;
  } catch { return false; }
}
async function shareInvite() {
  const code = $('waiting-code').textContent.trim();
  const url = inviteUrl(code), text = inviteText(code);
  try {
    if (navigator.share) { await navigator.share({ title: '탑골 장기왕 : 진짜 장기의 시작', text, url }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const ok = await copyText(`${text} ${url}`);
  toast(ok ? '초대 링크를 복사했어요! 카톡·문자로 붙여넣어 보내세요' : `초대 링크: ${url}`);
}
async function copyInviteLink() {
  const code = $('waiting-code').textContent.trim();
  const url = inviteUrl(code);
  const ok = await copyText(url);
  toast(ok ? '초대 링크를 복사했어요: ' + url : '링크: ' + url);
}

/** ?room=XXXXXX 초대 링크 자동 입장 */
function handleInviteParam(code, spectate = false) {
  $('join-code-input').value = code;
  if (!S.profile.nickname || !S.profile.nickname.trim()) {
    openModal(`<div class="modal-card" id="modal-invite">
      <h3 class="modal-title">🎉 친구 초대!</h3>
      <p class="modal-sub">방 코드 <b>${esc(code)}</b> · 닉네임을 정하고 바로 입장하세요</p>
      <div class="cv-field"><label>닉네임 <span>최대 12자</span></label><input id="invite-nick" maxlength="12" placeholder="예: 탑골고수" value="" /></div>
      <div class="btn-row"><button class="btn" id="invite-cancel">나가기</button><button class="btn green" id="invite-join">입장하기</button></div>
    </div>`);
    $('invite-cancel').onclick = () => { closeModal(); history.replaceState(null, '', location.pathname); };
    const doJoin = () => {
      const n = ($('invite-nick').value || '').trim().slice(0, 12) || ('탑골용사' + Math.floor(10 + Math.random() * 89));
      S.profile.nickname = n; saveProfile(S.profile);
      const inp = $('nickname-input'); if (inp && !isNickLocked()) inp.value = n;
      closeModal(); renderHome();
      withLockedNickname(() => { goLobby(); if (spectate) spectateByCode(code); else joinByCode(code); });
    };
    $('invite-join').onclick = doJoin;
    $('invite-nick').addEventListener('keydown', (e) => { if (e.key === 'Enter') doJoin(); });
    return;
  }
  withLockedNickname(() => { goLobby(); if (spectate) { spectateByCode(code); return; } setLobbyStatus('초대 링크로 입장하는 중…'); joinByCode(code); });
}

// ══════════════════════════ 이벤트 바인딩 ══════════════════════════
function bindEvents() {
  // 홈
  $('nickname-input').addEventListener('input', (e) => {
    if (isNickLocked()) { e.target.value = S.profile.nickname; return; }
    S.profile.nickname = e.target.value.trim().slice(0, 12);
    saveProfile(S.profile);
    if (!S.nick || S.nick.for !== normalizeNick(e.target.value)) S.nick = { for: null, status: null };
    updateNickUI();
  });
  $('btn-nick-check').addEventListener('click', () => { Audio.playSelect(); doNickCheck(); });
  $('btn-nick-confirm').addEventListener('click', () => {
    const name = normalizeNick($('nickname-input').value);
    if (!(S.nick && S.nick.for === name && (S.nick.status === 'ok' || S.nick.status === 'mine'))) return;
    Audio.playSelect(); S.afterNickConfirm = null; openNickConfirmModal(name);
  });
  $('btn-nick-change').addEventListener('click', () => { Audio.playSelect(); openNickChangeModal(); });
  $('btn-custom-voice').addEventListener('click', () => { Audio.playSelect(); openCustomVoiceModal(); });
  $('btn-shop').addEventListener('click', () => { Audio.playSelect(); openShopModal(); });
  $('wallet-stars').addEventListener('click', () => { Audio.playSelect(); openStarModal({ shortage: false }); });
  $('wallet-coins').addEventListener('click', () => { Audio.playSelect(); openShopModal({ focus: 'coins' }); });
  $('wallet-attend').addEventListener('click', () => { Audio.playSelect(); openAttendanceModal(); });
  $('btn-char-select').addEventListener('click', () => { Audio.playSelect(); openCharSelectModal(); });
  $('btn-home-sound').addEventListener('click', () => {
    const m = Audio.toggleMuted(); setVoiceEnabled(!m);
    if (m) { stopVoicePlayback(); try { window.speechSynthesis?.cancel?.(); } catch { /* ignore */ } }
    renderToolbar(); renderHome();
    toast(m ? '🔇 소리를 껐어요' : '🔊 소리를 켰어요');
  });
  $('btn-skins').addEventListener('click', () => { Audio.playSelect(); openSkinModal(); });
  $('btn-invite-share').addEventListener('click', shareInvite);
  $('btn-copy-link').addEventListener('click', copyInviteLink);
  $('btn-ai-practice').addEventListener('click', () => { Audio.playSelect(); openAiPracticeModal(); });
  $('btn-local').addEventListener('click', () => { Audio.playSelect(); maybeAd(() => startLocal()); });
  $('btn-online-match').addEventListener('click', () => { Audio.playSelect(); withLockedNickname(() => { if (!ensureStarForMatch()) return; goLobby(); quickMatch(); }); });
  $('btn-online-create').addEventListener('click', () => { Audio.playSelect(); withLockedNickname(() => { if (!ensureStarForMatch()) return; goLobby(); createRoomAndWait(false); }); });
  const goJoinFromHome = () => {
    const code = ($('home-join-code').value || '').trim().toUpperCase();
    withLockedNickname(() => { if (!ensureStarForMatch()) return; goLobby(); joinByCode(code); });
  };
  $('btn-online-join').addEventListener('click', () => { Audio.playSelect(); goJoinFromHome(); });
  $('home-join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') goJoinFromHome(); });
  $('btn-online-spectate').addEventListener('click', () => {
    Audio.playSelect();
    withLockedNickname(() => {
      goLobby();
      setTimeout(() => { const el = $('spec-list'); try { el && el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* ignore */ } }, 60);
    });
  });
  $('lobby-back').addEventListener('click', () => goHome());
  $('btn-quick-match').addEventListener('click', () => { Audio.playSelect(); quickMatch(); });
  $('btn-create-room').addEventListener('click', () => { Audio.playSelect(); createRoomAndWait(false); });
  $('btn-join-code').addEventListener('click', () => { Audio.playSelect(); joinByCode(); });
  $('join-code-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinByCode(); });
  $('btn-cancel-wait').addEventListener('click', cancelWait);
  $('btn-refresh-spec').addEventListener('click', () => { Audio.playSelect(); refreshSpecList(); });
  $('btn-hunsu').addEventListener('click', () => openHunsuModal());
  $('btn-leave-spec').addEventListener('click', () => goLobbyFromSpec());
  $('btn-copy-code').addEventListener('click', async () => {
    const code = $('waiting-code').textContent;
    try { await navigator.clipboard.writeText(code); toast('방 코드를 복사했어요: ' + code); } catch { toast('방 코드: ' + code); }
  });

  // 보드 클릭
  $('layer-marks').addEventListener('click', (e) => {
    const hit = e.target.closest('.hit');
    if (hit) onSquareClick(Number(hit.dataset.idx));
  });
  // 툴바
  $('toolbar').addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'undo') doUndo();
    else if (act === 'pass') doPass();
    else if (act === 'hint') doHint();
    else if (act === 'resign') doResign();
    else if (act === 'record') openRecordModal();
    else if (act === 'mute') {
      const m = Audio.toggleMuted(); setVoiceEnabled(!m);
      if (m) { stopVoicePlayback(); try { window.speechSynthesis?.cancel?.(); } catch { /* ignore */ } }
      renderToolbar(); toast(m ? '🔇 전체 음소거 (자막·이펙트는 그대로 나와요)' : '🔊 소리 켜짐');
    }
  });
  // 채팅
  $('chat-toggle').addEventListener('click', () => toggleChatPanel());
  $('btn-nochat').addEventListener('click', () => toggleNoChat());
  $('chat-form').addEventListener('submit', (e) => { e.preventDefault(); const v = $('chat-input').value; $('chat-input').value = ''; sendChat(v); });
  $('btn-report').addEventListener('click', () => openReportModal());
  $('btn-block').addEventListener('click', () => confirmBlock());
  renderQuickChips();

  // ESC로 모달 닫기 (결과/컨펌 제외하되 안전하게 dismissible 모달만)
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('modal-root').classList.contains('hidden') && !$('modal-result') && !$('ad-overlay')) closeModal(); });
  window.addEventListener('resize', () => { if (S.game) renderAll(); });
  document.addEventListener('pointerdown', () => { try { if (window.speechSynthesis) window.speechSynthesis.getVoices(); } catch { /* ignore */ } }, { once: true });
}

// ══════════════════════════ 초기화 ══════════════════════════
function initBoardSizing() {
  const board = $('board');
  const apply = () => { const w = board.clientWidth; if (w) board.style.setProperty('--cell', (w / 9) + 'px'); };
  apply();
  if (window.ResizeObserver) new ResizeObserver(apply).observe(board);
  window.addEventListener('resize', apply);
}

function init() {
  S.rank = loadRank(); S.profile = loadProfile();
  getUid();
  bindEvents();
  initBoardSizing();
  setVoiceEnabled(!Audio.isMuted());
  const tm = $('tool-mute'); if (tm) tm.textContent = Audio.isMuted() ? '🔇 음소거' : '🔊 소리';
  loadVoiceManifest();
  renderHome();
  boardSVG();
  // 별 자동 충전 타이머(30분마다 1개) — 홈에 있는 동안 1초마다 갱신
  setInterval(() => { if (S.screen === 'home') renderWallet(); }, 1000);
  setInterval(() => { if (S.game && S.game.mode === 'spectate') updateHunsuUI(); }, 1000);
  const params = new URLSearchParams(location.search);
  const roomParam = (params.get('room') || '').trim().toUpperCase();
  const specParam = params.get('spectate') === '1';
  if (roomParam) setTimeout(() => handleInviteParam(roomParam, specParam), 60);

  // 테스트/향후 Google Play Billing 연동용 훅
  window.__TAPGOL__ = {
    // 테스트용: 현재 대국 판을 원하는 국면으로 즉시 세팅
    setPosition(pieces, turn = 'cho') {
      const g = S.game; if (!g) return;
      const board = new Array(W * H).fill(null);
      for (const p of pieces) board[idx(p.x, p.y)] = { s: p.s, t: p.t };
      g.state = { ...g.state, board, turn, lastMove: null, passCount: 0 };
      g.moves = []; g.history = [];
      clearSelection(); S.hint = null; S.landed = null;
      renderAll(); resetTimer();
    },
    timeLeft(ms) { S.timer.start = performance.now() - (S.timer.duration - ms); tickTimer(); },
    setTimerSec(sec) { if (S.game) { S.game.state = { ...S.game.state, timerSec: sec }; applyGameTimer(); renderAll(); resetTimer(); } },
    grant(product) {
      if (product === 'adfree') lsSet(AD_FREE_KEY, '1');
      else if (product === 'voice') lsSet(VOICE_UNLOCK_KEY, '1');
      else if (product === 'vip') { lsSet(VIP_KEY, '1'); lsSet(AD_FREE_KEY, '1'); lsSet(VOICE_UNLOCK_KEY, '1'); }
      else if (product === 'hiddenpack') saveUnlocked([...loadUnlocked(), ...HIDDEN_PACK_IDS]);
      else if (product === 'hiddenallpack') saveUnlocked(HIDDEN_CHARACTERS.map((c) => c.id));
      else if (typeof product === 'string' && product.startsWith('hidden:')) unlockCharacter(product.slice(7));
      else if (product === 'skinpack') saveUnlockedSkins(SKINS.filter((x) => x.paid).map((x) => x.id));
      else if (typeof product === 'string' && product.startsWith('skin:')) unlockSkin(product.slice(5));
      else if (typeof product === 'string' && product.startsWith('skinuse:')) setSelectedSkin(product.slice(8));
      else if (typeof product === 'string' && product.startsWith('hunsu:')) setHunsuCount(getHunsuCount() + (parseInt(product.slice(6), 10) || 0));
      else if (product === 'nickticket') addNickTickets(1);
      else if (typeof product === 'string' && product.startsWith('nickticket:')) addNickTickets(parseInt(product.slice(11), 10) || 0);
      else if (typeof product === 'string' && product.startsWith('coin:')) addCoins(parseInt(product.slice(5), 10) || 0);
      else if (typeof product === 'string' && product.startsWith('star:')) addStars(parseInt(product.slice(5), 10) || 0);
      renderHome();
    },
    state() {
      return {
        screen: S.screen, rank: S.rank, profile: S.profile, gamesFinished: S.gamesFinished,
        nicknameLocked: isNickLocked(), nickTickets: getNickTickets(), nick: S.nick,
        game: S.game ? { mode: S.game.mode, over: S.game.over, winner: S.game.winner, reason: S.game.reason, turn: S.game.state.turn, moves: S.game.moves.length, mySide: S.game.mySide, setupActive: !!(S.setupPhase && S.setupPhase.active), setup: S.game.state.setup || null } : null,
        setup: S.setupPhase ? { active: S.setupPhase.active, mode: S.setupPhase.mode, mySide: S.setupPhase.mySide, pick: S.setupPhase.pick, oppPick: S.setupPhase.oppPick, confirmed: S.setupPhase.confirmed, oppConfirmed: S.setupPhase.oppConfirmed, deadline: S.setupPhase.deadline } : null,
        chatCount: S.chat.messages.length, noChat: S.noChat, trialAvatar: S.trialAvatar,
        stars: getStars(), starMax: STAR_MAX, starNextMs: msToNextStar(), coins: getCoins(),
        attendance: attendanceStatus(), aiGamesFinished: S.aiGamesFinished,
        quickChips: myQuickChips(), ceremony: getCeremonyState(),
      };
    },
    skipCeremony,
    S,
  };
}

init();
