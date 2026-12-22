/* ============================================================
 * 报表工坊 core —— 纯逻辑层（不碰 DOM/STATE）
 *  1) Logo 矢量化：彩色分层 + 亚像素轮廓 + 同色合并 + 内容裁剪
 *  构建时由 build.sh 注入到 APK 的 assets/core/ 下
 * ============================================================ */
(function (global) {
  'use strict';

/* ---------- Logo 矢量化：彩色分层 + 亚像素轮廓 ---------- */
function logoMaskPath(mask, W, H, eps) {
  var at = function (x, y) { return (x < 0 || y < 0 || x >= W || y >= H) ? 0 : mask[y * W + x]; };
  var segs = [];
  for (var y = 0; y <= H; y++) {
    for (var x = 0; x <= W; x++) {
      var k = (at(x - 1, y - 1) ? 1 : 0) | (at(x, y - 1) ? 2 : 0) |
              (at(x - 1, y) ? 4 : 0) | (at(x, y) ? 8 : 0);
      if (k === 0 || k === 15) continue;
      var T = [2 * x - 1, 2 * y - 2], R = [2 * x, 2 * y - 1];
      var B = [2 * x - 1, 2 * y], L = [2 * x - 2, 2 * y - 1];
      var push = function (p1, q1) { segs.push([p1[0], p1[1], q1[0], q1[1]]); };
      if (k === 1 || k === 14) push(L, T);
      else if (k === 2 || k === 13) push(T, R);
      else if (k === 3 || k === 12) push(L, R);
      else if (k === 4 || k === 11) push(L, B);
      else if (k === 7 || k === 8) push(R, B);
      else if (k === 5 || k === 10) push(T, B);
      else if (k === 6) { push(T, R); push(L, B); }
      else if (k === 9) { push(L, T); push(R, B); }
    }
  }
  if (!segs.length) return '';
  var key = function (x, y) { return x * 100000 + y; };
  var ends = {};
  segs.forEach(function (s1, si) {
    var ea = key(s1[0], s1[1]), eb = key(s1[2], s1[3]);
    (ends[ea] = ends[ea] || []).push([si, 0]);
    (ends[eb] = ends[eb] || []).push([si, 1]);
  });
  var used = new Uint8Array(segs.length), rings = [];
  for (var si2 = 0; si2 < segs.length; si2++) {
    if (used[si2]) continue;
    var ring = [], cur = si2, inEnd = 0, guard = 0;
    while (guard++ < 400000) {
      used[cur] = 1;
      var sg = segs[cur], out = 1 - inEnd;
      var ox = out ? sg[2] : sg[0], oy = out ? sg[3] : sg[1];
      ring.push([ox, oy]);
      var cands = ends[key(ox, oy)] || [], nxt = -1, nin = 0, ci;
      for (ci = 0; ci < cands.length; ci++) {
        if (cands[ci][0] !== cur && !used[cands[ci][0]]) { nxt = cands[ci][0]; nin = cands[ci][1]; break; }
      }
      if (nxt < 0) break;
      cur = nxt; inEnd = nin;
    }
    if (ring.length > 2) {
      var mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9, ri;
      for (ri = 0; ri < ring.length; ri++) {
        var rx = ring[ri][0], ry = ring[ri][1];
        if (rx < mnx) mnx = rx;
        if (rx > mxx) mxx = rx;
        if (ry < mny) mny = ry;
        if (ry > mxy) mxy = ry;
      }
      if ((mxx - mnx) >= 2 || (mxy - mny) >= 2) rings.push(ring);
    }
  }
  var rdp = function (pts, e) {
    if (pts.length < 3) return pts;
    var keep = new Uint8Array(pts.length), st = [[0, pts.length - 1]];
    keep[0] = 1; keep[pts.length - 1] = 1;
    while (st.length) {
      var sgm = st.pop(), a1 = sgm[0], b1 = sgm[1];
      var ax = pts[a1][0], ay = pts[a1][1], bx = pts[b1][0], by = pts[b1][1];
      var dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, best = -1, bi = -1, j;
      for (j = a1 + 1; j < b1; j++) {
        var px = pts[j][0], py = pts[j][1], d2;
        if (len2 === 0) {
          d2 = (px - ax) * (px - ax) + (py - ay) * (py - ay);
        } else {
          var t = ((px - ax) * dx + (py - ay) * dy) / len2;
          t = t < 0 ? 0 : (t > 1 ? 1 : t);
          var qx = ax + t * dx, qy = ay + t * dy;
          d2 = (px - qx) * (px - qx) + (py - qy) * (py - qy);
        }
        if (d2 > best) { best = d2; bi = j; }
      }
      if (bi > 0 && best > e * e) { keep[bi] = 1; st.push([a1, bi]); st.push([bi, b1]); }
    }
    var o2 = [], m;
    for (m = 0; m < pts.length; m++) if (keep[m]) o2.push(pts[m]);
    return o2;
  };
  var d = '', nring = 0;
  rings.forEach(function (rg) {
    var pp = rdp(rg, eps);
    if (pp.length < 3) return;
    nring++;
    d += 'M' + pp[0][0] + ' ' + pp[0][1];
    for (var q = 1; q < pp.length; q++) d += 'L' + pp[q][0] + ' ' + pp[q][1];
    d += 'Z';
  });
  if (!nring) return '';
  return d;
}

/* 位图 → 彩色 SVG（最多 8 个色层，跳过近白背景，0.5px 轮廓精度） */
function logoSvgText(cv) {
  var W = cv.width, H = cv.height, n = W * H, i;
  var id = cv.getContext('2d').getImageData(0, 0, W, H).data;
  var bins = {}, keys = [];
  for (i = 0; i < n; i++) {
    var a = id[i * 4 + 3] / 255;
    var r = Math.round(id[i * 4] * a + 255 * (1 - a));
    var g = Math.round(id[i * 4 + 1] * a + 255 * (1 - a));
    var b = Math.round(id[i * 4 + 2] * a + 255 * (1 - a));
    var q = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    var e = bins[q];
    if (!e) { e = bins[q] = { n: 0, r: 0, g: 0, b: 0 }; keys.push(q); }
    e.n++; e.r += r; e.g += g; e.b += b;
  }
  keys.sort(function (p1, p2) { return bins[p2].n - bins[p1].n; });
  var MAXC = 24, pal = [], noise = Math.max(4, n * 0.0004);
  for (i = 0; i < keys.length && pal.length < MAXC; i++) {
    var e2 = bins[keys[i]];
    if (e2.n < noise) continue;
    var cr = Math.round(e2.r / e2.n), cg = Math.round(e2.g / e2.n), cb = Math.round(e2.b / e2.n);
    pal.push({ r: cr, g: cg, b: cb, n: e2.n, bg: false });
  }
  if (!pal.length) return '';
  /* 相近色合并：抗锯齿/JPEG 噪声会把同一种蓝或红拆成多层，合并后色块才干净 */
  var MERGE = 26, merged = true;
  while (merged) {
    merged = false;
    for (var ma = 0; ma < pal.length; ma++) {
      for (var mb = ma + 1; mb < pal.length; mb++) {
        var mr = pal[ma].r - pal[mb].r, mg = pal[ma].g - pal[mb].g, mbl = pal[ma].b - pal[mb].b;
        var md = Math.sqrt(mr * mr * 0.3 + mg * mg * 0.59 + mbl * mbl * 0.11);
        if (md < MERGE) {
          var na = pal[ma].n, nb2 = pal[mb].n, tt = na + nb2;
          pal[ma].r = Math.round((pal[ma].r * na + pal[mb].r * nb2) / tt);
          pal[ma].g = Math.round((pal[ma].g * na + pal[mb].g * nb2) / tt);
          pal[ma].b = Math.round((pal[ma].b * na + pal[mb].b * nb2) / tt);
          pal[ma].n = tt;
          pal.splice(mb, 1);
          merged = true;
          mb--;
        }
      }
    }
  }
  /* 以面积最大的颜色为底色；与底色接近的抗锯齿过渡层直接丢弃，避免整张发灰、偏色 */
  var bgc = pal[0];
  for (i = 0; i < pal.length; i++) {
    var dbr = pal[i].r - bgc.r, dbg = pal[i].g - bgc.g, dbb = pal[i].b - bgc.b;
    var dd = dbr * dbr * 0.3 + dbg * dbg * 0.59 + dbb * dbb * 0.11;
    pal[i].bg = (dd < 1600);
  }
  var idx = new Uint8Array(n);
  for (i = 0; i < n; i++) {
    var a2 = id[i * 4 + 3] / 255;
    var r2 = id[i * 4] * a2 + 255 * (1 - a2);
    var g2 = id[i * 4 + 1] * a2 + 255 * (1 - a2);
    var b2 = id[i * 4 + 2] * a2 + 255 * (1 - a2);
    var best = 0, bd = 1e18, ci;
    for (ci = 0; ci < pal.length; ci++) {
      var dr = r2 - pal[ci].r, dg = g2 - pal[ci].g, db = b2 - pal[ci].b;
      var d2 = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
      if (d2 < bd) { bd = d2; best = ci; }
    }
    idx[i] = best;
  }
  var mask = new Uint8Array(n), body = '', used = 0;
  for (var cl = 0; cl < pal.length; cl++) {
    if (pal[cl].bg) continue;
    var cnt = 0;
    for (i = 0; i < n; i++) { var on = (idx[i] === cl) ? 1 : 0; mask[i] = on; cnt += on; }
    if (cnt < noise) continue;
    var dp = logoMaskPath(mask, W, H, 0.7);
    if (!dp) continue;
    used++;
    body += '<path d="' + dp + '" fill="rgb(' + pal[cl].r + ',' + pal[cl].g + ',' + pal[cl].b + ')" fill-rule="evenodd"/>';
  }
  if (!used) return '';
  /* 按内容包围盒裁掉四周空白：SVG 内容贴边，logo 左边缘才能和下方文案对齐 */
  var bx0 = W, by0 = H, bx1 = -1, by1 = -1, p3, px3, py3;
  for (p3 = 0; p3 < n; p3++) {
    if (pal[idx[p3]].bg) continue;
    px3 = p3 % W;
    py3 = (p3 - px3) / W;
    if (px3 < bx0) bx0 = px3;
    if (px3 > bx1) bx1 = px3;
    if (py3 < by0) by0 = py3;
    if (py3 > by1) by1 = py3;
  }
  if (bx1 < 0) return '';
  var cw = bx1 - bx0 + 1, ch = by1 - by0 + 1;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + cw + '" height="' + ch +
    '" data-v="14" viewBox="' + (2 * bx0) + ' ' + (2 * by0) + ' ' + (2 * cw) + ' ' + (2 * ch) + '">' + body + '</svg>';
}


  global.RWS = global.RWS || {};
  global.RWS.logoMaskPath = logoMaskPath;
  global.RWS.logoSvgText = logoSvgText;
  global.RWS.version = (typeof global.RWS_VER === 'string' ? global.RWS_VER : '');
})(window);

