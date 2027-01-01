// 캐릭터별 장군/멍군/외통수 목소리
//  · 기본 캐릭터 고정 대사 → AI 사람 목소리 MP3 (assets/voices/{avatarId}_{check|munggun|mate}.mp3) 를 HTMLAudioElement로 재생
//  · 자동재생 제한/로드 실패 시에만 sanitizeForTTS 적용 speechSynthesis(ko-KR) 로 fallback
//  · 유저 커스텀 대사(보이스 대사권) → speakCustom() speechSynthesis 유지

import { characterById } from './characters.js';
import { isMuted } from './audio.js';

let voiceEnabled = true;
let manifestMap = null;   // { avatarId: { check: './assets/voices/xxx.mp3', ... } }
let currentAudio = null;   // 현재 재생 중인 HTMLAudioElement

export function setVoiceEnabled(v) {
  voiceEnabled = !!v;
  if (!voiceEnabled) {
    stopVoicePlayback();
    try { window.speechSynthesis?.cancel?.(); } catch { /* ignore */ }
  }
}

/** manifest.json 로드 (실패해도 명명 규칙 fallback으로 동작) */
export async function loadVoiceManifest() {
  try {
    const res = await fetch('./assets/voices/manifest.json', { cache: 'force-cache' });
    if (!res || !res.ok) return null;
    const data = await res.json();
    const map = {};
    for (const ch of data.characters || []) {
      const lines = ch.lines || {};
      map[ch.avatarId] = {};
      for (const kind of Object.keys(lines)) {
        if (lines[kind] && lines[kind].file) map[ch.avatarId][kind] = './assets/voices/' + lines[kind].file;
      }
    }
    manifestMap = map;
    return map;
  } catch { return null; }
}

/** 캐릭터 대사 MP3 경로 — manifest.json 규칙(assets/voices/{avatarId}_{kind}.mp3) */
export function voiceSrc(avatarId, kind = 'check') {
  const c = characterById(avatarId);
  const k = (c.voice && c.voice[kind]) ? kind : 'check';
  if (manifestMap && manifestMap[c.id] && manifestMap[c.id][k]) return manifestMap[c.id][k];
  return `./assets/voices/${c.id}_${k}.mp3`;
}

export function stopVoicePlayback() {
  if (!currentAudio) return;
  try { currentAudio.pause(); currentAudio.currentTime = 0; } catch { /* ignore */ }
  currentAudio = null;
}

// 이모지·픽토그램(확장 픽토그래픽 + 국기 + 변형선택자 + ZWJ + 키캡)
const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;

/**
 * TTS로 '읽는' 문자열 전용 세리화 — 화면(말풍선·자막)은 원본 그대로 두고, 읽을 때만 기호를 걷어낸다.
 *  · ~ ～ 〜 〰 같은 물결 → 제거("물결"이라고 읽히는 문제 방지)
 *  · 이모지·픽토그램, 마크다운/특수기호(` ^ * _ # @ < > | \ / [ ] { } 따옴표 등) 제거
 *  · ... / … / !! / ?? 같은 반복 구문점 → 공백(짧은 쉼)
 *  · ㅋㅋㅋ·ㅎㅎ·ㅠㅠ·ㅇㅋ 같은 자음/모음 나열 → 제거
 */
