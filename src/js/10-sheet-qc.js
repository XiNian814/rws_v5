/* ===================== 报表渲染 ===================== */
function rowsOf(tpl, rep) {
  var need = (tpl.table && tpl.table.rows) || 0;
  var rows = (rep && rep.rows && rep.rows.length) ? rep.rows : [];
  var out = rows.map(function (r) { return r || {}; });
  while (out.length < need) out.push({});
  return out;
}

/* ============ 品质明细表 QPO1004-08（图 QPO1004-08 版式） ============ */
var QC_KEYS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'];
var QC_PRE = [['a', '投入数a'], ['b', '一次良品数b'], ['c', '工程放行数c'],
  ['d', '可重工之不良数d'], ['e', '不可重工之不良数e'], ['f', '素材不良数f']];
var QC_CUR = [['g', '投入数g'], ['h', '一次良品数h'], ['i', '工程放行数i'],
  ['j', '可重工不良数j'], ['k', '不可重工不良数k']];
var QC_CATS = ['素材', '前制程', '本制程'];
/* 完全照纸质表 QPO1004-08：三段不良明细行数固定 */
var QC_ROWS = { '素材': 4, '前制程': 8, '本制程': 12 };
var QC_FIELDS = [['qc_date', '日期'], ['qc_cls', '班别'], ['qc_prod', '品名'],
  ['qc_lot', '料号'], ['qc_route', '制程'], ['qc_prev', '退前制程']];
