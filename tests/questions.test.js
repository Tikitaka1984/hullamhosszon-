// node tests/questions.test.js – futtatás a tároló gyökeréből
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync(file, 'utf8');
const bank = read('web/questions.js');
const window = {};
vm.runInNewContext(bank, {window});
const questions = window.QUESTIONS;
const counts = {
  'Iskolai élet': 50, 'Hétköznapi helyzetek': 50, 'Humor és kínos helyzetek': 40,
  'Ételek és italok': 30, 'Generációs kérdések': 30, 'Digitális világ és AI': 30,
  'Lehetetlen döntések – A vagy B': 40, 'Választós – A, B vagy C': 30,
  'Gyors asszociációk': 30, 'Számos kérdések': 20, 'Film és popkultúra': 20,
  'Sport és szabadidő': 20, 'Utazás és földrajz': 20, 'Magyarország és történelem': 20,
  'Harry Potter': 15, 'Marvel': 15, 'Karácsony': 20, 'Évszakok és ünnepek': 20
};
const special = ['Harry Potter', 'Marvel', 'Karácsony', 'Évszakok és ünnepek'];
assert.equal(questions.length, 500);
assert.equal(new Set(questions.map(q => q.id)).size, 500);
assert.equal(new Set(questions.map(q => q.text.normalize().toLowerCase().replace(/\s+/g,' '))).size, 500);
for (const [category, n] of Object.entries(counts)) {
  assert.equal(questions.filter(q => q.category === category).length, n, category);
}
for (const {id, category, text} of questions) {
  assert.match(id, /^Q\d{3}$/);
  assert.notEqual(id, 'Q343');
  assert.ok(text.trim() === text && text.length <= 200 && /[?!]$/.test(text), id);
  const n = category.startsWith('Lehetetlen') ? 2 : category.startsWith('Választós') ? 3 : 0;
  if (n) {
    const parts = text.replace('? A)', '?  A)').split('  ');
    assert.equal(parts.pop(), 'Csak a betűt írd!', id);
    assert.ok(parts.shift().endsWith('?'));
    assert.equal(parts.length, n);
    parts.forEach((v,i) => assert.ok(v.startsWith('ABC'[i]+') ') && v.length > 3, id));
    assert.equal(new Set(parts.map(v => v.slice(3).toLowerCase())).size,n);
  }
  if (category === 'Számos kérdések') assert.match(text, /^Hány .+\? Egész számot írj!$/);
}
assert.equal(read('public/telefon/questions.js'), bank);
assert.equal(read('public/telefon/app.js'), read('web/app.js'));
const html = read('public/index.html');
assert.equal(html, read('tanterem/egy-hullamhosszon-tantermi.html'));
assert.ok(html.includes(bank.trim()));
assert.ok(html.includes(read('tanterem/app.built.js').trim()));
for (const file of ['public/telefon/app.js','tanterem/app.built.js']) {
  const app = read(file);
  const ctx = {window};
  vm.runInNewContext(app.slice(app.indexOf('  function nextQuestion('),app.indexOf('  function questionPanel(')),ctx);
  for (const cat of ['', ...Object.keys(counts)]) {
    const used = [];
    const size = cat ? counts[cat] : 430;
    for (let i=0; i<size; i++) {
      const q = ctx.nextQuestion(used,cat);
      assert.ok(q && !used.includes(q.id));
      assert.ok(cat ? q.category===cat : !special.includes(q.category));
      used.push(q.id);
    }
    assert.equal(ctx.nextQuestion(used,cat),undefined);
  }
  const own = ctx.parseOwn('  Saját kérdés?\nsaját kérdés?\nMásodik kérdés!');
  assert.equal(own.list.length,2);
  assert.equal(own.list[0].text,'Saját kérdés?');
}
console.log('500 kérdés, 18 kategória, 430 általános kérdés, mindkét kiadás rendben.');
