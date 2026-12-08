/**
 * 아이패드 소리 상태 지키기 (12/08 원우리 작가 제보: 전시장 미니 5 여러 대에서 클릭 노이즈 + '테이프 늘어진' 느린 재생,
 * 가만히 기다리면 생김. 키오스크 앱의 1분 자동 새로고침을 끈 직후부터 나타남). 처음 판은 차민휘 님 긴급패치.
 *
 * 12/08 작가님 ?diag=1 사진으로 확인한 것: 첫 화면에서 기다릴 때는 기기 출력이 44100Hz라 앱 오디오도 44100으로 만들어지는데,
 * 첫 화면을 눌러 소리가 나기 시작하면 기기가 48000Hz로 바뀜(블루투스 헤드폰). 그때 문제가 있었다고 함.
 * → 쉬는 동안 잰 기기 값은 믿을 수 없어, 앱 오디오가 소리를 내고 있을 때만 기기 값을 잼.
 *
 * 하는 일
 *  1) 시작해서 앱 오디오가 소리를 내기 시작하고 1.5초 뒤, 그리고 관람객이 끝날 때 기기 출력 샘플레이트를 한 번 재서
 *     localStorage('svart.outRate')에 기억함. 다음에 페이지를 열면 index.html이 그 값으로 앱 오디오를 만듦(가벼운 모드).
 *     어긋나 있었으면 다음 관람객부터 맞음.
 *  2) 관람객이 끝나 첫 화면으로 돌아갈 때(restartFlow) 페이지를 새로고침함. 쌓인 메모리도 함께 비워짐.
 *  (차민휘 님 판의 '첫 화면 15초마다 비교 후 새로고침'은 위 사진처럼 쉬는 동안 값이 달라 뺌: 앱 48000 / 쉬는 기기 44100을
 *   어긋남으로 볼 수 있음. 기기 값을 재려면 오디오를 잠깐 새로 만들어야 해서 재는 횟수도 줄임)
 *
 * 끄기: 주소에 ?reload=0(새로고침만 끔, 기기 값 기억은 그대로). 자동화 테스트(navigator.webdriver)에서는 새로고침이 꺼져 있고,
 * ?reload=1이면 테스트에서도 켬. 진단(?diag=1)에서는 왼쪽 아래에 잰 값을 보여 줌. 숫자·주기는 Claude가 정함.
 */
window.AudioHealth = (() => {
  const params = new URLSearchParams(location.search);
  const forced = params.get('reload') === '1';
  const off = params.get('reload') === '0' || (navigator.webdriver && !forced);
  const Native = window.__nativeAudioContext || window.AudioContext || window.webkitAudioContext;
  const PROBE_AFTER_START_MS = 1500;
  let reloading = false;
  let last = null; // 마지막으로 잰 값 { app, device, when }

  function appContext() {
    try { return typeof getAudioContext === 'function' ? getAudioContext() : null; } catch (e) { return null; }
  }
  function appRate() { const c = appContext(); return c ? c.sampleRate : null; }

  // 지금 기기 출력의 샘플레이트: 잠깐 새 오디오를 만들어 값만 읽고 바로 닫음(소리는 나지 않음)
  function deviceRate() {
    if (!Native) return null;
    let probe = null;
    try {
      probe = new Native();
      return probe.sampleRate;
    } catch (e) {
      return null;
    } finally {
      if (probe && probe.state !== 'closed') probe.close().catch(() => {});
    }
  }

  // 앱 오디오가 소리를 내는 중일 때만 의미가 있음. 잰 값을 기억해 다음 페이지에서 그 값으로 오디오를 만듦
  function measure(when) {
    const c = appContext();
    if (!c || c.state !== 'running') return null;
    const r = { app: c.sampleRate, device: deviceRate(), when };
    last = r;
    if (r.device >= 22050 && r.device <= 96000) {
      try { localStorage.setItem('svart.outRate', String(r.device)); } catch (e) { /* 저장 못 해도 진행 */ }
    }
    if (r.app && r.device && r.app !== r.device) {
      console.warn('[audioHealth] sampleRate mismatch', r);
      try { sessionStorage.setItem('svart.lastMismatch', `${new Date().toISOString()} ${when} app ${r.app} / device ${r.device}`); } catch (e) { /* 저장 안 됨 */ }
    }
    return r;
  }

  function reloadNow(reason) {
    if (off || reloading) return false;
    reloading = true;
    console.warn('[audioHealth] reload:', reason);
    try { sessionStorage.setItem('svart.lastReload', `${new Date().toISOString()} ${reason}`); } catch (e) { /* 저장 못 해도 새로고침은 함 */ }
    setTimeout(() => location.reload(), 350); // 진행 중인 소리 페이드(restartFlow)가 끝날 틈
    return true;
  }

  // 앱 오디오가 처음 소리를 내기 시작하고 1.5초 뒤 한 번 잼
  const watchStart = setInterval(() => {
    const c = appContext();
    if (!c || c.state !== 'running' || !(window.GlobalState && window.GlobalState.isAudioInitialized)) return;
    clearInterval(watchStart);
    setTimeout(() => measure('start'), PROBE_AFTER_START_MS);
  }, 500);

  return {
    // restartFlow 끝에서 부름: 한 관람객이 실제로 지나간 뒤에만. 오디오가 아직 돌 때 기기 값을 재 두고 새로고침
    afterVisitor() {
      measure('visitor end');
      return reloadNow('visitor done');
    },
    isReloading: () => reloading,
    isOff: () => off,
    lastRates: () => last,
    savedRate: () => { try { return Number(localStorage.getItem('svart.outRate')) || null; } catch (e) { return null; } },
    appRate,
    measure,
  };
})();
