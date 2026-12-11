/**
 * 청각 다변기 (Sound Variator) - Part 1 Audio Engine
 *
 * [Part 1: 파트별 청취로 만드는 개인 선호 EQ]
 * ① 편한 볼륨    : 전체 비트를 들으며 위아래로 쓸어 크기 맞추기       → masterVolume (반죽 크기)
 * ② 저음 맞추기  : 킥·베이스가 큰 비트로 low shelf 맞추기           → lowShelf (꼬리)
 * ③ 고음 맞추기  : 하이햇·쉐이커가 큰 비트로 high shelf 맞추기       → highShelf (머리)
 * ④ 음역 고르기  : 같은 멜로디 저/중/고 중 하나 고르기 (듣는 순서 B-A-C 고정) → registerPeak (껍질 자리)
 * → Part 2 검사 네 단계 (part2_audio.js: 고역 예민도 · 중앙 · 우세 귀 · 바탕음/배음)
 * 결과          : 개인 EQ를 입힌 북서울 주변 녹음을 15초씩 돌아가며, 버튼으로 고르면 그 곡에 고정 (tour.js) ↔ 원래 소리 비교
 *
 * - 한 단계에 한 파트, 한 축(위아래 쓸기)만 조절. 시작값은 매번 무작위.
 * - 충분히 움직인 뒤 달팽이 꾹으로 확정.
 * - 음성 안내(voice.js)는 지시문 순서대로. 할 일을 알려 주는 동안은 터치를 받지 않음 (안내 잠금, 차민휘 전달사항 11/06)
 * - EQ를 바꿔도 체감 음량이 같도록 자동 음량 보정 (큰 소리를 고르는 편향 방지). ②를 조절하는 동안만 쉼 (고음이 따라 변하지 않게)
 *
 * 신호 흐름:
 *   비트(①②③) · 북서울 녹음(결과) → lowShelf → registerPeak → highShelf → loudnessComp → masterGain → 출력
 *   멜로디(④)  ─────────────────────────────────────────────────────→ masterGain
 *   Part 2 검사음 ─────────────── part2Bus (① 관람객 볼륨 적용) ───→ 출력
 */

// 전체 진행 순서. Part 2 단계는 part2_audio.js가 맡음
const FLOW_STAGES = [
  'PART1_VOLUME', 'PART1_LOW', 'PART1_HIGH', 'PART1_REGISTER', // 둥근 반죽 → 꼬리 → 머리 → 껍질 얹기
  'PART2_SENSITIVITY', 'PART2_CENTER', 'PART2_EAR', 'PART2_PITCH',
  'RESULT', 'MUSIC'
];
const EAR_RESULT_KEY = 'svart.earProfile'; // 청감 클라우드 연결용으로 결과를 남겨 두는 자리

// ①②③ 검사 소리: 직접 만든 비트의 묶음 크기 (beat.js의 BEAT_MIXES).
// spectrum은 음량 보정 계산에 쓰는 대략적인 스펙트럼 기울기 ('white' | 'pink' | 'brown'). 잰 스펙트럼이 있으면 그걸 씀(loudness.js)
// 결과 화면의 북서울 녹음은 tour.js의 TOUR_PLACES. 불러온 뒤 K-가중 크기를 LOUD_TARGET으로 맞춤
const PART1_SOURCES = {
  VOLUME: { beat: 'FULL', spectrum: 'pink' },
  LOW:    { beat: 'LOW',  spectrum: 'brown' },
  HIGH:   { beat: 'HIGH', spectrum: 'white' }
};

// 녹음마다 크기가 달라 ①에서 맞춘 볼륨이 다음 단계에서 어긋나지 않도록 크기를 맞춤 (비트와 같은 K-가중 기준, LOUD_TARGET).
// 원본이 -53 ~ -37 dBFS로 작아 크게 키우는데, 발소리처럼 피크가 큰 녹음은 피크가 상한을 넘지 않는 데까지만 키움
const SAMPLE_PEAK_CEILING = 0.7;  // p5.sound 최종 리미터(-3 dBFS) 바로 아래
const SAMPLE_RETRY_MS = 5000;     // 녹음을 못 받았을 때 다시 받기까지

// 단계별 음성 안내 번호 (voice.js, 문구는 copy.js). 앞 단계의 확정 안내(1-6 등)가 다음 단계 맨 앞에 옴
// intro: 들어갈 때, confirm: 확정할 수 있게 됐을 때
const ADJUST_VOICE = {
  PART1_VOLUME: { intro: 'adjustVolumeIntro', confirm: 'adjustVolumeConfirm' },
  PART1_LOW: { intro: 'adjustLowIntro', confirm: 'adjustLowConfirm' },
  PART1_HIGH: { intro: 'adjustHighIntro', confirm: 'adjustHighConfirm' }
};
// 확정 안내(①②③ '길게 눌러주세요', ⑤ '다음으로 갈까요?')는 조절한 뒤 손을 떼고 이만큼 쉬었을 때 나옴.
// 12/02에 조건만 채우면 바로 대기열에 넣었더니 시작 안내 바로 뒤에 붙어 나와, 쉬는 순간에는 안 들렸음 (12/03 원우리 작가 QC로 되돌림)
const CONFIRM_VOICE_QUIET_MS = 1500;
const VOICE_DUCK = { gain: 0.25, down: 0.15, up: 0.5 }; // 말하는 동안 비트·녹음을 -12 dB로. Claude가 정한 임시값

// 조절 단계 설정 (값 단위는 모두 dB). span: 화면 높이만큼 쓸었을 때 바뀌는 양
const PART1_ADJUST = {
  PART1_VOLUME: { min: -40, max: 0,  startMin: -26, startMax: -14, span: 60, moveThreshold: 6 },
  PART1_LOW:    { min: -10, max: 10, startMin: -6,  startMax: 6,   span: 30, moveThreshold: 3 },
  PART1_HIGH:   { min: -10, max: 10, startMin: -6,  startMax: 6,   span: 30, moveThreshold: 3 }
};

const RESULT_CODE_HOLD_MS = 2600; // 코드만 보여 주는 시간. 11/15에 "짜잔" 대사를 빼면서 그만큼 늘림 (Claude가 정함)
const RESULT_READ_MS = 5000;      // 항목별 분석을 읽는 시간. 지나면 음악 안내가 나옴 (12/02 작가 요청으로 10 → 20초, 12/07 사용자 선택으로 12초, 12/11 사용자 지시로 5초)
const MIN_STEP_SECONDS = 1.5; // 단계 시작 직후 오확정 방지
const SOURCE_WATCH_SECONDS = 1; // 이 간격으로 오디오가 살아 있는지 확인

