/* ===================== 动作 ===================== */
function moveItem(arr, i, dir) {
  var j = i + dir;
  if (j < 0 || j >= arr.length) return false;
  var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  return true;
}
function csvOf(tpl, rep) {
  if (tpl && tpl.layout === 'fx') return fxCsv(tpl, rep);
  var cols = (tpl.table && tpl.table.columns) || [];
  var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
  var lines = [cols.map(function (c) { return q(c.label); }).join(',')];
  var rows = rowsOf(tpl, rep);
  rows.forEach(function (r, ri) {
    lines.push(cols.map(function (c) {
      var v = (r && r[c.id] != null) ? r[c.id] : '';
      if (c.seq && String(v).trim() === '') v = pad2(ri + 1);
      return q(v);
    }).join(','));
  });
  return '\ufeff' + lines.join('\r\n');
}
/* F24：模板内容指纹（忽略 id 与时间戳），用于「相同跳过」 */
function tplFingerprint(t) {
  try {
    var c = clone(t);
    delete c.id; delete c.createdAt; delete c.updatedAt;
    return JSON.stringify(c);
  } catch (e) { return ''; }
}
function importTemplates(arr, opts) {
  opts = opts || {};
  var list = DB.templates();
  var n = 0, skip = 0;
  arr.forEach(function (t) {
    if (!t || !t.fields || !Array.isArray(t.fields)) return;
    var c = clone(t);
    if (opts.merge) {
      /* 恢复备份：id 或内容相同 → 跳过；否则按原 id 保留，不产生副本 */
      var fp = tplFingerprint(c);
      var hit = false;
      for (var i = 0; i < list.length; i++) {
        if ((c.id && list[i].id === c.id) || tplFingerprint(list[i]) === fp) { hit = true; break; }
      }
      if (hit) { skip++; return; }
      if (!c.id) c.id = uid('tpl');
    } else {
      c.id = uid('tpl');
      c.name = (c.name || '导入模板') + '·导入';
    }
    if (!c.table) c.table = { enabled: true, rows: 8, autoNo: true, sumLabel: '合计', caption: '', columns: [] };
    if (!c.footer) c.footer = { note: '', signs: [], stub: '' };
    c.createdAt = c.updatedAt = Date.now();
    list.push(c);
    n++;
  });
  DB.saveTemplates(list);
  return opts.merge ? { n: n, skip: skip } : n;
}

/* 在 at 位置插入一个时间段列（数据、明细列一起同步） */
function fxInsertSlot(f2, at) {
  if (f2.times.length >= FX_SLOTS_MAX) { toast('最多 ' + FX_SLOTS_MAX + ' 个时间段', 'err'); return; }
  at = Math.max(0, Math.min(f2.times.length, Number(at) || 0));
  f2.times.splice(at, 0, { a: '', b: '' });
  var cc = f2.cols || 2;
  var blankCells = [];
  for (var c3 = 0; c3 < cc; c3++) blankCells.push('');
  f2.items.forEach(function (it) {
    if (!it.cs) it.cs = [];
    it.cs.splice.apply(it.cs, [at * cc, 0].concat(blankCells));
  });
  STATE.fxSlot = at;
  try { LS.set('rws_draft_' + (STATE.tpl ? STATE.tpl.id : ''), STATE.rep); } catch (e) { }
  render();
}

