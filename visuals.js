/**
 * 청각 다변기 (Sound Variator) - Visual Renderer & UI
 *
 * 모든 귀는 [ ] 이다 — 소리로 그린 달팽이
 * 검정 바탕, 흰 선 하나. 달팽이의 윤곽은 지금 들리는 소리의 파형(오실로스코프)이고, 껍질은 그 파형을 나선으로 만 것.
 * 비트를 타며 킥에 눌리고 흰 섬광이 번진다. 포인트 색은 신호 빨강 하나.
 * - 가로축 = 음고: 왼쪽 꼬리 = 낮은 소리, 오른쪽 머리 = 높은 소리. 더듬이는 늘 오른쪽이라 달팽이는 오른쪽을 본다.
 *   ① 크기  → 덩어리가 부풀거나 줄어듦
 *   ② 저음  → 꼬리를 빚음 (위로 쓸면 통통하게, 아래로 쓸면 눌려서 작게)
 *   ③ 고음  → 머리를 빚음 (위로 쓸면 크고 높이, 아래로 쓸면 눌려서 작게)
 *   ④ 음역  → 껍질을 얹을 자리 (저음역 왼쪽 / 중음역 가운데 / 고음역 오른쪽)
 *   Part 2  → ⑦⑧은 오른쪽을 바라본 채 좌우로 이동해 답함 (사용자 확정 11/09). ⑥은 끄는 만큼 껍질이 제자리에서 돌고 선 색이 실시간으로 바뀜
 *             ⑦은 고르는 쪽 더듬이가 과장되게 늘어나 꿈틀대고, 결과가 나오면 우세 귀 쪽 더듬이만 뻗어 더듬다 움찔하기를 되풀이(껍질 모양은 그대로). ⑧은 고르는 뜻대로 점액(네모/동그라미)을 흘리며 오감
 *             검사음이 울릴 때마다 두 더듬이 끝이 똑같이 울림 (좌우 대칭이라 답의 단서가 아님)
 * - Part 1에는 바닥선이 없고 ①에만 세로 크기 축(위 = 큰 소리, 아래 = 작은 소리). Part 2에는 바닥선 (⑦⑧ 답 자리가 그 위에 놓임)
 * - 꾹 눌러 확정하는 순간: 파형이 잠깐 멈추고 손끝에서 고리 하나, 가는 가로선 몇 줄 (강한 섬광 없음)
 * - 결과: 분석(RESULT: 두두둥 → 코드만 → 코드가 올라가고 항목별 분석) → 아래 텍스트 클릭 → 세 소리 감상(MUSIC, 뒤에 그 장소 영상을 고대비 흑백으로). 보내면 오른쪽으로 기어 나감
 * 조절 중에는 dB 값이나 눈금 숫자를 크게 보여주지 않는다. 값은 우상단에 작은 디버그 숫자로만 표시.
 * 섬광은 눈에 부담이 없도록 아주 옅게만 쓴다 (깜빡이는 스트로브 아님).
 * 확정은 달팽이를 꾹 누르기, 다시 듣기는 더듬이 톡(한국어 ⑦⑧), 음역은 등 위 자리를 톡,
 * 감상에서는 곡 버튼·EQ 슬라이더, 달팽이를 오른쪽으로 밀면 청감타워로 (입력은 main.js)
 * 문구는 모두 copy.js의 t()로 가져온다 (한국어 / English). 음성 안내가 나오는 동안은 그 자막을 위에, 조용할 때는 지금 할 일을 아래에 보여 준다.
 */

const COLORS = {
  bg: [0, 0, 0],
  ink: [245, 245, 240],
  mute: [128, 128, 124],
  line: [58, 58, 56],
  card: [10, 10, 10],
  accent: [255, 0, 51]    // 신호 빨강 (12/08 작가 요청: 예전 #ff3b1f는 주황빛이라 Claude 색 같음 → 체리 #ff0033, 사용자 선택)
};

// 달팽이 선 색 (원우리 작가 지시 11/15): 무지개. 시작 색은 관람객마다 무작위, ⑥에서 돌린 만큼 색상환을 돎 (part2_audio.js의 snailHueDeg).
// 검정 바탕에서 또렷하게 보이는 채도·밝기 (Claude가 정함). 타워의 mapping.js도 같은 값을 씀
const SNAIL_RAINBOW = { sat: 0.85, light: 0.64 };

// ⑤ 고역 한계 → 달팽이 꼬임 (media/img/달팽이 꼬임 정도 고역한계.png, 사용자 지시 11/02)
// ⑤부터 선이 이중나선으로 갈라지고, 높이 들을수록 더 촘촘하게 꼬임. 꼬임 수는 Claude가 정함
// ⑧ 바탕음·배음 → 점액 모양 (사용자 지시 11/02): 바탕음 귀 F = 네모, 배음 귀 H = 동그라미, 두 귀 B = 섞임
const SLIME = { perSec: 14, lifeMs: 3200, speed: [18, 46], size: [2, 5] };
// ⑦ 고르는 동안 그쪽 더듬이: 최대 길이 배율, 반대쪽 배율, 꿈틀대는 크기 (Claude가 정함)
const EAR_LIVE = { long: 2.6, short: 0.6, wiggle: 0.22 };
const CRAWL_SCALE = 0.6;  // ⑦⑧ 기어가는 동안 몸 크기 배율 (Claude가 정함)
const TAIL_CURL = { lift: 0.75, back: 0.12 };   // ② 꼬리 끝이 말려 올라가는 높이(R0 배율, 가장 올렸을 때)와 안쪽으로 말리는 정도 (Claude가 정함)
// ②③ 빚는 동안 "지금 잘 만지고 있다"를 알리는 효과 (12/02 차민휘 님 시안 sketch(15).js, 수치는 시안 그대로).
// 1) 그 부위가 소리에 맞춰 떨림(꼬리 = 저음, 굵고 느리게 / 머리 = 고음, 잘게) 2) 더듬이가 만지는 곳을 쳐다봄(꼬리 = 뒤로 젖힘, 머리 = 위로 뻗음)
// 3) 끝에서 더 밀면 고무줄처럼 늘었다 돌아오고 끝에서 고리 4) 쓰는 방향 화살표만 켜짐 + 쓸기 시작한 모양을 옅은 점선 잔상으로. 값(dB)은 보이지 않음
const SCULPT = { wobbleTail: 0.085, wobbleHead: 0.04, lookBack: 1.1, lookUp: 0.35, stretch: 0.16, ghostFadeMs: 1200, ringMs: 700, refR0: 95.6 };
let sculpt = { stage: null, k: 0, low: 0, high: 0, stretch: 0, stretchV: 0, lookB: 0, lookU: 0, up: 0, down: 0, rings: [], ghost: null, dragging: false, hit: false };
const SHELL_POP = { spring: 0.2, damp: 0.7 }; // ④ 혹이 튀어나오는 탄성 (Claude가 정함)
// ⑦ 우세 귀 → 그쪽 더듬이의 움직임 (ref/7번_더듬이_시안.html 값 그대로, 사용자 지시 11/12). 껍질 모양은 바꾸지 않음
// look: 두리번 정도, in/hold/out: 움찔해 들어가고·머물고·다시 나오는 시간(초), retract: 들어가는 비율, reach: 탐색하며 더 뻗는 양
const ANTENNA = { look: 0.6, inSec: 0.35, holdSec: 0.6, outSec: 3.0, retract: 0.82, reach: 0.45 };
const RESULT_EQ_SLIDER = { hit: 38 };         // 결과 화면 원래 소리 ↔ 내 귀 EQ 슬라이더 손끝 판정 여유
const LISTEN_ANIM_MS = 2200;                  // 곡 버튼을 눌렀을 때 달팽이가 더 크게 귀 기울이는 시간
// ① 세로 크기 축: 길이(R0 배율), 글자 크기 (Claude가 정함)
const VOLUME_AXIS = { height: 2.6, text: 17 };
// 분석 화면: 코드가 위로 올라가는 시간, 항목이 하나씩 나타나는 간격·걸리는 시간 (Claude가 정함)
const ANALYSIS = { riseMs: 700, firstMs: 600, stepMs: 450, fadeMs: 400 };
// Part 2 검사음에 더듬이 끝이 울림: 고리가 퍼지는 시간, 고리 사이 최소 간격, 소리로 치는 최소 크기 (Claude가 정함)
const TONE_PING = { ringMs: 520, gapMs: 140, floor: 0.004 };
// 꾹 확정 순간: 전체 길이, 파형이 멈춰 있는 시간, 가로선 개수 (Claude가 정함)
const CONFIRM_FX = { ms: 520, freezeMs: 160, lines: 4 };
const HELIX = { bodyTwists: [3, 22], shellTwists: [4, 30], sep: 0.075, rungEvery: 3, spinSpeed: 1.4 };

const FONT = {
  sans: "'Noto Sans KR', -apple-system, sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, monospace"
};

const SIZE_MIN = 0.72;      // ① 가장 작게 골랐을 때 덩어리 크기 배율
const SIZE_MAX = 1.28;      // ① 가장 크게 골랐을 때
const VOICE_SLIDER = { width: 180, hit: 32 }; // 음성 크기 슬라이더: 길이, 손끝 판정 여유 (Claude가 정함)
const RESULT_TEXT_DELAY = 1200;
const BACKDROP_WASH = 110;  // 결과 화면 영상 위에 덮는 검정 (0~255). 글자 자리는 따로 더 어둡게
const OUTLINE_POINTS = 160;
const WAVE_GAIN = 0.8;      // 파형이 윤곽을 흔드는 크기 (반지름 배율, ①에서 고른 볼륨과 상관없이 같은 크기로)

// 덩어리에서 꼬리와 머리가 나오는 방향 (화면 좌표는 y가 아래로 +라 π보다 작아야 아래)
const TAIL_ANGLE = Math.PI - 0.55;  // 왼쪽 바닥 쪽 (꼬리는 바닥에 깔림)
const HEAD_ANGLE = -0.5;            // 오른쪽 위쪽
// ④ 음역별 껍질 자리 (반지름 배율, 가운데 기준)
const SHELL_SPOT = { LOW: -0.75, MID: 0, HIGH: 0.7 };

const N_TESTS = 8;
const REGISTER_LETTERS = ['A', 'B', 'C'];
const HOLD_RING = 46;       // 꾹 누를 때 손끝 둘레에 차오르는 고리 반지름(px)

let cur = null;             // 화면 값 (실제 값을 부드럽게 따라감)
let shellRot = 0;
let prevShellX = null;
let resultAt = 0;
let lastStage = null;
let intro = {};
let wave = null;            // 이번 프레임의 파형 (-1 ~ 1)
let lastShape = null;       // 이번 프레임에 그린 달팽이 (터치 판정용)
let antennaTips = [];       // [왼쪽 귀(뒤), 오른쪽 귀(앞)] 끝 점
let antLook = { yaw: 0, target: 0, next: 0 };   // 두리번: 지금 고개 각, 목표 각, 다음에 바꿀 시각(초)
let antCycle = { start: 0, explore: 4.5 };      // 우세 귀 더듬이 한 바퀴의 시작 시각, 탐색 길이(초)
let antDom = { L: 0, R: 0 };                    // 우세 귀 효과 정도 (부드럽게 따라감)
let shellAt = null;         // { x, y, r }
let resultAction = null;
let waveScaled = null; // Part 2 화면용 파형 (part2VisualGain)
let waveFloat = null;
// 파형은 실수(float)로 직접 읽음 (12/07). p5 FFT.waveform()은 8비트(1/255 단위)로 돌려주고 사파리에서는 float를 달라고 해도 8비트라,
// −60 dBFS 안팎인 ⑥⑦⑧ 검사음은 한 칸보다 작아 계단 잡음만 남았음. 그걸 화면용으로 약 90배 키우니(part2VisualGain ÷ ① 볼륨)
// ⑥에서 윤곽이 끊기고 Z자로 튀었고(사용자 제보 '선 감긴 뒤 달팽이 모양이 깨짐'), 조용할 때도 +0.004 치우침이 몸을 부풀렸음
// 60fps 한 프레임 기준 따라가기 비율 a를 실제 프레임 간격에 맞춤. 가벼운 모드(30fps)에서도 움직임 속도가 같게.
// 가벼운 모드가 아니면 a 그대로(예전과 똑같음)
function ease60(a) {
  if (!window.SVART_LITE) return a;
  return 1 - Math.pow(1 - a, Math.min(deltaTime, 100) / (1000 / 60));
}

function readWave(fft) {
  const an = fft.analyser;
  if (!an || typeof an.getFloatTimeDomainData !== 'function') return fft.waveform();
  if (!waveFloat || waveFloat.length !== an.frequencyBinCount) waveFloat = new Float32Array(an.frequencyBinCount);
  an.getFloatTimeDomainData(waveFloat);
  return waveFloat;
}
const RESULT_REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');
const resultPet = { active: false, angle: -Math.PI / 2, x: 0, y: 0, releasedAt: -1e9 };

function setupResultAction() {
  resultAction = document.createElement('button');
  resultAction.type = 'button';
  resultAction.className = 'analysis-next';
  resultAction.hidden = true;
  ['mousedown', 'touchstart', 'touchend'].forEach(name => resultAction.addEventListener(name, event => event.stopPropagation()));
  resultAction.addEventListener('click', () => {
    if (gs().currentStage !== 'RESULT' || !canConfirmResult() || inputLocked() || portraitBlocked()) return;
    pointerCancel();
    lastActivity = millis();
    confirmStep();
  });
  document.body.appendChild(resultAction);
}

function syncResultAction() {
  if (!resultAction) return;
  const text = t('hint.analysis');
  if (resultAction.textContent !== text) resultAction.textContent = text;
  // 음악 안내(m9-7)를 말하는 중에도 보이고 누를 수 있음. 넘어가면 안내는 끊김 (12/07 (4차), 12/03 잠금 원칙)
  resultAction.hidden = gs().currentStage !== 'RESULT' || !canConfirmResult() || inputLocked() || !!MemeFX.activeKey();
}

/* ---------- 감상 중 언제든 보내기 (12/04 원우리 작가 요청: 세 곡을 다 듣지 않아도 QR·크레딧으로) ---------- */
let musicSend = null;
function setupMusicSend() {
  musicSend = document.createElement('div');
  musicSend.className = 'music-send';
  musicSend.hidden = true;
  musicSend.innerHTML = '<small></small><button type="button"></button>';
  ['mousedown', 'touchstart', 'touchend'].forEach(name => musicSend.addEventListener(name, event => event.stopPropagation()));
  musicSend.querySelector('button').addEventListener('click', () => {
    if (gs().currentStage !== 'MUSIC' || tourState().sendAt !== null || inputLocked() || portraitBlocked() || !musicButtonsReady()) return;
    pointerCancel();
    lastActivity = millis();
    sendToTower();
  });
  document.body.appendChild(musicSend);
  // 작가 세 곡 뒤 선택지 두 개 (12/06 작가 요청). 질문 글은 캔버스 위쪽에 크게(drawMusicText)
  musicChoice = document.createElement('div');
  musicChoice.className = 'music-choice';
  musicChoice.hidden = true;
  musicChoice.innerHTML = '<button type="button" class="send"></button><button type="button" class="stay"></button>';
  ['mousedown', 'touchstart', 'touchend'].forEach(name => musicChoice.addEventListener(name, event => event.stopPropagation()));
  const pick = (fn) => () => {
    if (gs().currentStage !== 'MUSIC' || tourState().sendAt !== null || inputLocked() || portraitBlocked() || !musicButtonsReady()) return;
    pointerCancel();
    lastActivity = millis();
    fn();
    musicButtonsSwapAt = millis();
  };
  musicChoice.querySelector('.send').addEventListener('click', pick(sendToTower));
  musicChoice.querySelector('.stay').addEventListener('click', pick(keepListening));
  document.body.appendChild(musicChoice);
}
let musicChoice = null;
// 선택지가 뜨거나 닫힌 직후 잠깐은 아래 버튼들을 누를 수 없음 (12/07 (4차) 사용자 제보 '청감 타워 안 눌렀는데 처음으로 감').
// '계속 감상하기'(x 537–759)가 닫히면 같은 자리에 'QR 받기'(x 361–663)가 떠서, 두 번 톡 하면 그대로 보내졌음. 1.5초는 Claude가 정함
const MUSIC_SWAP_GUARD_MS = 1500;
let musicButtonsSwapAt = -1e9, musicChoiceShown = false;
function musicButtonsReady() {
  return millis() - musicButtonsSwapAt >= MUSIC_SWAP_GUARD_MS;
}

