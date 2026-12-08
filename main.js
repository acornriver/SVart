/**
 * 청각 다변기 (Sound Variator) - Main Application Router
 *
 * 첫 화면(제목을 눌러 시작, 언어·음성 고르기) → Part 1 네 단계 → Part 2 네 단계
 * → 분석(RESULT) → 세 소리 감상(MUSIC) → 청감타워로 보내기
 * - preload(), setup(), draw(), windowResized() 생명주기 관리
 * - 버튼 없이 손짓으로 조작. 손가락 하나를 짧게 누르기(톡) / 끌기 / 꾹 누르기로 나눔
 *     ①②③          : 위아래로 끌기 = 조절, 달팽이 꾹 = 확정
 *     ④ 음역        : 등 위 A/B/C 자리 톡 = 고르기(다시 듣기도 같은 자리), 달팽이 꾹 = 확정
 *     ⑤ 고역        : 좌우로 끌기 = 높이 조절, 달팽이 꾹 = 확정
 *     ⑥ 중앙        : 좌우로 끌기 = 비트를 머리 둘레로 돌리기, 달팽이 꾹 = 여기가 가운데
 *     ⑦⑧           : 좌우로 끌어 달팽이를 기어가게 하고 손을 떼면 바로 답, 더듬이·달팽이 톡 = 한 번 더 듣기(한국어만)
 *     분석          : 아래 텍스트 클릭 = 감상으로, 달팽이 터치·문지르기 = 제자리에서 반응
 *     감상          : 곡 버튼 톡 = 그 소리로, 슬라이더 = 원래 소리 ↔ 내 귀 EQ,
 *                     (빈 곳 누르기 = 원래 소리는 12/07에 뺌), 달팽이를 오른쪽으로 밀기 = 청감타워로 보내기
 *     쓸기 방향: ①②③은 위아래로, ⑤⑥⑦⑧과 보내기는 좌우로 쓸 때만 동작. 처음 움직인 방향으로 정하고, 대각선은 무시 (사용자 지시 11/06)
 *     검사 화면 오른쪽 위 슬라이더 : 음성 안내 크기. 잠겨 있어도 움직이고 검사 입력으로 치지 않음
 *     어느 단계든 IDLE_RESET_SECONDS 동안 아무도 안 만지면 첫 화면으로
 * - 안내 잠금(voice.js): 잠긴 동안 시작한 터치는 버리고, 풀린 뒤 새로 시작한 터치부터 반영
 * - 전시 아이패드는 가로 전용: 터치 기기를 세로로 들면 회전 안내(index.html의 .rotate)가 덮이고 입력을 받지 않음
 * - 모바일 기본 스크롤 및 바운스 제스처 차단 (첫 화면만 예외)
 */

const HOLD_MS = 900;            // 꾹 누르기로 확정되기까지
const TAP_MOVE_PX = 10;         // 이보다 많이 움직이면 톡·꾹이 아니라 끌기
const HOLD_SLOP_PX = 48;        // 달팽이를 꾹 누르는 중에는 손끝이 이만큼 미끄러져도 계속 누르는 것으로 침 (사용자 지시 11/12 판정 완화. 값은 Claude가 정함)
const REPLAY_TAP_MS = 500;      // 이보다 오래 누르면 다시 듣기가 아님 (확정이 안 될 때 꾹 눌렀다 뗀 손가락이 다시 듣기가 되지 않게. Claude가 정함)
const DRAG_AXIS_RATIO = 1.5;    // 처음 움직인 방향이 이 배수만큼 위아래(또는 좌우)여야 쓸기로 침. 대각선은 무시 (56°쯤. Claude가 정함)
const ADJUST_AXIS_RATIO = 0.58;  // ①②③ 위아래 쓸기는 대각선도 받음(수평에서 30°쯤 이상). 12/01 큐레이터 체험에서 헤매서 넓힘 (사용자 선택)
const ADJUST_ON_SNAIL_PX = 16;   // ①②③ 달팽이 위에서 시작해도 위아래로 이만큼 움직이면 꾹 누르기가 아니라 쓸기 (사용자 선택)
const IDLE_RESET_SECONDS = 300; // 관람객이 자리를 떠나면 첫 화면으로 (12/01 원우리 작가 요청: 2분 → 5분)
const ADMIN_RESET_TAPS = 10;     // 검사 화면 왼쪽 위 'PART 1  1 / 8'을 이만큼 연달아 누르면 첫 화면으로 (12/01 원우리 작가 요청)
const ADMIN_RESET_GAP_MS = 1500; // 누르는 사이가 이보다 길면 처음부터 다시 셈 (Claude가 정함)
let adminTaps = { n: 0, at: 0 };

