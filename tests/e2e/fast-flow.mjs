// Test-browser-only acceleration. No production files, global clock, or gesture thresholds are changed.
// This checks interaction/state transitions, not sound quality or real-time audio scheduling.
function installFastMode() {
  const rate = 8;
  const state = window.__fastFlow = { rate, voices: [], buffers: [], melodies: [], codes: [] };
  const originalLine = nextVoiceLine;
  nextVoiceLine = function (run) {
    if (run !== voiceRun) return;
    originalLine(run);
    if (voiceNow === null) return;
    state.voices.push({ stage: GlobalState.currentStage, id: voiceNow });
    const clip = voiceClips[currentLang()][voiceNow];
    const duration = clip ? clip.duration * 1000 : voiceText(voiceNow).length * VOICE_FALLBACK_SEC * 1000;
    clearTimeout(voiceTimer);
    if (voiceSrc) voiceSrc.playbackRate.value = rate;
    voiceTimer = setTimeout(() => nextVoiceLine(run), Math.max(80, (duration + VOICE_GAP_MS) / rate));
  };
  const originalCode = HearingCodeVoice.play;
  HearingCodeVoice.play = async function(code, lang) {
    const record = { code, lang, finished: false };
    state.codes.push(record);
    record.finished = await originalCode(code, lang);
    return record.finished;
  };
  const originalPlay = p2Play;
  p2Play = function (buffer) {
    state.buffers.push({ stage: GlobalState.currentStage, phase: part2State().phase });
    const handle = originalPlay(buffer);
    handle.src.playbackRate.value = rate; // Keep the real onended event and normal scoring path.
    return handle;
  };
  const originalWait = wait;
  wait = (ms) => originalWait(ms / rate); // Register melody presentation/replay waits only.
  const originalRegister = playRegister;
  playRegister = function (id) { state.melodies.push(id); return originalRegister(id); };
  const originalLater = part2Later;
  part2Later = (ms, fn) => originalLater(ms / rate, fn);
  const originalUnlock = unlockInput;
  unlockInput = (ms = INPUT_UNLOCK_MS) => originalUnlock(ms / rate);
  const originalSend = sendToTower;
  sendToTower = function () {
    // Only the two synchronous send/reset timers are shortened. Never scale the global clock.
    const nativeTimeout = window.setTimeout;
    window.setTimeout = (fn, ms, ...args) => nativeTimeout(fn, ms / rate, ...args);
    try { return originalSend(); } finally { window.setTimeout = nativeTimeout; }
  };
  const badge = document.createElement('div');
  badge.textContent = 'FAST TEST ×8 · 청취 검증 제외';
  badge.style.cssText = 'position:fixed;top:4px;left:50%;transform:translateX(-50%);z-index:99;pointer-events:none;color:#ff3b1f;background:#000;font:11px monospace;padding:3px 8px';
  document.body.appendChild(badge);
}

