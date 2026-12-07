/**
 * 청각 다변기 (Sound Variator) - Part 2 검사 (ref/part2 (1).html 을 옮김)
 *
 * 검사 설계·소리·횟수·채점은 ref 그대로이고, 답하는 방식만 이 앱의 손짓(톡 · 쓸기 · 껍질 굴리기 · 달팽이 꾹)으로 바꿨습니다.
 * ⑤ 고역 예민도 : 8→20 kHz 슬라이더. 달팽이를 오른쪽으로 밀어 소리가 사라지는 지점에서 멈추고 달팽이 꾹으로 답 확정 (사용자 지시 11/09)
 *               x축이 음고: 왼쪽 = 8kHz, 오른쪽 = 20kHz. 연속 사인파가 현재 위치의 주파수로 울림 → maxFreqHz, twist
 * ⑥ 편한 자리  : 모노 비트 한 개(HRIR 68번 귀). 좌우로 쓸면 한 음원이 머리 둘레를 돎. 편한 자리에서 가운데면 달팽이 꾹 (2번) → centerDeg, centerImage
 * ⑦ 우세 귀     : 옥타브 착청(Deutsch 1974). 높은 음이 들린 쪽으로 달팽이를 기어가게 하고 손을 떼면 바로 답 (3번) → dominantEar
 * ⑧ 바탕음·배음 : 바탕음 없는 복합음 두 개. 올라감 = 오른쪽, 내려감 = 왼쪽으로 달팽이를 보내고 손을 떼면 바로 답 (5번) → pitchMode
 *   ⑦⑧은 껍질이 아니라 달팽이가 직접 몸을 돌려 기어감 (사용자 지시 11/03). roll = 달팽이 자리
 *
 * 시행 횟수는 ref보다 줄였음(사용자 지시 11/02, 25번 → 12번쯤): ⑥ 3→2, ⑦ 6→3, ⑧ 연습 2+12 → 듣기만 하는 예시 + 6.
 * ⑧에서 남길 쌍(2·6·7번, 바탕음 프로필 a·b·c 하나씩)은 Claude가 고름
 *
 * 음악처럼 (사용자 지시 11/02 "적극적으로 음악 소리 바꿔도 됨" → 측정은 살리는 쪽을 고름). 박자는 120 BPM(P2_GROOVE):
 *   ⑦ 0.25초 음 · ⑧ 0.5초 음과 0.25초 쉼이 원래 120 BPM의 8분·4분음표라 측정 소리 길이는 그대로
 *   ⑤ 삐 간격만 0.3초 → 0.25초(8분음표). 뒤의 쿵쿵 비트는 뺌 (사용자 지시 11/06)
 *   ⑥ 말소리 대신 Part 1 비트를 120 BPM으로 그려서 머리 둘레로 돌림 (못 그리면 말소리로)
 *   ⑦ 밑에 4분음표 킥 (두 귀에 똑같이, 400/800 Hz와 떨어져 있음)
 *   ⑧ 앞에 하이햇 카운트인 (7 kHz 위라 배음과 안 겹침). 킥은 빠진 바탕음을 채울 수 있어 넣지 않음
 *   킥 · 하이햇 크기(P2_GROOVE의 dB)는 Claude가 정한 임시값
 *
 * 검사 신호는 P2_CAL(헤드폰별 실측) 기준의 상대 크기로 만들고, part2Bus에서 고정 크기 P2_FIXED_GAIN을 곱합니다(12/07부터 ① 볼륨 무관. ⑤ 고역은 p2FixedOut). 달팽이 파형이 움직이도록 FFT 분석기에도 곁가지로 잇습니다.
 * ref와 다른 점: [모르겠어요]·[못 찾겠어요] 답은 모두 없앰(사용자 지시 11/02).
 * 음성 안내(voice.js)는 지시문 순서대로. 검사 소리 앞 안내는 끊지 않고, 끝난 뒤 1초 뒤에 소리를 냄.
 * ⑦⑧은 안내 사이에 듣기만 하는 예시를 한 번 들려줌. ⑧의 답하는 연습은 이것으로 바뀜 (사용자 선택 11/05)
 * ⑤에서 삐 소리가 높아지는 동안 달팽이 선이 점점 더 꼬이고, 톡 하는 순간의 꼬임이 남음(사용자 지시, visuals.js helix)
 */

// 0 dBFS 사인파가 헤드폰에서 몇 dB SPL인가. 12/01 윤희언 님 EARS 실측(헤드폰 4대, 노캔 끔, 아이패드 볼륨 최대,
// 앱 믹서의 Part 2 +10 dB 포함). mid = 250 Hz–4 kHz(⑥⑦⑧), high = 8–18 kHz(⑤). 12/05 반영(예전 임시값 90은 약 30 dB 작았음)
// eqOff = 평탄화 EQ 없음, eqOn = 작가가 준 'EQ 켤 때' 값(preGain 포함). 앱은 preGain을 걸지 않으므로(headphoneEQ.js) eqOn − preGain을 씀.
// 헤드폰 번호는 주소 ?hp=1~4(없으면 1), EQ는 기본 켜짐·?eq=0이면 끔(12/05 사용자 선택). 헤드폰 번호 해석은 headphoneEQ.js 하나로.
const P2_CAL_BY_HP = {
  1: { eqOff: { mid: 119.3, high: 116.5 }, eqOn: { mid: 105.1, high: 104.5 } },
  2: { eqOff: { mid: 121.8, high: 120.3 }, eqOn: { mid: 108.0, high: 107.4 } },
  3: { eqOff: { mid: 121.0, high: 119.2 }, eqOn: { mid: 107.6, high: 107.2 } },
  4: { eqOff: { mid: 121.6, high: 121.1 }, eqOn: { mid: 108.1, high: 109.2 } }
};
const HP_NO = window.HeadphoneEQ?.hp || 1;
const P2_CAL_SET = window.HeadphoneEQ?.on
  ? { mid: P2_CAL_BY_HP[HP_NO].eqOn.mid - HeadphoneEQ.preGainDb, high: P2_CAL_BY_HP[HP_NO].eqOn.high - HeadphoneEQ.preGainDb }
  : P2_CAL_BY_HP[HP_NO].eqOff;
const P2_CAL = P2_CAL_SET.mid;
const P2_CAL_HIGH = P2_CAL_SET.high;
// ⑤ 헤드폰이 15 kHz 위에서 처지는 만큼 올림(dB). 같은 측정 곡선(좌우 파워 평균, 1/6 옥타브)이 8–18 kHz 평균보다 낮은 만큼, 최대 +12.
// [Hz, dB] 1/24 옥타브 간격, 사이는 로그 주파수로 직선. 15 kHz 아래는 0 (평탄화 EQ가 맡을 자리, 지금은 EQ 없음). 계산은 Claude
const HP_HIGH_BOOST = {
  1: [[15000, 0], [15440, 0.4], [15892, 0.8], [16358, 1.5], [16837, 1.9], [17330, 3.0], [17838, 4.5], [18361, 5.4], [18899, 6.5], [19453, 8.2], [20023, 10.7]],
  2: [[15000, 0], [15440, 0], [15892, 0], [16358, 0], [16837, 0.6], [17330, 1.8], [17838, 3.9], [18361, 5.4], [18899, 6.6], [19453, 8.2], [20023, 10.6]],
  3: [[15000, 0], [15440, 0], [15892, 0], [16358, 0], [16837, 0.7], [17330, 2.2], [17838, 3.9], [18361, 4.8], [18899, 5.5], [19453, 6.8], [20023, 8.8]],
  4: [[15000, 0], [15440, 0], [15892, 0], [16358, 0], [16837, 0], [17330, 1.4], [17838, 2.4], [18361, 2.9], [18899, 3.7], [19453, 5.1], [20023, 7.6]]
};
const CENTER_TEST_SPL = 60;       // ⑥ 음원 크기 (dB SPL, P2_CAL 기준). 고정 크기 P2_FIXED_GAIN의 기준이기도 함
const P2_TIMING = { leadMs: 1000, gapMs: 600 }; // leadMs: 안내가 끝나고 검사 소리까지 (지시문: 1초 뒤)
const PART2_ROLL_SPAN = 2.4;       // 화면 너비만큼 굴렸을 때 바뀌는 양 (-1 ~ 1 전체가 2)
const PART2_SNAP = 0.85;          // 손을 떼면 껍질이 자리 잡는 곳 (왼쪽 -, 오른쪽 +)
const PART2_SIDE_THRESHOLD = 0.6; // 이보다 덜 굴리면 아직 고르지 않은 것 (화면 폭의 25%. 12/03 사용자 선택: 0.3(약 12%)은 툭 밀어도 답이 됐음)
const PART2_MOVE_THRESHOLD = 0.25; // 이만큼은 굴려야 확정 가능
const CENTER_DEG_PER_WIDTH = 300;  // ⑥ 화면 너비만큼 쓸면 머리 둘레를 이만큼 돎
const CENTER_SIDE_DEG = 5;         // ⑥ 치우침이 이 안이면 코드에서 C(가운데)