// ④ 음역 고르기: 도 미 솔 도' 시 라 솔 · 미 레 도 (한 옥타브를 올라갔다 내려오는 짧은 노래, 11/02 사용자 "조금 더 음악적으로")
// 음색: 칼림바·전자피아노처럼 탁 친 뒤 울리다 사라지는 배음 4개 + 옅은 메아리. 선율·음색·메아리는 Claude가 정함
const MELODY_STEPS = [0, 4, 7, 12, 11, 9, 7, 4, 2, 0];
const MELODY_DURS = [0.2, 0.2, 0.2, 0.4, 0.2, 0.2, 0.4, 0.2, 0.2, 0.6];
const MELODY_LENGTH = MELODY_DURS.reduce((a, b) => a + b, 0);
const MELODY_PARTIALS = [   // 배음 번호, 크기, 사라지는 빠르기(초, 클수록 오래 울림)
  { n: 1, amp: 1,    tau: 0.42 },
  { n: 2, amp: 0.32, tau: 0.22 },
  { n: 3, amp: 0.12, tau: 0.12 },
  { n: 4, amp: 0.05, tau: 0.07 }
];
const MELODY_ECHO = { time: 0.3, feedback: 0.22, wet: 0.18 };
const MELODY_BASE_AMP = 0.42;   // 삼각파 서스테인 0.3과 비슷하게 들리도록 (귀로 다시 맞출 것)
const MELODY_GAP = 0.7;
const REGISTER_RETAP_MS = 250;

// 11/12 저음 추가 조정: A는 E♭3에서 D♭3로 2반음 더 내림.
// 11/13 사용자 지시: A를 2반음 더 내려 B2로. B(C4)·C(A4)와의 간격은 13반음·9반음.
// peakHz(음역 EQ와 코드 글자)는 그대로 유지.
// 세 음역의 기본 크기는 자동 보정하고, tests/register의 현장 보정 dB를 추가 적용.
const REGISTERS = [
  { id: 'LOW',  name: '저음역', range: 'B2–B3', baseMidi: 47, peakHz: 100,  defaultOffsetDb: 0 },
  { id: 'MID',  name: '중음역', range: 'C4–C5', baseMidi: 60, peakHz: 400,  defaultOffsetDb: 0 },
  { id: 'HIGH', name: '고음역', range: 'A4–A5', baseMidi: 69, peakHz: 2500, defaultOffsetDb: 0 }
];
const REGISTER_PEAK_GAIN = 3;
const REGISTER_PEAK_Q = 1;
const REGISTER_CALIB_KEY = 'svart.registerTest.v5'; // v5: 세 음역을 실제 멜로디의 K 가중 레벨로 맞춤
const REGISTER_LOUD_TARGET = LOUD_TARGET * Math.pow(10, 2 / 20);
let registerLevels = {};
let registerBuffers = {}; // 12/05: 멜로디를 미리 그려 둔 소리 (탭마다 사인파 50개를 새로 만들지 않음)
let registerCalibrated = null;

// 오디오 노드 내부 참조
let lowShelfFilter = null;
let peakFilter = null;
let highShelfFilter = null;
let loudnessComp = null;
let masterGain = null;
let duckGain = null;       // 음성 안내가 나오는 동안 비트·녹음을 줄임
let sampleSources = {};    // { 장소 key: p5.SoundFile } 북서울 녹음
let sampleLevels = {};     // { 장소 key: 크기를 맞춘 재생 볼륨 }
let sampleSpectra = {};    // { 장소 key: 잰 스펙트럼 (음량 보정용) }
let activeSourceKey = null;
let sourceWatchTimer = 0;

// 조절 단계 내부 상태
let adjustValue = 0;       // 현재 값 (dB)
let movedPath = 0;         // 단계 시작 후 값이 움직인 누적량 (dB)
let stepElapsed = 0;
// 행동 한 줄용 (11/22): ①②③마다 실제로 쓸어 내린 시간(첫 쓸기~마지막 쓸기, 안내 기다리는 시간 제외)과 돌린 양(그 단계 범위의 몇 배인지).
// 결과 화면에만 쓰고 저장·전송하지 않음(사용자 지시)
let adjustFirstDragAt = null;
let behaviourAdjust = [];
let voiceCue = {};         // 이 단계에서 이미 나온 조건부 안내

// 음역 고르기 내부 상태
let registerOffsets = {};
let registerPlayToken = 0;
let resultRun = 0;          // 분석 화면 순서를 도는 중에 단계가 바뀌면 멈추게
let currentVoice = null;

/**
 * p5.sound 누수 막기 (11/17). p5.SoundFile은 재생할 때마다 재생 위치를 세는 AudioWorklet 노드를 새로 만드는데,
 * 그 처리기가 끝나지 않아(process가 늘 true) 노드가 영영 남습니다 (관람객당 8개 이상, 하루 종일 켜 두면 수천 개).
 * 이 앱은 재생 위치(currentTime · addCue)를 쓰지 않으므로, 위치 세는 노드 대신 아무 데도 잇지 않은 빈 소스를 돌려줍니다.
 * p5.sound는 이 소스에 start · stop · loop · playbackRate만 부르므로 실제 소리 경로는 그대로입니다.
 */
let silentCounterBuffer = null;
p5.SoundFile.prototype._initCounterNode = function () {
  const ctx = getAudioContext();
  if (this._workletNode) { // 이 패치 전에 만들어진 것이 있으면 정리
    try { this._workletNode.disconnect(); } catch (e) { /* 이미 끊김 */ }
    this._workletNode = null;
  }
  if (!silentCounterBuffer) silentCounterBuffer = ctx.createBuffer(1, 128, ctx.sampleRate);
  const counter = ctx.createBufferSource();
  counter.buffer = silentCounterBuffer;
  return counter;
};

/**
 * 0. 녹음 파일 불러오기 (main.js의 setup()에서 호출). preload()에 넣으면 하나만 실패해도 앱이 영영 시작되지 않음.
 * 못 받은 녹음은 다시 시도하고, 받기 전까지 그 곡은 영상만 나옴. 받으면 watchActiveSource가 재생을 이어 줌
 */
function loadSamples() {
  TOUR_PLACES.forEach(({ key, audio }) => loadSample(key, audio));
}

function loadSample(key, audio) {
  loadSound(audio, (s) => {
    sampleSources[key] = s;
    if (window.GlobalState.isAudioInitialized) connectSample(key);
    if (key === 'wonwoori' && typeof onWonwooriBaseLoaded === 'function') onWonwooriBaseLoaded(s);
  }, () => setTimeout(() => loadSample(key, audio), SAMPLE_RETRY_MS));
}

// 녹음을 EQ 체인에 잇고 크기·스펙트럼을 잼
// 크기 재기는 한 곡씩 차례로, 조금씩 나눠서 (12/07 (4차)). 예전엔 첫 화면 터치(initAudio) 안에서 곡 여섯 개를
// 한 번에 재느라 터치 → 시작이 수 초 늦었음. 감상 화면은 잰 값이 생긴 뒤에야 곡을 틂(ensureTourAudio)
let sampleMeasureQueue = Promise.resolve();

function connectSample(key) {
  const s = sampleSources[key];
  s.disconnect();
  s.connect(lowShelfFilter);
  if (Number.isFinite(sampleLevels[key])) return;
  sampleMeasureQueue = sampleMeasureQueue.then(() => measureSample(key, s)).catch(() => {});
}

