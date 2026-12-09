/**
 * 청각 다변기 (Sound Variator) - 음성 안내 (차민휘 제작, 일레븐랩스)
 *
 * 한국어: media/voice/memesound/m<번호>.mp3 (voiceMemesound.js), 영어: media/voice/memesound/en/m<번호>.mp3 (voiceMemesound.js).
 * iPad는 첫 터치 전에 소리를 못 내서 첫 화면은 글자로만 보여 줌 (사용자 선택 11/05).
 *
 * 줄을 넘기는 것은 재생 끝 이벤트가 아니라 타이머입니다. 오디오가 멈추거나 파일을 못 읽어도 안내가 흐름을 막으면 안 되기 때문입니다.
 * 음성을 꺼도 같은 시간 동안 자막이 나옵니다. ① 확정 후 고른 볼륨을 따르고, 말하는 동안 비트와 녹음을 줄입니다.
 * 크기는 검사 화면 오른쪽 위의 슬라이더로 관람객이 조절합니다 (차민휘 전달사항 11/06).
 *
 * 안내 중에도 조절을 받으며, 음성과 자막은 대기열 순서대로 끝까지 재생합니다.
 * 단계 확정은 안내가 끝난 뒤 받습니다. 입력 잠금은 장면 전환용입니다.
 */

const VOICE_LEVEL_START = 0.8; // 제곱 게인 -3.9dB. 공통 출력 +6dB와 함께 기존 기본값보다 약 10dB 크게.
const VOICE_GAP_MS = 200;       // 줄 사이 숨 고르기
const VOICE_FALLBACK_SEC = 0.09; // 파일을 못 읽었을 때 글자당 자막을 보여 줄 시간
const VOICE_LOAD_TRIES = 3;
const INPUT_UNLOCK_MS = 1000;      // 안내가 끝나고 터치를 받기까지. 지시문의 1~3초 중 짧은 쪽 (Claude가 정한 임시값)
const INPUT_LOCK_MAX_MS = 60000;   // 예시음이 끝났다는 신호를 못 받아도 잠금이 풀리도록

const voiceClips = { ko: {}, en: {} };
let voiceBus = null;
let voiceSrc = null;
let voiceQueue = [];
let voiceNow = null;   // 지금 말하는 줄의 번호
let voiceRun = 0;      // hushVoice()마다 늘어남 (늦게 도는 타이머 무시용)
let voiceTimer = null;
let inputFreeAt = 0;   // 이 시각(millis)까지 터치를 받지 않음

/**
 * 음성을 미리 풀어 둠 (main.js의 setup()에서 호출). 못 읽은 줄은 자막만 나옴
 */
function loadVoice() {
  const ctx = getAudioContext();
  LANGS.forEach(async (lang) => {
    for (const id of voiceIds(lang)) {
      if (VOICE_PENDING[lang].includes(id)) continue; // 문구가 바뀐 줄의 옛 녹음은 틀지 않음
      for (let k = 0; k < VOICE_LOAD_TRIES && !voiceClips[lang][id]; k++) {
        try {
          const res = await fetch(voiceFile(lang, id));
          if (!res.ok) continue;
          const ab = await res.arrayBuffer();
          voiceClips[lang][id] = await new Promise((ok, fail) => {
            const p = ctx.decodeAudioData(ab, ok, fail);
            if (p && p.then) p.then(ok, fail);
          });
        } catch (e) {
          // 다음 시도로
        }
      }
    }
  });
}

function setVoiceOn(on) {
  window.GlobalState.voiceOn = on;
  applyVoiceGain();
  if (!on) setVoiceDuck(false);
  else if (HearingCodeVoice.busy()) setVoiceDuck(true);
  else if (voiceNow) setVoiceDuck(!!voiceClips[currentLang()][voiceNow]);
}

// 슬라이더 자리 0~1
function setVoiceLevel(level) {
  window.GlobalState.voiceLevel = constrain(level, 0, 1);
  applyVoiceGain();
}

function resetVoiceLevel() {
  setVoiceLevel(VOICE_LEVEL_START);
}

// 안내·코드 읽기·효과음(밈·드럼롤·인트로)은 검사와 별개로 처음 시작할 때 크기로 고정 (사용자 지시 11/21).
// ①에서 고른 크기는 검사음·음악에만 걸림. 크기를 바꾸는 것은 오른쪽 위 안내 음량 슬라이더뿐.
// 인자는 예전 호출부와 맞추려고 남겨 둠(무시함).
function voiceGain() {
  const gs = window.GlobalState;
  return gs.voiceOn ? gs.voiceLevel * gs.voiceLevel * Math.pow(10, -AudioMix.settings.voiceDb / 20) : 0;
}

// 말소리(안내·코드 읽기·동물 제목)만 −5 dB (12/07 (2차) 사용자 지시 −3, 12/09 작가 요청으로 −2 더). 밈·드럼롤·인트로 효과음은 effects 버스에서 따로 −6 dB (audioMix.js의 effectsDb)
const GUIDE_VOICE_TRIM_DB = -5;
function voiceBusGain() {
  return voiceGain() * Math.pow(10, GUIDE_VOICE_TRIM_DB / 20);
}

