// src/qdata/*.json（もんだいの ことばデータ）を けんさして、つかえる ものだけ のこす。
//   - 漢字が まじった もの、かたちの おかしい もの、こたえが 1つに きまらない ものは すてる
//   - すてた かずは ビルドの ログに だす
// build.js と テスト（build/check-q.js）の りょうほうから つかう。
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'src', 'qdata');
const OK_CHARS = /^[ぁ-ゖァ-ヺー0-9 \u3000、。（）◯・？！]+$/;
const HIRA = /^[ぁ-ゖー]+$/;
const HIRA_ONLY = /^[ぁ-ゖ]+$/;
const KATA = /^[ァ-ヺー]+$/;
const COUNTERS = ['ほん','ひき','まい','さつ','だい','こ','わ','にん','はい','とう','そく'];

// ひとの めで みて はずした ことば（カタカナで かく がいらいご・こどもむけで ない・しられて いない・めいしで ない）
const NG_NOUN = new Set(`こっぷ すこっぷ しゃつ てれび とまと ねくたい らいおん ばなな ぱん ぱんだ ぱじゃま ばけつ がらす ぐらす
れもん らむね らんぷ どあ だんす ずぼん ぐみ ぼたん ごりら らっぱ ぶらんこ
けつ げしょう めし よめ もふく まもの へいたい ぐんたい かたな てっぽう かもつ かいぎ かごめ けがわ いなり こね こまど とまり とっくり
のら はぎ ひばち ひな みぞ むれ もくたん もぎたて やまのこ やど やどや ゆで よせなべ よみせ りんか るり れつ ろてん ろく わたぼうし
でかけ でこ でんぷん どら べっこう べにいろ ぎもん がんばり げいじゅつ ずるずる ぐらぐら がらがら ぽかぽか ぽっぽ にゃんこ ねんね
あまど うたがい えいよう ちり つつ てふだ にかい ひとり まねき まるた みつ よこづな りかい りんどう ひのき へびいちご もふく
あひるのこ いぬごや ぶたごや えほんだな えきまえ うちがわ きれ くみ くじ けもの もの もちもの まわり まえ うえ よこ うしろ
ばしょ ばんごう べんり みんな ぼく よっつ ろくがつ にちよう どようび いちば がいこく がくえん そふ しまい むすめ あね しゅくだい`.split(/\s+/).filter(Boolean));
const isStr = s => typeof s === 'string' && s.length > 0 && OK_CHARS.test(s);
const strs = a => Array.isArray(a) && a.every(isStr);
const k2h = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

function read(name) {
  const f = path.join(DIR, name + '.json');
  if (!fs.existsSync(f)) return {};
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch (e) { console.warn(`けいこく: ${name}.json が よめません (${e.message})`); return {}; }
}