/* ============================================================
 * FX 成表渲染层（P6-b 从 assets/index.html 下沉）
 *  纯字符串函数：不碰 document / localStorage / DB / STATE
 *  依赖由宿主用 RWS.fxConfigure({...}) 注入
 * ============================================================ */
(function () {
  'use strict';
  var RWS = window.RWS = window.RWS || {};
  var PAPERS = null, FONTS = null, esc = null, T = null, exportTpl = null,
      logoFallback = null, fxEnsure = null, autoShift = null, fxProductName = null;

  RWS.fxConfigure = function (d) {
    d = d || {};
    if (d.PAPERS) PAPERS = d.PAPERS;
    if (d.FONTS) FONTS = d.FONTS;
    if (typeof d.esc === 'function') esc = d.esc;
    if (typeof d.T === 'function') T = d.T;
    if (typeof d.exportTpl === 'function') exportTpl = d.exportTpl;
    if (typeof d.logoFallback === 'function') logoFallback = d.logoFallback;
    if (typeof d.fxEnsure === 'function') fxEnsure = d.fxEnsure;
    if (typeof d.autoShift === 'function') autoShift = d.autoShift;
    if (typeof d.fxProductName === 'function') fxProductName = d.fxProductName;
    return RWS;
  };

var FX_META = [['symbol', '杆号'], ['hang', '上挂时间'], ['inn', '投入数'], ['good', '良品数'],
  ['bad', '不良品数'], ['rate', '良率']];

function fxNum(v) { var x = parseFloat(v); return isFinite(x) ? x : 0; }

function fxHas(v) { return String(v == null ? '' : v).trim() !== ''; }

function fxHasStr(v) { return String(v == null ? '' : v).trim() !== ''; }

function fxColBad(f, c) {
  var t = 0, any = false;
  f.items.forEach(function (it) {
    var v = (it.cs || [])[c];
    if (fxHas(v)) { t += fxNum(v); any = true; }
  });
  return any ? t : '';
}

function fxColGoodText(f, c) {
  var inn = (f.mins || [])[c];
  if (!fxHas(inn)) return '';
  var b = fxColBad(f, c);
  return String(fxNum(inn) - (b === '' ? 0 : b));
}

function fxColRateText(f, c) {
  var inn = (f.mins || [])[c];
  if (!fxHas(inn) || !fxNum(inn)) return '';
  var g = fxColGoodText(f, c);
  if (g === '') return '';
  return (fxNum(g) / fxNum(inn) * 100).toFixed(2) + '%';
}

function fxInnTotal(f) {
  var mins = f.mins || [], t = 0, any = false, i;
  for (i = 0; i < mins.length; i++) { if (fxHas(mins[i])) { t += fxNum(mins[i]); any = true; } }
  return any ? t : '';
}

function fxColSums(f) {
  var cols = f.cols || 2, n = f.times.length, nc = n * cols;
  var out = [], j, i, t, any, x;
  for (j = 0; j < nc; j++) {
    t = 0; any = false;
    for (i = 0; i < (f.items || []).length; i++) {
      x = (f.items[i].cs || [])[j];
      if (fxHas(x)) { t += fxNum(x); any = true; }
    }
    out.push(any ? t : '');
  }
  return out;
}

function fxTotalBad(f) {
  var cs = fxColSums(f), t = 0, any = false, i;
  for (i = 0; i < cs.length; i++) { if (cs[i] !== '') { t += cs[i]; any = true; } }
  return any ? t : '';
}

function fxAutoGoodText(f) {
  var inn = fxInnTotal(f);
  if (inn === '') return '';
  var b = fxTotalBad(f);
  return String(inn - (b === '' ? 0 : b));
}

function fxRateText(f) {
  var inn = fxInnTotal(f);
  var g = fxAutoGoodText(f);
  if (inn === '' || !inn || g === '') return '';
  return (fxNum(g) / inn * 100).toFixed(2) + '%';
}

function fxRowSum(it) {
  var t = 0, any = false, cs = (it && it.cs) || [];
  for (var s = 0; s < cs.length; s++) {
    if (fxHas(cs[s])) { t += fxNum(cs[s]); any = true; }
  }
  return any ? String(t) : '';
}

function fxCutOff() {
  var d = new Date();
  var p2 = function (x) { return (x < 10 ? '0' : '') + x; };
  return p2(d.getMonth() + 1) + '/' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
}

/* F31：颜色/形态后缀，拼在机种后面一起显示（如 FX2616 银色 / A料） */
function fxColorSuffix(v) {
  var c = String((v && v.fx_color == null) ? '' : (v && v.fx_color)).trim();
  return c ? ' ' + esc(c) : '';
}

function fxSheetHTML(tpl, rep) {
  var p = PAPERS[tpl.paper] || PAPERS.A4P;
  var m = Number(tpl.margin);
  if (!isFinite(m)) m = 8;
  var font = FONTS[tpl.font] || FONTS.simsun;
  var f = fxEnsure(rep) || fxEnsure({ fx: {} });
  var v = (rep && rep.values) || {};
  var E = function (x) { return esc(x == null ? '' : x); };
  var g = function (k) { return E(v[k] != null ? v[k] : ''); };
  var n = f.times.length, s;
  var blank = function (x) { return fxHas(x) ? E(x) : '&nbsp;'; };
  if (!tpl.logo) tpl.logo = logoFallback(tpl, rep);
  tpl = exportTpl(tpl);
  /* 全部内联：Expo/WebView 里类选择器的字号会被默认样式吃掉，导致换行、行高翻倍 */
  var BX = ';border:0.9pt solid #000';
  var TH = 'font-size:6.6px;font-weight:700;height:3.9mm;line-height:1.05;padding:0 .3mm' + BX;
  var TD = 'font-size:6.4px;font-weight:400;height:3.9mm;line-height:1.05;padding:0 .3mm' + BX;
  var THT = 'font-size:6.6px;font-weight:700;height:7.6mm;line-height:1.18;padding:0' + BX;
  var TH1 = TH, TD1 = TD, THT1 = THT;
  var ZEBRA = ';background:#f5f6f8';   /* F25：明细区隔行淡底 */

  var cols = f.cols || 2;
  var nc = n * cols, c;
  var rest = 75.2 / nc;
  var fsT = nc <= 12 ? '5.9px' : (nc <= 16 ? '5.4px' : '4.9px');
  /* 列宽不再写死：交给浏览器按内容自适应（first 列与合计列只给最小宽度） */

var cg = '';

  var lgW = '32mm';
  var head = '<div style="display:flex;align-items:flex-end;margin:0.8mm 0 1mm;line-height:1.2">' +
    (tpl.logo ? '<div style="flex:0 0 ' + lgW + ';line-height:0">' +
      '<img src="' + E(tpl.logo) + '" alt="" style="display:block;height:6mm;max-width:100%;position:relative;top:-1.3mm">' +
      '</div>' : '') +
    '<div style="flex:1 1 auto;text-align:center;font-size:14px;font-weight:700;letter-spacing:2px">' +
      E(tpl.title || T('fx_title')) + '</div>' +
    (tpl.logo ? '<div style="flex:0 0 ' + lgW + '"></div>' : '') +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;font-size:7.4px;margin:0 0 1.2mm;line-height:1.3">' +
    '<div>' + T('fx_date') + '：<span style="display:inline-block;text-align:center">' + g('fx_date') + '</span></div>' +
    '<div>' + T('fx_shift') + '：<span style="display:inline-block;text-align:center">' +
      E(v.fx_shift || autoShift()) + '</span></div>' +
    '<div>' + T('fx_machine') + '：<span style="display:inline-block;text-align:center">' +
      E(v.fx_machine || fxProductName(tpl, rep)) + fxColorSuffix(v) + '</span></div>' +
    '<div>' + T('fx_process') + '：<span style="display:inline-block;text-align:center">' + g('fx_process') + '</span></div>' +
    '<div>' + T('fx_cut') + '：<span style="display:inline-block;text-align:center">' + E(fxCutOff()) + '</span></div>' +
    '</div>';

  var h = '';
  /* 时间段行：每时段跨 2 列，格内两行（白班/夜班） */
  h += '<tr><th style="' + THT1 + '">' + T('fx_period') + '</th>';
  for (s = 0; s < n; s++) {
    h += '<th colspan="' + cols + '" style="' + THT + '">' +
      '<div style="font-size:' + fsT + ';font-weight:400;white-space:nowrap;text-align:center">' + E(f.times[s].a) + '</div>' +
      '<div style="font-size:' + fsT + ';font-weight:400;white-space:nowrap;text-align:center">' + E(f.times[s].b) + '</div></th>';
  }
  h += '<th style="' + THT + '">' + T('fx_total') + '</th></tr>';

  /* 杆号 / 投入数 / 良品数 / 不良品数 / 良率：分段出格，值放在第一格 */
  /* 汇总行：投入数逐列填写；良品/不良/良率只出现在最右「合计」列（自动汇总） */
  FX_META.forEach(function (r) {
    var colSt = r[0] === 'good' ? 'color:#0f7a3d;font-weight:600'
      : r[0] === 'bad' ? 'color:#c62828;font-weight:600' : '';
    /* F30: 四个汇总行（投入/良品/不良/良率）内容加粗 */
    var boldRow = (r[0] === 'inn' || r[0] === 'good' || r[0] === 'bad' || r[0] === 'rate') ? ';font-weight:700' : '';
    var tot = r[0] === 'rate' ? fxRateText(f)
      : r[0] === 'good' ? fxAutoGoodText(f)
        : r[0] === 'bad' ? (fxTotalBad(f) === '' ? '' : String(fxTotalBad(f)))
          : r[0] === 'inn' ? (fxInnTotal(f) === '' ? '' : String(fxInnTotal(f)))
            : '';   /* 杆号：不是数量，合计列留空 */
    if (r[0] === 'symbol' || r[0] === 'hang') tot = '—';
    h += '<tr><th style="' + TH1 + '">' + T('fx_' + r[0]) + '</th>';
    for (s = 0; s < nc; s++) {
      var cellTxt = '&nbsp;', cv;
      if (r[0] === 'inn') {
        var mv2 = (f.mins || [])[s];
        cellTxt = fxHas(mv2) ? E(mv2) : '&nbsp;';
      } else if (r[0] === 'symbol' || r[0] === 'hang') {
        var arr2 = (r[0] === 'symbol' ? f.syms : f.hng) || [];
        var sv = arr2[s];
        if (!fxHasStr(sv) && s === 0) sv = f.m[r[0]];
        if (fxHasStr(sv) && r[0] === 'symbol') sv = String(sv).trim().replace(/#+$/, '') + '#';
        cellTxt = fxHasStr(sv) ? E(sv) : '&nbsp;';
      } else if (r[0] === 'bad') {
        cv = fxColBad(f, s);
        cellTxt = fxHas(cv) ? E(String(cv)) : '&nbsp;';
      } else if (r[0] === 'good') {
        cv = fxColGoodText(f, s);
        cellTxt = fxHas(cv) ? E(cv) : '&nbsp;';
      } else if (r[0] === 'rate') {
        cv = fxColRateText(f, s);
        cellTxt = fxHas(cv) ? E(cv) : '&nbsp;';
      }
      h += '<td style="' + TD + ';' + colSt + boldRow + '">' + cellTxt + '</td>';
    }
    h += '<td style="' + TD + ';' + colSt + boldRow + '">' + (fxHas(tot) ? E(tot) : '&nbsp;') + '</td></tr>';
  });

  /* 明细区上方双线：用背景图直接画两条细线（不依赖 border-collapse） */
  h += '<tr><td colspan="' + (nc + 2) + '" class="fx-dbl"></td></tr>';

  /* 明细区表头行：首列“不良项目”，横排各格标“不良数”，合计列也标“不良数” */
  h += '<tr><th style="' + TH1 + '">' + T('fx_item') + '</th>';
  for (s = 0; s < nc; s++) h += '<th style="' + TH + '">' + T('fx_badqty') + '</th>';
  h += '<th style="' + TH + '">' + T('fx_badqty') + '</th></tr>';

  /* 明细 */
  f.items.forEach(function (it, ri) {
    var z = (ri % 2 === 1) ? ZEBRA : '';
    h += '<tr><td style="' + TD1 + z + '">' + (fxHas(it.n) ? E(it.n) : '&nbsp;') + '</td>';
    for (s = 0; s < n; s++) {
      for (c = 0; c < cols; c++) {
        h += '<td style="' + TD + z + '">' + blank(it.cs[s * cols + c]) + '</td>';
      }
    }
    h += '<td style="' + TD + z + '">' + blank(fxRowSum(it)) + '</td></tr>';
  });

  /* 底部合计行：每列向下求和（用户要求「不良数=该列向下所有数值之和」） */
  var csums = fxColSums(f);
  h += '<tr><th style="' + TH1 + '">' + T('fx_total') + '</th>';
  for (s = 0; s < csums.length; s++) {
    h += '<td style="' + TD + '">' + (csums[s] === '' ? '&nbsp;' : csums[s]) + '</td>';
  }
  h += '<td style="' + TD + '">' + (fxTotalBad(f) === '' ? '&nbsp;' : fxTotalBad(f)) + '</td></tr>';

  return '<div class="sheet fx-sheet" style="width:' + p.w + 'mm;min-height:' + p.h + 'mm;' +
    'padding:' + m + 'mm;font-family:' + font + ';">' + head +
    '<table class="fx-t" style="width:100%;border-collapse:collapse;table-layout:auto">' +
    cg + '<tbody>' + h + '</tbody></table></div>';
}

  RWS.fx = {
    META: FX_META,
    sheetHTML: fxSheetHTML,
    colBad: fxColBad,
    colGoodText: fxColGoodText,
    colRateText: fxColRateText,
    innTotal: fxInnTotal,
    colSums: fxColSums,
    totalBad: fxTotalBad,
    autoGoodText: fxAutoGoodText,
    rateText: fxRateText,
    rowSum: fxRowSum,
    cutOff: fxCutOff
  };
  /* 兼容宿主侧薄委托命名：index 内保留 var fxXxx = function(){ RWS.fx.fxXxx.apply(...) }，
   * 这里补齐 fx 前缀别名，避免 undefined.apply 导致整页渲染中断 */
  RWS.fx.fxNum = fxNum;
  RWS.fx.fxHas = fxHas;
  RWS.fx.fxHasStr = fxHasStr;
  RWS.fx.fxColorSuffix = fxColorSuffix;   /* F37-fix：颜色/形态后缀，index 侧桥接使用 */
  var _fxAlias = {
    fxSheetHTML: fxSheetHTML, fxColBad: fxColBad, fxColGoodText: fxColGoodText,
    fxColRateText: fxColRateText, fxInnTotal: fxInnTotal, fxColSums: fxColSums,
    fxTotalBad: fxTotalBad, fxAutoGoodText: fxAutoGoodText, fxRateText: fxRateText,
    fxRowSum: fxRowSum, fxCutOff: fxCutOff
  };
  for (var _fn in _fxAlias) RWS.fx[_fn] = _fxAlias[_fn];
})();
