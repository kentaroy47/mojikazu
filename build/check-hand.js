// てがき すうじ にんしきの せいかくさ けんさ。node build/check-hand.js [1すうじ あたりの かず]
//   src/app.html の「てがき にんしき ここから〜ここまで」を きりだして、アプリと おなじ コードで ためす。
//   おてほん（アプリの T）を ゆがめた もの と、おてほんとは べつに かいた「こどもっぽい」かたちを
//   ゆがめた もの の 2しゅるいで、すうじ ごとの せいかいりつ と まちがえやすい くみあわせを だす。
//   どちらかが 95% を したまわると しっぱい（exit 1）。
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const tpl = fs.readFileSync(path.join(__dirname, '..', 'src', 'app.html'), 'utf8');
const a = tpl.indexOf('/* ---- てがき にんしき ここから'), b = tpl.indexOf('/* ---- てがき にんしき ここまで');
if (a < 0 || b < 0) { console.error('てがき にんしきの しるしが みつかりません'); process.exit(1); }
const ctx = { Math, Object, Number, Uint8Array, Infinity };
vm.createContext(ctx);
// ちょうせい よう: HAND_W=0.1 HAND_LIMIT=0.12 node build/check-hand.js で あたいを かえて ためせる
let code = tpl.slice(a, b);
if (process.env.HAND_N) code = code.replace(/N = [0-9]+/, 'N = ' + process.env.HAND_N);
if (process.env.HAND_W) code = code.replace(/W = [0-9.]+/, 'W = ' + process.env.HAND_W);
if (process.env.HAND_LIMIT) code = code.replace(/LIMIT = [0-9.]+/, 'LIMIT = ' + process.env.HAND_LIMIT);
vm.runInContext(code + '\n;this.HAND = HAND;', ctx);
const { HAND } = ctx;

// ---- たねつき らんすう（まいかい おなじ けっか） ----
let seed = +process.env.HAND_SEED || 12345;
const rand = () => {   // mulberry32
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const uni = (lo, hi) => lo + (hi - lo) * rand();
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rand(); return (s - 3) / Math.sqrt(0.5); };
const shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

// おてほんとは べつに かいた、こどもが かきそうな かたち（おなじ かきかた、はこ 60x100）
const KID = {
  0: ['(30,50,25,44,-80,250)', '30,2 8,30 6,70 30,98 54,70 52,30 34,4', '(30,52,28,46,-140,200)', '(32,50,20,46,-90,-430)'],
  1: ['30,2 28,98', '20,12 30,2 30,98', '22,16 34,0 34,40 32,98', '33,0 26,98'],
  2: ['8,16 30,2 52,16 50,40 6,98 56,96', '(28,30,24,26,200,390) 10,92 4,100 58,98', '(32,24,22,22,180,370) 2,98 46,98',
      '6,20 (30,28,24,26,200,340) 6,98 (12,90,6,8,90,-260) 56,98'],
  3: ['8,6 50,6 52,26 26,48 54,62 52,90 8,96', '(30,26,22,22,210,430) 22,50 (30,74,22,24,-90,150)',
      '(30,24,24,20,190,440) (30,72,27,26,-80,170)', '4,2 52,2 30,42 (28,70,26,28,-70,150)'],
  4: ['34,0 6,62 56,62 | 40,30 40,100', '6,0 6,56 54,56 | 40,10 40,98', '40,98 40,0 2,70 58,70', '36,4 8,60 58,60 | 44,40 44,98'],
  5: ['50,2 12,2 10,44 40,44 52,62 48,88 30,98 6,90', '12,4 10,48 (30,70,22,24,-140,160) | 14,2 54,6',
      '10,2 10,40 (30,66,24,28,-130,120) | 16,4 52,2', '52,2 16,2 14,38 (30,64,22,28,-140,140)'],
  6: ['(46,58,40,56,-100,-180) (28,76,22,22,180,-180)', '40,0 12,40 6,72 (30,76,24,22,180,-180)',
      '(50,66,44,64,-95,-175) (30,74,24,26,175,-185)', '36,2 6,74 (28,78,22,20,180,-180)'],
  7: ['6,6 54,6 30,98', '6,20 6,6 54,6 22,98', '54,6 6,6 | 54,6 28,98', '4,8 56,4 36,50 32,98 | 18,50 50,52'],
  8: ['(30,26,18,22,-20,340) | (30,74,24,24,-90,270)', '50,12 30,2 10,14 12,34 48,64 50,88 30,98 10,88 12,64 48,34 48,14',
      '(30,24,22,22,-40,-280) (30,72,26,26,-90,270) (30,24,22,22,90,-40)', '(30,30,16,28,0,360) | (30,80,22,20,0,360)'],
  9: ['(28,26,22,24,10,-350) 50,40 48,98', '(30,26,22,24,0,360) | 52,12 50,98', '(30,28,22,24,0,-360) 50,60 40,90 20,98',
      '(26,30,22,28,-10,-370) 48,60 46,98'],
};

