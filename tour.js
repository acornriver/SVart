/**
 * 청각 다변기 (Sound Variator) - 결과: 북서울 산책 + 청감타워로 보내기
 *
 * "이 달팽이가 북서울미술관 주변에 가 본다면?"
 * 결과 화면에서 개인 EQ를 입힌 작가 곡 세 개를 끝까지 차례로 들려주고(북서울 소리 세 개는 골라 들을 수 있음),
 * 그 장소 영상을 캔버스 뒤에 고대비 흑백으로 깝니다. 버튼으로 고른 곡부터 남은 곡을 순서대로 재생합니다.
 * 작가 곡 세 개를 모두 들으면 결과를 청감타워로 보내고(cloud/send.js), 달팽이가 기어 나간 뒤 QR·크레딧 화면(visuals.js의 towerCard)을 보여 주고 첫 화면으로 돌아갑니다.
 *
 * 영상과 소리는 전시 내내 멈추면 안 됩니다: 영상은 처음에 blob으로 받아 두고, 1초마다 멈췄는지 확인해 다시 재생합니다.
 */

// 감상 화면의 여섯 소리 (원우리 작가 지시 11/13): 작가 곡 3개 + 북서울 소리 3개.
// 작가 곡(음악 + 스펙트로그램 영상)은 11/20쯤 올 예정이라 그때까지 안 쓰던 북서울 녹음을 임시로 겁니다 (사용자 확정).
// 곡이 오면 위 세 줄의 audio · video 경로만 바꾸면 됩니다. key는 소리·영상을 찾는 이름이라 그대로 둡니다.
// spectrum은 음량 보정용 대략적 기울기. 버튼 글자는 copy.js의 labelKey, 작가 곡은 그 아래 작게 곡 제목(titleKey)
const TOUR_PLACES = [
  // 원우리: 12/01 작가 곡 적용. 소리는 ⑥ 방향별 바이노럴(wonwooriFile). 영상은 12/03 작가 영상(원본 render/wonwoori-video-2026-12-02, 변환 scripts/prepare-wonwoori-video.sh), 곡 시간에 맞춰 돎
  { labelKey: 'artist.wonwoori',      titleKey: 'track.wonwoori', key: 'wonwoori', audio: './media/audio/wonwoori/az000.m4a', video: './media/video/wonwoori.mp4', spectrum: 'pink', gainDb: 4, syncVideo: true }, // 12/02 작가 요청으로 키움. +6 dB는 ① 최대에서 피크 보호기 펌핑이 있어 +4 dB로 (사용자 선택)
  // 쿠빈·콜라보: 12/02 작가 곡·영상 적용(원본 render/felix-2026-12-01, 변환 scripts/prepare-felix.sh).
  // 영상은 곡과 같은 길이의 스펙트로그램이라 곡 재생 시간에 맞춰 돌고(syncVideo), 흑백·대비 필터 없이 보임(artistVideo) (Claude가 정함)
  { labelKey: 'artist.felix',         titleKey: 'track.felix',    key: 'felix',    audio: './media/audio/felix.m4a',      video: './media/video/felix.mp4',  spectrum: 'pink', syncVideo: true },
  { labelKey: 'artist.collaboration', titleKey: 'track.collab',   key: 'collab',   audio: './media/audio/collab.m4a',     video: './media/video/collab.mp4', spectrum: 'pink', syncVideo: true },
  { labelKey: 'place.water',    key: 'water',    audio: './media/audio/water.m4a',    video: './media/video/water.mp4',    spectrum: 'pink' },  // 당현천 물소리
  { labelKey: 'place.train-go', key: 'train-go', audio: './media/audio/train-go.m4a', video: './media/video/train-go.mp4', spectrum: 'brown' }, // 중계역 지하철
  { labelKey: 'place.car-move', key: 'car-move', audio: './media/audio/car-move.m4a', video: './media/video/car-move.mp4', spectrum: 'pink' }   // 북서울미술관 앞 지나가는 차
];
const TOUR_FADE = 1.2;          // 장소 사이 소리 크로스페이드 (초)
const SEND_WALK_MS = 4200;      // 보내기: 화면 밖으로 기어 나가는 시간
const SEND_HOLD_MS = 300000;    // QR·크레딧은 5분 뒤 자동 복귀 (12/02 작가 요청: QR 찍을 시간 넉넉히. 예전 1분)
const TOWER_CARD_GUARD_MS = 1500; // QR 화면이 뜨자마자 잘못 눌러 넘어가지 않게 기다리는 시간
// 작가 곡 3개(TOUR_REQUIRED)의 실제 재생이 모두 끝나면 QR·크레딧으로 이동합니다 (12/03, 예전 6곡).
const TOWER_FALLBACK_MS = 60000;

