// 12/07 사용자 요청: 크레딧(QR) 화면 뒤 첫 화면에서 제목을 눌러도 바로 시작하지 않을 때가 있다(나타났다 안 나타났다).
// 아이패드(미니 5, A12)에 가깝게 CPU를 느리게(기본 ×4) 하고, 관람객 여럿을 이어서 돌리며
//  ① 제목 터치 → click → 인트로 시작 → 첫 그림까지 걸린 시간  ② 터치 뒤 2초 동안 가장 긴 화면 멈춤
//  ③ '처음으로' 누른 뒤 3초 동안 가장 긴 멈춤  ④ 디코딩된 소리 메모리(살아 있는 AudioBuffer 합)와 크롬 RSS
// 를 잽니다. 원우리 6층(정면 + 사이 4 + 내 방향) / 2층(정면 + 내 방향)을 비교합니다.
// 사용: node tests/e2e/qc/restartlag.mjs <폴더> [six|two|both] [CPU 배율=4] [관람객 수=3]
import { execSync } from 'node:child_process';
import { launch, visitor, sleep } from './lib.mjs';

const OUT = process.argv[2] || '/tmp/svart-restartlag';
const WHICH = process.argv[3] || 'both';
const RATE = Number(process.argv[4] || 4);
const N = Number(process.argv[5] || 3);

// 페이지 스크립트보다 먼저: 화면 그리기 시각, 입력 이벤트 시각, 살아 있는 AudioBuffer 추적
const PRELOAD = `(() => {
  window.__f = []; (function loop() { __f.push(performance.now()); if (__f.length > 40000) __f.splice(0, 20000); requestAnimationFrame(loop); })();
  window.__evts = []; ['pointerdown', 'touchstart', 'touchend', 'click'].forEach(n => document.addEventListener(n, e => __evts.push([n, performance.now()]), true));
  window.__ab = []; const keep = (b) => { try { if (b && b.length) __ab.push(new WeakRef(b)); } catch (e) {} return b; };
  const B = (window.BaseAudioContext || window.AudioContext).prototype;
  const dec = B.decodeAudioData;
  B.decodeAudioData = function (data, ok, bad) { const p = dec.call(this, data, ok && ((b) => ok(keep(b))), bad); return p && p.then ? p.then(keep) : p; };
  const cb = B.createBuffer; B.createBuffer = function () { return keep(cb.apply(this, arguments)); };
  const sr = OfflineAudioContext.prototype.startRendering; OfflineAudioContext.prototype.startRendering = function () { return sr.call(this).then(keep); };
  window.__audioMb = () => { if (typeof gc === 'function') { gc(); gc(); } let n = 0; __ab = __ab.filter(r => { const b = r.deref(); if (b) n += b.length * b.numberOfChannels * 4; return !!b; }); return Math.round(n / 1048576); };
})();`;

