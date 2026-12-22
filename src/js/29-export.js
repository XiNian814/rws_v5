/* ===================== 打印 ===================== */
function printSheet(tpl, rep) {
  var p = PAPERS[tpl.paper] || PAPERS.A4L;
  $('#pageCss').textContent = '@page{size:' + p.size + ';margin:0}';
  $('#printRoot').innerHTML = sheetHTML(tpl, rep);
  if (window.AndroidNative && window.AndroidNative.printPage) {
    document.documentElement.classList.add('native-print');
    try {
      AndroidNative.printPage(p.size.indexOf('landscape') >= 0 ? 'landscape' : 'portrait');
    } catch (e) { toast('打印失败：' + e.message, 'err'); }
    clearTimeout(window.__rwsPrintTimer);
    window.__rwsPrintTimer = setTimeout(function () {
      document.documentElement.classList.remove('native-print');
    }, 45000);
    return;
  }
  setTimeout(function () {
    try { window.print(); } catch (e) { toast('无法调起打印：' + e.message, 'err'); }
  }, 80);
}
window.__rwsPrintDone = function () {
  clearTimeout(window.__rwsPrintTimer);
  document.documentElement.classList.remove('native-print');
};
/* ===================== 导出图片（PNG） ===================== */
function paperRect() {
  var el = document.querySelector('#printRoot .sheet') || document.querySelector('#printRoot');
  if (!el) return null;
  var r = el.getBoundingClientRect();
  if (!r || r.width < 40 || r.height < 40) return null;
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}
var DPI_OUT = 350;
function pagePx(p) {
  return { w: Math.round(p.w / 25.4 * DPI_OUT), h: Math.round(p.h / 25.4 * DPI_OUT) };
}
/* ===== html2canvas 离屏渲染（沿用物料管理系统的做法） =====
   把 .sheet 放进 left:-40000px 的容器里、取消 transform 缩放，
   仍按 96dpi 逻辑宽(794px)布局，再用 scale=目标宽/逻辑宽 由 canvas 放大，
   因此不受屏幕/窗口尺寸限制，也不会被窗口裁剪。 */