let lastTouchTime = 0;
let lastActivity = 0;
let pointer = null; // 지금 누르고 있는 손가락 { x0, y0, x, y, lastX, lastY, t0, onSnail, canHold, mode: 'pending' | 'drag' | 'ignored' | 'done' | 'voice' | 'eq' | 'pet' }

function setup() {
  const cnv = createCanvas(windowWidth, windowHeight);
  cnv.id('defaultCanvas0');

  pixelDensity(window.SVART_LITE ? 1 : Math.min(2, window.devicePixelRatio || 1)); // 가벼운 모드: 1배(그리는 점 1/4)
  frameRate(window.SVART_LITE ? 30 : 60);
  setupIntro(submitName);
  setupResultAction();
  setupMusicSend();
  setupTowerCard();
  setupBackdrops();
  loadVoice();
  HearingCodeVoice.load();
  MemeFX.load();
  loadSamples();

  // 모바일 브라우저 롱프레스 컨텍스트 메뉴 차단
  cnv.elt.addEventListener('contextmenu', (e) => e.preventDefault());

  // 시스템 제스처 등으로 터치가 끊기면 touchend가 오지 않음. p5가 touchcancel을 듣지 않아 직접 받음
  window.addEventListener('touchcancel', pointerCancel);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pointerCancel(); });
}

function draw() {
  updateFlow(Math.min(deltaTime, 100) / 1000);
  watchBackdrop();
  updateHold();
  checkIdle();
  updateBurnin();
  renderVisuals();
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  IntroSequence.resize();
}

/**
 * 첫 화면 제목을 누르면 (사용자 동작이라 여기서 소리를 켤 수 있음) 잠시 뒤 첫 검사로. 이름은 받지 않아 늘 빈 값
 */
function submitName(name) {
  const gs = window.GlobalState;
  if (gs.currentStage !== 'INIT') return;
  gs.userName = name || '';
  keepScreenOn();
  initAudio();
  ensureAudioRunning();
  const cfg = PART1_ADJUST.PART1_VOLUME;
  const volumeDb = random(cfg.startMin, cfg.startMax);
  gs.userEQProfile.masterVolume = dbToGain(volumeDb);
  gs.currentStage = 'NAMED';
  lastActivity = millis();
  IntroSequence.start(volumeDb, () => {
    if (gs.currentStage !== 'NAMED') return;
    intro.wrap.classList.add('gone');
    lastActivity = millis();
    startFlow(volumeDb);
  });
}

// 감상(약 9분 30초)이나 QR 화면에서 아이패드가 자동 잠금으로 꺼지지 않게 (12/04 원우리 작가 '감상 중 5분 초기화'. Safari 16.4+)
// 사용자 손짓 뒤에만 받을 수 있고, 화면이 가려지면 풀리므로 돌아올 때 다시 요청. 지원하지 않으면 조용히 넘어감
let wakeLock = null;
function keepScreenOn() {
  if (!('wakeLock' in navigator) || (wakeLock && !wakeLock.released) || document.visibilityState !== 'visible') return;
  navigator.wakeLock.request('screen').then(lock => { wakeLock = lock; }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && wakeLock) { wakeLock = null; keepScreenOn(); } });

function onIntro() {
  return isIntroStage(window.GlobalState.currentStage);
}

function checkIdle() {
  if (onIntro() || pointer || window.GlobalState.currentStage === 'MUSIC') return;
  if (tourState().sendAt !== null) return; // 보내는 중에는 tour.js가 첫 화면으로 돌려보냄
  if (millis() - lastActivity > IDLE_RESET_SECONDS * 1000) restartFlow();
}

/**
 * =========================================================================
 * p5 터치 · 마우스 이벤트 → pointerDown / pointerMove / pointerUp
 * =========================================================================
 */

// 터치 기기를 세로로 들었는지 (index.html의 .rotate 안내와 같은 조건). 이 동안은 입력을 받지 않음
const PORTRAIT_QUERY = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
function portraitBlocked() {
  return PORTRAIT_QUERY.matches;
}

