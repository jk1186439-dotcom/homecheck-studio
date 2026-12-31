'use strict';
const C = window.HomeCheck;
const KEY = 'homecheck-v1';
let state = load();
let filter = 'all', query = '';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return C.sanitizeState(JSON.parse(raw)); } catch (e) { /* ignore */ }
  return C.defaultState();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('本地存储已满，导出 JSON 备份'); } }
let toastTimer;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
async function copyText(text, okMsg) {
  try { await navigator.clipboard.writeText(text); toast(okMsg); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta);
    ta.select(); try { document.execCommand('copy'); toast(okMsg); } catch (_) { toast('复制失败，请长按手动复制'); }
    ta.remove();
  }
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function renderMeta() {
  $('mTitle').value = state.meta.title; $('mDate').value = state.meta.date;
  $('mType').value = state.meta.type; $('mArea').value = state.meta.area; $('mRooms').value = state.meta.rooms;
}
function render() {
  const v = C.verdict(state), c = v.stats;
  $('stats').innerHTML = [
    ['健康分', c.score], ['覆盖率', Math.round(c.coverage * 100) + '%'],
    ['已查', c.checked + '/' + (c.total - c.na)], ['严重', c.major],
    ['轻微', c.minor], ['必查未查', c.mustTodo], ['照片证据', c.photos + ' 张']
  ].map(([k, val]) => '<div class="stat"><b>' + esc(val) + '</b><span>' + esc(k) + '</span></div>').join('');
  $('barFill').style.width = Math.round(c.coverage * 100) + '%';
  const vd = $('verdict');
  vd.textContent = (v.canReport ? '✓ ' : '⛔ ') + v.text + (c.majorNoPhoto.length ? ' 另有 ' + c.majorNoPhoto.length + ' 项严重问题未登记照片。' : '');
  vd.className = 'verdict ' + v.level;
  $('btnReport').disabled = !v.canReport;

  const sections = C.buildChecklist(state.meta.type, state.custom);
  $('sections').innerHTML = sections.map(sec => {
    const rows = sec.items.filter(it => {
      const e = C.entry(state, it.id);
      if (query && !(it.name + sec.name).includes(query)) return false;
      if (filter === 'todo') return e.s === 'todo';
      if (filter === 'issue') return e.s === 'minor' || e.s === 'major';
      if (filter === 'must') return it.must;
      return true;
    }).map(it => {
      const e = C.entry(state, it.id);
      const btns = Object.keys(C.STATUS).map(s =>
        '<button class="st st-' + s + (e.s === s ? ' on' : '') + '" data-id="' + esc(it.id) + '" data-s="' + s + '" aria-pressed="' + (e.s === s) + '">' + C.STATUS[s] + '</button>').join('');
      return '<div class="item s-' + e.s + '">' +
        '<div class="item-head"><b>' + esc(it.name) + '</b>' + (it.must ? '<em class="must">必查</em>' : '') +
        (it.custom ? '<button class="del" data-del="' + esc(it.id) + '" aria-label="删除自定义项">删</button>' : '') + '</div>' +
        '<p class="hint">' + esc(it.hint) + '</p>' +
        '<div class="row wrap">' + btns + '</div>' +
        '<div class="row"><input class="note" data-note="' + esc(it.id) + '" value="' + esc(e.note) + '" maxlength="200" placeholder="备注：位置/程度/约定…" aria-label="备注">' +
        '<span class="photos">照片 <button data-ph="-1" data-id="' + esc(it.id) + '" aria-label="照片减一">−</button><b>' + e.photos + '</b><button data-ph="1" data-id="' + esc(it.id) + '" aria-label="照片加一">＋</button></span></div></div>';
    }).join('');
    if (!rows) return '';
    const done = sec.items.filter(it => C.entry(state, it.id).s !== 'todo').length;
    return '<section class="card"><div class="sec-head"><h2>' + esc(sec.name) + '</h2><span class="hint">' + done + '/' + sec.items.length + '</span>' +
      '<button class="ghost small" data-allok="' + esc(sec.id) + '">本区未查全标正常</button></div>' + rows + '</section>';
  }).join('') || '<section class="card"><p class="hint">没有符合筛选的检查项。</p></section>';

  const list = C.rectifyList(state);
  $('rectify').innerHTML = list.map(x =>
    '<li><b class="' + x.s + '">' + (x.s === 'major' ? '严重' : '轻微') + '</b> ' + esc(x.section) + '·' + esc(x.name) +
    (x.note ? '：' + esc(x.note) : '') + ' <span class="hint">照片 ' + x.photos + ' 张 · 建议 ' + x.deadlineDays + ' 天内</span></li>').join('');
  $('rectifyEmpty').style.display = list.length ? 'none' : '';
}

