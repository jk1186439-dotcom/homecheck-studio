'use strict';
/* 验房哨 HomeCheck core — pure logic, no DOM. UMD-ish for browser + node test. */
const TYPES = [
  { id: 'jingzhuang', name: '精装新房收房' },
  { id: 'maopi', name: '毛坯新房收房' },
  { id: 'ershou', name: '二手房验房' },
  { id: 'zufang', name: '租房交接' }
];
/* item: [name, must(1/0), hint, types(optional subset)] */
const SECTIONS = [
  { id: 'entry', name: '入户与玄关', items: [
    ['入户门开合与门锁', 1, '反复开关3次，锁舌、猫眼、门铃逐个试'],
    ['门框密封与门槛', 0, '关门看四周漏光，门槛有无破损'],
    ['玄关柜/鞋柜', 0, '柜门对齐、铰链、内部有无潮味', ['jingzhuang', 'ershou', 'zufang']],
    ['可视对讲/门禁', 0, '呼叫物业或家人实测通话与开锁']
  ]},
  { id: 'living', name: '客厅与餐厅', items: [
    ['墙面空鼓开裂', 0, '空鼓锤或硬币轻敲，裂缝拍照留尺'],
    ['地面平整与空鼓', 0, '地砖/地板逐块敲，翘边高低差'],
    ['吊顶与灯具', 0, '开灯全亮，吊顶接缝开裂、渗水印'],
    ['插座通电与相位', 1, '验电器逐个测，火零地接线是否正确'],
    ['空调洞与预留位', 0, '洞口坡度向外，预留插座位置']
  ]},
  { id: 'bedroom', name: '卧室', items: [
    ['墙面地面空鼓', 0, '同客厅标准，墙角重点看'],
    ['衣柜/定制柜', 0, '柜门、抽屉、内部板材封边', ['jingzhuang', 'ershou', 'zufang']],
    ['床头插座与开关', 0, '双控开关、USB口实测'],
    ['隔音与窗外噪声', 0, '关窗静听1分钟记录感受', ['ershou', 'zufang']]
  ]},
  { id: 'kitchen', name: '厨房', items: [
    ['橱柜与台面', 0, '柜门对齐、台面裂纹、挡水条打胶', ['jingzhuang', 'ershou', 'zufang']],
    ['水槽下水与渗漏', 1, '放满水再排，看柜内管口是否渗水'],
    ['油烟机与烟道止逆阀', 0, '开机听异响，纸巾测吸力', ['jingzhuang', 'ershou', 'zufang']],
    ['燃气灶点火', 1, '每个灶眼点火，火焰颜色与熄火保护', ['jingzhuang', 'ershou', 'zufang']],
    ['厨房插座与漏保', 1, '带开关插座、漏电保护实测']
  ]},
  { id: 'bath', name: '卫生间', items: [
    ['防水与闭水痕迹', 1, '看楼下对应位置/墙角返潮，问闭水记录'],
    ['地漏排水与反味', 1, '倒水测流速，闻反味，看存水弯'],
    ['马桶冲水与底座密封', 0, '冲水两次，底座打胶、晃动'],
    ['淋浴/浴缸与龙头', 0, '冷热水切换、花洒出水、混水阀'],
    ['洗手台下水渗漏', 1, '放水排空摸管口，柜内潮湿霉斑'],
    ['排气扇与浴霸', 0, '开机听声，纸巾测排风'],
    ['墙地砖空鼓', 0, '逐块敲，湿区空鼓易脱落']
  ]},
  { id: 'balcony', name: '阳台', items: [
    ['阳台地漏与排水坡度', 0, '倒水看是否向地漏流、不积水'],
    ['栏杆牢固与锈蚀', 1, '用力摇晃，焊点锈蚀、玻璃裂纹'],
    ['推拉门轨道与密封', 0, '推拉顺畅，锁扣、毛条'],
    ['洗衣机位水电', 0, '进水口、排水管、插座防溅盒']
  ]},
  { id: 'window', name: '门窗与墙面', items: [
    ['窗户开合与五金', 0, '每扇窗开关锁，铰链、执手松动'],
    ['玻璃划痕与中空起雾', 0, '斜光看划痕，中空层水汽'],
    ['窗框打胶与渗水痕', 1, '窗台下墙面水印，胶体开裂脱落'],
    ['纱窗完好', 0, '破洞、边框变形', ['jingzhuang', 'ershou', 'zufang']],
    ['内门开合与门吸', 0, '每扇门开关，门缝均匀、门吸有效']
  ]},
  { id: 'utility', name: '水电燃气（必查）', items: [
    ['配电箱与漏保跳闸测试', 1, '按漏保试验按钮应跳闸，回路标识清晰'],
    ['水表电表读数拍照', 1, '交接日读数拍照，双方确认'],
    ['总水阀开合', 1, '关总阀后龙头断水，阀门不渗漏'],
    ['燃气表与报警器', 1, '表具读数、报警器通电自检', ['jingzhuang', 'ershou', 'zufang']],
    ['水压与热水等待', 0, '最高点龙头水压，热水出水时间'],
    ['弱电箱与网线通断', 0, '网线测通或插路由器实测', ['jingzhuang', 'ershou']]
  ]},
  { id: 'handover', name: '资料与交接', items: [
    ['三书一证一表核对', 1, '住宅质量保证书/使用说明书/竣工备案等原件', ['jingzhuang', 'maopi']],
    ['钥匙数量与门禁卡', 1, '逐把试开，装修钥匙是否已失效'],
    ['面积实测与合同对比', 0, '套内实测记录，误差超3%按合同处理', ['jingzhuang', 'maopi', 'ershou']],
    ['物业费/水电燃气结清', 1, '卖方或前租客结清证明', ['ershou', 'zufang']],
    ['家具家电清单清点', 1, '按合同清单逐件核对型号成色', ['ershou', 'zufang']],
    ['维修基金/产权资料', 0, '缴纳凭证、产权证信息核对', ['ershou']]
  ]}
];
const STATUS = { todo: '未查', ok: '正常', minor: '轻微问题', major: '严重问题', na: '不适用' };