const P2_GROOVE = { bpm: 120, earKickSpl: 54, hatSpl: 44, countIn: 4 };
const P2_BEAT_SEC = 60 / P2_GROOVE.bpm;

let part2Bus = null;
let part2Voices = [];      // 지금 울리는 소리 (단계를 넘기면 모두 끔)
let part2Ctrl = null;      // ⑥ 머리 둘레 소리 장치
let part2Timer = null;

function part2State() {
  return window.GlobalState.part2;
}

function p2Ctx() {
  return getAudioContext();
}

// ⑥⑦⑧은 ① 크기와 상관없이 고정 크기 (12/07 사용자 선택 '고정, 비트와 비슷하게').
// P2_CAL(아이패드 볼륨 최대 기준 실측)만 쓰면 ⑥⑦⑧이 같은 ①에서 ①②③ 비트보다 약 35 dB 작아(12/05에 약 27 dB 줄었음) 현장 볼륨에서 잘 안 들렸음.
// ⑥(60 dB SPL로 맞춘 비트)이 ①②③ 비트를 ① 시작값 가운데(−20 dB)로 틀 때와 같은 K-가중 크기가 되게 한 번에 올림.
// 세 검사 사이 크기 비율(작가 SPL 값)은 그대로. 비트는 LOUD_TARGET(−26 dB) × ①, program 버스 0 dB, part2 버스 +4 dB, ⑥은 채널당 SPL−P2_CAL−3 dB
const P2_MATCH_VOLUME_DB = TEST_FIXED_DB; // ②~⑧ 검사 고정 크기 (part1_audio.js)
const P2_FIXED_GAIN = Math.pow(10, ((20 * Math.log10(LOUD_TARGET) + P2_MATCH_VOLUME_DB - AudioMix.settings.part2Db + AudioMix.settings.programDb)
  - (CENTER_TEST_SPL - P2_CAL - 3)) / 20);
function p2Out() {
  if (!part2Bus) {
    const ctx = p2Ctx();
    part2Bus = ctx.createGain();
    part2Bus.connect(AudioMix.bus('part2'));
    const fft = window.GlobalState.audioNodes.fft;
    if (fft && fft.analyser) part2Bus.connect(fft.analyser);
  }
  part2Bus.gain.value = P2_FIXED_GAIN;
  return part2Bus;
}

/* =====================================================================
 * 공통 도구
 * ===================================================================== */

const p2Clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const splToAmp = (spl) => Math.pow(10, (spl - P2_CAL) / 20);
const round1 = (x) => Math.round(x * 10) / 10;
const wrap180 = (a) => ((a + 180) % 360 + 360) % 360 - 180;

// 올림 코사인 페이드 (0..1), i 번째 표본, 길이 n 의 처음·끝 r 표본
function fadeAt(i, n, r) {
  if (r <= 0) return 1;
  if (i < r) return 0.5 - 0.5 * Math.cos(Math.PI * i / r);
  if (i >= n - r) return 0.5 - 0.5 * Math.cos(Math.PI * (n - i) / r);
  return 1;
}

function p2Shuffle(a, rand) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 버퍼 재생. 핸들의 startTime(오디오 시각)으로 누른 때를 잼
function p2Play(buffer) {
  const ctx = p2Ctx();
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const g = ctx.createGain();
  src.connect(g);
  g.connect(p2Out());
  const t0 = ctx.currentTime + 0.03;
  src.start(t0);
  part2LastPlay = { t0, stage: window.GlobalState.currentStage, rate: 1, src };
  const v = { src, g, startTime: t0, ended: false, onEnd: null };
  src.onended = () => {
    v.ended = true;
    part2Voices = part2Voices.filter((x) => x !== v);
    if (v.onEnd) v.onEnd();
  };
  v.stop = (fade = 0.05) => {
    v.onEnd = null;
    const now = ctx.currentTime;
    try {
      g.gain.setValueAtTime(1, now);
      g.gain.linearRampToValueAtTime(0, now + fade);
      src.stop(now + fade + 0.01);
    } catch (e) { /* 이미 멈춤 */ }
  };
  part2Voices.push(v);
  return v;
}

// 버퍼(두 채널 모두)의 at 표본부터 킥 하나를 더함. Part 1 비트의 킥과 같은 모양 (140 → 45 Hz, 0.42초)
function p2AddKick(buf, at, spl) {
  const sr = buf.sampleRate, n = Math.min(Math.round(0.45 * sr), buf.length - at);
  if (n <= 0) return;
  const amp = splToAmp(spl) * Math.SQRT2, L = buf.getChannelData(0), R = buf.getChannelData(1);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = t < 0.12 ? 140 * Math.pow(45 / 140, t / 0.12) : 45;
    ph += 2 * Math.PI * f / sr;
    const env = t < 0.004 ? t / 0.004 : Math.exp(Math.log(1e-4) * (t - 0.004) / 0.42);
    const v = amp * env * Math.sin(ph);
    L[at + i] += v;
    R[at + i] += v;
  }
}

// 닫힌 하이햇 하나 (잡음 → 7 kHz 하이패스, 0.045초)
function p2AddHat(buf, at, spl) {
  const sr = buf.sampleRate, n = Math.min(Math.round(0.06 * sr), buf.length - at);
  if (n <= 0) return;
  const w = 2 * Math.PI * 7000 / sr, al = Math.sin(w) / Math.SQRT2, c = Math.cos(w), a0 = 1 + al;
  const b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, b2 = b0, a1 = -2 * c / a0, a2 = (1 - al) / a0;
  const amp = splToAmp(spl) * 2, L = buf.getChannelData(0), R = buf.getChannelData(1);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 2 - 1, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const t = i / sr, env = t < 0.002 ? t / 0.002 : Math.exp(Math.log(1e-4) * (t - 0.002) / 0.045);
    L[at + i] += amp * env * y;
    R[at + i] += amp * env * y;
  }
}

/* =====================================================================
 * ⑤ 고역 예민도 (ref js/tests/sensitivity.js)
 * 지금 방식: 이어지는 사인파 하나를 달팽이를 밀어 8 → 20 kHz(로그)로 올리고, 안 들리게 되는 곳에서 멈춤.
 * 크기는 높이와 상관없이 67 dB SPL(명목, 12/07에 65 → 67)이 기준(예전 ref의 '60 → 15 dB로 작아짐' 방식은 쓰지 않음, 12/05 희언 님 요청으로 주석 고침).
 * 그 위에 sensShapeDb: 등청감 곡선으로 귀에 날카로운 높이를 누르고(①) 높을수록 조금 올리고(②) 헤드폰이 15 kHz 위에서 처지는 만큼 메움.
 * ① 관람객 볼륨을 따르지 않음(12/05 희언 님 요청·사용자 선택: 따르면 안 들리는 지점이 볼륨을 따라감). 블루투스 벽(20.3 kHz)이 범위 밖이라 한계 앞 깎기는 없음.
 * ===================================================================== */