/* ---------- 원우리 곡: ⑥ 편한 자리 방향으로 곡의 정면을 돌림 (12/01, 작가·희언님 렌더) ----------
 * media/audio/wonwoori/az<AAA>.m4a = 곡의 정면이 시계 방향 AAA°(+ = 오른쪽)에 오는 바이노럴 렌더, 10° 간격 36개 (사용자 선택).
 * 원본·만든 법은 render/wonwoori-2026-11-30/README.md, 변환은 scripts/prepare-wonwoori.sh.
 * 정면(az000)은 처음에 받아 두고, ⑥이 끝나면 그 방향 파일을 받아 바꿔 끼움. 못 받았거나 ⑥ 결과가 없으면 정면.
 * 방향 = ⑥ 두 번의 실제 각도(앞뒤 접기 전)의 원 위 평균. 두 답이 정반대라 평균이 없으면 마지막 답 (사용자 선택).
 * 크기 보정은 정면 파일로 잰 값을 모든 방향에 그대로 써서 방향끼리 작은 차이를 남김 (Claude가 정함) */
const wonwooriFile = (az) => `./media/audio/wonwoori/az${String(az).padStart(3, '0')}.m4a`;
let wonwoori = { base: null, wantAz: 0, az: 0, pending: null };

function wonwooriAzFromCenter(r) {
  const ok = (r && r.trials || []).filter((f) => f.ok && Number.isFinite(f.angle));
  if (!ok.length) return 0;
  let x = 0, y = 0;
  ok.forEach((f) => { x += Math.cos(f.angle * Math.PI / 180); y += Math.sin(f.angle * Math.PI / 180); });
  const deg = Math.hypot(x, y) / ok.length < 0.2 ? ok[ok.length - 1].angle : Math.atan2(y, x) * 180 / Math.PI;
  return ((Math.round(deg / 10) * 10) % 360 + 360) % 360;
}

// part1_audio.js의 loadSample이 정면 파일을 다 받으면 부름
function onWonwooriBaseLoaded(s) {
  wonwoori.base = s;
  if (wonwoori.wantAz !== 0) setWonwooriDirection(wonwoori.wantAz); // ⑥이 먼저 끝났으면 이제 받음
}

function setWonwooriDirection(az) {
  wonwoori.wantAz = az;
  if (!wonwoori.base || typeof loadSound !== 'function') return;
  if (az === 0) { wonwooriSwap(wonwoori.base, 0); return; }
  if (az === wonwoori.az) return;
  loadSound(wonwooriFile(az), (s) => {
    if (wonwoori.wantAz !== az) { s.dispose(); return; } // 그사이 다음 관람객으로 바뀜
    wonwooriSwap(s, az);
  }, () => { /* 못 받으면 정면 그대로 */ });
}

// 지금 원우리 곡이 울리는 중이면 다음에 그 칸을 고를 때 바꿈
function wonwooriSwap(s, az) {
  if (activeSourceKey === 'wonwoori') { wonwoori.pending = { s, az }; return; }
  wonwoori.pending = null;
  const old = sampleSources.wonwoori;
  // 앞 파일은 잦아드는 중일 수 있어 다 줄어든 뒤 치움 (정면 파일은 계속 둠)
  if (old && old !== s && old !== wonwoori.base) setTimeout(() => { try { old.stop(); old.dispose(); } catch (e) { /* 이미 치움 */ } }, 1500);
  sampleSources.wonwoori = s;
  wonwoori.az = az;
  if (window.GlobalState.isAudioInitialized && s !== wonwoori.base) { s.disconnect(); s.connect(lowShelfFilter); }
}

function applyWonwooriPending() {
  if (wonwoori.pending && activeSourceKey !== 'wonwoori') wonwooriSwap(wonwoori.pending.s, wonwoori.pending.az);
}