function syncMusicSend() {
  if (!musicSend) return;
  const b = musicSend.querySelector('button'), n = musicSend.querySelector('small');
  if (b.textContent !== t('music.send')) b.textContent = t('music.send');
  if (n.textContent !== t('music.sendNote')) n.textContent = t('music.sendNote');
  const inMusic = gs().currentStage === 'MUSIC' && tourState().sendAt === null && millis() - resultAt >= RESULT_TEXT_DELAY * 0.5 && !MemeFX.activeKey();
  const choice = inMusic && towerPromptOn();
  if (choice !== musicChoiceShown) { musicChoiceShown = choice; musicButtonsSwapAt = millis(); }
  musicSend.hidden = !inMusic || choice; // 선택지가 떠 있는 동안엔 아래 보내기 글자 대신 두 버튼
  if (musicChoice) {
    const s = musicChoice.querySelector('.send'), k = musicChoice.querySelector('.stay');
    if (s.textContent !== t('music.choiceSend')) s.textContent = t('music.choiceSend');
    if (k.textContent !== t('music.choiceStay')) k.textContent = t('music.choiceStay');
    musicChoice.hidden = !choice;
  }
}

/* ---------- 보낸 뒤: QR · 크레딧 화면 (원우리 작가 지시 11/13) ---------- */

let towerCard = null;
let towerCardAt = -1e9;   // 화면이 뜬 시각(millis)
let towerCardUrl = '';    // 지금 QR이 가리키는 주소 (테스트에서도 확인)

function setupTowerCard() {
  towerCard = document.createElement('div');
  towerCard.className = 'tower-card';
  towerCard.hidden = true;
  towerCard.innerHTML = '<div class="tower-scan"><h2></h2><div class="tower-qr"></div><p class="tower-lead"></p><p class="tower-tap"></p><button type="button" class="tower-home"></button></div>'
    + '<div class="tower-credits"><h3></h3><p class="tower-artist"></p><p class="tower-caption"></p><div class="tower-staff"></div><div class="tower-tracks"></div></div>';
  ['mousedown', 'touchstart', 'touchend'].forEach(name => towerCard.addEventListener(name, event => event.stopPropagation()));
  towerCard.querySelector('.tower-home').addEventListener('click', () => {
    if (towerCard.hidden || millis() - towerCardAt < TOWER_CARD_GUARD_MS) return;
    lastActivity = millis();
    restartFlow();
  });
  document.body.appendChild(towerCard);
}

