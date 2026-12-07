// 정상 속도 안내·잠금 검사 (12/02, 12/03 원우리 작가 QC로 갱신)
// node tests/e2e/continuous-guides.mjs <폴더>   (서버: python3 scripts/serve.py, 한 번에 하나씩)
import assert from 'node:assert/strict';
import { launch, sleep } from './qc/lib.mjs';
const c = await launch(process.argv[2], { fast: false });
const at = (id) => c.ev(`(window.lineAt||{})['${id}'] ?? null`);
try {
  await c.ev(`initAudio();intro.wrap.classList.add("gone");window.lines=[];window.lineAt={};const originalLine=nextVoiceLine;
    nextVoiceLine=function(run){originalLine(run);if(voiceNow){lines.push(voiceNow);lineAt[voiceNow]=millis();}};goToStep(0);`);
  // ① 안내 중에 쓸어도 안내는 이어지고, 조절 즉시 꾹 확정 가능
  const first = await c.ev('({run:voiceRun,id:voiceNow,value:adjustValue})');
  await c.drag(0,-200);
  assert.equal(await c.ev('voiceRun'),first.run);
  assert.equal(await c.ev('voiceNow'),first.id);
  assert.notEqual(await c.ev('adjustValue'),first.value);
  assert.equal(await c.ev('inputLocked()'),false);
  await c.until('GlobalState.part1.hasMoved');
  assert.equal(await c.ev('voiceBusy() && canHoldConfirm()'),true,'① 조절했으면 안내 중에도 꾹 확정 가능');
  // ① 확정 안내(m1-3)는 시작 안내 바로 뒤가 아니라, 손을 떼고 쉬는 동안
  await c.until('!voiceBusy()',40000);
  const quietFrom = await c.ev('millis()');
  await sleep(700);
  assert.equal(await c.ev("lines.includes('m1-3')"),false,'m1-3이 시작 안내에 바로 붙어 나옴');
  const s = { x: c.w*0.2, y: c.h*0.5 };
  await c.down(s); for (let k=1;k<=5;k++){ await c.move({x:s.x,y:s.y-10*k}); await sleep(40);} // 누른 채로 쉼
  await sleep(2600);
  assert.equal(await c.ev("lines.includes('m1-3')"),false,'손가락이 닿아 있는데 m1-3이 나옴');
  await c.up({x:s.x,y:s.y-50}); const upAt = await c.ev('millis()');
  await c.until("lines.includes('m1-3')",5000);
  assert.ok((await at('m1-3')) - upAt >= 1400,'손을 뗀 뒤 쉬는 시간 없이 m1-3이 나옴');
  console.log(`✓ ① 안내 중 조절·확정 가능, m1-3은 손을 떼고 ${(((await at('m1-3'))-upAt)/1000).toFixed(1)}초 쉰 뒤 (시작 안내가 끝나고 ${(((await at('m1-3'))-quietFrom)/1000).toFixed(1)}초)`);
  // ② 꼬리: 안내 중에 조절해도 m2-2는 쉬는 동안 나옴
  await c.ev('hushVoice();lines=[];lineAt={};goToStep(1)');
  await sleep(800); await c.drag(0,-120);
  await c.until("lines.includes('m2-2')",40000);
  assert.ok((await at('m2-2')) - (await c.ev('GlobalState.part1.lastDragAt')) >= 1400);
  console.log('✓ ② m2-2는 조절 후 쉬는 동안 나옴');
  // ⑤ 고음은 안내가 끝난 뒤에만 시작. 안내 중 쓸기는 무시
  for (const lang of ['ko','en']) {
    await c.ev(`hushVoice();GlobalState.lang='${lang}';lines=[];goToStep(4);`);
    await sleep(500);
    assert.equal(await c.ev("voiceBusy() && GlobalState.part2.phase !== 'adjusting' && !sensOsc"),true,'⑤ 안내 중 고음이 나옴');
    await c.drag(300,0);
    assert.equal(await c.ev('GlobalState.part2.moved'),0,'⑤ 안내 중 쓸기가 먹음');
    await c.until("GlobalState.part2.phase === 'adjusting'",40000);
    assert.equal(await c.ev('!voiceBusy() && !!sensOsc'),true);
    await c.drag(300,0);
    await c.until('GlobalState.part2.confirmGuide && !voiceBusy()',20000);
  }
  console.log('✓ ⑤ 한/영 고음은 안내가 끝나고 시작, 안내 중 쓸기 무시');
  // ⑦ 소리가 나오는 동안은 달팽이가 움직이지 않고, 끝난 뒤에만 답
  await c.ev("hushVoice();GlobalState.lang='ko';goToStep(6)");
  await c.until("GlobalState.part2.phase === 'playing'",40000);
  await c.drag(300,0);
  assert.equal(await c.ev("GlobalState.part2.roll === 0 && GlobalState.part2.moved === 0 && GlobalState.part2.trial.index === 1"),true,'⑦ 소리 중에 움직임');
  await c.until("GlobalState.part2.phase === 'answer'",20000);
  await c.drag(200,0); await sleep(300); // 화면 폭의 약 20%: 12/03부터 답이 아님(25% 이상)
  assert.equal(await c.ev("GlobalState.part2.trial.index === 1 && GlobalState.part2.phase === 'answer' && GlobalState.part2.roll === 0"),true,'⑦ 20%만 밀었는데 답이 됨');
  await c.drag(300,0);
  await c.until("GlobalState.part2.trial.index === 2",5000);
  console.log('✓ ⑦ 소리 중 이동 막힘, 끝난 뒤 25% 넘게 밀어야 답');
  // ④ 자동 재생 중 A/B/C를 누르면 고르지 않고 글자만 깜빡
  await c.ev("hushVoice();goToStep(3)");
  await c.until('GlobalState.part1.register.isAutoPlaying && GlobalState.part1.register.playingCard >= 0',40000);
  await c.ev('tapRegisterCard(2)');
  assert.equal(await c.ev('GlobalState.part1.register.selectedCard === -1 && GlobalState.part1.register.blockedTap.i === 2'),true);
  await c.shot('register-blink');
  console.log('✓ ④ 자동 재생 중 누름 → 고르지 않고 글자 깜빡');
  // 감상: 작가 곡 세 개만 끝까지 들으면 보내기. 북서울 소리를 골라도 그 뒤 작가 곡으로 돌아감
  await c.ev(`hushVoice();window.order=[];const originalEnter=enterPlace;enterPlace=function(){order.push(tourState().index);originalEnter()};
    TOUR_PLACES.forEach(p=>{sampleSources[p.key].buffer=getAudioContext().createBuffer(1,22050,44100)});goToStep(9);`);
  await sleep(200); await c.ev('selectTourPlace(4)');
  await sleep(900); await c.shot('music');
  // 12/06: 세 곡 뒤 선택지. 음악은 계속(다음 소리), '계속 감상' → 여섯 소리 차례로, 세 곡을 다시 다 들으면 선택지가 또 뜸. 보내기는 버튼으로만(12/07)
  await c.until('towerPromptOn() && !musicChoice.hidden',30000);
  const order = await c.ev('order');
  assert.deepEqual(order.slice(-5),[4,0,1,2,3],'순서: '+JSON.stringify(order));
  assert.equal(await c.ev('[0,1,2].every(i=>tourState().completed.includes(i)) && !tourState().completed.includes(5) && tourState().sendAt===null'),true);
  await c.shot('choice');
  await c.until('musicButtonsReady()',5000);
  await c.ev("musicChoice.querySelector('.stay').click()"); await sleep(300); // 선택지 표시는 다음 그리기에서 바뀜
  assert.equal(await c.ev('musicChoice.hidden && !musicSend.hidden && tourState().freePlay && tourState().choiceAt===null'),true);
  await c.until('towerPromptOn()',30000);
  const order2 = await c.ev('order');
  assert.ok(order2.length >= order.length + 4, '계속 감상 뒤 여섯 소리 차례로: '+JSON.stringify(order2));
  // 12/07 사용자 지시: 청감 타워는 버튼을 눌러야만 감 (예전 1분 무응답 보내기 없앰)
  await sleep(65000);
  assert.equal(await c.ev("GlobalState.currentStage==='MUSIC' && tourState().sendAt===null && !musicChoice.hidden"),true,'1분 넘게 무응답이어도 보내지 않음');
  await c.ev("musicChoice.querySelector('.send').click()");
  await c.until('towerCard && !towerCard.hidden',30000);
  console.log('✓ 세 곡 뒤 선택지·음악 계속, 계속 감상 → 여섯 소리, 다시 선택지 1분 넘게 무응답이어도 그대로 → 보내기 버튼으로 보냄');
  await c.shot('qr');
  await sleep(1600);await c.ev('towerCard.click()');
  assert.equal(await c.ev('GlobalState.currentStage'),'MUSIC');
  const shown=await c.ev('towerCardAt');
  await c.until("GlobalState.currentStage==='INIT'",305000);
  assert.ok((await c.ev('millis()'))-shown>=299900);
  await c.ev(`GlobalState.currentStage='MUSIC';showTowerCard('https://allearsare.love/');`);
  await sleep(1600);await c.ev("towerCard.querySelector('.tower-home').click()");
  assert.equal(await c.ev('GlobalState.currentStage'),'INIT');
  assert.deepEqual(c.errors,[]);
  console.log('✓ 작가 세 곡 끝나면 보내기(북서울 곡 골라도), 배경 터치 무시, 5분 복귀·처음으로 버튼; errors: none');
} finally { if(c.errors.length)console.log(c.errors); c.close(); }
