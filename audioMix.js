/** Exhibition mix. Digital levels only; headphone SPL still depends on the device volume.
 * Keep participant EQ/volume and psychoacoustic stimulus ratios upstream of this shared output.
 */
window.AudioMix = (() => {
  const settings = Object.freeze({
    driveDb: 7, outputTrimDb: -1, // nominal +6 dB, leaving room after peak protection
    programDb: 0, voiceDb: 4, effectsDb: 4, part2Db: 4, melodyTrimDb: -6,
    thresholdDb: -5, makeupCompensationDb: -2.85, kneeDb: 0, ratio: 20, attackSec: .001, releaseSec: .12
  });
  const gainAt = db => Math.pow(10, db / 20);
  let live;

  // Also used by offline mix verification; one stereo-linked protector for every source.
  function createGraph(ctx, connectDestination = true) {
    const sum = ctx.createGain(), drive = ctx.createGain(), protector = ctx.createDynamicsCompressor(), output = ctx.createGain();
    [sum, drive, output].forEach(node => { node.channelCount = 2; node.channelCountMode = 'explicit'; });
    protector.channelCount = 2; protector.channelCountMode = 'explicit';
    drive.gain.value = gainAt(settings.driveDb);
    // Web Audio compressors apply automatic makeup gain; cancel it for a predictable lift.
    output.gain.value = gainAt(settings.outputTrimDb + settings.makeupCompensationDb);
    protector.threshold.value = settings.thresholdDb;
    protector.knee.value = settings.kneeDb;
    protector.ratio.value = settings.ratio;
    protector.attack.value = settings.attackSec;
    protector.release.value = settings.releaseSec;
    // 헤드폰 평탄화 EQ(12/05, headphoneEQ.js): 모든 소리가 지나는 sum 바로 뒤, 피크 보호기 앞.
    const headphoneEq = window.HeadphoneEQ ? HeadphoneEQ.insert(ctx, sum, drive) : (sum.connect(drive), null);
    drive.connect(protector); protector.connect(output);
    if (connectDestination) output.connect(ctx.destination);
    const buses = {};
    for (const name of ['program', 'voice', 'effects', 'part2']) {
      const node = ctx.createGain(); node.gain.value = gainAt(settings[name + 'Db']);
      node.connect(sum); buses[name] = node;
    }
    return { ctx, buses, sum, drive, protector, output, headphoneEq };
  }
  function graph() {
    if (!live) live = createGraph(getAudioContext());
    return live;
  }
  function bus(name) {
    const node = graph().buses[name];
    if (!node) throw new Error('Unknown mix bus: ' + name);
    return node;
  }
  function status() {
    return { ...settings, nominalBoostDb: settings.driveDb + settings.outputTrimDb,
      initialized: !!live, reductionDb: live?.protector.reduction ?? 0 };
  }
  function participantGain(includeVolumeChoice = false) {
    const state = window.GlobalState;
    const introductory = ['INIT', 'NAMED', 'PART1_VOLUME'].includes(state.currentStage);
    if (introductory && !includeVolumeChoice) return 1;
    return Math.max(0, Math.min(1, state.userEQProfile.masterVolume));
  }
  // 울리는 중인 소리를 끊을 때 곧바로 stop()하면 파형이 중간에서 0으로 떨어져 '틱' 소리가 남(12/06 작가 제보 클릭 잡음).
  // gain을 짧게(기본 약 40 ms) 내린 뒤 멈추고 끊음. sources는 AudioScheduledSourceNode, gain은 그 소리만 지나는 GainNode
  const FADE_STOP_SEC = .04;
  function fadeStop(gain, sources = [], { sec = FADE_STOP_SEC, nodes = [] } = {}) {
    const ctx = gain?.context || sources[0]?.context;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (gain) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + sec);
    }
    sources.forEach(src => { try { src.onended = null; src.stop(now + sec + .01); } catch (e) { /* 이미 멈춤 */ } });
    setTimeout(() => [...sources, ...nodes, gain].forEach(n => { try { n && n.disconnect(); } catch (e) { /* 이미 끊김 */ } }), (sec + .1) * 1000);
  }
  return { settings, createGraph, bus, graph, status, participantGain, fadeStop };
})();
