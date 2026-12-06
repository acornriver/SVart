// 클릭 잡음 원인 검사 (12/06, 원우리 작가 제보 'C 연타 뒤 모든 소리에 클릭'):
// 페이지보다 먼저 audio-instrument.js를 넣어, 모든 단계를 사람 속도(0.08초 간격)로 연타·반복 조작하면서
//   늦게 시작한 소리(late) · 이미 지난 시각의 예약(past) · 울리는 중 값이 확 튐(jumps, EQ 포함) · 울리는 중 바로 끊음(stopsNow) · 동시에 울리는 소리 수(peak)를 셈.
// node tests/e2e/qc/clicks.mjs <폴더> [fast|slow] [ko|en] [touch]   (서버: python3 scripts/serve.py, 한 번에 하나씩)
import { readFileSync, mkdirSync } from 'node:fs';
import { launch, visitor, sleep } from './lib.mjs';
const [out, speed = 'fast', lang = 'ko', mode = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const preload = readFileSync(new URL('./audio-instrument.js', import.meta.url), 'utf8');
const c = await launch(out, { fast: speed === 'fast', lang, touch: mode === 'touch', preload });
const report = [];
const snap = async (tag) => {
  const a = await c.ev(`({active: __au.active.size, peak: __au.peak, peakStage: __au.peakStage, late: __au.late, past: __au.past, jumps: __au.jumps})`);
  const types = {}; for (const v of c.audio.live.values()) { const k = v.split('@')[0]; types[k] = (types[k] || 0) + 1; }
  const line = { tag, live: c.audio.live.size, active: a.active, types: Object.entries(types).sort((x, y) => y[1] - x[1]).slice(0, 6) };
  report.push(line); console.log(JSON.stringify(line));
};
const spam = async (pts, n, gap = 80) => { for (let i = 0; i < n; i++) { const p = pts[i % pts.length]; await c.down(p); await sleep(gap); await c.up(p); await sleep(gap); } };
try {
  await snap('loaded');
  await visitor(c, {
    INIT: async () => {
      for (let i = 0; i < 8; i++) await c.ev("document.querySelectorAll('.intro button, .intro [role=button]').forEach(b=>{ if(!b.classList.contains('title-btn')) b.click(); })");
      await c.ev(`GlobalState.lang=${JSON.stringify(lang)}; refreshIntroText()`);
      for (let i = 0; i < 5; i++) await c.ev("document.querySelector('.intro .title-btn')?.click()");
      await sleep(300); await snap('INIT spam(lang/voice toggles, title x5)');
    },
    PART1_VOLUME: async () => { for (let i = 0; i < 25; i++) await c.drag(0, i % 2 ? 260 : -260); await snap('VOLUME 25 fast drags'); },
    PART1_LOW: async () => { for (let i = 0; i < 25; i++) await c.drag(0, i % 2 ? 300 : -300); await snap('LOW 25 drags'); },
    PART1_REGISTER: async () => {
      const auto = await c.ev('GlobalState.part1.register.isAutoPlaying');
      const sp = (await c.targets()).spots; await spam(sp, 30); await snap('REGISTER ABC spam during autoplay=' + auto);
      await c.until('!GlobalState.part1.register.isAutoPlaying', 60000);
      await spam([sp[0], sp[1], sp[2]], 60); await sleep(50); await snap('REGISTER A/B/C alternating x60');
      const body = await c.ev('({x: lastShape.cx, y: lastShape.cy})'); await spam([{ x: body.x - 60, y: body.y }, { x: body.x + 60, y: body.y }], 40); await snap('REGISTER body taps x40');
      await sleep(4000); await snap('REGISTER +4s');
    },
    PART2_SENSITIVITY: async () => {
      for (let i = 0; i < 30; i++) await c.drag(i % 2 ? -150 : 150, 0); await snap('SENS 30 drags');
      const s = (await c.targets()).snail; await spam([s], 20); await snap('SENS 20 snail taps');
    },
    PART2_CENTER: async () => { for (let i = 0; i < 30; i++) await c.drag(i % 2 ? -250 : 250, 0); await snap('CENTER 30 drags'); },
    PART2_EAR: async () => {
      const s = (await c.targets()).snail; await spam([s], 25); await sleep(100); await snap('EAR 25 replay taps');
      await c.until("GlobalState.part2.phase === 'answer'", 20000); await snap('EAR back to answer');
    },
    PART2_PITCH: async () => { const s = (await c.targets()).snail; await spam([s], 25); await sleep(100); await snap('PITCH 25 replay taps'); await c.until("GlobalState.part2.phase === 'answer'", 20000); await snap('PITCH back to answer'); },
    RESULT_START: async () => { const s = (await c.targets()).snail; await spam([s], 20); await snap('RESULT_START 20 taps'); },
    RESULT: async () => { const s = (await c.targets()).snail; await spam([s], 20); await snap('RESULT 20 taps'); },
    MUSIC: async () => {
      await snap('MUSIC enter');
      const tr = await c.ev(`resultTrackBoxes().map(b => ({x: b.cx, y: b.cy}))`);
      const pts = tr && tr.every(Boolean) ? tr : null;
      if (pts) { await spam(pts, 48); } else { for (let i = 0; i < 48; i++) await c.ev(`selectTourPlace(${i % 6})`); }
      await sleep(200); await snap('MUSIC 48 track switches' + (pts ? '' : ' (api)'));
      const sl = await c.ev(`resultEqSliderBox()`);
      { const y = sl.y; for (let i = 0; i < 20; i++) { await c.down({ x: sl.x0 + 5, y }); for (let k = 0; k <= 8; k++) await c.move({ x: sl.x0 + (sl.x1 - sl.x0) * (i % 2 ? 1 - k / 8 : k / 8), y }); await c.up({ x: sl.x0, y }); } await snap('MUSIC 20 slider sweeps'); }
      for (let i = 0; i < 20; i++) { await c.down({ x: 30, y: 300 }); await sleep(40); await c.up({ x: 30, y: 300 }); } await snap('MUSIC 20 hold-bypass taps');
      await sleep(3000); await snap('MUSIC +3s');
    },
  }, { send: speed === 'fast' });
  await sleep(2000); await snap('back at INIT');
  for (let r = 0; r < 3; r++) { await c.ev('restartFlow()'); await sleep(800); }
  await sleep(3000); await snap('after 3 restarts');
} catch (e) { console.log('ERR', e.message); await c.shot('err'); }
const a = await c.ev('({peak: __au.peak, peakStage: __au.peakStage, peakTag: __au.peakTag, late: __au.late, past: __au.past, jumps: __au.jumps, stopsNow: __au.stopsNow, created: __au.created, log: __au.log.slice(-60)})');
console.log('\n=== peak simultaneous sources', a.peak, 'at', a.peakStage, JSON.stringify(a.peakTag));
for (const k of ['late', 'past', 'jumps', 'stopsNow']) { console.log('\n=== ' + k); Object.entries(a[k]).sort((x, y) => y[1] - x[1]).slice(0, 25).forEach(([t, n]) => console.log(String(n).padStart(5), t)); }
console.log('\n=== created by stage (top)'); Object.entries(a.created).sort((x, y) => y[1] - x[1]).slice(0, 25).forEach(([t, n]) => console.log(String(n).padStart(6), t));
console.log('\n=== errors', JSON.stringify(c.errors.slice(0, 10)));
// 판정: 인트로는 소리를 줄인 뒤(0.08초) 멈추므로 바로 끊음에서 뺌
const bad = [];
if (Object.keys(a.late).length) bad.push('늦게 시작한 소리 ' + JSON.stringify(a.late));
if (Object.keys(a.past).length) bad.push('지난 시각 예약 ' + JSON.stringify(a.past));
if (Object.keys(a.jumps).length) bad.push('값이 확 튐 ' + JSON.stringify(a.jumps));
const cuts = Object.entries(a.stopsNow).filter(([k]) => !/introSequence\.js/.test(k));
if (cuts.length) bad.push('울리는 중 바로 끊음 ' + JSON.stringify(Object.fromEntries(cuts)));
if (a.peak > 40) bad.push('동시에 울리는 소리 ' + a.peak + '개');
if (c.errors.length) bad.push('페이지 오류');
console.log(bad.length ? 'FAILS:\n  ' + bad.join('\n  ') : 'FAILS: []');
c.close(); process.exit(bad.length ? 1 : 0);