// 슬라이더 방식: 왼쪽(8kHz) → 오른쪽(20kHz) 사인파. 달팽이를 오른쪽으로 밀어 사라지는 지점에서 손을 뗌
const SENS = { f0: 8000, f1: 20000, spl: 67 }; // 12/07 사용자 지시: 65 → 67 dB SPL (+2 dB)
const sensFreqAt = (u) => SENS.f0 * Math.pow(SENS.f1 / SENS.f0, u);

// 슬라이더 고역 한계 로직: 1회 조절, 최종 u 위치를 기록
function sensSliderLogic() {
  let finalU = null;
  return {
    next() { return finalU === null ? { index: 1, total: 1 } : null; },
    setAnswer(u) { finalU = u; },
    result() {
      if (finalU === null) return { valid: false };
      return {
        valid: true, u: finalU,
        hz: Math.round(sensFreqAt(finalU)),
        sensitivity: Math.round(finalU * 100)
      };
    },
    progress() { return ''; }
  };
}

// 12/05 희언 님 '5번 고역 비교' 시안의 ①② 곡선(기본값 그대로). ① 누르기 점 [u, dB], u 0 = 8 kHz, 1 = 20 kHz, 사이는 PCHIP(넘침 없는 3차)
const SENS_PRESS = [[0, -1], [0.1, -7], [0.24, -10], [0.36, -8], [0.5, -3], [0.62, 0], [1, 0]];
const SENS_TILT = { fromHz: 12000, toHz: 20000, db: 4 }; // ② 12 kHz부터 20 kHz까지 로그 직선으로 +4 dB (시안의 '한계까지'를 검사 끝 20 kHz로, Claude가 정함)
const SENS_FADE_SEC = 0.03; // 켤 때·끝낼 때 딸깍 없이 (시안 30 ms)
function sensPressDb(u) {
  const P = SENS_PRESS, n = P.length, x = P.map((p) => p[0]), y = P.map((p) => p[1]);
  if (u <= x[0]) return y[0];
  if (u >= x[n - 1]) return y[n - 1];
  const h = [], d = [];
  for (let i = 0; i < n - 1; i++) { h.push(x[i + 1] - x[i]); d.push((y[i + 1] - y[i]) / h[i]); }
  const m = new Array(n).fill(0);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  let i = 0; while (u > x[i + 1]) i++;
  const t = (u - x[i]) / h[i], t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h[i] * m[i + 1];
}
function sensTiltDb(f) {
  if (f <= SENS_TILT.fromHz) return 0;
  return SENS_TILT.db * Math.min(1, Math.log(f / SENS_TILT.fromHz) / Math.log(SENS_TILT.toHz / SENS_TILT.fromHz));
}
function hpBoostDb(f) {
  const pts = HP_HIGH_BOOST[HP_NO];
  if (f <= pts[0][0]) return 0;
  for (let i = 1; i < pts.length; i++) {
    if (f <= pts[i][0]) {
      const t = Math.log(f / pts[i - 1][0]) / Math.log(pts[i][0] / pts[i - 1][0]);
      return pts[i - 1][1] + t * (pts[i][1] - pts[i - 1][1]);
    }
  }
  return pts[pts.length - 1][1];
}
const sensUAt = (f) => Math.log(f / SENS.f0) / Math.log(SENS.f1 / SENS.f0);
function sensShapeDb(f) {
  return sensPressDb(sensUAt(f)) + sensTiltDb(f) + hpBoostDb(f);
}
const sensAmp = (f) => Math.pow(10, (SENS.spl + sensShapeDb(f) - P2_CAL_HIGH) / 20);

// 화면(달팽이 선·더듬이 고리)용: 예전 임시값 P2_CAL 90 때와 같은 크기로 보이게 곱할 값. ⑤는 ① 볼륨을 안 곱하게 됐으니 그것도 되돌림
// ⑥⑦⑧도 12/07부터 고정 크기(P2_FIXED_GAIN)라, 화면은 예전처럼 '재생 크기를 곱한 크기'로 보이게 되돌림(달팽이 흔들림 크기는 그대로).
// 화면(waveAt)이 재생 크기 programVolume()으로 나누므로 같은 값을 곱함 (12/07 (2차)부터 검사 중엔 고정 −20 dB)
function part2VisualGain(stage) {
  if (stage === 'PART2_SENSITIVITY') return Math.pow(10, (P2_CAL_HIGH - 90) / 20) * programVolume();
  return Math.pow(10, (P2_CAL - 90) / 20) * programVolume() / P2_FIXED_GAIN;
}

// ⑤만 ① 관람객 볼륨을 곱하지 않는 출구 (part2 믹스 버스와 달팽이 파형 분석기로)
let part2FixedBus = null;
function p2FixedOut() {
  if (!part2FixedBus) {
    part2FixedBus = p2Ctx().createGain();
    part2FixedBus.connect(AudioMix.bus('part2'));
    const fft = window.GlobalState.audioNodes.fft;
    if (fft && fft.analyser) part2FixedBus.connect(fft.analyser);
  }
  return part2FixedBus;
}

// 연속 사인파 오실레이터 (슬라이더 움직임에 따라 주파수·크기 실시간 변경)
let sensOsc = null;

function sensToneStart(freqHz) {
  sensToneStop();
  const ctx = p2Ctx();
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freqHz;
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(sensAmp(freqHz), t + SENS_FADE_SEC);
  osc.connect(g);
  g.connect(p2FixedOut());
  osc.start();
  sensOsc = { osc, g };
}

function sensToneSetFreq(freqHz) {
  if (!sensOsc) return;
  const t = p2Ctx().currentTime;
  sensOsc.osc.frequency.setTargetAtTime(freqHz, t, 0.015);
  sensOsc.g.gain.setTargetAtTime(sensAmp(freqHz), t, 0.015);
}

// 끝낼 때 30 ms 페이드 뒤 정리 (예전에는 페이드를 걸고 곧바로 끊어 딸깍 소리가 났음, 희언 님 시안의 '기존' 지적)
function sensToneStop() {
  if (!sensOsc) return;
  const { osc, g } = sensOsc;
  sensOsc = null;
  try {
    const t = p2Ctx().currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + SENS_FADE_SEC);
    osc.stop(t + SENS_FADE_SEC + 0.02);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch (e) {} };
  } catch (e) {}
}

/* =====================================================================
 * ⑥ 중앙 (ref js/tests/center.js)
 * 전체 비트를 모노 음원 하나로 만들고, 68번 귀 HRIR로 그 음원 한 개를 머리 둘레에 배치합니다.
 * 가운데를 맞추라고 하지 않고 **가장 편하게 들리는 자리**를 찾게 함 (사용자 지시 11/12). 정답이 없는 선택.
 * 결과 = 고른 자리에서 음원이 들리는 좌우 치우침(°, + 오른쪽). 앞뒤는 묻지 않음. 시작은 음원이 좌우로 45–90° 치우친 곳.
 * 달팽이는 돌지 않고 껍질만 끈 만큼 제자리에서 돎 (2.5D 회전은 넣었다가 사용자 지시로 뺌).
 * ===================================================================== */

