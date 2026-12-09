// 방치 리셋(모든 단계), 음성 끄기, 화면 크기 변화(주소창), 세로 화면
import { launch, visitor, sleep } from './lib.mjs';
import { execSync } from 'node:child_process';
const mode = process.argv[3];
const notes = [];
const note = (ok, text) => { notes.push((ok ? 'ok   ' : 'FAIL ') + text); console.log((ok ? '  ok   ' : '  FAIL ') + text); };
class Stop extends Error {}
const clean = (c) => c.ev(`(() => { const g = GlobalState, bad = [];
  if (g.currentStage !== 'INIT') bad.push('stage ' + g.currentStage);
  if (isBeatOn()) bad.push('beat'); if (voiceBusy()) bad.push('voice'); if (inputLocked()) bad.push('lock');
  if (backdropKey !== null) bad.push('backdrop'); if (!towerCard.hidden) bad.push('card'); if (!resultAction.hidden) bad.push('next-btn');
  if (MemeFX.busy() || document.querySelector('.meme-pop.on')) bad.push('meme'); if (g.part1.resultPhase !== null) bad.push('resultPhase');
  if (pointer) bad.push('pointer'); if (g.part2.voice) bad.push('p2voice');
  if (!document.querySelector('.intro:not(.started):not(.gone) .title-btn')) bad.push('intro hidden');
  return bad; })()`);