// 첫 화면에서는 기본 동작을 막지 않음 (막으면 제목·언어·확성기 버튼의 click이 오지 않음)
function touchStarted() {
  lastTouchTime = millis();
  if (onIntro()) return;
  // 이미 손가락이 닿아 있을 때 더 닿은 손가락(손바닥, 옆 사람)은 무시. 받으면 첫 손가락의 누르기를 처음부터 다시 시작해,
  // 감상 화면에서 '누르는 동안 원래 소리'가 손을 뗀 뒤에도 풀리지 않았음 (11/17)
  if (touches.length > 1 && pointer) { lastActivity = millis(); return false; }
  const tx = touches.length > 0 ? touches[0].x : mouseX;
  const ty = touches.length > 0 ? touches[0].y : mouseY;
  pointerDown(tx, ty);
  return false; // 모바일 스크롤 및 바운스 차단
}

function touchMoved() {
  if (onIntro()) return;
  if (touches.length > 0) pointerMove(touches[0].x, touches[0].y);
  return false;
}

function touchEnded(event) {
  lastTouchTime = millis();
  if (onIntro()) {
    // iOS는 touchend 안에서만 오디오 언락을 사용자 제스처로 확실히 인정. 첫 화면을 누를 때 미리 풀어 둠
    initAudio();
    ensureAudioRunning();
    return;
  }
  // 두 번째 손가락·손바닥이 떨어질 때는 첫 손가락이 아직 닿아 있으므로 누르기를 끝내지 않음 (12/06 QC)
  if (touches.length > 0 && pointer) { lastActivity = millis(); return false; }
  pointerUp();
  // iOS는 touchend 안에서만 오디오/영상 재개를 확실히 허용
  ensureAudioRunning();
  resumeBackdrop();
  enterFullscreen();
  return false;
}

function mousePressed() {
  if (millis() - lastTouchTime < 350) return;
  if (onIntro()) {
    initAudio();
    return;
  }
  pointerDown(mouseX, mouseY);
}

function mouseDragged() {
  if (millis() - lastTouchTime < 350) return;
  pointerMove(mouseX, mouseY);
}

// 지우면 안 됨: 없으면 p5가 마우스 업에서 touchEnded()를 대신 불러
// lastTouchTime이 갱신되고, 직후 클릭이 무시된다.
function mouseReleased() {
  if (millis() - lastTouchTime < 350) return;
  pointerUp();
}

/**
 * =========================================================================
 * 손짓 해석
 * =========================================================================
 */

function pointerDown(px, py) {
  ensureAudioRunning();
  keepScreenOn(); // 풀렸으면 손짓 때 다시 (Safari는 손짓이 필요할 수 있음)
  resumeBackdrop();
  lastActivity = millis();
  if (portraitBlocked()) return;
  // 숨은 초기화: 'PART 1  1 / 8' 글자를 연달아 10번. 안내 잠금 중에도 받음
  if (hitPartLabel(px, py)) {
    adminTaps.n = millis() - adminTaps.at <= ADMIN_RESET_GAP_MS ? adminTaps.n + 1 : 1;
    adminTaps.at = millis();
    if (adminTaps.n >= ADMIN_RESET_TAPS) { adminTaps.n = 0; restartFlow(); return; }
  } else adminTaps.n = 0;
  if (window.GlobalState.currentStage === 'RESULT') {
    if (window.GlobalState.part1.resultPhase !== 'code' && (hitSnail(px, py) || hitAntenna(px, py))) {
      pointer = { mode: 'pet' };
      petResultSnail(px, py);
    }
    return;
  }
  if (window.GlobalState.currentStage === 'MUSIC') {
    if (tourState().sendAt !== null) return;
    if (hitResultEqSlider(px, py)) {
      pointer = { mode: 'eq' };
      tourTouched();
      setResultEqMix(resultEqMixAt(px));
      return;
    }
    const trackIdx = hitResultTrack(px, py);
    if (trackIdx >= 0) {
      pointer = { mode: 'done' };
      tourTouched();
      selectTourPlace(trackIdx);
      return;
    }
  }
  if (hitVoiceSlider(px, py)) {
    pointer = { mode: 'voice' };
    setVoiceLevel(voiceSliderLevelAt(px));
    return;
  }
  if (inputLocked()) return;

  // ⑤ 누른 시각이 답이라 손가락이 닿는 순간 바로 처리
  if (part2Tap()) return;

  // ④는 A/B/C 고르는 자리(몸 밖)를 꾹 눌러도 넘어가지 않게, 몸만 달팽이로 침
  const onSnail = hitSnail(px, py) && !(window.GlobalState.currentStage === 'PART1_REGISTER' && registerSpotAt(px, py) >= 0);
  // 감상에서 빈 곳을 누르는 동안 '원래 소리'로 바꾸던 기능은 12/07 사용자 지시로 뺌(오히려 헷갈림). 비교는 슬라이더로만
  const holdBypass = false;
  pointer = {
    x0: px, y0: py, x: px, y: py, lastX: px, lastY: py, t0: millis(),
    onSnail, canHold: canHoldConfirm(), mode: 'pending',
    holdBypass, prevEqMix: window.GlobalState.part1.eqMix
  };

}