async function measureSample(key, s) {
  if (!s.buffer || sampleSources[key] !== s || Number.isFinite(sampleLevels[key])) return;
  const ch = bufferChannels(s.buffer);
  const { kRms, peak } = await measureLoudnessAsync(ch, s.buffer.sampleRate);
  // gainDb: 곡별로 기준보다 더 크게 (원우리 +4 dB, 12/02 작가 요청·사용자 선택). 꼭대기 한도는 그대로
  const place = typeof TOUR_PLACES !== 'undefined' && TOUR_PLACES.find((p) => p.key === key);
  const boost = place && place.gainDb ? dbToGain(place.gainDb) : 1;
  sampleSpectra[key] = await measureSpectrumAsync(ch, s.buffer.sampleRate);
  sampleLevels[key] = Math.min(LOUD_TARGET * boost / kRms, SAMPLE_PEAK_CEILING / peak);
}

/**
 * 1. 오디오 언락 + 오디오 체인. 첫 화면에서 터치하거나 이름을 넣을 때 부름 (소리는 아직 안 남)
 */
function initAudio() {
  if (window.GlobalState.isAudioInitialized) return;

  // iOS는 touchend/click 안에서만 오디오 언락을 사용자 제스처로 인정
  userStartAudio();
  getAudioContext().resume();
  setupAudioPipeline();
  loadRegisterCalibration();

  // 화면 잠금, 블루투스 재연결, 다른 앱 소리 등으로 iOS가 오디오를 멈추면 돌아올 때 다시 깨움
  getAudioContext().addEventListener('statechange', ensureAudioRunning);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) ensureAudioRunning();
  });

  window.GlobalState.isAudioInitialized = true;
}

/**
 * 이름을 넣은 뒤 첫 검사부터 시작
 */
function startFlow(initialVolumeDb) {
  initAudio();
  behaviourAdjust = []; // 앞 관람객의 행동 기록은 남기지 않음
  goToStep(0, initialVolumeDb);
}

/**
 * 오디오 컨텍스트가 멈춰 있으면 다시 켬. iOS는 사용자 제스처 안에서만 확실히 되므로 터치마다도 부름
 */