function init() {
  $('mType').innerHTML = C.TYPES.map(t => '<option value="' + t.id + '">' + t.name + '</option>').join('');
  $('cSection').innerHTML = C.SECTIONS.map(s => '<option>' + esc(s.name) + '</option>').join('');
  renderMeta(); render();

  const metaBind = [['mTitle', 'title'], ['mDate', 'date'], ['mArea', 'area'], ['mRooms', 'rooms']];
  metaBind.forEach(([id, k]) => $(id).addEventListener('input', e => { state.meta[k] = e.target.value; save(); render(); }));
  $('mType').addEventListener('change', e => { state.meta.type = e.target.value; save(); render(); toast('已切换模板，已填状态保留'); });

  $('filters').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    filter = b.dataset.f;
    document.querySelectorAll('#filters .chip').forEach(x => x.classList.toggle('on', x === b));
    render();
  });
  $('search').addEventListener('input', e => { query = e.target.value.trim(); render(); });

  $('sections').addEventListener('click', e => {
    const st = e.target.closest('[data-s]');
    if (st) {
      const id = st.dataset.id, cur = C.entry(state, id);
      state.items[id] = { ...cur, s: st.dataset.s }; save(); render(); return;
    }
    const ph = e.target.closest('[data-ph]');
    if (ph) {
      const id = ph.dataset.id, cur = C.entry(state, id);
      cur.photos = Math.max(0, Math.min(99, cur.photos + parseInt(ph.dataset.ph, 10)));
      state.items[id] = cur; save(); render(); return;
    }
    const allok = e.target.closest('[data-allok]');
    if (allok) {
      const sec = C.buildChecklist(state.meta.type, state.custom).find(s => s.id === allok.dataset.allok);
      let n = 0;
      sec.items.forEach(it => { const cur = C.entry(state, it.id); if (cur.s === 'todo') { state.items[it.id] = { ...cur, s: 'ok' }; n++; } });
      save(); render(); toast(n ? '已标记 ' + n + ' 项为正常（问题项未动）' : '本区无未查项'); return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      state.custom = state.custom.filter(c => c.id !== del.dataset.del);
      delete state.items[del.dataset.del]; save(); render(); toast('自定义项已删除');
    }
  });
  $('sections').addEventListener('change', e => {
    const n = e.target.closest('[data-note]'); if (!n) return;
    const cur = C.entry(state, n.dataset.note);
    state.items[n.dataset.note] = { ...cur, note: n.value.slice(0, 200) }; save(); render();
  });

  $('btnSample').addEventListener('click', () => { state = C.sampleState(); save(); renderMeta(); render(); toast('已载入虚构示例（必查未查完，报告被拦截）'); });
  $('btnReset').addEventListener('click', () => {
    if (!confirm('清空全部检查记录重新开始？建议先导出 JSON 备份。')) return;
    state = C.defaultState(); save(); renderMeta(); render(); toast('已清空');
  });
  $('btnPaste').addEventListener('click', () => {
    const r = C.parseDefectLines($('paste').value, state);
    r.applied.forEach(a => { const cur = C.entry(state, a.id); state.items[a.id] = { ...cur, s: a.s, note: a.note.slice(0, 200) }; });
    save(); render();
    toast('导入 ' + r.applied.length + ' 项' + (r.skipped.length ? '，' + r.skipped.length + ' 行未识别（需含检查项关键词+严重/轻微）' : ''));
  });
  $('btnCustom').addEventListener('click', () => {
    const name = $('cName').value.trim();
    if (!name) { toast('先填自定义项名称'); return; }
    state.custom.push({ id: 'custom-' + Date.now().toString(36), section: $('cSection').value, name: name.slice(0, 60), must: $('cMust').checked });
    $('cName').value = ''; $('cMust').checked = false;
    save(); render(); toast('已添加自定义项');
  });
  $('btnReport').addEventListener('click', () => {
    const v = C.verdict(state);
    if (!v.canReport) { toast(v.text); return; }
    copyText(C.reportText(state), '验房报告已复制');
  });
  $('btnDraft').addEventListener('click', () => copyText(C.reportText(state, { draft: true }), '草稿已复制（标注未达标）'));
  $('btnPrint').addEventListener('click', () => {
    $('printArea').innerHTML = '<pre>' + esc(C.reportText(state, { draft: !C.verdict(state).canReport })) + '</pre>';
    window.print();
  });
  $('btnCSV').addEventListener('click', () => download('homecheck.csv', C.toCSV(state), 'text/csv;charset=utf-8'));
  $('btnJSON').addEventListener('click', () => download('homecheck.json', JSON.stringify(state, null, 2), 'application/json'));
  $('fileJSON').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { state = C.sanitizeState(JSON.parse(await f.text())); save(); renderMeta(); render(); toast('导入成功'); }
    catch (_) { toast('导入失败：不是有效的 JSON'); }
    e.target.value = '';
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
document.addEventListener('DOMContentLoaded', init);