// url이 비면(모바일 주소 미설정, QR 라이브러리 없음) QR 없이 문구와 크레딧만 보임
function showTowerCard(url) {
  if (!towerCard) return;
  const q = (sel) => towerCard.querySelector(sel);
  // [앞, 뒤] 한 쌍을 한 줄로: 앞은 <b>, 뒤는 <span>
  const pairs = (list) => list.map(([head, rest]) => { const row = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
    b.textContent = head; s.textContent = rest; row.append(b, s); return row; });
  const credits = TOWER_CREDITS[currentLang()] || TOWER_CREDITS.ko;
  const qr = q('.tower-qr');
  qr.replaceChildren();
  towerCardUrl = url || '';
  const hasQr = !!towerCardUrl && typeof QRCode !== 'undefined';
  if (hasQr) new QRCode(qr, { text: towerCardUrl, width: 480, height: 480, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
  qr.removeAttribute('title'); // 라이브러리가 주소를 툴팁으로 붙임
  qr.hidden = !hasQr;
  q('h2').textContent = t('sent.title');
  q('.tower-lead').textContent = hasQr ? t('tower.scan') : t('sent.sub');
  towerCardAt = millis();
  syncTowerCountdown();
  q('.tower-home').textContent = currentLang() === 'ko' ? '처음으로' : 'Back to start';
  q('h3').textContent = credits.work;
  q('.tower-artist').textContent = credits.artist;
  q('.tower-caption').textContent = credits.caption;
  q('.tower-staff').replaceChildren(...pairs(credits.staff));
  q('.tower-tracks').replaceChildren(...pairs(credits.tracks));
  towerCardAt = millis();
  towerCard.hidden = false;
}

// QR 화면의 남은 시간 (5분 뒤 처음으로, tour.js의 SEND_HOLD_MS). 매 프레임 부르지만 글자가 바뀔 때만 고침 (12/05)
function syncTowerCountdown() {
  if (!towerCard) return;
  const left = Math.max(0, Math.min(SEND_HOLD_MS / 1000, Math.ceil((towerCardAt + SEND_HOLD_MS - millis()) / 1000))); // 화면이 뜬 때부터 5:00
  const text = t('tower.tap').replace('{t}', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const el = towerCard.querySelector('.tower-tap');
  if (el.textContent !== text) el.textContent = text;
}

function hideTowerCard() {
  if (!towerCard) return;
  towerCard.hidden = true;
  towerCard.querySelector('.tower-qr').replaceChildren(); // 앞사람 QR을 남기지 않음
  towerCardUrl = '';
}

function petResultSnail(x, y) {
  if (!lastShape) return;
  resultPet.active = true;
  resultPet.x = x;
  resultPet.y = y;
  resultPet.angle = Math.atan2(y - lastShape.cy, x - lastShape.cx);
}

function releaseResultSnail() {
  resultPet.active = false;
  resultPet.releasedAt = millis();
}
let pulse = { kick: 0, snare: 0, hat: 0 };
let snailInk = COLORS.ink.slice(); // 지금 달팽이 선 색 (정해진 색을 천천히 따라감)
let snailGlow = COLORS.accent.slice(); // 선 밑의 잔광. ⑥ 전에는 빨강, 색이 정해지면 그 색 (빨강이 깔리면 파란 선이 보라로 보임, 차민휘 전달사항 11/06)
let slime = [];             // 점액 파티클 { x, y, vx, vy, born, life, size, sq }
let slimeAcc = 0;
let shownResultPhase = null; // 분석 화면에서 지금 그리고 있는 단계 (바뀌는 순간을 잡으려고)
let tone = { fast: 0, slow: 0, env: 0, rings: [], lastAt: 0 }; // Part 2 검사음 따라가기
let confirmFx = null;       // { at, x, y, wave, lines: [{ y, x0, x1 }] }

/**
 * 메인 렌더 함수 (main.js의 draw()에서 호출)
 */
function renderVisuals() {
  const stage = window.GlobalState.currentStage;
  if (stage !== lastStage) onStageChange(stage);
  syncResultAction();
  syncMusicSend();
  if (towerCard && !towerCard.hidden) syncTowerCountdown();

  if (stage === 'NAMED' && IntroSequence.busy()) {
    IntroSequence.draw();
    return;
  }

  // 결과 화면에서는 캔버스 뒤 영상이 비치도록 지우고 검정을 반투명하게 덮음
  clear();
  background(0, 0, 0, hasBackdrop() ? BACKDROP_WASH : 255);

  const fft = window.GlobalState.audioNodes.fft;
  wave = fft ? readWave(fft) : null;
  // 12/05 P2_CAL을 실측값(약 120)으로 바꾸며 Part 2 검사음이 약 30 dB 작아짐. 달팽이 선·더듬이 고리는 예전 크기로 보이게 화면에서만 키움
  if (wave && stage.startsWith('PART2_')) {
    const k = part2VisualGain(stage);
    if (!waveScaled || waveScaled.length !== wave.length) waveScaled = new Float32Array(wave.length);
    for (let i = 0; i < wave.length; i++) waveScaled[i] = wave[i] * k;
    wave = waveScaled;
  }
  if (confirmFx && millis() - confirmFx.at < CONFIRM_FX.freezeMs && confirmFx.wave) wave = confirmFx.wave; // 확정 순간 파형이 잠깐 멈춤
  pulse = getBeatPulse();
  updateTone(stage);

  const L = calculateUILayout();
  if (!cur) cur = targetParams(L);
  smoothAll(L);
  updateSculpt(stage);

  if (isIntroStage(stage)) {
    return;
  }

  if (MemeFX.activeKey()) {
    // An edited interstitial: keep the character, clear the instructional overlays.
    if (sendProgress() < 1) drawSnail(L);
    drawConfirmFx();
    return;
  }

  if (stage === 'RESULT') {
    if (window.GlobalState.part1.resultPhase !== 'code') drawSnail(L); // 코드만 보이는 순간에는 달팽이도 숨김
    drawAnalysis(L);
  } else if (stage === 'MUSIC') {
    // 포탈로 다 들어간 뒤(보내기 진행 100%)에는 달팽이를 다시 그리지 않음. 예전에는 포탈이 닫히는 순간 달팽이가
    // 제자리에 다시 나타나 크레딧 화면이 떠오르는 동안 QR 위로 비쳤음 (11/22 사용자 지적)
    if (sendProgress() < 1) drawSnail(L);
    drawMusic(L);
  } else {
    drawGround(L);
    drawSculptGhost();
    drawSnail(L);
    drawAdjustFeedback();
    drawHeader(L);
    drawPitchTones(L);
    drawGuides(L);
    }
  drawHoldRing();
  drawConfirmFx();
  drawFlash();
}

function isIntroStage(stage) {
  return stage === 'INIT' || stage === 'NAMED';
}

// 검사가 끝난 뒤의 두 화면 (분석 · 감상)
function isResultStage(stage) {
  return stage === 'RESULT' || stage === 'MUSIC';
}

function onStageChange(stage) {
  resultPet.active = false;
  resultPet.releasedAt = -1e9;
  if (isResultStage(stage)) resultAt = millis();
  if (stage === 'INIT' || isResultStage(stage)) { slime = []; slimeAcc = 0; }
  if (stage === 'INIT') confirmFx = null;
  tone.rings = [];
  if (stage === 'INIT' && lastStage !== null) showIntro();
  lastStage = stage;
}

/* =====================================================================
 * 첫 화면: 모든 귀는 [ ] 이다 + 언어 고르기
 * ===================================================================== */

/**
 * [ … ] 탭으로 시작하는 첫 화면. 이름 입력 없음.
 */
function setupIntro(onSubmit) {
  const wrap = document.createElement('div');
  wrap.className = 'intro';
  wrap.innerHTML =
    '<div class="langs"><button type="button" class="spk">' +
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 9.5v5h3.5L11 18.5v-13L6.5 9.5z" fill="currentColor" stroke="none"/>' +
    '<circle class="on" cx="18" cy="12" r="3.5"/><path class="off" d="M15 9l6 6M21 9l-6 6"/></svg></button>' +
    '<button type="button" data-lang="ko">한국어</button><button type="button" data-lang="en">English</button></div>' +
    '<button type="button" class="title-btn" aria-label="시작">' +
    '<span class="before"></span><span class="br">[</span>' +
    '<span class="dots">…</span>' +
    '<span class="br">]</span><span class="after"></span>' +
    '</button>' +
    '<div class="hint"></div><div class="tap"></div>';
  document.body.appendChild(wrap);

  intro = {
    wrap,
    hint: wrap.querySelector('.hint'),
    tap: wrap.querySelector('.tap'),
    before: wrap.querySelector('.before'),
    after: wrap.querySelector('.after'),
    titleBtn: wrap.querySelector('.title-btn'),
    speaker: wrap.querySelector('.spk'),
    langs: [...wrap.querySelectorAll('[data-lang]')]
  };

  function startFlow() {
    if (intro.wrap.classList.contains('started')) return;
    if (window.AudioHealth && window.AudioHealth.isReloading()) return; // 새로고침 직전의 누름은 받지 않음 (12/08)
    intro.hint.style.opacity = 0;
    intro.tap.style.opacity = 0;
    intro.wrap.classList.add('started');
    intro.titleBtn.disabled = true;
    intro.wrap.querySelectorAll('.langs button').forEach(button => { button.disabled = true; });
    enterFullscreen();
    onSubmit('');
  }

  intro.speaker.addEventListener('click', () => {
    setVoiceOn(!window.GlobalState.voiceOn);
    refreshIntroText();
  });
  intro.langs.forEach((b) => b.addEventListener('click', () => {
    hushVoice();
    window.GlobalState.lang = b.dataset.lang;
    refreshIntroText();
  }));
  intro.titleBtn.addEventListener('click', startFlow);
  // 제목 터치 영역을 너그럽게 (12/01 작가 요청): 오른쪽 위 언어·음성 버튼 말고 첫 화면 어디를 눌러도 시작
  wrap.addEventListener('click', (e) => { if (!e.target.closest('.langs') && e.target !== intro.titleBtn && !intro.titleBtn.contains(e.target)) startFlow(); });

  refreshIntroText();
}

/* 첫 화면 잔상(번인) 대책 (12/01 원우리 작가 요청, 방식은 사용자 선택).
 * 아이패드 미니 5는 LCD라 영구 번인보다 잔상이 문제라, 제목·버튼을 눈에 안 띄게 천천히 옮기고(최대 14px, 수십 초 주기)
 * 아무도 안 만진 채 5분이 지날 때마다 흰 화면을 2초 띄움. 흰 화면은 누르면 바로 사라지고 그 누름으로 시작되지는 않음.
 * 숫자는 Claude가 정함. 제목을 눌러 시작하면 멈추고, 첫 화면으로 돌아오면 다시 셈 */
const BURNIN_DRIFT_PX = 14;
const BURNIN_FLASH_EVERY_MS = 5 * 60 * 1000;
const BURNIN_FLASH_HOLD_MS = 1000; // 다 밝아진 뒤 머무는 시간 (켜기·끄기 페이드 0.5초씩 따로)
let burnin = { since: 0, el: null, timer: null };

function setupBurnin() {
  const el = document.createElement('div');
  el.className = 'burnin-flash';
  el.setAttribute('aria-hidden', 'true');
  const dismiss = (e) => { e.preventDefault(); e.stopPropagation(); hideBurninFlash(); burnin.since = millis(); };
  ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(name => el.addEventListener(name, dismiss, { passive: false }));
  document.body.appendChild(el);
  burnin.el = el;
  document.addEventListener('pointerdown', () => { burnin.since = millis(); }, true); // 첫 화면에서 뭘 누르면 5분을 다시 셈
}

function showBurninFlash() {
  if (!burnin.el) return;
  burnin.el.classList.add('on');
  clearTimeout(burnin.timer);
  burnin.timer = setTimeout(hideBurninFlash, 500 + BURNIN_FLASH_HOLD_MS);
}

function hideBurninFlash() {
  clearTimeout(burnin.timer);
  if (burnin.el) burnin.el.classList.remove('on');
}

// 매 프레임 (main.js의 draw())
function updateBurnin() {
  if (!intro) return;
  if (!burnin.el) setupBurnin();
  const waiting = onIntro() && !intro.wrap.classList.contains('started');
  if (!waiting) { burnin.since = millis(); if (burnin.el.classList.contains('on')) hideBurninFlash(); return; }
  const s = millis() / 1000;
  intro.wrap.style.transform = `translate(${(BURNIN_DRIFT_PX * Math.sin(s / 41)).toFixed(1)}px, ${(BURNIN_DRIFT_PX * 0.8 * Math.sin(s / 59 + 1)).toFixed(1)}px)`;
  if (millis() - burnin.since >= BURNIN_FLASH_EVERY_MS) { burnin.since = millis(); showBurninFlash(); }
}

function refreshIntroText() {
  intro.before.textContent = t('intro.before');
  intro.after.textContent = t('intro.after');
  refreshIntroHint();
  document.documentElement.lang = currentLang();
  intro.langs.forEach((b) => b.classList.toggle('on', b.dataset.lang === currentLang()));
  intro.speaker.classList.toggle('muted', !window.GlobalState.voiceOn);
  intro.speaker.setAttribute('aria-label', t('intro.voice'));
  intro.speaker.setAttribute('aria-pressed', String(window.GlobalState.voiceOn));
}

// 첫 화면 안내
function refreshIntroHint() {
  intro.hint.textContent = t('intro.headphones');
  intro.tap.textContent = t('intro.tap');
}

function showIntro() {
  // 전체화면은 첫 화면으로 돌아와도 풀지 않음 (12/07 (2차) '다시 처음 화면에서 눌러도 바로 시작 안 함'). 예전엔 돌아올 때 풀고 누를 때 다시 들어가
  // 아이패드 사파리의 전체화면 전환(화면 크기 바뀜·애니메이션)이 두 번 겹쳐, 전환 중 누름이 묻히거나 인트로가 멈칫할 수 있었음
  intro.wrap.classList.remove('gone', 'out', 'started');
  intro.hint.style.opacity = 1;
  intro.tap.style.opacity = '';
  intro.titleBtn.disabled = false;
  intro.wrap.querySelectorAll('button').forEach(button => { button.disabled = false; });
  intro.wrap.querySelectorAll('.before, .after, .br, .dots').forEach(span => { span.style.opacity = ''; span.style.left = ''; });
  refreshIntroText();
}

// Safari에서 주소창과 시계·배터리 줄까지 가리기. 제목을 눌러 시작할 때 들어가고, 첫 화면으로 돌아와도 그대로 둠(12/07 (2차), showIntro)
function enterFullscreen() {
  const root = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!request) return;
  const result = request.call(root);
  if (result && result.catch) result.catch(() => {});
}

/* =====================================================================
 * 작은 헬퍼
 * ===================================================================== */

// p5 textFont는 폰트 스택을 지원하지 않아 캔버스 font를 직접 지정
function label(str, x, y, { family = FONT.sans, size = 12, weight = 400, c = COLORS.ink, a = 255, align = LEFT, valign = CENTER } = {}) {
  push();
  noStroke();
  fill(c[0], c[1], c[2], a);
  textAlign(align, valign);
  textSize(size);
  drawingContext.font = `${weight} ${size}px ${family}`;
  text(str, x, y);
  pop();
}

function textW(str, size, weight = 400, family = FONT.sans) {
  drawingContext.font = `${weight} ${size}px ${family}`;
  return drawingContext.measureText(str).width;
}

function rgba(c, a) {
  return `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${a})`;
}

function fmtDb(g) {
  return `${g >= 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}`;
}

function angDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

function stageIndex(stage) {
  return FLOW_STAGES.indexOf(stage); // INIT · NAMED = -1
}

// 파형 샘플 (u: 0~1). masterGain 뒤에서 잰 값이라 재생 크기(programVolume)로 나눠 늘 비슷한 크기로.
// 소리가 없거나 오디오 전이면 아주 옅게 숨쉬는 결
function waveAt(u) {
  const idle = 0.015 * Math.sin(u * 60 + millis() / 300);
  if (!wave || !wave.length) return idle;
  // ①에서만 고른 크기, ②~⑧은 고정, 감상은 '내 귀' ±4 dB (12/07 (2차), part1_audio.js의 programVolume) → 달팽이 흔들림은 그대로
  const vol = Math.max(0.1, programVolume());
  return idle + constrain(wave[Math.min(wave.length - 1, Math.floor(u * wave.length))] / vol, -0.6, 0.6);
}

/**
 * 폭에 맞춰 어절 단위로 줄바꿈
 */
function wrapText(str, maxW, size, weight) {
  drawingContext.font = `${weight} ${size}px ${FONT.sans}`;
  if (str.includes('\n')) return str.split('\n').flatMap(part => wrapText(part, maxW, size, weight)); // 작가가 정한 줄바꿈(11/22 m9-8)
  const out = [];
  let ln = '';
  str.split(' ').forEach((word) => {
    const next = ln ? `${ln} ${word}` : word;
    if (ln && drawingContext.measureText(next).width > maxW) {
      out.push(ln);
      ln = word;
    } else {
      ln = next;
    }
  });
  if (ln) out.push(ln);
  return out;
}

/* =====================================================================
 * 레이아웃 (히트테스트와 공유)
 * ===================================================================== */

function calculateUILayout(stage = window.GlobalState.currentStage) {
  const m = max(20, min(width, height) * 0.05);
  const btnH = 54;
  const btn = { x: m, y: height - m - btnH, w: width - m * 2, h: btnH };

  // 달팽이 무대: 바닥선 높이와 덩어리 기준 반지름
  const stageTop = height < 850 ? 210 : 240;
  const stageBottom = btn.y - 110;
  const groundK = 0.72;
  const stageH = max(160, stageBottom - stageTop);
  let R0 = min(width * 0.15, stageH * 0.24); // 11/07 아이패드 미니에서 작아 보여 약 1.25배로 키움
  let groundY = stageTop + stageH * groundK;
  if (isIntroStage(stage)) { R0 = min(width, height) * 0.075; groundY = height * 0.86; }

  // 분석: "두두둥" 동안은 달팽이가 가운데 아래에 크게, 코드가 올라간 뒤에는 코드와 항목 사이에 작게
  if (stage === 'RESULT') {
    const tease = (window.GlobalState.part1.resultPhase || 'tease') === 'tease';
    R0 = tease ? min(width * 0.1, height * 0.085) : min(width * 0.065, height * 0.04);
    groundY = height * (tease ? 0.7 : height > width ? 0.4 : 0.36);
  }
  if (stage === 'MUSIC') { R0 = min(width * 0.07, height * 0.045); groundY = height * (height < 850 ? TRACK_GRID.yLow : TRACK_GRID.yTall) - 24; }

  // btn: 예전 버튼 자리. 지금은 아래쪽 안내 문구 자리로만 씀
  return { m, btn, hintY: btn.y + btnH / 2, cx: width / 2, groundY, R0, track: max(R0 * 1.4, width * 0.28), x0: m + 8, x1: width - m - 8 };
}
/* ---------- 터치 판정 (main.js가 씀) ---------- */

// 감상 화면: 여섯 소리 선택 버튼. 3칸 × 2줄 (윗줄 = 작가 곡, 아랫줄 = 북서울 소리). 수치는 Claude가 정함
const TRACK_GRID = { cols: 3, gap: 14, rowGap: 8, yLow: 0.475, yTall: 0.58 }; // yLow: 아이패드 미니 5 가로(768 · 주소창이 보이면 704)에서 진행 막대·슬라이더와 여유 있게 떨어지는 자리 (12/06)
function resultTrackBoxes(L = calculateUILayout()) {
  const { cols, gap, rowGap } = TRACK_GRID;
  const totalW = min(width - L.m * 2, 960);
  const w = (totalW - gap * (cols - 1)) / cols;
  const y = height * (height < 850 ? TRACK_GRID.yLow : TRACK_GRID.yTall), h = height < 850 ? 56 : 72;
  return TOUR_PLACES.map((p, i) => {
    const x = width / 2 - totalW / 2 + (i % cols) * (w + gap), by = y + Math.floor(i / cols) * (h + rowGap);
    return { index: i, key: p.key, x, y: by, w, h, cx: x + w / 2, cy: by + h / 2 };
  });
}

function hitResultTrack(px, py) {
  if (window.GlobalState.currentStage !== 'MUSIC') return -1;
  const hit = resultTrackBoxes().find((b) => px >= b.x - 4 && px <= b.x + b.w + 4 && py >= b.y - 6 && py <= b.y + b.h + 6);
  return hit ? hit.index : -1;
}

// 결과 화면: 원래 소리(0) ↔ 내 귀 EQ(1) 슬라이더 영역 (곡 버튼 그리드와 좌우 끝을 맞춤)
function resultEqSliderBox(L = calculateUILayout()) {
  const w = min(width - L.m * 2, 960);
  return { x0: width / 2 - w / 2, x1: width / 2 + w / 2, y: height * (height < 850 ? 0.79 : 0.83) };
}

function hitResultEqSlider(px, py) {
  if (window.GlobalState.currentStage !== 'MUSIC') return false;
  const b = resultEqSliderBox();
  return px >= b.x0 - RESULT_EQ_SLIDER.hit && px <= b.x1 + RESULT_EQ_SLIDER.hit && Math.abs(py - b.y) <= RESULT_EQ_SLIDER.hit;
}

function resultEqMixAt(px) {
  const b = resultEqSliderBox();
  return constrain((px - b.x0) / Math.max(1, b.x1 - b.x0), 0, 1);
}

// 달팽이(몸 + 껍질)를 눌렀는지. 손가락이라 조금 넉넉하게
function hitSnail(px, py) {
  if (!lastShape) return false;
  const pad = 24;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  lastShape.pts.forEach((p) => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
  if (px >= x0 - pad && px <= x1 + pad && py >= y0 - pad && py <= y1 + pad) return true;
  return !!shellAt && cur.shellOn > 0.5 && Math.hypot(px - shellAt.x, py - shellAt.y) < shellAt.r + pad;
}

function hitAntenna(px, py) {
  const r = Math.max(30, cur.R0 * 0.35);
  return antennaTips.some((p) => Math.hypot(px - p.x, py - p.y) < r);
}

// ④ A/B/C 고르기: 글자 줄부터 달팽이 등(몸 윤곽선 위·껍질)까지만, 누른 가로 위치로 (12/01 작가 요청).
// 몸 윤곽선 안쪽은 고르기가 아니라 다음으로 넘어가기(main.js의 tapAt·꾹) — 12/02 사용자 지시: 몸을 누르면 음역이 바뀌어 넘어갈 수 없었음
const REGISTER_BACK_PAD = 10; // 몸 윤곽선 바로 위 이만큼은 몸으로 침 (Claude가 정함)
function bodyTopAt(px) {
  let top = Infinity;
  lastShape.pts.forEach((p) => { if (Math.abs(p.x - px) < 14) top = Math.min(top, p.y); });
  return top;
}
function registerSpotAt(px, py) {
  if (!lastShape || py < cur.groundY - cur.R0 * 4) return -1;
  const onShell = !!shellAt && cur.shellOn > 0.5 && Math.hypot(px - shellAt.x, py - shellAt.y) < shellAt.r + 12;
  // 몸 윤곽선 안쪽(바로 위 REGISTER_BACK_PAD 포함)만 빼고, 달팽이 밖이면 위·아래·옆 어디든 가로 위치로 고름.
  // 예전에는 몸 아래가 빠져 A·C는 달팽이 밖에서도 눌리는데 B는 등 위 좁은 띠에서만 눌렸음 (12/03 원우리 작가 QC)
  if (!onShell && py > bodyTopAt(px) - REGISTER_BACK_PAD && hitSnail(px, py)) return -1;
  return registerSpotByX(px);
}

// 가로 위치만으로 A/B/C (몸 위 톡에도 씀, 12/05)
function registerSpotByX(px) {
  const xs = REGISTERS.map((r) => lastShape.cx + SHELL_SPOT[r.id] * cur.R0);
  if (px < (xs[0] + xs[1]) / 2) return 0;
  if (px < (xs[1] + xs[2]) / 2) return 1;
  return 2;
}

// 테스트와 안내용: 달팽이 가운데, 더듬이 끝, 등 위 세 자리의 화면 좌표
function getTouchTargets() {
  if (!lastShape) return null;
  return {
    snail: { x: lastShape.cx, y: lastShape.cy },
    antenna: antennaTips[1] || antennaTips[0],
    spots: REGISTERS.map((r) => ({ x: lastShape.cx + SHELL_SPOT[r.id] * cur.R0, y: cur.groundY - cur.R0 * 3.1 })),
    tracks: resultTrackBoxes().map((b) => ({ x: b.cx, y: b.cy })),
    eqSlider: resultEqSliderBox(),
    analysisNext: resultAction && !resultAction.hidden ? (() => { const b = resultAction.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })() : null
  };
}

// 지금 더듬이를 누르면 다시 들려줄 수 있는지
function canReplay() {
  const stage = window.GlobalState.currentStage;
  if (inputLocked()) return false;
  if (stage === 'PART1_REGISTER') return false; // 11/07 ④는 A/B/C를 눌러 다시 들으므로 달팽이 톡 다시 듣기 없음
  return canReplayPart2();
}

/* =====================================================================
 * 값 → 달팽이 모양
 * ===================================================================== */

/**
 * 지금 화면에 반영할 Part 1 값. 아직 안 한 검사는 null, 지금 단계는 조절 중인 값을 바로 보여줌
 */
function viewValues() {
  const gs = window.GlobalState;
  const stage = gs.currentStage;
  const p = gs.userEQProfile;
  const at = stageIndex(stage);
  const reached = (s) => at >= FLOW_STAGES.indexOf(s);
  return {
    volDb: reached('PART1_VOLUME') ? 20 * Math.log10(Math.max(p.masterVolume, 1e-4)) : null,
    low: reached('PART1_LOW') ? p.lowShelf.gain : null,
    high: reached('PART1_HIGH') ? p.highShelf.gain : null
  };
}

/**
 * 껍질: 보이는 정도, 자리(px, 가운데 기준), 자리 이름(바뀌면 새로 튀어나옴)
 */
function shellTarget(L, R0) {
  const gs = window.GlobalState;
  const stage = gs.currentStage;
  const chosen = gs.userEQProfile.registerPeak.register;
  const spot = (id) => SHELL_SPOT[id] * R0;

  if (stage === 'PART1_REGISTER') {
    const reg = gs.part1.register;
    const card = reg.playingCard >= 0 ? reg.playingCard : reg.selectedCard;
    if (card < 0) return { on: 0, x: 0, key: null };
    // 울리는 동안은 작게 튀어나오고, 고르면 다 튀어나옴 (사용자 지시: 얹지 않고 뾰루지처럼)
    const settled = reg.playingCard < 0 && reg.selectedCard === card;
    return { on: settled ? 1 : 0.6, x: spot(reg.order[card]), key: reg.order[card] };
  }
  if (stage.startsWith('PART2_')) return { on: 1, x: chosen ? spot(chosen) : 0, key: chosen || 'MID' }; // 제자리 (⑥은 돌기만 하고, ⑦⑧은 달팽이째 움직임)
  if (isResultStage(stage) && chosen) return { on: 1, x: spot(chosen), key: chosen };
  return { on: 0, x: 0, key: null };
}

function targetParams(L) {
  const gs = window.GlobalState;
  const stage = gs.currentStage;
  const v = viewValues();
  const at = stageIndex(stage);
  const cfg = PART1_ADJUST.PART1_VOLUME;
  const size = map(v.volDb === null ? -20 : v.volDb, cfg.min, cfg.max, SIZE_MIN, SIZE_MAX, true);
  // ⑦⑧: 달팽이 자체가 좌우로 기어감. 화면 안에서 오갈 수 있게 조금 작게
  const crawlStage = stage === 'PART2_SENSITIVITY' || stage === 'PART2_EAR' || stage === 'PART2_PITCH';
  const R0 = L.R0 * size * (crawlStage ? CRAWL_SCALE : 1);
  const reveal = MemeFX.activeKey() === 'reveal';
  const musicX = stage === 'MUSIC' ? constrain(resultTrackBoxes(L)[tourState().index].cx, L.m + R0 * 2.8, width - L.m - R0 * 2.8) : L.cx;
  const sh = shellTarget(L, R0);
  const tw = isIntroStage(stage) ? null : part2Twist();
  const pressing = millis() - gs.part1.lastDragAt < 180 && (stage === 'PART1_LOW' || stage === 'PART1_HIGH');
  return {
    cx: musicX + (crawlStage && !reveal ? (gs.part2.roll / (typeof PART2_SNAP !== 'undefined' ? PART2_SNAP : 0.85)) * crawlTravel(L, R0) : 0), groundY: L.groundY, R0,
    tailF: v.low === null ? 0 : 1,
    tailG: v.low === null ? 0 : v.low / 10,
    headF: v.high === null ? 0 : 1,
    headG: v.high === null ? 0 : v.high / 10,
    wobble: at < FLOW_STAGES.indexOf('PART1_LOW') ? 1 : 0.3, // 빚기 전에는 말랑하게 일렁임
    crawl: stage === 'MUSIC' ? 1 : 0,                       // 결과 화면: 제자리에서 천천히 기어감
    press: stage === 'RESULT' ? (resultPet.active ? 1 : 0) : pressing ? 1 : 0,
    pressAngle: stage === 'RESULT' ? resultPet.angle : stage === 'PART1_VOLUME' ? -HALF_PI : stage === 'PART1_HIGH' ? HEAD_ANGLE : TAIL_ANGLE,
    shellOn: sh.on, shellX: sh.x, shellKey: sh.key,
    helix: tw === null ? 0 : 1, twist: tw === null ? 0 : tw,
    dim: stage === 'RESULT' && gs.part1.resultPhase === 'code' ? 0 : stage === 'MUSIC' ? lerp(0.45, 1, typeof gs.part1.eqMix === 'number' ? gs.part1.eqMix : (gs.part1.isBypassed ? 0 : 1)) : 1
  };
}

// ⑦⑧ 가운데에서 한쪽 끝까지 기어가는 거리(px). 머리·더듬이(늘어난 것까지)가 화면 밖으로 나가지 않게
function crawlTravel(L, R0) {
  return Math.max(R0 * 0.8, Math.min(L.track, width / 2 - L.m - R0 * 3.3));
}

function smoothAll(L) {
  const tp = targetParams(L);
  const k = 1 - Math.exp(-Math.min(deltaTime, 100) / 45);
  const stage = window.GlobalState.currentStage;
  const crawlStage = stage === 'PART2_SENSITIVITY' || stage === 'PART2_EAR' || stage === 'PART2_PITCH' || stage === 'MUSIC';
  // 이동 방향과 무관하게 머리·더듬이는 항상 오른쪽 (사용자 확정 2026-11-09).
  const dx = tp.cx - cur.cx;
  cur.faceT = 1;
  cur.face = 1;
  cur.move = lerp(cur.move || 0, constrain(Math.abs(dx) / (cur.R0 * 0.6), 0, 1), ease60(0.2)); // 기어가는 중이면 꿈틀
  ['groundY', 'R0', 'tailF', 'tailG', 'headF', 'headG', 'wobble', 'crawl', 'dim'].forEach((key) => {
    cur[key] = lerp(cur[key], tp[key], k);
  });
  cur.cx = lerp(cur.cx, tp.cx, crawlStage ? ease60(0.12) : k);
  cur.press = lerp(cur.press, tp.press, ease60(0.25));
  cur.helix = lerp(cur.helix || 0, tp.helix, ease60(0.05));
  cur.twist = lerp(cur.twist || 0, tp.twist, ease60(0.2)); // 소리가 높아지는 동안 바짝 따라옴
  cur.pressAngle = tp.pressAngle;
  // 자리가 바뀌면 옮겨 가지 않고 새 자리에서 튀어나옴
  if (tp.shellKey !== cur.shellKey) {
    cur.shellKey = tp.shellKey;
    if (tp.shellKey) { cur.shellOn = 0; cur.shellV = 0; cur.shellX = tp.shellX; }
  }
  cur.shellV = ((cur.shellV || 0) + (tp.shellOn - cur.shellOn) * SHELL_POP.spring) * SHELL_POP.damp;
  cur.shellOn = Math.max(0, cur.shellOn + cur.shellV);
  cur.shellX = lerp(cur.shellX, tp.shellX, ease60(0.12));
}

// 보내기: 달팽이가 오른쪽에 열린 포탈로 기어가 빨려 들어감 (원우리 작가 지시 11/15). 청감타워에서 달팽이가 나오는 포탈과 같은 생김새
// (SVartTower tower.js의 drawPortal). 시점은 보내기 진행(0~1) 기준: open까지 열림, gone까지 걸어가며 swallow부터 작아짐, 그 뒤 닫힘. 수치는 Claude가 정함
const SEND_PORTAL = { open: 0.16, swallow: 0.58, gone: 0.84, gap: 6.5, size: 2.7 };
const smooth01 = (x) => { const u = constrain(x, 0, 1); return u * u * (3 - 2 * u); };

function sendPortal() {
  const p = sendProgress();
  if (p < 0 || p >= 1) return null;
  const R = cur.R0 * SEND_PORTAL.size;
  return {
    x: Math.min(width - R * 0.95, cur.cx + cur.R0 * SEND_PORTAL.gap), y: cur.groundY - cur.R0 * 1.25, R,
    open: p < SEND_PORTAL.open ? 1 - Math.pow(1 - p / SEND_PORTAL.open, 3) : 1 - smooth01((p - SEND_PORTAL.gone) / (1 - SEND_PORTAL.gone)),
    swallow: smooth01((p - SEND_PORTAL.swallow) / (SEND_PORTAL.gone - SEND_PORTAL.swallow)) // 0 = 그대로, 1 = 다 들어감
  };
}

// 보내기: 포탈 한가운데까지 기어가는 거리
function sendOffset() {
  const portal = sendPortal();
  if (!portal) return 0;
  return smooth01((sendProgress() - 0.06) / (SEND_PORTAL.gone - 0.06)) * (portal.x - cur.cx);
}

function drawSendPortal(ctx, portal) {
  if (portal.open <= 0.01) return;
  const now = millis() / 1000, col = snailGlow, hot = col.map((v) => Math.min(255, v * 1.3));
  const R = portal.R * portal.open, rx = R * 0.74, ry = R;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(portal.x, portal.y);
  // 안쪽 빛과 주사선
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TWO_PI);
  ctx.clip();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
  g.addColorStop(0, rgba(hot, 0.5 * portal.open));
  g.addColorStop(0.55, rgba(col, 0.2 * portal.open));
  g.addColorStop(1, rgba(col, 0.02));
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -ry, rx * 2, ry * 2);
  ctx.fillStyle = rgba(col, 0.2);
  const gap = Math.max(3, R * 0.07);
  for (let y = -ry + ((now * 40) % gap); y < ry; y += gap) ctx.fillRect(-rx, y, rx * 2, 1);
  ctx.restore();
  // 고리 세 겹
  const ring = (k, w, a, dash, spin) => {
    ctx.setLineDash(dash);
    ctx.lineDashOffset = spin;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * k, ry * k, 0, 0, TWO_PI);
    ctx.strokeStyle = rgba(col, a * 0.2); ctx.lineWidth = w * 5; ctx.stroke();
    ctx.strokeStyle = rgba(hot, a); ctx.lineWidth = w; ctx.stroke();
  };
  ring(1, 2, 0.95, [], 0);
  ring(1.16, 1.2, 0.7, [R * 0.22, R * 0.1], now * 60);
  ring(1.34, 1, 0.45, [R * 0.05, R * 0.16], -now * 40);
  ctx.setLineDash([]);
  // 빨려 들어가는 입자
  for (let i = 0; i < 26; i++) {
    const ph = (now * 0.9 + i * 0.137) % 1, a = i * 2.399 + ph * 5;
    const rr = lerp(1.9, 0.15, ph), s2 = Math.max(1, R * 0.035 * (1 - ph * 0.5));
    ctx.fillStyle = rgba(hot, 0.85 * (1 - ph) * portal.open);
    ctx.fillRect(Math.cos(a) * rx * rr - s2 / 2, Math.sin(a) * ry * rr - s2 / 2, s2, s2);
  }
  ctx.restore();
}

