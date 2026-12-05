/** 헤드폰별 평탄화 EQ (윤희언 작가 측정 2026-12-01, source/headphone-2026-12-01/평탄화EQ_eq.json 그대로).
 * 150 Hz–10 kHz 굴곡을 펴는 좌우 peaking 8개씩. 주소 ?hp=1~4로 헤드폰을 고르고(없으면 1), ?eq=0이면 끔(12/05 사용자 선택: 기본 켜짐).
 * preGain(−12~−13 dB)은 걸지 않음: 작아진 만큼 되돌리기로 함(사용자 선택) → 두 값이 상쇄되므로 peaking만 걸고,
 * 피크는 공통 피크 보호기가 막음. Part 2 P2_CAL은 작가의 'EQ 켤 때' 값 − preGain을 씀(part2_audio.js).
 */
window.HeadphoneEQ = (() => {
  const DATA = {"1": {"preGainDb": -12.0, "left": [[150, 1.15, 7.6], [734, 0.53, -6.1], [4498, 0.5, 3.6], [4618, 5.0, -5.2], [5139, 5.0, 8.0], [5694, 5.0, -2.9], [6819, 4.15, 8.0], [8573, 4.75, -8.0]], "right": [[167, 0.99, 8.0], [738, 0.64, -4.8], [2120, 5.0, 7.7], [4742, 5.0, -7.3], [5238, 5.0, 8.0], [6085, 1.92, 4.9], [7184, 2.58, 8.0], [8419, 5.0, -8.0]]}, "2": {"preGainDb": -13.0, "left": [[4182, 2.81, 8.0], [4374, 5.0, -6.4], [4676, 5.0, -8.0], [5006, 5.0, 8.0], [5007, 5.0, 8.0], [6448, 2.12, -5.8], [6458, 5.0, 8.0], [6991, 5.0, 7.8]], "right": [[801, 1.34, -3.1], [4078, 5.0, 4.4], [4486, 5.0, -8.0], [5102, 5.0, 8.0], [5833, 5.0, -2.2], [6688, 3.99, 6.5], [8486, 4.76, -8.0], [8930, 0.5, 3.4]]}, "3": {"preGainDb": -12.0, "left": [[150, 0.76, 4.1], [636, 0.71, 3.2], [640, 0.5, -5.8], [4320, 1.3, 8.0], [6728, 5.0, 6.6], [7184, 5.0, 2.1], [8088, 1.5, -4.9], [10000, 5.0, 4.8]], "right": [[150, 1.66, 5.1], [863, 0.67, -4.5], [4471, 5.0, -2.4], [4893, 0.5, 3.0], [5027, 5.0, 8.0], [6810, 4.16, 8.0], [8342, 3.26, -6.2], [9925, 4.22, 4.2]]}, "4": {"preGainDb": -12.0, "left": [[150, 1.49, 4.9], [685, 0.57, -3.5], [3908, 3.02, 6.3], [4695, 5.0, -4.6], [4952, 5.0, 8.0], [6383, 3.07, 3.1], [6915, 0.5, 4.1], [8749, 3.71, -8.0]], "right": [[1067, 0.72, -4.3], [2172, 4.78, 3.9], [4117, 2.86, 8.0], [4447, 5.0, -6.2], [4594, 5.0, -4.1], [5046, 5.0, 8.0], [6677, 4.09, 5.9], [8384, 4.88, -5.5]]}}; // [f, q, gainDb]
  const params = new URLSearchParams(location.search);
  const hp = DATA[params.get('hp')] ? Number(params.get('hp')) : 1;
  const on = params.get('eq') !== '0';
  // sum → 좌우 나눔 → 각 8개 → 합침. 꺼져 있으면 null(그대로 연결).
  function insert(ctx, input, output) {
    if (!on) { input.connect(output); return null; }
    const split = ctx.createChannelSplitter(2), merge = ctx.createChannelMerger(2), filters = { left: [], right: [] };
    input.connect(split);
    ['left', 'right'].forEach((side, ch) => {
      let prev = null;
      for (const [f, q, g] of DATA[hp][side]) {
        const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = g;
        if (prev) prev.connect(b); else split.connect(b, ch);
        prev = b; filters[side].push(b);
      }
      prev.connect(merge, 0, ch);
    });
    merge.connect(output);
    return filters;
  }
  return { hp, on, preGainDb: DATA[hp].preGainDb, bands: DATA[hp], insert };
})();
