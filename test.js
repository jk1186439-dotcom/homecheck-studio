'use strict';
const C = require('./core.js');
let n = 0;
function ok(cond, msg) { n++; if (!cond) { console.error('FAIL:', msg); process.exit(1); } }
function eq(a, b, msg) { ok(a === b, msg + ' got=' + a + ' want=' + b); }

/* templates */
for (const t of C.TYPES) {
  const items = C.flatItems(t.id, []);
  ok(items.length >= 25, t.id + ' items>=25: ' + items.length);
  ok(items.some(i => i.must), t.id + ' has must items');
  eq(new Set(items.map(i => i.id)).size, items.length, t.id + ' ids unique');
}
ok(C.flatItems('zufang', []).some(i => i.name.includes('家具家电')), 'zufang has furniture list');
ok(!C.flatItems('zufang', []).some(i => i.name.includes('三书一证')), 'zufang no sanshu');
ok(C.flatItems('maopi', []).length < C.flatItems('jingzhuang', []).length, 'maopi fewer than jingzhuang');

/* empty state guard */
let s = C.defaultState();
let v = C.verdict(s);
eq(v.level, 'blocked', 'empty blocked by must');
eq(v.canReport, false, 'empty cannot report');
eq(C.stats(s).coverage, 0, 'empty coverage 0');

/* sample: must unchecked (bath-0) blocks */
s = C.sampleState();
v = C.verdict(s);
eq(v.level, 'blocked', 'sample blocked');
ok(v.text.includes('防水'), 'sample blocked names waterproof');
eq(C.stats(s).major, 1, 'sample major=1');
eq(C.stats(s).score, 100 - 8 - 6, 'sample score');
eq(C.rectifyList(s)[0].s, 'major', 'rectify major first');
eq(C.rectifyList(s)[0].deadlineDays, 7, 'major deadline 7');
ok(C.reportText(s, { draft: true }).includes('草稿'), 'draft marked');
ok(C.reportText(s).includes('不替代专业验房'), 'disclaimer present');

/* complete all ok -> clean */
s = C.defaultState();
C.flatItems(s.meta.type, []).forEach(it => { s.items[it.id] = { s: 'ok', note: '', photos: 0 }; });
v = C.verdict(s);
eq(v.level, 'clean', 'all ok clean'); eq(v.canReport, true, 'all ok can report');
eq(C.stats(s).coverage, 1, 'all ok coverage 1'); eq(C.stats(s).score, 100, 'all ok score 100');

/* coverage gate: must done, rest todo */
s = C.defaultState();
C.flatItems(s.meta.type, []).filter(i => i.must).forEach(it => { s.items[it.id] = { s: 'ok', note: '', photos: 1 }; });
v = C.verdict(s);
eq(v.level, 'incomplete', 'must-only incomplete'); eq(v.canReport, false, 'incomplete no report');

/* na excluded from coverage denominator */
s = C.defaultState();
C.flatItems(s.meta.type, []).forEach(it => { s.items[it.id] = { s: it.must ? 'ok' : 'na', note: '', photos: 0 }; });
eq(C.stats(s).coverage, 1, 'na excluded coverage');
eq(C.verdict(s).level, 'clean', 'na clean');

/* major verdict + no-photo warning */
s = C.defaultState();
C.flatItems(s.meta.type, []).forEach(it => { s.items[it.id] = { s: 'ok', note: '', photos: 0 }; });
s.items['bath-1'] = { s: 'major', note: '反味', photos: 0 };
v = C.verdict(s);
eq(v.level, 'major', 'major verdict');
eq(C.stats(s).majorNoPhoto.length, 1, 'major no photo flagged');
ok(C.reportText(s).includes('未登记照片证据'), 'report warns no photo');
s.items['bath-1'].photos = 2;
eq(C.stats(s).majorNoPhoto.length, 0, 'photo clears warning');

/* score floor */
s = C.defaultState();
C.flatItems(s.meta.type, []).forEach(it => { s.items[it.id] = { s: 'major', note: '', photos: 1 }; });
eq(C.stats(s).score, 0, 'score floor 0');