function ensureAudioRunning() {
  if (!window.GlobalState.isAudioInitialized) return;
  const ctx = getAudioContext();
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

/**
 * 개인 EQ 체인 생성
 */
// p5.Amplitude.getLevel()과 같은 뜻(입력 RMS)을 AnalyserNode에서 읽음. 화면에서 프레임마다 한 번 부름
function liteAmplitude(fft) {
  let buf = null;
  return {
    getLevel() {
      const an = fft && fft.analyser;
      if (!an || typeof an.getFloatTimeDomainData !== 'function') return 0;
      if (!buf || buf.length !== an.fftSize) buf = new Float32Array(an.fftSize);
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      return Math.sqrt(sum / buf.length);
    }
  };
}

function setupAudioPipeline() {
  const profile = window.GlobalState.userEQProfile;

  lowShelfFilter = new p5.Filter('lowshelf');
  peakFilter = new p5.Filter('peaking');
  highShelfFilter = new p5.Filter('highshelf');
  [lowShelfFilter, peakFilter, highShelfFilter].forEach((f) => f.disconnect());

  lowShelfFilter.freq(profile.lowShelf.freq);
  lowShelfFilter.gain(0);
  peakFilter.freq(profile.registerPeak.freq);
  peakFilter.res(REGISTER_PEAK_Q);
  peakFilter.gain(0);
  highShelfFilter.freq(profile.highShelf.freq);
  highShelfFilter.gain(0);

  // p5.Gain은 입력단이 기본 0.5(-6dB)라 1로 맞춤
  loudnessComp = new p5.Gain();
  loudnessComp.input.gain.value = 1;
  loudnessComp.amp(1);

  masterGain = new p5.Gain();
  masterGain.input.gain.value = 1;
  masterGain.amp(profile.masterVolume);

  lowShelfFilter.connect(peakFilter);
  peakFilter.connect(highShelfFilter);
  highShelfFilter.connect(loudnessComp);
  loudnessComp.connect(masterGain);
  duckGain = new p5.Gain();
  duckGain.input.gain.value = 1;
  duckGain.amp(1);
  masterGain.connect(duckGain);
  duckGain.connect(AudioMix.bus('program')); // all application audio shares the final output protector

  setupBeat(lowShelfFilter.input);
  registerCalibrated = calibrateRegisterLevels().catch(() => {});
  Object.keys(sampleSources).forEach(connectSample);

  const fft = new p5.FFT(0.8, 512);
  fft.setInput(masterGain);
  // 가벼운 모드: p5.Amplitude는 AudioWorklet이라 쓰지 않고, 이미 있는 FFT 분석기에서 같은 크기(RMS)를 읽음
  const amplitude = window.SVART_LITE ? liteAmplitude(fft) : new p5.Amplitude();
  if (!window.SVART_LITE) amplitude.setInput(masterGain);

  const nodes = window.GlobalState.audioNodes;
  nodes.fft = fft;
  nodes.amplitude = amplitude;
  nodes.eqChainInput = lowShelfFilter;
  nodes.masterGain = masterGain;
}

function setVoiceDuck(on) {
  if (duckGain) duckGain.amp(on ? VOICE_DUCK.gain : 1, on ? VOICE_DUCK.down : VOICE_DUCK.up);
}

/**
 * 소스 전환. key: PART1_SOURCES의 비트 이름 · TOUR_PLACES의 장소 key · null(모두 끔)
 */
function setActiveSource(key, fade = 0.3) {
  const prevKey = activeSourceKey;
  if (prevKey && prevKey !== key && sampleSources[prevKey]) {
    const prevSample = sampleSources[prevKey];
    prevSample.setVolume(0, fade);
    // 페이드 사이에 다시 이 소스로 돌아오지 않았을 때만 정지
    setTimeout(() => { if (activeSourceKey !== prevKey) prevSample.stop(); }, fade * 1000 + 50);
  }

  const beat = key && PART1_SOURCES[key] ? PART1_SOURCES[key].beat : null;
  if (beat) startBeat(beat);
  else stopBeat();

  if (key && sampleSources[key] && window.GlobalState.currentStage !== 'MUSIC') {
    const s = sampleSources[key];
    if (!s.isPlaying()) {
      s.setVolume(0);
      s.loop();
    }
    if (Number.isFinite(sampleLevels[key])) s.setVolume(sampleLevels[key], fade);
  }

  activeSourceKey = key;
}

// 잰 스펙트럼(48칸 배열)이 있으면 그것, 없으면 대략적인 기울기 이름
function sourceSpectrum(key) {
  if (PART1_SOURCES[key] && beatSpectrum(PART1_SOURCES[key].beat)) return beatSpectrum(PART1_SOURCES[key].beat);
  if (sampleSpectra[key]) return sampleSpectra[key];
  const src = PART1_SOURCES[key] || TOUR_PLACES.find((p) => p.key === key);
  return src ? src.spectrum : 'pink';
}

/**
 * 2. 단계 이동
 */
function goToStep(index, initialVolumeDb) {
  IntroSequence.cancel();
  MemeFX.cancel();
  const gs = window.GlobalState;
  const stage = FLOW_STAGES[index];
  gs.currentStage = stage;
  gs.part1.stepIndex = index;
  applyProgramVolume(); // ①을 지나면 고정 크기로 (12/07 (2차))
  gs.part1.hasMoved = false;
  applyVoiceGain(); // 안내 크기는 ①과 무관하게 처음 값 그대로 (11/21). 슬라이더 값만 다시 적용

  hushVoice();
  unlockInput(0);
  voiceCue = {};
  stopVoice();
  leavePart2();
  registerPlayToken++;
  resultRun++;
  gs.part1.resultPhase = null;

  if (stage === 'PART1_VOLUME') {
    setActiveSource('VOLUME');
    beginAdjust(stage, initialVolumeDb);
  } else if (stage === 'PART1_REGISTER') {
    setActiveSource(null);
    startRegisterTrial();
  } else if (stage === 'PART1_LOW') {
    setActiveSource('LOW');
    beginAdjust(stage);
  } else if (stage === 'PART1_HIGH') {
    setActiveSource('HIGH');
    beginAdjust(stage);
  } else if (stage.startsWith('PART2_')) {
    setActiveSource(null); // Part 2 순음은 조용한 바탕에서
    beginPart2Stage(stage);
  } else if (stage === 'RESULT') {
    setActiveSource(null);
    saveEarResult();
    runResultReveal();
  } else if (stage === 'MUSIC') {
    gs.part1.isBypassed = false;
    gs.part1.eqMix = 1;
    startTour();
    say(voicePlan('music'));
  }
}

function confirmStep() {
  const state = window.GlobalState;
  if (MemeFX.busy()) return;
  const next = state.part1.stepIndex + 1;
  if (next >= FLOW_STAGES.length) return;
  const from = state.currentStage;
  const cue = MemeFX.cueFor(from, FLOW_STAGES[next]);
  if (!cue) return goToStep(next);
  MemeFX.transition(cue, () => {
    if (state.currentStage === from) goToStep(next);
  });
}

/**
 * 분석 화면의 순서 (원우리 작가 지시 11/12). 단계는 gs.part1.resultPhase, 바뀐 시각은 resultPhaseAt
 *   tease : "저 됐어요!" → "자, 당신의 청감 코드는…! 두두둥!" (드럼롤)
 *   code  : 화면이 바뀌고 코드만 크게 "짜잔!"
 *   list  : 코드가 위로 올라가고 아래에 항목별 분석이 하나씩. "당신의 청감은 이런 특징이 있어요."
 *   ready : RESULT_READ_MS 뒤 음악 안내. 이후 보고서 아래 텍스트 클릭으로 넘어감
 * m9-4 뒤에는 전달된 한/영 발음 조각으로 실제 코드를 읽음. m9-5 · m9-6은 안내 순서에서 제외.
 */
async function runResultReveal() {
  const run = ++resultRun;
  const alive = () => run === resultRun && window.GlobalState.currentStage === 'RESULT';
  const phase = (name) => { window.GlobalState.part1.resultPhase = name; window.GlobalState.part1.resultPhaseAt = millis(); };
  phase('tease');
  await say(voicePlan('result'));
  if (!alive()) return;
  MemeFX.sound('roll');
  await say(voicePlan('resultTease'));
  if (!alive()) return;
  phase('code');
  const sting = MemeFX.sound('sting');
  await wait(sting ? sting.src.buffer.duration * 1000 + 80 : 350);
  if (!alive()) return;
  const state = window.GlobalState;
  await Promise.all([
    HearingCodeVoice.play(getFullEarCode(state.userEQProfile, state.psychoProfile), currentLang()),
    wait(RESULT_CODE_HOLD_MS)
  ]);
  if (!alive()) return;
  phase('list');
  // 동물 제목이 떠오르는 순간(visuals.js의 ANALYSIS.riseMs × 0.6) '○○ 달팽이예요!' 녹음 (12/02)
  await wait(ANALYSIS.riseMs * 0.6);
  if (!alive()) return;
  const animalId = getSnailAnalysis(state.userEQProfile, state.psychoProfile, state.userName).animal;
  const animalLine = animalVoiceId(animalId);
  // 한국어는 '당신은…!' 한 박자 쉬고 동물 이름 (12/04 작가 요청). 자막은 두 녹음 동안 '당신은 ○○ 달팽이예요!' 한 줄
  if (animalLine) await (currentLang() === 'ko' ? sayCaption(['m9-a00', animalLine], '당신은 ' + voiceText(animalLine)) : say([animalLine]));
  if (!alive()) return;
  await say(voicePlan('resultList'));
  if (!alive()) return;
  await wait(RESULT_READ_MS);
  if (!alive()) return;
  phase('ready');
  sayGuide(voicePlan('resultReady'));
}

// 분석을 다 보여 준 뒤에만 아래 텍스트 클릭으로 감상으로 넘어감
function canConfirmResult() {
  return window.GlobalState.part1.resultPhase === 'ready';
}

/**
 * 결과를 window.EAR_RESULT와 localStorage에 남김 (청감 클라우드 연결용)
 */
function saveEarResult() {
  const gs = window.GlobalState;
  const out = {
    name: gs.userName,
    lang: gs.lang,
    code: getFullEarCode(gs.userEQProfile, gs.psychoProfile),
    userEQProfile: JSON.parse(JSON.stringify(gs.userEQProfile)),
    psychoProfile: JSON.parse(JSON.stringify(gs.psychoProfile)),
    savedAt: Date.now()
  };
  window.EAR_RESULT = out;
  console.log('[결과]', out);
  try {
    localStorage.setItem(EAR_RESULT_KEY, JSON.stringify(out));
  } catch (e) {
    // 저장소를 못 쓰는 브라우저: 화면 결과만
  }
}

/**
 * 처음으로: 값을 모두 지우고 소리를 끈 뒤 이름 입력 화면으로
 */
function restartFlow() {
  IntroSequence.cancel();
  MemeFX.cancel();
  behaviourAdjust = [];
  const gs = window.GlobalState;
  const profile = gs.userEQProfile;
  profile.lowShelf.gain = 0;
  profile.highShelf.gain = 0;
  profile.registerPeak.register = null;
  profile.registerPeak.gain = 0;
  resetPsychoProfile();
  gs.part1.isBypassed = false;
  gs.part1.eqMix = 1;
  gs.part1.stepIndex = 0;
  gs.part1.hasMoved = false;
  gs.part1.overshoot = 0;
  gs.part1.lastDragAt = -1e9;
  gs.part1.lastDragDir = 0;
  gs.userName = '';
  if (typeof pointerCancel === 'function') pointerCancel();

  hushVoice();
  unlockInput(0);
  setVoiceOn(true); // 다음 관람객은 음성이 켜진 채로
  gs.lang = 'ko'; // 다음 관람객의 첫 화면은 한국어로 (12/05 일반 관람객 QC, 사용자 선택. 예전엔 영어 관람객 뒤 영어로 남았음)
  resetVoiceLevel();
  stopVoice();
  leavePart2();
  stopTour();
  registerPlayToken++;
  resultRun++;
  gs.part1.resultPhase = null;
  if (gs.isAudioInitialized) {
    setActiveSource(null, 1);
    applyEQ();
  }
  if (typeof setWonwooriDirection === 'function') setWonwooriDirection(0); // 다음 관람객은 원우리 곡 정면부터 (소리를 끈 뒤에)
  gs.currentStage = 'INIT';
  applyVoiceGain();
  // 관람객이 지나간 뒤에는 페이지를 새로 엶: 블루투스 재연결로 어긋난 오디오·쌓인 메모리를 매번 비움 (12/08, audioHealth.js)
  if (gs.isAudioInitialized && window.AudioHealth) window.AudioHealth.afterVisitor();
}

/**
 * 3. 매 프레임 업데이트 (main.js의 draw()에서 호출)
 */
function updateFlow(dt) {
  if (!window.GlobalState.isAudioInitialized) return;

  const stage = window.GlobalState.currentStage;
  if (PART1_ADJUST[stage]) updateAdjust(stage, dt);
  if (stage.startsWith('PART2_')) updatePart2();
  if (stage === 'MUSIC') updateTour();

  sourceWatchTimer += dt;
  if (sourceWatchTimer >= SOURCE_WATCH_SECONDS) {
    sourceWatchTimer = 0;
    watchActiveSource();
  }
}

/**
 * 지금 단계의 비트나 녹음이 어떤 이유로든 멈춰 있으면 다시 재생
 */
function watchActiveSource() {
  ensureAudioRunning();
  if (PART1_SOURCES[activeSourceKey]) {
    if (!isBeatOn()) startBeat(PART1_SOURCES[activeSourceKey].beat);
    ensureBeatRunning();
    return;
  }
  if (window.GlobalState.currentStage === 'MUSIC') { ensureTourAudio(); return; }
  const s = sampleSources[activeSourceKey];
  if (!s || s.isPlaying()) return;
  if (!Number.isFinite(sampleLevels[activeSourceKey])) return;
  s.setVolume(0);
  s.loop();
  s.setVolume(sampleLevels[activeSourceKey], 0.3);
}

/**
 * 4. ①③④ 조절 단계: 위아래로 쓸기 → 값
 */
function beginAdjust(stage, initialDb) {
  const cfg = PART1_ADJUST[stage];
  adjustValue = initialDb ?? random(cfg.startMin, cfg.startMax);
  movedPath = 0;
  stepElapsed = 0;
  adjustFirstDragAt = null;
  applyAdjust(stage);
  sayGuide(voicePlan(ADJUST_VOICE[stage].intro));
}

function updateAdjust(stage, dt) {
  const cfg = PART1_ADJUST[stage];
  const p1 = window.GlobalState.part1;
  stepElapsed += dt;
  p1.hasMoved = movedPath >= cfg.moveThreshold && stepElapsed >= MIN_STEP_SECONDS;
  // 확정 뒤 밈 화면(2초) 동안에도 단계는 아직 그대로라, 예전엔 여기서 '길게 눌러주세요'(m1-3 등)가 새로 시작돼
  // 다음 화면으로 넘어가며 말머리('아, 이…')가 들렸음 (12/07 (2차) 작가 QC). 전환 중에는 새 안내를 내지 않음
  if (p1.hasMoved && !voiceCue.confirm && !MemeFX.busy() && restingAfterAdjust(p1.lastDragAt)) {
    voiceCue.confirm = true;
    say(voicePlan(ADJUST_VOICE[stage].confirm));
  }
}

// 조절한 뒤 손을 떼고 쉬는 중인지: 손가락이 닿아 있지 않고, 마지막 쓸기 뒤와 앞 안내가 끝난 뒤 모두 CONFIRM_VOICE_QUIET_MS 지남
function restingAfterAdjust(lastDragAt) {
  const since = millis() - Math.max(lastDragAt || 0, lastFingerUpAt());
  return !fingerDown() && voiceQuietMs() > CONFIRM_VOICE_QUIET_MS && since > CONFIRM_VOICE_QUIET_MS;
}

// 꾹 확정: 충분히 조절했으면 바로 (안내가 끝나길 기다리지 않음). 12/03 사용자 지시 '꼭 필요할 때만 잠그기'.
// 잠금 원칙(Claude가 정함): 움직임은 측정이 망가질 때만(⑤ 고음 전, ⑦⑧ 소리 나오는 동안), 확정은 할 일을 했을 때만(덜 조절, ④ 세 소리 듣기 전)
function canConfirmAdjust() {
  return window.GlobalState.part1.hasMoved;
}

/**
 * ①은 쓰기 시작하면 1-2 (소리에 주의 유도)
 */
function voiceOnDrag(stage, dyRatio) {
  if (stage !== 'PART1_VOLUME') return;
  if (Math.abs(dyRatio) < 0.002) return; // 손 떨림
  if (!voiceCue.up) {
    voiceCue.up = true;
    say(voicePlan('adjustVolumeDrag'));
  }
}

/**
 * 쓸어 올린 양(화면 높이 비율, 위로 +)만큼 값을 옮김. 상대 조작이라 무작위 시작값이 유지되고,
 * 범위 끝에서 더 밀어도 값만 멈추므로 되돌릴 때 죽은 구간이 없다.
 */
function dragAdjust(dyRatio) {
  const stage = window.GlobalState.currentStage;
  const cfg = PART1_ADJUST[stage];
  if (!cfg) return;

  const raw = adjustValue + dyRatio * cfg.span;
  const next = constrain(raw, cfg.min, cfg.max);
  // 끝에서 더 민 양(dB). 값은 멈추고 비주얼만 고무줄처럼 늘어남 (12/02 차민휘 님 시안). 반대로 밀면 바로 0이라 되돌릴 때 죽은 구간 없음
  const over = raw - next, p1 = window.GlobalState.part1;
  if (dyRatio) p1.overshoot = over && Math.sign(over) === Math.sign(p1.overshoot || over) ? (p1.overshoot || 0) + over : 0;
  movedPath += Math.abs(next - adjustValue);
  if (adjustFirstDragAt === null) adjustFirstDragAt = millis();
  adjustValue = next;
  window.GlobalState.part1.lastDragAt = millis(); // 비주얼: 달팽이를 누르는 손가락 자국
  if (dyRatio) window.GlobalState.part1.lastDragDir = Math.sign(dyRatio); // 비주얼: ②③ 쓰는 방향 화살표 (12/02)
  voiceOnDrag(stage, dyRatio);
  applyAdjust(stage);
}

function applyAdjust(stage) {
  const cfg = PART1_ADJUST[stage];
  window.GlobalState.part1.control = (adjustValue - cfg.min) / (cfg.max - cfg.min);
  applyAdjustValue(stage);
}

function applyAdjustValue(stage) {
  const profile = window.GlobalState.userEQProfile;
  if (stage === 'PART1_VOLUME') {
    profile.masterVolume = dbToGain(adjustValue);
    applyProgramVolume();
  } else if (stage === 'PART1_LOW') {
    profile.lowShelf.gain = adjustValue;
    applyEQ();
  } else if (stage === 'PART1_HIGH') {
    profile.highShelf.gain = adjustValue;
    applyEQ();
  }
}

/**
 * 확정 버튼
 */
function tapConfirmAdjust() {
  if (!window.GlobalState.part1.hasMoved) return;
  const cfg = PART1_ADJUST[window.GlobalState.currentStage];
  const lastDrag = window.GlobalState.part1.lastDragAt;
  behaviourAdjust.push({ sec: adjustFirstDragAt === null ? 0 : Math.max(0, lastDrag - adjustFirstDragAt) / 1000, sweeps: movedPath / (cfg.max - cfg.min) });
  confirmStep();
}

/**
 * 행동 한 줄의 재료 (copy.js의 getBehaviourLine). ⑦⑧ 답 시간은 Part 2가 이미 남기는 rtMs를 씀. 없는 값은 null
 */
function getBehaviourStats() {
  const avg = (list) => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
  const raw = window.GlobalState.psychoProfile.raw || {};
  const answers = [...(raw.octave?.answers || []), ...(raw.f0?.answers || [])].map((a) => a.rtMs / 1000).filter(Number.isFinite);
  return {
    adjustSec: avg(behaviourAdjust.map((a) => a.sec)),
    sweeps: avg(behaviourAdjust.map((a) => a.sweeps)),
    answerSec: avg(answers)
  };
}

// p5.Filter.gain()은 값을 먼저 그 자리에서 바꿈(biquad.gain.value = …). 쓸기·비교 슬라이더·'원래 소리' 누르기마다
// EQ가 계단처럼 튀어(예: +10 dB → 0 dB 한 번에) 큰 음악에서 틱·지지직이 날 수 있어 짧게 이어서 바꿈 (12/06, Claude가 정함)
function smoothFilterGain(filter, db, tau = 0.012) {
  const param = filter.biquad.gain, now = getAudioContext().currentTime;
  param.cancelScheduledValues(now);
  param.setTargetAtTime(db, now, tau);
}

/**
 * 재생 크기 (12/07 (2차) 사용자 결정): ①에서 고른 크기는 ① 조절 중에만 바로 듣고, ②~⑧ 검사는 모두 고정 크기 −20 dB(① 범위 가운데).
 * 고른 크기는 감상과 청감 타워에서만: '원래 소리' = 고정 크기, '내 귀' = ①에서 고른 만큼 최대 ±4 dB
 * (① −40 dB → −4, −20 → 0, 0 → +4, dB로 고르게), 슬라이더 사이는 dB로 고르게.
 * 크기 차이만 너무 두드러지지 않게(사용자 지시 '최대 4 dB 정도'). ⑤ 고역은 따로 고정(p2FixedOut)
 */
const TEST_FIXED_DB = -20;
const MUSIC_VOLUME_SPREAD_DB = 6; // 12/07 (3차) 작가 요청 '조금만 더': 4 → 6 dB (사용자 선택)
// 감상 '내 귀' 끝에서 개인 EQ를 1.5배로 (② ③ 최대 ±15 dB, ④ +4.5 dB). 검사 중 소리는 그대로 (12/07 (3차) 작가 요청, 사용자 선택)
const MUSIC_EQ_SCALE = 1.5;
// 감상 음악 전체(원래 소리·내 귀 모두)를 검사 고정 크기보다 +6 dB (12/07 사용자 지시 +3, 12/09 작가 요청으로 +3 더)
const MUSIC_LEVEL_DB = 6;
function musicVolumeOffsetDb(masterVolume = window.GlobalState.userEQProfile.masterVolume) {
  const c = PART1_ADJUST.PART1_VOLUME, mid = (c.min + c.max) / 2, half = (c.max - c.min) / 2;
  const db = 20 * Math.log10(Math.max(1e-4, masterVolume));
  return Math.max(-1, Math.min(1, (db - mid) / half)) * MUSIC_VOLUME_SPREAD_DB;
}
function programVolume() {
  const gs = window.GlobalState, stage = gs.currentStage;
  if (stage === 'INIT' || stage === 'NAMED' || stage === 'PART1_VOLUME') return gs.userEQProfile.masterVolume;
  if (stage === 'MUSIC') {
    const p1 = gs.part1, mix = typeof p1.eqMix === 'number' ? p1.eqMix : (p1.isBypassed ? 0 : 1);
    return dbToGain(TEST_FIXED_DB + MUSIC_LEVEL_DB + musicVolumeOffsetDb() * mix);
  }
  return dbToGain(TEST_FIXED_DB);
}
function applyProgramVolume(ramp = 0.05) {
  if (masterGain) masterGain.amp(programVolume(), ramp);
}

/**
 * 5. EQ 적용 + 체감 음량 보정
 */
function applyEQ() {
  const profile = window.GlobalState.userEQProfile;
  const p1 = window.GlobalState.part1;
  const music = window.GlobalState.currentStage === 'MUSIC';
  const mix = (music
    ? (typeof p1.eqMix === 'number' ? p1.eqMix : (p1.isBypassed ? 0 : 1))
    : (p1.isBypassed ? 0 : 1)) * (music ? MUSIC_EQ_SCALE : 1);

  smoothFilterGain(lowShelfFilter, profile.lowShelf.gain * mix);
  peakFilter.freq(profile.registerPeak.freq);
  smoothFilterGain(peakFilter, profile.registerPeak.gain * mix);
  smoothFilterGain(highShelfFilter, profile.highShelf.gain * mix);

  const spectrum = sourceSpectrum(activeSourceKey);
  // ② 꼬리(저음)를 조절하는 동안은 음량 보정을 쉼: 보정이 전체 크기를 반대로 움직여 고음이 줄었다 늘었다 하는 게 들림 (원우리 작가 지시 11/12).
  // 저음만 움직이고 고음은 그대로. 다음 단계부터는 다시 보정
  const holdComp = window.GlobalState.currentStage === 'PART1_LOW';
  const compDb = mix <= 0 || holdComp ? 0 : getLoudnessCompDb(spectrum, mix);
  loudnessComp.amp(dbToGain(compDb), 0.08);
  // 감상: '원래 소리' = 고정 크기, '내 귀' = ① 선택만큼 ±4 dB, 검사 중엔 고정 크기 (programVolume)
  applyProgramVolume();
}

/**
 * EQ가 바꾼 체감 음량을 되돌리는 보정값(dB).
 * 소스 스펙트럼 × K-가중치로 EQ 전후 파워를 비교한다.
 */
function getLoudnessCompDb(spectrum, mix = 1) {
  const profile = window.GlobalState.userEQProfile;
  let before = 0;
  let after = 0;
  const weights = kBandPowers(getAudioContext().sampleRate);

  for (let i = 0; i < SPECTRUM_BANDS; i++) {
    const f = spectrumBandFreq(i); // 20Hz ~ 20kHz 로그 간격
    // 로그 간격 한 칸에 들어있는 파워: 잰 값, 아니면 white ∝ f, pink 일정, brown ∝ 1/f
    const s = Array.isArray(spectrum) ? spectrum[i] : spectrum === 'white' ? f : spectrum === 'brown' ? 1 / f : 1;
    const w = s * weights[i];
    const eqDb = getEQResponseDb(f, profile, mix);
    before += w;
    after += w * Math.pow(10, eqDb / 10);
  }
  return constrain(-10 * Math.log10(after / before), -12, 12);
}

/**
 * 개인 EQ의 주파수 f에서 이득(dB). Web Audio BiquadFilter와 같은 공식(RBJ Cookbook).
 * 비주얼에서 곡선을 그릴 때도 사용.
 */
function getEQResponseDb(f, profile, mix = 1) {
  const fs = getAudioContext().sampleRate;
  return biquadResponseDb('lowshelf', profile.lowShelf.freq, profile.lowShelf.gain * mix, 1, f, fs) +
    biquadResponseDb('peaking', profile.registerPeak.freq, profile.registerPeak.gain * mix, profile.registerPeak.q, f, fs) +
    biquadResponseDb('highshelf', profile.highShelf.freq, profile.highShelf.gain * mix, 1, f, fs);
}

function biquadResponseDb(type, f0, gainDb, q, f, fs) {
  if (gainDb === 0) return 0;

  const A = Math.pow(10, gainDb / 40);
  const w0 = 2 * Math.PI * f0 / fs;
  const cosW = Math.cos(w0);
  const sinW = Math.sin(w0);
  let b0, b1, b2, a0, a1, a2;

  if (type === 'peaking') {
    const alpha = sinW / (2 * q);
    b0 = 1 + alpha * A; b1 = -2 * cosW; b2 = 1 - alpha * A;
    a0 = 1 + alpha / A; a1 = -2 * cosW; a2 = 1 - alpha / A;
  } else {
    // Web Audio 쉘프는 기울기 S = 1 고정
    const alpha = sinW / 2 * Math.SQRT2;
    const k = 2 * Math.sqrt(A) * alpha;
    if (type === 'lowshelf') {
      b0 = A * ((A + 1) - (A - 1) * cosW + k);
      b1 = 2 * A * ((A - 1) - (A + 1) * cosW);
      b2 = A * ((A + 1) - (A - 1) * cosW - k);
      a0 = (A + 1) + (A - 1) * cosW + k;
      a1 = -2 * ((A - 1) + (A + 1) * cosW);
      a2 = (A + 1) + (A - 1) * cosW - k;
    } else {
      b0 = A * ((A + 1) + (A - 1) * cosW + k);
      b1 = -2 * A * ((A - 1) + (A + 1) * cosW);
      b2 = A * ((A + 1) + (A - 1) * cosW - k);
      a0 = (A + 1) - (A - 1) * cosW + k;
      a1 = 2 * ((A - 1) - (A + 1) * cosW);
      a2 = (A + 1) - (A - 1) * cosW - k;
    }
  }

  // |H(e^jw)|
  const w = 2 * Math.PI * f / fs;
  const c1 = Math.cos(w), s1 = Math.sin(w);
  const c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const numRe = b0 + b1 * c1 + b2 * c2, numIm = -(b1 * s1 + b2 * s2);
  const denRe = a0 + a1 * c1 + a2 * c2, denIm = -(a1 * s1 + a2 * s2);
  const mag2 = (numRe * numRe + numIm * numIm) / (denRe * denRe + denIm * denIm);
  return 10 * Math.log10(mag2);
}

/**
 * 결과 단계: 내 EQ ↔ 원래 소리 슬라이더(0 = 원래 소리, 1 = 내 EQ) 및 비교
 */
function setResultEqMix(mix) {
  const p1 = window.GlobalState.part1;
  const m = constrain(mix, 0, 1);
  if (p1.eqMix === m) return;
  p1.eqMix = m;
  p1.isBypassed = m < 0.5;
  applyEQ();
  if (typeof applyTourMix === 'function') applyTourMix(); // 원우리: 원래 소리 = 정면 원본 (tour.js)
}

function setResultBypass(on) {
  setResultEqMix(on ? 0 : 1);
}

/**
 * 6. ② 음역 고르기
 */
function startRegisterTrial() {
  const reg = window.GlobalState.part1.register;
  // 카드는 x축(음고) 위 제자리에 고정하고, 처음 들려주는 순서는 B - A - C 고정 (사용자 지시 11/06)
  reg.order = REGISTERS.map((r) => r.id);
  reg.playOrder = [1, 0, 2]; // 화면 A(저)·B(중)·C(고), 처음 재생만 B→A→C (사용자 확정 2026-11-09)
  reg.selectedCard = -1;
  reg.lastTap = 0;
  reg.blockedTap = null;
  reg.playingCard = -1;
  reg.isAutoPlaying = true;
  introRegister();
}

async function introRegister() {
  const token = ++registerPlayToken;
  await say(voicePlan('registerIntro'));
  await registerCalibrated;
  if (token !== registerPlayToken) return;
  if (!(await playAllRegisterCards())) return;
  // 세 소리를 다 들려준 뒤 선택 안내. 확정은 안내를 기다리지 않고, 하나를 고르면 바로 (12/03 '꼭 필요할 때만 잠그기')
  sayGuide(voicePlan('registerAfter'));
}

// 세 멜로디를 끝까지 들려줬으면 true
async function playAllRegisterCards() {
  const reg = window.GlobalState.part1.register;
  const token = ++registerPlayToken;
  reg.isAutoPlaying = true;

  for (const i of reg.playOrder) {
    if (token !== registerPlayToken) return false;
    reg.playingCard = i;
    playRegister(reg.order[i]);
    await wait((MELODY_LENGTH + MELODY_GAP) * 1000);
  }
  if (token !== registerPlayToken) return false;

  reg.playingCard = -1;
  reg.isAutoPlaying = false;
  return true;
}

async function tapRegisterCard(i) {
  const reg = window.GlobalState.part1.register;
  if (reg.isAutoPlaying) { reg.blockedTap = { i, at: millis() }; return; } // 자동 재생 중엔 고르지 않고 누른 글자만 깜빡 (12/03)

  // 같은 글자를 0.25초 안에 다시 누르면 무시(연타로 멜로디가 계속 새로 시작되지 않게, 12/05 Claude가 정함)
  if (reg.selectedCard === i && reg.lastTap && millis() - reg.lastTap < REGISTER_RETAP_MS) return;
  reg.lastTap = millis();
  reg.selectedCard = i;
  const token = ++registerPlayToken;
  reg.playingCard = i;
  playRegister(reg.order[i]);
  await wait(MELODY_LENGTH * 1000);
  if (token !== registerPlayToken) return;
  reg.playingCard = -1;
}

function confirmRegister() {
  const reg = window.GlobalState.part1.register;
  if (reg.isAutoPlaying || reg.selectedCard < 0) return; // 세 소리를 다 듣고 하나를 골라야 확정

  const chosen = REGISTERS.find((r) => r.id === reg.order[reg.selectedCard]);
  const peak = window.GlobalState.userEQProfile.registerPeak;
  peak.register = chosen.id;
  peak.freq = chosen.peakHz;
  peak.gain = REGISTER_PEAK_GAIN;
  peak.q = REGISTER_PEAK_Q;
  applyEQ();

  confirmStep();
}

/**
 * 멜로디 재생: 음마다 배음 사인파 묶음 + 탁 치고 사라지는 엔벨로프 → 메아리 → masterGain (EQ는 거치지 않음)
 */
function playRegister(registerId) {
  stopVoice();
  const ctx = getAudioContext(), buffer = registerBuffers[registerId];
  // 12/05 작가 제보(C 연타 뒤 클릭 노이즈가 계속): 예전엔 탭마다 사인파·게인 약 100개와 메아리 고리를 새로 만들어
  // 연타하면 수천 개가 한꺼번에 살아 있었음. 미리 그린 소리 하나만 틂(그리기 전이면 예전 방식).
  const voice = buffer ? createBufferVoice(buffer, ctx, masterGain.input) : createRegisterVoice(registerId, ctx, masterGain.input);
  currentVoice = voice;
  setTimeout(() => disposeVoice(voice), voice.duration * 1000);
}

function createBufferVoice(buffer, ctx, destination) {
  const src = ctx.createBufferSource(), out = ctx.createGain();
  src.buffer = buffer; src.connect(out); out.connect(destination);
  src.start(ctx.currentTime + 0.03);
  src.onended = () => disposeVoice(voice);
  const voice = { oscs: [src], out, nodes: [], disposed: false, duration: buffer.duration + 0.2 };
  return voice;
}

// Shared by playback and OfflineAudioContext mix verification.
function createRegisterVoice(registerId, ctx, destination, options = {}) {
  const reg = REGISTERS.find((r) => r.id === registerId);
  const offsetDb = options.offsetDb ?? getRegisterOffset(reg);
  const level = Math.min(0.95, MELODY_BASE_AMP * dbToGain(offsetDb));
  const t0 = ctx.currentTime + 0.03;

  const out = ctx.createGain();
  out.gain.value = options.normalization ?? registerLevels[registerId] ?? dbToGain(AudioMix.settings.melodyTrimDb);
  out.connect(destination);
  // 메아리: 원래 소리 + 지연(되먹임)된 옅은 소리
  const delay = ctx.createDelay(1);
  delay.delayTime.value = MELODY_ECHO.time;
  const fb = ctx.createGain();
  fb.gain.value = MELODY_ECHO.feedback;
  const wet = ctx.createGain();
  wet.gain.value = MELODY_ECHO.wet;
  const dry = ctx.createGain();
  dry.connect(out);
  dry.connect(delay);
  delay.connect(fb);
  fb.connect(delay);
  delay.connect(wet);
  wet.connect(out);

  const ampSum = MELODY_PARTIALS.reduce((a, p) => a + p.amp, 0);
  const oscs = [];
  let t = t0;
  MELODY_STEPS.forEach((step, k) => {
    const f = midiToFreq(reg.baseMidi + step);
    const end = t + MELODY_DURS[k] + 0.35; // 다음 음과 살짝 겹치며 울림이 이어짐
    MELODY_PARTIALS.forEach((p) => {
      if (f * p.n > 16000) return;
      const osc = ctx.createOscillator();
      osc.frequency.value = f * p.n;
      const g = ctx.createGain();
      const peak = level * p.amp / ampSum;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.006);
      g.gain.setTargetAtTime(0, t + 0.006, p.tau);
      g.gain.setValueAtTime(peak * Math.exp(-(end - 0.05 - t - 0.006) / p.tau), end - 0.05); // 그때 남은 크기에서 0으로
      g.gain.linearRampToValueAtTime(0, end);
      osc.connect(g);
      g.connect(dry);
      osc.start(t);
      osc.stop(end + 0.01);
      oscs.push(osc);
    });
    t += MELODY_DURS[k];
  });

  return { oscs, out, nodes: [dry, delay, fb, wet], disposed: false, duration: t - t0 + 2.5 };
}

