/* ============ FX 阳极检包品质明细（专用版式） ============ */
var FX_SLOTS = 6;      /* 默认时段数 */
var FX_SLOTS_MAX = 10;
var FX_COLS_MAX = 10;   /* 每段数据列数上限（与「最多可加到 10 列」保持一致） */
/* 时段：白班 / 夜班（照纸表原文） */
var FX_TIMES = [
  ['08:10-10:10', '20:10-22:10'],
  ['10:10-12:10', '22:10-00:10'],
  ['12:10-14:10', '00:10-2:10'],
  ['14:10-16:10', '02:10-04:10'],
  ['16:10-18:10', '04:10-06:10'],
  ['18:10-20:10', '06:10-08:10']
];
/* 不良项目（照纸表 54 项） */
var FX_ITEMS = ['小A碰', '小C碰', '四碰/3D碰刮伤', '碰刮伤（后）', '孔碰伤', '内腔碰刮压伤',
  '细刮伤', '硬刮伤', '加强筋碰伤', '擦伤', '塌边', '卷边', '刀纹/刀痕', '振刀纹', '凸包/凹陷',
  '少铣', '过铣', '漏铣', '铣牙', '加强筋变形', '脏污', '抛光异色', '麻点', '发蒙', '水印',
  '桔皮', '色差NG', '退镀不良', '天线段', '夹杂', '异物', '变形', '料纹', '塑胶缺口',
  '胶条不均', '导电不良', '塑胶开裂', '胶条破损', '未摆到位', '抛光痕', '打磨痕', '打沙痕',
  '摩花', '小A磨白', '小C磨白', '小A擦花', '小C擦花', '横纹', '顾创点', '发麻', '压印',
  '过抛', '阳极异色', '条状异色'];
var FX_ROWS = 56;   /* 兼容旧结构；实际行数由模板「项目维度」决定 */
/* 产品 × 模板 维度配置：存在产品对象 p.tplCfg[tplId] = { fxTime:{…}, fxItems:'…' } */
function prodTplCfg(pid, tid) {
  if (!pid || !tid) return null;
  try {
    var p = DB.getProduct(pid);
    var c = p && p.tplCfg && p.tplCfg[tid];
    return (c && typeof c === 'object') ? c : null;
  } catch (e) { return null; }
}
/* 模板 × 产品 多对多关联：t.prodIds 为关联产品 id 数组；旧数据 t.productId 视为单个关联 */
function tplProdIds(t) {
  if (!t) return [];
  if (Array.isArray(t.prodIds)) return t.prodIds.filter(Boolean);
  return t.productId ? [t.productId] : [];
}
function tplInProd(t, pid) { return !!pid && tplProdIds(t).indexOf(pid) >= 0; }
function tplSoleProd(t) {
  var a = tplProdIds(t);
  return a.length === 1 ? a[0] : '';
}
function prodTpls(pid) {
  return DB.templates().filter(function (t) { return tplInProd(t, pid); });
}
/* 生效的维度配置：产品 × 模板 优先，模板级兜底 */
function fxCfgOf(tpl, pid) {
  var t = tpl || (typeof STATE !== 'undefined' ? STATE.tpl : null);
  if (!t) return null;
  var id = (pid === undefined || pid === null) ? tplSoleProd(t) : pid;
  var pc = prodTplCfg(id, t.id);
  return {
    fxTime: (pc && pc.fxTime) || t.fxTime || null,
    fxItems: (pc && typeof pc.fxItems === 'string' && pc.fxItems.trim()) ? pc.fxItems
      : ((typeof t.fxItems === 'string') ? t.fxItems : '')
  };
}
function fxItemsOf(tpl, pid) {
  var c = fxCfgOf(tpl, pid);
  var raw = (c && typeof c.fxItems === 'string') ? c.fxItems : '';
  var arr = raw.split(/[、;；,，\s]+/).map(function (x) { return String(x).trim(); }).filter(Boolean);
  return arr.length ? arr : FX_ITEMS.slice();
}
function fxHM(mins) {
  mins = ((Math.round(mins) % 1440) + 1440) % 1440;
  var h = Math.floor(mins / 60), m = mins % 60;
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}
function fxAutoTimes(tpl, pid) {
  var cfg = fxCfgOf(tpl, pid);
  var c = cfg && cfg.fxTime;
  if (!c) return null;
  var st = String(c.start || '08:10').split(':');
  var s0 = (Number(st[0]) || 0) * 60 + (Number(st[1]) || 0);
  var dur = Math.max(1, Number(c.dur) || 120);
  var sh = Number(c.shift);
  if (isNaN(sh)) sh = 12;
  var cnt = Math.max(1, Math.min(FX_SLOTS_MAX, Number(c.slots) || FX_SLOTS));
  var out = [];
  for (var i = 0; i < cnt; i++) {
    var a = s0 + i * dur;
    var a2 = a + dur;
    var b = a + sh * 60;
    out.push({ a: fxHM(a) + '-' + fxHM(a2), b: fxHM(b) + '-' + fxHM(b + dur) });
  }
  return out;
}
function fxTplOf(rep) {
  var hasItems = function (t) {
    return !!(t && typeof t.fxItems === 'string' && t.fxItems.trim());
  };
  var pick = null, k, list = [];
  try { if (rep && rep.tplId) { var t1 = DB.getTpl(rep.tplId); if (t1) pick = t1; } } catch (e1) { }
  if (!pick && typeof STATE !== 'undefined' && STATE.tpl && STATE.tpl.id === (rep && rep.tplId)) pick = STATE.tpl;
  /* 报表对应模板缺失或没配项目维度时，退到库里任意一个「配过项目维度」的 FX 模板（同名的优先） */
  if (!hasItems(pick)) {
    try { list = DB.templates() || []; } catch (e2) { list = []; }
    var byName = null, anyFx = null;
    for (k = 0; k < list.length; k++) {
      var t3 = list[k];
      if (!t3 || t3.layout !== 'fx' || !hasItems(t3)) continue;
      if (!byName && rep && rep.tplName && t3.name === rep.tplName) byName = t3;
      if (!anyFx) anyFx = t3;
    }
    if (byName) pick = byName;
    else if (anyFx) pick = anyFx;
  }
  if (!hasItems(pick) && typeof STATE !== 'undefined' && STATE.tpl && hasItems(STATE.tpl)) pick = STATE.tpl;
  if (!pick && typeof STATE !== 'undefined' && STATE.tpl) pick = STATE.tpl;
  return pick;
}
var FX_META = RWS.fx.META;  /* P6-b 实现已下沉 core */