/* rectify sorting */
s = C.defaultState();
s.items['living-0'] = { s: 'minor', note: '', photos: 0 };
s.items['bath-1'] = { s: 'major', note: '', photos: 0 };
s.items['entry-0'] = { s: 'minor', note: '', photos: 0 };
const rl = C.rectifyList(s);
eq(rl.length, 3, 'rectify count'); eq(rl[0].s, 'major', 'rectify sorted major first');
eq(rl[1].deadlineDays, 30, 'minor deadline 30');

/* custom items */
s = C.defaultState();
s.custom = [{ id: 'custom-1', section: '客厅与餐厅', name: '新风出风', must: true }];
ok(C.flatItems(s.meta.type, s.custom).some(i => i.name === '新风出风' && i.must), 'custom must item');
ok(C.verdict(s).text.includes('新风出风'), 'custom must blocks');

/* paste import */
s = C.defaultState();
let r = C.parseDefectLines('地漏 严重 排水慢\n空鼓 轻微 客厅东墙\n随便一行\n窗户 没有程度', s);
eq(r.applied.length, 2, 'paste applied 2');
eq(r.applied[0].s, 'major', 'paste major');
eq(r.skipped.length, 2, 'paste skipped 2');

/* CSV injection guard */
eq(C.csvEscape('=cmd'), "'=cmd", 'csv formula guard');
eq(C.csvEscape('a,b'), '"a,b"', 'csv quote');
s = C.sampleState(); s.items['bath-1'].note = '=HYPERLINK("x")';
ok(C.toCSV(s).includes("'=HYPERLINK"), 'csv note guarded');
ok(C.toCSV(s).startsWith('\ufeff'), 'csv BOM');

/* sanitize hostile import */
const dirty = C.sanitizeState({ meta: { title: 'x'.repeat(200), date: 'not-a-date', type: 'hacked' },
  custom: [{ id: '../../etc', section: '不存在的区', name: 'a' }, { id: 'ok1', section: '厨房', name: '燃气自闭阀', must: 1 }],
  items: { 'bath-1': { s: 'major', note: 'n'.repeat(500), photos: 9999 }, 'x': { s: 'evil' } } });
eq(dirty.meta.title.length, 60, 'sanitize title cap');
eq(dirty.meta.type, 'jingzhuang', 'sanitize type fallback');
eq(dirty.custom.length, 1, 'sanitize custom section filter');
eq(dirty.items['bath-1'].photos, 99, 'sanitize photos cap');
eq(dirty.items['bath-1'].note.length, 200, 'sanitize note cap');
ok(!dirty.items.x, 'sanitize bad status dropped');
eq(C.sanitizeState(null).meta.type, 'jingzhuang', 'sanitize null');
eq(C.sanitizeState('junk').custom.length, 0, 'sanitize junk');

/* fuzz: random states never crash, invariants hold */
let seed = 42;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const statuses = Object.keys(C.STATUS);
for (let round = 0; round < 500; round++) {
  const st = C.defaultState();
  st.meta.type = C.TYPES[Math.floor(rnd() * 4)].id;
  C.flatItems(st.meta.type, []).forEach(it => {
    if (rnd() < 0.8) st.items[it.id] = { s: statuses[Math.floor(rnd() * 5)], note: rnd() < 0.3 ? '=x,备注' : '', photos: Math.floor(rnd() * 5) };
  });
  const c = C.stats(st), vv = C.verdict(st);
  ok(c.coverage >= 0 && c.coverage <= 1, 'fuzz coverage range');
  ok(c.score >= 0 && c.score <= 100, 'fuzz score range');
  ok(c.todo + c.ok + c.minor + c.major + c.na === c.total, 'fuzz counts sum');
  if (vv.canReport) { ok(c.mustTodo === 0 && c.coverage >= 0.8, 'fuzz report gate'); }
  ok(typeof C.reportText(st) === 'string' && C.reportText(st).length > 20, 'fuzz report');
  ok(C.toCSV(st).split('\n').length === c.total + 1, 'fuzz csv rows');
  const rl2 = C.rectifyList(st);
  ok(rl2.every((x, i) => i === 0 || !(rl2[i - 1].s === 'minor' && x.s === 'major')), 'fuzz rectify order');
}
console.log('ALL PASS', n, 'assertions');