const CENTER_TEST = {
  trials: 2, minValid: 2, minMoveDeg: 3, spl: CENTER_TEST_SPL,
  hrirFile: 'media/part2/ear068.f32', voiceFile: 'media/part2/voice.wav',
  nDir: 36, taps: 256, irRate: 48000, rampSec: 0.02, fadeInSec: 1.0
};
let centerAssets = null; // Promise → { irs, voice: mono AudioBuffer, gain }

function centerLogic() {
  const finals = [];
  let i = 0;
  return {
    next() {
      if (i >= CENTER_TEST.trials) return null;
      i++;
      const side = Math.random() < 0.5 ? -1 : 1, lat = 45 + Math.random() * 45;
      const off = wrap180(Math.random() < 0.5 ? side * lat : side * (180 - lat));
      return { index: i, total: CENTER_TEST.trials, off };
    },
    answer(tr, key, st) {
      const rad = st.angle * Math.PI / 180;
      const lat = Math.round(Math.asin(Math.sin(rad)) * 1800 / Math.PI) / 10; // 앞이든 뒤든 가운데 = 0, + 오른쪽
      finals.push({ off: round1(tr.off), angle: round1(st.angle), lat, moved: round1(st.moved), ms: st.ms, ok: true });
      return null;
    },
    result() {
      const ok = finals.filter((f) => f.ok);
      const base = { trials: finals, validN: ok.length };
      if (ok.length < CENTER_TEST.minValid) return { ...base, valid: false, code: 'Rx' };
      const deg = round1(ok.reduce((s, f) => s + f.lat, 0) / ok.length);
      return { ...base, valid: true, deg, code: `R${Math.round(deg)}` };
    },
    soFar() { return finals.length ? finals.reduce((s, f) => s + f.lat, 0) / finals.length : null; },
    progress() { return `${Math.min(i, CENTER_TEST.trials)} / ${CENTER_TEST.trials}`; }
  };
}

// 36방향 HRIR 쌍 (왼귀 = H[k], 오른귀 = H[−k]). 방향 k 의 각도 = −10k (+ 오른쪽). 한 번만 읽음
function prepareCenter() {
  if (centerAssets) return centerAssets;
  const ctx = p2Ctx();
  centerAssets = (async () => {
    const raw = new Float32Array(await (await fetch(CENTER_TEST.hrirFile)).arrayBuffer());
    const n = Math.round(CENTER_TEST.taps * ctx.sampleRate / CENTER_TEST.irRate);
    const tap = (k) => {
      const src = raw.subarray(k * CENTER_TEST.taps, (k + 1) * CENTER_TEST.taps);
      if (n === CENTER_TEST.taps) return src;
      const out = new Float32Array(n), r = CENTER_TEST.taps / n;
      for (let i = 0; i < n; i++) { const x = i * r, j = Math.floor(x), f = x - j; out[i] = (src[j] || 0) * (1 - f) + (src[j + 1] || 0) * f; }
      return out;
    };
    const irs = [];
    for (let k = 0; k < CENTER_TEST.nDir; k++) {
      const b = ctx.createBuffer(2, n, ctx.sampleRate);
      b.getChannelData(0).set(tap(k));
      b.getChannelData(1).set(tap((CENTER_TEST.nDir - k) % CENTER_TEST.nDir));
      irs.push(b);
    }
    let voice;
    try {
      voice = await renderBeatLoop(P2_GROOVE.bpm, 'FULL', 1);
    } catch (e) {
      const ab = await (await fetch(CENTER_TEST.voiceFile)).arrayBuffer();
      const decoded = await new Promise((resolve, reject) => {
        const pending = ctx.decodeAudioData(ab, resolve, reject);
        if (pending && pending.then) pending.then(resolve, reject);
      });
      voice = ctx.createBuffer(1, decoded.length, decoded.sampleRate);
      const mono = voice.getChannelData(0);
      for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
        const data = decoded.getChannelData(channel);
        for (let i = 0; i < mono.length; i++) mono[i] += data[i] / decoded.numberOfChannels;
      }
    }
    // Calibrate the actual filtered beat. IR energy alone assumes white noise rather
    // than the spectrum of this band-limited source. One gain for all angles
    // preserves the HRIR's left/right balance, phase and directional level differences.
    const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const reference = new Off(2, voice.length + n, ctx.sampleRate);
    const src = reference.createBufferSource(), conv = reference.createConvolver();
    src.buffer = voice; conv.normalize = false; conv.buffer = irs[0];
    src.connect(conv); conv.connect(reference.destination); src.start(0);
    const rendered = await reference.startRendering();
    const measured = measureLoudness(bufferChannels(rendered), rendered.sampleRate);
    const gain = splToAmp(CENTER_TEST.spl) / Math.SQRT2 / measured.kRms;
    return { irs, voice, gain };
  })();
  centerAssets.catch(() => { centerAssets = null; }); // 실패하면 다음에 다시 읽음
  return centerAssets;
}

// 음원 하나를 각도 a 에 놓는 장치 (ref와 같음: 두 칸의 컨볼버를 섞고, 램프를 취소하지 않아 돌릴 때 지지직이 없음)
function centerPlacer(ctx, bus, A, buf, startAngle) {
  const N = CENTER_TEST.nDir;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const level = ctx.createGain();
  level.gain.value = 0;
  src.connect(level);
  const slots = [0, 1].map(() => { const g = ctx.createGain(); g.gain.value = 0; level.connect(g); return { g, conv: null, dir: -1, wt: 0 }; });
  function setConv(slot, dir) {
    const c = ctx.createConvolver();
    c.normalize = false;
    c.buffer = A.irs[dir];
    const old = slot.conv;
    if (old) { try { slot.g.disconnect(old); } catch (e) { /* 이미 끊김 */ } }
    slot.g.connect(c);
    c.connect(bus);
    slot.conv = c;
    slot.dir = dir;
    if (old) setTimeout(() => { try { old.disconnect(); } catch (e) { /* 이미 끊김 */ } }, 50);
  }
  const kOf = (a) => ((-a / 10) % N + N) % N;
  const slotOf = (dir) => slots[dir % 2];
  let angle = startAngle, stopped = false, timer = null;
  const k0 = kOf(angle);
  let cell = Math.floor(k0) % N, frac = k0 - Math.floor(k0);
  let endAt = 0;
  setConv(slotOf(cell), cell);
  setConv(slotOf((cell + 1) % N), (cell + 1) % N);
  slotOf(cell).wt = 1 - frac;
  slotOf((cell + 1) % N).wt = frac;
  slots.forEach((s) => { s.g.gain.value = s.wt; });
  function later(sec) { timer = setTimeout(pump, Math.max(1, sec * 1000 + 1)); }
  function pump() {
    timer = null;
    if (stopped) return;
    const now = ctx.currentTime;
    if (now < endAt) return later(endAt - now);
    const d = ((kOf(angle) - (cell + frac)) % N + N * 1.5) % N - N / 2;
    if (Math.abs(d) < 1e-9) return;
    if (d > 0 && frac >= 1 - 1e-9) {
      const nd = (cell + 2) % N;
      setConv(slotOf(nd), nd);
      cell = (cell + 1) % N; frac = 0;
      return pump();
    }
    if (d < 0 && frac <= 1e-9) {
      const nd = (cell - 1 + N) % N;
      setConv(slotOf(nd), nd);
      cell = nd; frac = 1;
      return pump();
    }
    frac = Math.min(1, Math.max(0, frac + d));
    const tS = now, tE = tS + CENTER_TEST.rampSec;
    [[slotOf(cell), 1 - frac], [slotOf((cell + 1) % N), frac]].forEach(([s, v]) => {
      s.g.gain.setValueAtTime(s.wt, tS);
      s.g.gain.linearRampToValueAtTime(v, tE);
      s.wt = v;
    });
    endAt = tE;
    later(CENTER_TEST.rampSec);
  }
  return {
    src, level,
    setAngle(a) { angle = a; if (!timer && !stopped) pump(); },
    stop() {
      stopped = true;
      if (timer) { clearTimeout(timer); timer = null; }
      setTimeout(() => { slots.forEach((s) => { try { s.g.disconnect(); if (s.conv) s.conv.disconnect(); } catch (e) { /* 무시 */ } }); }, 150);
    }
  };
}

