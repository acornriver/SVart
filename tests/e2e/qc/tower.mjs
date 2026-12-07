// SVartTower QC: 배포본(읽기 전용)과 로컬 가짜 데이터 모드. 운영 DB에는 쓰지 않음
// 사용: node tests/e2e/qc/tower.mjs <출력폴더> prod|mock|mobile-prod|mobile-local   (mock·mobile-local은 python3 scripts/serve-tower.py 먼저)
// mobile-prod는 같은 출력 폴더 상위의 prod/prod-ears.json(prod 실행 결과)에서 실제 ID를 읽음
import { writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { browser, sleep } from './towerlib.mjs';
const OUT = process.argv[2], MODE = process.argv[3];
const PROD = 'https://allearsare.love/'; // 11/21부터 관객용 휴대폰 화면이 첫 화면, 전시장 TV는 /wall/
const LOCAL = 'http://localhost:8766/';
const notes = []; const note = (ok, t) => { notes.push((ok ? 'ok   ' : 'FAIL ') + t); console.log((ok ? '  ok   ' : '  FAIL ') + t); };

const towerState = `({ onTower: snails.filter(s => s.ear).length, all: snails.length, pool: earPool.length, queue: buildQueue.length, total: totalCount, feed: feedStarted, portals: typeof portals !== 'undefined' ? portals.length : null })`;

if (MODE === 'prod' || MODE === 'mock') {
  const b = await browser(OUT, { w: 1920, h: 1080 });
  const url = MODE === 'prod' ? PROD + 'wall/' : LOCAL + 'wall/?mock=1&arrive=2';
  await b.go(url);
  note(await b.until("typeof snails !== 'undefined' && typeof feedStarted !== 'undefined' && feedStarted", 30000), `${MODE}: TV 화면이 뜨고 피드 시작`);
  await b.until("snails.filter(s => s.ear).length > 0", 30000);
  await sleep(4000);
  const s0 = await b.ev(towerState); console.log('  state', JSON.stringify(s0));
  note(s0.onTower > 0, `${MODE}: 타워에 달팽이 ${s0.onTower}마리 (대기 ${s0.pool}, 전체 ${s0.total})`);
  await b.shot(MODE + '-tv-start');
  const h0 = await b.heap(); const f0 = await b.fps();
  console.log('  heap', h0, 'MB fps', f0);
  // 장시간: 가짜 모드는 2초마다 도착 → 3분이면 약 90마리가 와서 무대 교체·최대 마릿수 한도를 넘김
  const minutes = MODE === 'mock' ? 3 : 1.5;
  const t0 = Date.now(); let maxAll = 0;
  while (Date.now() - t0 < minutes * 60000) { await sleep(10000); const s = await b.ev(towerState); maxAll = Math.max(maxAll, s.all); }
  const s1 = await b.ev(towerState); const h1 = await b.heap(); const f1 = await b.fps();
  console.log('  after', minutes, 'min', JSON.stringify(s1), 'heap', h1, 'fps', f1);
  const cap = await b.ev('CFG.MAX_SNAILS');
  note(maxAll <= cap, `${MODE}: 최대 마릿수 한도 지킴 (가장 많을 때 ${maxAll}, 한도 ${cap})`);
  note(f1 >= 30, `${MODE}: ${minutes}분 뒤 프레임 ${f1}fps (시작 ${f0})`);
  note(h1 - h0 < 30, `${MODE}: ${minutes}분 동안 메모리 ${h0} → ${h1} MB`);
  await b.shot(MODE + '-tv-after');
  // 디버그 창과 키
  await b.ev("towerKey('d')"); await sleep(600); await b.shot(MODE + '-tv-debug'); await b.ev("towerKey('d')");
  if (MODE === 'prod') {
    const ids = await b.ev("snails.filter(s => s.ear).slice(0, 3).map(s => ({ id: s.ear.earId, code: s.ear.code, hue: s.ear.profile && s.ear.profile.hueDeg }))");
    writeFileSync(OUT + '/prod-ears.json', JSON.stringify(ids));
    console.log('  sample ears', JSON.stringify(ids));
  }
  note(!b.failed.length, `${MODE}: 실패한 요청 없음 ${JSON.stringify(b.failed.slice(0, 4))}`);
  console.log('warnings:', [...new Set(b.warnings)].slice(0, 5));
  console.log('errors:', b.errors.length ? b.errors.slice(0, 5) : 'none');
  b.close();
}

if (MODE === 'mobile-prod' || MODE === 'mobile-local') {
  const base = MODE === 'mobile-prod' ? PROD : LOCAL + '?mock=1';
  const join = (q) => base + (base.includes('?') ? '&' : '?') + q;
  const b = await browser(OUT, { w: 390, h: 844, mobile: true, touch: true });
  const read = () => b.ev(`({ own: own && own.code, ownId: own && own.earId, hue: own && own.profile && own.profile.hueDeg, ears: visibleEars.length, options: document.getElementById('ear-picker').options.length - 1, status: document.getElementById('code-status').textContent, feed: document.getElementById('feed-status').textContent, play: !play.disabled, snails: typeof snails !== 'undefined' ? snails.length : null })`);
  // 1) 주소 없이
  await b.go(base); await b.until('visibleEars.length > 0', 20000); await sleep(1500);
  let r = await read(); console.log('  plain', JSON.stringify(r));
  note(r.ears > 0 && r.options > 0 && !r.own && r.snails > 0, `${MODE}: 주소 없이 열면 달팽이 ${r.ears}개(선택 ${r.options}개), 타워 ${r.snails}마리`);
  await b.shot('m1-plain');
  // 2) 코드 + 색상 (QR에서 전송이 안 된 경우)
  await b.go(join('code=' + encodeURIComponent('IWS-RLF(13.2k/6)') + '&hue=120')); await b.until('!!own', 10000); await sleep(800);
  r = await read(); console.log('  code+hue', JSON.stringify(r));
  note(r.own === 'IWS-RLF(13.2k/6)' && r.hue === 120 && r.play, `${MODE}: code+hue로 열면 내 달팽이(${r.own}, 색 ${r.hue})와 재생 버튼`);
  // 동물 이름 · 내 달팽이 대화상자 · 영어판 (12/01 개편 UI 기준)
  await b.ev("document.getElementById('open-own').click()"); await sleep(300);
  const an = await b.ev("({ open: document.getElementById('own-dialog').open, own: document.getElementById('own-animal').textContent, expect: SnailAnimal.earName(SnailAnimal.fromCode(own.code), 'ko') })");
  note(an.open && an.own === an.expect, `${MODE}: 내 달팽이 대화상자 동물 '${an.own}'`);
  await b.ev("document.getElementById('close-own').click()"); await sleep(200);
  await b.shot('m2-code-hue');
  await b.go(join('lang=en&code=' + encodeURIComponent('IWS-RLF(13.2k/6)'))); await b.until('!!own', 10000); await sleep(800);
  const en = await b.ev("({ lang: document.documentElement.lang, h1: document.querySelector('h1').textContent, own: document.getElementById('own-animal').textContent, hangul: /[가-힣]/.test(document.body.innerText) })");
  note(en.lang === 'en' && en.h1 === 'Hearing Tower' && /ear$/.test(en.own) && !en.hangul, `${MODE}: lang=en이면 영어판 ('${en.h1}', '${en.own}', 한글 ${en.hangul ? '남음' : '없음'})`);
  await b.shot('m3-english');
  // 3) 잘못된 코드
  await b.go(join('code=XXX')); await sleep(2000); r = await read();
  note(!r.own, `${MODE}: 잘못된 코드는 무시 (${JSON.stringify(r.status)})`);
  // 4) 실제 ID (배포본: 타워 화면에서 읽어 둔 실제 문서)
  if (MODE === 'mobile-prod') {
    let ears = []; try { ears = JSON.parse(readFileSync(OUT + '/../prod/prod-ears.json', 'utf8')); } catch {}
    const e = ears.find(x => /^[A-Z0-9]{10}$/.test(x.id));
    if (e) {
      await b.go(join(`ear=${e.id}&code=${encodeURIComponent(e.code)}&hue=${Math.round(e.hue ?? 0)}`)); await b.until('!!own && !!own.earId', 15000); await sleep(800);
      r = await read(); console.log('  ear', JSON.stringify(r));
      note(r.ownId === e.id && r.own === e.code, `${MODE}: 실제 ID로 열면 DB에서 같은 결과를 불러옴 (${e.id} ${r.own}, 상태 "${r.status}")`);
      await b.shot('m4-real-ear');
    } else note(false, '타워 화면에서 실제 ID를 얻지 못함');
    // 없는 ID
    await b.go(join('ear=ZZZZZZZZZZ&code=' + encodeURIComponent('OWS-LLB(10.0k/4)'))); await sleep(5000); r = await read();
    note(r.own === 'OWS-LLB(10.0k/4)' && !r.ownId, `${MODE}: 없는 ID면 코드로 대신 그림 ("${r.status}")`);
  }
  // 5) 재생·귀 고르기·비교 슬라이더 (12/01 개편: 자동 6곡 순차 재생, 합=1 믹싱)
  await b.go(join('code=' + encodeURIComponent('AWE-RRB(10.8k/9)'))); await b.until('!!own && visibleEars.length > 0', 15000); await sleep(800);
  await b.ev("play.click()"); await sleep(2000);
  const p1 = await b.ev("({ paused: player.paused, t: player.currentTime, src: player.getAttribute('src'), err: document.getElementById('audio-status').textContent })");
  note(!p1.paused && p1.t > 0.3 && p1.src.includes('wonwoori'), `${MODE}: 재생 버튼 → 원우리 곡 재생 (${p1.src}, ${p1.t.toFixed(1)}초, "${p1.err}")`);
  await b.ev("(() => { const p = document.getElementById('ear-picker'); p.selectedIndex = 1; p.dispatchEvent(new Event('change')); })()"); await sleep(800);
  const c = await b.ev("({ mix, sel: selected && selected.code, slider: !document.getElementById('ear-mix').disabled, right: document.getElementById('other-ear-label').textContent, playing: !player.paused })");
  await sleep(500);
  const g = () => b.ev("({ own: comparison.chains.own.mix.gain.value, other: comparison.chains.other.mix.gain.value })");
  const c2 = await g();
  note(c.mix === 1 && !!c.sel && c.slider && c.playing && c2.other > 0.9 && c2.own < 0.1, `${MODE}: 다른 달팽이를 고르면 그 귀로 재생, 슬라이더 켜짐 (${c.sel}, 오른쪽 '${c.right}', 내 귀 ${c2.own.toFixed(2)} / 다른 귀 ${c2.other.toFixed(2)})`);
  // 12/07 (2차): 귀마다 ① 크기를 −20 dB 기준 ±6 dB로 맵핑(12/07 (3차), 처음엔 ±4), 내 귀 0 dB, 다른 귀 = 맵핑 차이(최대 ±6 dB)
  await sleep(300);
  const vol = await b.ev("({ own: comparison.chains.own.volume.gain.value, other: comparison.chains.other.volume.gain.value, mine: own.profile.volDb, theirs: selected.profile.volDb })");
  const map = (v) => Math.max(-1, Math.min(1, (Math.max(-40, Math.min(0, v)) + 20) / 20)) * 6;
  const wantDb = Number.isFinite(vol.mine) && Number.isFinite(vol.theirs) ? Math.max(-6, Math.min(6, map(vol.theirs) - map(vol.mine))) : 0;
  note(Math.abs(vol.own - 1) < 1e-3 && Math.abs(20 * Math.log10(vol.other) - wantDb) < 0.1, `${MODE}: 귀별 크기 차이 반영 (나 ${vol.mine?.toFixed?.(1)} dB, 그 사람 ${vol.theirs?.toFixed?.(1)} dB → 다른 귀 ${(20 * Math.log10(vol.other)).toFixed(1)} dB)`);
  const slide = async (v) => { await b.ev(`(() => { const s = document.getElementById('ear-mix'); s.value = ${v}; s.dispatchEvent(new Event('input', { bubbles: true })); })()`); await sleep(400); return g(); };
  const half = await slide(0.5);
  note(Math.abs(half.own - 0.5) < .05 && Math.abs(half.other - 0.5) < .05, `${MODE}: 슬라이더 가운데면 두 귀를 합=1로 반씩 섞음 (${half.own.toFixed(2)} / ${half.other.toFixed(2)})`);
  const c3 = await slide(0);
  note(c3.own > 0.9 && c3.other < 0.1, `${MODE}: 슬라이더를 왼쪽 끝으로 → 내 귀 (${c3.own.toFixed(2)} / ${c3.other.toFixed(2)})`);
  note(await b.ev("TRACKS.length === 6"), `${MODE}: 순차 재생 곡 6개`);
  await b.ev("play.click()"); await sleep(300); note(await b.ev('player.paused'), `${MODE}: 일시정지`);
  await b.ev("scrollTo(0, 0)"); await b.shot('m5-compare-top');
  const full = await b.ev('document.documentElement.scrollHeight'); console.log('  page height', full);
  await b.send('Emulation.setDeviceMetricsOverride', { width: 390, height: Math.min(full, 4000), deviceScaleFactor: 1, mobile: true }); await sleep(800); await b.shot('m6-full');
  // 가로 넘침 확인
  const ow = await b.ev("[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.tagName + '#' + e.id + '.' + e.className).slice(0, 5)");
  note(!ow.length, `${MODE}: 가로로 넘치는 요소 없음 ${JSON.stringify(ow)}`);
  // 작은 휴대폰
  await b.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 2, mobile: true }); await sleep(800);
  const ow2 = await b.ev("[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).map(e => e.tagName + '#' + e.id + '.' + e.className).slice(0, 5)");
  note(!ow2.length, `${MODE}: 320px 폭에서도 가로 넘침 없음 ${JSON.stringify(ow2)}`); await b.shot('m7-320');
  note(!b.failed.length, `${MODE}: 실패한 요청 없음 ${JSON.stringify(b.failed.slice(0, 4))}`);
  console.log('warnings:', [...new Set(b.warnings)].slice(0, 5));
  console.log('errors:', b.errors.length ? b.errors.slice(0, 5) : 'none');
  b.close();
}
console.log('FAILS:', notes.filter(n => n.startsWith('FAIL')));
process.exit(0);