function buildChecklist(type, custom) {
  const out = [];
  for (const sec of SECTIONS) {
    const items = [];
    sec.items.forEach((it, i) => {
      if (it[3] && !it[3].includes(type)) return;
      items.push({ id: sec.id + '-' + i, section: sec.name, sectionId: sec.id, name: it[0], must: !!it[1], hint: it[2] || '', custom: false });
    });
    (custom || []).filter(c => c.section === sec.name).forEach(c => {
      items.push({ id: c.id, section: sec.name, sectionId: sec.id, name: c.name, must: !!c.must, hint: '自定义检查项', custom: true });
    });
    if (items.length) out.push({ id: sec.id, name: sec.name, items });
  }
  return out;
}
function flatItems(type, custom) { return buildChecklist(type, custom).flatMap(s => s.items); }
function entry(state, id) {
  const e = (state && state.items && state.items[id]) || {};
  return { s: STATUS[e.s] ? e.s : 'todo', note: String(e.note || ''), photos: Math.max(0, Math.min(99, parseInt(e.photos, 10) || 0)) };
}
function stats(state) {
  const items = flatItems(state.meta.type, state.custom);
  const c = { total: items.length, todo: 0, ok: 0, minor: 0, major: 0, na: 0, mustTotal: 0, mustTodo: 0, photos: 0 };
  const mustUnchecked = [], majorNoPhoto = [];
  for (const it of items) {
    const e = entry(state, it.id);
    c[e.s]++; c.photos += e.photos;
    if (it.must) { c.mustTotal++; if (e.s === 'todo') { c.mustTodo++; mustUnchecked.push(it); } }
    if (e.s === 'major' && e.photos === 0) majorNoPhoto.push(it);
  }
  const applicable = c.total - c.na;
  c.checked = applicable - c.todo;
  c.coverage = applicable ? c.checked / applicable : 0;
  c.score = Math.max(0, 100 - c.major * 8 - c.minor * 3);
  c.mustUnchecked = mustUnchecked; c.majorNoPhoto = majorNoPhoto;
  return c;
}
/* 防漏检守卫：必查未查或覆盖率<80% 不下正式结论 */
function verdict(state) {
  const c = stats(state);
  if (c.mustTodo > 0) return { level: 'blocked', canReport: false, text: '必查项还有 ' + c.mustTodo + ' 项未查（' + c.mustUnchecked.map(i => i.name).join('、') + '），不能生成正式结论。', stats: c };
  if (c.coverage < 0.8) return { level: 'incomplete', canReport: false, text: '检查覆盖率仅 ' + Math.round(c.coverage * 100) + '%（需≥80%），先查完再下结论。', stats: c };
  if (c.major > 0) return { level: 'major', canReport: true, text: '发现 ' + c.major + ' 项严重问题，建议整改复验后再签收/入住。', stats: c };
  if (c.minor > 0) return { level: 'minor', canReport: true, text: '无严重问题，' + c.minor + ' 项轻微问题列入整改清单跟踪。', stats: c };
  return { level: 'clean', canReport: true, text: '已查项目未发现问题（覆盖率 ' + Math.round(c.coverage * 100) + '%）。', stats: c };
}
function rectifyList(state) {
  const items = flatItems(state.meta.type, state.custom);
  const order = { major: 0, minor: 1 };
  return items.map(it => ({ ...it, ...entry(state, it.id) }))
    .filter(x => x.s === 'major' || x.s === 'minor')
    .sort((a, b) => order[a.s] - order[b.s] || a.section.localeCompare(b.section, 'zh'))
    .map(x => ({ ...x, deadlineDays: x.s === 'major' ? 7 : 30 }));
}
function reportText(state, opts) {
  const v = verdict(state), c = v.stats, m = state.meta;
  const typeName = (TYPES.find(t => t.id === m.type) || {}).name || m.type;
  const lines = [];
  lines.push('【验房记录】' + (m.title || '未命名房屋') + ' · ' + typeName + ' · ' + (m.date || ''));
  if (m.area || m.rooms) lines.push('面积/户型：' + [m.area ? m.area + '㎡' : '', m.rooms].filter(Boolean).join(' · '));
  lines.push('覆盖率 ' + Math.round(c.coverage * 100) + '%（已查 ' + c.checked + '/' + (c.total - c.na) + '）· 健康分 ' + c.score + ' · 正常 ' + c.ok + ' · 轻微 ' + c.minor + ' · 严重 ' + c.major + ' · 照片证据 ' + c.photos + ' 张');
  lines.push('结论：' + v.text);
  const list = rectifyList(state);
  if (list.length) {
    lines.push('', '整改清单（建议期限仅供协商参考）：');
    list.forEach((x, i) => lines.push((i + 1) + '. [' + (x.s === 'major' ? '严重' : '轻微') + '] ' + x.section + '·' + x.name + (x.note ? '：' + x.note : '') + '（照片 ' + x.photos + ' 张，建议 ' + x.deadlineDays + ' 天内整改）'));
  }
  if (c.majorNoPhoto.length) lines.push('', '提醒：' + c.majorNoPhoto.length + ' 项严重问题未登记照片证据（' + c.majorNoPhoto.map(i => i.name).join('、') + '），建议补拍。');
  if (opts && opts.draft) lines.push('', '（草稿：尚未满足正式报告条件）');
  lines.push('', '本记录为业主自验辅助，不替代专业验房机构检测。');
  return lines.join('\n');
}
function csvEscape(v) {
  let s = String(v == null ? '' : v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCSV(state) {
  const rows = [['区域', '检查项', '必查', '状态', '备注', '照片数']];
  for (const it of flatItems(state.meta.type, state.custom)) {
    const e = entry(state, it.id);
    rows.push([it.section, it.name, it.must ? '是' : '', STATUS[e.s], e.note, e.photos]);
  }
  return '\ufeff' + rows.map(r => r.map(csvEscape).join(',')).join('\n');
}
/* 粘贴导入问题：每行「检查项关键词 严重/轻微 备注」，按名称包含匹配 */
function parseDefectLines(text, state) {
  const items = flatItems(state.meta.type, state.custom);
  const applied = [], skipped = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    const sev = /严重|major/i.test(line) ? 'major' : /轻微|minor/i.test(line) ? 'minor' : null;
    const key = line.replace(/严重|轻微|major|minor/gi, '').trim().split(/\s+/)[0];
    const hit = key && items.find(it => it.name.includes(key) || key.includes(it.name.slice(0, 4)));
    if (!sev || !hit) { skipped.push(line); continue; }
    applied.push({ id: hit.id, name: hit.name, s: sev, note: line });
  }
  return { applied, skipped };
}
function sanitizeState(raw) {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const m = raw.meta || {};
  base.meta = {
    title: String(m.title || '').slice(0, 60),
    date: /^\d{4}-\d{2}-\d{2}$/.test(m.date || '') ? m.date : base.meta.date,
    type: TYPES.some(t => t.id === m.type) ? m.type : 'jingzhuang',
    area: String(m.area || '').slice(0, 12), rooms: String(m.rooms || '').slice(0, 30)
  };
  base.custom = Array.isArray(raw.custom) ? raw.custom.slice(0, 100)
    .filter(c => c && SECTIONS.some(s => s.name === c.section) && String(c.name || '').trim())
    .map((c, i) => ({ id: 'custom-' + i + '-' + String(c.id || i).replace(/[^\w-]/g, '').slice(0, 20), section: c.section, name: String(c.name).trim().slice(0, 60), must: !!c.must })) : [];
  base.items = {};
  if (raw.items && typeof raw.items === 'object') {
    for (const [k, v] of Object.entries(raw.items).slice(0, 500)) {
      if (v && STATUS[v.s]) base.items[String(k).slice(0, 80)] = { s: v.s, note: String(v.note || '').slice(0, 200), photos: Math.max(0, Math.min(99, parseInt(v.photos, 10) || 0)) };
    }
  }
  return base;
}
function defaultState() {
  return { meta: { title: '', date: new Date().toISOString().slice(0, 10), type: 'jingzhuang', area: '', rooms: '' }, items: {}, custom: [] };
}
function sampleState() {
  const s = defaultState();
  s.meta = { title: '示例房（虚构）', date: s.meta.date, type: 'jingzhuang', area: '89', rooms: '三室两厅一卫' };
  const set = (id, st, note, photos) => { s.items[id] = { s: st, note: note || '', photos: photos || 0 }; };
  set('entry-0', 'ok', '', 1); set('living-0', 'minor', '客厅东墙一处空鼓约巴掌大', 2);
  set('living-3', 'ok', '验电器全测', 1); set('kitchen-1', 'ok', '', 1);
  set('bath-1', 'major', '地漏排水慢且反味明显', 3); set('bath-0', 'todo');
  set('window-2', 'minor', '主卧窗台下墙面水印', 2); set('utility-0', 'ok', '漏保试验跳闸正常', 1);
  set('utility-1', 'ok', '读数已拍照', 2); set('handover-1', 'ok', '钥匙6把', 1);
  return s;
}
const api = { TYPES, SECTIONS, STATUS, buildChecklist, flatItems, entry, stats, verdict, rectifyList, reportText, toCSV, csvEscape, parseDefectLines, sanitizeState, defaultState, sampleState };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.HomeCheck = api;
