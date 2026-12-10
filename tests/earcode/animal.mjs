// 동물 고르기 (12/10): 나올 수 있는 청감 코드 전부에서 조건에 맞는 동물만 나오는지, 표기가 달라도 같은 동물인지, 한쪽으로 몰리지 않는지.
// 타워 저장소가 옆에 있으면 그 복사본과 휴대폰 코드 해석까지 대조합니다.  node tests/earcode/animal.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
const root = new URL('../../', import.meta.url), tower = new URL('../SVartTower/', root);
const load = (...files) => { const c = vm.createContext({ window: {} }); for (const f of files) vm.runInContext(readFileSync(f, 'utf8'), c); return c; };
const app = load(new URL('earCode.js', root), new URL('cloud/schema.js', root), new URL('cloud/snailAnimal.js', root));
const A = app.window.SnailAnimal, hasTower = existsSync(new URL('cloud/snailAnimal.js', tower));
const phone = hasTower ? load(new URL('cloud/snailAnimal.js', tower), new URL('mobile/ear-code.js', tower)) : null;
assert.deepEqual([...A.LIST.map(a => a.id)], ['BAT', 'PEACOCK', 'HIPPO', 'DOLPHIN', 'SLOTH', 'LION', 'CAT', 'WHALE', 'SQUIRREL', 'OWL', 'BEAR'], '순서 = 녹음 번호 m9-a01~a11');

// 조건을 앱 코드와 따로 다시 적어 대조
const fits = { BAT: (r, l, h, c, k) => k >= 17, PEACOCK: (r, l, h) => l === 'W' && h === 'S', HIPPO: (r, l) => l === 'W', DOLPHIN: (r, l, h) => h === 'S',
  SLOTH: (r, l, h) => l === 'T' && h === 'V', LION: (r, l, h, c, k, v) => v >= 7, CAT: (r, l, h, c, k, v) => v <= 3,
  WHALE: r => r === 'O', SQUIRREL: r => r === 'I', OWL: (r, l, h, c) => c === 'C', BEAR: r => r === 'A' };
const khzs = ['–']; for (let k = 80; k <= 200; k++) khzs.push((k / 10).toFixed(1));
let n = 0, towerChecked = 0; const seen = {};
for (const r of 'OAI') for (const l of 'TEW') for (const h of 'VES') for (const c of 'LCR·') for (const e of 'LR·') for (const f of 'FBH·') for (const k of khzs) for (let v = 0; v <= 9; v++) {
  const code = `${r}${l}${h}-${c}${e}${f}(${k}k/${v})`, animal = A.fromCode(code);
  if (!animal || !fits[animal.id](r, l, h, c, k === '–' ? -1 : Number(k), v)) assert.fail(`${code} → ${animal && animal.id}`);
  seen[animal.id] = (seen[animal.id] || 0) + 1;
  if (phone && n % 7 === 0) { // 휴대폰: QR 주소의 코드를 읽어 다시 만든 글자에서도 같은 동물
    const parsed = vm.runInContext('parseMobileCode', phone)(code);
    if (!parsed || phone.window.SnailAnimal.fromCode(parsed.code).id !== animal.id) assert.fail(`휴대폰에서 다름: ${code}`);
    towerChecked++;
  }
  n++;
}
assert.equal(Object.keys(seen).length, 11);

// 표기만 다른 같은 코드, 예전 짧은 코드, 측정 없는 코드, 잘못된 코드
const id = code => A.fromCode(code)?.id ?? null;
assert.equal(id(' iws-rlf(13.2K/6) '), id('IWS-RLF(13.2k/6)'));
assert.equal(id('IWSRLF(13.2k/6)'), id('IWS-RLF(13.2k/6)'));
assert.equal(id('IWS-RLF(13k/6)'), id('IWS-RLF(13.0k/6)'));
for (const code of ['IwS/6', 'OTV/0', 'AEE', 'AEE-···(–k/5)']) assert.ok(id(code), code);
for (const code of ['', null, undefined, 'XXX', 'IWS-RLF(13.2k/66)']) assert.equal(id(code), null);

// 가정한 관람객(저음을 올리는 사람이 절반)에서 치우침. 아이패드 화면의 코드와 DB 문서의 코드가 같은 동물인지도 함께 봄
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const gauss = (m, s) => m + s * Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd()), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pick = list => list[Math.floor(rnd() * list.length)], share = {}, N = 40000;
const fullCode = vm.runInContext('getFullEarCode', app);
for (let i = 0; i < N; i++) {
  const eq = { masterVolume: 10 ** (clamp(gauss(-18, 9), -40, 0) / 20), lowShelf: { gain: clamp(gauss(4, 5), -10, 10) }, highShelf: { gain: clamp(gauss(0, 5), -10, 10) },
    registerPeak: { register: pick(['LOW', 'MID', 'HIGH']) } };
  const psy = { maxFreqHz: clamp(gauss(14500, 2000), 8000, 20000), centerImage: pick(['L', 'C', 'R']), centerDeg: 0, dominantEar: pick(['LEFT', 'RIGHT']), pitchMode: pick(['F', 'B', 'H']) };
  const code = fullCode(eq, psy), saved = app.window.EarSchema.buildDoc({ userEQProfile: eq, psychoProfile: psy }, 'ABCDEFGHJK').code;
  assert.equal(id(saved), id(code), `${code} / ${saved}`);
  share[id(code)] = (share[id(code)] || 0) + 1 / N;
}
// 나무늘보(저음·고음 모두 덜어냄)는 이 가정에서 조건 자체가 약 1%라 드묾. 보려는 것은 한 동물로 몰리지 않는지(20% 미만)와 빠지는 동물이 없는지
for (const a of A.LIST) assert.ok(share[a.id] > 0 && share[a.id] < 0.2, `${a.ko} ${((share[a.id] || 0) * 100).toFixed(1)}%`);
console.log(`코드 ${n.toLocaleString()}개 통과, 휴대폰 대조 ${towerChecked.toLocaleString()}개, DB 문서 대조 ${N.toLocaleString()}명`);
console.log(A.LIST.map(a => `${a.ko} ${(share[a.id] * 100).toFixed(0)}%`).join(' · '));
