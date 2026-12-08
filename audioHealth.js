/**
 * 아이패드 소리 상태 지키기 (12/08 원우리 작가 제보: 전시장 미니 5 여러 대에서 클릭 노이즈 + '테이프 늘어진' 느린 재생,
 * 가만히 기다리면 생김. 키오스크 앱의 1분 자동 새로고침을 끈 직후부터 나타남).
 *
 * 가장 유력한 원인(실기기에서 확인 전, Claude 추정): 페이지를 연 뒤 블루투스 헤드폰이 꺼졌다 켜지거나 다시 연결되면
 * 아이패드의 출력 샘플레이트(예: 48000 ↔ 44100)가 바뀌는데, 이미 만들어진 웹 오디오는 예전 값 그대로라
 * 소리가 느리게·지직거리며 나옴. 새로고침해서 오디오를 새로 만들면 바로 나음.
 *
 * 하는 일
 *  1) 관람객이 끝나 첫 화면으로 돌아갈 때(restartFlow) 페이지를 새로고침함. 쌓인 메모리도 함께 비워짐.
 *  2) 첫 화면에서 기다리는 동안 15초마다 기기의 지금 샘플레이트와 앱 오디오의 샘플레이트를 비교해 다르면 새로고침.
 *     (페이지를 연 직후부터 늘 다르게 나오는 기기라면 이 비교는 끄고 1)만 함: 새로고침이 되풀이되지 않게)
 *
 * 끄기: 주소에 ?reload=0. 자동화 테스트(navigator.webdriver)에서는 꺼져 있고, ?reload=1이면 테스트에서도 켬.
 * 진단(?diag=1)에서는 왼쪽 아래에 '오디오 ○Hz / 기기 ○Hz'를 보여 줌. 숫자·주기는 Claude가 정함.
 */
window.AudioHealth = (() => {
  const params = new URLSearchParams(location.search);
  const forced = params.get('reload') === '1';
  const off = params.get('reload') === '0' || (navigator.webdriver && !forced);
  const Native = window.__nativeAudioContext || window.AudioContext || window.webkitAudioContext;
  const CHECK_MS = 15000;
  let reloading = false;
  let rateCheckOn = true;

  function appRate() {
    try { return typeof getAudioContext === 'function' ? getAudioContext().sampleRate : null; } catch (e) { return null; }
  }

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

  function rates() { return { app: appRate(), device: deviceRate() }; }

  function reloadNow(reason) {
    if (off || reloading) return false;
    reloading = true;
    console.warn('[audioHealth] reload:', reason);
    try { sessionStorage.setItem('svart.lastReload', `${new Date().toISOString()} ${reason}`); } catch (e) { /* 저장 못 해도 새로고침은 함 */ }
    setTimeout(() => location.reload(), 350); // 진행 중인 소리 페이드(restartFlow)가 끝날 틈
    return true;
  }

  function idleOnFirstScreen() {
    const gs = window.GlobalState;
    if (!gs || gs.currentStage !== 'INIT' || document.hidden) return false;
    if (typeof IntroSequence !== 'undefined' && IntroSequence.busy && IntroSequence.busy()) return false;
    const intro = document.querySelector('.intro');
    return !(intro && intro.classList.contains('started'));
  }

  // 기기 값을 재려면 오디오를 잠깐 새로 만들어야 하므로, 첫 화면에서 기다릴 때만 잼(검사·감상 중엔 만들지 않음. 12/08 민혁 검토)
  function checkRate() {
    if (!rateCheckOn || !idleOnFirstScreen()) return null;
    const r = rates();
    if (r.app && r.device && r.app !== r.device) reloadNow(`sampleRate app ${r.app} / device ${r.device}`);
    return r;
  }

  // 페이지를 연 직후부터 다르면 이 기기에선 비교가 맞지 않는 것: 비교를 끔(새로고침 되풀이 방지)
  window.addEventListener('load', () => {
    setTimeout(() => {
      const r = rates();
      if (r.app && r.device && r.app !== r.device) {
        rateCheckOn = false;
        console.warn('[audioHealth] sampleRate differs right after load, rate check off', r);
      }
    }, 1500);
  });
  setInterval(() => { if (!off && !reloading) checkRate(); }, CHECK_MS);

  return {
    // restartFlow 끝에서 부름: 한 관람객이 실제로 지나간 뒤에만
    afterVisitor() { return reloadNow('visitor done'); },
    isReloading: () => reloading,
    isOff: () => off,
    rateCheckOn: () => rateCheckOn,
    rates,
    checkRate,
  };
})();
