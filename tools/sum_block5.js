/* F44：颜色/形态不一致时，按颜色分组聚合，各自数值填到对应列
   - 每份报表按自己的 fx_color（缺失则退 f.colors[0]）归入一个组
   - 组内累加：投入 / 不良 / 各不良项目；良品 = 组投入 − 组不良；良率按组重算
   - 顶层 innTotal / good / bad / rate 仍给「全部组相加」的总数（兼容旧引用）
   - 表头与各行的每一组列都用该组的颜色值和该组的数值 */
function sumSnapshot(src) {
  if (!src) return null;
  var reps = sumGroupReps(src);
  if (!reps.length) reps = [src];
  var groups = [], gmap = {}, colorBase = '', itemMap = {}, itemOrder = [];
  var totInn = 0, totInnAny = false, totBad = 0, totBadAny = false;
  var baseTimes = [], baseCols = 1;

  function grpOf(col) {
    if (!(col in gmap)) {
      gmap[col] = { color: col, inn: 0, innAny: false, bad: 0, badAny: false, map: {} };
      groups.push(gmap[col]);
    }
    return gmap[col];
  }

  reps.forEach(function (r) {
    var f = r.fx || {}, v = r.values || {};
    var col = String(v.fx_color == null ? '' : v.fx_color).trim();
    if (!col && Array.isArray(f.colors) && f.colors[0] != null) col = String(f.colors[0]).trim();
    if (col && !colorBase) colorBase = col;
    var g = grpOf(col);
    var i1 = fxInnTotal(f);
    if (fxHas(i1)) { var n1 = fxNum(i1); g.inn += n1; g.innAny = true; totInn += n1; totInnAny = true; }
    var b1 = fxTotalBad(f);
    if (b1 !== '' && b1 !== null && b1 !== undefined) {
      var n2 = Number(b1) || 0;
      g.bad += n2; g.badAny = true; totBad += n2; totBadAny = true;
    }
    (f.items || []).forEach(function (it) {
      var t = 0, any = false, cs = it.cs || [];
      for (var c = 0; c < cs.length; c++) { if (fxHas(cs[c])) { t += fxNum(cs[c]); any = true; } }
      if (!any || t <= 0) return;
      var nm = String(it.n == null ? '' : it.n);
      if (!(nm in g.map)) g.map[nm] = 0;
      g.map[nm] += t;
      if (!(nm in itemMap)) { itemMap[nm] = 0; itemOrder.push(nm); }
      itemMap[nm] += t;
    });
    if (r.id === src.id) {
      baseCols = Math.max(1, Number(f.cols) || 2);
      baseTimes = (f.times || []).map(function (t) {
        return { a: String(t.a == null ? '' : t.a), b: String(t.b == null ? '' : t.b) };
      });
    }
  });

  var tops = itemOrder.map(function (nm) { return { n: nm, total: itemMap[nm] }; });
  tops.sort(function (a, b) { return b.total - a.total; });
  var items = tops.slice(0, 8);

  var outGroups = groups.map(function (g) {
    var badT = g.badAny ? g.bad : 0;
    var goodN = g.inn - badT;
    return {
      color: g.color,
      innTotal: g.innAny ? String(g.inn) : '',
      good: g.innAny ? String(goodN) : '',
      bad: g.badAny ? String(badT) : '',
      rate: (g.innAny && g.inn) ? (Math.round(goodN / g.inn * 10000) / 100 + '%') : '',
      items: items.map(function (x) { return (g.map[x.n] != null) ? String(g.map[x.n]) : ''; })
    };
  });

  var totGood = totInn - (totBadAny ? totBad : 0);
  var v0 = (src.values) || {};
  return {
    at: Date.now(),
    srcId: src.id || '', srcNo: src.no || '', srcTplName: src.tplName || '',
    repCount: reps.length,
    repNos: reps.map(function (r) { return String(r.no == null ? '' : r.no); }),
    meta: {
      date: v0.fx_date || src.date || '', shift: v0.fx_shift || '',
      machine: v0.fx_machine || src.productName || '', color: v0.fx_color || '',
      process: v0.fx_process || '', cut: v0.fx_cut || ''
    },
    cols: baseCols, times: baseTimes, inn: [],
    colors: outGroups.map(function (g) { return g.color; }),
    colorBase: colorBase,
    groups: outGroups,
    innTotal: totInnAny ? String(totInn) : '',
    good: totInnAny ? String(totGood) : '',
    bad: totBadAny ? String(totBad) : '',
    rate: (totInnAny && totInn) ? (Math.round(totGood / totInn * 10000) / 100 + '%') : '',
    items: items.map(function (x) { return { n: x.n, total: String(x.total), vals: [] }; })
  };
}
function sumSheetHTML(tpl, rep) {
  /* F41：汇总表固定 A4 纵向（老模板 paper 若仍是 A4L 也按纵向渲染） */
  var p = (tpl.layout === 'sum' || !tpl.paper || tpl.paper === 'A4L') ? PAPERS.A4P : (PAPERS[tpl.paper] || PAPERS.A4P);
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
  var THL = 'font-size:7px;font-weight:700;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:center' + BX;
  var TDL = 'font-size:7px;font-weight:400;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:center' + BX;
  var title = esc(tpl.title || '检包段截止前八项品质明细');
  var mt = snap.meta || {};
  var meta = '日期：' + esc(mt.date) +
    '&nbsp;&nbsp;班别：' + esc(mt.shift) +
    '&nbsp;&nbsp;机种：' + esc(mt.machine) +
    '&nbsp;&nbsp;制程：' + esc(mt.process) +
    '&nbsp;&nbsp;截止：' + esc(mt.cut || mt.date) +
    (snap.repCount > 1 ? '&nbsp;&nbsp;合计：' + snap.repCount + ' 份报表' : '');
  var nbsp = function (x) { return (x == null || String(x) === '') ? '&nbsp;' : esc(String(x)); };

  /* 分组：每种颜色/形态一组，本组的数值只填本组列（旧快照无 groups 时退化为单组） */
  var GS = (snap.groups && snap.groups.length) ? snap.groups : [{
    color: snap.colorBase || (snap.meta && snap.meta.color) || '',
    innTotal: snap.innTotal, good: snap.good, bad: snap.bad, rate: snap.rate,
    items: (snap.items || []).map(function (it) { return it.total; })
  }];
  var groups = GS.length, j, q;
  var same = groups <= 1;
  var verifyTxt = same
    ? (String(GS[0].color || '') ? '一致' : '—')
    : '不一致（' + groups + '种）';
  var verifySt = same ? 'color:#0f7a3d;font-weight:700' : 'color:#c62828;font-weight:700';
  var its = snap.items || [];

  var h = '';

  /* 表头行：只在多组时输出，每组列头用该组的颜色/形态值 */
  if (groups > 1) {
    h += '<tr>';
    for (j = 0; j < groups; j++) h += '<th colspan="2" style="' + TH + '">' + nbsp(GS[j].color) + '</th>';
    h += '</tr>';
  }

  /* 颜色/形态行 */
  h += '<tr>';
  for (j = 0; j < groups; j++) {
    h += '<td style="' + THL + '">颜色 /形态</td><td style="' + TD + '">' + nbsp(GS[j].color) + '</td>';
  }
  h += '</tr>';

  /* 验证行：结论落在第一组 */
  h += '<tr>';
  for (j = 0; j < groups; j++) {
    if (j === 0) h += '<td style="' + THL + '">验证</td><td style="' + TD + ';' + verifySt + '">' + verifyTxt + '</td>';
    else h += '<td style="' + THL + '">验证</td><td style="' + TD + '">&nbsp;</td>';
  }
  h += '</tr>';

  /* 投入数 / 良品数 / 不良品数 / 良率：每组填本组值 */
  var rows = [['投入数', 'innTotal'], ['良品数', 'good'], ['不良品数', 'bad'], ['良率', 'rate']];
  for (var k = 0; k < rows.length; k++) {
    h += '<tr>';
    for (j = 0; j < groups; j++) {
      h += '<td style="' + THL + '">' + rows[k][0] + '</td><td style="' + TD + '">' + nbsp(GS[j][rows[k][1]]) + '</td>';
    }
    h += '</tr>';
  }

  /* 前八项不良：行名按总合计排序，每组填本组该项值 */
  for (q = 0; q < 8; q++) {
    var cur = its[q] || null;
    h += '<tr>';
    for (j = 0; j < groups; j++) {
      var vv = (cur && GS[j].items && GS[j].items[q] != null) ? GS[j].items[q] : '';
      h += '<td style="' + TDL + '">' + (cur ? esc(cur.n) : '&nbsp;') + '</td>';
      h += '<td style="' + TD + '">' + nbsp(vv) + '</td>';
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