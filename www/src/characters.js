// ── 캐릭터 정의 (역동적 HD 일러스트 19종 · assets/art/avatar_*.webp) ────────────
// 무료 5종 + 히든 14종(개별 ₩2,200 · 외계 장기왕 ₩3,200 · 제갈량·흑염 사무라이 ₩4,900 · hidden: true → 잠금 상태(선명한 일러스트 + 🔒 가격 배지 + 이름 + 🔊 미리 듣기), localStorage 'janggi_unlocked_avatars'로 해금)
// voice: { pitch, rate, check, munggun, mate } — 기본 대사는 AI 사람 목소리 MP3(assets/voices/{id}_{kind}.mp3),
//        실패 시에만 speechSynthesis(ko-KR) fallback(noTts: 외계 장기왕·흑염 사무라이는 한국어 TTS fallback 금지). 커스텀 대사는 speechSynthesis 사용.
// talk: 캐릭터 19종 고유 말투 — quick 4종(칭찬·놀람·재촉·인사 → 대국 퀵 멘트 바) + 승/패/무 한마디(결과 모달·인사 연출)
export const CHARACTERS = [
  {
    id: 'kim_yeonggam', name: '김영감', desc: '중절모·부채의 원로', img: 'avatar_kim.webp', hidden: false, price: 0,
    voice: { pitch: 0.72, rate: 0.92, check: '허허~ 장군일세! 잘 봐두게!', munggun: '에이~ 그 정도론 어림없네! 멍군!', mate: '외통수일세! 허허, 됐네 됐어!' },
    talk: {
      quick: ['허허~ 좋은 수구먼!', '어허, 거기서 치고 나오나?', '슬슬 한 수 두시게나', '고맙네, 잘 뒀어!'],
      win: '허허, 역시 내가 한 수 위일세!', lose: '허허허, 젊은 친구에게 덤으로 졌구먼…', draw: '허허, 비기다니 묘한 승부였네.',
    },
  },
  {
    id: 'park_halmae', name: '박할매', desc: '둥근 안경·따뜻한 미소', img: 'avatar_park.webp', hidden: false, price: 0,
    voice: { pitch: 1.05, rate: 0.9, check: '아이구~ 장군이야~ 밥은 먹고 뒀어?', munggun: '어림도 없다~ 멍군!', mate: '외통수야~ 밥은 먹었니?' },
    talk: {
      quick: ['아따 잘 뒀네~', '어머나 깜짝이야!', '얼른 둬 봐유~', '아이구 반갑다, 밥은 먹었나~'],
      win: '아이구~ 이 할매가 이겼네, 밥 먹고 가~', lose: '어머나, 할매가 오늘 눈이 침침했나~', draw: '아이구, 비기다니 둘 다 밥 먹자~',
    },
  },
  {
    id: 'choi_hunsu', name: '훈수왕 최씨', desc: '조끼·선글라스·여유', img: 'avatar_choi.webp', hidden: false, price: 0,
    voice: { pitch: 0.88, rate: 1.08, check: '아 거기 두면 안 되는데~ 장군!', munggun: '훗, 다 읽고 있지~ 멍군!', mate: '거봐, 내가 뭐랬어~ 외통수!' },
    talk: {
      quick: ['거기보단 옆이었지!', '오 좀 볼 줄 아네?', '빨리 둬 빨리~', '아, 나도 끼워 줘~'],
      win: '거봐, 내 훈수 덕 아니냐?', lose: '내가 훈수한 대로 뒀으면 이겼지…', draw: '흥, 무승부라니 내 입장이 애매하네~',
    },
  },
  {
    id: 'dongne_gosu', name: '동네 고수', desc: '체크 셔츠·이마 띠', img: 'avatar_gosu.webp', hidden: false, price: 0,
    voice: { pitch: 0.95, rate: 1.12, check: '장군! 이게 바로 실력 차이다!', munggun: '간지럽네~ 멍군!', mate: '외통수! 동네에서 이길 사람 없어!' },
    talk: {
      quick: ['그 수, 동네에서 제일 가는 수네!', '헉, 그건 좀 아프네!', '어서 둬, 시간 없어~', '동네 고수 등장!'],
      win: '동네 장기판은 내가 접수한다!', lose: '동네 밖에선 내가 좀 어리바리네…', draw: '무승부? 다음 판에 끝내자고!',
    },
  },
  {
    id: 'cheongnyeon', name: '청년 도전자', desc: '볼캡·후드티·패기', img: 'avatar_youth.webp', hidden: false, price: 0,
    voice: { pitch: 1.15, rate: 1.15, check: '오케이 장군! 멘탈 잡으세요~', munggun: '나이스~ 바로 멍군!', mate: '외통수! gg~' },
    talk: {
      quick: ['오, 좀 하는데? 멋져요!', '헉, 뭐예요 이 수는!', '빨리요 빨리~ 손에 땀 나요!', '도전자 갑니다! 한 판 해요!'],
      win: '나이스! 신인급 다운 실력 보셨죠?', lose: '으아, 한 수 배웠습니다! 또 해요!', draw: '무승부?! 재경기 콜!',
    },
  },
  {
    id: 'hwallyeok_imo', name: '활력 이모', desc: '노란 앞치마·활력 드링크', img: 'avatar_vitality.webp', hidden: true, price: 2200,
    voice: { pitch: 0.90, rate: 1.05, check: '어이구 장군이야~ 피로회복 한 병 할래?', munggun: '끄떡없어~ 멍군!', mate: '외통수~ 원기회복 한 병 하자!' },
    talk: {
      quick: ['아따, 그 수 기운이 팍팍 나네~', '어이구, 깜짝이야!', '어서 둬~ 기운 모을 시간이 없어~', '오늘도 활력 넘치게 가자~'],
      win: '기운 한 방! 이모가 이겼어!', lose: '아이고, 오늘은 활력 충전이 덜 됐네~', draw: '비겼네~ 그래도 기운은 내가 더 세지!',
    },
  },
  {
    id: 'tapgol_seonsin', name: '탑골 신선', desc: '갓·긴 흰 수염·황금 부채', img: 'avatar_sage.webp', hidden: true, price: 2200,
    voice: { pitch: 0.70, rate: 0.82, check: '천기가 보인다~ 장군이로다!', munggun: '허상일 뿐! 멍군!', mate: '천기가 말한다, 외통수로다!' },
    talk: {
      quick: ['천기가 보인다, 그 수는 좋구나!', '허, 이 수는 예측 밖이로군!', '때가 이르다, 어서 두어라!', '천계에서 온 노인이라오.'],
      win: '천기가 말한다, 내가 이겼다고.', lose: '허허, 하늘도 내 편이 아니었군.', draw: '천리는 비김도 승부라 하더군.',
    },
  },
  {
    id: 'pojangmacha_chonggak', name: '포장마차 총각', desc: '붉은 앞치마·머리 수건', img: 'avatar_pocha.webp', hidden: true, price: 2200,
    voice: { pitch: 1.0, rate: 1.1, check: '장군 나갑니다~ 뜨끈하죠?', munggun: '국물도 없다~ 멍군!', mate: '외통수! 오늘 국물은 내가 낸다!' },
    talk: {
      quick: ['어이~ 그 수 뜨끈하네요!', '헛, 국물 튀겠잖아요!', '어서 마무리하고 오뎅 먹어요~', '포장마차 골목에서 내려왔습니다~'],
      win: '오늘 국물은 내가 쏩니다! 이겼다!', lose: '아이고, 국물까지 뺏겼네요…', draw: '비기면 오뎅 반반 살까요?',
    },
  },
  {
    id: 'dongne_nyang', name: '동네 냥이', desc: '선글라스 고양이·장기알 발', img: 'avatar_cat.webp', hidden: true, price: 2200,
    voice: { pitch: 1.55, rate: 1.2, check: '냐옹~ 장군이다냥!', munggun: '안 통한다냥~ 멍군!', mate: '외통수다냥~ 츄르 준비해라냥!' },
    talk: {
      quick: ['흥, 좀 치네 냥.', '깜짝이야 냥!', '어서 둬라 냥~', '냐옹~ 오늘도 한 판 하러 왔다냥.'],
      win: '흥, 이 정도쯤이야 냥.', lose: '으르르… 오늘은 감이 안 좋았냥…', draw: '무승부? 츄르 내기 비겼냥.',
    },
  },
  {
    id: 'legend_9dan', name: '전설의 9단', desc: '두루마기·황금 오라·접부채', img: 'avatar_9dan.webp', hidden: true, price: 2200,
    voice: { pitch: 0.8, rate: 0.95, check: '장군. 이미 세 수 앞에 끝났다.', munggun: '그 수가 최선인가? 멍군.', mate: '끝났다. 외통수다.' },
    talk: {
      quick: ['그 수는 9단도 인정한다.', '흠, 제법이군.', '기다리겠다. 빠르게 두도록.', '9단이 직접 나섰다.'],
      win: '예상대로다. 이겼군.', lose: '오늘은 안개가 짙군. 한 수 배웠다.', draw: '비기다니, 새삼 흥미롭군.',
    },
  },
  // ── 신규 히든 5종 (파일명 매핑 주의: avatar_red ↔ tapgol_red · avatar_eosa ↔ amhaeng_eosa · avatar_alien ↔ alien_king) ──
  {
    id: 'guanyu', name: '관우', desc: '청룡언월도·비취 갑옷', img: 'avatar_guanyu.webp', hidden: true, price: 2200,
    voice: { pitch: 0.92, rate: 1.02, check: '허허! 관우가 나간다, 장군!', munggun: '그 정도 수로 나를 막겠느냐, 멍군!', mate: '청룡언월도가 승부를 갈랐다. 외통수!' },
    talk: {
      quick: ['호쾌한 수로구나!', '흐허, 거기까지 읽었느냐!', '기다려라, 출진한다!', '관운장, 참전한다!'],
      win: '청룡언월도 아래 패자는 없노라!', lose: '오늘은 미적도 내 편이 아니었구나.', draw: '좋은 승부였다. 다시 겨루자.',
    },
  },
  {
    id: 'tapgol_red', name: '탑골 레드', desc: '정의의 특촬 히어로', img: 'avatar_red.webp', hidden: true, price: 2200,
    voice: { pitch: 1.08, rate: 1.16, check: '받아라! 정의의 필살, 장군!', munggun: '어림없다! 이 한 수로 막아내겠다, 멍군!', mate: '임무 완료! 오늘도 평화는 지켜졌다, 외통수!' },
    talk: {
      quick: ['정의의 한 수다!', '뭐야, 이 예상 밖의 수는!', '서두르자! 정의가 기다린다!', '탑골 레드, 정의를 위해 등장!'],
      win: '정의가 승리했다! 오늘도 평화다!', lose: '으윽… 정의는 지지 않는다! 다시 간다!', draw: '무승부라니! 정의도 잠시 쉼이 필요하군!',
    },
  },
  {
    id: 'amhaeng_eosa', name: '조선 암행어사', desc: '마패·갓·달빛 도포', img: 'avatar_eosa.webp', hidden: true, price: 2200,
    voice: { pitch: 0.85, rate: 1.00, check: '암행어사 출두요! 꼼짝 마라, 장군!', munggun: '어림도 없다! 명을 받들어 막아내겠다, 멍군!', mate: '죄를 알렸다! 외통수로 심판한다!' },
    talk: {
      quick: ['꽤나 영리하구나!', '허, 마패가 놀라지 않는가!', '어서 두어라! 어명이 다급하다!', '암행어사, 출두한다.'],
      win: '암행어사, 이 판을 심판했다!', lose: '오늘은 부정부패가 이겼군…', draw: '진상은 다음 번에 밝히리라.',
    },
  },
  {
    id: 'gumiho', name: '구미호 누님', desc: '아홉 꼬리·비단 한복', img: 'avatar_gumiho.webp', hidden: true, price: 2200,
    voice: { pitch: 0.95, rate: 0.88, check: '어머, 네 왕도 내 손안에 걸렸네? 장군!', munggun: '후훗, 그 정도 수론 못 잡지. 멍군!', mate: '잘 가, 홀려 버렸지 뭐야? 외통수!' },
    talk: {
      quick: ['어머, 제법인데?', '아이 차암, 깜짝이야~', '빨리 둬 봐~ 누님이 기다리잖아?', '어서 와~ 누님이랑 한 판?'],
      win: '후훗~ 결국 나한테 홀렸네?', lose: '어머, 오늘은 내가 홀린 줄~', draw: '비겼네? 그럼 다음엔 내가 이기는 거야~',
    },
  },
  {
    id: 'alien_king', name: '외계 장기왕', desc: '은빛 우주 지휘관', img: 'avatar_alien.webp', hidden: true, price: 3200,
    voice: { pitch: 0.80, rate: 0.90, noTts: true, check: '지구인, 연산 완료. 항복하라, 장군.', munggun: '오차 범위 내다. 방어 완료, 멍군.', mate: '시뮬레이션 종료. 지구 정복 완료, 외통수.' },
    talk: {
      quick: ['인간 치고 우수한 연산이다.', '예상 오차를 벗어났다.', '빨리 두어라, 지구 정복이 바쁘다.', '외계 장기왕, 접촉을 시작한다.'],
      win: '연산 결과는 예정대로였다.', lose: '이 오차… 다음 연산에 반영하겠다.', draw: '동점? 흥미로운 변수다.',
    },
  },
  // ── 신규 히든 3종 (파일명 매핑: avatar_pink ↔ tapgol_pink · avatar_yellow ↔ tapgol_yellow · avatar_zhuge ↔ zhuge_liang) ──
  {
    id: 'tapgol_pink', name: '탑골 핑크', desc: '광택 핑크 헬멧·하트 벨트', img: 'avatar_pink.webp', hidden: true, price: 2200,
    voice: { pitch: 1.30, rate: 1.04, check: '사랑과 정의로! 핑크 빔, 장군!', munggun: '어림없죠! 핑크 실드 전개, 멍군!', mate: '임무 완료! 오늘도 해피 엔딩, 외통수!' },
    talk: {
      quick: ['핑크 빛 한 수, 정말 멋져요!', '꺄, 깜짝이야!', '서둘러요! 사랑과 정의가 기다려요!', '탑골 핑크, 변신 완료!'],
      win: '핑크 빔 적중! 오늘도 해피 엔딩이에요!', lose: '으앙… 미래를 지키는 건 다음 판에 할게요!', draw: '무승부라니! 정의의 하트는 반반이네요!',
    },
  },
  {
    id: 'tapgol_yellow', name: '탑골 옐로우', desc: '광택 옐로우 헬멧·번개 벨트', img: 'avatar_yellow.webp', hidden: true, price: 2200,
    voice: { pitch: 1.15, rate: 1.10, check: '번쩍! 옐로우 스파크, 장군!', munggun: '못 뚫지! 빛의 방어벽, 멍군!', mate: '완벽 클리어! 다음 악당 나와라, 외통수!' },
    talk: {
      quick: ['번쩍! 그 수, 센스 있잖아?', '우와, 번개처럼 빨라!', '어서어서! 다음 악당 부른다!', '탑골 옐로우, 출동 준비 완료!'],
      win: '번쩍! 한 방에 끝났다, 옐로우 스파크!', lose: '쳇… 오늘은 번개가 잠깐 쉬었네!', draw: '무승부? 다음 판은 내가 번쩍 이긴다!',
    },
  },
  {
    id: 'zhuge_liang', name: '제갈량', desc: '백학선·비취 도포', img: 'avatar_zhuge.webp', hidden: true, price: 4900,
    voice: { pitch: 0.86, rate: 0.95, check: '만사구비, 지흠동풍! 장군이로다~', munggun: '그 정도 함정에 걸릴 줄 알았나? 멍군.', mate: '승부는 세 수 전에 끝났어. 외통수.' },
    talk: {
      quick: ['과연, 한 수 읽어 두었군요.', '흠, 변수 하나가 생겼군요.', '서두르지 마시죠. 판은 이미 짜여 있으니.', '제갈량, 바람을 빌려 나섰습니다.'],
      win: '승부는 처음부터 정해져 있었습니다.', lose: '이 한 수… 제 계산에 없던 변수였군요.', draw: '비김이라니. 바람이 잠시 멈춘 모양입니다.',
    },
  },
  // ── 신규 최상위 히든 1종 (₩4,900 금빛 SSR · 진짜 일본어 음성 + 한국어 자막 병기 · avatar_samurai.webp) ──
  {
    id: 'samurai', name: '흑염 사무라이', desc: '전국 최강 검성 · 발도 카타나', img: 'avatar_samurai.webp', hidden: true, price: 4900,
    voice: {
      pitch: 0.82, rate: 0.95, noTts: true,
      check: '覚悟せよ…! 장군! (각오해라…!)', munggun: '甘いな! (무르군! 그 정도냐!)', mate: '一閃…! 승부는 끝났다!',
    },
    talk: {
      quick: ['나쁘지 않은 일격이군.', '칼을 뽑은 이상 물러설 곳은 없다.', '조용히 다음 수를 두어라.', '흑염 사무라이, 칼을 뽑아 들었다.'],
      win: '일격에 끝났다… 다음 상대를 데려와라.', lose: '이 정도의 검을 숨기고 있었던가…', draw: '칼날이 맞부딪혔다… 다음엔 끝내주지.',
    },
  },
];

