/* F39：汇总表改为「点击汇总那一刻的快照 + 源报表合计值」
   - 数据在 sumMake 时算好存进 tpl.table.sumData，之后源报表改动不影响本表（可点「刷新数据」重取）
   - 良品数 / 不良品数 / 良率：与源报表一致，只在最右「合计」列有值
   - 投入数：各段按段取值，合计列放总投入
   - 前八项不良：各段按段取值，合计列放该项行合计；入选与排序依据行合计 */
function sumSnapshot(src) {
  var f = (src && src.fx) || {};
  var cols = Math.max(1, Number(f.cols) || 2);
  var srcTimes = f.times || [];
  var n = srcTimes.length || 1, i, k;
  var times = [];
  for (i = 0; i < n; i++) {
    var t = srcTimes[i] || {};
    times.push({ a: String(t.a == null ? '' : t.a), b: String(t.b == null ? '' : t.b) });
  }
  var inn = [];
  for (i = 0; i < n; i++) inn.push(sumStat(f, i).inn);
  var tops = sumTopItems(f, 8);
  var v = (src && src.values) || {};
  var items = tops.map(function (x) {
    var vals = [];
    for (var q = 0; q < n; q++) vals.push(sumItemCell(f, x.it, q));
    return { n: String(x.it.n == null ? '' : x.it.n), total: String(x.sum), vals: vals };
  });
  return {
    at: Date.now(),
    srcId: (src && src.id) || '', srcNo: (src && src.no) || '', srcTplName: (src && src.tplName) || '',
    meta: {
      date: v.fx_date || (src && src.date) || '', shift: v.fx_shift || '',
      machine: v.fx_machine || (src && src.productName) || '', color: v.fx_color || '',
      process: v.fx_process || '', cut: v.fx_cut || ''
    },
    cols: cols, times: times, inn: inn,
    innTotal: String(fxInnTotal(f) === '' ? '' : fxInnTotal(f)),
    good: String(fxAutoGoodText(f) === '' ? '' : fxAutoGoodText(f)),
    bad: String(fxTotalBad(f) === '' ? '' : fxTotalBad(f)),
    rate: String(fxRateText(f) === '' ? '' : fxRateText(f)),
    items: items
  };
}
function sumSheetHTML(tpl, rep) {
  var p = PAPERS[tpl.paper] || PAPERS.A4L;
  var m = Number(tpl.margin) || 8;
  var font = FONTS[tpl.font] || FONTS.simsun;
  var src = sumSrcRep(rep, tpl);
  var snap = (tpl.table && tpl.table.sumData) || null;
  if (!snap && src) snap = sumSnapshot(src);   /* 老模板兜底：现算，不落库 */
  if (!snap) {
    return '<div class="sheet sum-sheet" style="width:' + p.w + 'mm;padding:' + m + 'mm;font-family:' + font + '">' +
      '<div style="padding:24mm 0;text-align:center;font-size:13px;color:#c62828">源报表已删除，没有可用的汇总数据' +
      '<div style="font-size:11px;color:#666;margin-top:4px">请在报表页重新点「汇总表」生成</div></div></div>';
  }
  var BX = ';border:0.9pt solid #000';
  var TH = 'font-size:7px;font-weight:700;height:4.6mm;line-height:1.05;padding:0 .5mm;text-align:center' + BX;
  var TD = 'font-size:7px;font-weight:400;height:4.6mm;line-height:1.05;padding:0 .5mm;text-align:center' + BX;
  var THL = 'font-size:7px;font-weight:700;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:left' + BX;
  var TDL = 'font-size:7px;font-weight:400;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:left' + BX;
  var title = esc(tpl.title || '检包段截止前八项品质明细');
  var mt = snap.meta || {};
  var meta = '日期：' + esc(mt.date) +
    '&nbsp;&nbsp;班别：' + esc(mt.shift) +
    '&nbsp;&nbsp;机种：' + esc(mt.machine) + (mt.color ? ' ' + esc(mt.color) : '') +
    '&nbsp;&nbsp;制程：' + esc(mt.process) +
    '&nbsp;&nbsp;截止：' + esc(mt.cut || mt.date);
  var g = (snap.times || []).length || 1;
  var h = '', s, k;
  var nbsp = function (x) { return (x == null || String(x) === '') ? '&nbsp;' : esc(String(x)); };

  /* 表头：各时段 + 合计 */
  h += '<tr>';
  for (s = 0; s < g; s++) {
    var tm = snap.times[s] || { a: '', b: '' };
    h += '<th colspan="2" style="' + TH + '">' + esc(tm.a + (tm.b ? ' / ' + tm.b : '')) + '</th>';
  }
  h += '<th colspan="2" style="' + TH + '">合计</th></tr>';

  /* 投入数：各段值 + 总投入 */
  h += '<tr>';
  for (s = 0; s < g; s++) {
    h += '<td style="' + THL + '">投入数</td><td style="' + TD + '">' + nbsp((snap.inn || [])[s]) + '</td>';
  }
  h += '<td style="' + THL + '">投入数</td><td style="' + TD + '">' + nbsp(snap.innTotal) + '</td></tr>';

  /* 良品数 / 不良品数 / 良率：只有合计列有值（与源报表一致） */
  var only = [['良品数', snap.good], ['不良品数', snap.bad], ['良率', snap.rate]];
  for (k = 0; k < only.length; k++) {
    h += '<tr>';
    for (s = 0; s < g; s++) {
      h += '<td style="' + THL + '">' + only[k][0] + '</td><td style="' + TD + '">&nbsp;</td>';
    }
    h += '<td style="' + THL + '">' + only[k][0] + '</td><td style="' + TD + '">' + nbsp(only[k][1]) + '</td></tr>';
  }

  /* 前八项不良：各段值 + 行合计 */
  var its = snap.items || [];
  for (k = 0; k < 8; k++) {
    var cur = its[k] || null;
    h += '<tr>';
    for (s = 0; s < g; s++) {
      h += '<td style="' + TDL + '">' + (cur ? esc(cur.n) : '&nbsp;') + '</td>';
      h += '<td style="' + TD + '">' + (cur ? nbsp((cur.vals || [])[s]) : '&nbsp;') + '</td>';
    }
    h += '<td style="' + TDL + '">' + (cur ? esc(cur.n) : '&nbsp;') + '</td>';
    h += '<td style="' + TD + '">' + (cur ? nbsp(cur.total) : '&nbsp;') + '</td></tr>';
  }

  var srcTplObj = src ? (DB.getTpl(src.tplId) || src.snapshot || null) : null;
  var logoUrl = tpl.logo || (srcTplObj && srcTplObj.logo) || '';
  var lgW = '32mm';
  var headRow = '<div style="display:flex;align-items:flex-end;margin:0 0 1.2mm;line-height:1.2">' +
    (logoUrl
      ? '<div style="flex:0 0 ' + lgW + ';line-height:0"><img src="' + esc(logoUrl) +
        '" alt="" style="display:block;height:6mm;max-width:100%;position:relative;top:-1.3mm"></div>'
      : '') +
    '<div style="flex:1 1 auto;text-align:center;font-size:14px;font-weight:700;letter-spacing:1px">' +
    title + '</div>' +
    (logoUrl ? '<div style="flex:0 0 ' + lgW + '"></div>' : '') +
    '</div>';
  return '<div class="sheet sum-sheet" style="width:' + p.w + 'mm;min-height:' + p.h + 'mm;padding:' + m + 'mm;font-family:' + font + '">' +
    headRow +
    '<div style="display:flex;justify-content:space-between;font-size:7.2px;margin:0 0 1mm;line-height:1.3">' + meta + '</div>' +
    '<table style="width:100%;border-collapse:collapse;table-layout:fixed"><tbody>' + h + '</tbody></table></div>';
}
function sumFillView(tpl, rep) {
  STATE.mode = 'view'; STATE.tpl = tpl; STATE.rep = rep || null;
  var src = sumSrcRep(rep, tpl);
  var snap = (tpl.table && tpl.table.sumData) || null;
  var fake = { sumLink: src ? src.id : '', no: '', date: today() };
  var acts = '<button class="btn sm" data-act="sumRefresh" data-id="' + tpl.id + '" title="按源报表当前数据重新取一次">' +
    icon('refresh') + '刷新</button>' +
    '<button class="btn sm" data-act="sumExport" data-id="' + tpl.id + '">' + icon('export') + '导出图片</button>' +
    '<button class="btn sm" data-act="sumPrint" data-id="' + tpl.id + '">' + icon('print') + '打印</button>';
  var atTxt = snap && snap.at ? fmtTime(snap.at) : '—';
  return bar('汇总 · ' + (tpl.name || '品质明细'), acts, '#/templates') +
    '<div class="wrap">' +
    (snap
      ? '<div class="card"><div class="meta" style="margin:0">' +
        '<span class="chip b">数据取自 ' + esc(atTxt) + '</span>' +
        '<span class="chip">源报表 ' + esc(snap.srcNo || '—') + '</span>' +
        (src ? '' : '<span class="chip">源报表已删除（当前显示的是快照）</span>') +
        '<span class="chip">改动源报表后点「刷新」才更新</span></div></div>'
      : '<div class="card"><div class="empty">还没有汇总数据<br>去报表页点「汇总」生成</div></div>') +
    '<div class="mt">' + previewBlock(tpl, fake) + '</div>' +
    '</div>';
}