if (mode === 'wonwoori') {
  // 12/01 원우리 곡: ⑥ 두 답의 원 위 평균 방향 파일로 바뀌고, 감상에서 그 파일이 울리고, 다음 관람객은 정면
  const c = await launch(process.argv[2], {});
  await c.until("!!(wonwoori && wonwoori.base)", 30000);
  note(Math.abs(await c.ev('sampleSources.wonwoori.duration()') - 187.437) < 0.05, '정면(az000) 미리 받음, 187.4초');
  note(await c.ev("[wonwooriAzFromCenter({trials:[{ok:true,angle:30},{ok:true,angle:50}]}), wonwooriAzFromCenter({trials:[{ok:true,angle:170},{ok:true,angle:-170}]}), wonwooriAzFromCenter({trials:[{ok:true,angle:90},{ok:true,angle:-90}]}), wonwooriAzFromCenter({trials:[{ok:true,angle:-44},{ok:true,angle:-36}]}), wonwooriAzFromCenter(null)].join(',')") === '40,180,270,320,0', '방향 계산: 30·50→40, 170·−170→180(뒤), 90·−90→마지막 답 270, −44·−36→320, 없음→0');
  let want = null;
  try { await visitor(c, {
    PART2_EAR: async () => {
      want = await c.ev('wonwooriAzFromCenter(GlobalState.psychoProfile.raw.center)');
      await c.until(`wonwoori.az === ${want} && !wonwoori.pending`, 30000);
      note(true, `⑥ 답 ${JSON.stringify(await c.ev('GlobalState.psychoProfile.raw.center.trials.map(t => t.angle)'))} → az${String(want).padStart(3, '0')} 파일로 바뀜`);
      // 12/05 방향 모핑: 정면과 ⑥ 방향 사이 파일(최대 4개, 5° 간격)을 받아 둠. ⑥ 답이 정면 가까이면 사이가 없어서 검사는 60°(오른쪽)·295°(왼쪽 65°) 중 하나로 바꿔 봄
      want = Math.random() < 0.5 ? 60 : 295;
      await c.ev(`setWonwooriDirection(${want})`);
      await c.until(`wonwoori.az === ${want} && !wonwoori.pending`, 30000);
      const mids = await c.ev(`wonwooriMidAzs(${want})`);
      await c.until(`wonwoori.mids && wonwoori.mids.for === ${want} && wonwooriMidAzs(${want}).every(a => wonwoori.mids.buffers[a])`, 60000);
      note(mids.length <= 4 && mids.every(a => a % 5 === 0), `사이 방향 ${JSON.stringify(mids)} 받아 둠`);
    },
    MUSIC: async () => {
      await c.tap((await c.targets()).tracks[0]); await sleep(1500);
      note(await c.ev(`activeSourceKey === 'wonwoori' && tourAudio && !tourAudio.ended && tourAudio.source.buffer === sampleSources.wonwoori.buffer && wonwoori.az === ${want}`), '감상 원우리 칸에서 그 방향 파일이 울림');
      // 12/02 작가 요청: 다른 곡보다 +4 dB(사용자 선택), '원래 소리' = 정면 원본
      const boost = await c.ev("(() => { const b = wonwoori.base.buffer; return sampleLevels.wonwoori * measureLoudness(bufferChannels(b), b.sampleRate).kRms / LOUD_TARGET; })()");
      note(Math.abs(20 * Math.log10(boost) - 4) < 0.1, `원우리 크기 기준 대비 +${(20 * Math.log10(boost)).toFixed(1)} dB (목표 +4)`);
      if (want !== 0) {
        note(await c.ev('!!tourAudio.orig && tourAudio.orig.source.buffer === wonwoori.base.buffer'), '방향 파일과 정면 원본을 함께 재생');
        await c.ev('setResultEqMix(0)'); await sleep(400);
        const g0 = await c.ev('[tourAudio.gain.gain.value, tourAudio.orig.gain.gain.value, tourAudio.level]');
        await c.ev('setResultEqMix(1)'); await sleep(400);
        const g1 = await c.ev('[tourAudio.gain.gain.value, tourAudio.orig.gain.gain.value, tourAudio.level]');
        note(g0[0] < g0[2] * 0.02 && Math.abs(g0[1] - g0[2]) < g0[2] * 0.02, `원래 소리: 방향 ${g0[0].toFixed(3)} / 정면 ${g0[1].toFixed(3)}`);
        note(g1[1] < g1[2] * 0.02 && Math.abs(g1[0] - g1[2]) < g1[2] * 0.02, `내 귀: 방향 ${g1[0].toFixed(3)} / 정면 ${g1[1].toFixed(3)}`);
        // 모핑: 슬라이더 어디서든 이웃한 두 층만 소리 남, 크기 합은 그대로
        const n = await c.ev('tourAudio.layers.length');
        note(n === 2 + (await c.ev(`wonwooriMidAzs(${want}).length`)), `층 ${n}개 (정면 + 사이 + 내 방향)`);
        for (const m of [0, 0.3, 0.5, 0.8, 1]) {
          await c.ev(`setResultEqMix(${m})`); await sleep(400);
          const gs = await c.ev('tourAudio.layers.map(l => l.gain.gain.value)'), lvl = await c.ev('tourAudio.level');
          const on = gs.map((g, i) => g > lvl * 0.02 ? i : -1).filter(i => i >= 0);
          note(on.length <= 2 && (on.length < 2 || on[1] - on[0] === 1), `슬라이더 ${m}: 울리는 층 ${JSON.stringify(on)} (${gs.map(g => (g / lvl).toFixed(2)).join(' ')})`);
        }
        const drift = await c.ev('Math.max(...tourAudio.layers.map(l => Math.abs(l.source.buffer.duration - tourAudio.source.buffer.duration)))');
        note(drift < 0.01, `층끼리 길이 차 최대 ${drift.toFixed(4)} s`);
      }
      throw new Stop();
    } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
  await c.ev('restartFlow()'); await sleep(800);
  note(await c.ev('wonwoori.az === 0 && sampleSources.wonwoori === wonwoori.base && !wonwoori.mids'), '다음 관람객은 정면으로 돌아옴, 사이 파일 비움');
  console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
} else if (mode === 'animalvoice') {
  // 12/02 동물 제목 녹음: 분석 목록이 시작되고 제목이 떠오를 때 그 동물의 '○○ 달팽이예요!'가 울림 (한/영)
  for (const lang of ['ko', 'en']) {
    const c = await launch(process.argv[2] + '-' + lang, { lang });
    await c.until(`voiceIds('${lang}').filter(id => id.startsWith('m9-a')).every(id => voiceClips['${lang}'][id])`, 60000);
    note(await c.ev(`voiceIds('${lang}').filter(id => /^m9-a(0[1-9]|1[01])$/.test(id)).length`) === 11, `${lang}: 동물 녹음 11개 불러옴`);
    if (lang === 'ko') note(await c.ev("!!voiceClips.ko['m9-a00'] && !voiceIds('en').includes('m9-a00')"), "ko: '당신은…!'(m9-a00) 불러옴, 영어에는 없음");
    try { await visitor(c, { RESULT_START: async () => {
      await c.until("GlobalState.part1.resultPhase === 'list'", 60000);
      // 12/04 한국어는 '당신은…!'(m9-a00) 뒤 동물 제목. 자막은 처음부터 '당신은 ○○ 달팽이예요!' 한 줄
      let r = null;
      if (lang === 'ko') {
        await c.ev("window.__vlog = []; (function w() { const l = __vlog[__vlog.length - 1]; if (!l || l.id !== voiceNow) __vlog.push({ id: voiceNow, t: performance.now() }); if (__vlog.length < 40) setTimeout(w, 4); })()");
        await c.until("voiceNow === 'm9-a00'", 5000);
        const cap0 = await c.ev('voiceLine()'), title = await c.ev('getSnailAnalysis(GlobalState.userEQProfile, GlobalState.psychoProfile, GlobalState.userName).title');
        note(cap0 === title && title.startsWith('당신은 '), `ko: '당신은…!' 재생 중 자막 = 제목 한 줄 (${cap0})`);
        await c.until("voiceNow !== 'm9-a00'", 5000);
        r = await c.ev(`(() => { const a = getSnailAnalysis(GlobalState.userEQProfile, GlobalState.psychoProfile, GlobalState.userName); return { now: voiceNow, want: animalVoiceId(a.animal), title: a.title, text: voiceLine(), src: !!voiceSrc && voiceSrc.buffer === voiceClips['${lang}'][voiceNow] }; })()`);
        const caps = new Set();
        for (let i = 0; i < 6; i++) { caps.add(await c.ev('voiceLine()')); await sleep(30); }
        note(caps.size === 1 && caps.has(title), `ko: 동물 제목으로 넘어갈 때 자막이 바뀌지 않음 (${[...caps].join(' | ')})`);
        const rate = await c.ev('window.__fastFlow ? __fastFlow.rate : 1'); // 빠른 모드는 음성을 rate배로 재생
        const gap = rate * await c.ev("(() => { const i = __vlog.findIndex(x => x.id === 'm9-a00'), j = __vlog.findIndex((x, k) => k > i && x.id && x.id.startsWith('m9-a')); return __vlog[j].t - __vlog[i].t; })()");
        note(gap > 900 && gap < 1450, `ko: '당신은…!' 시작부터 동물 녹음까지 실제 속도로 ${(gap / 1000).toFixed(2)} s (녹음 0.93 s + 간격 0.2 s. 말 끝 뒤 쉼 약 0.41 s)`);
      }
      if (!r) {
        await c.until("typeof voiceNow === 'string' && voiceNow.startsWith('m9-a') && voiceNow !== 'm9-a00'", 5000);
        r = await c.ev(`(() => { const a = getSnailAnalysis(GlobalState.userEQProfile, GlobalState.psychoProfile, GlobalState.userName); return { now: voiceNow, want: animalVoiceId(a.animal), title: a.title, text: voiceLine(), src: !!voiceSrc && voiceSrc.buffer === voiceClips['${lang}'][voiceNow] }; })()`);
      }
      note(r.now === r.want && r.text === r.title && r.src, `${lang}: ${r.title} → ${r.now} 녹음 재생, 자막이 제목과 같음`);
      throw new Stop();
    } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'volume') {
  // 12/07 (2차) 사용자 결정: ①에서 고른 크기는 ① 조절 중에만, ②~⑧은 고정 −20 dB. 감상 '원래 소리' = −20 dB, '내 귀' = ± 최대 6 dB(12/07 (3차), 처음엔 4).
  // 안내(말소리)는 −3 dB. ⑧은 5번이고 한쪽으로만 밀어도 결과(코드 글자)가 나옴
  const db = (g) => 20 * Math.log10(Math.max(1e-9, g));
  for (const [pick, side] of [[-40, 0.9], [0, 0.1]]) {
    const c = await launch(process.argv[2] + '-' + (pick ? 'quiet' : 'loud'), {});
    const realRandom = Math.random;
    const master = async () => { await sleep(350); return db(await c.ev('masterGain.output.gain.value')); };
    const fixed = async (s) => { const m = await master(); note(Math.abs(m + 20) < 0.3, `① ${pick} dB 관람객: ${s} 재생 크기 ${m.toFixed(1)} dB = 고정 −20 dB`); };
    const hooks = {
      PART1_VOLUME: async () => { const m = await master(), v = db(await c.ev('GlobalState.userEQProfile.masterVolume')); note(Math.abs(m - v) < 0.3, `① 조절 중에는 고른 크기 그대로 (${m.toFixed(1)} dB)`); },
      // ①을 이 크기로 고른 셈 치고(재생 크기에 바로 걸지 않음) ②부터 고정인지 봄
      PART1_LOW: async () => { await c.ev(`GlobalState.userEQProfile.masterVolume = dbToGain(${pick})`); await fixed('②'); }, PART1_HIGH: () => fixed('③'), PART1_REGISTER: () => fixed('④'),
      PART2_CENTER: async () => {
        await fixed('⑥');
        const p2 = await c.ev('[p2Out().gain.value, P2_FIXED_GAIN]'); note(Math.abs(p2[0] - p2[1]) < 1e-6, `⑥⑦⑧ Part 2 버스 = 고정 ${db(p2[1]).toFixed(1)} dB`);
        const v = await c.ev('voiceBus ? [voiceBus.gain.value, voiceGain()] : null');
        const trim = await c.ev('GUIDE_VOICE_TRIM_DB');
        note(v && Math.abs(db(v[0]) - db(v[1]) - trim) < 0.2, `안내 말소리 버스 = 효과음 기준보다 ${trim} dB (${v && (db(v[0]) - db(v[1])).toFixed(2)} dB)`);
      },
      PART2_PITCH: async () => { Math.random = () => side; }, // ⑧ 다섯 번 모두 같은 쪽으로 밂
      RESULT_START: async () => {
        Math.random = realRandom;
        const r = await c.ev('({ n: GlobalState.psychoProfile.raw.f0.answers.length, keys: GlobalState.psychoProfile.raw.f0.answers.map(a => a.key).join(), mode: GlobalState.psychoProfile.pitchMode, code: getFullEarCode(GlobalState.userEQProfile, GlobalState.psychoProfile) })');
        note(r.n === 5 && !!r.mode && !/·\(/.test(r.code), `⑧ 5번 모두 한쪽(${r.keys})이어도 결과 ${r.mode}, 코드 ${r.code}`);
      },
      MUSIC: async () => {
        const [MUSIC_SPREAD, LIFT] = await c.ev("[MUSIC_VOLUME_SPREAD_DB, MUSIC_LEVEL_DB]");
        const base = -20 + LIFT, want = base + Math.max(-1, Math.min(1, (pick + 20) / 20)) * MUSIC_SPREAD;
        await c.ev('setResultEqMix(1)'); let m = await master(); note(Math.abs(m - want) < 0.3, `감상 '내 귀' ${m.toFixed(1)} dB = ${base} ${want >= base ? '+' : '−'} ${Math.abs(want - base).toFixed(0)} dB`);
        await c.ev('setResultEqMix(0)'); m = await master(); note(Math.abs(m - base) < 0.3, `감상 '원래 소리' ${m.toFixed(1)} dB = 고정 −20 + ${LIFT} dB`);
        await c.ev('setResultEqMix(0.5)'); m = await master(); note(Math.abs(m - (want + base) / 2) < 0.3, `슬라이더 가운데 ${m.toFixed(1)} dB (dB로 고르게)`);
        throw new Stop();
      }
    };
    try { await visitor(c, hooks); } catch (e) { if (!(e instanceof Stop)) throw e; }
    Math.random = realRandom;
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'restart') {
  // 12/07 (2차): 감상 영상이 오류로 멈추면 다시 불러옴(예전엔 검은 화면으로 남음), QR 화면에서 원우리 방향 파일을 미리 놓음,
  // 다음 관람객이 제목을 누르면 바로 시작
  const c = await launch(process.argv[2], { touch: true });
  const vid = (k) => c.ev(`(() => { const v = backdropVideos['${k}']; return { err: !!v.error, rs: v.readyState, paused: v.paused, t: v.currentTime }; })()`);
  await visitor(c, {
    MUSIC: async () => {
      await c.ev('selectTourPlace(3)'); await sleep(1500);
      note((await vid('water')).t > 0.3, '당현천 영상 재생');
      await c.ev(`backdropVideos.water.src = 'data:video/mp4;base64,AAAA'`); await sleep(800);
      note((await vid('water')).err, '망가진 영상 → 오류 상태');
      await c.until("!backdropVideos.water.error && !backdropVideos.water.paused && backdropVideos.water.currentTime > 0.3", 8000);
      note(true, '오류 난 당현천 영상이 몇 초 안에 원래 주소로 다시 재생');
      await c.ev('selectTourPlace(0)'); await sleep(500);
      await c.ev('setWonwooriDirection(90)'); await c.until('wonwoori.az === 90 || (!!wonwoori.pending && wonwoori.pending.az === 90)', 20000); await sleep(500);
    },
    CARD: async () => {
      await sleep(300);
      note(await c.ev('wonwoori.az === 0 && wonwoori.mids === null && sampleSources.wonwoori === wonwoori.base'), 'QR 화면이 뜨면 원우리 방향 파일을 미리 놓음(정면만 남김)');
    }
  });
  await c.until("!!document.querySelector('.intro:not(.started):not(.gone) .title-btn')");
  await sleep(300);
  const t0 = await c.ev(`(() => { window.__clickAt = null; document.querySelector('.intro').addEventListener('click', () => { __clickAt = performance.now(); }, { once: true, capture: true }); return performance.now(); })()`);
  await c.tap(await c.center('.intro .title-btn')); await sleep(600);
  const r = await c.ev(`({ d: __clickAt && __clickAt - ${t0}, stage: GlobalState.currentStage })`);
  note(r.d !== null && r.d < 300 && r.stage === 'NAMED', `다음 관람객 제목 터치 → ${Math.round(r.d)} ms 만에 시작 (${r.stage})`);
  console.log('errors:', c.errors.length ? c.errors : 'none'); c.close();
} else if (mode === 'memevoice') {
  // 12/07 (2차) 작가 QC: ①에서 안내 중(m1-1·m1-3) 꾹 눌러 넘기면 다음 화면에서 앞 화면 안내 말머리가 들림.
  // 원인: 확정 뒤 밈 화면 동안 단계가 그대로라 확정 안내(m1-3)가 새로 시작됨. 전환 중에는 어떤 안내도 시작하지 않아야 함
  for (const lang of ['ko', 'en']) {
    const c = await launch(process.argv[2] + '-' + lang, { lang });
    const watch = async (label) => {
      const seen = new Set(); const t = Date.now();
      await c.until('MemeFX.busy()', 3000);
      while (await c.ev('MemeFX.busy()') && Date.now() - t < 6000) { const v = await c.ev('voiceNow'); if (v) seen.add(v); await sleep(50); }
      const next = await c.ev('[GlobalState.currentStage, voiceNow]');
      note(seen.size === 0, `${lang} ${label}: 밈 화면 동안 안내 없음 (${JSON.stringify([...seen])}), 다음 화면 첫 안내 ${next[1]} (${next[0]})`);
    };
    const hooks = {
      PART1_VOLUME: async () => {
        // 첫 안내(m1-1) 중에 쓸고 바로 꾹 → 확정. 그 뒤 쉬는 동안 m1-3이 나올 조건(1.5초)이 밈 화면 안에서 채워짐
        await c.drag(0, -200); await c.drag(0, 160);
        note(await c.ev('voiceBusy()'), `${lang}: 안내가 나오는 중에 꾹 눌러 넘김 (${await c.ev('voiceNow')})`);
        await c.confirm(); await watch('① → ②');
      },
      PART1_REGISTER: async () => {
        await c.until('!GlobalState.part1.register.isAutoPlaying'); await c.ready();
        await c.tap((await c.targets()).spots[1]); await c.until('GlobalState.part1.register.playingCard < 0');
        await c.confirm(); await watch('④ → ⑤');
        throw new Stop();
      }
    };
    try { await visitor(c, hooks); } catch (e) { if (!(e instanceof Stop)) throw e; }
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'memrelease') {
  // 12/07 (2차) 작가 요청: 원우리 6곡 모핑(정면 + 사이 4 + 내 방향)은 그대로 두고, QR·크레딧 화면에서 방향 파일들을 놓는(램 비우기) 동작이 문제없는지.
  // 관람객 3명 연속: 감상에서 원우리 층이 다 울리는지 → QR 화면에서 정면만 남기고 놓는지 → 다음 관람객도 다시 받아 6층으로 우는지, 메모리가 쌓이지 않는지
  const c = await launch(process.argv[2], {});
  const rssMb = () => { // 이 크롬과 자식 프로세스(렌더러·오디오) 메모리 합
    const rows = execSync('ps -axo pid=,ppid=,rss=').toString().trim().split('\n').map(l => l.trim().split(/\s+/).map(Number));
    const kids = new Set([c.pid]); let grew = true;
    while (grew) { grew = false; for (const [pid, ppid] of rows) if (kids.has(ppid) && !kids.has(pid)) { kids.add(pid); grew = true; } }
    return Math.round(rows.filter(([pid]) => kids.has(pid)).reduce((a, [, , rss]) => a + rss, 0) / 1024);
  };
  const gcRss = async () => { await c.ev('typeof gc === "function" && (gc(), gc())'); await sleep(1500); await c.ev('typeof gc === "function" && gc()'); await sleep(500); return rssMb(); };
  const rows = [];
  for (let k = 0; k < 3; k++) {
    const want = [60, 295, 120][k];
    const row = { visitor: k + 1, az: want };
    await visitor(c, {
      PART2_EAR: async () => { // ⑥ 결과 대신 이 방향으로(사이 방향이 많이 생기게)
        await c.ev(`setWonwooriDirection(${want})`);
        await c.until(`wonwoori.az === ${want} && wonwoori.mids && wonwoori.mids.for === ${want} && wonwooriMidAzs(${want}).every(a => wonwoori.mids.buffers[a])`, 60000);
      },
      MUSIC: async () => {
        await c.tap((await c.targets()).tracks[0]); await sleep(1500);
        const n = await c.ev('tourAudio && tourAudio.layers ? tourAudio.layers.length : 0'), want6 = 2 + await c.ev(`wonwooriMidAzs(${want}).length`);
        note(n === want6 && n >= 4, `관람객 ${k + 1}: 감상 원우리 ${want}° 층 ${n}개가 함께 울림 (정면 + 사이 ${n - 2} + 내 방향)`);
        await c.ev('setResultEqMix(0.5)'); await sleep(400);
        note(await c.ev('!!tourAudio && !tourAudio.ended && tourAudio.layers.some(l => l.gain.gain.value > 0.01)'), `관람객 ${k + 1}: 슬라이더 가운데에서도 소리 남`);
        row.musicMb = await gcRss();
        // 보내기 (빠른 모드 도우미는 곡을 짧은 가짜로 바꾸므로 직접 보냄)
        await c.ev('window.__dirFile = sampleSources.wonwoori; sendToTower()');
        await c.until('towerCard && !towerCard.hidden', 15000);
        await sleep(2200); // 앞 파일은 1.5초 뒤 치움
        const st = await c.ev(`({ az: wonwoori.az, mids: wonwoori.mids, pending: !!wonwoori.pending, base: sampleSources.wonwoori === wonwoori.base,
          baseOk: !!(wonwoori.base && wonwoori.base.buffer), oldGone: __dirFile !== wonwoori.base && !__dirFile.buffer, tour: !!tourAudio, card: !towerCard.hidden })`);
        note(st.az === 0 && st.mids === null && !st.pending && st.base && st.baseOk && st.oldGone && !st.tour && st.card,
          `관람객 ${k + 1}: QR·크레딧 화면에서 방향·사이 파일을 놓고 정면만 남김 ${JSON.stringify(st)}`);
        row.cardMb = await gcRss();
        await c.ev('towerCard.querySelector(".tower-home").click()');
      }
    }, { send: false });
    await c.until("GlobalState.currentStage === 'INIT'", 10000);
    row.initMb = await gcRss();
    rows.push(row); console.log('  mem', JSON.stringify(row));
  }
  note(rows.every(r => r.cardMb < r.musicMb), `QR 화면에서 메모리가 줄어듦 (${rows.map(r => r.musicMb + '→' + r.cardMb + ' MB').join(', ')})`);
  note(rows[2].initMb - rows[0].initMb < 150, `관람객 3명 뒤 첫 화면 메모리 증가 ${rows[2].initMb - rows[0].initMb} MB (150 MB 미만이면 쌓이지 않음)`);
  // 다음 관람객이 바로 시작되는지
  await c.until("!!document.querySelector('.intro:not(.started):not(.gone) .title-btn')"); await sleep(300);
  const t0 = await c.ev(`(() => { window.__clickAt = null; document.querySelector('.intro').addEventListener('click', () => { __clickAt = performance.now(); }, { once: true, capture: true }); return performance.now(); })()`);
  await c.tap(await c.center('.intro .title-btn')); await sleep(600);
  const r = await c.ev(`({ d: __clickAt && __clickAt - ${t0}, stage: GlobalState.currentStage })`);
  note(r.d !== null && r.d < 300 && r.stage === 'NAMED', `4번째 관람객 제목 터치 → ${Math.round(r.d)} ms 만에 시작`);
  console.log('errors:', c.errors.length ? c.errors : 'none'); c.close();
} else if (mode === 'musicsend') {
  // 12/04 원우리 작가 요청: 감상 중에는 방치 초기화 없음, 맨 아래 버튼으로 언제든 QR·크레딧. ⑧ 안내 두 줄 같은 모양
  for (const [lang, touch, h] of [['ko', false, 768], ['en', true, 768], ['en', false, 704]]) {
    const c = await launch(process.argv[2] + '-' + lang + '-' + h, { lang, touch, h });
    try { await visitor(c, {
      MUSIC: async () => {
        await c.until('!musicSend.hidden', 15000);
        const r = await c.ev("(() => { const b = musicSend.querySelector('button').getBoundingClientRect(), n = musicSend.querySelector('small').getBoundingClientRect(); return { b: [b.x, b.y, b.width, b.height], n: [n.x, n.y, n.width, n.height], text: musicSend.textContent, w: innerWidth, h: innerHeight }; })()");
        note(r.b[1] + r.b[3] <= r.h && r.b[0] >= 0 && r.b[0] + r.b[2] <= r.w, `${lang}: 버튼이 화면 안 (${r.text})`);
        await c.shot('music-send');
        await c.ev('lastActivity = -1e9'); await sleep(2500);
        note(await c.ev("GlobalState.currentStage === 'MUSIC' && tourState().sendAt === null"), `${lang}: 감상 중 아무도 안 만져도(무입력 5분 넘김) 처음으로 안 감`);
        const b = await c.ev("(() => { const b = musicSend.querySelector('button').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()");
        await c.tap(b);
        await c.until('tourState().sendAt !== null', 3000);
        note(true, `${lang}: 버튼 ${touch ? '터치' : '클릭'} → 보내기 시작 (작가 곡 ${await c.ev('TOUR_REQUIRED.filter(i => (tourState().completed || []).includes(i)).length')}곡 들은 채)`);
        await c.until('!towerCard.hidden', 15000);
        note(await c.ev('musicSend.hidden'), `${lang}: QR·크레딧 화면, 버튼 사라짐`);
        const t1 = await c.ev("towerCard.querySelector('.tower-tap').textContent"); await sleep(2200);
        const t2 = await c.ev("towerCard.querySelector('.tower-tap').textContent");
        note(/[45]:\d\d/.test(t1) && t1 !== t2, `${lang}: QR 화면 남은 시간이 줄어듦 (${t1} → ${t2})`);
        await c.shot('music-send-qr');
        throw new Stop();
      } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
    await c.ev('restartFlow()'); await sleep(800);
    note(await c.ev('musicSend.hidden'), `${lang}: 다음 관람객 첫 화면에 버튼 없음`);
    note(await c.ev("GlobalState.lang === 'ko' && document.querySelector('.intro .tap').textContent === '화면을 눌러 시작해요'"), `${lang}: 다음 관람객 첫 화면은 한국어, '화면을 눌러 시작해요' 보임`);
    await c.shot('next-intro');
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'autosend') {
  // 12/07 사용자 제보 '지하철 소리에서 청감 타워로 자동으로 감'(선택지 1분 무응답 보내기가 당현천 다음 지하철 도중에 걸림).
  // 사용자 지시: 청감 타워는 반드시 버튼을 눌러야 감, 아무것도 안 만져도 초기화 없이 계속 들음. 선택지에서 곡 버튼·슬라이더를 만지면 '계속 감상'
  for (const touch of [false, true]) {
    const tag = touch ? '터치' : '마우스';
    const c = await launch(process.argv[2] + '-' + (touch ? 'touch' : 'mouse'), { touch });
    try { await visitor(c, {
      MUSIC: async () => {
        await c.ev("hushVoice(); TOUR_REQUIRED.forEach(i => tourState().completed.push(i)); tourState().towerReady = true; tourState().choiceAt = millis();");
        await sleep(400);
        note(await c.ev('!musicChoice.hidden'), `${tag}: 선택지가 뜸`);
        await c.ev('tourState().choiceAt = millis() - 600000; lastActivity = -1e9'); await sleep(2500);
        note(await c.ev("GlobalState.currentStage === 'MUSIC' && tourState().sendAt === null && !musicChoice.hidden && !!tourAudio"), `${tag}: 선택지를 10분 두고 아무도 안 만져도 보내기·초기화 없이 음악 계속`);
        await c.tap((await c.targets()).tracks[4]); await sleep(400);
        const s = await c.ev('({ idx: tourState().index, choice: tourState().choiceAt, hidden: musicChoice.hidden, sent: tourState().sendAt, free: tourState().freePlay })');
        note(s.idx === 4 && s.choice === null && s.hidden && s.sent === null && s.free, `${tag}: 선택지에서 지하철 버튼 → 계속 감상(선택지 닫힘) ${JSON.stringify(s)}`);
        // 12/07 (4차): 선택지가 닫힌 자리에 바로 'QR 받기'가 떠도, 이어 누른 손가락(두 번 톡)으로는 보내지 않음
        const q = await c.ev("(() => { const b = musicSend.querySelector('button').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()");
        await c.tap(q); await sleep(300);
        note(await c.ev('tourState().sendAt === null'), `${tag}: 선택지가 닫힌 직후 'QR 받기' 자리를 눌러도 보내지 않음`);
        await c.ev('lastActivity = -1e9'); await sleep(2000);
        note(await c.ev("GlobalState.currentStage === 'MUSIC' && tourState().sendAt === null"), `${tag}: 그 뒤에도 안 만지면 계속 감상`);
        const b = await c.ev("(() => { const b = musicSend.querySelector('button').getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()");
        await c.tap(b);
        await c.until('tourState().sendAt !== null', 3000);
        note(true, `${tag}: 'QR 받기' 버튼을 눌러야 보냄`);
        await c.until('!towerCard.hidden', 15000);
        throw new Stop();
      } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
    await c.ev('restartFlow()'); await sleep(600);
    note(await c.ev('tourState().choiceAt === null && !tourState().towerReady'), `${tag}: 다음 관람객에게 남지 않음`);
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'hp') {
  // 12/05 희언 님 요청: ?hp=번호별 P2_CAL, ⑤ 고역은 ① 볼륨과 상관없이 고정 크기 + 등청감 곡선 + 15 kHz 위 헤드폰 보정, 켜고 끌 때 페이드
  // 12/05 평탄화 EQ: 기본 켜짐(P2_CAL = 작가 'EQ 켤 때' 값 − preGain), ?eq=0이면 꺼짐(EQ 끈 값)
  const WANT = { none: '1,true,117.1,116.5', 3: '3,true,119.6,119.2', '2&eq=0': '2,false,121.8,120.3' };
  for (const hp of [null, 3, '2&eq=0']) {
    const c = await launch(process.argv[2] + '-hp' + String(hp || 'none').replace('&', '-'), { url: 'http://localhost:8765/index.html' + (hp ? '?hp=' + hp : '') });
    const cal = await c.ev('[HP_NO, HeadphoneEQ.on, +P2_CAL.toFixed(1), +P2_CAL_HIGH.toFixed(1)]');
    note(cal.join() === WANT[hp || 'none'], `?hp=${hp ?? '(없음)'} → 헤드폰 ${cal[0]}번, EQ ${cal[1] ? '켜짐' : '꺼짐'}, P2_CAL 중역 ${cal[2]} / 고역 ${cal[3]}`);
    // 실제 출력 경로를 오프라인으로 렌더: 왼쪽만·오른쪽만 사인을 넣어 그 귀의 EQ 크기만큼 바뀌는지(좌우가 바뀌지 않았는지)
    const eqr = await c.ev(`(async () => {
      const sr = 48000, out = [];
      for (const f of [150, 734, 2120, 5139, 8500]) for (const ch of [0, 1]) {
        const ctx = new OfflineAudioContext(2, sr, sr), g = AudioMix.createGraph(ctx), osc = ctx.createOscillator(), amp = ctx.createGain(), m = ctx.createChannelMerger(2);
        osc.frequency.value = f; amp.gain.value = 0.02; osc.connect(amp); amp.connect(m, 0, ch); m.connect(g.buses.program); osc.start();
        const buf = await ctx.startRendering(), d = buf.getChannelData(ch).subarray(sr / 2), o = buf.getChannelData(1 - ch).subarray(sr / 2);
        const rms = a => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
        let want = 0;
        if (HeadphoneEQ.on) for (const [bf, q, gd] of HeadphoneEQ.bands[ch ? 'right' : 'left']) {
          const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = bf; b.Q.value = q; b.gain.value = gd;
          const mag = new Float32Array(1), ph = new Float32Array(1); b.getFrequencyResponse(new Float32Array([f]), mag, ph); want += 20 * Math.log10(mag[0]);
        }
        const st = AudioMix.settings, flat = 20 * Math.log10(0.02) + st.programDb + st.driveDb + st.outputTrimDb - 3.01; // 압축기 자동 보충 게인(+2.85)과 makeupCompensationDb가 상쇄됨
        out.push({ f, ch, got: +(20 * Math.log10(rms(d)) - flat).toFixed(2), want: +want.toFixed(2), leak: +(20 * Math.log10(rms(o) + 1e-12)).toFixed(0) });
      }
      return out;
    })()`);
    note(eqr.every(r => Math.abs(r.got - r.want) < 0.3 && r.leak < -100), `출력 EQ (${cal[1] ? '켜짐' : '꺼짐'}) 귀별 실제 렌더 = 필터 계산값: ${eqr.map(r => `${r.f}Hz ${r.ch ? 'R' : 'L'} ${r.got}/${r.want}`).join(', ')}`);
    const shape = await c.ev('[8000, 10000, 11500, 13000, 16000, 18000, 20000].map(f => [f, +sensShapeDb(f).toFixed(1)])');
    note(true, `⑤ 크기 곡선(dB): ${shape.map(([f, d]) => (f / 1000) + 'k ' + d).join(', ')}`);
    try { await visitor(c, { PART2_SENSITIVITY: async () => {
      await c.until("GlobalState.part2.phase === 'adjusting' && !!sensOsc", 30000); await sleep(300);
      const r = await c.ev("(() => { const f = sensOsc.osc.frequency.value; return { f, g: sensOsc.g.gain.value, want: sensAmp(f), fixed: part2FixedBus.gain.value, part: programVolume() }; })()");
      const p2 = await c.ev('[p2Out().gain.value, P2_FIXED_GAIN, 20 * Math.log10(P2_FIXED_GAIN)]');
      note(Math.abs(p2[0] - p2[1]) < 1e-6, `⑥⑦⑧ 출력 = 고정 크기 ${p2[2].toFixed(1)} dB (① 볼륨 무관, 12/07)`);
      note(Math.abs(r.g - r.want) < r.want * 0.02 && r.fixed === 1, `⑤ ${Math.round(r.f)} Hz 크기 ${(20 * Math.log10(r.g)).toFixed(1)} dBFS = ${await c.ev("SENS.spl")} dB SPL + 곡선 − P2_CAL 고역, ① 볼륨(${(20 * Math.log10(r.part)).toFixed(1)} dB)은 안 곱함`);
      throw new Stop();
    } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'artistvideo') {
  // 12/02 쿠빈·콜라보 스펙트로그램 영상: 그 곡을 고르면 그 영상이 곡 재생 시간에 맞춰 돎
  const c = await launch(process.argv[2], {});
  try { await visitor(c, {
    MUSIC: async () => {
      for (const [i, key] of [[0, 'wonwoori'], [1, 'felix'], [2, 'collab']]) {
        await c.tap((await c.targets()).tracks[i]);
        await c.until(`backdropKey === '${key}' && tourAudio && !tourAudio.ended && tourPlace().key === '${key}'`, 20000);
        await c.until(`backdropVideos['${key}'].src.startsWith('blob:')`, 60000);
        await sleep(4000);
        const r = await c.ev(`(() => { const v = backdropVideos['${key}']; return { cls: v.className, src: v.src, dur: v.duration, vt: v.currentTime, at: tourElapsed(), paused: v.paused, op: getComputedStyle(v).opacity, f: getComputedStyle(v).filter }; })()`);
        note(Math.abs(r.vt - r.at) < 0.5 && !r.paused && r.cls.includes('artist-video') && Math.abs(r.dur - (await c.ev(`tourAudio.duration`))) < 1, // 원우리 영상은 작가 원본이 곡보다 0.47 s 짧음
          `${key}: 영상 ${r.vt.toFixed(2)} s / 곡 ${r.at.toFixed(2)} s, 길이 ${r.dur.toFixed(1)} s, 필터 ${r.f}`);
        // 곡을 중간으로 옮긴 뒤(멈춤 복구와 같은 경로) 영상이 따라오는지
        await c.ev(`(() => { tourAudio.offset = 120; tourAudio.ended = true; ensureTourAudio(); })()`);
        await sleep(2500);
        const m = await c.ev(`[backdropVideos['${key}'].currentTime, tourElapsed()]`);
        note(Math.abs(m[0] - m[1]) < 0.5, `${key}: 곡을 120초로 옮기면 영상도 ${m[0].toFixed(2)} s (곡 ${m[1].toFixed(2)} s)`);
        await c.shot(`artist-${key}`);
      }
      throw new Stop();
    } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
  console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
} else if (mode === 'curator') {
  // 12/01 큐레이터 체험 피드백: 첫 화면 어디를 눌러도 시작, ②③ 달팽이 위·대각선 쓸기, 작동 표시, ④ 달팽이 몸 톡, ⑧ 두 칸, 안내 음량 노브 없음
  for (const touch of [false, true]) {
    const c = await launch(process.argv[2], { touch }); const tag = touch ? '터치' : '마우스';
    await c.until("!!document.querySelector('.intro .title-btn')");
    await c.tap(await c.center('.intro [data-lang="en"]')); await sleep(300);
    note(await c.ev("GlobalState.currentStage === 'INIT' && !document.querySelector('.intro').classList.contains('started') && GlobalState.lang === 'en'"), `${tag}: 오른쪽 위 English를 눌러도 시작되지 않음`);
    await c.tap(await c.center('.intro [data-lang="ko"]')); await sleep(300);
    await c.tap({ x: 90, y: c.h - 90 }); await sleep(400); // 제목에서 먼 왼쪽 아래 구석
    note(await c.ev("document.querySelector('.intro').classList.contains('started')"), `${tag}: 첫 화면 구석을 눌러도 시작`);
    await c.stage('PART1_VOLUME', 15000); await c.ready(); await c.drag(0, -150); await c.confirm();
    for (const name of ['PART1_LOW', 'PART1_HIGH']) {
      await c.stage(name);
      if (name === 'PART1_LOW') {
        await c.until('voiceNow !== null', 8000);
        const run = await c.ev('voiceRun');
        await c.tap({x:c.w/2,y:c.h*.6});
        note(await c.ev(`voiceRun === ${run} && !inputLocked()`), `${tag}: 안내 중 터치로 음성 취소·입력 잠금 없음`);
      }
      await c.ready();
      note(!await c.ev('voiceSliderShown()') && !await c.ev(`hitVoiceSlider(${c.w - 120}, 60)`), `${tag} ${name}: 안내 음량 노브 없음`);
      const before = await c.ev('adjustValue'); const sh = await c.ev('lastShape.pts.reduce((a,p)=>p.x<a.x?p:a)');
      const o = name === 'PART1_LOW' ? { x: sh.x + 30, y: sh.y - 5 } : await c.ev('lastShape.headTip');
      await c.down(o); // 달팽이 위에서 시작해 대각선(약 40°)으로 천천히
      for (let k = 1; k <= 12; k++) { await c.move({ x: o.x + 7 * k, y: o.y - 6 * k }); await sleep(60); }
      await sleep(80); await c.shot(`${touch ? 'touch-' : ''}adjust-${name}`);
      const mid = await c.ev("pointer && pointer.mode");
      await c.up({ x: o.x + 84, y: o.y - 72 }); await sleep(200);
      const after = await c.ev('adjustValue');
      note(mid === 'drag' && after > before && await c.ev(`GlobalState.currentStage === '${name}'`), `${tag} ${name}: 달팽이 위에서 대각선으로 천천히 쓸어도 조절됨, 확정 안 됨 (${before.toFixed(1)} → ${after.toFixed(1)} dB)`);
      if (!(await c.ev('canConfirmAdjust()'))) await c.drag(0, -160);
      await c.confirm();
    }
    await c.stage('PART1_REGISTER'); await c.ready(); await c.until('!GlobalState.part1.register.isAutoPlaying');
    // 12/02: 고르기는 등 위(글자~몸 윤곽선 위)만, 몸 톡 = 다음으로. 안내 중에 골라도 안내가 끝나면 넘어갈 수 있어야 함
    const sp = (await c.targets()).spots; const body = await c.ev('lastShape.cy');
    const backY = x => c.ev(`bodyTopAt(${x}) - 30`);
    await c.tap({ x: sp[2].x, y: await backY(sp[2].x) }); await sleep(150);
    note(await c.ev('GlobalState.part1.register.selectedCard === 2 && voiceBusy()'), `${tag}: ④ 안내 중 등 위 C 자리 톡 → C 선택`);
    // 12/03: B도 A·C처럼 달팽이 밖(몸 아래)에서 눌림
    const below = await c.ev('Math.max(...lastShape.pts.map(p=>p.y)) + 60');
    for (const i of [1, 0, 2]) {
      await c.tap({ x: sp[i].x, y: below }); await sleep(150);
      note(await c.ev(`GlobalState.part1.register.selectedCard === ${i}`), `${tag}: ④ 몸 아래 ${'ABC'[i]} 자리 톡 → ${'ABC'[i]} 선택`);
    }
    for (const i of [0, 1]) {
      await c.tap({ x: sp[i].x, y: await backY(sp[i].x) }); await sleep(150);
      note(await c.ev(`GlobalState.part1.register.selectedCard === ${i} && GlobalState.currentStage === 'PART1_REGISTER'`), `${tag}: ④ 등 위 ${'ABC'[i]} 자리 톡 → ${'ABC'[i]} 선택, 확정 안 됨`);
    }
    // 12/03: 몸 톡으로는 넘어가지 않음, 고르는 자리(몸 밖)를 꾹 눌러도 넘어가지 않음, 몸을 꾹 = 다음 (안내 중이어도)
    // 12/05 작가 요청: 몸 위 톡도 가로 위치로 A/B/C를 고름(넘어가지는 않음)
    // 빠른 모드는 wait가 8배 빨라 playingCard가 금방 -1로 돌아오므로 playRegister 호출로 재생을 확인
    await c.ev('window._regPlays=[]; if(!window._regWrapped){const o=playRegister; playRegister=function(id){_regPlays.push(id); return o.apply(this,arguments)}; window._regWrapped=true}');
    for (const i of [0, 2]) {
      await c.tap({ x: sp[i].x, y: body }); await sleep(300);
      note(await c.ev(`GlobalState.currentStage === 'PART1_REGISTER' && GlobalState.part1.register.selectedCard === ${i} && _regPlays.at(-1) === GlobalState.part1.register.order[${i}]`), `${tag}: ④ 몸 위 ${'ABC'[i]} 쪽 톡 → ${'ABC'[i]} 선택·재생, 넘어가지 않음`);
    }
    { const p = { x: sp[1].x, y: await backY(sp[1].x) }; await c.down(p); await sleep(1200); await c.up(p); await sleep(200); }
    note(await c.ev("GlobalState.currentStage === 'PART1_REGISTER'"), `${tag}: ④ 등 위(고르는 자리)를 꾹 → 넘어가지 않음`);
    const midGuide = await c.ev('voiceBusy()');
    { const p = { x: sp[0].x, y: body }; await c.down(p); await sleep(1200); await c.up(p); }
    await c.stage('PART2_SENSITIVITY', 3000);
    note(await c.ev("GlobalState.userEQProfile.registerPeak.register === 'HIGH'"), `${tag}: ④ 몸을 꾹 → 고른 음역(C)으로 다음 단계, 꾹은 고르기를 바꾸지 않음 (안내 중: ${midGuide})`);
    if (!touch) {
      await c.until("GlobalState.part2.phase === 'adjusting'", 30000); await c.drag(200, 0); await c.confirm();
      // 12/03: ⑥ 덜 돌리고 꾹 → 옅은 고리(대기), 돌린 뒤 꾹 → 빨간 고리가 차오름
      await c.until("GlobalState.part2.phase === 'adjusting'");
      { const s = (await c.targets()).snail; await c.down(s); await sleep(400); const w = await c.ev('getHold()'); await c.up(s); await sleep(100);
        note(!!w && w.waiting === true, `⑥ 돌리기 전 꾹 → 옅은 대기 고리 (${JSON.stringify(w)})`); }
      for (let i = 0; i < 2; i++) { await c.until("GlobalState.part2.phase === 'adjusting'"); await c.drag(i ? -180 : 150, 0);
        if (i === 0) {
          // 12/03: 1회차는 안내 중이면 옅은 고리(대기), 안내가 끝나면 빨간 고리가 차오름
          const s = (await c.targets()).snail;
          if (await c.ev('voiceBusy()')) { await c.down(s); await sleep(400); const w = await c.ev('getHold()'); await c.up(s); await sleep(100); note(!!w && w.waiting, `⑥ 1회차 안내 중 꾹 → 옅은 고리, 안 넘어감`); }
          await c.ready(); await c.down(s); await sleep(500); const h = await c.ev('getHold()'); note(!!h && !h.waiting && h.progress > 0, `⑥ 1회차 안내 뒤 꾹 → 고리 차오름`); await sleep(700); await c.up(s); await sleep(100);
        } else {
          const busy = await c.ev('voiceBusy()'); await c.confirm(); note(true, `⑥ 2회차 확정 (안내 중: ${busy})`);
        } }
      for (let i = 1; i <= 3; i++) { await c.until(`GlobalState.part2.phase === 'answer' && GlobalState.part2.trial.index === ${i}`); await c.drag(340, 0); }
      await c.stage('PART2_PITCH');
      await c.until("GlobalState.part2.phase === 'playing'", 30000);
      let seen = { first: false, second: false };
      for (let k = 0; k < 120 && !(seen.first && seen.second); k++) { const st = await c.ev('part2PitchTones()'); if (st.first && !seen.first) { seen.first = true; await c.shot('pitch-first'); } if (st.second && !seen.second) { seen.second = true; await c.shot('pitch-second'); } if (st.first && st.second) break; await sleep(8); }
      note(seen.first && seen.second, `⑧ 첫 음·두 번째 음이 울릴 때 차례로 칸이 켜짐 (${JSON.stringify(seen)})`);
    }
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'sculpt') {
  // 12/02 차민휘 님 시안: ②③ 부위 떨림, 더듬이 돌아봄, 끝에서 고무줄 튕김 + 고리, 쓰는 방향 화살표, 시작 모양 잔상
  for (const touch of [false, true]) {
    const c = await launch(process.argv[2], { touch }); const tag = touch ? '터치' : '마우스', pre = touch ? 'touch-' : '';
    await c.until("!!document.querySelector('.intro .title-btn')");
    await c.tap({ x: c.w / 2, y: c.h / 2 });
    await c.stage('PART1_VOLUME', 15000); await c.ready(); await c.drag(0, -150); await c.confirm();
    for (const name of ['PART1_LOW', 'PART1_HIGH']) {
      const low = name === 'PART1_LOW', key = low ? 'LOW' : 'HIGH';
      await c.stage(name); await c.ready(); await sleep(1500);
      if (!touch) await c.shot(`sculpt-${key}-idle`);
      const idle = await c.ev('({ look: sculpt.lookB + sculpt.lookU, lookB: sculpt.lookB, lookU: sculpt.lookU, stage: sculpt.stage })');
      note(idle.stage === name && (low ? idle.lookB > 0.4 && idle.lookU < 0.05 : idle.lookU > 0.4 && idle.lookB < 0.05), `${tag} ${name}: 쉬는 동안 더듬이가 ${low ? '뒤를' : '위를'} 반쯤 봄 (${JSON.stringify(idle)})`);
      const o = { x: c.w / 2, y: c.h * 0.55 };
      await c.down(o);
      for (let k = 1; k <= 6; k++) { await c.move({ x: o.x, y: o.y - 12 * k }); await sleep(50); }
      await sleep(500);
      const mid = await c.ev('({ ghost: !!sculpt.ghost, drag: sculpt.dragging, up: sculpt.up, down: sculpt.down, look: sculpt.lookB + sculpt.lookU, wob: lastShape.pts.some(p => p.wt !== undefined) })');
      if (!touch) await c.shot(`sculpt-${key}-drag-up`);
      note(mid.ghost && mid.drag && mid.up > 0.8 && mid.down < 0.2 && mid.look > 0.8, `${tag} ${name}: 쓰는 동안 시작 모양 잔상, 위 화살표만 밝음, 더듬이가 쳐다봄 (${JSON.stringify(mid)})`);
      // 끝까지 밀고 더 밀기
      let y = o.y - 72;
      for (let k = 0; k < 24; k++) { y -= 14; await c.move({ x: o.x, y: Math.max(4, y) }); await sleep(30); }
      await sleep(60);
      const end = await c.ev('({ v: adjustValue, over: GlobalState.part1.overshoot, stretch: sculpt.stretch, ring: sculpt.hit })');
      if (!touch) await c.shot(`sculpt-${key}-stretch`);
      note(end.v === 10 && end.over > 0.3 && end.stretch > 0.01 && Math.abs(end.stretch - 0.16 * Math.tanh(end.over * 0.22)) < 0.01 && end.ring, // 시작값이 무작위라 넘친 양이 매번 달라 공식대로 늘어나는지 봄 (12/05)
         `${tag} ${name}: 끝에서 더 밀면 값은 +10에서 멈추고 몸이 늘어나며 고리 (${JSON.stringify(end)})`);
      await c.up({ x: o.x, y: Math.max(4, y) }); await sleep(900);
      const back = await c.ev('({ stretch: sculpt.stretch, ghost: !!sculpt.ghost, v: adjustValue })');
      note(Math.abs(back.stretch) < 0.02 && back.v === 10, `${tag} ${name}: 손을 떼면 고무줄처럼 돌아옴 (${JSON.stringify(back)})`);
      await sleep(600);
      note(!(await c.ev('!!sculpt.ghost')), `${tag} ${name}: 잔상은 손을 떼고 1.2초 안에 사라짐`);
      // 반대로 내리면 바로 값이 움직임 (죽은 구간 없음)
      await c.down(o); await c.move({ x: o.x, y: o.y + 30 }); await sleep(50); await c.move({ x: o.x, y: o.y + 60 }); await sleep(300);
      const dn = await c.ev('({ v: adjustValue, down: sculpt.down, over: GlobalState.part1.overshoot })');
      if (!touch && low) await c.shot(`sculpt-${key}-drag-down`);
      await c.up({ x: o.x, y: o.y + 60 }); await sleep(200);
      note(dn.v < 10 && dn.down > 0.5 && dn.over === 0, `${tag} ${name}: 끝에서 반대로 쓸면 바로 값이 내려가고 아래 화살표가 밝음 (${JSON.stringify(dn)})`);
      if (!(await c.ev('canConfirmAdjust()'))) await c.drag(0, -160);
      await c.confirm();
    }
    await c.stage('PART1_REGISTER');
    note(await c.ev('sculpt.stage === null && sculpt.lookB < 0.5'), `${tag}: ④로 넘어가면 효과가 꺼짐`);
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'burnin') {
  // 첫 화면 잔상 대책(12/01): 글자가 천천히 움직이고, 5분 방치마다 흰 화면 2초. 흰 화면을 눌러도 시작되지 않음
  for (const touch of [false, true]) {
    const c = await launch(process.argv[2], { touch });
    await c.until("!!document.querySelector('.burnin-flash')");
    const t1 = await c.ev("document.querySelector('.intro').style.transform"); await sleep(1500);
    const t2 = await c.ev("document.querySelector('.intro').style.transform");
    note(t1 && t2 && t1 !== t2, `${touch ? '터치' : '마우스'}: 첫 화면 글자가 천천히 움직임 (${t1} → ${t2})`);
    await sleep(300);
    note(!await c.ev("document.querySelector('.burnin-flash').classList.contains('on')"), '5분 전에는 흰 화면 없음');
    await c.ev('burnin.since -= BURNIN_FLASH_EVERY_MS'); await sleep(700);
    note(await c.ev("document.querySelector('.burnin-flash').classList.contains('on')"), '5분 지나면 흰 화면');
    await c.shot('burnin-flash' + (touch ? '-touch' : ''));
    await c.tap({ x: c.w / 2, y: c.h / 2 }); await sleep(700);
    note(!await c.ev("document.querySelector('.burnin-flash').classList.contains('on')") && await c.ev("GlobalState.currentStage") === 'INIT' && !await c.ev("document.querySelector('.intro').classList.contains('started')"), '흰 화면을 누르면 사라지고 검사는 시작되지 않음');
    await c.ev('burnin.since -= BURNIN_FLASH_EVERY_MS'); await sleep(2600);
    note(!await c.ev("document.querySelector('.burnin-flash').classList.contains('on')"), '안 누르면 약 2초 뒤 저절로 사라짐');
    await visitor(c, { PART1_VOLUME: async () => {
      await c.ev('burnin.since -= BURNIN_FLASH_EVERY_MS * 2'); await sleep(500);
      note(!await c.ev("document.querySelector('.burnin-flash').classList.contains('on')"), '검사 중에는 흰 화면 없음');
      throw new Stop(); } }).catch(e => { if (!(e instanceof Stop)) throw e; });
    await c.ev('restartFlow()'); await sleep(800);
    note(await c.ev("GlobalState.currentStage") === 'INIT', '다음 관람객 첫 화면으로 돌아옴');
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'adminreset') {
  // 숨은 초기화(12/01): 검사 화면 왼쪽 위 'PART 1  1 / 8'을 연달아 10번 누르면 첫 화면. 9번·느리게 누르면 그대로
  for (const touch of [false, true]) {
    const c = await launch(process.argv[2], { touch });
    const label = { x: 60, y: 40 };
    for (const s of ['PART1_VOLUME', 'PART2_SENSITIVITY', 'PART2_PITCH']) {
      try { await visitor(c, { [s]: async () => {
        const locked = await c.ev('inputLocked()');
        for (let i = 0; i < 9; i++) await c.tap(label);
        const after9 = await c.ev('GlobalState.currentStage');
        await sleep(1700); await c.tap(label); // 사이가 1.5초를 넘으면 처음부터 다시 셈
        const afterSlow = await c.ev('GlobalState.currentStage');
        for (let i = 0; i < 9; i++) await c.tap(label);
        await sleep(300);
        note(after9 === s && afterSlow === s && await c.ev("GlobalState.currentStage") === 'INIT', `${touch ? '터치' : '마우스'} ${s}${locked ? '(안내 중)' : ''}: 9번 → ${after9}, 느리게 → ${afterSlow}, 10번 연달아 → 첫 화면`);
        throw new Stop(); } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
      await sleep(400); const bad = await clean(c);
      note(!bad.length, `  초기화 뒤 남은 것: ${bad.join(', ') || '없음'}`);
    }
    note(await c.ev('IDLE_RESET_SECONDS') === 300, '방치 리셋 5분(300초)');
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
} else if (mode === 'idle') {
  const c = await launch(process.argv[2], {});
  const stages = ['PART1_VOLUME', 'PART1_LOW', 'PART1_HIGH', 'PART1_REGISTER', 'PART2_SENSITIVITY', 'PART2_CENTER', 'PART2_EAR', 'PART2_PITCH', 'RESULT_START', 'RESULT', 'MUSIC'];
  for (const s of stages) {
    const hooks = { [s]: async () => {
      if (s === 'MUSIC') { await c.tap((await c.targets()).tracks[4]); await sleep(300); }
      if (s === 'PART2_EAR') { const o = { x: c.w / 2, y: c.h * 0.45 }; await c.down(o); await c.move({ x: o.x + 80, y: o.y }); await c.up({ x: o.x + 80, y: o.y }); } // 덜 민 채로 떠남
      await c.ev('lastActivity -= (IDLE_RESET_SECONDS + 1) * 1000');
      if (s === 'MUSIC') {
        await sleep(500);
        note(await c.ev("GlobalState.currentStage === 'MUSIC' && !!tourAudio && !tourAudio.ended"), '감상 중에는 5분 무입력이어도 재생 유지');
        await c.ev('restartFlow()');
      }
      await c.stage('INIT', 3000); throw new Stop();
    } };
    try { await visitor(c, hooks); } catch (e) { if (!(e instanceof Stop)) throw e; }
    await sleep(400);
    const bad = await clean(c);
    await sleep(2500); // 늦게 도는 타이머(분석 화면 순서, 검사음)가 첫 화면을 건드리지 않는지
    const bad2 = await clean(c);
    const sound = await c.ev('(() => { const a = GlobalState.audioNodes.amplitude; return a ? a.getLevel() : 0; })()');
    note(!bad.length && !bad2.length, `${s} 정리 후 첫 화면 (남은 것: ${[...bad, ...bad2].join(', ') || '없음'}, 2.5초 뒤 출력 레벨 ${sound.toFixed(4)})`);
  }
  // 누르고 있는 동안에는 방치로 치지 않음, 떼면 그때부터 다시 셈
  try { await visitor(c, { PART1_VOLUME: async () => {
    const p = (await c.targets()).snail; await c.down(p); await c.ev('lastActivity -= (IDLE_RESET_SECONDS + 1) * 1000'); await sleep(300);
    const s1 = await c.ev('GlobalState.currentStage'); await c.up(p); await sleep(300); const s2 = await c.ev('GlobalState.currentStage');
    note(s1 === 'PART1_VOLUME' && s2 === 'PART1_VOLUME', `손가락을 대고 있는 동안에는 방치 리셋 안 함 (${s1} → 뗀 뒤 ${s2})`);
    throw new Stop(); } }); } catch (e) { if (!(e instanceof Stop)) throw e; }
  await c.ev('restartFlow()'); await sleep(500);
  // 방치 뒤에도 다음 관람객이 끝까지 감
  await visitor(c); note(true, '방치 리셋 11번 뒤 다음 관람객 완주');
  console.log('errors:', c.errors.length ? c.errors : 'none'); c.close();
}

if (mode === 'voiceoff') {
  for (const lang of ['ko', 'en']) {
    const c = await launch(process.argv[2] + '-' + lang, { lang });
    await c.ev("document.querySelector('.intro .spk').click()");
    note(await c.ev('GlobalState.voiceOn === false'), `${lang}: 첫 화면에서 음성 끔`);
    let subtitles = 0, voiced = 0;
    const poll = setInterval(async () => { try { const r = await c.ev('({ line: voiceLine(), gain: voiceBus ? voiceBus.gain.value : 0 })'); if (r.line) subtitles++; if (r.gain > 0.001) voiced++; } catch {} }, 150);
    await visitor(c, { MUSIC: async () => { await c.shot('voiceoff-music'); }, PART1_LOW: async () => { await sleep(50); } });
    clearInterval(poll);
    note(subtitles > 20 && voiced === 0, `${lang}: 음성 끄고 완주. 자막 관측 ${subtitles}회, 음성 게인이 0보다 컸던 횟수 ${voiced}회`);
    await sleep(600);
    note(await c.ev('GlobalState.voiceOn === true && !document.querySelector(".intro .spk").classList.contains("muted")'), `${lang}: 다음 관람객에게는 음성이 다시 켜짐`);
    note(await c.ev("GlobalState.lang === 'ko' && document.querySelector('.intro [data-lang=ko]').classList.contains('on')"), `${lang}: 다음 관람객의 첫 화면은 한국어 (12/05부터)`);
    console.log('errors:', c.errors.length ? c.errors : 'none'); c.close(); await sleep(500);
  }
}

if (mode === 'resize') {
  const c = await launch(process.argv[2], { touch: true });
  const set = (w, h) => c.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
  const hooks = {};
  for (const s of ['PART1_VOLUME', 'PART1_LOW', 'PART1_HIGH', 'PART1_REGISTER', 'PART2_SENSITIVITY', 'PART2_CENTER', 'PART2_EAR', 'PART2_PITCH', 'RESULT', 'MUSIC', 'CARD']) hooks[s] = async () => {
    await set(1024, 704); await sleep(450); await c.shot('toolbar-' + s);
    const fit = await c.ev(`(() => { const t = getTouchTargets() || {}; const pts = [t.snail, ...(t.spots || []), ...(t.tracks || []), t.analysisNext].filter(Boolean); const cv = document.querySelector('canvas').getBoundingClientRect(); return { canvas: [Math.round(cv.width), Math.round(cv.height)], out: pts.filter(p => p.x < 0 || p.x > innerWidth || p.y < 0 || p.y > innerHeight).length, n: pts.length, inner: [innerWidth, innerHeight] }; })()`);
    note(fit.out === 0 && fit.canvas[1] === 704, `${s}: 주소창이 보이는 높이(1024×704)에서 조작 대상 ${fit.n}개가 화면 안, 캔버스 ${fit.canvas}`);
    if (s === 'PART1_HIGH') { // 세로로 돌리면 안내가 덮고 입력 무시
      await set(768, 1024); await sleep(450); await c.shot('portrait');
      const before = await c.ev('GlobalState.part1.control');
      const rot = await c.ev("getComputedStyle(document.querySelector('.rotate')).display + '/' + portraitBlocked()");
      await c.drag(0, -200, { x: 384, y: 600 });
      const after = await c.ev('GlobalState.part1.control');
      note(rot === 'flex/true' && before === after, `세로로 들면 회전 안내(${rot})가 덮고 쓸기 무시 (${before.toFixed(2)} → ${after.toFixed(2)})`);
      // 꾹 누르는 중에 돌리면 확정되지 않음
      await set(1024, 768); await sleep(400); await c.drag(0, -180); await c.until('canHoldConfirm()');
      const p = (await c.targets()).snail; await c.down(p); await sleep(400); await set(768, 1024); await sleep(900);
      const st = await c.ev('GlobalState.currentStage + "/" + (pointer && pointer.mode)'); await c.touchEv('touchEnd', []);
      note(st === 'PART1_HIGH/null', `꾹 누르는 중 세로로 돌리면 확정되지 않고 손가락을 놓은 것으로 침 (${st})`);
    }
    await set(1024, 768); await sleep(450);
    note(await c.ev("getComputedStyle(document.querySelector('.rotate')).display === 'none' && !portraitBlocked()"), `${s}: 가로로 돌아오면 안내가 사라짐`);
  };
  await visitor(c, hooks);
  console.log('errors:', c.errors.length ? c.errors : 'none'); c.close();
}
console.log('FAILS:', notes.filter(n => n.startsWith('FAIL')));
process.exit(0);
