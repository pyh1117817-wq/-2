// 커스텀 도발 대사 전용 욕설·비하 필터
// (일반 대국실 채팅에는 적용하지 않습니다.)

const BAD_WORDS = [
  '씨발', '시발', '씨팔', '시팔', '씨빨', '쉬발', '쉽발', 'ㅅㅂ', 'ㅆㅂ', '씹',
  '좆', '좃', '존나', '졸라', 'ㅈㄴ', '좆같', '좃같',
  '개새끼', '새끼', '개색기', '쌍놈', '씹새', '개자식', '후레자식', '호로자식',
  '병신', '븅신', '빙신', 'ㅂㅅ', '장애인', '정신병자', '또라이',
  '미친놈', '미친년', '미친새', '염병', '지랄', '닥쳐', '꺼져', '썅', '개년', '걸레',
  '느금마', '애미', '애비', '니미', '니애미', '엠창', '창녀', '매춘',
  '엿먹', '뒤져', '뒈져', '죽어라', '패버', '때려', '개패',
  '한남', '한녀', '김치녀', '김치남', '틀딱', '급식충', '맘충', '충청', '전라디언',
];

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\-_.,!?~^'"`@#$%^&*()+=|\\/<>[\]{}:;]/g, '')
    .replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/5/g, 's');
}

export function hasProfanity(text) {
  const n = normalize(text);
  if (!n) return false;
  return BAD_WORDS.some((w) => {
    const wn = normalize(w);
    return wn && n.includes(wn);
  });
}

export const CUSTOM_LINE_MAX = 25;
