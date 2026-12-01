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
 * 안내 잠금: 할 일을 알려 주는 동안(안내, 듣기만 하는 예시)에는 터치를 받지 않습니다 (차민휘 전달사항 11/06).
 * 잠긴 동안 시작한 터치는 풀린 뒤에도 무시하고, 풀린 뒤 새로 시작한 터치부터 반영합니다 (main.js).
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
let voiceRun = 0;      // say()·hushVoice()마다 늘어남 (늦게 도는 타이머 무시용)
let voiceTimer = null;
let voiceDone = null;  // 지금 say()의 Promise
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

function applyVoiceGain() {
  MemeFX.updateGain();
  if (!voiceBus) return;
  const now = getAudioContext().currentTime;
  if (window.GlobalState.voiceOn) {
    voiceBus.gain.setTargetAtTime(voiceGain(), now, 0.01);
  } else {
    voiceBus.gain.cancelScheduledValues(now);
    voiceBus.gain.setValueAtTime(0, now);
  }
}

function getVoiceBus() {
  if (!voiceBus) {
    const ctx = getAudioContext();
    voiceBus = ctx.createGain();
    voiceBus.gain.value = voiceGain();
    voiceBus.connect(AudioMix.bus('voice'));
  }
  return voiceBus;
}

/**
 * 하던 안내를 끊고 ids를 차례로 말함. 끝까지 말하면 true, 도중에 끊기면 false
 */
function say(ids) {
  hushVoice();
  voiceQueue = ids.filter(id => voiceText(id).trim()); // removed guides play neither audio nor a blank subtitle timer
  const run = voiceRun;
  return new Promise((resolve) => {
    voiceDone = resolve;
    nextVoiceLine(run);
  });
}

function nextVoiceLine(run) {
  if (run !== voiceRun) return;
  stopVoiceSource();
  const id = voiceQueue.shift();
  if (!id) {
    voiceNow = null;
    setVoiceDuck(false);
    settleVoice(true);
    return;
  }
  voiceNow = id;
  const clip = voiceClips[currentLang()][id];
  if (clip && window.GlobalState.isAudioInitialized) {
    const ctx = getAudioContext();
    voiceSrc = ctx.createBufferSource();
    voiceSrc.buffer = clip;
    voiceSrc.connect(getVoiceBus());
    voiceSrc.start();
  }
  setVoiceDuck(!!clip && window.GlobalState.voiceOn); // 재녹음 전이라 자막만 나오는 줄에서는 비트를 줄이지 않음
  const ms = (clip ? clip.duration : voiceText(id).length * VOICE_FALLBACK_SEC) * 1000;
  voiceTimer = setTimeout(() => nextVoiceLine(run), ms + VOICE_GAP_MS);
}

function stopVoiceSource() {
  if (!voiceSrc) return;
  try { voiceSrc.stop(); voiceSrc.disconnect(); } catch (e) { /* 이미 멈춤 */ }
  voiceSrc = null;
}

function settleVoice(finished) {
  const done = voiceDone;
  voiceDone = null;
  if (done) done(finished);
}

// 안내를 바로 끊음 (단계를 옮기거나 관람객이 먼저 조작했을 때)
function hushVoice() {
  HearingCodeVoice.stop();
  voiceRun++;
  clearTimeout(voiceTimer);
  stopVoiceSource();
  voiceQueue = [];
  voiceNow = null;
  setVoiceDuck(false);
  settleVoice(false);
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

// 할 일을 알려 주는 안내: 끝나고 INPUT_UNLOCK_MS 뒤까지 터치를 받지 않음. 톡으로 넘겼으면 바로 풂
let voiceSkipped = false;
async function sayGuide(ids) {
  lockInput();
  voiceSkipped = false;
  const finished = await say(ids);
  if (finished) unlockInput(voiceSkipped ? VOICE_SKIP_UNLOCK_MS : INPUT_UNLOCK_MS);
  return finished;
}

// 안내 중 화면 톡 = 지금 대사를 끊고 다음 대사로 (12/01 원우리 작가 요청 '게임처럼 넘기기', 사용자 선택).
// 검사 화면(①~⑧)의 밈 안내만. 코드 읽기·검사음·예시음은 넘기지 않음 (main.js의 pointerDown)
const VOICE_SKIP_UNLOCK_MS = 150;
function canSkipVoice() {
  const stage = window.GlobalState.currentStage;
  // 터치를 막는 안내일 때만. 조작 중에 나오는 반응 대사는 넘기지 않고 손가락을 그대로 조작으로 받음
  return voiceNow !== null && inputLocked() && stageIndex(stage) >= 0 && !isResultStage(stage);
}
function skipVoiceLine() {
  if (voiceNow === null) return;
  voiceSkipped = true;
  clearTimeout(voiceTimer);
  nextVoiceLine(voiceRun);
}

// 지금 말하는 줄의 자막
function voiceLine() {
  return voiceNow ? voiceText(voiceNow) : '';
}