function qcNum(v) { var n = parseFloat(v); return isFinite(n) ? n : 0; }
function qcDef(cat) { return { cat: cat, name: '', ok: [], ng: [] }; }
function qcEnsure(rep) {
  if (!rep) return null;
  if (!rep.qc || typeof rep.qc !== 'object') rep.qc = {};
  var q = rep.qc;
  var n = Number(q.slots) > 0 ? Number(q.slots) : 6;
  q.slots = n;
  var oldCols = Array.isArray(q.col) ? q.col : [];
  q.col = [];
  for (var i = 0; i < n; i++) {
    var c = oldCols[i] || {};
    var o = {};
    for (var j = 0; j < QC_KEYS.length; j++) o[QC_KEYS[j]] = (c[QC_KEYS[j]] == null ? '' : c[QC_KEYS[j]]);
    q.col.push(o);
  }
  var byCat = {};
  if (Array.isArray(q.defs)) {
    q.defs.forEach(function (d) {
      if (!d) return;
      if (QC_CATS.indexOf(d.cat) < 0) d.cat = '素材';
      (byCat[d.cat] = byCat[d.cat] || []).push(d);
    });
  }
  q.defs = [];
  QC_CATS.forEach(function (cat) {
    var list = byCat[cat] || [];
    for (var ri = 0; ri < QC_ROWS[cat]; ri++) q.defs.push(list[ri] || qcDef(cat));
  });
  q.defs.forEach(function (d) {
    if (QC_CATS.indexOf(d.cat) < 0) d.cat = '素材';
    if (d.name == null) d.name = '';
    if (!Array.isArray(d.ok)) d.ok = [];
    if (!Array.isArray(d.ng)) d.ng = [];
    for (var k = 0; k < n; k++) {
      if (d.ok[k] == null) d.ok[k] = '';
      if (d.ng[k] == null) d.ng[k] = '';
    }
    d.ok.length = n; d.ng.length = n;
  });
  var oldA = Array.isArray(q.abn) ? q.abn : [];
  q.abn = [];
  for (var i5 = 0; i5 < 3; i5++) {
    var a = oldA[i5] || {};
    q.abn.push({ time: a.time || '', desc: a.desc || '', owner: a.owner || '', cause: a.cause || '' });
  }
  return q;
}
function qcSum(q, key) {
  var t = 0;
  for (var s = 0; s < q.slots; s++) t += qcNum(q.col[s][key]);
  return t;
}
function qcDefSum(q, si, which) {
  return q.defs.reduce(function (a, d) {
    return a + qcNum(which === 'ok' ? d.ok[si] : d.ng[si]);
  }, 0);
}
function qcTot(q, which) {
  var t = 0;
  for (var s = 0; s < q.slots; s++) t += qcDefSum(q, s, which);
  return t;
}
function qcCatBad(q, cat) {
  var ng = 0;
  q.defs.forEach(function (d) {
    if (d.cat !== cat) return;
    for (var s = 0; s < q.slots; s++) ng += qcNum(d.ng[s]);
  });
  var base = qcSum(q, cat === '本制程' ? 'g' : 'a');
  return base ? (ng / base * 100).toFixed(2) + '%' : '';
}
function qcPct(x, y) {
  var d = y, t = x;
  if (!d) return '';
  return (t / d * 100).toFixed(1) + '%';
}
function qcRateOf(q, si, kind) {
  var c = q.col[si] || {};
  if (kind === 'p1') return qcPct(qcNum(c.b), qcNum(c.a));
  if (kind === 'p2') return qcPct(qcNum(c.b) + qcNum(c.c) + qcNum(c.d), qcNum(c.a));
  if (kind === 'c1') return qcPct(qcNum(c.h), qcNum(c.g));
  return qcPct(qcNum(c.h) + qcNum(c.i) + qcNum(c.j), qcNum(c.g));
}
function qcRateAll(q, kind) {
  var n1 = 0, d1 = 0;
  q.col.forEach(function (c) {
    if (kind === 'p1') { n1 += qcNum(c.b); d1 += qcNum(c.a); }
    else if (kind === 'p2') { n1 += qcNum(c.b) + qcNum(c.c) + qcNum(c.d); d1 += qcNum(c.a); }
    else if (kind === 'c1') { n1 += qcNum(c.h); d1 += qcNum(c.g); }
    else { n1 += qcNum(c.h) + qcNum(c.i) + qcNum(c.j); d1 += qcNum(c.g); }
  });
  return qcPct(n1, d1);
}
/* 出表：QPO1004-08 整表（严格照纸质表） */
function qcSheetHTML(tpl, rep) {
  var p = PAPERS[tpl.paper] || PAPERS.A4P;
  var m = Number(tpl.margin) || 8;
  var font = FONTS[tpl.font] || FONTS.simsun;
  var q = qcEnsure(rep) || qcEnsure({ qc: {} });
  var v = (rep && rep.values) || {};
  var E = function (x) { return esc(x == null ? '' : x); };
  var g = function (k) { return E((v[k] != null && v[k] !== '') ? v[k] : ((rep && rep[k]) || '')); };
  var n = q.slots, s;
  var blank = function (x) { return x ? String(x) : '&nbsp;'; };

  /* 列宽：分类 5.4% / 项目 13% / 每时段 2 列共 52% / 合计三列 29.6% */
  var cg = '<colgroup><col style="width:5.4%"><col style="width:13%">';
  for (s = 0; s < n * 2; s++) cg += '<col style="width:' + (52 / (n * 2)).toFixed(2) + '%">';
  cg += '<col style="width:9.9%"><col style="width:9.9%"><col style="width:9.8%"></colgroup>';

  var head = '<div class="qc-head">' +
    '<div class="qc-sub2">MacⅢ产品丛</div>' +
    '<div class="qc-ttl">品质明细表</div>' +
    '<div class="qc-route">制程：<i>' + g('qc_route') + '</i></div>' +
    '<div class="qc-route">退前制程：<i>' + g('qc_prev') + '</i></div>' +
    '</div>';

  var html = '';
  /* 抬头一行：日期 / 班别 / 品名 / 料号 */
  html += '<tr class="qc-meta-row">' +
    '<td colspan="4" class="qc-i">日期：' + g('qc_date') + '</td>' +
    '<td colspan="4" class="qc-i">班别：' + g('qc_cls') + '</td>' +
    '<td colspan="5" class="qc-i">品名：' + g('qc_prod') + '</td>' +
    '<td colspan="4" class="qc-i">料号：' + g('qc_lot') + '</td></tr>';

  /* 时段表头 */
  html += '<tr><th colspan="2">时段</th>';
  for (s = 0; s < n; s++) html += '<th colspan="2">' + (s + 1) + '</th>';
  html += '<th colspan="3">合计</th></tr>';

  /* 前制程来料：6 项 + 2 条良率 */
  QC_PRE.forEach(function (r, i) {
    html += '<tr>';
    if (i === 0) html += '<td class="qcv" rowspan="8">前制程<br>来料</td>';
    html += '<td class="qc-i">' + r[1] + '</td>';
    for (s = 0; s < n; s++) html += '<td colspan="2">' + blank(q.col[s][r[0]]) + '</td>';
    html += '<td colspan="3">' + blank(qcSum(q, r[0])) + '</td></tr>';
  });
  html += '<tr class="qc-tall"><td class="qc-i" colspan="2">来料一次良率＝b/a</td>' +
    '<td colspan="' + (n * 2) + '">' + blank(qcRateAll(q, 'p1')) + '</td>' +
    '<td colspan="3">' + blank(qcRateAll(q, 'p1')) + '</td></tr>';
  html += '<tr class="qc-tall"><td class="qc-i" colspan="2">来料二次良率＝(b+c+d)/a</td>' +
    '<td colspan="' + (n * 2) + '">' + blank(qcRateAll(q, 'p2')) + '</td>' +
    '<td colspan="3">' + blank(qcRateAll(q, 'p2')) + '</td></tr>';

  /* 本制程：5 项 + 2 条良率 */
  QC_CUR.forEach(function (r, i) {
    html += '<tr>';
    if (i === 0) html += '<td class="qcv" rowspan="7">本制程</td>';
    html += '<td class="qc-i">' + r[1] + '</td>';
    for (s = 0; s < n; s++) html += '<td colspan="2">' + blank(q.col[s][r[0]]) + '</td>';
    html += '<td colspan="3">' + blank(qcSum(q, r[0])) + '</td></tr>';
  });
  html += '<tr class="qc-tall"><td class="qc-i" colspan="2">制程一次良率＝h/g</td>' +
    '<td colspan="' + (n * 2) + '">' + blank(qcRateAll(q, 'c1')) + '</td>' +
    '<td colspan="3">' + blank(qcRateAll(q, 'c1')) + '</td></tr>';
  html += '<tr class="qc-tall"><td class="qc-i" colspan="2">制程二次良率＝(h+i+j)/g</td>' +
    '<td colspan="' + (n * 2) + '">' + blank(qcRateAll(q, 'c2')) + '</td>' +
    '<td colspan="3">' + blank(qcRateAll(q, 'c2')) + '</td></tr>';

  /* 不良明细：三层表头（与照片一致） */
  html += '<tr class="qc-thr"><th class="qcv" rowspan="3">不良分类</th><th rowspan="3">不良项目</th>' +
    '<th colspan="' + (n * 2) + '">时段</th>' +
    '<th rowspan="3">可重工<br>合计</th><th rowspan="3">不可重工<br>合计</th>' +
    '<th rowspan="3">不可重工<br>不良率</th></tr><tr>';
  for (s = 0; s < n; s++) html += '<th colspan="2">' + (s + 1) + '</th>';
  html += '</tr><tr class="qc-thr">';
  for (s = 0; s < n; s++) html += '<th>可重工</th><th>不可重工</th>';
  html += '</tr>';

  /* 三段固定行数；合计与不良率按段纵向合并（与照片一致） */
  QC_CATS.forEach(function (cat) {
    var list = q.defs.filter(function (d) { return d.cat === cat; });
    var tOk = 0, tNg = 0;
    list.forEach(function (d) {
      for (var k = 0; k < n; k++) { tOk += qcNum(d.ok[k]); tNg += qcNum(d.ng[k]); }
    });
    var bad = qcCatBad(q, cat);
    var rs = QC_ROWS[cat];
    for (var i = 0; i < rs; i++) {
      var d = list[i];
      html += '<tr>';
      if (i === 0) html += '<td class="qcv" rowspan="' + rs + '">' + cat + '</td>';
      html += '<td class="qc-i">' + (d ? E(d.name) : '&nbsp;') + '</td>';
      for (s = 0; s < n; s++) {
        html += '<td>' + (d ? blank(d.ok[s]) : '&nbsp;') + '</td>' +
          '<td>' + (d ? blank(d.ng[s]) : '&nbsp;') + '</td>';
      }
      if (i === 0) {
        html += '<td rowspan="' + rs + '">' + blank(tOk) + '</td>' +
          '<td rowspan="' + rs + '">' + blank(tNg) + '</td>' +
          '<td rowspan="' + rs + '">' + (bad || '&nbsp;') + '</td>';
      }
      html += '</tr>';
    }
  });

  /* 异常处理记录 3 行 */
  for (var i6 = 0; i6 < 3; i6++) {
    var ab = q.abn[i6];
    html += '<tr>';
    if (i6 === 0) html += '<td class="qcv" rowspan="3">异常处理记录</td>';
    html += '<td class="qc-i" style="font-size:6.6px">' + (i6 === 0 ? '发生时间' : '&nbsp;') + '</td>';
    html += '<td colspan="3" class="qc-i">' + E(ab.time) + '</td>';
    html += '<td colspan="2" class="qc-i">问题描述</td>';
    html += '<td colspan="3" class="qc-i">' + E(ab.desc) + '</td>';
    html += '<td class="qc-i">负责人</td><td colspan="2" class="qc-i">' + E(ab.owner) + '</td>';
    html += '<td colspan="2" class="qc-i">原因分析</td>';
    html += '<td colspan="2" class="qc-i">' + E(ab.cause) + '</td></tr>';
  }

  var note = (tpl.footer && tpl.footer.note) ? tpl.footer.note :
    '注：判定合格填「√」，不合格填「×」，不合格项目写明不良原因与处理措施。';
  return '<div class="sheet qc-sheet" style="width:' + p.w + 'mm;min-height:' + p.h + 'mm;padding:' + m + 'mm;' +
    'font-family:' + font + ';">' + head +
    '<table class="qc-t">' + cg + '<tbody>' + html + '</tbody></table>' +
    '<div class="qc-note">' + esc(note) + '</div>' +
    '<div class="qc-sign"><div>审核：<span class="ln"></span></div>' +
    '<div>CC：<span class="ln"></span></div>' +
    '<div class="qc-code">QPO1004-08</div></div></div>';
}
function qcSum2(arr) {
  var t = 0, any = false;
  (arr || []).forEach(function (x) {
    if (String(x == null ? '' : x).trim() === '') return;
    any = true;
    t += qcNum(x);
  });
  return any ? t : '';
}
function qcDefSumCat(q, si, cat, which) {
  var t = 0;
  q.defs.forEach(function (d) {
    if (d.cat !== cat) return;
    t += qcNum(which === 'ok' ? d.ok[si] : d.ng[si]);
  });
  return t || '';
}
function qcTotCat(q, cat, which) {
  var t = 0;
  q.defs.forEach(function (d) {
    if (d.cat !== cat) return;
    for (var s = 0; s < q.slots; s++) t += qcNum(which === 'ok' ? d.ok[s] : d.ng[s]);
  });
  return t || '';
}
function qcRatesHTML() {
  var q = qcEnsure(STATE.rep);
  if (!q) return '';
  var si = Math.min(Number(STATE.qcSlot) || 0, q.slots - 1);
  var items = [['来料一次良率', 'p1'], ['来料二次良率', 'p2'],
    ['制程一次良率', 'c1'], ['制程二次良率', 'c2']];
  return items.map(function (it) {
    return '<div class="qc-rate"><span>' + it[0] + '（时段' + (si + 1) + '）</span>' +
      '<b>' + (qcRateOf(q, si, it[1]) || '—') + '</b>' +
      '<i>全时段 ' + (qcRateAll(q, it[1]) || '—') + '</i></div>';
  }).join('');
}
function qcFlush() {
  if (STATE.rep && STATE.tpl) {
    try { LS.set('rws_draft_' + STATE.tpl.id, STATE.rep); } catch (e) { }
  }
}
var qcSyncT = null;
function qcSync() {
  clearTimeout(qcSyncT);
  qcSyncT = setTimeout(function () {
    var tpl = STATE.tpl, rep = STATE.rep;
    if (!tpl || !rep || tpl.layout !== 'qc') return;
    var rb = $('#qcRates');
    if (rb) rb.innerHTML = qcRatesHTML();
  }, 120);
}
/* 填报页：品质明细表专用表单 */
function qcFillView(tpl, rep) {
  var tplId = tpl.id;
  if (!rep) {
    rep = fillDraftOf(tpl, 'qc') || newReport(tpl);
  }
  var q = qcEnsure(rep);
  STATE.tpl = tpl; STATE.rep = rep; STATE.mode = 'fill'; STATE.id = tplId;
  var si = Math.min(Number(STATE.qcSlot) || 0, q.slots - 1);
  STATE.qcSlot = si;
  if (!rep.values) rep.values = {};
  var v = rep.values;
  var gv = function (k) { return esc(v[k] == null ? '' : v[k]); };
  var headHTML = QC_FIELDS.map(function (f) {
    var isDate = f[0] === 'qc_date';
    return '<div class="fr"><label>' + f[1] + '</label><input class="inp" type="' + (isDate ? 'date' : 'text') +
      '" data-qcf="' + f[0] + '" value="' + gv(f[0]) + '"></div>';
  }).join('');
  var chips = '';
  for (var i = 0; i < q.slots; i++) {
    chips += '<button class="chip' + (i === si ? ' b' : '') + '" data-act="qcSlot" data-v="' + i + '">时段 ' + (i + 1) + '</button>';
  }
  var numRows = function (list) {
    return list.map(function (r) {
      return '<div class="fr"><label>' + r[1] + '</label>' +
        '<input class="inp" type="number" inputmode="decimal" data-qcn="' + r[0] + '" value="' +
        esc(q.col[si][r[0]]) + '"></div>';
    }).join('');
  };
  var defsHTML = QC_CATS.map(function (cat) {
    var rows = '';
    q.defs.forEach(function (d, idx) {
      if (d.cat !== cat) return;
      rows += '<div class="qc-def">' +
        '<input class="inp" data-qcd="' + idx + '" value="' + esc(d.name) + '" placeholder="不良项目名称">' +
        '<input class="inp" type="number" inputmode="decimal" data-qcd="' + idx + '" data-qcw="ok" value="' +
        esc(d.ok[si]) + '" placeholder="可重工">' +
        '<input class="inp" type="number" inputmode="decimal" data-qcd="' + idx + '" data-qcw="ng" value="' +
        esc(d.ng[si]) + '" placeholder="不可重工"></div>';
    });
    return '<div class="qc-cat"><div class="qc-cat-hd"><b>' + cat + '（' + QC_ROWS[cat] + ' 行）</b></div>' +
      rows + '</div>';
  }).join('');
  var abnHTML = q.abn.map(function (a, ai) {
    return '<div class="qc-abn"><div class="qc-abn-hd">异常记录 ' + (ai + 1) + '</div>' +
      '<div class="grid2">' +
      '<div class="fr"><label>发生时间</label><input class="inp" data-qca="' + ai + '" data-k="time" value="' + esc(a.time) + '"></div>' +
      '<div class="fr"><label>负责人</label><input class="inp" data-qca="' + ai + '" data-k="owner" value="' + esc(a.owner) + '"></div>' +
      '</div>' +
      '<div class="fr mt6"><label>问题描述</label><textarea class="inp" rows="2" data-qca="' + ai + '" data-k="desc">' + esc(a.desc) + '</textarea></div>' +
      '<div class="fr mt6"><label>原因分析</label><textarea class="inp" rows="2" data-qca="' + ai + '" data-k="cause">' + esc(a.cause) + '</textarea></div></div>';
  }).join('');
  return bar('填写 · ' + tpl.name, expBtnHTML()) +
    '<div class="wrap">' +
    '<div class="pv-dock' + pvFoldCls() + '"><div class="pv-hd"><span>实时预览</span>' +
    '<button class="pv-tg" data-act="pvFold">' + pvFoldTxt() + '</button></div>' +
    '<div class="pv-clip" data-act="openPv">' + previewBlock(tpl, rep) + '</div></div>' +
    '<div class="card"><div class="sec-title">抬头信息</div>' +
    '<div class="grid2">' + headHTML + '</div></div>' +
    '<div class="card mt"><div class="sec-title"><span>时段数值</span><small>6 个时段，每两小时一次</small></div>' +
    '<div class="chips">' + chips + '</div>' +
    '<div class="sec-title mt6">前制程来料</div>' +
    '<div class="grid2">' + numRows(QC_PRE) + '</div>' +
    '<div class="sec-title mt6">本制程</div>' +
    '<div class="grid2">' + numRows(QC_CUR) + '</div>' +
    '<div id="qcRates">' + qcRatesHTML() + '</div>' +
    '</div>' +
    '<div class="card mt"><div class="sec-title"><span>不良明细</span><small>当前 时段 ' + (si + 1) + '</small></div>' +
    defsHTML + '</div>' +
    '<div class="card mt"><div class="sec-title">异常处理记录</div>' + abnHTML + '</div>' +
    '<p class="draft-tip">输入内容会自动暂存，返回后再次进入可继续填写。</p>' +
    '</div>' +
    '<button class="fab-eye no-print" data-act="openPv" aria-label="预览成表">' + icon('eye') + '</button>' +
    '<div class="save-bar no-print">' +
    '<button class="btn" data-act="clearRep">清空</button>' +
    '<button class="btn primary" data-act="saveRep">' + icon('save') + '保存报表</button>' +
    '</div>';
}