function pointerMove(px, py) {
  if (!pointer) return;
  lastActivity = millis();
  if (pointer.mode === 'pet') {
    petResultSnail(px, py);
    return;
  }
  if (pointer.mode === 'voice') {
    setVoiceLevel(voiceSliderLevelAt(px));
    return;
  }
  if (pointer.mode === 'eq') {
    tourTouched();
    setResultEqMix(resultEqMixAt(px));
    return;
  }
  pointer.x = px;
  pointer.y = py;
  // 꾹으로 확정할 수 있는 때 달팽이 위에서 시작한 손가락은 조금 끌려도 고리가 계속 차오름
  const slop = pointer.onSnail && pointer.canHold && canHoldConfirm() ? HOLD_SLOP_PX : TAP_MOVE_PX;
  const adjustNow = PART1_ADJUST[window.GlobalState.currentStage] && Math.abs(py - pointer.y0) > ADJUST_ON_SNAIL_PX; // 꼬리·머리를 만지며 쓸어도 바로 조절
  if (pointer.mode === 'pending' && (Math.hypot(px - pointer.x0, py - pointer.y0) > slop || adjustNow)) {
    pointer.mode = dragAxisOk(px - pointer.x0, py - pointer.y0) ? 'drag' : 'ignored';
    pointer.lastX = pointer.x0; // 끌기로 바뀌기 전 움직인 만큼도 반영
    pointer.lastY = pointer.y0;
  }
  if (pointer.mode !== 'drag') return;

  const stage = window.GlobalState.currentStage;
  if (PART1_ADJUST[stage]) dragAdjust((pointer.lastY - py) / height);
  else if (stage.startsWith('PART2_')) dragRoll((px - pointer.lastX) / width);

  pointer.lastX = px;
  pointer.lastY = py;
}

function pointerUp() {
  if (!pointer) return;
  const p = pointer;
  pointer = null;
  lastActivity = millis();
  fingerUpAt = millis();
  const stage = window.GlobalState.currentStage;

  if (p.mode === 'pet') { releaseResultSnail(); return; }
  if (stage === 'MUSIC' && p.holdBypass) setResultEqMix(p.prevEqMix);
  if (p.mode === 'drag' && stage.startsWith('PART2_')) releaseRoll();
  if (p.mode === 'pending') tapAt(p.x0, p.y0, millis() - p.t0);
}

/**
 * 짧게 누르기(톡): ④ 등 위 A/B/C 자리 = 고르기, ⑦⑧ 달팽이·더듬이 = 다시 듣기
 */
function tapAt(px, py, pressedMs) {
  const stage = window.GlobalState.currentStage;
  if (stage === 'PART1_REGISTER' && pressedMs < HOLD_MS) {
    const spot = registerSpotAt(px, py);
    if (spot >= 0) {
      tapRegisterCard(spot);
      return;
    }
    // 몸을 톡 해도 누른 가로 위치로 A/B/C를 고름(12/05 원우리 작가 요청: 몸 위에서는 멜로디가 안 나왔음).
    // 넘어가기는 여전히 몸을 꾹(12/03 사용자 선택)
    if (hitSnail(px, py)) { tapRegisterCard(registerSpotByX(px)); return; }
  }
  if (pressedMs < REPLAY_TAP_MS && (hitSnail(px, py) || hitAntenna(px, py)) && canReplay()) {
    replayPart2(); // ④는 A/B/C를 눌러 다시 들음 (canReplay가 false)
  }
}

// 지금 단계가 받는 방향으로 쓰기 시작했는지. ①②③ 위아래, ⑥⑦⑧·결과 좌우
function dragAxisOk(dx, dy) {
  const stage = window.GlobalState.currentStage;
  if (PART1_ADJUST[stage]) return Math.abs(dy) >= Math.abs(dx) * ADJUST_AXIS_RATIO;
  if (stage.startsWith('PART2_') || stage === 'MUSIC') return Math.abs(dx) >= Math.abs(dy) * DRAG_AXIS_RATIO;
  return true;
}