// ---- ゆがめる ----
function polyLen(s) { let L = 0; for (let i = 1; i < s.length; i++) L += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return L; }
function at(s, d) {   // せんの はじめから d の ところの てん
  for (let i = 1; i < s.length; i++) {
    const l = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    if (d <= l || i === s.length - 1) { const t = l ? Math.min(1, d / l) : 0; return [s[i - 1][0] + t * (s[i][0] - s[i - 1][0]), s[i - 1][1] + t * (s[i][1] - s[i - 1][1])]; }
    d -= l;
  }
  return s[s.length - 1].slice();
}
function distort(strokes) {
  const rot = Math.max(-12, Math.min(12, gauss() * 6)) * Math.PI / 180;
  const shear = uni(-0.22, 0.22), sx = uni(0.7, 1.3), sy = uni(0.8, 1.2);
  const size = uni(1.2, 3.2), ox = uni(10, 60), oy = uni(10, 40);   // がめんの ざひょう（ピクセル）
  let out = strokes.map(s => {
    const L = polyLen(s);
    // はしを すこし みじかく／ながく（0 が とじない、5 の よこぼうが はなれる など）
    const t0 = uni(0, 0.06) * L, t1 = L - uni(0, 0.06) * L;
    const dx = uni(-4, 4), dy = uni(-4, 4);
    const ph1 = uni(0, 6.3), ph2 = uni(0, 6.3), f1 = uni(1, 3), f2 = uni(2, 5), amp = uni(0.5, 2.8);
    const pts = [];
    let d = t0, v = uni(1, 4);
    while (d < t1) {
      const [x, y] = at(s, d), u = d / (L || 1);
      // ゆっくり ゆれる ずれ と こまかい ふるえ
      const wx = amp * Math.sin(ph1 + f1 * 6.28 * u) + gauss() * 0.4;
      const wy = amp * Math.sin(ph2 + f2 * 6.28 * u) + gauss() * 0.4;
      pts.push([x + wx + dx, y + wy + dy]);
      v = Math.max(0.4, Math.min(7, v + gauss() * 0.9));   // かく はやさが かわる
      d += v;
    }
    pts.push(at(s, t1));
    return pts;
  });
  out = out.map(s => s.map(([x, y]) => {
    x = (x - 30) * sx; y = (y - 50) * sy; x += shear * -y;
    const X = x * Math.cos(rot) - y * Math.sin(rot), Y = x * Math.sin(rot) + y * Math.cos(rot);
    return [ox + (X + 40) * size, oy + (Y + 60) * size];
  }));
  out.forEach(s => { if (rand() < 0.5) s.reverse(); });   // かく むき
  return shuffle(out);                                    // かく じゅんばん
}

// ---- けんさ ----
const PER = +process.argv[2] || 200;
function run(name, set) {
  const conf = {}, rej = {}, ok = {}, dists = [];
  let raw = 0; const bad = {};   // しきいちを むしした ときの せいかい
  for (let d = 0; d <= 9; d++) {
    ok[d] = 0; rej[d] = 0;
    for (let i = 0; i < PER; i++) {
      const src = set[d][i % set[d].length];
      const r = HAND.recog(distort(HAND.parse(src)));
      if (r.guess === d) raw++;
      if (r.d === d) { ok[d]++; dists.push(r.dist); }
      else if (r.d == null) { rej[d]++; if (r.guess !== d) conf[`${d}→${r.guess}`] = (conf[`${d}→${r.guess}`] || 0) + 1; }
      else conf[`${d}→${r.d}`] = (conf[`${d}→${r.d}`] || 0) + 1;
      if (process.env.HAND_DEBUG && r.guess !== d) bad[`${d}:${i % set[d].length}→${r.guess}`] = (bad[`${d}:${i % set[d].length}→${r.guess}`] || 0) + 1;
    }
  }
  const tot = Object.values(ok).reduce((s, v) => s + v, 0) / (PER * 10) * 100;
  console.log(`\n[${name}] 1すうじ ${PER}かい`);
  console.log('  すうじ: ' + [...Array(10).keys()].map(d => String(d).padStart(5)).join(''));
  console.log('  せいかい%' + [...Array(10).keys()].map(d => (ok[d] / PER * 100).toFixed(0).padStart(5)).join(''));
  console.log('  やりなおし' + [...Array(10).keys()].map(d => String(rej[d]).padStart(5)).join(''));
  const cs = Object.entries(conf).sort((x, y) => y[1] - x[1]).slice(0, 8);
  console.log('  まちがい: ' + (cs.length ? cs.map(([k, v]) => `${k} ${v}`).join(', ') : 'なし'));
  if (process.env.HAND_DEBUG) console.log('  どの かたちが:', Object.entries(bad).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${v}`).join(', '));
  dists.sort((x, y) => x - y);
  console.log(`  ぜんたい ${tot.toFixed(1)}%（しきいち なしなら ${(raw / PER / 10 * 100).toFixed(1)}%）  きょり 50%=${dists[dists.length >> 1].toFixed(3)} 99%=${dists[Math.floor(dists.length * 0.99)].toFixed(3)}`);
  return tot;
}
const t1 = run('おてほんを ゆがめた もの', HAND.T);
const t2 = run('こどもっぽい かたち（おてほんと べつ）', KID);

// すうじで ない もの（なぐりがき・よこぼう・ぐるぐる）を どれだけ はじけるか（さんこう）
let rejected = 0; const G = 200;
for (let i = 0; i < G; i++) {
  const k = i % 4; let strokes;
  if (k === 0) strokes = [[...Array(30)].map(() => [uni(0, 60), uni(0, 100)])];
  else if (k === 1) strokes = [[[0, 50], [60, 52]]];
  else if (k === 2) strokes = [[...Array(80)].map((_, j) => [30 + j / 4 * Math.cos(j / 5), 50 + j / 4 * Math.sin(j / 5)])];
  else strokes = [...Array(3 + (i % 3))].map(() => [[uni(0, 60), uni(0, 100)], [uni(0, 60), uni(0, 100)]]);
  if (HAND.recog(distort(strokes)).d == null) rejected++;
}
console.log(`\n[すうじで ない もの] ${G}かい ちゅう ${rejected}かい「もういちど」（${(rejected / G * 100).toFixed(0)}%）`);

if (t1 < 95 || t2 < 95) { console.log('\nNG: せいかいりつが 95% みまん'); process.exit(1); }
console.log('\nOK');