export function sanitizeForTTS(raw) {
  let s = String(raw ?? '');
  s = s.replace(EMOJI_RE, ' ');
  s = s.replace(/[~～〜〰]+/g, ' ');
  s = s.replace(/[`^*_#@<>|\\\/\[\]]+/g, ' ');
  s = s.replace(/[(){}\-–—+=:;·•]/g, ' ');
  s = s.replace(/[.。]{2,}/g, ' ').replace(/…+/g, ' ');
  s = s.replace(/[!！]{2,}/g, ' ').replace(/[?？]{2,}/g, ' ');
  s = s.replace(/[ㄱ-ㅎㅏ-ㅣ]{2,}/g, ' ');
  s = s.replace(/[ㄱ-ㅎㅏ-ㅣ]/g, ' ');
  s = s.replace(/["'“”‘’«»]/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function pickKoreanVoice(synth) {
  try {
    const voices = synth.getVoices?.() || [];
    return voices.find((v) => (v.lang || '').toLowerCase().startsWith('ko')) || null;
  } catch { return null; }
}

/**
 * 캐릭터 목소리 재생 (소리 토글 ON일 때만, 미지원/실패 시 조용히 스킵)
 *  · 기본 대사: HTMLAudioElement로 AI 사람 목소리 MP3 재생 (실패 시에만 TTS fallback)
 * @param {string} avatarId 캐릭터 id
 * @param {'check'|'munggun'|'mate'} kind
 * @returns {string|null} 표시할 대사 텍스트 (말풍선·자막용)
 */
export function playCharacterVoice(avatarId, kind = 'check') {
  const c = characterById(avatarId);
  const v = c.voice;
  if (!v) return null;
  const k = v[kind] ? kind : 'check';
  const text = v[k];
  if (isMuted() || !voiceEnabled) return text; // 음소거 시 재생 안 함 (자막/말풍선은 호출부에서 유지)
  const src = voiceSrc(c.id, k);

  let fellBack = false;
  const fallback = () => {
    if (fellBack || isMuted() || !voiceEnabled || v.noTts) return; // noTts(외계 장기왕): 한국어 TTS fallback 금지
    fellBack = true;
    speakCustom(text, v.pitch, v.rate); // sanitizeForTTS 적용 TTS fallback
  };

  try {
    stopVoicePlayback();
    const a = new window.Audio(src);
    a.preload = 'auto';
    a.volume = 1;
    a.addEventListener('error', fallback, { once: true });
    currentAudio = a;
    const p = a.play();
    if (p && typeof p.then === 'function') p.catch(fallback); // 자동재생 제한/재생 실패 → TTS fallback
  } catch { fallback(); }
  return text;
}

/**
 * 잠긴 유료(히든) 캐릭터의 목소리 미리 듣기 — 사용자가 '🔊 장군 대사 미리 듣기' 버튼을 직접 누른 경우.
 *  · 소리 켜짐: 실제 MP3(check 대사)를 재생하고 { played: true, text } 반환
 *  · 음소거 중: 재생하지 않고 { played: false, muted: true, text } 반환 → 호출부에서 자막·안내 표시
 * @returns {{ text: string, played: boolean, muted: boolean, src: string }}
 */
export function previewCharacterVoice(avatarId, kind = 'check') {
  const c = characterById(avatarId);
  const v = c.voice || {};
  const k = v[kind] ? kind : 'check';
  const text = v[k] || '';
  const src = voiceSrc(c.id, k);
  if (isMuted() || !voiceEnabled) return { text, played: false, muted: true, src };
  let fellBack = false;
  const fallback = () => {
    if (fellBack || isMuted() || !voiceEnabled || v.noTts) return; // noTts: 합성 외계어 MP3 실패 시 한국어 TTS로 대체하지 않음
    fellBack = true;
    speakCustom(text, v.pitch, v.rate);
  };
  try {
    stopVoicePlayback();
    const a = new window.Audio(src);
    a.preload = 'auto';
    a.volume = 1;
    a.addEventListener('error', fallback, { once: true });
    currentAudio = a;
    const p = a.play();
    if (p && typeof p.then === 'function') p.catch(fallback);
  } catch { fallback(); }
  return { text, played: true, muted: false, src };
}

/**
 * 임의의 대사(커스텀 도발 대사 등)를 지정 pitch/rate로 읽어 줍니다. (음소거/미지원 시 조용히 스킵)
 */
export function speakCustom(text, pitch = 1, rate = 1) {
  if (!text || isMuted() || !voiceEnabled) return;
  const say = sanitizeForTTS(text); // 화면엔 원본 그대로, 읽을 때만 기호 제거
  if (!say) return;
  try {
    const synth = window.speechSynthesis;
    if (!synth || typeof window.SpeechSynthesisUtterance === 'undefined') return;
    const u = new window.SpeechSynthesisUtterance(say);
    u.lang = 'ko-KR';
    u.pitch = pitch;
    u.rate = rate;
    u.volume = 1;
    const ko = pickKoreanVoice(synth);
    if (ko) u.voice = ko;
    try { synth.cancel(); } catch { /* ignore */ }
    synth.speak(u);
  } catch { /* 조용히 스킵 */ }
}
