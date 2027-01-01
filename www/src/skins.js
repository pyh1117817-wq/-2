// 탑골 장기왕 · 장기알 스킨 12종 (기본 1종 무료 + 유료 11종)
// - 각 플레이어 본인 기물(초 또는 한)에만 개별 적용됩니다. 장기판 배경은 기본 비자나무 판 유지.
// - 해금: localStorage 'janggi_unlocked_skins' (JSON 배열) / 선택: 'janggi_selected_skin'

export const SKIN_UNLOCK_KEY = 'janggi_unlocked_skins';
export const SKIN_SELECT_KEY = 'janggi_selected_skin';
export const SKIN_PACK_PRICE = 11900;

// fx: 장군/멍군/외통수 이펙트 테마 (해당 수를 둔 플레이어의 스킨 기준)
//   ring / ring2: 파동 링 색상, glow: 링 글로우, particles: 파티클 색상,
//   stamp: 스탬프 CSS 클래스 접미사, vignette: 비네트 box-shadow, shape: 'circle' | 'square'
export const SKINS = [
  {
    id: 'wood', name: '전통 비자나무', price: 0, paid: false, desc: '따뜻한 비자나무 + 청녹/붉은 팔각 장기알',
    fx: { ring: '#e03a2a', ring2: '#ff8a3c', glow: 'rgba(255,70,40,.85)', particles: ['#c9985a', '#e8c48a', '#a8763c', '#fff1d0'], stamp: 'fx-wood', vignette: 'inset 0 0 0 5px rgba(224,40,28,.95), inset 0 0 55px 18px rgba(235,35,22,.55)', shape: 'circle' },
  },
  {
    id: 'celadon', name: '청자·백자 도자기', price: 2200, paid: true, desc: '고려청자 비취색(초) / 백자 진홍(한) 도자기 광택',
    fx: { ring: '#3fb99a', ring2: '#bfeee0', glow: 'rgba(90,210,180,.9)', particles: ['#bfeee0', '#7fd6bd', '#e8fff8', '#3fae94'], stamp: 'fx-celadon', vignette: 'inset 0 0 0 5px rgba(70,185,155,.95), inset 0 0 55px 18px rgba(110,215,190,.5)', shape: 'circle' },
  },
  {
    id: 'neon', name: '네온 사이버', price: 2200, paid: true, desc: '다크 슬레이트 판 위 시안/마젠타 네온 발광',
    fx: { ring: '#37f4ff', ring2: '#ff4fd8', glow: 'rgba(70,240,255,.95)', particles: ['#37f4ff', '#ff4fd8', '#9d7bff', '#ffffff'], stamp: 'fx-neon', vignette: 'inset 0 0 0 5px rgba(60,240,255,.95), inset 0 0 60px 20px rgba(255,79,216,.5)', shape: 'square' },
  },
  {
    id: 'jade', name: '황금 용상 옥알', price: 2900, paid: true, desc: '황금 테두리 + 비취옥/적옥 고급 광택',
    fx: { ring: '#f6cf5c', ring2: '#ffe9a0', glow: 'rgba(246,207,92,.95)', particles: ['#ffe9a0', '#f6cf5c', '#c99a1e', '#fffbe8'], stamp: 'fx-gold', vignette: 'inset 0 0 0 6px rgba(246,200,60,.98), inset 0 0 70px 22px rgba(255,170,30,.55)', shape: 'circle' },
  },
  {
    id: 'bottlecap', name: '병뚜껑 장기알', price: 2200, paid: true, desc: '초록 금속 병뚜껑(초) / 아이보리 막걸리 뚜껑(한)',
    fx: { ring: '#2fa85a', ring2: '#f4e6a8', glow: 'rgba(90,220,130,.9)', particles: ['#6be08f', '#fff6c8', '#2f9b54', '#ffffff'], stamp: 'fx-bottlecap', vignette: 'inset 0 0 0 5px rgba(60,185,100,.95), inset 0 0 55px 18px rgba(240,230,160,.5)', shape: 'circle' },
  },
  {
    id: 'rustic', name: '거친 수제 나무알', price: 1900, paid: true, desc: '삐뚤빼뚤 손깎기 옹이 나무 + 투박한 붓글씨',
    fx: { ring: '#8a5a2c', ring2: '#c9985a', glow: 'rgba(140,95,50,.85)', particles: ['#8a5a34', '#c9985a', '#5a3418', '#e8d0a8'], stamp: 'fx-rustic', vignette: 'inset 0 0 0 5px rgba(120,75,35,.95), inset 0 0 55px 18px rgba(90,55,20,.5)', shape: 'circle' },
  },
  {
    id: 'pebble', name: '신문지 돌멩이', price: 1500, paid: true, desc: '납작한 자갈/바둑돌 + 매직으로 쓴 한자',
    fx: { ring: '#55606e', ring2: '#9aa6b5', glow: 'rgba(110,125,145,.85)', particles: ['#d9d6cf', '#9d9a92', '#7a7770', '#2b356e'], stamp: 'fx-pebble', vignette: 'inset 0 0 0 5px rgba(90,100,115,.95), inset 0 0 55px 18px rgba(60,70,90,.45)', shape: 'circle' },
  },
  {
    id: 'banchan', name: '단무지·고추장알', price: 1900, paid: true, desc: '샛노란 단무지(초) / 진한 고추장(한)',
    fx: { ring: '#e0311f', ring2: '#ffe14d', glow: 'rgba(255,120,40,.9)', particles: ['#ff5a3c', '#ffd94a', '#b3261e', '#fff3b0'], stamp: 'fx-banchan', vignette: 'inset 0 0 0 5px rgba(235,60,35,.95), inset 0 0 55px 18px rgba(255,210,60,.5)', shape: 'circle' },
  },
  {
    id: 'coin', name: '금·은 동전알', price: 2200, paid: true, desc: '황동 금화(초) / 백금 은화(한) 톱니 테두리',
    fx: { ring: '#e8b53a', ring2: '#cfd8e6', glow: 'rgba(246,207,92,.95)', particles: ['#ffe9a0', '#d9a520', '#eef3fa', '#9aa8bc'], stamp: 'fx-coin', vignette: 'inset 0 0 0 5px rgba(232,181,58,.95), inset 0 0 55px 18px rgba(200,215,235,.55)', shape: 'circle' },
  },
  {
    id: 'pixel', name: '8비트 픽셀알', price: 2200, paid: true, desc: '도트 픽셀 감성 레트로 장기알',
    fx: { ring: '#35d07f', ring2: '#ff5a6e', glow: 'rgba(53,208,127,.95)', particles: ['#35d07f', '#ff5a6e', '#ffe066', '#ffffff'], stamp: 'fx-pixel', vignette: 'inset 0 0 0 6px rgba(53,208,127,.95), inset 0 0 55px 18px rgba(255,90,110,.45)', shape: 'square' },
  },
  {
    id: 'jelly', name: '마블 젤리알', price: 1900, paid: true, desc: '반짝이는 투명 젤리·사탕 광택',
    fx: { ring: '#ff6fb0', ring2: '#7de8ff', glow: 'rgba(255,120,190,.9)', particles: ['#ff6fb0', '#7de8ff', '#ffe066', '#b48cff', '#ffffff'], stamp: 'fx-jelly', vignette: 'inset 0 0 0 5px rgba(255,120,185,.95), inset 0 0 60px 20px rgba(125,232,255,.5)', shape: 'circle' },
  },
  {
    id: 'obsidian', name: '흑금패', price: 2900, paid: true, desc: '검은 흑요석 표면 + 순금 한자 음각',
    fx: { ring: '#f6cf5c', ring2: '#8e7bff', glow: 'rgba(246,207,92,.95)', particles: ['#f6cf5c', '#ffe9a0', '#8e7bff', '#3a3f4a'], stamp: 'fx-gold', vignette: 'inset 0 0 0 6px rgba(246,200,60,.98), inset 0 0 70px 22px rgba(120,100,255,.45)', shape: 'circle' },
  },
];

export function skinById(id) { return SKINS.find((s) => s.id === id) || SKINS[0]; }

export function loadUnlockedSkins() {
  try {
    const a = JSON.parse(localStorage.getItem(SKIN_UNLOCK_KEY) || '[]');
    return Array.isArray(a) ? a : [];
  } catch { return []; }
}
export function saveUnlockedSkins(ids) {
  try { localStorage.setItem(SKIN_UNLOCK_KEY, JSON.stringify(Array.from(new Set(ids)))); } catch { /* ignore */ }
}
export function isSkinUnlocked(id) { const s = skinById(id); return !s.paid || loadUnlockedSkins().includes(id); }
export function unlockSkin(id) { const a = loadUnlockedSkins(); if (!a.includes(id)) { a.push(id); saveUnlockedSkins(a); } }
export function getSelectedSkin() {
  try { const s = localStorage.getItem(SKIN_SELECT_KEY); return s && SKINS.some((x) => x.id === s) ? s : 'wood'; } catch { return 'wood'; }
}
export function setSelectedSkin(id) { try { localStorage.setItem(SKIN_SELECT_KEY, id); } catch { /* ignore */ } }

export const SKIN_TYPES = ['k', 'r', 'c', 'n', 'e', 'a', 'p'];