async function calibrateRegisterLevels() {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const sr = getAudioContext().sampleRate;
  for (const reg of REGISTERS) {
    // 멜로디와 짧은 잔향 구간을 재서 긴 끝 무음이 크기 비교에 끼지 않게 함.
    const ctx = new Off(2, Math.ceil((MELODY_LENGTH + 0.5) * sr), sr);
    createRegisterVoice(reg.id, ctx, ctx.destination, { normalization: 1, offsetDb: 0 });
    const buffer = await ctx.startRendering();
    const measured = measureLoudness(bufferChannels(buffer), sr);
    registerLevels[reg.id] = Math.min(REGISTER_LOUD_TARGET / measured.kRms, BEAT_PEAK_CEIL / measured.peak);
  }
  // 실제로 틀 소리(크기 맞춤·메아리 꼬리 포함)를 한 번씩 그려 둠
  for (const reg of REGISTERS) {
    const ctx = new Off(2, Math.ceil((MELODY_LENGTH + 2.5) * sr), sr);
    createRegisterVoice(reg.id, ctx, ctx.destination);
    registerBuffers[reg.id] = await ctx.startRendering();
  }
}

function stopVoice() {
  if (!currentVoice) return;
  const voice = currentVoice;
  currentVoice = null;
  // 예전엔 0.03초에 소리를 줄이고 0.2초 뒤에야 멈춰, 빨리 연타하면 소리 없는 멜로디가 수십 개 동시에 돌았음(12/06 계측 101개).
  // 줄이기와 멈추기를 disposeVoice(약 0.04초 페이드 뒤 멈춤) 한 번으로
  disposeVoice(voice);
}

function disposeVoice(voice) {
  if (voice.disposed) return;
  voice.disposed = true;
  if (currentVoice === voice) currentVoice = null;
  // 울리는 멜로디를 바로 stop()하면 틱 소리가 남(12/06 작가 제보: C 연타 클릭). 짧게 줄인 뒤 멈춤
  AudioMix.fadeStop(voice.out, voice.oscs, { nodes: voice.nodes });
}

function loadRegisterCalibration() {
  try {
    const saved = JSON.parse(localStorage.getItem(REGISTER_CALIB_KEY));
    registerOffsets = (saved && saved.offsets) || {};
  } catch (e) {
    registerOffsets = {};
  }
}

function getRegisterOffset(reg) {
  const v = registerOffsets[reg.id];
  return typeof v === 'number' ? v : reg.defaultOffsetDb;
}

// 유틸
function dbToGain(db) {
  return Math.pow(10, db / 20);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