// 터치가 중간에 끊김: 답이나 확정으로 치지 않고 손가락만 놓음
function pointerCancel() {
  if (!pointer) return;
  const p = pointer;
  pointer = null;
  lastActivity = millis();
  fingerUpAt = millis();
  const stage = window.GlobalState.currentStage;
  if (p.mode === 'pet') releaseResultSnail();
  if (stage === 'MUSIC' && p.holdBypass) setResultEqMix(p.prevEqMix);
  if (p.mode === 'drag' && stage.startsWith('PART2_')) cancelRoll();
}

/**
 * 꾹 누르기: 달팽이 위에서 시작해 움직이지 않고 HOLD_MS가 지나면 지금 단계를 확정 (매 프레임 확인)
 */
function canHoldConfirm() {
  const gs = window.GlobalState;
  const stage = gs.currentStage;
  if (inputLocked()) return false; // 화면 전환(밈 효과) 중. 안내 음성은 확정을 막지 않음 (12/03 '꼭 필요할 때만 잠그기')
  if (PART1_ADJUST[stage]) return canConfirmAdjust();
  if (stage === 'PART1_REGISTER') return gs.part1.register.selectedCard >= 0 && !gs.part1.register.isAutoPlaying;
  if (stage === 'PART2_CENTER' || stage === 'PART2_SENSITIVITY') return canConfirmPart2(); // ⑦⑧은 손을 떼면 답 (releaseRoll)
  return false;
}

function holdReady() {
  return !!pointer && pointer.mode === 'pending' && pointer.onSnail && pointer.canHold && canHoldConfirm();
}

// 달팽이를 누르고 있지만 아직 확정할 수 없는 때(안내 중, 덜 조절함). 확정할 수 있게 되면 그때부터 고리가 차오름 (12/03)
function holdWaiting() {
  return !!pointer && pointer.mode === 'pending' && pointer.onSnail && !holdReady() && holdStage();
}

function holdStage() {
  const stage = window.GlobalState.currentStage;
  return !!PART1_ADJUST[stage] || stage === 'PART1_REGISTER' || stage === 'PART2_SENSITIVITY' || stage === 'PART2_CENTER';
}

function updateHold() {
  if (pointer && portraitBlocked()) pointerCancel(); // 누르던 중에 세로로 돌리면 손가락을 놓은 것으로
  if (pointer && !['voice', 'pet'].includes(pointer.mode) && inputLocked()) pointerCancel(); // 결과 달팽이 놀이는 안내를 방해하지 않음 (holdBypass·roll도 깔끔히 복구)
  // 안내가 끝나기 전부터 누르고 있던 손가락: 확정할 수 있게 된 순간부터 고리를 처음부터 채움 (끝나자마자 넘어가지 않게)
  if (pointer && pointer.mode === 'pending' && pointer.onSnail && !pointer.canHold && canHoldConfirm()) {
    pointer.canHold = true;
    pointer.t0 = millis();
  }
  if (!holdReady()) return;
  if (millis() - pointer.t0 < HOLD_MS) return;
  pointer.mode = 'done';
  triggerConfirmFx(pointer.x0, pointer.y0);
  const stage = window.GlobalState.currentStage;
  if (PART1_ADJUST[stage]) tapConfirmAdjust();
  else if (stage === 'PART1_REGISTER') confirmRegister();
  else if (stage.startsWith('PART2_')) confirmPart2();
}

// 손가락이 화면에 닿아 있는지 (확정 안내는 손을 뗀 뒤에 나옴)
function fingerDown() {
  return !!pointer;
}
let fingerUpAt = 0; // 마지막으로 손을 뗀 시각 (확정 안내는 손을 뗀 뒤 쉬는 동안)
function lastFingerUpAt() {
  return fingerUpAt;
}

// 비주얼용: 꾹 누르는 중이면 { x, y, progress 0~1 }
function getHold() {
  if (holdWaiting() && millis() - pointer.t0 >= 120) return { x: pointer.x0, y: pointer.y0, waiting: true };
  if (!holdReady()) return null;
  const elapsed = millis() - pointer.t0;
  if (elapsed < 120) return null; // 톡과 구분: 잠깐 누를 때는 고리를 안 보임
  return { x: pointer.x0, y: pointer.y0, progress: Math.min(1, (elapsed - 120) / (HOLD_MS - 120)) };
}
