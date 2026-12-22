/* F43：汇总表取数口径改为「当日 + 同产品 + 同模板」的全部报表合计
   - sumGroupReps(src)：把当日该产品下所有同模板（tplId 相同，老数据退到 tplName）报表挑出来
   - sumSnapshot(src)：对这批报表逐份取合计再相加（投入/不良/良率/不良项目），颜色按份去重
   - 单份报表时行为与之前完全一致 */
function sumGroupReps(src) {
  var out = [];
  if (!src) return out;
  var list = DB.reports() || [];
  var pid = String(src.productId == null ? '' : src.productId);
  var day = String(src.date == null ? '' : src.date);
  var tplId = String(src.tplId == null ? '' : src.tplId);
  var tplName = String(src.tplName == null ? '' : src.tplName);
  for (var i = 0; i < list.length; i++) {
    var r = list[i];
    if (!r || !r.fx) continue;
    if (r.id === src.id) { out.push(r); continue; }
    if (String(r.productId == null ? '' : r.productId) !== pid) continue;
    if (String(r.date == null ? '' : r.date) !== day) continue;
    if (tplId) { if (String(r.tplId == null ? '' : r.tplId) !== tplId) continue; }
    else if (String(r.tplName == null ? '' : r.tplName) !== tplName) continue;
    out.push(r);
  }
  return out;
}
function sumSnapshot(src) {
  if (!src) return null;
  var reps = sumGroupReps(src);
  if (!reps.length) reps = [src];

  var inn = 0, innAny = false, bad = 0, badAny = false;
  var itemMap = {}, itemOrder = [], colorsAll = [], colorBase = '';
  var baseTimes = [], baseCols = 1;

  reps.forEach(function (r) {
    var f = r.fx || {}, v = r.values || {};
    /* 投入：直接取该报表的合计 */
    var i1 = fxInnTotal(f);
    if (fxHas(i1)) { inn += fxNum(i1); innAny = true; }
    /* 不良：直接取该报表的合计 */
    var b1 = fxTotalBad(f);
    if (b1 !== '' && b1 !== null && b1 !== undefined) { bad += Number(b1) || 0; badAny = true; }
    /* 不良项目：按项目名合并累加行合计 */
    (f.items || []).forEach(function (it) {
      var t = 0, any = false, cs = it.cs || [];
      for (var c = 0; c < cs.length; c++) { if (fxHas(cs[c])) { t += fxNum(cs[c]); any = true; } }
      if (!any || t <= 0) return;
      var nm = String(it.n == null ? '' : it.n);
      if (!(nm in itemMap)) { itemMap[nm] = 0; itemOrder.push(nm); }
      itemMap[nm] += t;
    });
    /* 颜色/形态：整表值 + 按段值都收进来 */
    var base = String(v.fx_color == null ? '' : v.fx_color).trim();
    if (base && !colorBase) colorBase = base;
    var segs = (f.times || []).length || 1;
    for (var s = 0; s < segs; s++) {
      var cv = '';
      if (Array.isArray(f.colors) && f.colors[s] != null) cv = f.colors[s];
      else if (v['fx_color_' + (s + 1)] != null) cv = v['fx_color_' + (s + 1)];
      cv = String(cv == null ? '' : cv).trim() || base;
      if (cv) colorsAll.push(cv);
    }
    if (r.id === src.id) {
      baseCols = Math.max(1, Number(f.cols) || 2);
      baseTimes = (f.times || []).map(function (t) {
        return { a: String(t.a == null ? '' : t.a), b: String(t.b == null ? '' : t.b) };
      });
    }
  });

  var uniqC = [];
  colorsAll.forEach(function (x) { if (x && uniqC.indexOf(x) < 0) uniqC.push(x); });
  var badTot = badAny ? bad : 0;
  var goodNum = inn - badTot;
  var tops = itemOrder.map(function (nm) { return { n: nm, total: itemMap[nm] }; });
  tops.sort(function (a, b) { return b.total - a.total; });
  var items = tops.slice(0, 8).map(function (x) {
    return { n: x.n, total: String(x.total), vals: [] };
  });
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
    cols: baseCols, times: baseTimes, inn: [], colors: colorsAll,
    colorBase: colorBase || (uniqC.length === 1 ? uniqC[0] : ''),
    innTotal: innAny ? String(inn) : '',
    good: innAny ? String(goodNum) : '',
    bad: badAny ? String(badTot) : '',
    rate: (innAny && inn) ? (Math.round(goodNum / inn * 10000) / 100 + '%') : '',
    items: items
  };
}