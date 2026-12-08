/**
 * 아이패드 실기기 진단 (12/07 '크레딧 뒤 첫 화면에서 제목을 눌러도 바로 시작 안 함, 나타났다 안 나타났다').
 * 주소에 ?diag=1 을 붙였을 때만 켜짐. 평소 전시에는 아무 일도 하지 않음.
 * 왼쪽 아래 작은 글자로, 첫 화면에서 누를 때마다
 *   터치→click(누름이 먹혔는지) · →인트로 시작 · →첫 그림 · 누른 뒤 2초 동안 가장 긴 화면 멈춤 · 오디오가 켜지기까지(누를 때 상태)
 * 를 한 줄씩 남기고, 어느 단계에서든 화면이 0.3초 넘게 멈추면 그것도 적음. 숫자는 Claude가 정함.
 */
(() => {
  if (!/[?&]diag=1\b/.test(location.search)) return;
  const frames = [];
  (function loop() { frames.push(performance.now()); if (frames.length > 6000) frames.splice(0, 3000); requestAnimationFrame(loop); })();
  const lines = [];
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:9999;pointer-events:none;max-width:70vw;font:11px/1.35 ui-monospace,Menlo,monospace;color:#7CFC00;background:rgba(0,0,0,.72);padding:4px 6px;white-space:pre';
  const show = () => { box.textContent = lines.slice(-10).join('\n'); };
  const add = (s) => { const t = new Date(); lines.push(`${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')} ${s}`); show(); };
  const stage = () => (window.GlobalState ? window.GlobalState.currentStage : '?');
  const ctx = () => { try { return typeof getAudioContext === 'function' ? getAudioContext() : null; } catch (e) { return null; } };
  const maxGap = (a, b) => { let m = 0, prev = null; for (const t of frames) { if (t < a - 100 || t > b) continue; if (prev !== null) m = Math.max(m, t - prev); prev = t; } return Math.round(m); };

  let tap = null, n = 0;
  document.addEventListener('touchstart', () => {
    if (stage() !== 'INIT' || (tap && !tap.done)) return;
    const c = ctx();
    tap = { ts: performance.now(), click: null, intro: null, ac: c ? c.state : 'none', acRun: null, done: false };
    const waitRun = () => { if (!tap || tap.done) return; const s = ctx(); if (s && s.state === 'running') { tap.acRun = performance.now(); return; } requestAnimationFrame(waitRun); };
    requestAnimationFrame(waitRun);
    setTimeout(report, 2500);
  }, true);
  document.addEventListener('click', () => { if (tap && !tap.done && tap.click === null) tap.click = performance.now(); }, true);
  function report() {
    if (!tap || tap.done) return;
    tap.done = true; n++;
    const ms = (t) => (t === null ? '없음' : Math.round(t - tap.ts) + 'ms');
    const first = tap.intro === null ? null : frames.find(t => t > tap.intro) || null;
    add(`#${n} 누름→click ${ms(tap.click)} →인트로 ${ms(tap.intro)} →첫그림 ${ms(first)} 최대멈춤 ${maxGap(tap.ts, tap.ts + 2000)}ms 오디오(${tap.ac}) ${tap.ac === 'running' ? '바로' : ms(tap.acRun)} [${stage()}]`);
  }

  // 어느 단계든 0.3초 넘는 화면 멈춤
  let last = performance.now(), lastStage = '';
  (function watch() {
    const now = performance.now(), s = stage();
    if (now - last > 300 && !document.hidden) add(`멈춤 ${Math.round(now - last)}ms (${lastStage}→${s})`);
    last = now; lastStage = s; requestAnimationFrame(watch);
  })();
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  window.addEventListener('load', () => {
    document.body.appendChild(box);
    if (typeof IntroSequence !== 'undefined') {
      const start = IntroSequence.start;
      IntroSequence.start = function () { if (tap && !tap.done && tap.intro === null) tap.intro = performance.now(); return start.apply(this, arguments); };
    }
    // 아이패드 사파리가 메모리가 모자라 탭을 몰래 새로 열면 첫 화면으로 돌아온 것처럼 보임. 몇 번째 열림인지 적어 둠
    let loads = 0, prev = 0;
    try { loads = Number(sessionStorage.getItem('svartDiagLoads') || 0) + 1; prev = Number(sessionStorage.getItem('svartDiagLast') || 0); sessionStorage.setItem('svartDiagLoads', loads); sessionStorage.setItem('svartDiagLast', Date.now()); } catch (e) { /* 저장 안 됨 */ }
    const ago = prev ? ` (지난 열림 ${Math.round((Date.now() - prev) / 60000)}분 전)` : '';
    add(`진단 켜짐 (?diag=1) · 페이지 ${loads}번째 열림${ago}`);
    const mem = () => (performance.memory ? ` · JS ${Math.round(performance.memory.usedJSHeapSize / 1048576)}MB` : '');
    let lastSeenStage = '';
    setInterval(() => { const s = stage(); if (s !== lastSeenStage && (s === 'INIT' || s === 'MUSIC')) add(`단계 ${s}${mem()}`); lastSeenStage = s; }, 500);
    // 12/08: 앱 오디오와 기기 출력의 샘플레이트. 다르면 '테이프 늘어진' 느린 재생·끊김의 원인 (audioHealth.js)
    // 기기 값은 소리가 나는 중에 audioHealth가 잰 것만 보여 줌(여기서 따로 재면 오디오를 계속 새로 만들게 됨)
    let lastRates = '';
    try {
      const r = sessionStorage.getItem('svart.lastReload'); if (r) add(`지난 자동 새로고침: ${r}`);
      const m = sessionStorage.getItem('svart.lastMismatch'); if (m) add(`지난 어긋남: ${m}`);
    } catch (e) { /* 저장 안 됨 */ }
    if (window.AudioHealth) add(`앱 오디오 ${window.AudioHealth.appRate() || '?'}Hz로 만듦 (기억한 기기 값 ${window.AudioHealth.savedRate() || '없음'})`);
    setInterval(() => {
      const r = window.AudioHealth && window.AudioHealth.lastRates();
      if (!r) return;
      const line = `오디오 ${r.app || '?'}Hz / 기기 ${r.device || '?'}Hz (${r.when})${r.app && r.device && r.app !== r.device ? ' ← 어긋남' : ' 맞음'}`;
      if (line !== lastRates) { lastRates = line; add(line); }
    }, 1000);
  });
})();