const BACKDROP_FADE = 0.8;      // 영상 크로스페이드 (초)
const BACKDROP_STALL_SECONDS = 2;

let backdropVideos = {};   // { 장소 key: HTMLVideoElement }
let backdropBlobs = {};    // { 장소 key: blob URL } 받아 뒀지만 아직 재생 중이라 못 바꾼 것
let backdropKey = null;
let backdropWatch = { t: 0, lastTime: -1, stalled: 0 };
let sendTimers = [];

// 자동 보내기 전에 끝까지 들어야 하는 곡: 작가 곡 세 개(윗줄). 북서울 소리 세 개는 골라 들을 수 있지만 순서에 넣지 않음 (12/03 사용자 지시. 예전 12/02엔 여섯 곡 모두)
const TOUR_REQUIRED = TOUR_PLACES.map((p, i) => (p.labelKey.startsWith('artist.') ? i : -1)).filter((i) => i >= 0);
function tourAllDone() {
  const done = tourState().completed || [];
  return TOUR_REQUIRED.every((i) => done.includes(i));
}

function tourState() {
  return window.GlobalState.tour;
}

function tourPlace() {
  return TOUR_PLACES[tourState().index];
}

/**
 * 결과 단계 시작 (part1_audio.js의 goToStep()에서 호출)
 */
function startTour() {
  const tour = tourState();
  tour.index = 0;
  tour.sendAt = null;
  tour.earId = null;
  tour.startAt = millis();
  tour.pinned = false;
  tour.completed = [];
  tour.listenAt = millis();
  tour.towerReady = false;
  hideTowerCard();
  enterPlace();
}

function enterPlace() {
  const tour = tourState();
  applyWonwooriPending();
  tour.placeAt = millis();
  setActiveSource(tourPlace().key, TOUR_FADE);
  applyEQ(); // 음량 보정이 이 장소 녹음의 스펙트럼 기준이 되도록
  showBackdrop(tourPlace().key);
  stopTourAudio();
  ensureTourAudio();
}

function selectTourPlace(index) {
  const tour = tourState();
  if (tour.sendAt !== null) return;
  const next = ((index % TOUR_PLACES.length) + TOUR_PLACES.length) % TOUR_PLACES.length;
  tour.index = next;
  tour.pinned = true;
  tour.listenAt = millis();
  enterPlace();
}

/**
 * 매 프레임 (part1_audio.js의 updateFlow()에서 호출)
 */
function updateTour() {
  const tour = tourState();
  if (tour.sendAt !== null) return;
  if (tourAllDone()) {
    if (!voiceBusy()) sendToTower();
    return;
  }
  ensureTourAudio();
}

// Native playback uses the decoded recordings and the existing EQ/level calibration.
// AudioContext time pauses with audio suspension, so waiting/backgrounding never skips music.
let tourAudio = null;
function tourElapsed() {
  if (!tourAudio) return 0;
  if (tourAudio.ended) return tourAudio.offset;
  return Math.min(tourAudio.duration, tourAudio.offset + Math.max(0, getAudioContext().currentTime - tourAudio.startedAt));
}
function stopTourAudio() {
  if (!tourAudio) return;
  const previous = tourAudio;
  tourAudio = null;
  previous.source.onended = null;
  const now = getAudioContext().currentTime;
  previous.gain.gain.setTargetAtTime(0, now, .005);
  try { previous.source.stop(now + .02); } catch {}
  const orig = previous.orig;
  if (orig) { orig.gain.gain.setTargetAtTime(0, now, .005); try { orig.source.stop(now + .02); } catch {} }
  setTimeout(() => {
    previous.source.disconnect(); previous.gain.disconnect();
    if (orig) { orig.source.disconnect(); orig.gain.disconnect(); }
  }, 30);
}