// 모노 음원 하나의 방위만 회전합니다.
function startCenter(tr, A) {
  const ctx = p2Ctx(), bus = p2Out();
  let angle = tr.off, moved = 0, stopped = false;
  const t0 = performance.now();
  const tF = ctx.currentTime + 0.03;
  const placer = centerPlacer(ctx, bus, A, A.voice, angle);
  placer.level.gain.setValueAtTime(0, tF);
  placer.level.gain.linearRampToValueAtTime(A.gain, tF + CENTER_TEST.fadeInSec);
  placer.src.start(tF);
  return {
    turn(deltaDeg) {
      if (!deltaDeg || stopped) return;
      const next = wrap180(angle + deltaDeg);
      moved += Math.abs(wrap180(next - angle));
      angle = next;
      placer.setAngle(angle);
    },
    state() { return { angle, moved, ms: Math.round(performance.now() - t0) }; },
    alive() { return !stopped; },
    stop() {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      const fade = Math.min(1, Math.max(0, (now - tF) / CENTER_TEST.fadeInSec));
      placer.level.gain.cancelScheduledValues(now);
      placer.level.gain.setValueAtTime(A.gain * fade, now);
      placer.level.gain.linearRampToValueAtTime(0, now + 0.05);
      try { placer.src.stop(Math.max(now, tF) + 0.07); } catch (e) { /* 이미 멈춤 */ }
      placer.stop();
    }
  };
}

/* =====================================================================
 * ⑦ 우세 귀 — 옥타브 착청 (ref js/tests/octave.js)
 * 400 Hz 와 800 Hz 가 0.25초씩(120 BPM 8분음표) 두 귀에 엇갈려 번갈아(틈 없이) 4초, 밑에 4분음표 킥.
 * "높은 음이 어디서 들리나". 3번(홀수라 비기지 않음), 다시 듣기 한 번.
 * ===================================================================== */

const OCT = { lowHz: 400, highHz: 800, toneMs: 250, tones: 16, spl: 60, xfadeMs: 4, edgeMs: 20, trials: 3, replay: 1 };

function octLogic() {
  const answers = [];
  let n = 0;
  return {
    next() {
      if (n >= OCT.trials) return null;
      n++;
      return { index: n, total: OCT.trials, startHigh: Math.random() < 0.5 ? 'L' : 'R' };
    },
    answer(tr, key, rtMs) {
      answers.push({ index: tr.index, startHigh: tr.startHigh, key, rtMs: Math.round(rtMs) });
      return null;
    },
    result() {
      const lr = answers.filter((a) => a.key === 'L' || a.key === 'R');
      const nR = lr.filter((a) => a.key === 'R').length, nL = lr.length - nR;
      const base = { answers, nR, nL, nU: answers.length - lr.length };
      if (lr.length < 3) return { ...base, valid: false, reason: 'unsure', code: 'Dx' };
      if (nR === nL) return { ...base, valid: false, reason: 'even', code: 'Dx' };
      const side = nR > nL ? 'R' : 'L';
      const consistency = Math.max(nR, nL) / lr.length;
      const strength = (consistency - 0.5) * 2; // 3:0 → 1, 2:1 → .33
      const d = (side === 'R' ? 1 : -1) * Math.round(strength * 100);
      return { ...base, valid: true, side, consistency, strength, weak: strength < 0.6, code: 'D' + d };
    },
    progress() { return `${Math.min(n, OCT.trials)} / ${OCT.trials}`; }
  };
}

function octBuffer(tr) {
  const ctx = p2Ctx();
  const sr = ctx.sampleRate, nTone = Math.round(OCT.toneMs / 1000 * sr), n = nTone * OCT.tones;
  const x = Math.max(1, Math.round(OCT.xfadeMs / 1000 * sr)), edge = Math.round(OCT.edgeMs / 1000 * sr);
  const buf = ctx.createBuffer(2, n, sr), L = buf.getChannelData(0), R = buf.getChannelData(1);
  const amp = splToAmp(OCT.spl);
  const highLeftAt = (k) => (k % 2 === 0) === (tr.startHigh === 'L');
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / nTone), j = i - k * nTone, now = highLeftAt(k) ? 1 : 0;
    let h = now;
    if (k > 0 && j < x) { const before = highLeftAt(k - 1) ? 1 : 0, w = 0.5 - 0.5 * Math.cos(Math.PI * j / x); h = before + (now - before) * w; }
    const e = amp * fadeAt(i, n, edge), sH = Math.sin(2 * Math.PI * OCT.highHz * i / sr), sL = Math.sin(2 * Math.PI * OCT.lowHz * i / sr);
    L[i] = e * (h * sH + (1 - h) * sL);
    R[i] = e * ((1 - h) * sH + h * sL);
  }
  for (let k = 0; k < OCT.tones; k += 2) p2AddKick(buf, k * nTone, P2_GROOVE.earKickSpl);
  return buf;
}

/* =====================================================================
 * ⑧ 바탕음 귀 · 배음 귀 (ref js/tests/f0.js, Seither-Preisler 외 2007 AAT 줄인 판)
 * AB: 실제 배음은 올라가고 귀가 채우는 바탕음은 내려감. 3쌍 × 두 순서 = 6개 중 무작위 5번(12/07 (2차) 사용자 지시), 다시 듣기 한 번.
 * 홀수 번이라 바탕음 쪽·배음 쪽 답 수가 같을 수 없고, 한쪽으로만 밀어도 결과가 늘 나옴(예전엔 6번 모두 같은 쪽이면 '·').
 * ===================================================================== */

const F0 = { toneMs: 500, gapMs: 250, rampMs: 10, spl: 60, pairIds: [2, 6, 7], trials: 5, replay: 1 };
const F0_PROF = { a: { lo: [2, 4], hi: [5, 10] }, b: { lo: [3, 6], hi: [7, 14] }, c: { lo: [4, 8], hi: [9, 18] } };
const F0_PAIRS = [
  { id: 1, p: 'a', iv: '장3도', hi: 250, lo: 200 }, { id: 2, p: 'a', iv: '완전4도', hi: 320, lo: 240 }, { id: 3, p: 'a', iv: '완전5도', hi: 300, lo: 200 },
  { id: 4, p: 'b', iv: '장3도', hi: 200, lo: 160 }, { id: 5, p: 'b', iv: '완전4도', hi: 240, lo: 180 }, { id: 6, p: 'b', iv: '완전5도', hi: 270, lo: 180 },
  { id: 7, p: 'c', iv: '완전4도', hi: 160, lo: 120 }, { id: 8, p: 'c', iv: '완전5도', hi: 180, lo: 120 },
  { id: 9, p: 'a', iv: '장2도', hi: 270, lo: 240 }, { id: 10, p: 'b', iv: '장2도', hi: 225, lo: 200 }
];
const F0_EXAMPLE = { id: 'w1', p: 'a', iv: '완전4도', hi: 360, lo: 270, order: 'AB' }; // 듣기만 하는 예시 (답을 받지 않음)