// 결과 화면에서 달팽이가 소리에 귀 기울이는 정도 (0~1): 곡을 바꾼 직후 더 크게 반응하고, 평소에도 음량에 맞춰 리듬을 탐
function resultListenState() {
  if (window.GlobalState.currentStage !== 'MUSIC' || sendProgress() >= 0) return { boost: 0, level: 0, dir: 0 };
  const ampNode = window.GlobalState.audioNodes.amplitude;
  const level = ampNode ? constrain(ampNode.getLevel() * 4.5, 0, 1) : 0;
  const elapsed = millis() - (tourState().listenAt || -1e9);
  const boost = elapsed >= 0 && elapsed < LISTEN_ANIM_MS ? Math.sin((elapsed / LISTEN_ANIM_MS) * Math.PI) : 0;
  const dir = ((tourState().index || 0) % TRACK_GRID.cols) - (TRACK_GRID.cols - 1) / 2; // 왼쪽 칸(-1) · 가운데(0) · 오른쪽(+1)
  return { boost, level, dir };
}

/**
 * 달팽이 외곽선: 원을 일렁이게 한 뒤 꼬리·머리 방향으로 가우스 모양 혹을 밀어 냄.
 * 꼬리·머리가 생길수록 몸은 낮고 길쭉해지고, 아랫면은 바닥에 눌려 평평해짐. 킥에 눌리고, 기어갈 때 늘었다 줄었다 함.
 * 결과 화면에서는 선택된 곡을 들어보며 머리를 까딱임.
 */
function bodyShape() {
  const time = millis() / 1000;
  const R0 = cur.R0;
  const F = (cur.tailF + cur.headF) / 2;
  const sending = sendProgress() >= 0;
  const listen = resultListenState();
  const pet = gs().currentStage === 'RESULT' ? cur.press : 0;
  const releaseMs = millis() - resultPet.releasedAt;
  const spring = gs().currentStage === 'RESULT' && !RESULT_REDUCED_MOTION.matches && releaseMs < 650
    ? Math.sin(releaseMs / 650 * Math.PI * 3) * Math.exp(-releaseMs / 220) * 0.12 : 0;
  const crawl = (sending ? 1.6 : Math.max(cur.crawl, 1.4 * cur.move)) * Math.sin(time * (sending ? 7 : cur.move > 0.1 ? 6 : 2.4));
  const face = cur.face === undefined ? 1 : cur.face;
  const hs = (1 + 0.16 * F) * (1 + 0.06 * pulse.kick) * (1 + 0.05 * crawl) * (1 + 0.03 * listen.boost * Math.sin(time * 5.2)) * (1 + 0.12 * pet + spring);
  const vs = (1 - 0.22 * F) * (1 - 0.1 * pulse.kick) * (1 - 0.04 * crawl) * (1 - 0.03 * listen.boost * Math.sin(time * 5.2)) * (1 - 0.16 * pet - spring);
  const flatY = R0 * 0.72 * vs;
  const cx = cur.cx + sendOffset() + listen.dir * R0 * 0.12 * listen.boost;
  const cy = cur.groundY - flatY;

  const tailG = cur.tailG + (sculpt.stage === 'PART1_LOW' ? sculpt.stretch : 0); // 끝에서 더 밀면 고무줄처럼 조금 더 (12/02)
  const headG = cur.headG + (sculpt.stage === 'PART1_HIGH' ? sculpt.stretch : 0);
  const tailSigma = 0.32 + 0.2 * tailG;
  // ② 저음을 올리면 꼬리 끝이 위로 말려 올라가고 내리면 바닥에 납작하게 (원우리 작가 제안 11/12: 머리처럼 위아래로 움직여야 위아래 쓸기가 자연스러움).
  // 예전에는 좌우로 길어지기만 해서 좌우로 끌어야 할 것처럼 보였음. 수치는 Claude가 정함
  const tailLen = cur.tailF * R0 * (1.05 + 0.3 * tailG);
  const tailLift = cur.tailF * R0 * TAIL_CURL.lift * constrain((tailG + 1) / 2, 0, 1.1);
  const headSigma = 0.4 + 0.14 * headG;
  const headLen = cur.headF * R0 * (0.75 + 0.35 * headG);
  // 결과 화면에서 소리를 들어보는 고개 까딱임
  const headNod = (listen.level * 0.08 + listen.boost * 0.14) * Math.sin(time * 4.4);
  const headAngle = HEAD_ANGLE - headNod;

  const pointAt = (th) => {
    const wob = cur.wobble * (0.045 * Math.sin(3 * th + 1.1 * time) + 0.03 * Math.sin(5 * th - 1.7 * time + 1) +
      0.02 * Math.sin(2 * th + 0.6 * time));
    const r = R0 * (1 + wob);
    let x = r * Math.cos(th) * hs;
    let y = r * Math.sin(th) * vs;

    // 꼬리: 끝이 가늘어지는 가우스 혹을 왼쪽 바닥으로
    const wt = Math.exp(-sq(angDiff(th, TAIL_ANGLE) / tailSigma));
    x -= tailLen * wt;
    y += 0.25 * tailLen * wt;
    const tipW = wt * wt; // 끝 쪽만 들림
    y -= tailLift * tipW;
    x += tailLift * TAIL_CURL.back * tipW * wt;
    // 머리: 끝이 둥근 혹(4제곱 창)을 오른쪽 위로 (결과 화면에서는 리듬에 맞춰 고개를 까딱임)
    const wh = Math.exp(-sq(sq(angDiff(th, headAngle) / headSigma)));
    x += headLen * wh * 0.9;
    y -= headLen * wh * (0.45 + 0.18 * Math.abs(headNod));

    // 손가락으로 누른 자국
    const dent = R0 * 0.2 * cur.press * Math.exp(-sq(angDiff(th, cur.pressAngle) / 0.45));
    const len = Math.hypot(x, y) || 1;
    x -= x / len * dent;
    y -= y / len * dent;

    if (y > flatY) y = flatY + (y - flatY) * 0.2;
    return { x: cx + face * x, y: cy + y, wt, wh }; // wt·wh: 꼬리·머리에 얼마나 속하는지 (②③ 떨림)
  };

  const pts = [];
  for (let i = 0; i < OUTLINE_POINTS; i++) pts.push(pointAt((i / OUTLINE_POINTS) * TWO_PI));
  return { pts, cx, cy, R0, face, pointAt, headTip: pointAt(headAngle), pressPt: pointAt(cur.pressAngle) };
}

// 등 위(또는 바닥)의 높이: x 근처 외곽선 중 가장 위. 몸을 벗어나면 바닥
function topYAt(shape, x) {
  const band = shape.R0 * 0.2;
  let best = cur.groundY;
  shape.pts.forEach((p) => { if (Math.abs(p.x - x) < band && p.y < best) best = p.y; });
  return best;
}

/* =====================================================================
 * 달팽이 그리기: 흰 선 + 빨간 잔광
 * ===================================================================== */

/**
 * 선 하나를 오실로스코프처럼: 넓고 옅은 잔광 → 가는 선
 */
function scopeStroke(ctx, tracePts, closed, weight = 1) {
  const draw = () => {
    ctx.beginPath();
    tracePts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (closed) ctx.closePath();
    ctx.stroke();
  };
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.shadowColor = rgba(snailGlow, 0.8);
  ctx.shadowBlur = window.SVART_LITE ? 0 : 12 * weight; // 가벼운 모드: 글로우 흐림 끔(넓은 반투명 선은 그대로)
  ctx.strokeStyle = rgba(snailGlow, 0.38 + 0.22 * pulse.kick);
  ctx.lineWidth = (8 + 7 * pulse.kick) * weight;
  draw();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba(snailInk, 1);
  ctx.lineWidth = (2.1 + 1.2 * pulse.kick) * weight;
  draw();
  ctx.restore();
}

/**
 * 색상(0~360) → 무지개 색 [r, g, b]
 */
function rainbowColor(hue) {
  const { sat, light } = SNAIL_RAINBOW;
  const c = (1 - Math.abs(2 * light - 1)) * sat, h = (((hue % 360) + 360) % 360) / 60, x = c * (1 - Math.abs(h % 2 - 1)), m = light - c / 2;
  const rgb = h < 1 ? [c, x, 0] : h < 2 ? [x, c, 0] : h < 3 ? [0, c, x] : h < 4 ? [0, x, c] : h < 5 ? [x, 0, c] : [c, 0, x];
  return rgb.map((v) => Math.round((v + m) * 255));
}

/**
 * 중앙 치우침(°, + 오른쪽) → 달팽이 색. 아직 모르면 흰색
 */
function centerColor(deg) {
  return typeof deg === 'number' ? rainbowColor(snailHueDeg(deg)) : COLORS.ink;
}

/**
 * 이중나선 선: 가운데 길(pts)을 따라 두 가닥이 꼬이고 사이에 가로대. twists = 길 전체의 꼬임 수.
 * 닫힌 길은 이음매에서 두 가닥이 한 점으로 모이게 해 꼬임 수가 정수가 아니어도 끊기지 않음
 */
function helixStroke(ctx, pts, closed, twists, sep, weight = 1) {
  if (cur.helix < 0.01) return scopeStroke(ctx, pts, closed, weight);
  const n = pts.length;
  const s = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = s[n - 1] || 1;
  const ph0 = millis() / 1000 * HELIX.spinSpeed;
  const A = [], B = [], rungs = [];
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
    const nx = ty / tl, ny = -tx / tl;
    const u = s[i] / total;
    const env = closed ? Math.pow(Math.sin(Math.PI * u), 0.35) : Math.min(1, u * 6);
    const th = TWO_PI * twists * u + ph0;
    const o = sep * cur.helix * env * Math.sin(th);
    const p = pts[i];
    A.push({ x: p.x + nx * o, y: p.y + ny * o });
    B.push({ x: p.x - nx * o, y: p.y - ny * o });
    if (i % HELIX.rungEvery === 0) rungs.push(i);
  }
  // 닫힌 윤곽(몸)은 마지막 점 → 첫 점도 이어야 함. 예전엔 이 한 칸이 빠져 ⑤ 뒤 이중나선이 되면 몸 앞쪽(가슴)에 틈이 생겼음 (12/07).
  // 양 끝은 env가 0이라 두 가닥이 같은 점에서 만나 이음매가 보이지 않음
  if (closed && n > 1) { A.push(A[0]); B.push(B[0]); }
  scopeStroke(ctx, A, false, weight);
  scopeStroke(ctx, B, false, weight * 0.75);
  ctx.save();
  ctx.strokeStyle = rgba(snailInk, 0.55 * cur.helix);
  ctx.lineWidth = 1;
  ctx.beginPath();
  rungs.forEach((i) => { ctx.moveTo(A[i].x, A[i].y); ctx.lineTo(B[i].x, B[i].y); });
  ctx.stroke();
  ctx.restore();
}

function twistCount(range) {
  return lerp(range[0], range[1], cur.twist);
}

/**
 * Part 2 검사음 따라가기: 지금 파형의 크기(RMS)가 갑자기 커지면 더듬이 끝 고리를 하나 내보냄.
 * 두 귀 소리를 합친 파형이라 좌우가 구분되지 않고, 높낮이도 쓰지 않음 (답의 단서가 되지 않게)
 */
function updateTone(stage) {
  const on = stage.startsWith('PART2_') && !MemeFX.activeKey();
  let level = 0;
  if (on && wave && wave.length) {
    let sum = 0;
    for (let i = 0; i < wave.length; i += 4) sum += wave[i] * wave[i];
    level = Math.sqrt(sum / (wave.length / 4));
  }
  tone.fast = lerp(tone.fast, level, ease60(0.5));
  tone.slow = lerp(tone.slow, level, ease60(0.04));
  tone.env = lerp(tone.env, level > TONE_PING.floor ? 1 : 0, ease60(0.25));
  const now = millis();
  tone.rings = tone.rings.filter((born) => now - born < TONE_PING.ringMs);
  if (on && tone.fast > TONE_PING.floor && tone.fast > tone.slow * 1.6 && now - tone.lastAt > TONE_PING.gapMs) {
    tone.rings.push(now);
    tone.lastAt = now;
  }
}

// 꾹 확정이 된 순간 main.js가 부름 (손끝 자리)
function triggerConfirmFx(x, y) {
  const span = cur ? cur.R0 * 2.2 : 120, gy = cur ? cur.groundY : y;
  confirmFx = {
    at: millis(), x, y,
    wave: wave ? Array.from(wave) : null,
    lines: Array.from({ length: CONFIRM_FX.lines }, () => {
      const cx = random(width * 0.1, width * 0.9), w = random(width * 0.12, width * 0.45);
      return { y: gy - random(-0.3, 1) * span, x0: cx - w / 2, x1: cx + w / 2 };
    })
  };
}