// 원우리 곡: 슬라이더 '원래 소리' 쪽은 ⑥과 상관없이 정면 원본(az000), '내 귀' 쪽은 ⑥ 방향 파일 (12/02 작가 확정).
// 두 파일을 같은 시점에 함께 재생하고 슬라이더 위치로 크로스페이드. 정면이면(az000) 한 파일만.
// 두 파일은 같은 곡이라 서로 많이 닮아서, 같은 파워(sin/cos) 곡선이면 가운데가 약 2 dB 커짐.
// sin/cos의 1.75제곱이면 슬라이더 어디에서도 양 끝과 ±0.5 dB 안 (az090·180·270 실측, 12/02 Claude가 정함)
const TOUR_XFADE_EXP = 1.75;
function tourMixGains(level) {
  const p1 = window.GlobalState.part1;
  const mix = typeof p1.eqMix === 'number' ? p1.eqMix : (p1.isBypassed ? 0 : 1);
  return { mine: level * Math.pow(Math.sin(mix * Math.PI / 2), TOUR_XFADE_EXP), orig: level * Math.pow(Math.cos(mix * Math.PI / 2), TOUR_XFADE_EXP) };
}
function applyTourMix() {
  if (!tourAudio || !tourAudio.orig) return;
  const g = tourMixGains(tourAudio.level), now = getAudioContext().currentTime;
  tourAudio.gain.gain.setTargetAtTime(g.mine, now, .03);
  tourAudio.orig.gain.gain.setTargetAtTime(g.orig, now, .03);
}
function ensureTourAudio() {
  const tour = tourState();
  if (tour.sendAt !== null || tourAllDone()) return;
  if (tourAudio && !tourAudio.ended) return;
  const sample = sampleSources[tourPlace().key];
  if (!sample || !sample.buffer || !Number.isFinite(sampleLevels[tourPlace().key])) return;
  const offset = tourAudio ? tourElapsed() : 0;
  stopTourAudio();
  const context = getAudioContext(), source = context.createBufferSource(), gain = context.createGain();
  const level = sampleLevels[tourPlace().key];
  source.buffer = sample.buffer;
  source.connect(gain); gain.connect(lowShelfFilter.input);
  const playback = tourAudio = { source, gain, level, startedAt: context.currentTime, duration: sample.buffer.duration, offset, ended: false, orig: null };
  const base = tourPlace().key === 'wonwoori' && wonwoori.base && wonwoori.base !== sample && wonwoori.base.buffer;
  if (base) {
    const o = { source: context.createBufferSource(), gain: context.createGain() };
    o.source.buffer = base;
    o.source.connect(o.gain); o.gain.connect(lowShelfFilter.input);
    playback.orig = o;
    const g = tourMixGains(level);
    gain.gain.value = g.mine; o.gain.gain.value = g.orig;
  } else gain.gain.value = level;
  source.onended = () => {
    if (tourAudio !== playback || tour.sendAt !== null) return;
    if (tourElapsed() < playback.duration - .05) { playback.offset = tourElapsed(); playback.ended = true; return; }
    if (!tour.completed.includes(tour.index)) tour.completed.push(tour.index);
    stopTourAudio();
    if (tourAllDone()) { tour.towerReady = true; return; }
    // 다음 = 지금 곡 뒤에서 아직 안 들은 작가 곡 (북서울 소리를 고른 뒤에도 작가 곡으로 돌아감)
    do { tour.index = (tour.index + 1) % TOUR_PLACES.length; } while (!TOUR_REQUIRED.includes(tour.index) || tour.completed.includes(tour.index));
    enterPlace();
  };
  const at = Math.min(offset, Math.max(0, playback.duration - .001)), when = context.currentTime + .01;
  source.start(when, at);
  if (playback.orig) playback.orig.source.start(when, Math.min(at, Math.max(0, playback.orig.source.buffer.duration - .001)));
  setTimeout(syncBackdrop, 20); // 작가 영상은 곡 시작과 함께 그 자리로
}

/**
 * 청감타워로 보내기: 기어 나감 → 소리·영상을 줄임 → 문구 → 첫 화면
 */