function f0Logic() {
  const pairs = F0_PAIRS.filter((x) => F0.pairIds.includes(x.id));
  let main;
  do { main = p2Shuffle(pairs.flatMap((x) => [{ ...x, order: 'AB' }, { ...x, order: 'BA' }]), Math.random).slice(0, F0.trials); }
  while (main.some((x, k) => k > 0 && main[k - 1].id === x.id)); // 같은 쌍이 붙어 나오지 않게
  const resp = [];
  let i = 0;
  return {
    next() {
      if (i >= main.length) return null;
      return { ...main[i++], index: i, total: main.length };
    },
    answer(tr, key, rtMs) {
      const f0dir = tr.order === 'AB' ? 'down' : 'up';
      resp.push({ id: tr.id, iv: tr.iv, p: tr.p, order: tr.order, key, rtMs: Math.round(rtMs),
        mode: key === 'unsure' ? null : key === f0dir ? 'F0' : 'SP' });
      return null;
    },
    result() {
      const R = resp;
      const F = R.filter((x) => x.mode === 'F0').length, S = R.filter((x) => x.mode === 'SP').length;
      const U = R.length - F - S, n = F + S;
      const up = R.filter((x) => x.key === 'up').length, down = R.filter((x) => x.key === 'down').length;
      const base = { answers: R, F, S, U, n, up, down };
      // 12/07 (2차) 사용자 지시 '코드가 무조건 나오게': 한쪽으로만 답했다고 무효로 하지 않음. 답이 하나도 없을 때만 무효
      if (n < 1) return { ...base, valid: false, reason: 'unsure', code: 'Bx' };
      const idx = Math.round((F - S) / n * 100);
      const cat = idx >= 50 ? 'f0' : idx <= -50 ? 'spectral' : 'both';
      return { ...base, valid: true, idx, cat, code: 'B' + idx };
    },
    soFar() { return { F: resp.filter((x) => x.mode === 'F0').length, S: resp.filter((x) => x.mode === 'SP').length }; },
    progress() { return `${i} / ${main.length}`; }
  };
}

// 바탕음 f0 의 h1..h2 번 배음, 배음 크기 1/h, 같은 RMS (명목 dB SPL)
function f0Tone(sr, f0, h1, h2) {
  const n = Math.round(F0.toneMs / 1000 * sr), r = Math.round(F0.rampMs / 1000 * sr), d = new Float32Array(n);
  for (let h = h1; h <= h2; h++) {
    const w = 2 * Math.PI * h * f0 / sr, a = 1 / h;
    for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i);
  }
  let e = 0;
  for (let i = 0; i < n; i++) e += d[i] * d[i];
  const g = splToAmp(F0.spl) / Math.SQRT2 / Math.sqrt(e / n);
  for (let i = 0; i < n; i++) d[i] *= g * fadeAt(i, n, r);
  return d;
}

// ⑧ 화면의 '첫 음 → 두 번째 음' 두 칸 (12/01 작가 요청). 높낮이는 보이지 않고 순서만: 지금 울리는 칸만 켬
let part2LastPlay = null;
function part2PitchTones() {
  if (window.GlobalState.currentStage !== 'PART2_PITCH') return null;
  const lp = part2LastPlay;
  if (!lp || lp.stage !== 'PART2_PITCH') return { first: false, second: false };
  const rate = lp.src.playbackRate ? lp.src.playbackRate.value : 1;
  const t = (p2Ctx().currentTime - lp.t0) * rate - P2_BEAT_SEC / 2 * P2_GROOVE.countIn;
  const tone = F0.toneMs / 1000, gap = F0.gapMs / 1000;
  return { first: t >= 0 && t < tone, second: t >= tone + gap && t < tone * 2 + gap };
}

function f0Buffer(tr) {
  const ctx = p2Ctx();
  const sr = ctx.sampleRate, P = F0_PROF[tr.p];
  const A = f0Tone(sr, tr.hi, P.lo[0], P.lo[1]), B = f0Tone(sr, tr.lo, P.hi[0], P.hi[1]);
  const first = tr.order === 'AB' ? A : B, second = tr.order === 'AB' ? B : A, gap = Math.round(F0.gapMs / 1000 * sr);
  // 앞에 8분음표 하이햇 카운트인
  const eighth = Math.round(P2_BEAT_SEC / 2 * sr), lead = eighth * P2_GROOVE.countIn;
  const buf = ctx.createBuffer(2, lead + first.length + gap + second.length, sr);
  for (const ch of [0, 1]) { const d = buf.getChannelData(ch); d.set(first, lead); d.set(second, lead + first.length + gap); }
  for (let k = 0; k < P2_GROOVE.countIn; k++) p2AddHat(buf, k * eighth, P2_GROOVE.hatSpl - (k % 2 ? 4 : 0));
  return buf;
}

/* =====================================================================
 * 단계 진행
 * phase: 'lead'(안내) → ⑦⑧ 'example'(듣기만 하는 예시) · 'lead' → 시행마다
 *   ⑤ 'pressing'(소리 나는 동안 톡) → 'choice'(더듬이 톡 또는 꾹)  ⑥ 'adjusting'(쓸어서 돌리고 꾹)  ⑦⑧ 'playing'(답 잠김) → 'answer'(끌고 손 떼기)
 *   → 'wait'(다음 시행까지) → … → 다음 단계
 * ===================================================================== */

// voice: 시작 안내(앞 단계의 확정 안내가 맨 앞), example: 듣기만 하는 예시 소리, voiceAfter: 예시 뒤 안내
const PART2_TESTS = {
  PART2_SENSITIVITY: { logic: sensSliderLogic, voice: 'sensitivityIntro' },
  PART2_CENTER: { logic: centerLogic, voice: 'centerIntro' },
  PART2_EAR: {
    logic: octLogic, buffer: octBuffer, replay: OCT.replay, voice: 'earIntro',
    example: () => octBuffer({ startHigh: Math.random() < 0.5 ? 'L' : 'R' }), voiceAfter: ['7-2', '7-3', '7-4', '7-5']
  },
  PART2_PITCH: {
    logic: f0Logic, buffer: f0Buffer, replay: F0.replay, voice: 'pitchIntro',
    example: () => f0Buffer(F0_EXAMPLE), voiceAfter: ['8-2', '8-3', '8-4', '8-5']
  }
};

function isPart2Stage(stage) {
  return !!PART2_TESTS[stage];
}

function part2Later(ms, fn) {
  const p2 = part2State();
  const tok = p2.token;
  clearTimeout(part2Timer);
  part2Timer = setTimeout(() => { if (tok === p2.token) fn(); }, ms);
}

/**
 * 단계 시작 (part1_audio.js의 goToStep()에서 호출)
 */
function beginPart2Stage(stage) {
  const p2 = part2State();
  p2.token++;
  p2.logic = PART2_TESTS[stage].logic();
  p2.trial = null;
  p2.phase = 'lead';
  p2.note = null;
  p2.roll = 0;
  p2.moved = 0;
  p2.spin = 0;
  p2.frozenU = null;
  prepareCenter().catch(() => {}); // ⑥ 소리를 미리 읽어 둠
  // ⑥은 시작 안내와 함께 소리를 내고 조절을 받음. ⑤ 고음은 안내가 끝나고 1초 뒤 시작 (12/03 원우리 작가 QC: 안내와 고음이 겹침)
  if (stage === 'PART2_CENTER') {
    p2.trial = p2.logic.next();
    part2Present(p2.trial);
    say(voicePlan(PART2_TESTS[stage].voice));
  } else part2Intro(PART2_TESTS[stage]);
}

// 새 한/영 지시문: 시작 안내 → 1초 뒤 첫 시행 (⑦⑧ 예시 없음)
async function part2Intro(test) {
  const p2 = part2State();
  const tok = p2.token;
  await say(voicePlan(test.voice));
  if (tok !== p2.token) return;
  part2Later(P2_TIMING.leadMs, () => {
    unlockInput(0);
    part2Next();
  });
}