function h2cShot(tpl, rep, p, box, fname) {
  if (!window.html2canvas) return false;
  var logicW = Math.round(p.w / 25.4 * 96);
  var holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-40000px;top:0;background:#fff;z-index:-1;';
  holder.innerHTML = sheetHTML(tpl, rep);
  document.body.appendChild(holder);
  var el = holder.querySelector('.sheet');
  if (!el) { holder.remove(); return false; }
  el.style.transform = 'none';
  el.style.boxShadow = 'none';
  el.style.margin = '0';
  el.style.width = logicW + 'px';
  el.style.minHeight = p.h + 'mm';
  var W = Math.max(logicW, el.scrollWidth || logicW);
  var H = Math.max(el.scrollHeight || 0, Math.round(p.h / 25.4 * 96));
  var sc = box.w / W;
  var rs = sc;   /* 全尺寸渲染：sc 即目标宽/逻辑宽（A4 约 3.65x，350dpi） */
  /* F11 F22 运行时分流：3.65x 的 A4 画布约 2800x4000，低内存机导出易 OOM；
     降到 2.2x（约 210dpi）肉眼与打印基本无差，内存与耗时明显下降。 */
  if (window.IS_F22 && rs > 2.2) rs = 2.2;
  var opts = {
    scale: rs, backgroundColor: '#ffffff', useCORS: true, logging: false,
    /* 不传 width/height/windowWidth/windowHeight：它们会让 html2canvas 按物理像素重建布局，       实测在 WebView 里直接卡死；只靠 scale 输出足够。 */
    /* border-collapse:collapse 在 html2canvas 里不会合并相邻边框，
       th/td 各画一次 -> 行线粗细不均（3px / 7px 混排）。
       克隆文档里改成 separate + 只画 right/bottom（表格补 top/left），每边只画一次。 */
    onclone: function (doc) {
      try {
        var st = doc.createElement('style');
        st.textContent = [
          '.sheet table{border-collapse:separate!important;border-spacing:0!important;' +
          'border-top:1px solid #000!important;border-left:1px solid #000!important}',
          '.sheet th,.sheet td{border:0!important;' +
          'border-right:1px solid #000!important;border-bottom:1px solid #000!important}',
          '.fx-dbl{border:0!important}'
        ].join('\n');
        doc.head.appendChild(st);
      } catch (e) {}
    }
  };
  var t0 = (window.performance && performance.now) ? performance.now() : 0;
  var finish = function (cv) {
    try { clearTimeout(guard); } catch (eg) {}
    expBadgeHide();
    STATE.__expBusy = 0;
    try {
      if (!cv || cv.width < 50 || cv.height < 50) throw new Error('canvas 为空');
      /* 不再在 JS 里上采样到 350dpi：1180 万像素 canvas 的 PNG 编码会直接卡死/OOM。
         输出 2x（约 192dpi）已足够手机与 A4 打印阅读，速度优先。 */
      var url = cv.toDataURL('image/png');
      holder.remove();
      if (window.AndroidNative && AndroidNative.saveImage) {
        var saveRet = String(AndroidNative.saveImage(fname, url));
        if (saveRet.indexOf('ERR:') === 0) {
          expBadgeShow('导出失败，已保留在日志', 'err');
          toast('导出失败：' + saveRet, 'err');
        } else {
          expBadgeShow('已保存到相册', 'ok');
        }
        return true;
      }
      var a = document.createElement('a');
      a.href = url; a.download = fname;
      document.body.appendChild(a); a.click();
      setTimeout(function () { a.remove(); }, 1500);
      return true;
    } catch (e) {
      holder.remove();
      STATE.__expBusy = 0;
      expBadgeShow('导出失败：' + e.message, 'err');
      toast('导出失败：' + e.message, 'err');
      return false;
    }
  };
  try { console.info('H2C start W=' + W + ' H=' + H + ' sc=' + sc.toFixed(3) + ' rs=' + rs.toFixed(3) + ' el=' + el.scrollWidth + 'x' + el.scrollHeight); } catch (e1) {}
  var guard = setTimeout(function () {
    try { holder.remove(); } catch (e5) {}
    document.documentElement.classList.remove('native-capture');
    STATE.__expBusy = 0;
    expBadgeShow('渲染超时，请再试一次', 'err');
    toast('渲染超时，请再试一次', 'err');
  }, 15000);
  expBadgeShow('正在导出图片，可继续操作…');
  html2canvas(el, opts)
    .then(finish)
    .catch(function (e2) {
      try { clearTimeout(guard); } catch (eg2) {}
      holder.remove();
      STATE.__expBusy = 0;
      expBadgeShow('导出失败，可再试一次', 'err');
      toast('导出失败：' + (e2 && e2.message ? e2.message : e2), 'err');
    });
  return true;
}

/* ===== 导出文件名：<产品>_<模板>_<日期>_<班别>.png（非法字符替换） ===== */
function safeFilePart(s) {
  return String(s == null ? '' : s).replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '');
}
function exportFileName(rep, tpl) {
  var prod = '';
  try { prod = prodNameOfRep(rep) || ''; } catch (e) { prod = ''; }
  var parts = [prod, (rep && rep.tplName) || (tpl && tpl.name) || '报表', (rep && rep.date) || todayCompact()];
  var sh = '';
  try { sh = (rep && rep.values && (rep.values.fx_shift || rep.values.shift || '')) || ''; } catch (e2) { }
  if (sh) parts.push(sh);
  var name = parts.map(safeFilePart).filter(function (x) { return !!x; }).join('_');
  return (name || ('报表_' + todayCompact())) + '.png';
}
function b64utf8(s) {
  try { return btoa(unescape(encodeURIComponent(s))); } catch (e) { return ''; }
}
/* 备用：原生离屏 WebView 渲染（AndroidNative.renderPng），html2canvas 不可用时才走 */
function exportPngNative(tpl, rep, p, fname) {
  if (!window.AndroidNative || !AndroidNative.renderPng) return false;
  try {
    var logicW = Math.round(p.w / 25.4 * 96), logicH = Math.round(p.h / 25.4 * 96);
    var sc = DPI_OUT / 96;
    if (window.IS_F22 && sc > 2.2) sc = 2.2;
    var outW = Math.round(logicW * sc), outH = Math.round(logicH * sc);
    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' + collectCss() +
      '\nbody{margin:0;background:#fff;}\nbody{zoom:' + sc.toFixed(4) + ';}\n</style></head><body>' +
      sheetHTML(tpl, rep) + '</body></html>';
    var b64 = b64utf8(html);
    if (!b64) return false;
    var rs = String(AndroidNative.renderPng(fname, b64, outW, outH));
    if (rs.indexOf('ERR:') === 0) { toast('导出失败：' + rs, 'err'); return false; }
    expBadgeShow('正在导出图片…');
    setTimeout(function () { expBadgeHide(); }, 2500);
    return true;
  } catch (e) { return false; }
}