function applyVoiceGain() {
  MemeFX.updateGain();
  if (!voiceBus) return;
  const now = getAudioContext().currentTime;
  if (window.GlobalState.voiceOn) {
    voiceBus.gain.setTargetAtTime(voiceBusGain(), now, 0.01);
  } else {
    voiceBus.gain.cancelScheduledValues(now);
    voiceBus.gain.setValueAtTime(0, now);
  }
}

function getVoiceBus() {
  if (!voiceBus) {
    const ctx = getAudioContext();
    voiceBus = ctx.createGain();
    voiceBus.gain.value = voiceBusGain();
    voiceBus.connect(AudioMix.bus('voice'));
  }
  return voiceBus;
}

/**
 * ids를 안내 대기열에 추가. 끝까지 말하면 true, 단계 이동으로 취소되면 false
 */
function say(ids) {
  // 화면 전환(밈 장면) 중에는 새 안내를 시작하지 않음: 전환이 시작할 때 안내를 끊었고, 다음 화면이 자기 안내를 냄 (12/07 (2차))
  if (window.MemeFX && MemeFX.busy()) return Promise.resolve(false);
  const lines = ids.filter(id => voiceText(id).trim());
  return new Promise(resolve => {
    voiceQueue.push(...lines, resolve);
    if (voiceNow === null) nextVoiceLine(voiceRun);
  });
}

function nextVoiceLine(run) {
  if (run !== voiceRun) return;
  stopVoiceSource();
  let id = voiceQueue.shift();
  while (typeof id === 'function') { id(true); id = voiceQueue.shift(); }
  if (!id) {
    if (voiceNow !== null) voiceIdleAt = millis();
    voiceNow = null;
    setVoiceDuck(false);
    return;
  }
  voiceNow = id;
  const clip = voiceClips[currentLang()][id];
  if (clip && window.GlobalState.isAudioInitialized) {
    const ctx = getAudioContext();
    voiceSrc = ctx.createBufferSource();
    voiceSrc.buffer = clip;
    voiceLevel = ctx.createGain(); // 줄마다 따로: 중간에 끊을 때 이 줄만 짧게 줄임 (12/06)
    voiceSrc.connect(voiceLevel);
    voiceLevel.connect(getVoiceBus());
    voiceSrc.start();
  }
  setVoiceDuck(!!clip && window.GlobalState.voiceOn); // 재녹음 전이라 자막만 나오는 줄에서는 비트를 줄이지 않음
  const ms = (clip ? clip.duration : voiceText(id).length * VOICE_FALLBACK_SEC) * 1000;
  voiceTimer = setTimeout(() => nextVoiceLine(run), ms + VOICE_GAP_MS);
}

let voiceLevel = null;
function stopVoiceSource() {
  if (!voiceSrc) return;
  AudioMix.fadeStop(voiceLevel, [voiceSrc]); // 말하는 중에 끊어도 틱 소리가 안 나게 (12/06)
  voiceSrc = null;
  voiceLevel = null;
}

// 안내를 바로 끊음 (단계 이동·관람객 초기화 때)
function hushVoice() {
  HearingCodeVoice.stop();
  voiceRun++;
  clearTimeout(voiceTimer);
  stopVoiceSource();
  voiceQueue.forEach(item => { if (typeof item === 'function') item(false); });
  voiceQueue = [];
  voiceCaption = null;
  if (voiceNow !== null) voiceIdleAt = millis();
  voiceNow = null;
  setVoiceDuck(false);
}

// 여러 녹음을 이어 말하는 동안 자막을 한 줄로 (예: '당신은…!' + '박쥐 달팽이예요!' → '당신은 박쥐 달팽이예요!', 12/04)
let voiceCaption = null;
function sayCaption(ids, text) {
  voiceCaption = { ids, text };
  return say(ids).then((done) => { if (voiceCaption && voiceCaption.ids === ids) voiceCaption = null; return done; });
}

// 안내가 마지막으로 끝난 시각 (확정 안내가 앞 안내에 바로 붙지 않게, part1_audio.js의 restingAfterAdjust)
let voiceIdleAt = 0;
function voiceQuietMs() {
  return voiceBusy() ? 0 : millis() - voiceIdleAt;
}

function voiceBusy() {
  return voiceNow !== null || HearingCodeVoice.busy();
}

function lockInput() {
  inputFreeAt = millis() + INPUT_LOCK_MAX_MS;
}

function unlockInput(afterMs = INPUT_UNLOCK_MS) {
  inputFreeAt = millis() + afterMs;
}

function inputLocked() {
  return millis() < inputFreeAt;
}

// 안내 음성은 조작을 잠그지 않으며, 확정은 voiceBusy()로 안내 완료를 기다림.
function sayGuide(ids) {
  return say(ids);
}

// 지금 말하는 줄의 자막
function voiceLine() {
  if (voiceNow && voiceCaption && voiceCaption.ids.includes(voiceNow)) return voiceCaption.text;
  return voiceNow ? voiceText(voiceNow) : '';
}