/* F29: 实时预览默认收起；手动展开/收起后记住选择 */
function pvFoldStored() {
  var v = null;
  try { v = LS.get('rws_pv_fold'); } catch (e) { v = null; }
  if (v == null) return true;
  return !(v === '0' || v === 0 || v === false);
}
function pvFoldCls() { return pvFoldStored() ? ' fold' : ''; }
function pvFoldTxt() { return pvFoldStored() ? '展开' : '收起'; }
var ACTIONS = {
  setTheme: function (el) { LS.set(K_THEME, el.dataset.v); applyTheme(); render(); },
  setLang: function (el) { LS.set(K_LANG, el.dataset.v); render(); },
  goWork: function () { location.hash = '#/'; render(); },
  goReports: function () { location.hash = '#/reports'; render(); },
  newReport: function () {
    /* 只列已关联产品的模板；未关联产品的模板不出现在新建报表列表里 */
    var tpls = DB.templates().filter(function (t) { return tplProdIds(t).length > 0; });
    if (!tpls.length) { toast('还没有关联产品的模板，去 设置 → 模板管理 为模板关联产品', 'err'); return; }
    var acts = tpls.map(function (t) {
      return [t.name || '未命名模板', 'fill', t.id, '', 'edit'];
    });
    openSheet('新建报表 · 选择模板', acts);
  },
  goSettings: function () { location.hash = '#/settings'; render(); },
  goHelp: function () { location.hash = '#/help'; render(); },
  goShift: function () { location.hash = '#/shift'; render(); },
  goLines: function () { location.hash = '#/lines'; render(); },
  goTpls: function () { location.hash = '#/tpls'; render(); },
  goPdims: function (b) { location.hash = '#/pdims/' + b.dataset.id; render(); },
  saveShift: function () {
    var c = shiftCfg();
    var ins = document.querySelectorAll('[data-sf]');
    for (var i = 0; i < ins.length; i++) {
      var el = ins[i], k = el.dataset.sf, v = String(el.value || '').trim();
      if (k === 'a' || k === 'b') { if (v) c[k] = v; continue; }
      var hv = hhmmFix(v);
      if (!hv) { toast('请输入有效时间（HH:MM）', 'err'); return; }
      c[k] = hv;
    }
    if (hhmmMin(c.start) === hhmmMin(c.end)) { toast('开始与结束时间不能相同', 'err'); return; }
    if (!c.a) c.a = '白班';
    if (!c.b) c.b = '夜班';
    LS.set('rws_shift_v1', { start: c.start, end: c.end, a: c.a, b: c.b });
    toast(T('saved'));
    render();
  },
  resetShift: function () {
    askDialog('恢复默认班别', '将恢复默认 08:00–20:00 · 白班 / 夜班。', '恢复', function () {
      LS.set('rws_shift_v1', shiftDef());
      toast('已恢复默认班别设置');
      render();
    });
  },
  newLine: function () {
    var prods = DB.products();
    inputDialog('新增产品线', [
      { label: '产品线名称', value: '', ph: '例如：Boya / 新产品线' },
      { label: '标识色', type: 'color', value: LINE_PALETTE[prods.length % LINE_PALETTE.length] },
      { label: '产品编码（可留空）', value: '', ph: '可选，如 P-001' }
    ], '创建', function (v) {
      var name = String(v[0] || '').trim();
      if (!name) { toast('请输入产品线名称', 'err'); return; }
      var list = DB.products();
      var color = lineColorOk(v[1]) ? String(v[1]).toLowerCase() : LINE_PALETTE[list.length % LINE_PALETTE.length];
      var p = { id: uid('p'), name: name, code: String(v[2] || '').trim(), note: '', color: color,
        enums: {}, createdAt: Date.now(), updatedAt: Date.now() };
      list.push(p);
      DB.saveProducts(list);
      toast('产品线「' + name + '」已创建');
      render();
    });
  },
  lineMenu: function (b) {
    var p = DB.getProduct(b.dataset.id);
    if (!p) return;
    var prods = DB.products(), idx = 0;
    for (var i = 0; i < prods.length; i++) if (prods[i].id === p.id) idx = i;
    openSheet('产品线：' + p.name, [
      ['进入产品', 'openProduct', p.id, '', 'grid'],
      ['维度值（机型/状态/颜色…）', 'editDimEnums', p.id, '', 'table'],
      ['标识色 · ' + lineColor(p, idx), 'lineColor', p.id, '', 'image'],
      ['改名 / 编码 / 备注', 'renameProduct', p.id, '', 'edit'],
      ['复制（含模板）', 'copyProduct', p.id, '', 'copy'],
      ['删除产品线', 'delProduct', p.id, 'danger', 'trash']
    ]);
  },
  lineColor: function (b) {
    var p = DB.getProduct(b.dataset.id);
    if (!p) return;
    var prods = DB.products(), idx = 0;
    for (var i = 0; i < prods.length; i++) if (prods[i].id === p.id) idx = i;
    inputDialog('标识色 · ' + p.name, [
      { label: '标识色（点色块或填 #RRGGBB）', type: 'color', value: lineColor(p, idx) }
    ], '保存', function (v) {
      if (!lineColorOk(v[0])) { toast('请输入有效色值（#RRGGBB）', 'err'); return; }
      p.color = String(v[0]).toLowerCase();
      p.updatedAt = Date.now();
      DB.saveProducts(DB.products().map(function (x) { return x.id === p.id ? p : x; }));
      toast('标识色已保存');
      render();
    });
  },
  lineTplDim: function (b) {
    var seg = String(b.dataset.id || '').split('|');
    var p = DB.getProduct(seg[0]), t = DB.getTpl(seg[1]);
    if (!p || !t) return;
    closeSheetBox();
    var cf = (p.tplCfg && p.tplCfg[t.id]) || {};
    var tc = cf.fxTime || t.fxTime || { start: '08:10', dur: 120, shift: 12, slots: FX_SLOTS };
    var items = (typeof cf.fxItems === 'string' && cf.fxItems.trim()) ? cf.fxItems
      : ((typeof t.fxItems === 'string' && t.fxItems.trim()) ? t.fxItems : FX_ITEMS.join('、'));
    inputDialog('模板维度 · ' + p.name + ' × ' + t.name, [
      { label: '首个时段开始（HH:MM）', value: tc.start || '08:10', ph: '08:10' },
      { label: '每段时长（分钟，5–720）', value: String(Number(tc.dur) || 120) },
      { label: '夜班偏移（小时，0–23）', value: String(tc.shift == null ? 12 : Number(tc.shift)) },
      { label: '时段数量（1–' + FX_SLOTS_MAX + '）', value: String(Number(tc.slots) || FX_SLOTS) },
      { label: '不良项目（用「、」或「；」分隔）', type: 'textarea', value: items }
    ], '保存', function (v) {
      var hv = hhmmFix(v[0]);
      if (!hv) { toast('请输入有效时间（HH:MM）', 'err'); return; }
      var dur = Number(v[1]), sh = Number(v[2]), sl = Number(v[3]);
      if (!(dur >= 5 && dur <= 720)) { toast('每段时长需在 5–720 分钟', 'err'); return; }
      if (!(sh >= 0 && sh <= 23)) { toast('夜班偏移需在 0–23 小时', 'err'); return; }
      if (!(sl >= 1 && sl <= FX_SLOTS_MAX)) { toast('时段数量需在 1–' + FX_SLOTS_MAX + ' 段', 'err'); return; }
      var list = String(v[4] || '').split(/[、;；,，\s]+/).map(function (x) { return String(x).trim(); }).filter(Boolean);
      if (!list.length) { toast('请至少填一个不良项目', 'err'); return; }
      p.tplCfg = (p.tplCfg && typeof p.tplCfg === 'object') ? p.tplCfg : {};
      p.tplCfg[t.id] = {
        fxTime: { start: hv, dur: Math.round(dur), shift: Math.round(sh), slots: Math.round(sl) },
        fxItems: list.join('、')
      };
      p.updatedAt = Date.now();
      DB.saveProducts(DB.products().map(function (x) { return x.id === p.id ? p : x; }));
      toast('已保存「' + t.name + '」在「' + p.name + '」下的时间 / 项目维度');
      render();
    });
  },
  back: function (b) {
    var t = (b && b.dataset && b.dataset.hash) || '#/';
    if (location.hash !== t) location.hash = t;
    render();
  },
  openPv: function () {
    var d = $('#pvDrawer');
    if (!d || !STATE.tpl) return;
    var rep = (STATE.mode === 'design') ? null : STATE.rep;
    PV_ZOOM = 1;
    $('#pvBody').innerHTML = previewBlock(STATE.tpl, rep);
    $('#pvTitle').textContent = STATE.tpl.title || STATE.tpl.name || '预览';
    d.classList.add('on');
    setTimeout(fitPreviews, 40);
  },
  closePv: function () { var d = $('#pvDrawer'); if (d) d.classList.remove('on'); },
  drPrint: function () {
    if (!STATE.tpl) return;
    printSheet(STATE.tpl, (STATE.mode === 'design') ? newReport(STATE.tpl) : STATE.rep);
  },
  tab: function (b) { STATE.tab = b.dataset.i; render(); },

  openProduct: function (b) {
    STATE.pid = b.dataset.id;
    location.hash = '#/p/' + b.dataset.id;
    render();
  },
  setPf: function (b) { STATE.pf = b.dataset.v; refreshList(); },
  pvFold: function (b) {
    var box = b.closest('.pv-dock') || b.closest('.paper-col');
    if (!box) return;
    var fold = box.classList.toggle('fold');
    try { LS.set('rws_pv_fold', fold ? '1' : '0'); } catch (e0) { }
    b.textContent = fold ? '展开' : '收起';
    if (!fold) setTimeout(fitPreviews, 30);
  },
  dimToggle: function (b) {
    var tpl = STATE.tpl;
    if (!tpl) return;
    tpl.dim = tpl.dim || { enabled: true, dims: [], metrics: [] };
    var k = b.dataset.v;
    var arr = tpl.dim.dims || (tpl.dim.dims = []);
    var i = arr.indexOf(k);
    if (i >= 0) arr.splice(i, 1);
    else {
      if (arr.length >= 3) { toast('最多选 3 个行维度', 'err'); return; }
      arr.push(k);
    }
    persistTpl();
    render();
  },
  dimAddMetric: function () {
    var tpl = STATE.tpl;
    if (!tpl) return;
    tpl.dim = tpl.dim || { enabled: true, dims: [], metrics: [] };
    if (!tpl.dim.metrics) tpl.dim.metrics = [];
    if (tpl.dim.metrics.length >= 4) { toast('最多 4 个指标', 'err'); return; }
    tpl.dim.metrics.push({ id: uid('m'), label: '', on: true });
    persistTpl();
    render();
  },
  dimDelMetric: function (b) {
    var tpl = STATE.tpl;
    if (!tpl || !tpl.dim || !tpl.dim.metrics) return;
    tpl.dim.metrics.splice(Number(b.dataset.i), 1);
    persistTpl();
    render();
  },
  dimApply: function () {
    var tpl = STATE.tpl;
    if (!tpl) return;
    tpl.dim = tpl.dim || {};
    tpl.dim.enabled = true;
    if (!(tpl.dim.dims || []).length) tpl.dim.dims = ['model'];
    if (!(tpl.dim.metrics || []).length) tpl.dim.metrics = [{ id: uid('m'), label: '数量', on: true }];
    tpl.dim.metrics.forEach(function (m) { if (!m.label) m.label = '数量'; });
    materializeDim(tpl);
    persistTpl();
    toast('已按维度生成明细列');
    render();
  },
  dimClear: function () {
    var tpl = STATE.tpl;
    if (!tpl) return;
    tpl.table = tpl.table || {};
    tpl.table.columns = [];
    tpl.dim = tpl.dim || {};
    tpl.dim.enabled = false;
    persistTpl();
    toast('已清空明细列');
    render();
  },
  editDimEnums: function (b) {
    var p = DB.getProduct(b.dataset.id);
    if (!p) return;
    closeSheetBox();
    var en = p.enums || {};
    var txt = function (k) { return (en[k] || []).join('、'); };
    inputDialog('维度值 · ' + p.name, [
      { label: '机种（顿号或换行分隔，会成为填报时的下拉项）', type: 'textarea', value: txt('model'), ph: 'FX2610、FX2612' },
      { label: '状态', type: 'textarea', value: txt('status'), ph: '合格、待检、不良' },
      { label: '颜色', type: 'textarea', value: txt('color'), ph: '黑色、白色' },
      { label: '形态', type: 'textarea', value: txt('form'), ph: '成品、半成品' },
      { label: '仓库', type: 'textarea', value: txt('warehouse'), ph: '成品仓、物料仓' }
    ], '保存', function (v) {
      var keys = ['model', 'status', 'color', 'form', 'warehouse'];
      p.enums = p.enums || {};
      keys.forEach(function (k, i) {
        p.enums[k] = String(v[i] || '').split(/[、,，\s]+/).map(function (x) { return x.trim(); }).filter(Boolean);
      });
      p.updatedAt = Date.now();
      DB.saveProducts(DB.products().map(function (x) { return x.id === p.id ? p : x; }));
      toast('维度值已保存');
      render();
    });
  },
  setRf: function (b) { STATE.rf = b.dataset.v; refreshList(); },
  clearQ: function () {
    if (route().view === 'reports') { STATE.rq = ''; } else { STATE.pq = ''; }
    var inp = document.querySelector('[data-q]');
    if (inp) inp.value = '';
    refreshList();
  },
  prodMenu: function (b) {
    var p = DB.getProduct(b.dataset.id);
    if (!p) return;
    openSheet('产品：' + p.name, [
      ['进入产品', 'openProduct', p.id, '', 'grid'],
      ['维度值（机型/状态/颜色…）', 'editDimEnums', p.id, '', 'table'],
      ['改名 / 编码 / 备注', 'renameProduct', p.id, '', 'edit'],
      ['复制（含模板）', 'copyProduct', p.id, '', 'copy'],
      ['删除产品', 'delProduct', p.id, 'danger', 'trash']
    ]);
  },
  tplMenu: function (b) {
    var t = DB.getTpl(b.dataset.id);
    if (!t) return;
    openSheet('模板：' + t.name, [
      ['填写出表', 'fill', t.id, '', 'edit'],
      ['设计模板', 'design', t.id, '', 'table'],
      ['关联产品（已关联 ' + tplProdIds(t).length + ' 个）', 'tplAssoc', t.id, '', 'grid'],
      ['复制到其他产品…', 'dup', t.id, '', 'copy'],
      [(t.layout === 'qc' || t.layout === 'fx' ? '切回标准表格版式' : '设为品质明细表版式 QPO1004-08'), 'setQcLayout', t.id, '', 'table'],
      [(t.layout === 'fx' ? '切回标准表格版式' : '设为 FX 阳极检包版式'), 'setFxLayout', t.id, '', 'table'],
      ['导出 JSON', 'expTpl', t.id, '', 'down'],
      ['删除模板', 'delTpl', t.id, 'danger', 'trash']
    ]);
  },
  tplAssoc: function (b) {
    var t = DB.getTpl(b.dataset.id);
    if (!t) return;
    var prods = DB.products();
    if (!prods.length) { toast('还没有产品线：先到 设置 → 产品线管理 新增', 'err'); return; }
    var cur = tplProdIds(t);
    openSheet('关联产品 · ' + (t.name || '未命名模板') + '（点一下切换关联）', prods.map(function (p) {
      return [(cur.indexOf(p.id) >= 0 ? '✓ ' : '　') + esc(p.name || '未命名产品线'), 'tplAssocTg', t.id + '|' + p.id, '', 'grid'];
    }));
  },
  tplAssocTg: function (b) {
    var seg = String(b.dataset.id || '').split('|');
    var t0 = DB.getTpl(seg[0]), p = DB.getProduct(seg[1]);
    if (!t0 || !p) return;
    var list = DB.templates(), t = null;
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === t0.id) t = list[i];
    if (!t) return;
    var cur = tplProdIds(t).slice();
    var at = cur.indexOf(p.id);
    if (at >= 0) cur.splice(at, 1); else cur.push(p.id);
    t.prodIds = cur;
    delete t.productId;
    t.updatedAt = Date.now();
    DB.saveTemplates(list);
    /* 取消关联时清掉该产品下这份模板的维度配置 */
    if (at >= 0) {
      var prods = DB.products(), pc = null;
      for (var j = 0; j < prods.length; j++) if (prods[j] && prods[j].id === p.id) pc = prods[j];
      if (pc && pc.tplCfg && pc.tplCfg[t.id]) { delete pc.tplCfg[t.id]; DB.saveProducts(prods); }
    }
    toast(at >= 0 ? ('已取消关联「' + (p.name || '') + '」') : ('已关联「' + (p.name || '') + '」'));
    render();
    ACTIONS.tplAssoc({ dataset: { id: t.id } });
  },
  repMenu: function (b) {
    var list = DB.reports(), r = null;
    for (var i = 0; i < list.length; i++) if (list[i].id === b.dataset.id) r = list[i];
    if (!r) return;
    openSheet('报表：' + (r.tplName || '') + ' ' + (r.no || ''), [
      ['查看 / 打印', 'openRep', r.id, '', 'eye'],
      ['继续修改', 'editRep', r.id, '', 'edit'],
      ['导出（图片 / PDF / CSV / JSON）', 'expPanel', r.id, '', 'export'],
      ['删除报表', 'delRep', r.id, 'danger', 'trash']
    ]);
  },
  closeDlg: function () { closeDlg(); },
  closeSheet: function () { closeSheetBox(); },
  newProduct: function () {
    inputDialog('新建产品', [
      { label: '产品名称', value: '', ph: '例如：注塑车间 / 3号产线' },
      { label: '产品编码（可留空）', value: '', ph: '可选，如 P-001' }
    ], '创建', function (v) {
      var name = v[0] || '未命名产品';
      var p = { id: uid('p'), name: name, code: v[1] || '', note: '', enums: {}, createdAt: Date.now(), updatedAt: Date.now() };
      var list = DB.products();
      list.push(p);
      DB.saveProducts(list);
      STATE.pid = p.id;
      location.hash = '#/p/' + p.id;
      render();
      toast('已创建产品');
    });
  },
  renameProduct: function (b) {
    var p = DB.getProduct(b.dataset.id);
    if (!p) return;
    closeSheetBox();
    inputDialog('编辑产品', [
      { label: '产品名称', value: p.name, ph: '产品名称' },
      { label: '产品编码（可留空）', value: p.code || '', ph: '可选' },
      { label: '备注（可留空）', value: p.note || '', ph: '用途 / 车间 / 负责人等' }
    ], '保存', function (v) {
      p.name = v[0] || p.name;
      p.code = v[1];
      p.note = v[2];
      p.updatedAt = Date.now();
      DB.saveProducts(DB.products().map(function (x) { return x.id === p.id ? p : x; }));
      /* F19：改名/改编码后，把旧报表里冗余的产品名同步过来（导出、搜索、明细表抬头一致） */
      var reps = DB.reports(), ch = false;
      reps.forEach(function (x) {
        if (x.productId !== p.id) return;
        if (x.productName !== p.name) { x.productName = p.name; ch = true; }
        if (x.snapshot && x.snapshot.productId === p.id && x.snapshot.productName !== p.name) {
          x.snapshot.productName = p.name; ch = true;
        }
      });
      if (ch) DB.saveReports(reps);
      toast('已保存');
      render();
    });
  },
  copyProduct: function (b) {
    var p = DB.getProduct(b.dataset.id);
    if (!p) return;
    var prods = DB.products();
    var np = { id: uid('p'), name: p.name + ' 副本', code: p.code || '', note: p.note || '', createdAt: Date.now(), updatedAt: Date.now() };
    prods.push(np);
    var tpls = DB.templates(), add = [];
    tpls.forEach(function (t) {
      if (!tplInProd(t, p.id)) return;
      var c = clone(t);
      c.id = uid('tpl');
      c.prodIds = [np.id];
      delete c.productId;
      c.createdAt = c.updatedAt = Date.now();
      add.push(c);
    });
    DB.saveProducts(prods);
    DB.saveTemplates(tpls.concat(add));
    toast('已复制产品及 ' + add.length + ' 套模板');
    render();
  },
  delProduct: function (b) {
    var p = DB.getProduct(b.dataset.id);
    if (!p) return;
    var n = prodTpls(p.id).length;
    closeSheetBox();
    askDialog('删除产品「' + p.name + '」',
      n ? ('该产品关联着 ' + n + ' 套模板，删除后只解除关联（模板保留在模板管理），删除后可在设置 → 回收站恢复。') : '删除后可在设置 → 回收站恢复。',
      '删除', function () {
        DB.trashPush('prod', p);
        DB.saveProducts(DB.products().filter(function (x) { return x.id !== p.id; }));
        var tpls = DB.templates();
        tpls.forEach(function (t) {
          if (Array.isArray(t.prodIds)) t.prodIds = t.prodIds.filter(function (x) { return x !== p.id; });
          if (t.productId === p.id) t.productId = '';
        });
        DB.saveTemplates(tpls);
        toast('已删除');
        render();
      });
  },
  scanGo: function (b) {
    var pid = (b && b.dataset && b.dataset.pid) || '';
    STATE.scan = null;
    location.hash = '#/scan' + (pid ? '/' + pid : '');
  },
  scanReset: function () {
    STATE.scan = null;
    render();
  },
  scanAddCol: function () {
    var sc = scanState();
    var last = sc.cols.length ? sc.cols[sc.cols.length - 1] : null;
    var wd = last ? last.wpx : 60;
    var x0 = last ? last.x1 : 0;
    sc.cols.push({ x0: x0, x1: x0 + wd, wpx: wd, weight: last ? last.weight : 1 });
    sc.names.push('');
    sc.info = sc.cols.length + ' 列（手动校正过）';
    render();
  },
  scanDelCol: function () {
    var sc = scanState();
    if (!sc.cols.length) { toast('还没有列'); return; }
    sc.cols.pop(); sc.names.pop();
    sc.info = sc.cols.length + ' 列（手动校正过）';
    render();
  },
  /* F37：从某份报表生成/打开「前八项品质明细」汇总模板（数据实时关联该报表） */
  sumMake: function (el) {
    var rep = DB.getRep(el.getAttribute('data-id'));
    if (!rep) { toast('报表不存在', 'err'); return; }
    var list = DB.templates(), found = null, i;
    for (i = 0; i < list.length; i++) {
      var t0 = list[i];
      if (t0.layout === 'sum' && t0.table && t0.table.linkRepId === rep.id) { found = t0; break; }
    }
    if (!found) {
      /* F59：套用该产品下已有的汇总模板（只把源报表与快照换成本份报表） */
      var shared = sumFindTpl(rep);
      if (shared) {
        if (!shared.table) shared.table = {};
        shared.table.linkRepId = rep.id;
        shared.table.sumData = sumSnapshot(rep);
        if (rep.productId && !tplProdIds(shared).length) { shared.prodIds = [rep.productId]; delete shared.productId; }
        shared.updatedAt = Date.now();
        var l2 = DB.templates();
        for (i = 0; i < l2.length; i++) { if (l2[i] && l2[i].id === shared.id) { l2[i] = shared; break; } }
        DB.saveTemplates(l2);
        found = shared;
        toast('已套用模板「' + (shared.name || '前八项品质明细') + '」');
      }
    }
    if (!found) {
      /* F59：套用该产品下已有的汇总模板（只把源报表与快照换成本份报表） */
      var shared = sumFindTpl(rep);
      if (shared) {
        if (!shared.table) shared.table = {};
        shared.table.linkRepId = rep.id;
        shared.table.sumData = sumSnapshot(rep);
        if (rep.productId && !tplProdIds(shared).length) { shared.prodIds = [rep.productId]; delete shared.productId; }
        shared.updatedAt = Date.now();
        var l2 = DB.templates();
        for (i = 0; i < l2.length; i++) { if (l2[i] && l2[i].id === shared.id) { l2[i] = shared; break; } }
        DB.saveTemplates(l2);
        found = shared;
        toast('已套用模板「' + (shared.name || '前八项品质明细') + '」');
      }
    }
    if (!found) {
      var t = newTemplate();
      t.layout = 'sum';
      t.paper = 'A4P';   /* F41：纵向 */
      t.name = '前八项品质明细';
      t.title = '检包段截止前八项品质明细';
      t.prodIds = rep.productId ? [rep.productId] : [];
      t.fields = [];
      t.margin = 8;
      t.table = { enabled: false, rows: 0, autoNo: false, columns: [], linkRepId: rep.id,
        sumData: sumSnapshot(rep) };   /* F39：点击汇总那一刻的源报表数据快照 */
      list.push(t);
      DB.saveTemplates(list);
      found = t;
      toast('已生成汇总模板「' + t.name + '」');
    }
    STATE.tab = 'basic';
    location.hash = '#/fill/' + found.id;
  },
  sumRefresh: function (el) {
    var t = DB.getTpl(el.getAttribute('data-id'));
    if (!t) { toast('模板不存在', 'err'); return; }
    var src = sumSrcRep(null, t);
    if (!src) { toast('源报表已删除，无法刷新', 'err'); return; }
    var list = DB.templates(), i;
    for (i = 0; i < list.length; i++) {
      if (list[i].id === t.id) {
        if (!list[i].table) list[i].table = {};
        list[i].table.sumData = sumSnapshot(src);
        list[i].updatedAt = Date.now();
        break;
      }
    }
    DB.saveTemplates(list);
    toast('已按源报表当前数据刷新');
    render();
  },
  sumExport: function (el) {
    exportImage('sum:' + el.getAttribute('data-id'));
  },
  sumPrint: function (el) {
    var t = DB.getTpl(el.getAttribute('data-id'));
    if (!t) { toast('模板不存在', 'err'); return; }
    var src = sumSrcRep(null, t);
    printSheet(t, { sumLink: src ? src.id : '' });
  },
  scanBuild: function () {
    var sc = scanState();
    if (!sc.cols.length) { toast('还没有列，先选图片或点「加一列」', 'err'); return; }
    var cells = sc.cells || [];
    var body = cells.length > 1 ? cells.slice(1) : [];
    var name = String(sc.name || '').trim() || '图片表格';
    var cols = sc.cols.map(function (c, i) {
      var lb = String(sc.names[i] || (cells[0] && cells[0][i]) || '').trim();
      return { id: uid('c'), label: lb || ('列' + (i + 1)), type: 'text',
        weight: Math.max(1, Math.round((Number(c.weight) || 1) * 10) / 10),
        align: i === 0 ? 'left' : 'center', sum: false, seq: false };
    });
    var preset = body.map(function (rc) {
      var o = {};
      cols.forEach(function (c, i) { o[c.id] = String((rc && rc[i]) || ''); });
      return o;
    });
    var nRows = body.length || Math.max(1, Math.min(60, Number(sc.rows) || 8));
    var t = newTemplate();
    t.name = name;
    t.title = name;
    t.prodIds = (STATE.scanPid && DB.getProduct(STATE.scanPid)) ? [STATE.scanPid] : [];
    delete t.productId;
    t.fields = [];
    t.table = { enabled: true, rows: Math.max(1, Math.min(60, nRows)),
      autoNo: true, sumLabel: '合计', caption: '', columns: cols, presetRows: preset };
    var list = DB.templates();
    list.push(t);
    DB.saveTemplates(list);
    STATE.scan = null;
    toast(preset.length
      ? ('模板「' + name + '」已保存，图片里的文字作为示例数据，新建填报会自动带出')
      : ('模板「' + name + '」已保存'));
    location.hash = '#/tpls';
  },
  newTpl: function () {
    /* 模板默认不归属产品；关联产品在模板管理 → 卡片「⋯」→「关联产品」里指定 */
    var t = newTemplate();
    var list = DB.templates();
    list.push(t);
    DB.saveTemplates(list);
    STATE.tab = 'basic';
    location.hash = '#/design/' + t.id;
  },
  design: function (b) { STATE.tab = 'basic'; location.hash = '#/design/' + b.dataset.id; },
  fill: function (b) {
    var tid = b.dataset.id, t = DB.getTpl(tid);
    var ids = t ? tplProdIds(t).filter(function (id) { return !!DB.getProduct(id); }) : [];
    if (ids.length > 1) {
      openSheet('选择产品 · 填写「' + ((t && t.name) || '未命名模板') + '」', ids.map(function (id) {
        var pp = DB.getProduct(id) || {};
        return [esc(pp.name || '未命名产品线'), 'fillIn', tid + '|' + id, '', 'grid'];
      }));
      return;
    }
    STATE.fillProd = { tid: tid, pid: ids.length === 1 ? ids[0] : '' };
    if (location.hash !== '#/fill/' + tid) location.hash = '#/fill/' + tid;
    else render();
  },
  fillIn: function (b) {
    var seg = String(b.dataset.id || '').split('|');
    STATE.fillProd = { tid: seg[0], pid: seg[1] || '' };
    if (location.hash !== '#/fill/' + seg[0]) location.hash = '#/fill/' + seg[0];
    else render();
  },
  dup: function (b) {
    var t = DB.getTpl(b.dataset.id);
    if (!t) return;
    /* 模板复制：选目标产品线，把模板复制到其他产品下（不在本产品留副本） */
    var cur = t.productId || '';
    var prods = DB.products().filter(function (p) { return p.id !== cur; });
    if (!prods.length) { toast('没有其他产品线可复制，先到 设置 → 产品线管理 新增', 'err'); return; }
    openSheet('复制「' + (t.name || '未命名模板') + '」到…', prods.map(function (p) {
      return [esc(p.name || '未命名产品线'), 'dupTo', t.id + '|' + p.id, '', 'copy'];
    }));
  },
  dupTo: function (b) {
    var seg = String(b.dataset.id || '').split('|');
    var t = DB.getTpl(seg[0]), p = DB.getProduct(seg[1]);
    if (!t || !p) return;
    var list = DB.templates();
    var base = t.name || '未命名模板', dupName = base, n = 2;
    while (list.some(function (x) { return tplInProd(x, p.id) && x.name === dupName; })) {
      dupName = base + ' ' + n; n++;
    }
    var c = clone(t);
    c.id = uid('tpl');
    c.prodIds = [p.id];
    delete c.productId;
    c.name = dupName;
    c.createdAt = c.updatedAt = Date.now();
    list.push(c);
    DB.saveTemplates(list);
    toast('已复制到「' + p.name + '」');
    render();
  },
  delTpl: function (b) {
    var t = DB.getTpl(b.dataset.id);
    if (!t) return;
    closeSheetBox();
    askDialog('删除模板「' + t.name + '」', '已生成的报表不受影响，删除后可在设置 → 回收站恢复。', '删除', function () {
      DB.trashPush('tpl', t);
      DB.saveTemplates(DB.templates().filter(function (x) { return x.id !== t.id; }));
      toast('已删除');
      render();
    });
  },
  expTpl: function (b) {
    var t = DB.getTpl(b.dataset.id);
    if (!t) return;
    download('模板_' + t.name + '.json', JSON.stringify({ app: 'rws', type: 'template', version: 1, data: t }, null, 2));
  },
  fixByMachine: function () {
    /* F20：① 按机种把报表归到对应产品 ② 机种不在本产品清单里时按清单规范化 */
    var map = {}, prods = DB.products(), hasList = false;
    prods.forEach(function (p) {
      ((p.enums && p.enums.model) || []).forEach(function (m) {
        var k = String(m || '').trim();
        if (!k) return;
        hasList = true;
        map[k.toLowerCase()] = p;
      });
    });
    if (!hasList) { toast('还没有机种清单：产品菜单 →「维度值」填机种'); return; }
    var reps = DB.reports(), n = 0, n2 = 0, miss = {}, need = {};
    reps.forEach(function (r) {
      if (!r.values) r.values = {};
      var raw = String(r.values.fx_machine || '').trim();
      var byMach = raw ? map[raw.toLowerCase()] : null;
      var prod = byMach || (r.productId ? DB.getProduct(r.productId) : null);
      /* ② 机种规范化：清单唯一就同步；多个值留人工 */
      if (prod && raw) {
        var ms = ((prod.enums && prod.enums.model) || []).map(function (x) { return String(x || '').trim(); })
          .filter(Boolean);
        var inList = ms.some(function (m) { return m.toLowerCase() === raw.toLowerCase(); });
        if (ms.length && !inList) {
          if (ms.length === 1) { r.values.fx_machine = ms[0]; r.updatedAt = Date.now(); n2++; }
          else need[prod.name + '：' + raw + ' → ' + ms.join(' / ')] = 1;
        }
      }
      if (!raw) return;
      if (!byMach) { miss[raw] = 1; return; }
      if (r.productId !== byMach.id || r.productName !== byMach.name) {
        r.productId = byMach.id; r.productName = byMach.name; r.updatedAt = Date.now(); n++;
      }
    });
    if (n || n2) DB.saveReports(reps);
    render();
    var ml = Object.keys(miss), nl = Object.keys(need), msg = [];
    if (n) msg.push('归位 ' + n + ' 份');
    if (n2) msg.push('同步机种 ' + n2 + ' 份');
    if (!msg.length) msg.push('无需变更');
    if (ml.length) msg.push('未匹配机种：' + ml.join('、'));
    if (nl.length) msg.push('需手动选：' + nl.join('；'));
    toast(msg.join('；'));
  },
  navTo: function (el) { location.hash = el.dataset.hash || '#/'; },
  /* ---- 回收站 / 快照 / 旧版清理 ---- */
  goTrash: function () { location.hash = '#/trash'; render(); },
  restoreTrash: function (b) {
    var i = Number(b.dataset.id);
    if (DB.trashRestore(i)) { toast('已恢复'); render(); } else toast('恢复失败', 'err');
  },
  dropTrash: function (b) { DB.trashDrop(Number(b.dataset.id)); toast('已彻底删除'); render(); },
  clearTrash: function () {
    if (!DB.trash().length) { toast('回收站已是空的'); return; }
    askDialog('清空回收站', '清空后这些条目不可恢复。', '清空', function () { DB.trashClear(); toast('已清空'); render(); });
  },
  snapRestore: function () {
    var list = DB.snapList();
    if (!list.length) { toast('还没有可用快照', 'err'); return; }
    var s = list[0];
    askDialog('恢复快照',
      '将把数据恢复为 ' + fmtTime(s.at) + ' 的快照（产品 ' + s.products + ' · 模板 ' + s.templates + ' · 报表 ' + s.reports +
      '）。当前状态会先自动存一份。', '恢复', function () {
        if (DB.snapRestore(s.i)) { toast('已恢复快照'); render(); } else toast('恢复失败', 'err');
      });
  },
  dropLegacy: function () {
    askDialog('清理旧版数据', '删除迁移前的旧版本地存储（含迁移备份）。当前 v5 数据不受影响。', '清理', function () {
      DB.dropLegacy(); toast('旧版数据已清理'); render();
    });
  },
  importTpl: function () { STATE.importMode = 'auto'; $('#fileJson').click(); },
  exportAll: function () {
    download('报表工坊备份_' + todayCompact() + '.json',
      JSON.stringify({
        app: 'rws', type: 'backup', version: 2, format: 'rws-backup', schema: 5,
        appVersion: (window.RWS_VER || ''), exportedAt: Date.now(),
        products: DB.products(), templates: DB.templates(), reports: DB.reports()
      }, null, 2));
  },

  addField: function () {
    if (!STATE.tpl) return;
    STATE.tpl.fields = STATE.tpl.fields || [];
    STATE.tpl.fields.push(newField());
    persistTpl(); render();
  },
  delField: function (b) {
    STATE.tpl.fields.splice(Number(b.dataset.i), 1);
    persistTpl(); render();
  },
  upField: function (b) { if (moveItem(STATE.tpl.fields, Number(b.dataset.i), -1)) { persistTpl(); render(); } },
  downField: function (b) { if (moveItem(STATE.tpl.fields, Number(b.dataset.i), 1)) { persistTpl(); render(); } },
  addCol: function () {
    if (!STATE.tpl) return;
    STATE.tpl.table = STATE.tpl.table || { columns: [] };
    STATE.tpl.table.columns = STATE.tpl.table.columns || [];
    STATE.tpl.table.columns.push(newColumn());
    persistTpl(); render();
  },
  delCol: function (b) {
    STATE.tpl.table.columns.splice(Number(b.dataset.i), 1);
    persistTpl(); render();
  },
  upCol: function (b) { if (moveItem(STATE.tpl.table.columns, Number(b.dataset.i), -1)) { persistTpl(); render(); } },
  downCol: function (b) { if (moveItem(STATE.tpl.table.columns, Number(b.dataset.i), 1)) { persistTpl(); render(); } },
  pickLogo: function () { $('#fileLogo').click(); },
  clearLogo: function () { STATE.tpl.logo = ''; persistTpl(); render(); },
  revLogo: function () {
    var t = STATE.tpl;
    if (!t.logo) { toast('还没有 Logo'); return; }
    if (t.logo.indexOf('data:image/svg') === 0) {
      var sv = '';
      try {
        var b = t.logo.split(',')[1] || '';
        sv = decodeURIComponent(escape(atob(b)));
      } catch (e) { sv = ''; }
      if (sv) { t.logoFile = logoSaveFile(sv) || t.logoFile || ''; persistTpl(); toast('矢量文件已写入程序目录'); }
      else toast('当前已是矢量 Logo');
      return;
    }
    t.vecSkip = 0;
    persistTpl();
    ensureVectorLogo();
  },

  addRow: function () {
    if (!STATE.rep) return;
    STATE.rep.rows = STATE.rep.rows || [];
    STATE.rep.rows.push({});
    var box = $('#fillTableBox');
    if (box) box.innerHTML = fillTableHTML(STATE.tpl, STATE.rep);
    updateTotals(); schedulePreview();
  },
  delRow: function (b) {
    var i = Number(b.dataset.i);
    STATE.rep.rows.splice(i, 1);
    if (!STATE.rep.rows.length) STATE.rep.rows.push({});
    var box = $('#fillTableBox');
    if (box) box.innerHTML = fillTableHTML(STATE.tpl, STATE.rep);
    updateTotals(); schedulePreview();
  },
  clearRep: function () {
    askDialog('清空填写内容', '当前填写的数据会被清空，且不可恢复。', '清空', function () {
      var tpl = STATE.tpl;
      var rep = newReport(tpl);
      rep.id = STATE.rep.id;
      rep.productId = STATE.rep.productId || rep.productId;
      rep.productName = STATE.rep.productName || rep.productName;
      STATE.rep = rep;
      LS.set('rws_draft_' + tpl.id, rep);
      render();
    });
  },
  setFxLayout: function (b) {
    var t = DB.getTpl(b.dataset.id);
    if (!t) return;
    closeSheetBox();
    var on = t.layout !== 'fx';
    t.layout = on ? 'fx' : 'std';
    if (on) {
      t.paper = 'A4P';
      t.margin = 8;
      t.fields = t.fields || [];
      t.table = t.table || { enabled: false, rows: 0, columns: [] };
      t.table.enabled = false;
      t.name = /FX/.test(t.name) ? t.name : (t.name + '（FX）');
      t.title = /FX/.test(t.title || '') ? t.title : 'FX阳极检包品质明细';
    }
    t.updatedAt = Date.now();
    var list = DB.templates();
    for (var i = 0; i < list.length; i++) if (list[i].id === t.id) list[i] = t;
    DB.saveTemplates(list);
    if (STATE.mode === 'design' && STATE.tpl && STATE.tpl.id === t.id) STATE.tpl = t;
    toast(on ? '已切换为 FX 阳极检包版式' : '已切回标准表格版式');
    render();
  },
  allToFx: function () {
    askDialog('全部模板设为报表版式', '当前 ' + DB.templates().length + ' 个模板都会切换为 FX 阳极检包品质明细版式；标准表格的列配置会保留，切回时仍可用。', '全部切换', function () {
      var list = DB.templates(), n = 0;
      list.forEach(function (t) {
        if (t.layout === 'fx') return;
        applyLayoutPreset(t, 'fx');
        t.layout = 'fx';
        t.updatedAt = Date.now();
        n++;
      });
      DB.saveTemplates(list);
      if (STATE.mode === 'design' && STATE.tpl) STATE.tpl = DB.getTpl(STATE.tpl.id) || STATE.tpl;
      toast(n ? ('已把 ' + n + ' 个模板设为报表版式') : '所有模板已是报表版式');
      render();
    });
  },
  setQcLayout: function (b) {
    var t = DB.getTpl(b.dataset.id);
    if (!t) return;
    closeSheetBox();
    var on = t.layout !== 'qc';
    t.layout = on ? 'qc' : 'std';
    if (on) {
      if (!t.paper || t.paper === 'A4L') t.paper = 'A4P';
      t.margin = 8;
    }
    t.updatedAt = Date.now();
    var list = DB.templates();
    for (var i = 0; i < list.length; i++) if (list[i].id === t.id) list[i] = t;
    DB.saveTemplates(list);
    toast(on ? '已切换为品质明细表版式' : '已切回标准表格版式');
    if (STATE.mode === 'design' && STATE.tpl && STATE.tpl.id === t.id) STATE.tpl = t;
    render();
  },
  qcSlot: function (b) {
    qcFlush();
    STATE.qcSlot = Number(b.dataset.v) || 0;
    render();
  },
  qcAddDef: function (b) {
    var q = qcEnsure(STATE.rep);
    q.defs.push(qcDef(b.dataset.v));
    qcFlush();
    render();
  },
  qcDelDef: function (b) {
    var q = qcEnsure(STATE.rep);
    q.defs.splice(Number(b.dataset.v), 1);
    qcFlush();
    render();
  },
  saveRep: function () {
    var tpl = STATE.tpl, rep = STATE.rep;
    if (!tpl || !rep) return;
    if (tpl.layout === 'qc') {
      var qv = rep.values || {};
      var need = [['qc_date', '日期'], ['qc_prod', '品名'], ['qc_lot', '料号']];
      for (var ni = 0; ni < need.length; ni++) {
        if (!String(qv[need[ni][0]] || '').trim()) { toast('请填写：' + need[ni][1], 'err'); return; }
      }
      qcEnsure(rep);
    }
    var fields = (tpl.layout === 'qc') ? [] : (tpl.fields || []);
    for (var i = 0; i < fields.length; i++) {
      if (fields[i].required && !String((rep.values || {})[fields[i].id] || '').trim()) {
        toast('请填写：' + fields[i].label, 'err');
        return;
      }
    }
    rep.rows = (rep.rows || []).filter(function (r) {
      return r && Object.keys(r).some(function (k) { return String(r[k] == null ? '' : r[k]).trim() !== ''; });
    });
    rep.tplName = tpl.name;
    rep.snapshot = clone(tpl);
    rep.updatedAt = Date.now();
    var list = DB.reports();
    var idx = -1;
    for (var j = 0; j < list.length; j++) if (list[j].id === rep.id) idx = j;
    if (idx >= 0) list[idx] = rep; else list.push(rep);
    DB.saveReports(list);
    try { localStorage.removeItem('rws_draft_' + tpl.id); } catch (e) { }
    toast('报表已保存');
    location.hash = '#/view/' + rep.id;
  },
  openRep: function (b) { location.hash = '#/view/' + b.dataset.id; },
  editRep: function (b) {
    var rep = DB.getRep(b.dataset.id);
    if (!rep) return;
    location.hash = '#/fill/' + rep.tplId + '/' + rep.id;
  },
  delRep: function (b) {
    var rep = DB.getRep(b.dataset.id);
    if (!rep) return;
    closeSheetBox();
    askDialog('删除报表',
      '「' + (rep.tplName || '报表') + ' ' + (rep.no || '') + '」删除后可在设置 → 回收站恢复。', '删除', function () {
        DB.trashPush('rep', rep);
        DB.saveReports(DB.reports().filter(function (x) { return x.id !== rep.id; }));
        toast('已删除');
        location.hash = '#/reports'; render();
      });
  },
  expRep: function (b) {
    var rep = DB.getRep(b.dataset.id);
    if (!rep) return;
    download('报表_' + (rep.tplName || '报表') + '_' + (rep.no || todayCompact()) + '.json',
      JSON.stringify({ app: 'rws', type: 'report', version: 1, data: rep }, null, 2));
  },
  /* 顶栏「导出」：先静默保存（不跳转），再选导出方式 */
  expNow: function () {
    var tpl = STATE.tpl, rep = STATE.rep;
    if (!tpl || !rep) { toast('请先打开一份报表', 'err'); return; }
    if (tpl.layout === 'qc') {
      qcEnsure(rep);
      if (!String((rep.values || {}).qc_date || '').trim()) { toast('请先填写：日期', 'err'); return; }
    }
    rep.tplName = tpl.name;
    rep.snapshot = clone(tpl);
    rep.updatedAt = Date.now();
    var list = DB.reports(), idx = -1, i;
    for (i = 0; i < list.length; i++) if (list[i].id === rep.id) idx = i;
    if (idx >= 0) list[idx] = rep; else list.push(rep);
    DB.saveReports(list);
    openExpSheet(rep);
  },
  expPanel: function (b) {
    var id = b && b.dataset ? b.dataset.id : '';
    var rep = id ? DB.getRep(id) : STATE.rep;
    if (!rep && STATE.rep) { rep = STATE.rep; }
    /* 4.0.69 F22 专用：小屏机弹层不可靠，点导出直接出 A4 图片，不弹面板 */
    if (window.IS_F22) {
      if (!rep || !rep.id) { toast('请先打开一份报表', 'err'); return; }
      try { exportImage(rep.id); } catch (err2) { toast('导出失败：' + (err2 && err2.message ? err2.message : err2), 'err'); }
      return;
    }
    openExpSheet(rep);
  },
  expCsv: function (b) {
    var rep = DB.getRep(b.dataset.id);
    if (!rep) return;
    var tpl = rep.snapshot || DB.getTpl(rep.tplId) || seedTemplates()[0];
    download('明细_' + (rep.tplName || '报表') + '_' + (rep.no || todayCompact()) + '.csv', csvOf(tpl, rep), 'text/csv');
  },
  print: function () {
    if (STATE.tpl && STATE.rep) printSheet(STATE.tpl, STATE.rep);
  },
  fxCopyPrev: function () {
    if (!STATE.rep) return;
    var f = fxEnsure(STATE.rep);
    var si = Number(STATE.fxSlot) || 0;
    var cols = f.cols || 2;
    if (si <= 0) { toast('已经是第一个时段', 'err'); return; }
    var cnt = 0, c;
    f.items.forEach(function (it) {
      for (var k = 0; k < cols; k++) {
        var v = it.cs[(si - 1) * cols + k];
        if (String(v == null ? '' : v).trim() === '') continue;
        it.cs[si * cols + k] = v; cnt++;
      }
    });
    for (c = 0; c < cols; c++) {
      var iv = (f.mins || [])[(si - 1) * cols + c];
      if (String(iv == null ? '' : iv).trim() !== '') { f.mins[si * cols + c] = iv; cnt++; }
    }
    try { LS.set('rws_draft_' + (STATE.tpl ? STATE.tpl.id : ''), STATE.rep); } catch (e) { }
    render();
    toast(cnt ? ('已复制第 ' + si + ' 段的 ' + cnt + ' 个数值') : '上一时段没有可复制的数据');
  },
  fxFilter: function () {
    STATE.fxFilter = STATE.fxFilter === 'filled' ? 'all' : 'filled';
    render();
  },
  fxSlot: function (b) {
    if (STATE.rep && STATE.tpl) { try { LS.set('rws_draft_' + STATE.tpl.id, STATE.rep); } catch (e) { } }
    STATE.fxSlot = Number(b.dataset.v) || 0;
    render();
  },
  fxColAdd: function () {
    if (!STATE.rep || !STATE.tpl) return;
    var f9 = fxEnsure(STATE.rep);
    if (f9.cols >= FX_COLS_MAX) { toast('每段最多 ' + FX_COLS_MAX + ' 列', 'err'); return; }
    fxSetCols(f9, f9.cols + 1);
    try { LS.set('rws_draft_' + STATE.tpl.id, STATE.rep); } catch (e) { }
    render();
  },
  fxColDel: function () {
    if (!STATE.rep || !STATE.tpl) return;
    var f8 = fxEnsure(STATE.rep);
    if (f8.cols <= 1) { toast('每段至少 1 列', 'err'); return; }
    fxSetCols(f8, f8.cols - 1);
    try { LS.set('rws_draft_' + STATE.tpl.id, STATE.rep); } catch (e) { }
    render();
  },
  fxTimeAdd: function () {
    if (!STATE.rep || !STATE.tpl) return;
    var f2 = fxEnsure(STATE.rep);
    fxInsertSlot(f2, f2.times.length);
  },
  fxTimeIns: function (b) {
    if (!STATE.rep || !STATE.tpl) return;
    var f2 = fxEnsure(STATE.rep);
    fxInsertSlot(f2, Number(b.dataset.v) || 0);
  },
  fxTimeDel: function (b) {
    if (!STATE.rep || !STATE.tpl) return;
    var f2 = fxEnsure(STATE.rep);
    if (f2.times.length <= 1) { toast('至少要保留一个时间段', 'err'); return; }
    var i2 = Number(b.dataset.v) || 0;
    f2.times.splice(i2, 1);
    f2.items.forEach(function (it) { it.ok.splice(i2, 1); it.ng.splice(i2, 1); });
    if ((Number(STATE.fxSlot) || 0) >= f2.times.length) STATE.fxSlot = f2.times.length - 1;
    try { LS.set('rws_draft_' + STATE.tpl.id, STATE.rep); } catch (e) { }
    render();
  },
  expImg: function (b) {
    exportImage(b && b.dataset ? b.dataset.id : '');
  }
};