/* 导出图片（唯一入口，支持 repId 或 'sum:<tplId>'）：严格按 A4/A5 纸张尺寸输出（默认 350dpi） */
function exportImage(repId) {
  var rep = null;
  if (repId && String(repId).indexOf('sum:') === 0) {
    var st0 = DB.getTpl(String(repId).slice(4));
    if (!st0) { toast('模板不存在', 'err'); return; }
    var s0 = sumSrcRep(null, st0);
    rep = {
      id: String(repId), tplId: st0.id, tplName: st0.name,
      no: (s0 && s0.no) || todayCompact(), date: today(),
      values: {}, rows: [], snapshot: st0, sumLink: s0 ? s0.id : ''
    };
  } else {
    rep = repId ? DB.getRep(repId) : STATE.rep;
  }
  if (!rep) { toast('请先打开一份报表', 'err'); return; }
  if (STATE.__expBusy) { expBadgeShow('上一张还在导出，请稍候…', 'run'); toast('上一张还在导出，请稍候…'); return; }
  STATE.__expBusy = 1;
  setTimeout(function () { STATE.__expBusy = 0; }, 20000);
  STATE.exportMode = 1;
  setTimeout(function () { STATE.exportMode = 0; }, 25000);
  var tpl = (repId ? null : STATE.tpl) || rep.snapshot || DB.getTpl(rep.tplId) || seedTemplates()[0];
  var p = PAPERS[tpl.paper] || PAPERS.A4L;
  var box = pagePx(p);
  var fname = exportFileName(rep, tpl);
  /* 有 html2canvas 就走离屏渲染：不塞 #printRoot、不加 native-capture、不动滚动，
     用户点完导出可以继续翻别的表，渲完自动提示 */
  if (window.html2canvas) {
    expBadgeShow('正在导出图片，可继续操作…');
    setTimeout(function () {
      try {
        h2cShot(tpl, rep, p, box, fname);
      } catch (eH0) {
        expBadgeHide();
        STATE.__expBusy = 0;
        toast('导出失败：' + (eH0 && eH0.message ? eH0.message : eH0), 'err');
      }
    }, 26);
    return;
  }
  if (exportPngNative(tpl, rep, p, fname)) return;
  var root = $('#printRoot');
  root.innerHTML = sheetHTML(tpl, rep);
  document.documentElement.classList.add('native-capture');
  window.scrollTo(0, 0);
  var sheet = root.querySelector('.sheet');
  var logicW = Math.round(p.w / 25.4 * 96);
  var s = Math.min(1, (window.innerWidth - 4) / logicW);
  if (sheet) {
    sheet.style.height = 'auto';
    sheet.style.minHeight = p.h + 'mm';
    sheet.style.overflow = 'visible';
    sheet.style.transformOrigin = 'top left';
    sheet.style.transform = 'scale(' + s + ')';
    sheet.style.margin = '0';
  }
  setTimeout(function () {
    var el = root.querySelector('.sheet');
    var r = el ? el.getBoundingClientRect() : null;
    if (!r || r.width < 40 || r.height < 40) {
      document.documentElement.classList.remove('native-capture');
      toast('纸张渲染失败', 'err');
      return;
    }
    /* 按实际内容高度输出像素：内容超出 A4 一页时导出长图，不再裁切 */
    var outH = Math.max(box.h, Math.round(box.w * (r.height / r.width)));
    /* 首选：html2canvas 离屏渲染（与物料管理系统一致，不受屏幕尺寸限制） */
    try {
      if (h2cShot(tpl, rep, p, box, fname)) {
        document.documentElement.classList.remove('native-capture');
        return;
      }
    } catch (eH) {
      toast('html2canvas 失败，改用备用方案：' + eH.message, 'err');
    }
    var saveUrl = function (url) {
      if (window.AndroidNative && window.AndroidNative.saveImage) {
        try {
          var rs2 = String(AndroidNative.saveImage(fname, url));
          document.documentElement.classList.remove('native-capture');
          if (rs2.indexOf('ERR:') === 0) { toast('导出失败：' + rs2, 'err'); return; }
          toast('已导出：' + rs2);
          return;
        } catch (e3) { }
      }
      try {
        var a = document.createElement('a');
        a.href = url; a.download = fname;
        document.body.appendChild(a); a.click();
        setTimeout(function () { a.remove(); }, 1500);
        toast('已导出：' + fname);
      } catch (e2) { toast('导出失败：' + e2.message, 'err'); }
    };
    rasterize(el, { w: box.w, h: outH }, function (err, url) {
      if (!err && url) { saveUrl(url); return; }
      if (window.AndroidNative && window.AndroidNative.captureImage) {
        try {
          var rs = String(AndroidNative.captureImage(fname, r.left, r.top, r.width, r.height, box.w, outH));
          if (rs.indexOf('ERR:') === 0) {
            document.documentElement.classList.remove('native-capture');
            toast('导出失败：' + rs, 'err');
            return;
          }
          toast('正在导出 A4 图片…');
          setTimeout(function () { document.documentElement.classList.remove('native-capture'); }, 1800);
          return;
        } catch (e) { }
      }
      document.documentElement.classList.remove('native-capture');
      toast('此环境不支持导出图片，请用「打印 / PDF」另存', 'err');
    });
  }, 280);
}
/* 浏览器环境：DOM -> SVG foreignObject -> Canvas（按目标像素输出） */
function collectCss() {
  var css = '';
  for (var i = 0; i < document.styleSheets.length; i++) {
    try {
      var rs = document.styleSheets[i].cssRules;
      for (var j = 0; j < rs.length; j++) css += rs[j].cssText + '\n';
    } catch (e) { }
  }
  return css;
}
function rasterize(el, box, cb) {
  try {
    var w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (!w || !h) { cb(new Error('纸张尺寸无效')); return; }
    var css = collectCss();
    var clone = el.cloneNode(true);
    localizeDom(clone);
    clone.setAttribute('style', 'width:' + w + 'px;height:' + h + 'px;min-height:0;box-shadow:none;transform:none;margin:0;overflow:hidden;');
    var outW = Math.max(1, Math.round(box.w)), outH = Math.max(1, Math.round(box.h));
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + outW + '" height="' + outH + '"' +
      ' viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<foreignObject x="0" y="0" width="' + w + '" height="' + h + '">' +
      '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + w + 'px;height:' + h + 'px;background:#fff">' +
      '<style>' + css + '</style>' + clone.outerHTML + '</div></foreignObject></svg>';
    var img = new Image();
    img.onload = function () {
      try {
        var cv = document.createElement('canvas');
        cv.width = box.w; cv.height = box.h;
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0, box.w, box.h);
        cb(null, cv.toDataURL('image/png'));
      } catch (e) { cb(e); }
    };
    img.onerror = function () { cb(new Error('svg 渲染失败')); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } catch (e) { cb(e); }
}
/* 统一导出入口（方案 §7）：图片出图 / 打印 */
window.RWS = window.RWS || {};
RWS.exportImage = exportImage;
RWS.printSheet = printSheet;