// 확정 순간: 손끝에서 고리 하나가 퍼지고, 가는 가로선 몇 줄이 스쳤다 사라짐
function drawConfirmFx() {
  if (!confirmFx) return;
  const k = (millis() - confirmFx.at) / CONFIRM_FX.ms;
  if (k >= 1) { confirmFx = null; return; }
  const ctx = drawingContext;
  const ease = 1 - (1 - k) * (1 - k);
  ctx.save();
  ctx.strokeStyle = rgba(COLORS.ink, 0.9 * (1 - k));
  ctx.lineWidth = 2.5 * (1 - k) + 0.5;
  ctx.beginPath();
  ctx.arc(confirmFx.x, confirmFx.y, HOLD_RING + ease * Math.max(width, height) * 0.22, 0, TWO_PI);
  ctx.stroke();
  const lk = constrain(k * 2.2, 0, 1); // 가로선은 앞 절반 안에 사라짐
  if (lk < 1) {
    ctx.lineWidth = 1;
    confirmFx.lines.forEach((ln, i) => {
      ctx.strokeStyle = rgba(i === 0 ? COLORS.accent : COLORS.ink, 0.7 * (1 - lk));
      const slide = (i % 2 ? -1 : 1) * lk * 40;
      ctx.beginPath();
      ctx.moveTo(ln.x0 + slide, ln.y);
      ctx.lineTo(ln.x1 + slide, ln.y);
      ctx.stroke();
    });
  }
  ctx.restore();
}

function drawSnail() {
  // ⑥ 동안은 돌리는 자리의 색을 실시간으로 (사용자 지시 11/03), 그 밖에는 정해진 색을 천천히 따라감
  const live = part2CenterLiveDeg();
  const target = centerColor(live !== null ? live : window.GlobalState.psychoProfile.centerDeg);
  const glow = target === COLORS.ink ? COLORS.accent : target;
  const follow = ease60(live !== null ? 0.2 : 0.04);
  snailInk = snailInk.map((v, k) => lerp(v, target[k], follow));
  snailGlow = snailGlow.map((v, k) => lerp(v, glow[k], follow));
  const shape = bodyShape();
  lastShape = shape;
  const ctx = drawingContext;
  const portal = sendPortal();
  if (portal) drawSendPortal(ctx, portal);
  if (portal && portal.swallow > 0.97) return; // 다 들어감
  ctx.save();
  ctx.globalAlpha *= cur.dim * (portal ? 1 - portal.swallow * portal.swallow : 1);
  if (portal && portal.swallow > 0) { // 포탈 한가운데로 작아지며 빨려 들어감
    const k = 1 - portal.swallow;
    ctx.translate(portal.x, portal.y); ctx.scale(k, k); ctx.translate(-portal.x, -portal.y);
  }
  ctx.save();
  if (isResultStage(gs().currentStage)) {
    ctx.beginPath();
    ctx.rect(0, cur.groundY - 15, width, gs().currentStage === 'RESULT' ? 70 : 33);
    ctx.clip();
  }
  drawSlime(ctx, shape);
  ctx.restore();
  const stalks = antennaStalks(shape); // 뒤 더듬이 → 몸 → 앞 더듬이 순서로 그려 뒤쪽 뿌리를 몸이 가림
  drawAntenna(ctx, shape, stalks[0], true);
  drawBody(ctx, shape);
  drawAntenna(ctx, shape, stalks[1], false);
  // 달팽이가 소리를 들어보는 음파 고리 (감상 화면)
  if (gs().currentStage === 'MUSIC' && sendProgress() < 0) drawListeningWaves(ctx, antennaTips, shape.R0, resultListenState());
  if (cur.press > 0.02) drawFingertip(ctx, shape);
  if (cur.shellOn > 0.01) drawShell(ctx, shape);
  if (pulse.snare > 0.05) drawSplash(ctx, shape);
  ctx.restore();
}

// 몸: 외곽선을 바깥쪽 법선 방향으로 파형만큼 흔듦. 안은 검정으로 채워 뒤의 선을 가림
function drawBody(ctx, shape) {
  const n = shape.pts.length;
  const amp = shape.R0 * WAVE_GAIN;
  const traced = shape.pts.map((p, i) => {
    const a = shape.pts[(i - 1 + n) % n], b = shape.pts[(i + 1) % n];
    const tx = b.x - a.x, ty = b.y - a.y, tl = Math.hypot(tx, ty) || 1;
    const w = waveAt(i / n) * amp + sculptWobble(p, i / n, shape.R0);
    return { x: p.x + (ty / tl) * w, y: p.y - (tx / tl) * w };
  });
  ctx.save();
  ctx.fillStyle = rgba(COLORS.bg, 0.88);
  ctx.beginPath();
  shape.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  helixStroke(ctx, traced, true, twistCount(HELIX.bodyTwists), shape.R0 * HELIX.sep);
}

/**
 * 점액: 꼬리 끝에서 바닥을 따라 뒤(왼쪽)로 흘러가며 옅어지는 작은 파티클. ⑧ 결과가 나온 뒤부터
 */
// ⑧ 동안(사용자 지시 11/03): 기어가는 동안 고르려는 뜻대로 점액을 흘림 (바탕음 쪽 = 네모, 배음 쪽 = 동그라미).
// 멈춰 있으면 지금까지 답한 비율로 조금씩. 바닥에 떨어진 채 남아 왔다 갔다 한 자국이 보임
function drawSlime(ctx, shape) {
  const mode = window.GlobalState.psychoProfile.pitchMode;
  const pitch = part2PitchSlime();
  const now = millis();
  slime = slime.filter((p) => now - p.born < p.life);
  let rate = 0, sqP = 0, trail = false;
  if (pitch) {
    const n = pitch.F + pitch.S;
    if (pitch.live && cur.move > 0.05) { rate = SLIME.perSec * (1 + 3 * cur.move); sqP = pitch.live === 'F' ? 1 : 0; trail = true; }
    else if (n) { rate = SLIME.perSec * 0.5; sqP = pitch.F / n; }
  } else if (mode) {
    rate = SLIME.perSec;
    sqP = mode === 'F' ? 1 : mode === 'B' ? 0.5 : 0;
  }
  if (rate > 0) {
    const face = shape.face >= 0 ? 1 : -1;
    let tail = shape.pts[0];
    shape.pts.forEach((p) => { if (face * p.x < face * tail.x) tail = p; });
    slimeAcc += rate * Math.min(deltaTime, 100) / 1000;
    while (slimeAcc >= 1) {
      slimeAcc -= 1;
      slime.push({
        x: tail.x + face * random(-4, 10), y: cur.groundY - random(0, 5),
        vx: -face * (trail ? random(2, 8) : random(...SLIME.speed)), vy: random(-3, 3),
        born: now, life: SLIME.lifeMs * random(0.6, 1) * (trail ? 1.6 : 1), size: random(...SLIME.size) * (trail ? 1.8 : 1),
        sq: Math.random() < sqP
      });
    }
  } else {
    slimeAcc = 0;
  }
  const dt = Math.min(deltaTime, 100) / 1000;
  ctx.save();
  slime.forEach((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - ease60(0.005);
    const k = 1 - (now - p.born) / p.life;
    ctx.fillStyle = rgba(snailInk, 0.8 * k);
    const r = p.size * (0.6 + 0.4 * k);
    if (p.sq) ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    else { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TWO_PI); ctx.fill(); }
  });
  ctx.restore();
}

// ⑦ 고르는 중의 더듬이 { L, R 길이 배율, wL, wR 꿈틀 크기 }. 달팽이가 가 있는 만큼(roll) 그쪽이 늘어남
function earLiveAntenna() {
  const gs = window.GlobalState;
  const p2 = gs.part2;
  const none = { L: 1, R: 1, wL: 0, wR: 0 };
  if (gs.currentStage !== 'PART2_EAR' || (p2.phase !== 'answer' && p2.phase !== 'wait')) return none;
  const snap = typeof PART2_SNAP !== 'undefined' ? PART2_SNAP : 0.85;
  const r = constrain(p2.roll / snap, -1, 1), a = Math.abs(r);
  const long = 1 + (EAR_LIVE.long - 1) * a, short = 1 - (1 - EAR_LIVE.short) * a, wig = EAR_LIVE.wiggle * a;
  return r < 0 ? { L: long, R: short, wL: wig, wR: 0 } : { L: short, R: long, wL: 0, wR: wig };
}

// 우세 귀 쪽 더듬이의 한 바퀴 (시안 그대로): 탐색하며 천천히 뻗음 → 움찔(끝부터 말려 들어감) → 잠깐 → 천천히 다시 나옴
// 돌려주는 값 { len 길이 배율, explore 이리저리 더듬는 정도 0~1, knob 끝 점 크기 0~1 }
function antennaCycle(t) {
  const { inSec, holdSec, outSec, retract, reach } = ANTENNA;
  const ease = (x) => x * x * (3 - 2 * x);
  let p = t - antCycle.start;
  if (p > antCycle.explore + inSec + holdSec + outSec) { antCycle.start = t; antCycle.explore = random(3.5, 6); p = 0; }
  if (p < antCycle.explore) return { len: 1 + reach * ease(p / antCycle.explore), explore: Math.min(1, p / 1.5), knob: 1 };
  p -= antCycle.explore;
  const full = 1 + reach;
  if (p < inSec) { const r = Math.sin(p / inSec * HALF_PI); return { len: full + ((1 - retract) - full) * r, explore: 1 - r, knob: Math.max(0, 1 - r * 2.5) }; }
  p -= inSec;
  if (p < holdSec) return { len: 1 - retract, explore: 0, knob: 0 };
  const qq = (p - holdSec) / outSec, q = 1 - sq(1 - qq);
  return { len: (1 - retract) + retract * q, explore: 0, knob: constrain((qq - 0.55) / 0.3, 0, 1) };
}

/**
 * 더듬이 두 개의 모양 (ref/7번_더듬이_시안.html, 사용자 지시 11/12). 뒤에 있는 것부터 [뒤, 앞].
 * 3D로 놓고 옆에서 봄: 달팽이는 +x를 보고 화면 앞(+z)이 달팽이의 오른쪽. 앞쪽 더듬이 = 오른쪽 귀, 뒤쪽 = 왼쪽 귀.
 * 거의 곧은 줄기 둘이 V자로 벌어지고, 휘기보다 뿌리에서 방향이 천천히 바뀜. 가끔 고개를 좌우로 돌려 두리번거림.
 * ⑦에서 정해진 우세 귀 쪽만 한 바퀴(antennaCycle)를 돎. ⑦을 고르는 동안에는 간 쪽이 과장되게 늘어나 꿈틀댐 (사용자 지시 11/03)
 */
function antennaStalks(shape) {
  const R0 = shape.R0, time = millis() / 1000;
  const stage = window.GlobalState.currentStage;
  // 두리번: 가운데 → 한쪽 → 잠깐 멈춤 → 다른 쪽 (목표 각을 가끔 바꾸고 천천히 따라감)
  if (time > antLook.next) {
    const opts = [-0.6, 0, 0.6].filter((v) => v !== antLook.target);
    antLook.target = random(opts);
    antLook.next = time + random(3.5, 6.5);
  }
  antLook.yaw = lerp(antLook.yaw, antLook.target, ease60(0.012));
  const yaw = antLook.yaw * ANTENNA.look;
  const tip = { x: shape.headTip.x - Math.abs(yaw) * R0 * 0.1, y: shape.headTip.y };

  const live = earLiveAntenna();
  cur.antL = lerp(cur.antL || 1, live.L, ease60(0.12));
  cur.antR = lerp(cur.antR || 1, live.R, ease60(0.12));
  cur.wigL = lerp(cur.wigL || 0, live.wL, ease60(0.12));
  cur.wigR = lerp(cur.wigR || 0, live.wR, ease60(0.12));
  const dom = stage === 'PART2_EAR' || isIntroStage(stage) ? null : { LEFT: 'L', RIGHT: 'R' }[window.GlobalState.psychoProfile.dominantEar];
  const cs = antennaCycle(time);
  const len0 = R0 * (0.66 + 0.25 * cur.headG * cur.headF);
  const pet = stage === 'RESULT' ? cur.press : 0;
  const flick = pulse.hat * 0.12 + pet * 0.35; // 만지면 더듬이를 움츠리고 손끝 쪽으로 기울임
  const rot = (X, Y, Z) => ({ x: tip.x + X * Math.cos(yaw) + Z * Math.sin(yaw), y: tip.y - Y, z: -X * Math.sin(yaw) + Z * Math.cos(yaw) });

  return ['L', 'R'].map((side) => {
    const lat = side === 'R' ? 1 : -1;
    antDom[side] = lerp(antDom[side], dom === side ? 1 : 0, ease60(0.08));
    const k = antDom[side];
    const liveK = side === 'L' ? cur.antL : cur.antR, wig = side === 'L' ? cur.wigL : cur.wigR;
    const lb = sculpt.lookB, lu = sculpt.lookU; // ②③ 만지는 곳을 쳐다봄 (12/02)
    const len = len0 * liveK * (1 + (cs.len - 1) * k) * (1 + 0.28 * lu + 0.3 * lb);
    const knob = 1 + (cs.knob - 1) * k;
    const ex = cs.explore * k, ph = side === 'R' ? 0 : 2.3;
    const el = (side === 'L' ? 1.12 : 0.92) + flick + 0.05 * Math.sin(time * 0.45 + ph) + ex * (0.28 * Math.sin(time * 0.55 + 0.4) + 0.08 * Math.sin(time * 1.1 + 2.1))
      + lb * SCULPT.lookBack + lu * SCULPT.lookUp + lb * 0.06 * Math.sin(time * 2.2 + ph);
    const az = (lat * 0.42 + ex * 0.45 * Math.sin(time * 0.38 + 1.3)) * (1 - 0.5 * lb);
    const bow = 0.06 - ex * 0.05 * Math.cos(time * 0.55 + 0.4) + lb * 0.1;
    const baseX = -R0 * (side === 'L' ? 0.2 : 0.03), baseY = -R0 * (side === 'L' ? 0.08 : 0.03); // 뿌리는 머리 윤곽 바로 안쪽. 왼쪽(뒤)은 조금 뒤에서 나와 둘이 겹치지 않음
    const dir = [Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)];
    const nrm = [-Math.sin(el) * Math.cos(az), Math.cos(el), -Math.sin(el) * Math.sin(az)];
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const q = i / 20;
      const b = -bow * len * Math.sin(q * Math.PI) + wig * len * q * Math.sin(q * 2.6 * Math.PI - time * 9 + ph)
        + pet * R0 * constrain((resultPet.x - shape.cx) / (R0 * 2), -1, 1) * q * q * 0.45;
      pts.push(rot(baseX + dir[0] * len * q + nrm[0] * b, baseY + dir[1] * len * q + nrm[1] * b, lat * R0 * 0.06 + dir[2] * len * q + nrm[2] * b));
    }
    return { side, pts, knob, depth: pts[pts.length - 1].z };
  }).sort((a, b) => a.depth - b.depth);
}