function __runAct(e) {
  var b = e.target.closest('[data-act]');
  if (!b) return;
  var fn = ACTIONS[b.dataset.act];
  if (!fn) { return; }
  e.preventDefault();
  var inSheet = !!(b.closest && b.closest('#asheet'));
  STATE.__actEl = b;
  if (inSheet && b.dataset.act !== 'closeSheet') closeSheetBox();
  try { fn(b); } catch (err) { toast('操作失败：' + err.message, 'err'); }
}
document.addEventListener('click', __runAct);
/* 4.0.68：touchend 命中动作 -> preventDefault 抑制合成 click  +  同步执行  +  迟到 click 吞掉
   根因：兑底先弹了导出面板，随后迟到的 click 落在 pop 模式透明遮罩（data-act=closeSheet）上，把面板又关了，所以看着“没反应” */
document.addEventListener('click', function (e) {
  try {
    if (e.isTrusted && window.__swallowActUntil && Date.now() < window.__swallowActUntil) {
      var tgt = e.target;
      var inBox = !!(tgt && tgt.closest && tgt.closest('#asheet,#dlg'));
      if (!inBox) {
        e.stopPropagation(); e.preventDefault(); return;
      }
    }
    if (e.isTrusted) window.__lastClickTs = Date.now();
    var t = e.target || {};
    var b = t.closest ? t.closest('[data-act]') : null;
  } catch (x) {}
}, true);
var __tStart = { x: 0, y: 0, el: null };
document.addEventListener('touchstart', function (e) {
  try {
    var t = e.touches && e.touches[0];
    __tStart = t ? { x: t.clientX, y: t.clientY, el: e.target } : { x: 0, y: 0, el: null };
  } catch (x) {}
}, { capture: true, passive: true });
document.addEventListener('touchend', function (e) {
  try {
    var t = e.changedTouches && e.changedTouches[0];
    var sp = __tStart;
    __tStart = { x: 0, y: 0, el: null };
    var actEl = (sp.el && sp.el.closest) ? sp.el.closest('[data-act]') : null;
    if (sp.el && sp.el.closest && sp.el.closest('[data-drag]')) return;
    var mv = t ? (Math.abs(t.clientX - sp.x) + Math.abs(t.clientY - sp.y)) : 999;
    if (!actEl || mv > 24) return;
    if (e.cancelable && e.preventDefault) e.preventDefault();
    var t0 = Date.now();
    if (window.__lastClickTs && window.__lastClickTs >= t0) return;
    window.__swallowActUntil = Date.now() + 600;
    __runAct({ target: actEl, preventDefault: function () {}, isTrusted: false });
  } catch (x) {}
}, { capture: true, passive: false });

