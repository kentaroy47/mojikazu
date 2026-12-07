// もんだいジェネレータの けんさ。node build/check-q.js
//   ぜんしゅるい × ぜんレベルで たくさん つくって、
//   こたえが せんたくしに ある / かんじが ない / こたえが 1つに きまる などを たしかめる。
//   さいごに しゅるいごとの「ちがう もんだいの かず」を だす。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadQD } = require('./qdata.js');

const ROOT = path.join(__dirname, '..');
const tpl = fs.readFileSync(path.join(ROOT, 'src', 'app.html'), 'utf8');
const pk = fs.readFileSync(path.join(__dirname, 'pokedata.js'), 'utf8');
const scripts = [...tpl.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const main = scripts[scripts.length - 1];
const head = main.slice(0, main.indexOf('/* ---------------------------------------------------------\n   3. ほぞん'));

const ctx = { console, Math, JSON, document: { querySelector: () => null }, window: {} };
vm.createContext(ctx);
vm.runInContext(pk, ctx);
vm.runInContext('const QD = ' + JSON.stringify(loadQD().QD) + ';', ctx);
vm.runInContext('var S = { mons:{}, kinds:{}, adapt:false, buddy:null, shiny:{} };', ctx);
vm.runInContext(head + '\n;this.G=G;this.POOL=POOL;this.makeQ=makeQ;this.KIND=KIND;', ctx);
const { G, POOL, KIND } = ctx;

const KANJI = /[㐀-鿿]/;
// めで みて くべつ できない じ（ひらがな⇔カタカナ・かんじ）。これだけ ちがう せんたくしは「おなじ こたえが 2つ」に みえる
const SAME = { 'へ':'ヘ','べ':'ベ','ぺ':'ペ','り':'リ','一':'ー','－':'ー','卜':'ト','才':'オ','力':'カ','口':'ロ','二':'ニ','工':'エ','夕':'タ','八':'ハ' };
const look = s => [...String(s)].map(c => SAME[c] || c).join('');
const N = +process.argv[2] || 1500;
let errors = 0;
const err = (k, lv, msg, q) => { if (errors++ < 40) console.log(`NG ${k} lv${lv}: ${msg}\n   ${JSON.stringify(q).slice(0, 260)}`); };

const kinds = new Set();
Object.values(POOL).forEach(a => Object.values(a).forEach(l => l.forEach(k => kinds.add(k))));
const rows = [];
for (const k of kinds) {
  if (!KIND[k]) err(k, 0, 'KIND の なまえが ない', {});
  for (let lv = 1; lv <= 4; lv++) {
    const inPool = POOL.sansu[lv].includes(k) || POOL.kokugo[lv].includes(k);
    if (!inPool) continue;
    const sigs = new Set();
    let bad = 0;
    for (let i = 0; i < N; i++) {
      let q;
      try { q = G[k](lv); } catch (e) { err(k, lv, 'れいがい ' + e.message, {}); bad++; continue; }
      if (q.kind === 'shiri' && q.answer == null) {
        const hits = q.choices.filter(c => c[0] === q._ans);
        if (hits.length !== 1) { err(k, lv, 'しりとりの こたえが 1つで ない', q); bad++; continue; }
        q.answer = hits[0];
      }
      if (q._odd) {
        const hits = q.choices.filter(c => !q._g.w.includes(c));
        if (hits.length !== 1) { err(k, lv, 'なかまはずれが 1つで ない', q); bad++; continue; }
        q.answer = hits[0];
      }
      const texts = [q.text, q.sub, q.calc, ...(q.choices || []), ...(q.tiles || []), String(q.answer)].filter(Boolean).map(String);
      if (texts.some(t => KANJI.test(t))) { err(k, lv, 'かんじが ある', q); bad++; continue; }
      if (q.kind !== k) { err(k, lv, 'kind が ちがう', q); bad++; continue; }
      if (q.mode === 'choice') {
        const u = [...new Set(q.choices)];
        if (u.length < 2 || !u.includes(q.answer)) { err(k, lv, 'こたえが せんたくしに ない', q); bad++; continue; }
        if (u.length !== q.choices.length) { err(k, lv, 'おなじ せんたくしが ある', q); }
        if (new Set(u.map(look)).size !== u.length) { err(k, lv, 'みためが おなじ せんたくしが ある', q); bad++; continue; }
        if (lv >= 3 && u.length < 3 && !['compare'].includes(k)) { err(k, lv, '★★★いじょうで 2たく', q); }
      } else if (q.mode === 'pad') {
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 9999) { err(k, lv, 'すうじの こたえが へん', q); bad++; continue; }
      } else if (q.mode === 'spell') {
        const sep = q.sep || '';
        const need = sep ? q.answer.split(sep) : [...q.answer];
        const pool = q.tiles.slice();
        if (!need.every(c => { const i = pool.indexOf(c); if (i < 0) return false; pool.splice(i, 1); return true; })) { err(k, lv, 'カードで こたえが つくれない', q); bad++; continue; }
        if ((q.alt || []).some(a => a.split(sep).length !== need.length)) { err(k, lv, 'alt が へん', q); }
      } else { err(k, lv, 'mode が へん', q); bad++; continue; }
      sigs.add((q.calc || '') + (q.text || '') + String(q.answer) + (q.choices ? q.choices.slice().sort().join() : ''));
    }
    rows.push([k, lv, sigs.size, bad]);
  }
}
console.log('\nしゅるい  lv  ちがう もんだい（' + N + 'かい つくって）');
rows.forEach(([k, lv, n, bad]) => console.log(`${(KIND[k] || k).padEnd(14, '　')} ★${lv}  ${String(n).padStart(5)}${bad ? `  ✗${bad}` : ''}`));
console.log(errors ? `\nNG: ${errors}けん` : '\nOK: もんだいなし');
process.exit(errors ? 1 : 0);