// 더듬이 하나: 줄기 + 끝 점. 뒤쪽 것은 옅게. 고리(다시 듣기 · 검사음)는 앞뒤 똑같은 세기로
function drawAntenna(ctx, shape, s, behind) {
  const R0 = shape.R0;
  const e = s.pts[s.pts.length - 1];
  antennaTips[s.side === 'L' ? 0 : 1] = e;
  ctx.save();
  ctx.globalAlpha *= behind ? 0.5 : 1;
  scopeStroke(ctx, s.pts, false, 0.9);
  // 끝 점: 움찔하면 작아져 사라졌다가 다 나올 무렵 다시 커짐
  if (s.knob > 0.05) {
    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba(snailInk, 1);
    ctx.lineWidth = 1.5;
    ctx.fillStyle = rgba(COLORS.bg, 1);
    ctx.beginPath();
    ctx.arc(e.x, e.y, R0 * 0.09 * s.knob, 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rgba(COLORS.accent, 1);
    ctx.beginPath();
    ctx.arc(e.x, e.y, R0 * (0.035 + 0.04 * tone.env) * s.knob, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();

  ctx.save();
  let replay = false;
  try { replay = canReplay(); } catch (_) { /* 더듬이 그리기는 계속 */ }
  // 다시 들을 수 있을 때: 더듬이 끝에서 빨간 고리가 퍼짐 (라디오 신호처럼)
  if (replay) {
    const ph = (millis() / 1400) % 1;
    ctx.strokeStyle = rgba(COLORS.accent, 0.7 * (1 - ph));
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(e.x, e.y, R0 * (0.12 + 0.35 * ph), 0, TWO_PI);
    ctx.stroke();
  }
  // Part 2 검사음이 울릴 때마다 두 끝에서 같은 고리가 퍼짐
  const nowMs = millis();
  tone.rings.forEach((born) => {
    const ph = (nowMs - born) / TONE_PING.ringMs;
    if (ph < 0 || ph >= 1) return;
    ctx.strokeStyle = rgba(snailInk, 0.75 * (1 - ph) * (1 - ph));
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(e.x, e.y, R0 * (0.1 + 0.55 * ph), 0, TWO_PI);
    ctx.stroke();
  });
  ctx.restore();
}

// 결과 화면에서 더듬이(라디오 안테나) 주변으로 번지는 음파 아크 — 곡을 고르거나 소리가 울릴 때 달팽이가 들어보는 연출
function drawListeningWaves(ctx, tips, R0, listen) {
  const time = millis() / 1000;
  const strength = constrain(0.35 + 0.45 * listen.level + 0.65 * listen.boost, 0, 1);
  if (strength <= 0.02) return;
  ctx.save();
  ctx.lineCap = 'round';
  tips.forEach((e, idx) => {
    const baseAngle = idx === 0 ? -1.15 : -0.55;
    for (let w = 0; w < 2; w++) {
      const ph = (time * (1.1 + 0.5 * listen.boost) + w * 0.5 + idx * 0.25) % 1;
      const rad = R0 * (0.14 + ph * (0.34 + 0.16 * listen.boost));
      const alpha = (1 - ph) * strength * (listen.boost > 0.1 ? 0.85 : 0.55);
      ctx.strokeStyle = rgba(w === 0 && listen.boost > 0.15 ? COLORS.accent : snailInk, alpha);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(e.x, e.y, rad, baseAngle - 0.65, baseAngle + 0.65);
      ctx.stroke();
    }
  });
  ctx.restore();
}

// 껍질: 파형을 나선으로 만 선. 굴러간 거리만큼 돌아가고, 킥에 살짝 튐. 모양은 늘 동그라미 (사용자 지시 11/12)
function drawShell(ctx, shape) {
  const R0 = shape.R0;
  const rs = R0 * 0.72 * cur.shellOn;
  if (rs <= 0) {
    shellAt = null;
    prevShellX = null;
    return;
  }
  const x = shape.cx + cur.shellX; // shape.cx는 보내기 중·⑦⑧ 기어간 거리까지 포함
  if (prevShellX !== null) shellRot += (x - prevShellX) / Math.max(rs, 1);
  prevShellX = x;
  const y = topYAt(shape, x) - rs * 0.9 - pulse.kick * R0 * 0.1;
  shellAt = { x, y, r: rs };

  ctx.save();
  ctx.globalAlpha *= Math.min(1, cur.shellOn * 1.6);
  ctx.fillStyle = rgba(COLORS.bg, 1);
  ctx.beginPath();
  ctx.arc(x, y, rs * 1.02, 0, TWO_PI);
  ctx.fill();

  const turns = 3 * TWO_PI;
  const spiral = [];
  for (let a = 0; a <= turns; a += 0.07) {
    const u = a / turns;
    const rot = shellRot + part2ShellSpin();
    const rr = rs * (0.06 + 0.9 * u) + waveAt(u) * rs * 0.35 * u;
    spiral.push({ x: x + Math.cos(a + rot) * rr, y: y + Math.sin(a + rot) * rr });
  }
  helixStroke(ctx, spiral, false, twistCount(HELIX.shellTwists), rs * HELIX.sep * 0.8);
  ctx.restore();
}

// 반죽을 누르는 손끝: 누르는 자리 바로 위의 점선 고리
function drawFingertip(ctx, shape) {
  const R0 = shape.R0;
  const p = shape.pressPt;
  ctx.save();
  ctx.strokeStyle = rgba(COLORS.ink, 0.6 * cur.press);
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.arc(p.x, p.y - R0 * 0.32, R0 * 0.3, 0, TWO_PI);
  ctx.stroke();
  ctx.restore();
}

// 스네어 섬광: 몸 위쪽 둘레에서 바깥으로 튀는 짧은 흰 선
function drawSplash(ctx, shape) {
  const R0 = shape.R0;
  const k = pulse.snare;
  ctx.save();
  ctx.strokeStyle = rgba(COLORS.ink, 0.8 * k);
  ctx.lineWidth = 1.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI + (i / 13) * Math.PI;
    const r0 = R0 * (1.9 + (1 - k) * 0.8);
    const r1 = r0 + R0 * 0.35 * k;
    ctx.beginPath();
    ctx.moveTo(shape.cx + Math.cos(a) * r0, shape.cy + Math.sin(a) * r0 * 0.8);
    ctx.lineTo(shape.cx + Math.cos(a) * r1, shape.cy + Math.sin(a) * r1 * 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

// 킥 섬광: 화면 전체에 아주 옅게 (눈에 부담 없는 정도)
function drawFlash() {
  if (pulse.kick < 0.02) return;
  noStroke();
  fill(255, 255, 255, 14 * pulse.kick);
  rect(0, 0, width, height);
}

/* =====================================================================
 * 검사 화면 UI
 * ===================================================================== */

// 바닥선은 Part 2에만. Part 1은 가로 '낮은 소리—높은 소리' 축과 스펙트럼을 없애고, ①에만 세로 크기 축을 그림 (원우리 작가 지시 11/12)
function drawGround(L) {
  const stage = window.GlobalState.currentStage;
  if (stage.startsWith('PART1_')) {
    if (stage === 'PART1_VOLUME') drawVolumeAxis(L);
    return;
  }
  stroke(...COLORS.line);
  strokeWeight(1);
  line(L.x0, cur.groundY, L.x1, cur.groundY);
}

// ① 달팽이 왼쪽의 세로축: 위 = 큰 소리, 아래 = 작은 소리. 눈금·숫자 없음
function drawVolumeAxis(L) {
  const x = Math.max(L.x0 + 40, L.cx - L.R0 * 3.6);
  const y0 = L.groundY, y1 = L.groundY - L.R0 * VOLUME_AXIS.height;
  stroke(...COLORS.mute);
  strokeWeight(1);
  line(x, y0, x, y1);
  line(x - 6, y0, x + 6, y0);
  line(x - 6, y1, x + 6, y1);
  label(t('axis.loud'), x, y1 - 10, { size: VOLUME_AXIS.text, c: COLORS.mute, align: CENTER, valign: BOTTOM });
  label(t('axis.quiet'), x, y0 + 10, { size: VOLUME_AXIS.text, c: COLORS.mute, align: CENTER, valign: TOP });
}

// 검사 화면 왼쪽 위 'PART 1  1 / 8' 글자 자리 (main.js의 숨은 초기화). 손가락으로 누르기 쉽게 넉넉히
function hitPartLabel(px, py) {
  if (stageIndex(gs().currentStage) < 0 || !isTestStageShown()) return false;
  const L = calculateUILayout();
  return px >= 0 && px <= L.m + textW('PART 1   1 / 8', 18, 400, FONT.mono) + 24 && py >= 0 && py <= L.m + 40;
}
function isTestStageShown() {
  const s = gs().currentStage;
  return s !== 'RESULT' && s !== 'MUSIC';
}

// ②③ 쓸어서 조절하는 동안: 꼬리(또는 머리)를 빨갛게 밝힘 (12/01 작가 요청). ▲/▼ 글자는 12/02 시안의 선 화살표(drawSculptMarks)로 바뀜
function drawAdjustFeedback() {
  const gs = window.GlobalState, stage = gs.currentStage;
  if ((stage !== 'PART1_LOW' && stage !== 'PART1_HIGH') || !lastShape) return;
  drawSculptMarks();
  const since = millis() - gs.part1.lastDragAt;
  const k = since < 150 ? 1 : constrain(1 - (since - 150) / 500, 0, 1);
  if (k <= 0) return;
  const tail = stage === 'PART1_LOW', { pts, cx, R0, face } = lastShape;
  const inPart = (p) => tail ? (p.x - cx) * face < -R0 * 0.55 : (p.x - cx) * face > R0 * 0.45;
  const ctx = drawingContext;
  ctx.save();
  ctx.strokeStyle = rgba(COLORS.accent, 0.9 * k);
  ctx.shadowColor = rgba(COLORS.accent, 0.8 * k);
  ctx.shadowBlur = window.SVART_LITE ? 0 : 14;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    if (inPart(p) && inPart(q)) { ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
  });
  ctx.stroke();
  ctx.restore();
}

// ②③ 상태: 이번 부위의 소리 세기, 끝에서 튕김(스프링), 더듬이 돌아봄, 방향 화살표, 잔상 (12/02 차민휘 님 시안)
function updateSculpt(stage) {
  const gs = window.GlobalState;
  const on = (stage === 'PART1_LOW' || stage === 'PART1_HIGH') && !MemeFX.activeKey();
  if (stage !== sculpt.stage) {
    sculpt.stage = on ? stage : null;
    sculpt.ghost = null; sculpt.rings = []; sculpt.stretch = 0; sculpt.stretchV = 0; sculpt.hit = false;
  }
  const dt = Math.min(deltaTime, 50) / 1000;
  const dragging = on && typeof pointer !== 'undefined' && !!pointer && pointer.mode === 'drag';
  if (dragging && !sculpt.dragging) {
    gs.part1.overshoot = 0;
    sculpt.hit = false;
    if (lastShape) sculpt.ghost = { pts: lastShape.pts.map((p) => ({ x: p.x, y: p.y })), released: 0 };
  }
  if (!dragging && sculpt.dragging && sculpt.ghost) sculpt.ghost.released = millis();
  sculpt.dragging = dragging;

  sculpt.k = lerp(sculpt.k, on ? 1 : 0, ease60(0.1));
  const fft = gs.audioNodes.fft;
  if (on && fft) {
    fft.analyze();
    sculpt.low = constrain(fft.getEnergy(20, 220) / 200, 0, 1.4);
    sculpt.high = constrain(fft.getEnergy(4000, 14000) / 90, 0, 1.4);
  }

  const over = dragging ? (gs.part1.overshoot || 0) : 0;
  if (dragging) {
    sculpt.stretch = SCULPT.stretch * Math.tanh(over / 10 * 2.2); // 범위(±10 dB)를 시안의 ±1로
    sculpt.stretchV = 0;
    if (over && !sculpt.hit) { sculpt.hit = true; sculpt.rings.push(millis()); }
    if (!over) sculpt.hit = false;
  } else {
    sculpt.stretchV += (-sculpt.stretch * 180 - sculpt.stretchV * 9) * dt;
    sculpt.stretch += sculpt.stretchV * dt;
    if (Math.abs(sculpt.stretch) < 1e-4 && Math.abs(sculpt.stretchV) < 1e-3) { sculpt.stretch = 0; sculpt.stretchV = 0; }
  }
  if (!on) { sculpt.stretch = 0; sculpt.stretchV = 0; }
  const look = on ? (dragging ? 1 : 0.55) : 0;
  sculpt.lookB = lerp(sculpt.lookB, stage === 'PART1_LOW' ? look : 0, ease60(0.07));
  sculpt.lookU = lerp(sculpt.lookU, stage === 'PART1_HIGH' ? look : 0, ease60(0.07));
  const dir = gs.part1.lastDragDir || 0;
  sculpt.up = lerp(sculpt.up, dragging && dir > 0 ? 1 : 0, ease60(0.2));
  sculpt.down = lerp(sculpt.down, dragging && dir < 0 ? 1 : 0, ease60(0.2));
  sculpt.rings = sculpt.rings.filter((at) => millis() - at < SCULPT.ringMs);
}

// 몸 윤곽 한 점의 ②③ 떨림(바깥 법선 방향 px). 많이 올릴수록 크게, 소리가 셀수록 크게
function sculptWobble(p, u, R0) {
  if (!sculpt.stage || sculpt.k < 0.01 || p.wt === undefined) return 0;
  const t = millis() / 1000;
  if (sculpt.stage === 'PART1_LOW') {
    const amp = 0.55 + 0.45 * (cur.tailG + 1);
    return sculpt.k * p.wt * R0 * SCULPT.wobbleTail * amp * sculpt.low * Math.sin(u * TWO_PI * 9 - t * 9);
  }
  const amp = 0.55 + 0.45 * (cur.headG + 1);
  return sculpt.k * p.wh * R0 * SCULPT.wobbleHead * amp * sculpt.high * (Math.sin(u * TWO_PI * 46 + t * 38) + 0.5 * Math.sin(u * TWO_PI * 83 - t * 51));
}

// 만지는 끝: 꼬리는 가장 왼쪽 점, 머리는 머리 끝
function sculptTip(shape) {
  if (sculpt.stage === 'PART1_HIGH') return shape.headTip;
  let tip = shape.pts[0];
  shape.pts.forEach((p) => { if (p.x < tip.x) tip = p; });
  return tip;
}

// 쓸기 시작한 모양: 옅은 점선. 손을 떼면 1.2초에 걸쳐 사라짐 (몸 뒤에 그림)
function drawSculptGhost() {
  const g = sculpt.ghost;
  if (!sculpt.stage || !g) return;
  const a = g.released ? 0.32 * (1 - (millis() - g.released) / SCULPT.ghostFadeMs) : 0.32;
  if (a <= 0) { sculpt.ghost = null; return; }
  const ctx = drawingContext;
  ctx.save();
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = rgba(COLORS.ink, a);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  g.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

// 끝에 닿았을 때 퍼지는 고리 + 위/아래 선 화살표(쓰는 방향만 밝게)
function drawSculptMarks() {
  if (!sculpt.stage || !lastShape) return;
  const ctx = drawingContext, R0 = lastShape.R0, s = R0 / SCULPT.refR0;
  const tip = sculptTip(lastShape);
  sculpt.rings.forEach((at) => {
    const q = (millis() - at) / SCULPT.ringMs;
    ctx.save();
    ctx.strokeStyle = rgba(COLORS.accent, 0.8 * (1 - q));
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, R0 * (0.15 + 0.6 * q), 0, TWO_PI);
    ctx.stroke();
    ctx.restore();
  });
  if (inputLocked()) return;
  const tail = sculpt.stage === 'PART1_LOW';
  const ax = tip.x + (tail ? 24 : 96) * s, ay = tip.y - (tail ? 125 : 40) * s;
  // 쉬는 동안 둘 다 보통 밝기, 처음 만지기 전에는 천천히 숨 쉬듯. 쓰는 동안 그 방향만 밝게
  const idle = window.GlobalState.part1.hasMoved ? 0.65 : 0.5 + 0.5 * Math.sin(millis() / 360);
  const glowUp = sculpt.dragging ? sculpt.up : Math.max(sculpt.up, idle), glowDown = sculpt.dragging ? sculpt.down : Math.max(sculpt.down, idle);
  sculptArrow(ctx, ax, ay - 8, true, 0.3 + 0.7 * glowUp);
  sculptArrow(ctx, ax, ay + 8, false, 0.3 + 0.7 * glowDown);
}

function sculptArrow(ctx, x, y, up, a) {
  const d = up ? -1 : 1, tipY = y + d * 50;
  ctx.save();
  ctx.strokeStyle = rgba(COLORS.accent, a);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x, tipY);
  ctx.moveTo(x - 12, tipY - d * 12); ctx.lineTo(x, tipY); ctx.lineTo(x + 12, tipY - d * 12);
  ctx.stroke();
  ctx.restore();
}

// ⑧ 첫 음 → 두 번째 음 두 칸. 같은 높이에 두어 올라갔는지 내려갔는지는 드러내지 않음 (12/01 작가 요청 '평탄하게')
function drawPitchTones(L) {
  const s = typeof part2PitchTones === 'function' ? part2PitchTones() : null;
  if (!s) return;
  // 12/02 사용자 지시: 달팽이와 겹치지 않게 바닥선의 답 글자('내려갔어요/올라갔어요') 아래에 둠 (예전 자막 아래).
  // 주소창이 보이는 높이(704)에서도 아래 자막에 닿지 않게 이름은 칸 옆에 한 줄로: 첫 음 [ ] → [ ] 두 번째 음
  const box = 44, gapX = 110, y = cur.groundY + 56, cx = width / 2;
  [[cx - gapX / 2 - box, s.first, t('pitch.first'), RIGHT, -14], [cx + gapX / 2, s.second, t('pitch.second'), LEFT, box + 14]].forEach(([x, on, name, align, dx]) => {
    push();
    stroke(...(on ? COLORS.accent : COLORS.ink));
    strokeWeight(3);
    if (on) fill(...COLORS.accent); else noFill();
    rect(x, y, box, box, 4);
    pop();
    label(name, x + dx, y + box / 2, { size: 18, weight: 500, c: on ? COLORS.accent : COLORS.mute, align });
  });
  label('→', cx, y + box / 2, { family: FONT.mono, size: 30, c: COLORS.ink, align: CENTER });
}

let headerBottomY = 0; // 머리말(제목·자막)의 아래 끝 y. 그 아래에 놓아야 하는 표시가 자막과 겹치지 않게
function drawHeader(L) {
  const gs = window.GlobalState;
  const stage = gs.currentStage;
  const i = stageIndex(stage);
  const copy = stageCopy(stage);
  const titleSize = width < 768 ? 36 : 34;
  const subtitleSize = width < 768 ? 27 : 25;
  const subtitleLineH = width < 768 ? 42 : 38;
  label(`${i < 4 ? 'PART 1' : 'PART 2'}   ${i + 1} / ${N_TESTS}`, L.m, L.m, { family: FONT.mono, size: 18, c: COLORS.accent, valign: TOP });
  const titleY = L.m + 74;
  const titleRows = wrapText(copy.title, width - L.m * 2, titleSize, 700);
  titleRows.forEach((line, k) => label(line, L.m, titleY + k * (titleSize + 8), { size: titleSize, weight: 700, valign: TOP }));
  let subtitleY = titleY + titleRows.length * (titleSize + 8) + 14;
  if (stage === 'PART2_EAR') {
    wrapText(t('ear.pitchHelp'), width - L.m * 2, 22, 500).forEach(line => {
      label(line, L.m, subtitleY, { size: 22, c: COLORS.ink, valign: TOP });
      subtitleY += 30;
    });
    subtitleY += 10;
  }

  // 음성 안내 자막
  const subtitleRows = wrapText(voiceLine(), width - L.m * 2, subtitleSize, 500);
  subtitleRows.forEach((s, k) => label(s, L.m, subtitleY + k * subtitleLineH, { size: subtitleSize, weight: 500, valign: TOP }));
  headerBottomY = subtitleY + subtitleRows.length * subtitleLineH;

  drawVoiceSlider();
}

/* 음성 안내 크기 슬라이더: 오른쪽 위. 음성을 끄면 없음 (차민휘 전달사항 11/06) */
function voiceSliderBox() {
  const L = calculateUILayout();
  const w = min(VOICE_SLIDER.width, width * 0.36);
  return { x0: width - L.m - w, x1: width - L.m, y: L.m + 24 };
}

// 12/01 원우리 작가 요청으로 숨김: 큐레이터 체험에서 손이 오른쪽 위까지 가서 헤맴. 안내 음량은 처음 값(VOICE_LEVEL_START)으로 고정
function voiceSliderShown() {
  return false;
}

function hitVoiceSlider(px, py) {
  if (!voiceSliderShown()) return false;
  const b = voiceSliderBox();
  return px > b.x0 - VOICE_SLIDER.hit && px < b.x1 + VOICE_SLIDER.hit && Math.abs(py - b.y) < VOICE_SLIDER.hit;
}

function voiceSliderLevelAt(px) {
  const b = voiceSliderBox();
  return (px - b.x0) / (b.x1 - b.x0);
}

function drawVoiceSlider() {
  if (!voiceSliderShown()) return;
  const b = voiceSliderBox();
  const x = lerp(b.x0, b.x1, window.GlobalState.voiceLevel);
  label(t('voice.volume'), b.x0, b.y - 18, { size: 18, weight: 700, valign: BOTTOM });
  const glyph = b.x0 - 22;
  stroke(...COLORS.line);
  strokeWeight(8);
  line(b.x0, b.y, b.x1, b.y);
  stroke(...COLORS.ink);
  line(b.x0, b.y, x, b.y);
  noStroke();
  fill(...COLORS.ink);
  circle(x, b.y, 32);
  fill(...COLORS.bg);
  circle(x, b.y, 8);
  fill(...COLORS.ink);
  // 확성기 표시
  rect(glyph - 7, b.y - 3, 5, 6);
  triangle(glyph - 4, b.y, glyph + 4, b.y - 7, glyph + 4, b.y + 7);
}
// ① 쓸기 안내 손 (12/08, 시안 B): 검지 하나 편 손을 흰 선으로 그리고, 손끝이 yTop ↔ yBot을 2.6초에 한 번 오감.
// 쓰는 동안 손끝에 빨간 점과 짧은 흰 자국, 끝에서 잠깐 멈춤. 손끝이 가까운 쪽 글자(큰 소리 / 작은 소리)가 더 밝음. 숫자는 Claude가 정함
const SWIPE_HAND = { cycleMs: 2600, scale: 0.55, below: 140 * 0.55, trail: [], waveAmp: 8, lines: null }; // below = 손끝에서 손 그림 아래 끝까지, waveAmp = 파형 1일 때 떨림(손 그림 단위)

// 손 윤곽(손끝 = 0,0, 아래로 손바닥)을 점으로 한 번만 만들어 둠: 편 검지·접은 세 손가락 마디·손바닥, 엄지 쪽, 손톱 끝.
// 점마다 법선(nx, ny)과 파형 자리(u, 0~1)를 붙여 drawSwipeHand가 그 방향으로 떨게 함
function swipeHandLines() {
  if (SWIPE_HAND.lines) return SWIPE_HAND.lines;
  const strokes = [
    [['M', -9, 62], ['L', -9, 9], ['A', 0, 9, 9, Math.PI, 2 * Math.PI], ['L', 9, 50],
     ['C', 10, 42, 26, 40, 28, 52], ['C', 30, 46, 42, 46, 43, 58], ['C', 45, 52, 55, 54, 55, 66],
     ['L', 55, 96], ['C', 55, 114, 46, 124, 34, 128], ['L', 34, 140]],
    [['M', -9, 62], ['C', -18, 56, -30, 60, -28, 72], ['C', -24, 86, -16, 96, -14, 110],
     ['C', -12, 120, -6, 126, -4, 128], ['L', -4, 140]],
    [['M', -6, 0.5], ['L', 6, 0.5]],
  ];
  const step = 3; // 점 간격(손 그림 단위)
  const lines = strokes.map(cmds => {
    const pts = [];
    let px = 0, py = 0;
    for (const c of cmds) {
      if (c[0] === 'M') { px = c[1]; py = c[2]; pts.push({ x: px, y: py }); continue; }
      let f;
      if (c[0] === 'L') { const [, x1, y1] = c, x0 = px, y0 = py; f = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]; px = x1; py = y1; }
      else if (c[0] === 'A') { const [, cx, cy, r, a0, a1] = c; f = t => [cx + r * Math.cos(a0 + (a1 - a0) * t), cy + r * Math.sin(a0 + (a1 - a0) * t)]; [px, py] = f(1); }
      else { const [, x1, y1, x2, y2, x3, y3] = c, x0 = px, y0 = py;
        f = t => { const m = 1 - t; return [m * m * m * x0 + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t * t * t * x3, m * m * m * y0 + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t * y3]; };
        px = x3; py = y3; }
      let len = 0, [lx, ly] = f(0);
      for (let i = 1; i <= 20; i++) { const [qx, qy] = f(i / 20); len += Math.hypot(qx - lx, qy - ly); lx = qx; ly = qy; }
      const n = Math.max(1, Math.ceil(len / step));
      for (let i = 1; i <= n; i++) { const [qx, qy] = f(i / n); pts.push({ x: qx, y: qy }); }
    }
    return pts;
  });
  const total = lines.reduce((a, pts) => a + pts.length, 0);
  let k = 0;
  for (const pts of lines) {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y, h = Math.hypot(dx, dy) || 1;
      pts[i].nx = -dy / h; pts[i].ny = dx / h;
      pts[i].u = k / total; pts[i].k = k * 0.7;
      k++;
    }
  }
  SWIPE_HAND.lines = lines;
  return lines;
}
function drawSwipeHand(x, yTop, yBot) {
  const p = (millis() % SWIPE_HAND.cycleMs) / SWIPE_HAND.cycleMs;
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  let y, moving = true;
  if (p < 0.08) { y = yBot; moving = false; }
  else if (p < 0.46) y = yBot + (yTop - yBot) * ease((p - 0.08) / 0.38);
  else if (p < 0.54) { y = yTop; moving = false; }
  else if (p < 0.92) y = yTop + (yBot - yTop) * ease((p - 0.54) / 0.38);
  else { y = yBot; moving = false; }
  const tr = SWIPE_HAND.trail;
  if (moving) { tr.push(y); if (tr.length > 10) tr.shift(); } else if (tr.length) tr.shift();
  const ctx = drawingContext, s = SWIPE_HAND.scale;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([3, 7]); // 손끝이 오가는 길
  ctx.strokeStyle = rgba(COLORS.ink, 0.16);
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x, yBot); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 1; i < tr.length; i++) { // 쓸린 자국
    ctx.strokeStyle = rgba(COLORS.ink, (i / tr.length) * 0.45);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, tr[i - 1]); ctx.lineTo(x, tr[i]); ctx.stroke();
  }
  // 12/08 (6차) 손 윤곽을 달팽이와 같은 오실로스코프 선으로: 지금 나는 소리 파형(waveAt)만큼 윤곽이 법선 방향으로 떨림 (시안 C, 사용자 선택)
  const lines = swipeHandLines();
  const ms = millis();
  const drawLines = () => {
    for (const pts of lines) {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const q = pts[i];
        const d = waveAt(q.u) * SWIPE_HAND.waveAmp + Math.sin(ms / 60 + q.k) * 0.9; // 손 그림 단위
        const px = x + (q.x + q.nx * d) * s, py = y + (q.y + q.ny * d) * s;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  };
  ctx.strokeStyle = rgba(COLORS.accent, 0.25); // 옅은 빨간 잔광
  ctx.lineWidth = 4;
  drawLines();
  ctx.strokeStyle = rgba(COLORS.ink, 0.95);
  ctx.lineWidth = 1.6;
  drawLines();
  ctx.restore();
  noStroke(); // 손끝이 닿은 점
  fill(...(moving ? COLORS.accent : COLORS.mute));
  circle(x, y, 7);
  const near = constrain((y - yTop) / (yBot - yTop), 0, 1); // 0 = 위(큰 소리), 1 = 아래(작은 소리)
  label(t('axis.loud'), x + 46, yTop, { size: 22, weight: 700, c: COLORS.accent, a: 120 + 135 * (1 - near) });
  label(t('axis.quiet'), x + 46, yBot, { size: 22, weight: 700, c: COLORS.accent, a: 120 + 135 * near });
}

