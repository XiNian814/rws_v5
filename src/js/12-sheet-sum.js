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
/* F39：汇总表改为「点击汇总那一刻的快照 + 源报表合计值」
   - 数据在 sumMake 时算好存进 tpl.table.sumData，之后源报表改动不影响本表（可点「刷新数据」重取）
   - 良品数 / 不良品数 / 良率：与源报表一致，只在最右「合计」列有值
   - 投入数：各段按段取值，合计列放总投入
   - 前八项不良：各段按段取值，合计列放该项行合计；入选与排序依据行合计 */
/* F40：汇总表结构改为「单组列 + 颜色/形态 + 验证」
   - 去掉各时段列（不再按时间段分组），只保留一组数值（合计口径）
   - 表头文字由「合计」改为「颜色 /形态」
   - 表头下第一行：颜色/形态值；第二行：验证（各时段值是否一致）
   - 颜色/形态默认取整表 fx_color；若源报表存在按段的颜色（f.colors[i] 或 values.fx_color_i），
     则逐段取值参与比对，出现多种值时为每个额外值再生成一组 2 列 */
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
/* F59：生成汇总表时优先套用该产品下已有的「前八项品质明细」模板，不再重复新建
   - 只看 layout==='sum' 的模板；关联产品支持 t.prodIds（多产品）与旧数据 t.productId
   - 打分：同产品 +2，名称含「前八项品质明细」+1，同分取后出现者（更新） */
function sumFindTpl(rep) {
  if (!rep) return null;
  var list = DB.templates() || [];
  var my = String(rep.productId == null ? '' : rep.productId);
  var best = null;
  for (var i = 0; i < list.length; i++) {
    var t = list[i];
    if (!t || t.layout !== 'sum') continue;
    var ids = Array.isArray(t.prodIds) ? t.prodIds.filter(Boolean) : (t.productId ? [String(t.productId)] : []);
    var has = !!my && ids.indexOf(my) >= 0;
    if (ids.length && my && !has) continue;
    var score = (has ? 2 : 0) +
      (/前八项品质明细/.test(String(t.name == null ? '' : t.name)) ? 1 : 0);
    if (!best || score >= best.score) best = { t: t, score: score };
  }
  return best ? best.t : null;
}
/* F44：颜色/形态不一致时，按颜色分组聚合，各自数值填到对应列
   - 每份报表按自己的 fx_color（缺失则退 f.colors[0]）归入一个组
   - 组内累加：投入 / 不良 / 各不良项目；良品 = 组投入 − 组不良；良率按组重算
   - 顶层 innTotal / good / bad / rate 仍给「全部组相加」的总数（兼容旧引用）
   - 表头与各行的每一组列都用该组的颜色值和该组的数值 */
/* F56：颜色/形态输入归一——没有分隔符时在正中补一个「\」，变成「颜色 \形态」 */
function fxColorAutoSep(raw) {
  var t = String(raw == null ? '' : raw);
  var tt = t.trim();
  if (!tt) return t;
  if (/[\/\\、·，,＼]/.test(tt)) return t;       /* 已有分隔符：不动 */
  var a = Array.from(tt);
  if (a.length < 2) return t;
  var mid = Math.ceil(a.length / 2);
  return a.slice(0, mid).join('') + ' \\' + a.slice(mid).join('');
}
/* F57：分组三要素 = 颜色 + 形态 + 验证
   - 颜色/形态串按分隔符拆；没分隔符时按尾部「X料」辨认形态，保证「銀色A料」与「銀色 \A料」同组
   - 三段归一（去空白与分隔符、大写）后做组键；显示仍用第一份原文 */