function part2Next() {
  const p2 = part2State();
  const tr = p2.logic.next();
  if (!tr) return finishPart2Stage();
  p2.trial = tr;
  const stage = window.GlobalState.currentStage;
  p2.replayLeft = currentLang() === 'en' ? 0 : (PART2_TESTS[stage].replay || 0);
  if (stage === 'PART2_CENTER' && tr.index > 1) {
    // 두 번째 검사음은 안내 없이 1초 뒤 (지시문)
    p2.phase = 'lead';
    part2Later(P2_TIMING.leadMs, () => {
      unlockInput(0);
      part2Present(tr);
    });
    return;
  }
  part2Present(tr);
}

function part2Present(tr) {
  const p2 = part2State();
  const stage = window.GlobalState.currentStage;
  const tok = ++p2.token;
  p2.note = null;
  stopPart2Sounds();

  if (stage === 'PART2_SENSITIVITY') {
    p2.phase = 'adjusting';
    p2.roll = -1; // 맨 왼쪽에서 시작 (8 kHz)
    p2.moved = 0;
    p2.confirmGuide = false;
    p2.lastDragAt = millis();
    sensToneStart(sensFreqAt(0));
    return;
  }

  if (stage === 'PART2_CENTER') {
    p2.phase = 'loading';
    p2.moved = 0;
    prepareCenter().then((A) => {
      if (tok !== p2.token) return;
      part2Ctrl = startCenter(tr, A);
      p2.phase = 'adjusting';
    }, () => {
      // 소리를 못 읽으면 잠시 뒤 다시 (전시 중 멈추지 않게)
      if (tok === p2.token) part2Later(2000, () => part2Present(tr));
    });
    return;
  }

  // ⑦ ⑧ 듣고 답하기
  p2.phase = 'playing';
  p2.roll = 0;
  p2.moved = 0;
  if (!tr._buf) tr._buf = PART2_TESTS[stage].buffer(tr);
  const v = p2Play(tr._buf);
  v.onEnd = () => {
    if (tok !== p2.token) return;
    p2.roll = 0;
    p2.moved = 0;
    p2.phase = 'answer';
    p2.answerAt = millis();
  };
}

// 답한 뒤. (⑤는 슬라이더 방식으로 finishPart2Stage를 직접 호출하므로 여기 오지 않음)
function part2AfterAnswer(key, value) {
  const p2 = part2State();
  p2.token++;
  p2.phase = 'wait';
  p2.logic.answer(p2.trial, key, value);
  part2Later(P2_TIMING.gapMs, part2Next);
}

async function finishPart2Stage() {
  const stage = window.GlobalState.currentStage;
  const p2 = part2State();
  const res = p2.logic.result();
  storePart2Result(stage, res);
  stopPart2Sounds();
  confirmStep();
}

/**
 * 결과를 psychoProfile에 (원래 결과 객체는 raw에 그대로)
 */
function storePart2Result(stage, r) {
  const psy = window.GlobalState.psychoProfile;
  if (stage === 'PART2_SENSITIVITY') {
    psy.raw.sensitivity = r;
    psy.twist = r.valid ? r.u : null;
    psy.maxFreqHz = r.valid ? r.hz : null;
    psy.sensitivity = r.valid ? r.sensitivity : null;
  } else if (stage === 'PART2_CENTER') {
    psy.raw.center = r;
    psy.centerDeg = r.valid ? r.deg : null;
    psy.hueDeg = r.valid ? snailHueDeg(r.deg) : null; // 달팽이 색 (0~360). 타워도 이 값으로 같은 색을 냄
    psy.centerImage = !r.valid ? null : Math.abs(r.deg) <= CENTER_SIDE_DEG ? 'C' : r.deg > 0 ? 'R' : 'L';
    if (typeof setWonwooriDirection === 'function') setWonwooriDirection(r.valid ? wonwooriAzFromCenter(r) : 0); // 원우리 곡의 정면 방향 (12/01)
  } else if (stage === 'PART2_EAR') {
    psy.raw.octave = r;
    psy.dominantEar = r.valid ? (r.side === 'R' ? 'RIGHT' : 'LEFT') : null;
    psy.earStrength = r.valid ? Math.round(r.strength * 100) : null;
  } else if (stage === 'PART2_PITCH') {
    psy.raw.f0 = r;
    psy.pitchMode = r.valid ? { f0: 'F', both: 'B', spectral: 'H' }[r.cat] : null;
    psy.pitchIndex = r.valid ? r.idx : null;
  }
}

// 달팽이 색 (원우리 작가 지시 11/15): 북서울 팔레트 대신 무지개. 관람객마다 시작 색을 무작위로 뽑고(사용자 확정),
// ⑥에서 치우친 만큼 색상환을 돕니다. ⑥ 결과가 가운데로 몰려도 색은 고르게 퍼집니다.
const SNAIL_HUE_PER_DEG = 4; // 치우침 1°마다 색상 4° (±30° → ±120°. Claude가 정함)
function snailHueDeg(deg) {
  const start = window.GlobalState.psychoProfile.hueStart || 0;
  return (((start + deg * SNAIL_HUE_PER_DEG) % 360) + 360) % 360;
}

function resetPsychoProfile() {
  Object.assign(window.GlobalState.psychoProfile, {
    hueStart: Math.random() * 360, hueDeg: null,
    maxFreqHz: null, sensitivity: null, centerDeg: null, centerImage: null,
    dominantEar: null, earStrength: null, pitchMode: null, pitchIndex: null, twist: null,
    raw: { sensitivity: null, center: null, octave: null, f0: null }
  });
}

function stopPart2Sounds() {
  clearTimeout(part2Timer);
  part2Voices.forEach((v) => v.stop(0.03));
  part2Voices = [];
  if (part2Ctrl) { part2Ctrl.stop(); part2Ctrl = null; }
  sensToneStop();
  const p2 = part2State();
  p2.voice = null;
}

// 단계를 떠날 때 (part1_audio.js goToStep / restartFlow)
function leavePart2() {
  part2State().token++;
  stopPart2Sounds();
}

function isPart2Playing() {
  const ph = part2State().phase;
  return ph === 'playing' || ph === 'lead' || ph === 'example' || ph === 'loading';
}

// 매 프레임 (part1_audio.js의 updateFlow()에서 호출). 지금은 할 일 없음
function updatePart2() {
  const p2 = part2State();
  if (window.GlobalState.currentStage !== 'PART2_SENSITIVITY' || p2.phase !== 'adjusting') return;
  if (p2.moved >= PART2_MOVE_THRESHOLD && !p2.confirmGuide && restingAfterAdjust(p2.lastDragAt)) {
    p2.confirmGuide = true;
    say(voicePlan('sensitivityConfirm'));
  }
}

/* =====================================================================
 * 손짓 (main.js)
 * ===================================================================== */

/**
 * ⑤는 슬라이더 방식으로 바뀌어 톡 처리 불필요
 */
function part2Tap() { return false; }

/**
 * 좌우로 쓴 양(화면 너비 비율, 오른쪽 +). ⑤는 주파수 슬라이더, ⑥은 비트를 돌리고, ⑦⑧은 껍질을 굴림
 */