/**
 * 조작 안내: 화살표와 아래쪽 안내 문구. Part 1은 누를 곳 위아래 화살표, Part 2는 껍질 옆 좌우 화살표와 바닥의 답 자리,
 * ④는 등 위 세 자리 표시
 */
function drawGuides(L) {
  const gs = window.GlobalState;
  const stage = gs.currentStage;
  const R0 = cur.R0;
  const bob = Math.sin(millis() / 360) * 6;
  const arrowA = 130 + Math.sin(millis() / 360) * 90;
  const hints = [];

  if (PART1_ADJUST[stage]) {
    if (!inputLocked() && stage === 'PART1_VOLUME') { // ①은 조절한 뒤에도 계속 보임 (12/03 원우리 작가 QC). ②③은 drawAdjustFeedback의 선 화살표 (12/02)
      // 12/08 작가 요청: 위아래 화살표를 보고 다들 두 손가락으로 오므렸다 폈다(핀치) 해서, 검지 하나 편 손이 위아래로 쓸어 보이는 그림으로 바꿈
      // (시안 B, 사용자 선택. 이모지 금지라 선으로 그림). 위 = 큰 소리, 아래 = 작은 소리 글자는 그대로 (11/12)
      // 손 그림(손끝 아래 약 77px)이 달팽이에 닿지 않게 실제 달팽이 윗선 위에 놓음. 달팽이가 커서(또는 자막이 길어서) 위에 자리가 없으면
      // 달팽이 오른쪽 빈자리로 옮김 (Claude가 정함)
      const pts = lastShape && lastShape.pts && lastShape.pts.length ? lastShape.pts : null;
      const snailTop = pts ? Math.min(...pts.map(q => q.y)) : cur.groundY - R0 * 1.9;
      const yBot = snailTop - SWIPE_HAND.below - 14;
      if (yBot - 62 - 12 >= headerBottomY + 8) drawSwipeHand(cur.cx, yBot - 62, yBot);
      else {
        const right = pts ? Math.max(...pts.map(q => q.x)) : cur.cx + R0 * 1.4;
        const top = Math.max(headerBottomY + 24, snailTop + 10);
        drawSwipeHand(Math.min(width - 190, right + 90), top, top + 62);
      }
    }
    hints.push(guideText(canConfirmAdjust() ? ADJUST_VOICE[stage].confirm : ADJUST_VOICE[stage].intro));
  } else if (stage === 'PART1_REGISTER') {
    const reg = gs.part1.register;
    // 등 위 세 자리: 점과 A/B/C. 고른 자리는 빨강
    getTouchTargets().spots.forEach((p, i) => {
      const on = reg.selectedCard === i;
      const playing = reg.playingCard === i;
      // 자막이 두 줄이면(영어) 글자가 자막과 겹쳐서, 자막 아래로 내림 (11/17)
      const y = Math.max(cur.groundY - R0 * 3.1, headerBottomY + 28);
      const lineEnd = cur.groundY - R0 * 1.9;
      if (y + 14 < lineEnd) {
        stroke(...(on || playing ? COLORS.accent : COLORS.line));
        strokeWeight(1);
        drawingContext.setLineDash([2, 5]);
        line(p.x, y + 14, p.x, lineEnd);
        drawingContext.setLineDash([]);
      }
      // 자동 재생 중에 누른 글자는 0.45초 동안 잠깐 밝게 (누른 건 알지만 아직 고르지 않음. 12/03 사용자 선택)
      const blink = reg.blockedTap && reg.blockedTap.i === i ? constrain(1 - (millis() - reg.blockedTap.at) / 450, 0, 1) : 0;
      label(registerLetters()[i], p.x, y, { family: FONT.mono, size: 32, weight: 700, c: on || playing ? COLORS.accent : COLORS.ink, a: reg.isAutoPlaying && !playing ? 110 + 145 * blink : 255, align: CENTER });
    });
    if (reg.isAutoPlaying) hints.push(t('hint.listening'));
    else {
      hints.push(memeText('m4-4'));
    }
  } else if (stage.startsWith('PART2_')) {
    const p2 = gs.part2;
    const sideStage = stage === 'PART2_EAR' || stage === 'PART2_PITCH';
    const progress = getPart2Progress();
    if (progress) label(progress, width - L.m, L.hintY - 130, { family: FONT.mono, size: 20, c: COLORS.mute, align: RIGHT });

    if (sideStage) {
      // 바닥의 답 자리 두 개: 왼쪽 · 오른쪽
      const sel = p2.phase === 'answer' || p2.phase === 'wait' ? rollSide(p2.roll) : null; // 손을 떼 답한 뒤에도 잠깐 고른 자리를 보여 줌
      const key = stage === 'PART2_EAR' ? 'ear' : 'pitch';
      ['L', 'R'].forEach((id) => {
        const x = L.cx + (id === 'L' ? -1 : 1) * crawlTravel(L, cur.R0);
        const on = sel === id;
        noStroke();
        fill(...(on ? COLORS.accent : COLORS.line));
        circle(x, cur.groundY, on ? 9 : 6);
        label(t(`${key}.${id}`), x, cur.groundY + 14, { size: 23, weight: on ? 700 : 400, c: on ? COLORS.ink : COLORS.mute, a: p2.phase === 'answer' ? 255 : 110, align: CENTER, valign: TOP });
      });
    }
    // 좌우 화살표: ⑥ 아직 덜 돌렸을 때 달팽이 양옆 (⑦⑧은 없앰, 사용자 지시)
    const arrows = stage === 'PART2_CENTER' && p2.phase === 'adjusting' && !canConfirmPart2();
    if (arrows) {
      const sx = cur.cx;
      const sy = cur.groundY - R0 * 1.2;
      const dx = R0 * 2.4;
      label('←', sx - dx - bob, sy, { family: FONT.mono, size: 90, c: COLORS.accent, a: arrowA, align: CENTER });
      label('→', sx + dx + bob, sy, { family: FONT.mono, size: 90, c: COLORS.accent, a: arrowA, align: CENTER });
    }
    // ⑤ 톡 했을 때 화면 가장자리가 잠깐 빨갛게
    if (stage === 'PART2_SENSITIVITY' && millis() - (p2.tapAt || -1e9) < 500) {
      const k = 1 - (millis() - p2.tapAt) / 500;
      noFill();
      stroke(COLORS.accent[0], COLORS.accent[1], COLORS.accent[2], 200 * k);
      strokeWeight(6);
      rect(3, 3, width - 6, height - 6);
    }

    if (stage === 'PART2_SENSITIVITY' && p2.phase === 'adjusting') hints.push(memeText(canConfirmPart2() ? 'm5-4' : 'm5-2'));
    else if (p2.phase === 'pressing') hints.push(voiceText('5-2'));
    else if (p2.phase === 'choice') {
      if (p2.note) hints.push(voiceText('5-8'));
      else {
        if (canConfirmPart2()) hints.push(voiceText('5-4'));
        if (canReplayPart2()) hints.push(voiceText('5-3'));
      }
    }
    else if (p2.phase === 'playing' || p2.phase === 'example') hints.push(t('hint.listening'));
    else if (p2.phase === 'adjusting') hints.push(memeText(canConfirmPart2() ? 'm6-3' : 'm6-2'));
    else if (p2.phase === 'answer') {
      if (stage === 'PART2_EAR') hints.push(memeText('m7-2'));
      else hints.push(memeText('m8-1'), memeText('m8-2'));
    }
  }
  // ⑧ 답: 두 줄(높으면 오른쪽 / 낮으면 왼쪽)을 같은 모양으로. 첫 줄만 밝으면 오른쪽 답을 부추김 (12/04 원우리 작가 QC, 방식은 Claude가 정함)
  const equal = stage === 'PART2_PITCH' && gs.part2.phase === 'answer';
  // 말하는 동안은 자막만. 잠긴 동안에는 듣는 중이라는 안내만
  drawHints(L, voiceBusy() || (inputLocked() && hints[0] !== t('hint.listening')) ? [] : hints, equal);
}