function fxColorParts(raw) {
  var t = String(raw == null ? '' : raw).replace(/＼/g, '\\').trim();
  if (!t) return ['', '', ''];
  var seg = t.split(/[\/\\、·，,]+/).map(function (x) { return x.trim(); }).filter(function (x) { return x; });
  if (seg.length >= 2) return [seg[0], seg.slice(1).join(' '), t];
  var one = seg[0] || '';
  var m = one.match(/^(.*)([A-Za-z0-9]料)$/) || one.match(/^(.*)(料)$/);
  if (m && m[1].trim()) return [m[1].trim(), m[2], t];
  return [one, '', t];
}
function fxKeyNorm(x) {
  return String(x == null ? '' : x).replace(/[\s\/\\、·，,＼]+/g, '').toUpperCase();
}
function sumSnapshot(src) {
  if (!src) return null;
  var reps = sumGroupReps(src);
  if (!reps.length) reps = [src];
  var groups = [], gmap = {}, colorBase = '', itemMap = {}, itemOrder = [];
  var totInn = 0, totInnAny = false, totBad = 0, totBadAny = false;
  var baseTimes = [], baseCols = 1;

  function grpOf(key, show, verify) {
    if (!(key in gmap)) {
      gmap[key] = { color: show || '', verify: verify || '', inn: 0, innAny: false, bad: 0, badAny: false, map: {} };
      groups.push(gmap[key]);
    }
    var g0 = gmap[key];
    if (!g0.verify && verify) g0.verify = verify;
    if (!g0.color && show) g0.color = show;
    return g0;
  }

  reps.forEach(function (r) {
    var f = r.fx || {}, v = r.values || {};
    var col = String(v.fx_color == null ? '' : v.fx_color).trim();
    if (!col && Array.isArray(f.colors) && f.colors[0] != null) col = String(f.colors[0]).trim();
    if (col && !colorBase) colorBase = col;
    /* F57：颜色 + 形态 + 验证 三要素共同决定分组 */
    var cp = fxColorParts(col);
    var vf = String(v.fx_verify == null ? '' : v.fx_verify).trim();
    var gkey = fxKeyNorm(cp[0]) + '|' + fxKeyNorm(cp[1]) + '|' + fxKeyNorm(vf);
    var g = grpOf(gkey, cp[2] || col, vf);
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
      verify: g.verify || '',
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
      /* F52：抬头只保留日期 /班别 /截止，班别没填就按当前时刻自动判定 */
      date: v0.fx_date || src.date || '',
      shift: v0.fx_shift || (typeof autoShift === 'function' ? autoShift() : ''),
      color: v0.fx_color || ''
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
  var ZEBRA = ';background:#f5f6f8';   /* F45：不良项目隔行底纹 */
  var THL = 'font-size:7px;font-weight:700;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:center' + BX;
  var TDL = 'font-size:7px;font-weight:400;height:4.6mm;line-height:1.05;padding:0 .8mm;text-align:center' + BX;
  var title = esc(tpl.title || '检包段截止前八项品质明细');
  var mt = snap.meta || {};
  /* F52：抬头只留日期 /班别 /截止时间，机种、制程、合计移除；三栏均分（左中右） */
  var meta = '<div style="flex:1 1 0">日期：' + esc(mt.date) + '</div>' +
    '<div style="flex:1 1 0;text-align:center">班别：' + esc(mt.shift || (typeof autoShift === 'function' ? autoShift() : '')) + '</div>' +
    '<div style="flex:1 1 0;text-align:right">截止：' + esc((typeof fxCutOff === 'function' ? fxCutOff() : (mt.cut || ''))) + '</div>';
  var nbsp = function (x) { return (x == null || String(x) === '') ? '&nbsp;' : esc(String(x)); };

  /* 分组：每种颜色/形态一组，本组的数值只填本组列（旧快照无 groups 时退化为单组） */
  var GS = (snap.groups && snap.groups.length) ? snap.groups : [{
    color: snap.colorBase || (snap.meta && snap.meta.color) || '',
    innTotal: snap.innTotal, good: snap.good, bad: snap.bad, rate: snap.rate,
    items: (snap.items || []).map(function (it) { return it.total; })
  }];
  var groups = GS.length, j, q;
  /* F55：验证行改为人工填写值——任一组有值才输出，否则整行不生成 */
  var anyVerify = false;
  for (j = 0; j < groups; j++) {
    if (GS[j].verify != null && String(GS[j].verify).trim() !== '') anyVerify = true;
  }
  /* F50/F51：不良项目各组各用各的行，固定 8 行，不足留空
     - 每组各自挑本组有值的项目（保持 snap.items 的合计降序），最多 8 项
     - 行数取各组最大值，项目少的组后面留空名空值
     - 不再重建 GS[j].items，直接用完整数组 + 组内索引取值，避免错位 */
  var hasVal = function (x) { return x != null && String(x).trim() !== '' && Number(x) !== 0; };
  var itsAll = snap.items || [];
  var SUM_ITEM_ROWS = 8;   /* F51：不良项目区固定 8 行，本组没这一项就空着 */
  var maxRow = SUM_ITEM_ROWS, qi;
  for (j = 0; j < groups; j++) {
    var gsel = [];
    for (qi = 0; qi < itsAll.length && gsel.length < SUM_ITEM_ROWS; qi++) {
      if (hasVal((GS[j].items || [])[qi])) gsel.push(qi);
    }
    GS[j].sel = gsel;
  }

  var h = '';

  /* F45：不再输出表头行（多组时也一样）——「颜色 /形态」行已标明每组属于哪个颜色 */

  /* F53：整表改为每组 3 列（标签 | 数值 | 数值续），不良项目区用「不良项目 / 不良数 / 不良率」
     - 上方各行：标签 1 列 + 数值 colspan=2
     - 不良项目区：项目名 / 不良数 / 不良率 各占 1 列 */
  /* 颜色/形态行 */
  h += '<tr>';
  for (j = 0; j < groups; j++) {
    h += '<td style="' + THL + '">颜色 /形态</td><td colspan="2" style="' + TD + '">' + nbsp(GS[j].color) + '</td>';
  }
  h += '</tr>';

  /* F55：验证行——三要素与颜色/形态分组对齐，每组显示本组自己的验证值 */
  if (anyVerify) {
    h += '<tr>';
    for (j = 0; j < groups; j++) {
      h += '<td style="' + THL + '">验证</td><td colspan="2" style="' + TD + '">' + nbsp(GS[j].verify) + '</td>';
    }
    h += '</tr>';
  }

  /* 投入数 / 良品数 / 不良品数 / 良率：每组填本组值 */
  var rows = [
    ['投入数', 'innTotal', ''],
    ['良品数', 'good', 'color:#0f7a3d;font-weight:700'],   /* F46：良品数值绿色 */
    ['不良品数', 'bad', 'color:#c62828;font-weight:700'],  /* F46：不良品数值红色 */
    ['良率', 'rate', '']
  ];
  for (var k = 0; k < rows.length; k++) {
    var vst = rows[k][2] ? (TD + ';' + rows[k][2]) : TD;
    h += '<tr>';
    for (j = 0; j < groups; j++) {
      h += '<td style="' + THL + '">' + rows[k][0] + '</td><td colspan="2" style="' + vst + '">' + nbsp(GS[j][rows[k][1]]) + '</td>';
    }
    h += '</tr>';
  }

  /* F47/F48：不良项目区之前加窄分隔行，样式与明细表一致（0.65mm 极窄 + 上下 0.2mm 细线） */
  h += '<tr><td colspan="' + (groups * 3) + '" style="height:0.65mm;line-height:0;font-size:0;' +
    'padding:0;border-top:0.2mm solid #000;border-bottom:0.2mm solid #000;border-left:0;border-right:0">&nbsp;</td></tr>';

  /* F53：不良项目区表头行（不良项目 / 不良数 / 不良率） */
  h += '<tr>';
  for (j = 0; j < groups; j++) {
    h += '<td style="' + THL + '">不良项目</td><td style="' + THL + '">不良数</td><td style="' + THL + '">不良率</td>';
  }
  h += '</tr>';

  /* 前八项不良：每组用自己那套行名与本组数值；不良率 = 本项数 ÷ 本组投入数 */
  for (q = 0; q < maxRow; q++) {
    var zb = (q % 2 === 1) ? ZEBRA : '';   /* 第 2/4/6/8 项加底纹 */
    h += '<tr>';
    for (j = 0; j < groups; j++) {
      var gi = (GS[j].sel || [])[q];
      var gnm = (gi != null && itsAll[gi]) ? itsAll[gi].n : '';
      var gvv = (gi != null && GS[j].items) ? GS[j].items[gi] : '';
      /* F54：不良率 = 本项数 ÷ 本组投入数（与纸面表口径一致），数值红色 */
      var ginn = Number(GS[j].innTotal);
      var grt = '';
      if (gvv != null && String(gvv).trim() !== '' && isFinite(ginn) && ginn > 0) {
        grt = (Math.round(Number(gvv) / ginn * 10000) / 100).toFixed(2) + '%';
      }
      h += '<td style="' + TDL + zb + '">' + (gnm ? esc(gnm) : '&nbsp;') + '</td>';
      h += '<td style="' + TD + zb + '">' + nbsp(gvv) + '</td>';
      h += '<td style="' + TD + zb + ';color:#c62828;font-weight:700">' + nbsp(grt) + '</td>';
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
        '<span class="chip">源报表 ' + esc(snap.srcNo || '—') +
        (snap.repCount > 1 ? ' 等 ' + snap.repCount + ' 份' : '') + '</span>' +
        (src ? '' : '<span class="chip">源报表已删除（当前显示的是快照）</span>') +
        '<span class="chip">改动源报表后点「刷新」才更新</span></div></div>'
      : '<div class="card"><div class="empty">还没有汇总数据<br>去报表页点「汇总」生成</div></div>') +
    '<div class="mt">' + previewBlock(tpl, fake) + '</div>' +
    '</div>';
}function sheetHTMLRaw(tpl, rep) {
  if (tpl && !tpl.logo) tpl.logo = logoFallback(tpl, rep);
  tpl = exportTpl(tpl);
  if (tpl && tpl.layout === 'qc') return qcSheetHTML(tpl, rep);
  if (tpl && tpl.layout === 'fx') return fxSheetHTML(tpl, rep);
  if (tpl && tpl.layout === 'sum') return sumSheetHTML(tpl, rep);
  var p = PAPERS[tpl.paper] || PAPERS.A4L;
  var m = Number(tpl.margin) || 12;
  var fs = Number(tpl.fontSize) || 14;
  var tsz = Number(tpl.titleSize) || 30;
  var tl = Number(tpl.titleLetter) || 0;
  var accent = tpl.accent || '#c00000';
  var font = FONTS[tpl.font] || FONTS.simsun;
  var values = (rep && rep.values) || {};
  var V = function (k) { return esc(values[k] == null ? '' : values[k]); };
  var noTxt = esc((rep && rep.no) || tpl.noValue || '');

  var hd = '<div class="hd">';
  if (tpl.logo) hd += '<img class="lg" src="' + esc(tpl.logo) + '" alt="">';
  hd += '<div class="ttl">' + esc(tpl.title || '') + '</div>';
  if (tpl.showNo && noTxt) hd += '<div class="no">' + esc(tpl.noLabel || '№') + ' ' + noTxt + '</div>';
  hd += '</div>';
  if (tpl.subtitle) hd += '<div class="sub">' + esc(tpl.subtitle) + '</div>';

  var fields = (tpl.fields || []).map(function (f) {
    var w = Math.max(1, Math.min(12, Number(f.width) || 6));
    var v = V(f.id);
    return '<div class="f" style="grid-column:span ' + w + '"><span class="fl">' + esc(f.label) + '：</span>' +
      '<span class="fv">' + (v || '&nbsp;') + '</span></div>';
  }).join('');
  if (fields) fields = '<div class="fields">' + fields + '</div>';

  var table = '';
  var tb = tpl.table || {};
  var cols = tb.columns || [];
  if (tb.enabled && cols.length) {
    var rows = rowsOf(tpl, rep);
    var W = cols.map(function (c) { return Number(c.weight) || 1; });
    var TOT = W.reduce(function (a, b) { return a + b; }, 0) || 1;
    var cg = cols.map(function (c, i) {
      return '<col style="width:' + (W[i] / TOT * 100).toFixed(3) + '%">';
    }).join('');
    var th = '<thead><tr>' + cols.map(function (c) {
      return '<th class="al-' + (c.align || 'center') + '">' + esc(c.label) + '</th>';
    }).join('') + '</tr></thead>';
    var tbBody = rows.map(function (r, ri) {
      return '<tr>' + cols.map(function (c, ci) {
        var v = (r && r[c.id] != null) ? r[c.id] : '';
        if (c.seq && String(v).trim() === '') v = pad2(ri + 1);
        return '<td class="al-' + (c.align || 'center') + '">' + esc(v) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    var sums = cols.map(function (c) {
      if (!c.sum) return null;
      var s = rows.reduce(function (a, r) { return a + (parseFloat(r && r[c.id]) || 0); }, 0);
      return s;
    });
    var hasSum = sums.some(function (s) { return s !== null; });
    var tfoot = '';
    if (hasSum) {
      var cells = cols.map(function (c, i) {
        if (i === 0) return '<td class="sum-lb al-center">' + esc(tb.sumLabel || '合计') + '</td>';
        return '<td class="al-' + (c.align || 'center') + '">' + (sums[i] === null ? '' : num2(sums[i])) + '</td>';
      }).join('');
      tfoot = '<tfoot><tr>' + cells + '</tr></tfoot>';
    }
    table = '<table><colgroup>' + cg + '</colgroup>' + th + '<tbody>' + tbBody + '</tbody>' + tfoot + '</table>';
    if (tb.caption) table = '<div class="tb-caption">' + esc(tb.caption) + '</div>' + table;
  }

  var ft = '';
  var f = tpl.footer || {};
  if (f.note) ft += '<div class="note">' + esc(f.note) + '</div>';
  if (f.signs && f.signs.length) {
    ft += '<div class="signs">' + f.signs.map(function (s) {
      return '<div class="sg">' + esc(s) + '：<span class="ln"></span></div>';
    }).join('') + '</div>';
  }
  if (ft) ft = '<div class="ft">' + ft + '</div>';

  var stub = f.stub ? '<div class="stub">' + esc(f.stub) + '</div>' : '';

  return '<div class="sheet" style="width:' + p.w + 'mm;min-height:' + p.h + 'mm;padding:' + m + 'mm;' +
    '--fs:' + fs + 'px;--titleSize:' + tsz + 'px;--tl:' + tl + 'px;--accent:' + accent + ';font-family:' + font + ';">' +
    hd + fields + table + ft + stub + '</div>';
}

/* 预览容器（含自适应缩放） */
function previewBlock(tpl, rep) {
  return hantHTML('<div class="paper-wrap"><div class="pv">' + sheetHTML(tpl, rep) + '</div></div>');
}

var fitTimer = null;
var PV_ZOOM = 1;          /* F21：预览手动放大倍率（只有预览抽屉生效） */
function fitPreviews() {
  $$('.paper-wrap').forEach(function (wrap) {
    var sheet = wrap.querySelector('.sheet');
    if (!sheet) return;
    var inPv = !!(wrap.closest && wrap.closest('#pvBody'));
    sheet.style.transform = 'none';
    sheet.style.margin = '0';
    wrap.style.height = 'auto';
    if (inPv) wrap.style.width = '';
    var avail = wrap.clientWidth - 20;
    var w = sheet.offsetWidth;
    var h = sheet.offsetHeight;
    if (!w) return;
    var fit = Math.min(1, avail / w);
    var z = inPv ? PV_ZOOM : 1;
    var s = fit * z;
    sheet.style.transformOrigin = 'top left';
    sheet.style.transform = 'scale(' + s + ')';
    wrap.style.height = Math.ceil(h * s + 20) + 'px';
    if (inPv && z > 1) {
      wrap.style.width = Math.ceil(w * s + 20) + 'px';   /* 撑开横向滚动区 */
      sheet.style.marginLeft = '10px';
    } else {
      sheet.style.marginLeft = Math.max(0, Math.round((avail - w * s) / 2)) + 'px';
    }
  });
}
window.addEventListener('resize', function () {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(fitPreviews, 120);
});
/* F21：预览内双指缩放 + 双击放大/还原；其它页面不受影响（viewport 已锁） */
(function () {
  var startDist = 0, startZoom = 1, pinching = false;
  function tdist(t) {
    var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
    return Math.sqrt(dx * dx + dy * dy) || 1;
  }
  function inPv(el) { return !!(el && el.closest && el.closest('#pvBody')); }
  document.addEventListener('touchstart', function (e) {
    if (!inPv(e.target) || e.touches.length !== 2) { pinching = false; startDist = 0; return; }
    pinching = true; startDist = tdist(e.touches); startZoom = PV_ZOOM;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!pinching || e.touches.length !== 2 || !startDist) return;
    if (e.cancelable) e.preventDefault();
    var k = tdist(e.touches) / startDist;
    PV_ZOOM = Math.max(0.6, Math.min(4, startZoom * k));
    fitPreviews();
  }, { passive: false });
  document.addEventListener('touchend', function (e) {
    if (pinching && e.touches.length < 2) { pinching = false; startDist = 0; }
  }, { passive: true });
  document.addEventListener('dblclick', function (e) {
    if (!inPv(e.target)) return;
    PV_ZOOM = PV_ZOOM > 1.2 ? 1 : 2;
    fitPreviews();
  });
})();