function dragRoll(dxRatio) {
  const p2 = part2State();
  const stage = window.GlobalState.currentStage;
  if (stage === 'PART2_SENSITIVITY') {
    if (p2.phase !== 'adjusting') return;
    p2.lastDragAt = millis();
    p2.moved += Math.abs(dxRatio * PART2_ROLL_SPAN);
    p2.roll = constrain(p2.roll + dxRatio * PART2_ROLL_SPAN, -1, 1);
    sensToneSetFreq(sensFreqAt((p2.roll + 1) / 2));
    return;
  }
  if (stage === 'PART2_CENTER') {
    if (p2.phase !== 'adjusting' || !part2Ctrl) return;
    const d = dxRatio * CENTER_DEG_PER_WIDTH;
    part2Ctrl.turn(d);
    p2.spin += d;
    p2.moved = part2Ctrl.state().moved;
    return;
  }
  if (stage === 'PART2_EAR' || stage === 'PART2_PITCH') {
    if (p2.phase !== 'answer') return; // 소리가 끝나기 전에는 달팽이가 움직이지 않음 (12/03 원우리 작가 QC)
    // 끝에 닿은 채로 더 미는 것도 고르려는 동작으로 셈
    p2.moved += Math.abs(dxRatio * PART2_ROLL_SPAN);
    p2.roll = constrain(p2.roll + dxRatio * PART2_ROLL_SPAN, -1, 1);
  }
}

/**
 * 손을 뗌.
 * ⑤는 손을 떼어도 조절 상태를 유지하고, 달팽이를 꾹 눌러 확정.
 * ⑦⑧ 왼/오른쪽 자리로 껍질이 굴러가 멈추고 그대로 답이 됨 (덜 굴렸으면 가운데로 돌아오고 답 안 함)
 */
function releaseRoll() {
  const p2 = part2State();
  const stage = window.GlobalState.currentStage;
  if (stage === 'PART2_SENSITIVITY') return;
  if (stage !== 'PART2_EAR' && stage !== 'PART2_PITCH') return;
  const ok = canConfirmPart2();
  const side = rollSide(p2.roll);
  p2.roll = side === 'L' ? -PART2_SNAP : side === 'R' ? PART2_SNAP : 0;
  if (ok) confirmPart2();
}

// 터치가 끊기면 답하지 않고 가운데로
function cancelRoll() {
  // 고역 조절값은 터치가 끊겨도 유지하며, 꾹 누르기로만 확정합니다.
  if (window.GlobalState.currentStage === 'PART2_SENSITIVITY') return;
  part2State().roll = 0;
}

function rollSide(roll) {
  return roll < -PART2_SIDE_THRESHOLD ? 'L' : roll > PART2_SIDE_THRESHOLD ? 'R' : null;
}

function canConfirmPart2() {
  const p2 = part2State();
  const stage = window.GlobalState.currentStage;
  if (stage === 'PART2_SENSITIVITY') return p2.phase === 'adjusting' && p2.moved >= PART2_MOVE_THRESHOLD;
  // ⑥ 1회차는 시작 안내('두 번 해볼게요'·'길게 눌러주세요')가 끝난 뒤에 확정 (12/03 사용자 선택). 2회차는 바로
  if (stage === 'PART2_CENTER') return p2.phase === 'adjusting' && p2.moved >= CENTER_TEST.minMoveDeg && (p2.trial.index > 1 || !voiceBusy());
  if (stage === 'PART2_EAR' || stage === 'PART2_PITCH') return p2.phase === 'answer' && p2.moved >= PART2_MOVE_THRESHOLD && rollSide(p2.roll) !== null;
  return false;
}

/**
 * 답: ⑥은 달팽이 꾹, ⑦⑧은 껍질을 굴리고 손을 뗄 때 (releaseRoll)
 */
function confirmPart2() {
  if (!canConfirmPart2()) return;
  const p2 = part2State();
  const stage = window.GlobalState.currentStage;
  if (stage === 'PART2_SENSITIVITY') {
    const u = (p2.roll + 1) / 2;
    p2.logic.setAnswer(u);
    sensToneStop();
    p2.phase = 'wait';
    p2.token++;
    finishPart2Stage();
    return;
  }
  if (stage === 'PART2_CENTER') {
    const st = part2Ctrl.state();
    part2Ctrl.stop();
    part2Ctrl = null;
    part2AfterAnswer('ok', st);
    return;
  }
  const side = rollSide(p2.roll);
  const key = stage === 'PART2_EAR' ? side : side === 'R' ? 'up' : 'down';
  part2AfterAnswer(key, millis() - p2.answerAt);
}

// 더듬이 톡 = 한 번 더 듣기 (⑦⑧ 시행마다 한 번. ⑤는 슬라이더 방식이므로 다시 듣기 없음)
function canReplayPart2() {
  if (currentLang() === 'en') return false;
  const p2 = part2State();
  const stage = window.GlobalState.currentStage;
  return (stage === 'PART2_EAR' || stage === 'PART2_PITCH') && p2.phase === 'answer' && p2.replayLeft > 0;
}

function replayPart2() {
  if (!canReplayPart2()) return;
  const p2 = part2State();
  p2.replayLeft--;
  part2Present(p2.trial);
}

/* =====================================================================
 * 비주얼용
 * ===================================================================== */

// 이 검사 안에서 몇 번째인지 (예: "3 / 6")
function getPart2Progress() {
  const p2 = part2State();
  if (!p2.trial || !p2.logic) return '';
  return p2.logic.progress();
}

// ⑤ 슬라이더 위치 u (0 = 8 kHz, 1 = 20 kHz). 조절 중이면 실시간 위치, 아니면 null
function part2SensU() {
  const gs = window.GlobalState;
  if (gs.currentStage !== 'PART2_SENSITIVITY') return null;
  const p2 = gs.part2;
  return p2.phase === 'adjusting' ? (p2.roll + 1) / 2 : null;
}

// 달팽이 꼬임 정도 0~1 (고역 한계). ⑤ 전에는 null(꼬이지 않은 한 줄)
// ⑤ 동안: 슬라이더 위치에 따라 실시간으로 바뀜. ⑤ 뒤: 최종 자리 (결과에 남음)
function part2Twist() {
  const gs = window.GlobalState;
  const psy = gs.psychoProfile;
  if (typeof psy.twist === 'number') return psy.twist;
  if (gs.currentStage !== 'PART2_SENSITIVITY') return null;
  const live = part2SensU();
  return live !== null ? live : 0;
}

// ⑥ 껍질이 제자리에서 도는 각도 (라디안). 끈 만큼만 돌아서 방향을 알려 주지 않음
function part2ShellSpin() {
  return window.GlobalState.currentStage === 'PART2_CENTER' ? part2State().spin * Math.PI / 180 : 0;
}

// 앞이든 뒤든 좌우 치우침(°, + 오른쪽)
const lateralDeg = (a) => Math.asin(Math.sin(a * Math.PI / 180)) * 180 / Math.PI;

// ⑥ 달팽이 색을 정할 치우침(°). 돌리는 동안은 지금 자리를 실시간으로, 시행 사이에는 지금까지의 평균 (사용자 지시 11/03)
function part2CenterLiveDeg() {
  const gs = window.GlobalState;
  if (gs.currentStage !== 'PART2_CENTER') return null;
  if (part2Ctrl && part2Ctrl.alive()) return lateralDeg(part2Ctrl.state().angle);
  const p2 = part2State();
  return p2.logic && p2.logic.soFar ? p2.logic.soFar() : null;
}

// ⑧ 점액 모양: 지금 고르려는 쪽이 바탕음(F, 네모)인지 배음(H, 동그라미)인지와 지금까지 답한 수
// 달팽이가 가 있는 쪽(roll)으로 정함. 시행마다 순서(AB/BA)에 따라 같은 쪽도 뜻이 바뀜
function part2PitchSlime() {
  const gs = window.GlobalState;
  const p2 = part2State();
  if (gs.currentStage !== 'PART2_PITCH' || !p2.logic) return null;
  const tally = p2.logic.soFar();
  let live = null;
  if ((p2.phase === 'answer' || p2.phase === 'wait') && p2.trial && Math.abs(p2.roll) > 0.05) {
    const key = p2.roll > 0 ? 'up' : 'down';
    live = key === (p2.trial.order === 'AB' ? 'down' : 'up') ? 'F' : 'H';
  }
  return { live, F: tally.F, S: tally.S };
}
