import assert from 'node:assert/strict';
import { launch, sleep } from './qc/lib.mjs';
const c = await launch(process.argv[2], { fast: false });
try {
  await c.ev('initAudio();intro.wrap.classList.add("gone");goToStep(0); window.lines=[]; const originalLine=nextVoiceLine;nextVoiceLine=function(run){originalLine(run);if(voiceNow)lines.push(voiceNow)};');
  const first = await c.ev('({run:voiceRun,id:voiceNow,value:adjustValue})');
  await c.drag(0,-200);
  assert.equal(await c.ev('voiceRun'),first.run);
  assert.equal(await c.ev('voiceNow'),first.id);
  assert.notEqual(await c.ev('adjustValue'),first.value);
  assert.equal(await c.ev('inputLocked()'),false);
  await c.until('!voiceBusy()',40000);
  assert.ok(await c.ev("lines.includes('m1-2') && lines.includes('m1-3')"));
  await c.ev('goToStep(2)');
  await c.drag(0,100);
  const initial=await c.ev('({cur:cur.R0,target:targetParams(calculateUILayout()).R0,head:cur.headG,headTarget:targetParams(calculateUILayout()).headG})');
  await sleep(180);
  const settled=await c.ev('({head:cur.headG})');
  assert.ok(Math.abs(settled.head-initial.headTarget)<.04);
  console.log('✓ drag during guide keeps current speech, queues reaction and confirmation; visual response settles within 180ms');
  for(const lang of ['ko','en']) {
    await c.ev(`hushVoice();GlobalState.lang='${lang}';goToStep(4);window.__guideRun=voiceRun;window.__guideId=voiceNow;`);
    await c.drag(300,0);
    assert.equal(await c.ev('voiceRun === __guideRun && voiceNow === __guideId && GlobalState.part2.moved > 0'),true);
    await c.until('GlobalState.part2.confirmGuide && !voiceBusy()',40000);
  }
  console.log('✓ Korean/English high-frequency guides remain complete during adjustment');
  await c.ev(`hushVoice();window.order=[];const originalEnter=enterPlace;enterPlace=function(){order.push(tourState().index);originalEnter()};
    TOUR_PLACES.forEach(p=>{sampleSources[p.key].buffer=getAudioContext().createBuffer(1,22050,44100)});goToStep(9);`);
  await sleep(900); await c.shot('music');
  await c.until('towerCard && !towerCard.hidden',30000);
  assert.deepEqual(await c.ev('order'),[0,1,2,3,4,5]);
  assert.equal(await c.ev('tourState().completed.length'),6);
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
  console.log('✓ all six sources end in sequence, background tap ignored, 5-minute return and small home button; errors: none');
} finally { if(c.errors.length)console.log(c.errors); c.close(); }