function loadQD() {
  const log = [];
  // a: もとの はいれつ, ok: のこす じょうけん, key: かさなりを みる キー
  const keep = (label, a, ok, key) => {
    if (!Array.isArray(a)) { log.push(`${label}: なし`); return []; }
    const seen = new Set(), out = [];
    for (const x of a) {
      let good = false;
      try { good = !!ok(x); } catch (e) { good = false; }
      if (!good) continue;
      const k = key ? key(x) : JSON.stringify(x);
      if (seen.has(k)) continue;
      seen.add(k); out.push(x);
    }
    log.push(`${label}: ${out.length}${a.length !== out.length ? `（${a.length - out.length} すてた）` : ''}`);
    return out;
  };
  const Q = {};

  const sk = read('smallkana');
  Q.youon = keep('youon', sk.youon, s => isStr(s) && HIRA_ONLY.test(s) && /[ゃゅょ]/.test(s) && s.length <= 8);
  Q.sokuon = keep('sokuon', sk.sokuon, s => isStr(s) && HIRA_ONLY.test(s) && /っ/.test(s) && !/^っ|っ$|っっ/.test(s) && s.length <= 8);

  const words = read('words');
  Q.nouns = keep('nouns', words.nouns, s => isStr(s) && HIRA_ONLY.test(s) && s.length >= 2 && s.length <= 6 && !NG_NOUN.has(s));
  const nounSet = new Set(Q.nouns);
  Q.counters = keep('counters', words.counters, x => x && isStr(x.obj) && COUNTERS.includes(x.c), x => x.obj);
  Q.items = keep('items', words.items, x => Array.isArray(x) && isStr(x[0]) && COUNTERS.includes(x[1]), x => x[0]);

  const ch = read('chouon');
  Q.chouon = keep('chouon', ch.chouon, x => x && isStr(x.ok) && HIRA.test(x.ok) && strs(x.ng) && x.ng.length === 3
    && new Set([x.ok, ...x.ng]).size === 4 && !x.ng.some(n => nounSet.has(n)), x => x.ok);
  Q.dakuon = keep('dakuon', ch.dakuon, s => isStr(s) && HIRA_ONLY.test(s) && /[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]/.test(s) && s.length <= 6);

  const ka = read('katakana');
  Q.kata = keep('kata', ka.kata, s => isStr(s) && KATA.test(s) && !/[ァィゥェォヮヴヵヶ]/.test(s) && !/^ー/.test(s) && s.length >= 2 && s.length <= 8);
  const kataH = new Set(Q.kata.map(k2h));
  Q.wago = keep('wago', ka.wago, s => isStr(s) && HIRA_ONLY.test(s) && !kataH.has(s) && s.length <= 6);

  // なかま: どの グループにも かさなる ことばは すてる
  const nk = read('nakama');
  {
    const cnt = {};
    (Array.isArray(nk.groups) ? nk.groups : []).forEach(g => (g && Array.isArray(g.w) ? uniqA(g.w) : []).forEach(w => { cnt[w] = (cnt[w] || 0) + 1; }));
    Q.groups = keep('groups', (nk.groups || []).map(g => g && { g: g.g, w: Array.isArray(g.w) ? uniqA(g.w).filter(w => isStr(w) && cnt[w] === 1) : [] }),
      g => g && isStr(g.g) && g.w.length >= 5, g => g.g);
  }
  Q.pairs = keep('pairs', (nk.pairs || []).map(p => {
    if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) return null;
    const a = uniqA(p[0].w || []), b = uniqA(p[1].w || []);
    const both = new Set(a.filter(w => b.includes(w)));
    return [{ g: p[0].g, w: a.filter(w => isStr(w) && !both.has(w)) }, { g: p[1].g, w: b.filter(w => isStr(w) && !both.has(w)) }];
  }), p => p && isStr(p[0].g) && isStr(p[1].g) && p[0].g !== p[1].g && p[0].w.length >= 4 && p[1].w.length >= 4);

  // はんたい: 1つの ことばは 1かいだけ
  const ht = read('hantai');
  {
    const used = new Set();
    const one = (label, a) => keep(label, a, p => {
      if (!Array.isArray(p) || p.length !== 2 || !isStr(p[0]) || !isStr(p[1]) || p[0] === p[1]) return false;
      if (used.has(p[0]) || used.has(p[1])) return false;
      used.add(p[0]); used.add(p[1]); return true;
    });
    // ふしぜんな くみ・ほかの こたえも なりたつ くみを はずす（ひとの めで みて きめた）
    const NG = new Set(['ゆるす','のぞむ','かくす','おくる','つかう','まわす','うたう','とぶ','とる','いそぐ','のこる','しんじる',
      'あたたかい','やさしい','うまい','はじめる','はる']);
    [ht.easy, ht.hard].forEach(a => Array.isArray(a) && a.forEach(p => { if (Array.isArray(p) && (NG.has(p[0]) || NG.has(p[1]))) used.add(p[0]), used.add(p[1]); }));
    Q.hantaiEasy = one('hantai.easy', ht.easy);
    Q.hantaiHard = one('hantai.hard', ht.hard);
  }

  const js = read('joshi');
  const blanks = s => (s.match(/◯/g) || []).length;
  Q.joshi1 = keep('joshi.one', js.one, x => Array.isArray(x) && isStr(x[0]) && blanks(x[0]) === 1 && ['は','を','へ'].includes(x[1]), x => x[0]);
  Q.joshi2 = keep('joshi.two', js.two, x => Array.isArray(x) && isStr(x[0]) && blanks(x[0]) === 2 && /^[はをへ]・[はをへ]$/.test(x[1]), x => x[0]);
  Q.kutou = keep('joshi.kutou', js.kutou, s => isStr(s) && /、/.test(s) && /。$/.test(s) && (s.match(/。/g) || []).length === 1
    && (s.match(/、/g) || []).length <= 2 && !/^、|、。|、、/.test(s));

  const on = read('onomato');
  const mc = (x, needBlank) => Array.isArray(x) && isStr(x[0]) && isStr(x[1]) && strs(x[2]) && x[2].length === 3
    && new Set([x[1], ...x[2]]).size === 4 && (!needBlank || x[0].includes('（　）'));
  Q.onomato = keep('onomato', on.onomato, x => mc(x, true), x => x[0]);
  Q.imi = keep('imi', on.imi, x => mc(x, false), x => x[0]);

  const nz = read('nazo');
  Q.nazoEasy = keep('nazo.easy', nz.easy, x => mc(x) && /？$/.test(x[0]), x => x[0]);
  Q.nazoHard = keep('nazo.hard', nz.hard, x => mc(x) && /？$/.test(x[0]), x => x[0]);

  const bp = read('bunpou');
  const NG_BUN = ['がっこうは あさ はやく いく','みんなで こうえんで ボールを あそぶ','ほしを そらに みる','きょうは ぼくが ごはんを たべる',
    'ふゆは ゆきが ふる','おかしやさんで ぼくが ケーキを かう','うえに ほしが ひかる'];
  const NG_SHUGO = ['きょうに ぼくが がっこうで うたう','やまの うえは さむい','うえに ほしが ひかる'];
  Q.bun = keep('bun', bp.bun, u => !NG_BUN.includes(u.flat().join(' ')) && Array.isArray(u) && u.length >= 3 && u.length <= 4 && u.every(x => strs(x) && x.length >= 1 && x.length <= 2)
    && u[u.length - 1].length === 1 && u.flat().length <= 6 && new Set(u.flat()).size === u.flat().length && !u.flat().some(w => / /.test(w)),
    u => u.flat().join(' '));
  Q.shugo = keep('shugo', bp.shugo, x => !NG_SHUGO.includes(x[0].join(' ')) && Array.isArray(x) && strs(x[0]) && x[0].length >= 3 && x[0].length <= 5
    && Number.isInteger(x[1]) && x[1] >= 0 && x[1] < x[0].length - 1 && /[がは]$/.test(x[0][x[1]])
    && new Set(x[0]).size === x[0].length && !x[0].some(w => / /.test(w)), x => x[0].join(' '));
  Q.teinei = keep('teinei', bp.teinei, x => !['かえる','きる','いる','へる','しる'].includes(x[0]) && Array.isArray(x) && isStr(x[0]) && HIRA_ONLY.test(x[0]) && isStr(x[1]) && /ます$/.test(x[1]) && x[0] !== x[1], x => x[0]);

  return { QD: Q, log };
}
function uniqA(a) { return [...new Set(a)]; }

module.exports = { loadQD };
if (require.main === module) {
  const { QD, log } = loadQD();
  console.log(log.join('\n'));
  console.log('ぜんぶで', Object.values(QD).reduce((a, x) => a + x.length, 0), 'こ');
}
