/* F40：汇总表结构改为「单组列 + 颜色/形态 + 验证」
   - 去掉各时段列（不再按时间段分组），只保留一组数值（合计口径）
   - 表头文字由「合计」改为「颜色 /形态」
   - 表头下第一行：颜色/形态值；第二行：验证（各时段值是否一致）
   - 颜色/形态默认取整表 fx_color；若源报表存在按段的颜色（f.colors[i] 或 values.fx_color_i），
     则逐段取值参与比对，出现多种值时为每个额外值再生成一组 2 列 */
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
  /* 颜色/形态：优先按段，缺失则全部取整表 fx_color */
  var base = String(v.fx_color == null ? '' : v.fx_color).trim();
  var colors = [];
  for (i = 0; i < n; i++) {
    var cv = '';
    if (Array.isArray(f.colors) && f.colors[i] != null) cv = f.colors[i];
    else if (v['fx_color_' + (i + 1)] != null) cv = v['fx_color_' + (i + 1)];
    colors.push(String(cv == null ? '' : cv).trim());
  }
  var anyPer = colors.some(function (x) { return x !== ''; });
  colors = colors.map(function (x) { return x || (anyPer ? '' : base); });
  return {
    at: Date.now(),
    srcId: (src && src.id) || '', srcNo: (src && src.no) || '', srcTplName: (src && src.tplName) || '',
    meta: {
      date: v.fx_date || (src && src.date) || '', shift: v.fx_shift || '',
      machine: v.fx_machine || (src && src.productName) || '', color: v.fx_color || '',
      process: v.fx_process || '', cut: v.fx_cut || ''
    },
    cols: cols, times: times, inn: inn, colors: colors, colorBase: base,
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
    '&nbsp;&nbsp;机种：' + esc(mt.machine) +
    '&nbsp;&nbsp;制程：' + esc(mt.process) +
    '&nbsp;&nbsp;截止：' + esc(mt.cut || mt.date);
  var nbsp = function (x) { return (x == null || String(x) === '') ? '&nbsp;' : esc(String(x)); };

  /* 颜色/形态：去重保序 */
  var cs = snap.colors || [];
  var uniq = [];
  cs.forEach(function (x) { if (x && uniq.indexOf(x) < 0) uniq.push(x); });
  if (!uniq.length) {
    var fb = snap.colorBase || (snap.meta && snap.meta.color) || '';   /* 兼容 4.0.30 旧快照 */
    if (fb) uniq.push(fb);
  }
  var same = uniq.length <= 1;
  var groups = same ? 1 : uniq.length;
  var verifyTxt = same
    ? (uniq.length ? '一致' : '—')
    : '不一致（' + uniq.length + '种）';
  var verifySt = same ? 'color:#0f7a3d;font-weight:700' : 'color:#c62828;font-weight:700';

  var h = '', j;

  /* 表头：原来的「合计」→「颜色 /形态」；不一致时后续每组用各自的值做表头 */
  h += '<tr><th colspan="2" style="' + TH + '">颜色 /形态</th>';
  for (j = 1; j < groups; j++) h += '<th colspan="2" style="' + TH + '">' + esc(uniq[j]) + '</th>';
  h += '</tr>';

  /* 行1：颜色 /形态 值 */
  h += '<tr><td style="' + THL + '">颜色 /形态</td><td style="' + TD + '">' + nbsp(uniq[0] || '') + '</td>';
  for (j = 1; j < groups; j++) {
    h += '<td style="' + THL + '">颜色 /形态</td><td style="' + TD + '">' + nbsp(uniq[j]) + '</td>';
  }
  h += '</tr>';

  /* 行2：验证 */
  h += '<tr><td style="' + THL + '">验证</td><td style="' + TD + ';' + verifySt + '">' + verifyTxt + '</td>';
  for (j = 1; j < groups; j++) {
    h += '<td style="' + THL + '">验证</td><td style="' + TD + '">&nbsp;</td>';
  }
  h += '</tr>';

  /* 行3-6：投入数 / 良品数 / 不良品数 / 良率（合计数值只放第一组，其余留空） */
  var rows = [['投入数', snap.innTotal], ['良品数', snap.good], ['不良品数', snap.bad], ['良率', snap.rate]];
  for (var k = 0; k < rows.length; k++) {
    h += '<tr><td style="' + THL + '">' + rows[k][0] + '</td><td style="' + TD + '">' + nbsp(rows[k][1]) + '</td>';
    for (j = 1; j < groups; j++) {
      h += '<td style="' + THL + '">' + rows[k][0] + '</td><td style="' + TD + '">&nbsp;</td>';
    }
    h += '</tr>';
  }

  /* 行7-14：前八项不良（行合计） */
  var its = snap.items || [];
  for (var q = 0; q < 8; q++) {
    var cur = its[q] || null;
    h += '<tr>';
    h += '<td style="' + TDL + '">' + (cur ? esc(cur.n) : '&nbsp;') + '</td>';
    h += '<td style="' + TD + '">' + (cur ? nbsp(cur.total) : '&nbsp;') + '</td>';
    for (j = 1; j < groups; j++) {
      h += '<td style="' + TDL + '">' + (cur ? esc(cur.n) : '&nbsp;') + '</td>';
      h += '<td style="' + TD + '">&nbsp;</td>';
    }
    h += '</tr>';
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