/* 产品线拖动排序：按住 ≡ 拖动（Pointer Events，参照物料管理系统）
   拖动中按位置把卡片重排并重绘列表，松手后写回 DB.products() 顺序 */
var __lnDrag = { on: false, moved: false, y0: 0, idx: -1, list: null };
function lineDragStart(e, idx) {
  var list = DB.products();
  if (idx < 0 || idx >= list.length) return;
  __lnDrag.on = true; __lnDrag.moved = false; __lnDrag.y0 = e.clientY || 0;
  __lnDrag.idx = idx; __lnDrag.list = list.slice();
  window.addEventListener('pointermove', lineDragMove, { passive: false });
  window.addEventListener('pointerup', lineDragEnd);
  window.addEventListener('pointercancel', lineDragEnd);
  if (e.cancelable && e.preventDefault) e.preventDefault();
}
function lineDragMove(e) {
  if (!__lnDrag.on) return;
  if (!__lnDrag.moved && Math.abs((e.clientY || 0) - __lnDrag.y0) > 6) __lnDrag.moved = true;
  if (!__lnDrag.moved) return;
  if (e.cancelable && e.preventDefault) e.preventDefault();
  var box = document.getElementById('lineBox');
  if (!box) return;
  var items = box.querySelectorAll('.ln-card');
  if (!items.length) return;
  var target = -1;
  for (var i = 0; i < items.length; i++) {
    var r = items[i].getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) { target = i; break; }
  }
  if (target < 0) target = items.length - 1;
  if (target === __lnDrag.idx) return;
  var it = __lnDrag.list.splice(__lnDrag.idx, 1)[0];
  __lnDrag.list.splice(target, 0, it);
  __lnDrag.idx = target;
  box.innerHTML = lineCardsHTML(__lnDrag.list);
}
function lineDragEnd() {
  if (!__lnDrag.on) return;
  var moved = __lnDrag.moved;
  __lnDrag.on = false;
  window.removeEventListener('pointermove', lineDragMove);
  window.removeEventListener('pointerup', lineDragEnd);
  window.removeEventListener('pointercancel', lineDragEnd);
  if (moved && __lnDrag.list) {
    DB.saveProducts(__lnDrag.list);
    toast('产品线排序已保存');
  }
  __lnDrag.list = null;
  if (moved) {
    try { window.__swallowActUntil = Date.now() + 400; } catch (e1) { }
    render();
  }
}
document.addEventListener('pointerdown', function (e) {
  var h = (e.target && e.target.closest) ? e.target.closest('[data-drag]') : null;
  if (!h) return;
  lineDragStart(e, Number(h.getAttribute('data-idx')) || 0);
});