export async function runFastFlow({ send, ev, shot, lang, view = { w: 1024, h: 768 } }) {
  // view: iPad mini 5 landscape (1024×768 pt). ALT is the same screen with Safari's toolbar showing (not full screen).
  const BASE = { width: view.w, height: view.h, deviceScaleFactor: 1, mobile: false };
  const ALT = { width: view.w, height: view.h - 64, deviceScaleFactor: 1, mobile: false };
  const started = Date.now();
  const timeline = [];
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const check = async (expr, message) => {
    if (!(await ev(expr))) throw new Error(message + ': ' + expr);
  };
  const until = async (expr, timeout = 15000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await ev(expr)) return;
      await sleep(30);
    }
    throw new Error('fast flow timeout: ' + expr + '; state=' + JSON.stringify(await ev('({stage: GlobalState.currentStage, phase: GlobalState.part2.phase, voice: voiceNow})')));
  };
  const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...(type === 'mouseMoved' ? { buttons: 1 } : {}) });
  const tap = async (point) => { await mouse('mousePressed', point.x, point.y); await sleep(35); await mouse('mouseReleased', point.x, point.y); await sleep(40); };
  const targets = () => ev('getTouchTargets()');
  const drag = async (dx, dy, origin = { x: view.w / 2, y: view.h * 0.45 }) => {
    await mouse('mousePressed', origin.x, origin.y);
    for (let k = 1; k <= 10; k++) { await mouse('mouseMoved', origin.x + dx * k / 10, origin.y + dy * k / 10); await sleep(8); }
    await check('cur.face === 1 && bodyShape().face === 1', 'Snail turned away from the right during a drag');
    await mouse('mouseReleased', origin.x + dx, origin.y + dy);
    await sleep(60);
  };
  const hold = async () => {
    const p = (await targets()).snail;
    await mouse('mousePressed', p.x, p.y);
    await sleep(1100); // The real 900ms threshold is deliberately preserved.
    await mouse('mouseReleased', p.x, p.y);
    await sleep(40);
  };
  const stage = async (name) => {
    await until(`GlobalState.currentStage === '${name}'`);
    const seconds = +((Date.now() - started) / 1000).toFixed(1);
    timeline.push({ stage: name, seconds });
    console.log(`✓ ${name} (${seconds}s)`);
  };
  const ready = () => until('!inputLocked() && !voiceBusy()');
  const confirm = async () => {
    await until('canHoldConfirm()'); await hold();
    const cue = await ev('MemeFX.activeKey()');
    if (cue) await shot('fast-meme-' + cue);
  };

  await until("typeof setupIntro === 'function' && !!document.querySelector('.intro .title-btn') && !!document.querySelector('canvas')", 20000);
  await ev(`GlobalState.lang = ${JSON.stringify(lang)}; refreshIntroText()`);
  await until("voiceIds(currentLang()).filter(id => !VOICE_PENDING[currentLang()].includes(id)).every(id => !!voiceClips[currentLang()][id])", 20000);
  await ev(`(${installFastMode.toString()})()`);
  await stage('INIT');
  await until('MemeFX.ready()');
  await shot('fast-00-intro');
  await ev("document.querySelector('.intro .title-btn').click()");
  await stage('PART1_VOLUME');
  await check('!inputLocked() && voiceBusy()', 'Guide must allow gestures');
  const value = await ev('GlobalState.part1.control');
  await drag(0, -150);
  await check(`GlobalState.part1.control !== ${value}`, 'Swipe during guide must change the value');
  await ready();
  await shot('fast-01-volume-ready');
  await confirm();

  for (const name of ['PART1_LOW', 'PART1_HIGH']) {
    await stage(name); await ready(); await drag(0, -220); await confirm();
  }
  await stage('PART1_REGISTER');
  await ready();
  await until('!GlobalState.part1.register.isAutoPlaying');
  await ready();
  if(lang==='en') {
    await check("JSON.stringify(__fastFlow.voices.filter(x=>x.stage==='PART1_REGISTER').map(x=>x.id)) === JSON.stringify(['m4-1','m4-2','m4-4'])", 'Removed English replay guide still played');
    await check("['m4-3','4-4','4-7','4-8','5-3','5-6','5-8'].every(id=>voiceText(id)==='')", 'Removed English replay copy is still present');
  }
  await check("JSON.stringify(registerLetters()) === JSON.stringify(['A','B','C'])", 'Wrong register layout labels');
  await check(`JSON.stringify(__fastFlow.melodies.slice(0, 3)) === '${JSON.stringify(['MID', 'LOW', 'HIGH'])}'`, 'Wrong initial melody order');
  await tap((await targets()).spots[2]);
  await until('GlobalState.part1.register.playingCard < 0');
  await shot('fast-04-register');
  await confirm();

  await stage('PART2_SENSITIVITY'); await ready();
  await hold();
  await check("GlobalState.currentStage === 'PART2_SENSITIVITY'", 'Sensitivity confirmed without adjustment');
  await drag(220, 0);
  await check("GlobalState.currentStage === 'PART2_SENSITIVITY' && GlobalState.part2.phase === 'adjusting'", 'Sensitivity confirmed on release');
  await confirm();
  await stage('PART2_CENTER');
  await check("prepareCenter().then(assets => assets.voice.numberOfChannels === 1)", 'Center must rotate one mono source');
  for (let i = 0; i < 2; i++) {
    await until("GlobalState.part2.phase === 'adjusting'");
    await drag(i ? -180 : 150, 0); await confirm();
  }

  await stage('PART2_EAR');
  for (let i = 1; i <= 3; i++) {
    await until(`GlobalState.part2.phase === 'answer' && GlobalState.part2.trial.index === ${i}`);
    if (i === 1) {
      await shot('fast-07-ear');
      await drag(45, 0);
      await check("GlobalState.part2.phase === 'answer' && GlobalState.part2.trial.index === 1", 'Small drag answered the ear trial');
      await sleep(350); // Let the released snail/feelers settle before sampling the touch target.
      const replayTargets = await targets();
      const antenna = replayTargets.antenna;
      const visible = antenna && antenna.x > 20 && antenna.x < 724 && antenna.y > 20 && antenna.y < 1113;
      await tap(visible ? antenna : replayTargets.snail);
      if(lang==='en') {
        await check("!canReplay() && !canReplayPart2() && GlobalState.part2.replayLeft===0 && GlobalState.part2.phase==='answer'", 'English feeler tap replayed the trial');
        await tap((await targets()).snail);
        await check("GlobalState.part2.phase==='answer' && GlobalState.part2.trial.index===1", 'English body tap replayed the trial');
      } else {
        await check('GlobalState.part2.replayLeft === 0', 'Replay was not consumed');
        await until("GlobalState.part2.phase === 'answer'");
      }
    }
    await drag(i === 2 ? 340 : -340, 0);
  }
  await stage('PART2_PITCH');
  for (let i = 1; i <= 5; i++) {
    await until(`GlobalState.part2.phase === 'answer' && GlobalState.part2.trial.index === ${i}`);
    if (i === 1) {
      if(lang==='en') {
        await check('!canReplayPart2() && GlobalState.part2.replayLeft===0', 'English pitch replay is enabled');
        await tap((await targets()).antenna);
        await check("GlobalState.part2.phase==='answer' && GlobalState.part2.trial.index===1", 'English pitch feeler tap replayed the trial');
      }
      await shot('fast-08-pitch');
    }
    const order = await ev('GlobalState.part2.trial.order');
    const direction = (order === 'AB' ? -1 : 1) * (i === 4 ? -1 : 1);
    await drag(direction * 340, 0);
  }
  await until("MemeFX.activeKey() === 'reveal'");
  await sleep(180); await shot('fast-meme-reveal');
  await stage('RESULT');
  await check('GlobalState.psychoProfile.raw.center.validN === 2 && GlobalState.psychoProfile.raw.octave.answers.length === 3 && GlobalState.psychoProfile.raw.f0.answers.length === 5', 'Wrong trial counts');
  await check("!!window.EAR_RESULT && !!localStorage.getItem('svart.earProfile')", 'Result was not saved');
  await check("GlobalState.part1.resultPhase === 'tease' && !canHoldConfirm()", 'Result must start with the code tease and stay locked');
  await shot('fast-09-tease');
  await until("GlobalState.part1.resultPhase === 'code'"); await sleep(120); await shot('fast-09-code');
  await until("GlobalState.part1.resultPhase === 'list'");
  await check('!canHoldConfirm()', 'Analysis could be skipped before the music guide');
  await ev('document.querySelector(".analysis-next").click()');
  await check("GlobalState.currentStage === 'RESULT' && document.querySelector('.analysis-next').hidden", 'Text click skipped the report before it was ready');
  await until("GlobalState.part1.resultPhase === 'ready'");
  await ready();
  await check("__fastFlow.voices.every(x => x.id.startsWith('m'))", 'Legacy guide played');
  await check('__fastFlow.codes.length === 1 && __fastFlow.codes[0].finished && __fastFlow.codes[0].lang === currentLang() && __fastFlow.codes[0].code === getFullEarCode(GlobalState.userEQProfile, GlobalState.psychoProfile)', 'Result code voice did not complete');
  await check("__fastFlow.voices.every(x => !/drum\\s*roll|드럼\\s*롤/i.test(voiceText(x.id)))", 'Production direction leaked into subtitles');
  // ⑥ restores both recorded 'middle' instructions in the original order (11/17).
  await check(`JSON.stringify(__fastFlow.voices.filter(x => x.stage === 'PART2_CENTER').map(x => x.id)) === '["m5-5","m6-1","m6-2","m6-4","m6-3"]'`, 'Wrong center guide order');
  await check("!__fastFlow.buffers.some(x => x.phase === 'example')", 'Unexpected legacy example');
  // 12/02: the animal title recording (m9-a01~a11; Korean is preceded by m9-a00 '당신은…!' since 12/04) plays between the code reading and the music prompt
  await check("JSON.stringify(__fastFlow.voices.filter(x => x.stage === 'RESULT').map(x => x.id)) === JSON.stringify(['m9-1','m9-4',...(GlobalState.lang==='ko'?['m9-a00']:[]),animalVoiceId(getSnailAnalysis(GlobalState.userEQProfile,GlobalState.psychoProfile,'').animal),'m9-7'])", 'Wrong result guides');
  await check("getSnailAnalysis(GlobalState.userEQProfile,GlobalState.psychoProfile,'').items.length === 7", 'Analysis must list all seven items');
  await check("getSnailAnalysis(GlobalState.userEQProfile,{...GlobalState.psychoProfile,maxFreqHz:16000},'').items[2].includes(currentLang()==='ko'?'10대':'teenager') && !/대|years/.test(getSnailAnalysis(GlobalState.userEQProfile,{...GlobalState.psychoProfile,maxFreqHz:13900},'').items[2])", 'Age wording must appear only for the thirties and younger');
  await check("cur.shellSquare === undefined && antennaTips.length === 2", 'Shell shape must not change with the leading ear');
  // 제목은 청감 코드로 고른 동물 (11/22). 12/10부터 맞는 동물 중 하나라, 저음·고음을 모두 덜면 나무늘보가 후보에 있고 하마·돌고래·공작은 없으며 제목은 뽑힌 동물과 같아야 함
  await check(`(() => { const p = {...GlobalState.userEQProfile,lowShelf:{gain:-10},highShelf:{gain:-10}}, ps = {...GlobalState.psychoProfile,maxFreqHz:12000}; const r = getSnailAnalysis(p, ps, ''), fits = SnailAnimal.candidates(getFullEarCode(p, ps)), a = fits.find(x => x.id === r.animal), ids = fits.map(x => x.id); return ids.includes('SLOTH') && !ids.some(id => ['HIPPO','DOLPHIN','PEACOCK','BAT'].includes(id)) && !!a && r.title.includes(${lang === 'en'} ? a.en + ' Snail!' : '당신은 ' + a.ko + ' 달팽이예요!') && !!r.line; })()`, 'Animal title is wrong');
  await check(`(() => { const r = getSnailAnalysis(GlobalState.userEQProfile, GlobalState.psychoProfile, ''); return r.animal === SnailAnimal.fromCode(EAR_RESULT.code).id; })()`, 'Animal differs from the one the code gives the tower');
  // 행동 한 줄: 결과 화면에서만 계산하고 저장·전송하지 않음
  await check(`(() => { const st = getBehaviourStats(), b = getBehaviourLine(st); return !!b && st.adjustSec >= 0 && st.sweeps > 0 && st.answerSec > 0 && !JSON.stringify(EAR_RESULT).includes(b.id) && !('behaviour' in EAR_RESULT) && !JSON.stringify(EarSchema.buildDoc(EAR_RESULT, 'ABCDEFGHJK')).includes('adjust'); })()`, 'Behaviour line missing or stored');
  await shot('fast-09-analysis');
  await check('!canHoldConfirm() && !document.querySelector(".analysis-next").hidden', 'Analysis must continue by clicking its text');
  const beforePet = await ev('({x:cur.cx,y:cur.groundY,profile:JSON.stringify(GlobalState.userEQProfile)})');
  const pet = (await targets()).snail;
  await mouse('mousePressed', pet.x, pet.y);
  await sleep(1100);
  await check("GlobalState.currentStage === 'RESULT' && cur.press > 0.8", 'Holding the snail must only squash it');
  await mouse('mouseMoved', pet.x + 120, pet.y - 35);
  await sleep(180); await shot('fast-09-petting');
  await check(`Math.abs(cur.cx-${beforePet.x}) < 1 && Math.abs(cur.groundY-${beforePet.y}) < 1 && JSON.stringify(GlobalState.userEQProfile) === ${JSON.stringify(beforePet.profile)}`, 'Petting moved the snail or changed the result');
  await mouse('mouseReleased', pet.x + 120, pet.y - 35);
  await sleep(700);
  await check("GlobalState.currentStage === 'RESULT' && cur.press < 0.05", 'Petting failed to release');
  await send('Emulation.setDeviceMetricsOverride', ALT);
  await sleep(500); await shot('fast-09-analysis-toolbar');
  await send('Emulation.setDeviceMetricsOverride', BASE);
  await sleep(500);
  await tap((await targets()).analysisNext); await stage('MUSIC'); await ready();
  await check("__fastFlow.voices.some(x => x.stage === 'MUSIC' && x.id === 'm9-3')", 'Missing music guide');
  await check(`JSON.stringify(TOUR_PLACES.map(p=>t(p.labelKey))) === ${JSON.stringify(JSON.stringify(lang==='en'
    ? ['WONWOORI','Felix Kubin','WONWOORI × Felix Kubin','Sounds of Danghyeoncheon Stream','Sounds of Junggye Station subway','Sounds outside Buk-Seoul Museum of Art']
    : ['원우리','펠릭스 쿠빈','원우리 × 펠릭스 쿠빈','당현천 소리','중계역 지하철 소리','북서울미술관 앞 소리']))}`, 'Wrong localized track labels');
  await check("new Set(TOUR_PLACES.map(p => p.key)).size === 6 && !/EQ/.test(t('result.eqMine')) && !/EQ/.test(t('hint.result1'))", 'Music page must offer six sounds and no EQ wording');
  await check(`JSON.stringify(TOUR_PLACES.slice(0, 3).map(p=>t(p.titleKey))) === ${JSON.stringify(JSON.stringify(lang==='en' ? ['Adaptive Response','Scintillating Registers','Register Response'] : ['<전극 응답>','<반짝이는 레지스터>','<레지스터 응답>']))}`, 'Wrong track titles on artist buttons');
  // Snail colour: rainbow from a random start per visitor, turned by the ⑥ result; the same hue is what gets sent to the tower.
  await check("(() => { const p = GlobalState.psychoProfile; return typeof p.hueDeg === 'number' && p.hueDeg >= 0 && p.hueDeg < 360 && Math.abs(p.hueDeg - snailHueDeg(p.centerDeg)) < 1e-6 && EarSchema.profileFromResult(EAR_RESULT).hueDeg === p.hueDeg && typeof SNAIL_PALETTE === 'undefined'; })()", 'Snail hue missing or not sent');
  await check('!towerPromptOn()', 'Tower prompt shown too early');
  for (const i of [5, 2, 0, 3, 4, 1]) {
    await tap((await targets()).tracks[i]);
    await check(`GlobalState.tour.index === ${i} && GlobalState.tour.pinned`, 'Track selection failed');
    await until('Math.abs(cur.cx - targetParams(calculateUILayout()).cx) < 3');
  }
  await shot('fast-10-music');
  await send('Emulation.setDeviceMetricsOverride', ALT);
  await sleep(500); await shot('fast-10-music-toolbar');
  await send('Emulation.setDeviceMetricsOverride', BASE);
  await sleep(500);
  const b = (await targets()).eqSlider;
  await tap({ x: b.x0 + (b.x1 - b.x0) * 0.25, y: b.y });
  await check('Math.abs(GlobalState.part1.eqMix - 0.25) < 0.02', 'EQ slider did not respond');
  if (lang === 'ko') await ev("window.svartCloud = { ...(window.svartCloud || {}), sendEar: () => 'ABCDEFGHJK' }");
  // Short decoded fixtures exercise actual source-ended sequencing for the three artist tracks (12/03; the Bukseoul sounds are optional).
  await ev(`hushVoice(); GlobalState.tour.completed=[];
    TOUR_PLACES.forEach(p => { sampleSources[p.key].buffer = getAudioContext().createBuffer(1,22050,44100); });
    selectTourPlace(0);`);
  // 12/06: the three artist tracks end in a choice (send / keep listening) while the music keeps going
  await until('towerPromptOn() && !musicChoice.hidden', 15000);
  await check('[0,1,2].every(i => GlobalState.tour.completed.includes(i)) && GlobalState.tour.completed.length === 3 && GlobalState.tour.sendAt === null', 'The three artist tracks (only) must finish before the choice');
  await check('musicSend.hidden && musicChoice.querySelector(".send").textContent === t("music.choiceSend") && musicChoice.querySelector(".stay").textContent === t("music.choiceStay")', 'Choice buttons not shown');
  await sleep(300); await shot('fast-10b-choice');
  await check('GlobalState.tour.index === 3 || GlobalState.tour.completed.includes(3)', 'Music must keep playing (next sound) while the choice is open');
  await until('musicButtonsReady()', 5000);
  await tap(await ev(`(() => { const r = musicChoice.querySelector('.send').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`));
  await until('GlobalState.tour.sendAt !== null', 5000);
  await until('sendPortal() && sendPortal().open > 0.9'); await shot('fast-11-portal');
  await until('sendPortal() && sendPortal().swallow > 0.5');
  await check('Math.abs(lastShape.cx - sendPortal().x) < cur.R0 * 2', 'Snail did not reach the portal');
  // QR · credits card: ko run has an ear ID and a code, en run (localhost, no upload) has the code only.
  await until("towerCard && !towerCard.hidden");
  await check(`(() => { const u = new URL(towerCardUrl); const id = u.searchParams.get('ear');
    return u.origin + u.pathname === CloudConfig.MOBILE_URL && u.searchParams.get('code') === EAR_RESULT.code && Number(u.searchParams.get('hue')) === Math.round(EAR_RESULT.psychoProfile.hueDeg) % 360
      && (${lang === 'ko'} ? id === 'ABCDEFGHJK' && GlobalState.tour.earId === id : id === null)
      && u.searchParams.get('lang') === (${lang === 'en'} ? 'en' : null); })()`, 'Wrong QR link');
  await check("!!towerCard.querySelector('.tower-qr img, .tower-qr canvas') && towerCard.querySelector('.tower-lead').textContent === t('tower.scan')", 'QR or scan guide missing');
  await check(`towerCard.querySelector('.tower-tracks').children.length === 3 && towerCard.querySelector('.tower-caption').textContent.includes(${JSON.stringify(lang === 'en' ? 'Commissioned by Buk-Seoul Museum of Art' : '서울시립 북서울미술관 제작지원')})`, 'Credits missing');
  await send('Emulation.setDeviceMetricsOverride', ALT);
  await sleep(700); await shot('fast-11-tower-card-toolbar');
  await check("(() => { const c = towerCard.querySelector('.tower-credits').getBoundingClientRect(), q = towerCard.querySelector('.tower-qr').getBoundingClientRect(); return c.top >= 0 && c.bottom <= innerHeight && q.width > 180 && q.bottom <= innerHeight; })()", 'Tower card does not fit the landscape screen');
  await send('Emulation.setDeviceMetricsOverride', BASE);
  await sleep(1000);
  await ev('towerCard.click()');
  await check("GlobalState.currentStage === 'MUSIC'", 'Card background must not restart');
  await ev("towerCard.querySelector('.tower-home').click()");
  await stage('INIT');
  await check("towerCard.hidden && towerCardUrl === '' && !towerCard.querySelector('.tower-qr').children.length && GlobalState.tour.earId === null", 'Previous QR leaked into the next visit');
  await check('GlobalState.psychoProfile.hueDeg === null && sendPortal() === null', 'Snail colour or portal leaked into the next visit');
  await check('getBehaviourStats().adjustSec === null', 'Behaviour record leaked into the next visit');
  await until("!!document.querySelector('.intro:not(.started):not(.gone) .title-btn')"); // Wait for the next draw to show the intro before the next visitor clicks.
  await ev("document.querySelector('.intro .title-btn').click()");
  await stage('PART1_VOLUME');
  await ev('lastActivity -= (IDLE_RESET_SECONDS + 1) * 1000');
  await stage('INIT');
  await check('!isBeatOn() && !voiceBusy() && !inputLocked()', 'Idle reset did not stop audio/guides');
  await check("JSON.stringify(MemeFX.history.map(x => x.key)) === JSON.stringify(['size','shell','reveal'])", 'Wrong meme cue order');
  await check('MemeFX.history.every(x => !x.voice && x.source === null)', 'Meme SFX overlapped a guide or inspection source');
  await check('!MemeFX.busy() && !document.querySelector(".meme-pop.on")', 'Meme SFX/caption leaked after reset');
  const seconds = +((Date.now() - started) / 1000).toFixed(1);
  console.log(`FAST ×8 finished in ${seconds}s (real-time listening not tested)`);
  return { mode: 'fast', rate: 8, language: lang, seconds, timeline, realTimeAudioVerified: false };
}