function sendToTower() {
  const tour = tourState();
  if (tour.sendAt !== null) return;
  tour.sendAt = millis();
  stopTourAudio();
  hushVoice();
  if (window.svartCloud && window.EAR_RESULT) {
    try { tour.earId = window.svartCloud.sendEar(window.EAR_RESULT); }
    catch (error) { console.warn('[cloud] unable to persist outbox:', error.message); }
  } // 뒤에서 전송. 화면 흐름을 막지 않음
  sendTimers.push(setTimeout(() => {
    setActiveSource(null, 1.5);
    showBackdrop(null);
  }, SEND_WALK_MS * 0.7));
  // 업로드를 기다리지 않음: ID는 보내는 순간 정해지고, 없으면(로컬·대기열 실패) 코드만으로 열림
  const url = towerMobileUrl(tour.earId, window.EAR_RESULT && window.EAR_RESULT.code, window.GlobalState.psychoProfile.hueDeg);
  sendTimers.push(setTimeout(() => {
    if (window.GlobalState.currentStage === 'MUSIC' && tourState().sendAt !== null) showTowerCard(url);
  }, SEND_WALK_MS));
  sendTimers.push(setTimeout(() => {
    if (window.GlobalState.currentStage === 'MUSIC' && tourState().sendAt !== null) restartFlow();
  }, SEND_WALK_MS + SEND_HOLD_MS));
}

/**
 * 관객이 휴대폰으로 자기 결과를 여는 주소 (SVartTower 첫 화면, allearsare.love).
 * ear = Firestore 문서 ID(있을 때만), code = 청감 코드. 코드에는 괄호와 '/'가 있어 searchParams로 인코딩함.
 * hue = 달팽이 무지개 색상(0~359). 색은 코드에 없어서, 전송이 안 돼 코드만으로 열 때도 같은 색이 나오게 함께 담음 (11/15)
 */
function towerMobileUrl(earId, code, hueDeg) {
  const base = window.CloudConfig && window.CloudConfig.MOBILE_URL;
  if (!base) return '';
  const url = new URL(base);
  if (earId) url.searchParams.set('ear', earId);
  if (code) url.searchParams.set('code', code);
  if (typeof hueDeg === 'number' && Number.isFinite(hueDeg)) url.searchParams.set('hue', String(Math.round(hueDeg) % 360));
  // 영어로 검사한 관람객은 휴대폰 화면도 영어로 열림 (11/22). 한국어는 기본이라 붙이지 않음
  if (window.GlobalState && window.GlobalState.lang === 'en') url.searchParams.set('lang', 'en');
  return url.href;
}

// 지금 고른 곡의 길이(ms). 아직 못 읽었으면 대신값
function tourTrackMs() {
  const s = typeof sampleSources !== 'undefined' && sampleSources[tourPlace().key];
  const sec = s && s.isLoaded && s.isLoaded() ? s.duration() : 0;
  return sec > 0 ? sec * 1000 : TOWER_FALLBACK_MS;
}

function listenedEnough() {
  return tourAllDone();
}

// 음악을 다 들은 것 같으면 청감타워로 보내라는 큰 안내·화살표를 띄움
function towerPromptOn() {
  const tour = tourState();
  return tour.sendAt === null && !!tour.towerReady;
}

// 보내기 진행 0(시작) ~ 1(화면 밖). 보내기 전이면 -1
function sendProgress() {
  const at = tourState().sendAt;
  return at === null ? -1 : Math.min(1, (millis() - at) / SEND_WALK_MS);
}

function stopTour() {
  sendTimers.forEach(clearTimeout);
  sendTimers = [];
  stopTourAudio();
  tourState().sendAt = null;
  tourState().earId = null;
  hideTowerCard(); // 다음 관람객에게 앞사람 QR이 남지 않게
  showBackdrop(null);
}

/* ---------- 배경 영상 ---------- */

/**
 * 장소별 배경 <video>를 만들어 캔버스 뒤에 깐다 (main.js의 setup()에서 호출).
 * 소리는 Web Audio 쪽 녹음이 내므로 영상은 항상 음소거. iOS는 muted + playsinline이어야 자동재생된다.
 */
function setupBackdrops() {
  TOUR_PLACES.forEach(({ key, video, syncVideo }) => {
    const v = document.createElement('video');
    v.className = syncVideo ? 'backdrop artist-video' : 'backdrop';
    v.src = video;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.preload = 'metadata';
    v.style.transition = `opacity ${BACKDROP_FADE}s ease`;
    // loop 속성이 있어도 끝에서 멈추는 브라우저가 있어 직접 처음으로 되감음
    v.addEventListener('ended', () => {
      v.currentTime = 0;
      if (backdropKey === key) playBackdrop(v);
    });
    document.body.prepend(v);
    backdropVideos[key] = v;
  });
  cacheBackdrops();
}