export const FREE_CHARACTERS = CHARACTERS.filter((c) => !c.hidden);
export const HIDDEN_CHARACTERS = CHARACTERS.filter((c) => c.hidden);
// 히든 14종 중 5종 팩(₩6,900) — 기존 히든 5종 / 전체 히든 14종 팩(₩11,900) — 신규 9종 포함 전부
export const HIDDEN_PACK_IDS = ['hwallyeok_imo', 'tapgol_seonsin', 'pojangmacha_chonggak', 'dongne_nyang', 'legend_9dan'];
export const HIDDEN_PACK_PRICE = 6900;
export const HIDDEN_ALL_PACK_PRICE = 11900;
export const UNLOCK_KEY = 'janggi_unlocked_avatars';

export function characterById(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

/** 캐릭터 이미지 경로 (dist/assets/art/avatar_*.webp) */
export function avatarSrc(id) {
  const c = characterById(id);
  return `./assets/art/${c.img || 'avatar_kim.webp'}`;
}

/** 캐릭터 원형 아바타 이미지 태그 (모든 화면 공통) */
export function avatarImg(id, { alt = '', cls = '' } = {}) {
  const c = characterById(id);
  const a = alt === null ? '' : (alt || c.name);
  return `<img class="avatar-img${cls ? ' ' + cls : ''}" src="${avatarSrc(c.id)}" alt="${a}" draggable="false" decoding="async" />`;
}

export function loadUnlocked() {
  try {
    const raw = localStorage.getItem(UNLOCK_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

export function saveUnlocked(ids) {
  try { localStorage.setItem(UNLOCK_KEY, JSON.stringify(Array.from(new Set(ids)))); } catch { /* ignore */ }
}

export function isUnlocked(id) {
  const c = characterById(id);
  if (!c.hidden) return true;
  return loadUnlocked().includes(id);
}

export function unlockCharacter(id) {
  const arr = loadUnlocked();
  if (!arr.includes(id)) { arr.push(id); saveUnlocked(arr); }
}

/** 캐릭터 고유 말투 (퀵 멘트 4종 · 승/패/무 한마디) */
export function talkOf(id) {
  const c = characterById(id);
  return c.talk || CHARACTERS[0].talk;
}

/** AI 대전 난이도별 상대 캐릭터: 초급 청년 도전자 / 중급 동네 고수 / 고급 김영감 */
export const AI_CHARACTERS = { '초급': 'cheongnyeon', '중급': 'dongne_gosu', '고급': 'kim_yeonggam' };
