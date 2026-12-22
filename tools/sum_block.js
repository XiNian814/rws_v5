/* ===================== F37：前八项品质明细汇总表（关联源报表，实时取数） ===================== */
function sumSrcRep(rep, tpl) {
  var id = (rep && rep.sumLink) || (tpl && tpl.table && tpl.table.linkRepId) || '';
  if (!id) return null;
  var list = DB.reports();
  for (var i = 0; i < list.length; i++) { if (list[i].id === id) return list[i]; }
  return null;
}
/* 单段的投入数 / 良品数 / 良率 / 不良数（把该段的所有格子合并成一个数） */
function sumStat(f, s) {
  var cols = Math.max(1, Number(f.cols) || 2), c, v, b;
  var inn = 0, innAny = false, bad = 0, badAny = false;
  for (c = 0; c < cols; c++) {
    v = (f.mins || [])[s * cols + c];
    if (fxHas(v)) { inn += fxNum(v); innAny = true; }
    b = fxColBad(f, s * cols + c);
    if (b !== '') { bad += b; badAny = true; }
  }
  var gd = inn - (badAny ? bad : 0);
  return {
    inn: innAny ? String(inn) : '',
    good: innAny ? String(gd) : '',
    rate: (innAny && inn) ? (Math.round(gd / inn * 10000) / 100 + '%') : '',
    bad: badAny ? bad : ''
  };
}
/* 某个不良项目在单段的数量（合并该段所有格子） */
function sumItemCell(f, it, s) {
  var cols = Math.max(1, Number(f.cols) || 2), c, v, t = 0, any = false;
  for (c = 0; c < cols; c++) {
    v = (it.cs || [])[s * cols + c];
    if (fxHas(v)) { t += fxNum(v); any = true; }
  }
  return any ? String(t) : '';
}
/* 取不良数合计最大的前 k 项（同值保持原顺序） */
function sumTopItems(f, k) {
  var arr = [];
  (f.items || []).forEach(function (it, idx) {
    var t = 0, any = false, cs = it.cs || [];
    for (var c = 0; c < cs.length; c++) { if (fxHas(cs[c])) { t += fxNum(cs[c]); any = true; } }
    if (any && t > 0) arr.push({ it: it, sum: t, ord: idx });
  });
  arr.sort(function (a, b) { return b.sum - a.sum || a.ord - b.ord; });
  return arr.slice(0, k || 8);
}
function sumSheetHTML(tpl, rep) {
  var p = PAPERS[tpl.paper] || PAPERS.A4L;
  var m = Number(tpl.margin) || 8;
  var font = FONTS[tpl.font] || FONTS.simsun;
  var src = sumSrcRep(rep, tpl);
  if (!src) {
    return '<div class="sheet sum-sheet" style="width:' + p.w + 'mm;padding:' + m + 'mm;font-family:' + font + '">' +
      '<div style="padding:24mm 0;text-align:center;font-size:13px;color:#c62828">源报表已删除，无法关联数据' +
      '<div style="font-size:11px;color:#666;margin-top:4px">请在报表页重新点「汇总表」生成</div></div></div>';
  }
  if (!(src.fx && Array.isArray(src.fx.times) && Array.isArray(src.fx.mins) && Array.isArray(src.fx.items))) {
    fxEnsure(src);
  }
  var f = src.fx || {};
  var g = (f.times || []).length || 1;
  var v = src.values || {};
  var BX = ';border:0.9pt solid #000';
  var TH = 'font-size:7px;font-weight:700;height:4.6mm;line-height:1.05;padding:0 .5mm;text-align:center' + BX;
  var TD = 'font-size:7px;font-weight:400;height:4.6mm;line-height:1.05;padding:0 .5mm;text-align:center' + BX;
  var THL = 'font-size:7px;font-weight:700;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:left' + BX;
  var TDL = 'font-size:7px;font-weight:400;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:left' + BX;
  var title = esc(tpl.title || '检包段截止前八项品质明细');
  var cut = String(v.fx_cut || v.fx_date || src.date || '');
  var meta = '日期：' + esc(v.fx_date || src.date || '') +
    '&nbsp;&nbsp;班别：' + esc(v.fx_shift || '') +
    '&nbsp;&nbsp;机种：' + esc(v.fx_machine || src.productName || '') + fxColorSuffix(v) +
    '&nbsp;&nbsp;制程：' + esc(v.fx_process || '') +
    '&nbsp;&nbsp;截止：' + esc(cut);
  var h = '', s, k, s2;
  h += '<tr>';
  for (s = 0; s < g; s++) {
    var tm = f.times[s] || { a: '', b: '' };
    var tt = String(tm.a || '') + (tm.b ? ' / ' + tm.b : '');
    h += '<th colspan="2" style="' + TH + '">' + esc(tt) + '</th>';
  }
  h += '</tr>';
  var labels = [['inn', '投入数'], ['good', '良品数'], ['rate', '良率']];
  for (k = 0; k < labels.length; k++) {
    h += '<tr>';
    for (s2 = 0; s2 < g; s2++) {
      var st = sumStat(f, s2);
      var val = labels[k][0] === 'inn' ? st.inn : (labels[k][0] === 'good' ? st.good : st.rate);
      h += '<td style="' + THL + '">' + labels[k][1] + '</td>';
      h += '<td style="' + TD + '">' + esc(val) + '</td>';
    }
    h += '</tr>';
  }
  var tops = sumTopItems(f, 8);
  for (k = 0; k < 8; k++) {
    var cur = tops[k] || null;
    h += '<tr>';
    for (s2 = 0; s2 < g; s2++) {
      h += '<td style="' + TDL + '">' + (cur ? esc(String(cur.it.n || '')) : '&nbsp;') + '</td>';
      h += '<td style="' + TD + '">' + (cur ? esc(sumItemCell(f, cur.it, s2)) : '&nbsp;') + '</td>';
    }
    h += '</tr>';
  }
  return '<div class="sheet sum-sheet" style="width:' + p.w + 'mm;min-height:' + p.h + 'mm;padding:' + m + 'mm;font-family:' + font + '">' +
    '<div style="text-align:center;font-size:14px;font-weight:700;letter-spacing:1px;margin:0 0 1.4mm">' + title + '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:7.2px;margin:0 0 1mm;line-height:1.3">' + meta + '</div>' +
    '<table style="width:100%;border-collapse:collapse;table-layout:fixed"><tbody>' + h + '</tbody></table></div>';
}
function sumFillView(tpl, rep) {
  STATE.mode = 'view'; STATE.tpl = tpl; STATE.rep = rep || null;
  var src = sumSrcRep(rep, tpl);
  var fake = { sumLink: src ? src.id : '', no: '', date: today() };
  var acts = '<button class="btn sm" data-act="sumPrint" data-id="' + tpl.id + '">' + icon('print') + '打印</button>';
  return bar('汇总 · ' + (tpl.name || '品质明细'), acts, '#/templates') +
    '<div class="wrap">' +
    (src
      ? '<div class="card"><div class="meta" style="margin:0">' +
        '<span class="chip b">源报表 ' + esc(src.no || '—') + '</span>' +
        '<span class="chip">' + esc(src.tplName || '') + '</span>' +
        '<span class="chip">' + esc(src.date || '') + '</span>' +
        '<span class="chip">数据随源报表实时更新</span></div></div>'
      : '<div class="card"><div class="empty">源报表已删除<br>去报表页重新点「汇总表」</div></div>') +
    '<div class="mt">' + previewBlock(tpl, fake) + '</div>' +
    '</div>';
}