const rows = [];
for (const layers of (WHICH === 'both' ? ['six', 'two'] : [WHICH])) {
  const c = await launch(`${OUT}/${layers}`, { touch: true, preload: PRELOAD });
  await c.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  if (layers === 'two') await c.ev('wonwooriMidAzs = () => []'); // 사이 방향 없이 정면 + 내 방향만
  await c.ev("(() => { const s = IntroSequence.start; IntroSequence.start = function () { window.__introAt = performance.now(); return s.apply(this, arguments); }; })()");
  const rssMb = () => {
    const ps = execSync('ps -axo pid=,ppid=,rss=').toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number));
    const kids = new Set([c.pid]); let grew = true;
    while (grew) { grew = false; for (const [pid, ppid] of ps) if (kids.has(ppid) && !kids.has(pid)) { kids.add(pid); grew = true; } }
    return Math.round(ps.filter(([pid]) => kids.has(pid)).reduce((a, [, , rss]) => a + rss, 0) / 1024);
  };
  // 구간 [a, b] 동안 화면이 가장 오래 멈춘 시간(ms)
  const maxGap = (a, b) => c.ev(`(() => { const f = __f.filter(t => t >= ${a} - 200 && t <= ${b}); let m = 0; for (let i = 1; i < f.length; i++) m = Math.max(m, f[i] - f[i - 1]); return Math.round(m); })()`);
  for (let k = 0; k < N; k++) {
    const az = [60, 295, 120, 200, 30][k % 5];
    const row = { layers, visitor: k + 1, az };
    await visitor(c, {
      INIT: async () => { await sleep(1000); row.mark = await c.ev('performance.now()'); }, // 다음 관람객이 다가와 누르기 직전
      PART1_VOLUME: async () => {
        const r = await c.ev(`(() => { const e = __evts.filter(x => x[1] >= ${row.mark}); const ts = (e.find(x => x[0] === 'touchstart') || [])[1], ck = (e.find(x => x[0] === 'click') || [])[1];
          const ff = __f.find(t => t > __introAt); return { ts, ck, intro: __introAt, ff }; })()`);
        row.tapToClick = Math.round(r.ck - r.ts); row.tapToIntro = Math.round(r.intro - r.ts); row.tapToFrame = Math.round(r.ff - r.ts);
        row.gapAfterTap = await maxGap(r.ts, r.ts + 2000);
      },
      PART2_EAR: async () => { await c.ev(`setWonwooriDirection(${az})`); await c.until(`wonwoori.az === ${az} && (!wonwooriMidAzs(${az}).length || (wonwoori.mids && wonwooriMidAzs(${az}).every(a => wonwoori.mids.buffers[a])))`, 90000); },
      MUSIC: async () => {
        await c.tap((await c.targets()).tracks[0]); await sleep(2500);
        row.nLayers = await c.ev('tourAudio && tourAudio.layers ? tourAudio.layers.length : 1');
        row.musicAudioMb = await c.ev('__audioMb()'); row.musicRss = rssMb();
        await c.ev('sendToTower()'); await c.until('towerCard && !towerCard.hidden', 20000); await sleep(4000);
        row.cardAudioMb = await c.ev('__audioMb()'); row.cardRss = rssMb();
        const home = await c.ev("(() => { const b = towerCard.querySelector('.tower-home').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()");
        const t0 = await c.ev('performance.now()');
        await c.tap(home); await c.until("GlobalState.currentStage === 'INIT'", 10000); await sleep(3000);
        row.gapAfterHome = await maxGap(t0, t0 + 3000);
        row.initAudioMb = await c.ev('__audioMb()');
      }
    }, { send: false });
    console.log(JSON.stringify(row)); rows.push(row);
  }
  // 마지막 관람객 뒤 다음 사람 시작도 잼
  await c.until("GlobalState.currentStage === 'INIT' && !!document.querySelector('.intro:not(.started):not(.gone) .title-btn')");
  await sleep(1000); const mark = await c.ev('performance.now()');
  await c.tap(await c.center('.intro .title-btn')); await c.until("GlobalState.currentStage === 'PART1_VOLUME'", 30000);
  const r = await c.ev(`(() => { const e = __evts.filter(x => x[1] >= ${mark}); const ts = (e.find(x => x[0] === 'touchstart') || [])[1], ck = (e.find(x => x[0] === 'click') || [])[1]; return { ts, ck, intro: __introAt, ff: __f.find(t => t > __introAt) }; })()`);
  const last = { layers, visitor: N + 1, tapToClick: Math.round(r.ck - r.ts), tapToIntro: Math.round(r.intro - r.ts), tapToFrame: Math.round(r.ff - r.ts), gapAfterTap: await maxGap(r.ts, r.ts + 2000) };
  console.log(JSON.stringify(last)); rows.push(last);
  console.log('errors:', c.errors.length ? c.errors.slice(0, 5) : 'none');
  c.close(); await sleep(800);
}
console.log('\n층 | 관람객 | 터치→click | 터치→인트로 | 터치→첫 그림 | 터치 뒤 최대 멈춤 | 처음으로 뒤 최대 멈춤 | 소리 메모리 감상/QR/첫 화면(MB) | RSS 감상/QR(MB)');
for (const r of rows) console.log([r.layers, r.visitor, r.tapToClick, r.tapToIntro, r.tapToFrame, r.gapAfterTap, r.gapAfterHome ?? '', r.musicAudioMb != null ? `${r.musicAudioMb}/${r.cardAudioMb}/${r.initAudioMb}` : '', r.musicRss ? `${r.musicRss}/${r.cardRss}` : ''].join(' | '));