// 아래쪽 안내 문구 (첫 줄이 지금 할 일이라 밝게. equal이면 모든 줄을 첫 줄 모양으로)
function drawHints(L, hints, equal = false) {
  const hintSz0 = width < 768 ? 25 : 23, hintSz1 = width < 768 ? 23 : 21, hintLH = width < 768 ? 38 : 34;
  const rows = hints.flatMap((h, i) => wrapText(h, width - L.m * 2, i === 0 || equal ? hintSz0 : hintSz1, i === 0 || equal ? 500 : 400).map(text => ({ text, first: i === 0 || equal })));
  rows.forEach((row, i) => label(row.text, width / 2, L.hintY - (rows.length - 1 - i) * hintLH, {
    size: row.first ? hintSz0 : hintSz1, weight: row.first ? 500 : 400, c: row.first ? COLORS.ink : COLORS.mute, align: CENTER
  }));
}

// 꾹 누르는 동안 손끝 둘레에 빨간 고리가 차오름. 다 차면 확정 (main.js의 getHold())
function drawHoldRing() {
  const h = getHold();
  if (h && h.waiting) { // 아직 확정할 수 없을 때(안내 중, 덜 조절함) 누른 것은 알 수 있게 옅은 고리만 (12/03 원우리 작가 QC: ⑥ 꾹 눌러도 고리가 안 보임)
    const ctx = drawingContext;
    ctx.save();
    ctx.strokeStyle = rgba(COLORS.line, 0.35);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(h.x, h.y, HOLD_RING, 0, TWO_PI);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (!h || h.progress <= 0) return;
  const ctx = drawingContext;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = rgba(COLORS.line, 1);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(h.x, h.y, HOLD_RING, 0, TWO_PI);
  ctx.stroke();
  ctx.strokeStyle = rgba(COLORS.accent, 1);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(h.x, h.y, HOLD_RING, -HALF_PI, -HALF_PI + TWO_PI * h.progress);
  ctx.stroke();
  ctx.restore();
}


/* =====================================================================
 * 결과 화면: 분석(RESULT) · 세 소리 감상(MUSIC) · 보내기
 * ===================================================================== */

function gs() {
  return window.GlobalState;
}

function drawMusic(L) {
  const sp = sendProgress();
  if (sp >= 1) {
    // 기어 나간 뒤: QR·크레딧 화면(towerCard, DOM)이 덮음
    return;
  }
  const fadeOut = sp < 0 ? 1 : 1 - constrain(sp * 9, 0, 1); // 보내는 순간 0.5초 안에 버튼·글자를 지움: 포탈이 버튼 위에 겹쳐 열리지 않게 (11/15)
  const a = 255 * constrain((millis() - resultAt - RESULT_TEXT_DELAY * 0.5) / 700, 0, 1) * fadeOut;
  drawTextShade(L, a / 255);
  drawMusicText(L, a);
  // 아래 안내 글은 12/04부터 DOM 보내기 버튼 위 작은 글(setupMusicSend)

  // 곡 선택 버튼 + EQ 슬라이더
  drawResultControls(L, a);
}

// 달팽이 오른쪽에서 화면 오른쪽 끝(포탈이 열리는 쪽)까지 뻗는 화살표와 '청감 타워로 보내기' (모양·크기는 Claude가 정함).
// 미니멀하게(11/22 사용자 지시): 가는 빨간 선 하나 + 열린 화살촉. 점선·빛 효과 없이, 화살촉 쪽만 오른쪽으로 살짝 까딱임
let towerArrowAt = -1;
function drawTowerArrow(L, a) {
  if (towerArrowAt < 0) towerArrowAt = millis();
  const grow = constrain((millis() - towerArrowAt) / 900, 0, 1), ease = 1 - Math.pow(1 - grow, 3);
  const x0 = lastShape.cx + cur.R0 * 2.4, xEnd = width - L.m - 14, y = lastShape.cy;
  if (xEnd - x0 < 80) return;
  const nudge = grow < 1 ? 0 : (0.5 - 0.5 * Math.cos((millis() - towerArrowAt) / 520)) * 8; // 다 뻗은 뒤 0~8px 왔다 갔다
  const x1 = lerp(x0, xEnd, ease) + nudge;
  const ctx = drawingContext;
  ctx.save();
  ctx.strokeStyle = rgba(COLORS.accent, a / 255); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x1 - 16, y - 16); ctx.lineTo(x1, y); ctx.lineTo(x1 - 16, y + 16); ctx.stroke();
  ctx.restore();
  const text = t('music.towerArrow'), room = xEnd - x0;
  const size = min(30, 30 * room / max(1, textW(text, 30, 700)));
  label(text, (x0 + xEnd) / 2, y - 16, { size, weight: 700, c: COLORS.accent, a: a * ease, align: CENTER, valign: BOTTOM });
}

function drawResultControls(L, a) {
  const selected = tourState().index;
  const duration = tourTrackMs() / 1000, elapsed = tourElapsed();
  const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  const boxes = resultTrackBoxes(L);
  const lastBox = boxes[boxes.length - 1];
  const leftX = boxes[0].x, rightX = boxes[TRACK_GRID.cols - 1].x + boxes[TRACK_GRID.cols - 1].w;
  const progressY = lastBox.y + lastBox.h + 16;
  // 진행 표시: 작가 곡이면 '작가 곡 n / 3', 북서울 소리면 시간만 (12/03 사용자 선택. 자동 보내기가 작가 세 곡 기준)
  const req = TOUR_REQUIRED.indexOf(selected);
  const trackNo = req >= 0 ? `${t('music.artistTrack')} ${req + 1} / ${TOUR_REQUIRED.length}  ·  ` : '';
  const timeText = `${trackNo}${clock(elapsed)} / ${clock(duration)}`;
  label(timeText, leftX, progressY, { size: 15, family: FONT.mono, a, align: LEFT });
  const progressX = leftX + textW(timeText, 15, 400, FONT.mono) + 18, progressW = Math.max(1, rightX - progressX);
  push(); noStroke(); fill(...COLORS.line, a); rect(progressX, progressY - 1, progressW, 3);
  fill(...COLORS.accent, a); rect(progressX, progressY - 1, progressW * constrain(elapsed / Math.max(1, duration), 0, 1), 3); pop();

  resultTrackBoxes(L).forEach((b, i) => {
    const on = i === selected;
    push(); fill(0, a * 0.85); stroke(...(on ? COLORS.ink : COLORS.line), a); strokeWeight(on ? 3 : 2);
    rect(b.x, b.y, b.w, b.h, 4);
    if (on) { noStroke(); fill(...COLORS.accent, a); rect(b.x, b.y + b.h - 6, b.w, 6); }
    pop();
    // 작가 곡: 이름 아래 작게 곡 제목 (원우리 작가 지시 11/15). 북서울 소리는 한 줄
    const name = t(TOUR_PLACES[i].labelKey), title = TOUR_PLACES[i].titleKey ? t(TOUR_PLACES[i].titleKey) : '';
    const fit = (text, size, weight) => min(size, size * (b.w - 28) / textW(text, size, weight));
    label(name, b.cx, b.cy - (title ? 10 : 0), { size: fit(name, title ? 21 : 22, 700), weight: on ? 700 : 500, c: on ? COLORS.ink : COLORS.mute, a, align: CENTER });
    if (title) label(title, b.cx, b.cy + 14, { size: fit(title, 14, 500), weight: 500, c: on ? COLORS.ink : COLORS.mute, a: a * (on ? 0.9 : 0.75), align: CENTER });
  });
  const b = resultEqSliderBox(L), mix = gs().part1.eqMix;
  const x = lerp(b.x0, b.x1, mix);
  label(t('result.eqOrig'), b.x0, b.y - 45, { size: 24, weight: 700, a, c: mix < 0.5 ? COLORS.ink : COLORS.mute });
  label(t('result.eqMine'), b.x1, b.y - 45, { size: 24, weight: 700, a, align: RIGHT, c: mix >= 0.5 ? COLORS.ink : COLORS.mute });
  label('←  ' + t('result.compare') + '  →', (b.x0 + b.x1) / 2, b.y - 45, { size: 21, weight: 500, a, align: CENTER, c: COLORS.accent }); // 원우리 작가 지시 11/13
  push();
  fill(20, a); stroke(...COLORS.ink, a); strokeWeight(3); rect(b.x0, b.y - 20, b.x1 - b.x0, 40, 2);
  noStroke(); fill(...COLORS.accent, a * 0.7); rect(b.x0 + 3, b.y - 17, max(0, x - b.x0 - 3), 34);
  const handleX = constrain(x - 18, b.x0 - 3, b.x1 - 33);
  fill(...COLORS.ink, a); stroke(0, a); strokeWeight(3); rect(handleX, b.y - 34, 36, 68, 2);
  pop();
}

// 영상 위 글자가 읽히도록 위(이름·코드)와 아래(값·버튼)를 검정 그라데이션으로 가림
function drawTextShade(L, k) {
  const ctx = drawingContext;
  const topH = L.m + 210, botY = L.btn.y - 140;
  let g = ctx.createLinearGradient(0, 0, 0, topH);
  g.addColorStop(0, `rgba(0, 0, 0, ${0.85 * k})`);
  g.addColorStop(0.75, `rgba(0, 0, 0, ${0.7 * k})`);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, topH);
  g = ctx.createLinearGradient(0, botY - 60, 0, height);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(0.25, `rgba(0, 0, 0, ${0.8 * k})`);
  g.addColorStop(1, `rgba(0, 0, 0, ${0.92 * k})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, botY - 60, width, height - botY + 60);
}

function drawMusicText(L, a) {
  label(stageCopy('MUSIC').title, width / 2, L.m + 15, { size: 36, weight: 700, a, align: CENTER, valign: TOP });
  label(getFullEarCode(gs().userEQProfile, gs().psychoProfile), width / 2, L.m + 70, { family: FONT.mono, size: min(32, width * 0.045), a, align: CENTER, valign: TOP });
  const prompt = towerPromptOn(); // 음악을 다 들은 뒤: 청감타워 안내를 크게 (11/22 작가 지시. 자막도 같은 크기·색)
  if (!prompt) towerArrowAt = -1;
  const text = voiceBusy() ? voiceLine() : t(prompt ? 'music.towerPrompt' : 'music.preview');
  let sz = prompt ? min(30, height * 0.039) : 23, lines = wrapText(text, width - L.m * 2, sz, prompt ? 700 : 500);
  if (prompt && lines.length > text.split('\n').length) { sz = 25; lines = wrapText(text, width - L.m * 2, sz, 700); } // 정한 줄이 더 접히면 달팽이 껍질에 닿지 않게 조금 작게
  const lh = sz * 1.4;
  lines.forEach((line, i) => label(line, width / 2, L.m + 122 + i * lh, { size: sz, weight: prompt ? 700 : 400, c: prompt ? COLORS.accent : COLORS.ink, a, align: CENTER, valign: TOP }));
}

/**
 * 분석 화면 (원우리 작가 지시 11/12). 순서는 part1_audio.js의 runResultReveal()
 *   tease: 달팽이 위에 "자, 당신의 청감 코드는…!" 자막만
 *   code : 화면이 바뀌고 가운데에 코드만 크게
 *   list · ready: 코드가 위로 올라가 작아지고, 유형 제목 한 줄과 달팽이 아래로 항목이 하나씩 나타남
 */
function drawAnalysis(L) {
  const state = gs(), p1 = state.part1;
  const phase = p1.resultPhase || 'tease';
  const since = millis() - (p1.resultPhaseAt || 0);
  if (phase !== shownResultPhase) {
    if (phase === 'code') triggerConfirmFx(width / 2, height * 0.46); // 화면 전환: 고리 하나와 가는 가로선
    shownResultPhase = phase;
  }
  const said = voiceBusy() ? voiceLine() : '';
  if (phase === 'tease') {
    wrapText(said, width - L.m * 2, 38, 700).forEach((row, i) => label(row, width / 2, height * 0.22 + i * 52, { size: 38, weight: 700, align: CENTER }));
    return;
  }

  const code = getFullEarCode(state.userEQProfile, state.psychoProfile);
  const fit = (size) => min(size, (width - L.m * 2) / (code.length * 0.63));
  const up = phase === 'code' ? 0 : phase === 'list' ? constrain(since / ANALYSIS.riseMs, 0, 1) : 1; // ready로 넘어갈 때 다시 올라오지 않게 (11/15 수정)
  const k = up * up * (3 - 2 * up);
  const pop = phase === 'code' ? constrain(since / 220, 0, 1) : 1; // 처음 나올 때 살짝 크게 들어옴
  const codeSize = lerp(fit(96), fit(42), k) * (1.25 - 0.25 * pop);
  const codeY = lerp(height * 0.46, L.m + fit(42) / 2, k);
  label(code, width / 2, codeY, { family: FONT.mono, size: codeSize, c: COLORS.accent, a: 255 * pop, align: CENTER });
  if (phase === 'code') {
    label(said, width / 2, height * 0.46 - fit(96) * 0.95, { size: 30, weight: 700, a: 255 * pop, align: CENTER });
    return;
  }

  const data = getSnailAnalysis(state.userEQProfile, state.psychoProfile, state.userName);
  const shown = (delayMs) => phase === 'ready' ? 1 : constrain((since - delayMs) / ANALYSIS.fadeMs, 0, 1);
  const titleSize = height < 850 ? 24 : 28;
  const titleY = L.m + fit(42) + 14;
  label(data.title, width / 2, titleY, { size: titleSize, weight: 700, a: 255 * shown(ANALYSIS.riseMs * 0.6), align: CENTER, valign: TOP });
  // 동물 한 줄 소개 (11/22): 제목 바로 아래, 작게
  if (data.line) {
    const lineSize = height < 850 ? 16 : 18;
    wrapText(data.line, min(width - L.m * 2, 760), lineSize, 500).slice(0, 2).forEach((row, i) => label(row, width / 2, titleY + titleSize * 1.4 + i * lineSize * 1.45,
      { size: lineSize, weight: 500, c: COLORS.mute, a: 255 * shown(ANALYSIS.riseMs * 0.8), align: CENTER, valign: TOP }));
  }

  // 항목: 가운데에 놓은 덩어리 안에서 왼쪽 맞춤, 앞에 빨간 네모 점
  // 행동 한 줄 (11/22): 검사하는 동안의 시간·조작량으로 고른 한 줄. 이 화면에만 보이고 저장·전송하지 않음
  const behaviour = getBehaviourLine(getBehaviourStats());
  const actionTop = height - max(24, height * 0.05) - 70; // .analysis-next 위 경계
  let size = height < 850 ? 21 : 24, lineK = 1.6, itemGap = 4, startGap = 46, behavGap = 12;
  let bullet, maxW, items, totalH;
  const measure = () => {
    bullet = size * 1.1;
    maxW = min(width - L.m * 2, 980) - bullet;
    items = data.items.map((text) => wrapText(text, maxW, size, 500));
    const rows = items.reduce((s, r) => s + r.length, 0);
    totalH = rows * size * lineK + items.length * itemGap + (behaviour ? behavGap + size * 1.25 : 0);
  };
  measure();
  // 주소창이 보이는 높이(704) 등에서 긴 항목이 두 줄로 접히면 아래 버튼과 겹치지 않게 여백·글자만 살짝 조임 (12/06 UX)
  if (L.groundY + startGap + totalH > actionTop) {
    startGap = 32; lineK = 1.44; itemGap = 2; behavGap = 8; measure();
    while (size > 17 && L.groundY + startGap + totalH > actionTop) { size -= 1; measure(); }
  }
  const lineH = size * lineK;
  const blockW = Math.max(...items.flat().map((row) => textW(row, size, 500)));
  const x = width / 2 - (blockW + bullet) / 2;
  let y = L.groundY + startGap;
  items.forEach((rows, i) => {
    const a = shown(ANALYSIS.firstMs + i * ANALYSIS.stepMs);
    const dy = (1 - a) * 10;
    noStroke();
    fill(COLORS.accent[0], COLORS.accent[1], COLORS.accent[2], 255 * a);
    rect(x, y + dy + size * 0.38, size * 0.34, size * 0.34);
    rows.forEach((row) => { label(row, x + bullet, y + dy, { size, weight: 500, a: 255 * a, valign: TOP }); y += lineH; });
    y += itemGap;
  });
  if (behaviour) {
    const a = shown(ANALYSIS.firstMs + items.length * ANALYSIS.stepMs);
    label(behaviour.text, width / 2, y + behavGap + (1 - a) * 10, { size: size * 0.92, weight: 700, c: COLORS.accent, a: 255 * a, align: CENTER, valign: TOP });
  }
  // 이동 안내는 실제 클릭 가능한 DOM 텍스트로 표시.
  // ready에서는 '이제 음악을 들으러 가볼까요?' 자막을 아래에 그리지 않고 그 자리에 버튼이 바로 천천히 나타남 (12/07 (4차) 작가 QC:
  // 예전엔 자막이 버튼 자리에 떴다가 말이 끝나면 사라지고, 그 뒤에 버튼이 떠서 '먼저 보였다가 사라진' 것처럼 보였음)
  if (said && phase !== 'ready') drawHints(L, [said]);
}