function fxEnsure(rep) {
  if (!rep) return null;
  if (!rep.fx || typeof rep.fx !== 'object') rep.fx = {};
  var f = rep.fx, s, i;
  if (!Array.isArray(f.times)) f.times = [];
  var n = f.times.length ? f.times.length : FX_SLOTS;
  n = Math.max(1, Math.min(FX_SLOTS_MAX, n));
  f.slots = n;
  var times = [];
  for (i = 0; i < n; i++) {
    var ot = f.times[i] || {};
    var dft = FX_TIMES[i] || ['', ''];
    times.push({ a: ot.a == null ? dft[0] : ot.a, b: ot.b == null ? dft[1] : ot.b });
  }
  f.times = times;
  var tp0 = fxTplOf(rep);
  var rpid = (rep.productId || tplSoleProd(tp0) || '');
  var at = fxAutoTimes(tp0, rpid);
  if (at && at.length) {
    f.times = at;
    n = at.length;
    f.slots = n;
  }
  if (!f.m || typeof f.m !== 'object') f.m = {};
  FX_META.forEach(function (r) { if (f.m[r[0]] == null) f.m[r[0]] = ''; });
  if (f.m.qty == null) f.m.qty = '';
  var cols = Math.max(1, Math.min(FX_COLS_MAX, Number(f.cols) || 2));
  f.cols = cols;
  /* ganhao / shangguashijian an lie cunchu */
  var wantSY = n * cols;
  [['syms', 'symbol'], ['hng', 'hang']].forEach(function (p2) {
    var key = p2[0];
    if (!Array.isArray(f[key])) f[key] = [];
    if (f[key].length !== wantSY) {
      var oldv = f[key].slice();
      f[key] = [];
      for (var q2 = 0; q2 < wantSY; q2++) {
        var v2 = oldv[q2];
        if (v2 == null && q2 === 0 && fxHasStr(f.m[p2[1]])) v2 = f.m[p2[1]];
        f[key].push(v2 == null ? '' : v2);
      }
    }
  });
  f.m.symbol = f.syms[0] == null ? '' : f.syms[0];
  f.m.hang = f.hng[0] == null ? '' : f.hng[0];
  /* 投入数按列存放：mins[i] 对应第 i 个数据列；旧数据把 f.m.inn 迁到第一列 */
  var wantNC = n * cols;
  if (!Array.isArray(f.mins)) f.mins = [];
  if (f.mins.length !== wantNC) {
    var oldMins = f.mins.slice();
    f.mins = [];
    for (i = 0; i < wantNC; i++) {
      var mv = oldMins[i];
      if (mv == null && i === 0 && fxHasStr(f.m.inn)) mv = f.m.inn;
      f.mins.push(mv == null ? '' : mv);
    }
  }
  var list = fxItemsOf(tp0, rpid);
  var old = Array.isArray(f.items) ? f.items : [];
  /* 按名称对齐：先同名继承，再退化为按序号继承，避免模板改名/增删后数据错位 */
  var byName = {}, usedOld = {};
  old.forEach(function (o3, ix3) {
    var nm3 = o3 && typeof o3.n === 'string' ? o3.n.trim() : '';
    if (nm3 && byName[nm3] == null) byName[nm3] = ix3;
  });
  f.items = [];
  for (i = 0; i < list.length; i++) {
    var pick = null;
    if (byName[list[i]] != null && !usedOld[byName[list[i]]]) {
      pick = byName[list[i]];
    } else if (old[i] && !usedOld[i]) {
      pick = i;
    }
    if (pick != null) usedOld[pick] = 1;
    var o = pick == null ? {} : (old[pick] || {});
    var it = { n: list[i], cs: [] };
    var ocs = Array.isArray(o.cs) ? o.cs : null;
    if (ocs && ocs.length === n * cols) {
      it.cs = ocs.slice();
    } else if (ocs && ocs.length) {
      /* 列数变了：按段对齐搬运 */
      var oldC = Math.max(1, Math.round(ocs.length / n));
      for (s = 0; s < n; s++) {
        for (var c = 0; c < cols; c++) {
          var ov = ocs[s * oldC + c];
          it.cs.push(ov == null ? '' : ov);
        }
      }
    } else {
      /* 旧结构 ok/ng（每段 2 列）迁移 */
      for (s = 0; s < n; s++) {
        it.cs.push(o.ok && o.ok[s] != null ? o.ok[s] : '');
        for (var c2 = 1; c2 < cols; c2++) {
          it.cs.push(c2 === 1 && o.ng && o.ng[s] != null ? o.ng[s] : '');
        }
      }
    }
    f.items.push(it);
  }
  if (!Array.isArray(f.rt) || f.rt.length !== 2) {
    var ort = Array.isArray(f.rt) ? f.rt : [];
    f.rt = [];
    for (i = 0; i < 2; i++) {
      var orow = ort[i] || {};
      var arr = Array.isArray(orow.v) ? orow.v : [];
      var v = [];
      for (s = 0; s < n * 2; s++) v.push(arr[s] == null ? '' : arr[s]);
      f.rt.push({ v: v });
    }
  }
  return f;
}
var fxNum = function () { return RWS.fx.fxNum.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
var fxHas = function () { return RWS.fx.fxHas.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
var fxHasStr = function () { return RWS.fx.fxHasStr.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
var fxColorSuffix = function () { return RWS.fx.fxColorSuffix.apply(null, arguments); };  /* F31 颜色/形态后缀（core 实现） */
/* 某一列的不良总数 */
var fxColBad = function () { return RWS.fx.fxColBad.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 某一列的良品数 = 该列投入 − 该列不良 */
var fxColGoodText = function () { return RWS.fx.fxColGoodText.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 某一列的良率 */
var fxColRateText = function () { return RWS.fx.fxColRateText.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 总投入数 = 各列投入之和 */
var fxInnTotal = function () { return RWS.fx.fxInnTotal.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 每列向下求和（各时段各子列） */
var fxColSums = function () { return RWS.fx.fxColSums.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 全表不良总数 */
var fxTotalBad = function () { return RWS.fx.fxTotalBad.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 良品数 = 投入数 - 不良总数（自动） */
var fxAutoGoodText = function () { return RWS.fx.fxAutoGoodText.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 良率 = 良品数 / 投入数 */
var fxRateText = function () { return RWS.fx.fxRateText.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
var fxRowSum = function () { return RWS.fx.fxRowSum.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* F28：切版式时的默认参数（下拉直接切换也走同一套） */
function applyLayoutPreset(t, v) {
  if (!t) return;
  if (v === 'fx') {
    t.paper = 'A4P';
    t.margin = 8;
    if (!Array.isArray(t.fields)) t.fields = [];
    if (!t.table) t.table = { enabled: false, rows: 0, columns: [] };
    t.table.enabled = false;
  } else if (v === 'qc') {
    if (!t.paper || t.paper === 'A4L') t.paper = 'A4P';
    t.margin = 8;
  }
}
/* 改每段列数：新列插到该段正中间，旧数据按段保留 */
function fxSetCols(f, cols) {
  var n = f.times.length, oldC = f.cols || 2;
  cols = Math.max(1, Math.min(FX_COLS_MAX, Number(cols) || 2));
  if (cols === oldC) return;
  var mid = Math.floor(oldC / 2);   /* 新增/删除都发生在该段中间 */
  (f.items || []).forEach(function (it) {
    var o = it.cs || [];
    var cs = [], i, j, v;
    for (var s = 0; s < n; s++) {
      var base = s * oldC;
      if (cols > oldC) {
        var add = cols - oldC;
        for (i = 0; i < cols; i++) {
          if (i >= mid && i < mid + add) { cs.push(''); }
          else { v = o[base + (i < mid ? i : i - add)]; cs.push(v == null ? '' : v); }
        }
      } else {
        var del = oldC - cols;
        for (j = 0; j < cols; j++) {
          v = o[base + (j < mid ? j : j + del)];
          cs.push(v == null ? '' : v);
        }
      }
    }
    it.cs = cs;
  });
  f.cols = cols;
}
/* 截止时间：即导出（打印）这一刻的时间，自动带出，月-日 时:分 */
var fxCutOff = function () { return RWS.fx.fxCutOff.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* 成表：A4 纵向，全表一页 */
var fxSheetHTML = function () { return RWS.fx.fxSheetHTML.apply(null, arguments); };  /* P6-b 实现已下沉 core/rws-core.js */
/* FX 导出 CSV：项目名 × 12 列 + 合计 */
function fxCsv(tpl, rep) {
  var f = fxEnsure(rep) || fxEnsure({ fx: {} });
  var v = (rep && rep.values) || {};
  var q = function (x) { return '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; };
  var nS = f.times.length, cols = f.cols || 2;
  var head = [T('fx_item')];
  for (var s = 0; s < nS; s++) {
    for (var c = 0; c < cols; c++) {
      head.push(f.times[s].a + (cols === 2 ? (c ? ' ' + T('fx_norework') : ' ' + T('fx_rework')) : ' ' + T('fx_col') + (c + 1)));
    }
  }
  head.push(T('fx_total'));
  var lines = [];
  lines.push([q(T('fx_date')), q(v.fx_date || ''), q(T('fx_shift')), q(v.fx_shift || autoShift()),
    q(T('fx_machine')), q(v.fx_machine || fxProductName(tpl, rep)), q(T('fx_color')), q(v.fx_color || ''), q(T('fx_process')), q(v.fx_process || '')].join(','));
  var _bd = fxTotalBad(f);
  var _inn = fxInnTotal(f);
  lines.push([q(T('fx_symbol')), q(f.m.symbol), q(T('fx_inn')), q(_inn === '' ? '' : _inn), q(T('fx_good')), q(fxAutoGoodText(f)),
    q(T('fx_bad')), q(_bd === '' ? '' : _bd), q(T('fx_rate')), q(fxRateText(f))].join(','));
  lines.push('');
  lines.push(head.map(q).join(','));
  f.items.forEach(function (it) {
    var row = [q(it.n)];
    for (var s2 = 0; s2 < nS; s2++) {
      for (var c2 = 0; c2 < cols; c2++) row.push(q(it.cs[s2 * cols + c2]));
    }
    row.push(q(fxRowSum(it)));
    lines.push(row.join(','));
  });
  var _cs = fxColSums(f), _sumRow = [q(T('fx_total'))];
  for (var _j = 0; _j < _cs.length; _j++) _sumRow.push(q(_cs[_j] === '' ? '' : _cs[_j]));
  _sumRow.push(q(fxTotalBad(f) === '' ? '' : fxTotalBad(f)));
  lines.push(_sumRow.join(','));
  return '\ufeff' + lines.join('\n');
}

/* 填报页：FX 专用表单 */
function fxFillView(tpl, rep) {
  var tplId = tpl.id;
  if (!rep) {
    rep = fillDraftOf(tpl, 'fx') || newReport(tpl);
  }
  var f = fxEnsure(rep);
  STATE.tpl = tpl; STATE.rep = rep; STATE.mode = 'fill'; STATE.id = tplId;
  var nS = f.times.length;
  var si = Math.min(Number(STATE.fxSlot) || 0, nS - 1);
  STATE.fxSlot = si;
  if (!rep.values) rep.values = {};
  var v = rep.values;
  var gv = function (k) { return esc(v[k] == null ? '' : v[k]); };
  var headHTML = [['fx_date', T('fx_date'), 'date'], ['fx_process', T('fx_process'), 'text']].map(function (x) {
      return '<div class="fr"><label>' + x[1] + '</label><input class="inp" type="' + x[2] +
        '" data-fxf="' + x[0] + '" value="' + gv(x[0]) + '"></div>';
    }).join('');
  /* F20：機種 —— 产品里配了机种清单就下拉选，没配就保持文本输入 */
  var _mach = prodMachines((rep && rep.productId) || tplSoleProd(tpl));
  if (_mach.length) {
    var _cur = String(v.fx_machine == null ? '' : v.fx_machine);
    headHTML += '<div class="fr"><label>' + T('fx_machine') + '</label>' +
      '<select class="inp" data-fxf="fx_machine">' +
      (_cur && _mach.indexOf(_cur) < 0 ? '<option selected>' + esc(_cur) + '</option>' : '') +
      (_cur ? '' : '<option value="">（未选）</option>') +
      _mach.map(function (m) { return '<option' + (m === _cur ? ' selected' : '') + '>' + esc(m) + '</option>'; }).join('') +
      '</select></div>';
  } else {
    headHTML += '<div class="fr"><label>' + T('fx_machine') + '</label>' +
      '<input class="inp" data-fxf="fx_machine" value="' + gv('fx_machine') + '"></div>';
  }
  headHTML += '<div class="fr"><label>' + T('fx_color') + '</label>' +
    '<input class="inp" data-fxf="fx_color" placeholder="' + T('fx_color_ph') + '" value="' + gv('fx_color') + '"></div>';
  /* F55：抬头「验证」——人工填写项，汇总表按组取值；不填则汇总表不输出验证行 */
  headHTML += '<div class="fr"><label>' + T('fx_verify') + '</label>' +
    '<input class="inp" data-fxf="fx_verify" placeholder="如：已確認 / OK" value="' + gv('fx_verify') + '"></div>';
  var chips = '';
  var hh = function (x) { var p2 = String(x || '').split(':'); return p2.length > 1 ? p2[0] : ''; };
  var fxShort = function (t) {
    var a = String(t.a == null ? '' : t.a), b = String(t.b == null ? '' : t.b);
    return a || b || '';
  };
  for (var i = 0; i < nS; i++) {
    chips += '<button class="chip' + (i === si ? ' b' : '') + '" data-act="fxSlot" data-v="' + i + '">' +
      (i + 1) + '　' + esc(fxShort(f.times[i])) + '</button>';
  }

  var metaHTML = FX_META.map(function (r) {
    if (r[0] === 'symbol' || r[0] === 'hang') return '';   /* 已移到项目明细投入数上方 */
    if (r[0] === 'rate') {
      return '<div class="fr"><label>良率（自动＝良品数/投入数）</label>' +
        '<input class="inp" type="text" readonly data-fxsync="rate" value="' + esc(fxRateText(f) || '—') + '"></div>';
    }
    if (r[0] === 'good') {
      return '<div class="fr"><label>良品数（自动＝投入－不良）</label>' +
        '<input class="inp" type="text" readonly data-fxsync="good" style="color:#0f7a3d;font-weight:600" value="' + esc(fxAutoGoodText(f)) + '"></div>';
    }
    if (r[0] === 'inn') return '';   /* 投入数在明细区按列填写 */
    if (r[0] === 'bad') {
      var bd = fxTotalBad(f);
      return '<div class="fr"><label>不良品数（自动＝明细合计）</label>' +
        '<input class="inp" type="text" readonly data-fxsync="bad" style="color:#c62828;font-weight:600" value="' + esc(bd === '' ? '' : bd) + '"></div>';
    }
    return '<div class="fr"><label>' + r[1] + '</label>' +
      '<input class="inp" data-fxm="' + r[0] + '" value="' + esc(f.m[r[0]]) + '"></div>';
  }).join('');

  var cols = f.cols || 2;
  var innCells = '';
  for (var ci = 0; ci < cols; ci++) {
    innCells += '<input class="inp" type="number" inputmode="numeric" step="1" data-fxinn="' + ci +
      '" value="' + esc((f.mins || [])[si * cols + ci] == null ? '' : (f.mins || [])[si * cols + ci]) +
      '">';
  }
  var colNo = '';
  for (var cj = 0; cj < cols; cj++) {
    colNo += '<div style="text-align:center;font-size:11px;color:#888">列' + (si * cols + cj + 1) + '</div>';
  }
  var symCells = '', hngCells = '';
  for (var sk = 0; sk < cols; sk++) {
    var skv = f.syms[si * cols + sk], hkv = f.hng[si * cols + sk];
    symCells += '<input class="inp" data-fxsym="' + sk + '" value="' + esc(skv == null ? '' : skv) + '">';
    hngCells += '<input class="inp" data-fxhang="' + sk + '" value="' + esc(hkv == null ? '' : hkv) + '">';
  }
  var symHTML =
    '<div class="fx-line fx-rows" style="grid-template-columns:1.4fr repeat(' + cols + ',1fr)">' +
    '<div></div>' + colNo + '</div>' +
    '<div class="fx-line fx-rows" style="grid-template-columns:1.4fr repeat(' + cols + ',1fr)">' +
    '<div class="fx-nm-tx">杆号：</div>' + symCells + '</div>' +
    '<div class="fx-line fx-rows" style="grid-template-columns:1.4fr repeat(' + cols + ',1fr)">' +
    '<div class="fx-nm-tx">上挂时间：</div>' + hngCells + '</div>';
  var innHTML = '<div class="fx-line fx-rows" style="grid-template-columns:1.4fr repeat(' + cols + ',1fr)">' +
    '<div class="fx-nm-tx">投入数：</div>' + innCells + '</div>';
  var rows = '';
  var onlyFilled = STATE.fxFilter === 'filled';
  f.items.forEach(function (it, idx) {
    if (onlyFilled) {
      var any = false;
      for (var q = si * cols; q < si * cols + cols; q++) {
        if (String((it.cs || [])[q] == null ? '' : it.cs[q]).trim() !== '') { any = true; break; }
      }
      if (!any) return;
    }
    var cells = '';
    for (var c = 0; c < cols; c++) {
      cells += '<input class="inp" type="number" inputmode="numeric" step="1" data-fxc="' + c +
        '" data-fxi="' + idx + '" value="' + esc(it.cs[si * cols + c]) + '">';
    }
    rows += '<div class="fx-line fx-rows" style="grid-template-columns:1.4fr repeat(' + cols + ',1fr)">' +
      '<div class="fx-nm-tx">' + esc(it.n) + '：</div>' +
      cells + '</div>';
  });

  var autoPid = (typeof rep !== 'undefined' && rep && rep.productId) ? rep.productId : tplSoleProd(tpl);
  var autoT = !!fxAutoTimes(tpl, autoPid);
  var timeHTML = f.times.map(function (t, i) {
    return '<div class="fx-line fx-time">' +
      '<input class="inp" ' + (autoT ? 'readonly style="background:#f4f4f4;color:#555"' : 'data-fxt="' + i + ':a"') +
      ' value="' + esc(t.a) + '" placeholder="' + (i + 1) + ' 白班">' +
      '<input class="inp" ' + (autoT ? 'readonly style="background:#f4f4f4;color:#555"' : 'data-fxt="' + i + ':b"') +
      ' value="' + esc(t.b) + '" placeholder="' + (i + 1) + ' 夜班">' +
      '</div>';
  }).join('');
  if (autoT) timeHTML += '<p style="margin:4px 0 0;font-size:11px;color:#888">时间段由「产品页 → 模板维度」自动生成，改时间请去那里配置</p>';

  var rateHTML = '<div class="fr"><label>不良数（自动＝明细各列求和）</label>' +
    '<input class="inp" type="text" readonly data-fxsync="qty" style="color:#c62828;font-weight:600" value="' +
    esc(fxTotalBad(f) === '' ? '' : String(fxTotalBad(f))) + '"></div>';

  return bar('填写 · ' + tpl.name, expBtnHTML()) +
    '<div class="wrap">' +
    '<div class="pv-dock' + pvFoldCls() + '"><div class="pv-hd"><span>实时预览</span>' +
    '<button class="pv-tg" data-act="pvFold">' + pvFoldTxt() + '</button></div>' +
    '<div class="pv-clip" data-act="openPv">' + previewBlock(tpl, rep) + '</div></div>' +
    '<div class="card"><div class="sec-title">抬头信息</div>' +
    '<div class="grid2">' + headHTML + '</div></div>' +
    '<div class="card mt"><div class="sec-title"><span>不良明细</span><small>当前时段 ' + (si + 1) +
    '（' + esc(f.times[si].a) + ' / ' + esc(f.times[si].b) + '）</small></div>' +
    '<div class="chips fx-chips">' + chips + '</div>' +
    '<div class="fr"><label>每段增加列数（填 1 = 各时段加一列，插在时段中间；最多可加到 ' + FX_COLS_MAX + ' 列）</label>' +
    '<input class="inp" type="number" inputmode="numeric" min="0" max="' + (FX_COLS_MAX - 2) +
    '" data-fxcadd value="' + (cols - 2) + '" style="text-align:center"></div>' +
    '<div class="sec-title mt6">项目明细</div>' +
    '<div class="fx-tools">' +
    '<button class="btn sm" data-act="fxCopyPrev">' + icon('copy') + '复制上一段</button>' +
    '<button class="btn sm' + (STATE.fxFilter === 'filled' ? ' primary' : '') + '" data-act="fxFilter">' +
    (STATE.fxFilter === 'filled' ? '显示全部项目' : '只看本段已填') + '</button>' +
    '</div>' +
    '<div class="fx-lst">' + symHTML + innHTML + rows + '</div>' +
    (rows ? ''
      : '<div class="empty" style="padding:14px 0">本时段还没填数字，点「显示全部项目」可展开全部 ' +
        f.items.length + ' 项</div>') +
    '</div>' +
    '<p class="draft-tip">输入内容会自动暂存，返回后再次进入可继续填写。</p>' +
    '</div>' +
    '<button class="fab-eye no-print" data-act="openPv" aria-label="预览成表">' + icon('eye') + '</button>' +
    '<div class="save-bar no-print">' +
    '<button class="btn" data-act="clearRep">清空</button>' +
    '<button class="btn primary" data-act="saveRep">' + icon('save') + '保存报表</button>' +
    '</div>';
}
/* ---- 班别：规则可配置，默认 08:00-20:00 白班 / 夜班（参照物料管理系统班别设置） ---- */
function shiftCfg() {
  var d = LS.get('rws_shift_v1', null) || {};
  return { start: d.start || '08:00', end: d.end || '20:00', a: d.a || '白班', b: d.b || '夜班' };
}
function hhmmMin(x) {
  var p = String(x == null ? '' : x).split(':');
  return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0);
}
function autoShift(dt) {
  var c = shiftCfg(), t = dt || new Date();
  var cur = t.getHours() * 60 + t.getMinutes();
  var s = hhmmMin(c.start), e = hhmmMin(c.end);
  var inA;
  if (s === e) inA = true;
  else if (s < e) inA = (cur >= s && cur < e);
  else inA = !(cur >= e && cur < s);      /* 开始晚于结束：视为跨天，A 段为夜间段 */
  return inA ? c.a : c.b;
}
/* ---- 班别设置页（参照物料管理系统）：校验 / 当前班别倒计时 / 区间文案 ---- */
function shiftDef() { return { start: '08:00', end: '20:00', a: '白班', b: '夜班' }; }
function hhmmValid(x) { return /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(x == null ? '' : x).trim()); }
function hhmmFix(x) {
  var v = String(x == null ? '' : x).trim();
  if (!hhmmValid(v)) return '';
  var p = v.split(':');
  return pad2(Number(p[0])) + ':' + p[1];
}
function minsTxt(mins) {
  mins = Math.max(0, Math.round(mins));
  var h = Math.floor(mins / 60), m = mins % 60;
  if (h && m) return h + ' 小时 ' + m + ' 分';
  if (h) return h + ' 小时';
  return m + ' 分钟';
}
/* 当前班别 + 距下一班还有多久（dt 可注入，便于自测） */
function shiftNow(dt) {
  var c = shiftCfg(), t = dt || new Date();
  var cur = t.getHours() * 60 + t.getMinutes();
  var s = hhmmMin(c.start), e = hhmmMin(c.end);
  var clock = pad2(t.getHours()) + ':' + pad2(t.getMinutes());
  if (s === e || !hhmmValid(c.start) || !hhmmValid(c.end)) {
    return { name: c.a, nextName: '', nextIn: 0, nextTxt: '', clock: clock };
  }
  var name = autoShift(t);
  var nextM = -1;
  [s, e].forEach(function (m) {
    var d = m - cur;
    if (d <= 0) d += 1440;
    if (nextM < 0 || d < nextM) nextM = d;
  });
  var boundary = (cur + nextM) % 1440;
  return { name: name, nextName: (boundary === s) ? c.a : c.b, nextIn: nextM, nextTxt: minsTxt(nextM), clock: clock };
}
/* 两班时间段文案：s<e → A 在当天、B 跨到次日；s>e → A 跨天、B 在当天 */
function shiftSpans(start, end, a, b) {
  var s = hhmmMin(start), e = hhmmMin(end);
  if (s < e) return { a: a + '：' + start + '–' + end, b: b + '：' + end + '→次日 ' + start, segB: end + ' → 次日 ' + start };
  if (s > e) return { a: a + '：' + start + '→次日 ' + end, b: b + '：' + end + '–' + start, segB: end + ' → ' + start };
  return { a: a + '：全天', b: b + '：—', segB: '—' };
}
/* 产品线标识色（产品线管理页 / 新增弹层共用） */
var LINE_PALETTE = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899', '#84cc16'];
function lineColorOk(x) { return /^#[0-9a-fA-F]{6}$/.test(String(x == null ? '' : x).trim()); }
function lineColor(p, i) {
  return (p && lineColorOk(p.color)) ? p.color : LINE_PALETTE[(Number(i) || 0) % LINE_PALETTE.length];
}
function prodNameOfRep(r) {          /* F19：产品改名后旧表也要跟着变，故优先实时取 DB 名 */
  if (!r) return '';
  if (r.productId) {
    var p = DB.getProduct(r.productId);
    if (p && p.name) return p.name;
  }
  return r.productName || '';
}
function fxProductName(tpl, rep) {
  var n = prodNameOfRep(rep);
  if (!n && rep && rep.productId) n = (DB.getProduct(rep.productId) || {}).name || '';
  if (!n && tpl) { var _tp1 = tplSoleProd(tpl); if (_tp1) n = (DB.getProduct(_tp1) || {}).name || ''; }
  return n || '';
}
function logoFallback(tpl, rep) {
  if (tpl && tpl.logo) return tpl.logo;
  if (rep && rep.tplId) {
    var t = DB.getTpl(rep.tplId);
    if (t && t.logo) return t.logo;
  }
  return '';
}
function sheetHTML(tpl, rep) {
  return hantHTML(sheetHTMLRaw(tpl, rep));
}