/**
 * 영상을 처음에 전부 메모리(blob)로 받아 둔다. 전시장 와이파이가 끊겨도 장소가 바뀔 때 멈추지 않게.
 * 받기 전이나 실패하면 원래 주소로 스트리밍한다. 지금 보이는 영상은 끊기지 않게 다음에 숨겨질 때 바꾼다.
 */
async function cacheBackdrops() {
  for (const { key, video } of TOUR_PLACES) {
    try {
      const res = await fetch(video);
      if (!res.ok) continue;
      const url = URL.createObjectURL(await res.blob());
      if (backdropKey === key) backdropBlobs[key] = url;
      else swapBackdropSrc(backdropVideos[key], url);
    } catch (e) {
      // 네트워크 오류: 스트리밍으로 계속
    }
  }
}

function swapBackdropSrc(v, url) {
  v.src = url;
  v.load();
}

function playBackdrop(v) {
  v.play().catch(() => {}); // 자동재생이 막혀도 화면은 그대로. 감시와 다음 터치에서 다시 시도
}

/**
 * 장소 영상으로 바꿈 (key가 null이면 모두 숨김)
 */
function showBackdrop(key) {
  const prevKey = backdropKey;
  const prev = backdropVideos[prevKey];
  const next = backdropVideos[key];
  backdropKey = key;
  backdropWatch = { t: 0, lastTime: -1, stalled: 0 };

  if (prev && prev !== next) {
    prev.style.opacity = 0;
    setTimeout(() => {
      if (backdropKey === prevKey) return;
      prev.pause();
      if (backdropBlobs[prevKey]) {
        swapBackdropSrc(prev, backdropBlobs[prevKey]);
        delete backdropBlobs[prevKey];
      }
    }, BACKDROP_FADE * 1000 + 50);
  }
  if (next) {
    playBackdrop(next);
    next.style.opacity = 1;
  }
}

/**
 * 매 프레임 (main.js의 draw()에서 호출). 1초마다 지금 영상이 실제로 흐르는지 확인하고,
 * 멈췄거나(화면 잠금, 자동재생 거부) 시간이 안 흐르면(버퍼링 멈춤) 다시 재생한다.
 */
function watchBackdrop() {
  const v = backdropVideos[backdropKey];
  if (!v) return;
  backdropWatch.t += Math.min(deltaTime, 100) / 1000;
  if (backdropWatch.t < 1) return;
  backdropWatch.t = 0;
  syncBackdrop();

  if (v.paused) {
    playBackdrop(v);
    return;
  }
  if (v.currentTime === backdropWatch.lastTime) {
    backdropWatch.stalled += 1;
    if (backdropWatch.stalled >= BACKDROP_STALL_SECONDS) {
      backdropWatch.stalled = 0;
      v.currentTime = v.currentTime; // 디코더를 다시 깨움
      playBackdrop(v);
    }
  } else {
    backdropWatch.stalled = 0;
  }
  backdropWatch.lastTime = v.currentTime;
}

/**
 * 작가 영상(스펙트로그램)을 지금 곡의 재생 시간에 맞춤. 0.25초 넘게 어긋나면 그 자리로 옮김 (12/02).
 * 곡이 울리는 동안만 맞추고, 곡 사이·멈춤에서는 건드리지 않음
 */
function syncBackdrop() {
  const place = TOUR_PLACES.find((p) => p.key === backdropKey);
  const v = backdropVideos[backdropKey];
  if (!place || !place.syncVideo || !v || !tourAudio || tourAudio.ended || tourPlace().key !== backdropKey) return;
  if (!(v.readyState >= 1) || !Number.isFinite(v.duration)) return;
  const want = Math.min(tourElapsed(), Math.max(0, v.duration - 0.05));
  if (Math.abs(v.currentTime - want) > 0.25) v.currentTime = want;
}

/**
 * 터치할 때마다 호출. 자동재생이 막힌 기기도 사용자 제스처 안에서는 재생된다.
 */
function resumeBackdrop() {
  const v = backdropVideos[backdropKey];
  if (v && v.paused) playBackdrop(v);
}

function hasBackdrop() {
  return backdropKey !== null;
}
