/* ===================== 导入文件 ===================== */
/* F14 备份结构校验：不合格直接拒绝，避免半截数据写进本地库 */
function checkBackupShape(obj) {
  if (!obj || obj.app !== 'rws' || obj.type !== 'backup') return '不是报表工坊备份文件';
  var arrs = ['products', 'templates', 'reports'];
  for (var i = 0; i < arrs.length; i++) {
    if (!Array.isArray(obj[arrs[i]])) return '备份结构异常：缺少 ' + arrs[i] + ' 数组';
  }
  var v = Number(obj.version || 1);
  if (!isFinite(v) || v < 0) return '备份 version 字段非法';
  if (v > 2) return '备份版本 v' + v + ' 高于本程序（v2），请先升级应用';
  for (var j = 0; j < obj.products.length; j++) {
    var p = obj.products[j];
    if (!p || typeof p !== 'object' || !p.id || !p.name) return '产品数据第 ' + (j + 1) + ' 条缺少 id/name';
  }
  for (var k = 0; k < obj.templates.length; k++) {
    var t = obj.templates[k];
    if (!t || typeof t !== 'object' || !t.name) return '模板数据第 ' + (k + 1) + ' 条缺少 name';
    if (!Array.isArray(t.fields)) return '模板数据第 ' + (k + 1) + ' 条 fields 不是数组';
  }
  for (var q = 0; q < obj.reports.length; q++) {
    var rr = obj.reports[q];
    if (!rr || typeof rr !== 'object') return '报表数据第 ' + (q + 1) + ' 条不是对象';
    if (!rr.tplId && !rr.values) return '报表数据第 ' + (q + 1) + ' 条缺少 tplId/values';
  }
  return '';
}
/* F24：报表内容指纹（忽略 id）—— 恢复备份时相同报表直接跳过，不重复新增 */
function repFingerprint(r) {
  try {
    var v = (r && r.values) || {};
    var ks = Object.keys(v).sort();
    var body = '';
    for (var i = 0; i < ks.length; i++) body += ks[i] + '=' + String(v[ks[i]]) + '&';
    return [r.tplId || '', r.productId || '', r.name || '', body].join('|');
  } catch (e) { return ''; }
}
$('#fileJson').addEventListener('change', function () {
  var f = this.files && this.files[0];
  this.value = '';
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function () {
    try {
      var obj = JSON.parse(String(reader.result));
      var shapeErr = (obj && obj.app === 'rws' && obj.type === 'backup') ? checkBackupShape(obj) : '';
      if (shapeErr) { toast(shapeErr, 'err'); return; }
      if (obj && obj.app === 'rws' && obj.type === 'backup') {
        try { DB.snapSave('恢复备份前'); } catch (eSnap) { }
        var prods = DB.products();
        var pNew = 0, pSkip = 0;
        (obj.products || []).forEach(function (p) {
          if (!p || !p.id || !p.name) return;
          var idx = -1;
          for (var i = 0; i < prods.length; i++) if (prods[i].id === p.id) { idx = i; break; }
          if (idx >= 0) {
            if (JSON.stringify(prods[idx]) === JSON.stringify(p)) { pSkip++; }
            else { prods[idx] = p; pNew++; }
          } else { prods.push(p); pNew++; }
        });
        DB.saveProducts(prods);
        var tr = importTemplates(obj.templates || [], { merge: true });
        var reps = DB.reports();
        var fpSet = {}, idSet = {};
        reps.forEach(function (r) { var fp = repFingerprint(r); if (fp) fpSet[fp] = 1; idSet[r.id] = 1; });
        var m = 0, mSkip = 0;
        (obj.reports || []).forEach(function (r) {
          if (!r) return;
          var fp = repFingerprint(r);
          if (fp && fpSet[fp]) { mSkip++; return; }          /* 相同报表跳过 */
          var c = clone(r);
          if (!c.id || idSet[c.id]) c.id = uid('rep');
          reps.push(c);
          idSet[c.id] = 1;
          if (fp) fpSet[fp] = 1;
          m++;
        });
        DB.saveReports(reps);
        toast('恢复完成：产品 +' + pNew + '/跳过' + pSkip +
          '，模板 +' + tr.n + '/跳过' + tr.skip +
          '，报表 +' + m + '/跳过' + mSkip + (obj.version ? '（备份 v' + obj.version + '）' : ''));
      } else if (obj && obj.app === 'rws' && obj.type === 'template') {
        var k = importTemplates([obj.data]);
        toast('导入 ' + k + ' 个模板');
      } else if (Array.isArray(obj)) {
        toast('导入 ' + importTemplates(obj) + ' 个模板');
      } else if (obj && obj.id && obj.fields) {
        toast('导入 ' + importTemplates([obj]) + ' 个模板');
      } else if (obj && obj.app === 'rws' && obj.type === 'report') {
        var list = DB.reports(); var c2 = clone(obj.data); c2.id = uid('rep'); list.push(c2); DB.saveReports(list);
        toast('已导入 1 份报表');
      } else {
        toast('无法识别的文件格式', 'err');
        return;
      }
      render();
    } catch (err) {
      toast('解析失败：' + err.message, 'err');
    }
  };
  reader.readAsText(f);
});


function logoDataUrl(svgText) {
  try { return 'data:image/svg+xml;base64,' + btoa(svgText); }
  catch (e) { return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText); }
}

/* 矢量文件写进程序私有目录（AndroidNative.saveAppFile） */
function logoSaveFile(svgText) {
  var t = STATE.tpl;
  if (!t) return '';
  var nm = 'logo_' + String(t.id || 'tpl') + '.svg';
  try {
    if (window.AndroidNative && window.AndroidNative.saveAppFile) {
      var r = String(window.AndroidNative.saveAppFile(nm, svgText));
      if (r && r.indexOf('ERR:') !== 0) return r;
    }
  } catch (e) {}
  return '';
}

/* 导出用 PNG 副本（html2canvas / foreignObject 对 data-svg 图片支持不稳，PNG 最保险） */
function logoPngFromSvg(svgText, cb) {
  var img = new Image();
  img.onload = function () {
    try {
      var w0 = img.width || 600, h0 = img.height || 200;
      var sc = Math.min(1, 600 / w0);
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(w0 * sc));
      cv.height = Math.max(1, Math.round(h0 * sc));
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      cb(cv.toDataURL('image/png'));
    } catch (e) { cb(''); }
  };
  img.onerror = function () { cb(''); };
  img.src = logoDataUrl(svgText);
}

function setVectorLogo(svgText) {
  var t = STATE.tpl;
  if (!t || !svgText) return;
  t.logo = logoDataUrl(svgText);
  t.logoFile = logoSaveFile(svgText) || t.logoFile || '';
  t.vecSkip = 0;
  persistTpl();
  logoPngFromSvg(svgText, function (png) {
    if (!png) return;
    t.logoPng = png;
    persistTpl();
    render();
  });
}

/* 旧版位图 Logo：首次渲染时自动重绘为矢量（只做一次，落库 + 落盘） */
function ensureVectorLogo() {
  var t = STATE.tpl;
  if (!t || !t.logo || STATE.vecBusy) return;
  var src = '';
  if (t.logo.indexOf('data:image/png') === 0) {
    if (t.vecSkip) return;
    src = t.logo;
  } else if (t.logo.indexOf('data:image/svg') === 0) {
    /* 旧算法生成的矢量：重新栅格化再矢量化一次，拿到内容裁剪与同色合并 */
    var txt = '';
    try {
      txt = t.logo.indexOf('base64,') > 0 ? atob(t.logo.split('base64,')[1])
        : decodeURIComponent(t.logo.split(',')[1]);
    } catch (e) { txt = ''; }
    if (!txt || txt.indexOf('data-v="14"') >= 0) { t.vecSkip = 0; return; }
    src = t.logo;
  } else return;
  STATE.vecBusy = 1;
  var img = new Image();
  img.onload = function () {
    var svg = '';
    try {
      var maxW = 1200, sc = Math.min(1, maxW / Math.max(1, img.width));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * sc));
      cv.height = Math.max(1, Math.round(img.height * sc));
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      svg = RWS.logoSvgText(cv);
    } catch (e) { svg = ''; }
    STATE.vecBusy = 0;
    if (svg) { setVectorLogo(svg); render(); return; }
    t.vecSkip = 1; persistTpl();
  };
  img.onerror = function () { STATE.vecBusy = 0; t.vecSkip = 1; persistTpl(); };
  img.src = src;
}

/* 导出时把矢量 Logo 换成 PNG 副本，保证导出图一定带 Logo */
function exportTpl(tpl) {
  if (!STATE.exportMode || !tpl || !tpl.logoPng) return tpl;
  if (String(tpl.logo || '').indexOf('data:image/svg') !== 0) return tpl;
  try {
    var c = JSON.parse(JSON.stringify(tpl));
    c.logo = tpl.logoPng;
    return c;
  } catch (e) { return tpl; }
}

$('#fileLogo').addEventListener('change', function () {
  var f = this.files && this.files[0];
  this.value = '';
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function () {
    var img = new Image();
    img.onload = function () {
      var maxW = 1200;
      var scale = Math.min(1, maxW / img.width);
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * scale));
      cv.height = Math.max(1, Math.round(img.height * scale));
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      var svg = '';
      try { svg = RWS.logoSvgText(cv); } catch (e) { svg = ''; }
      if (svg) {
        setVectorLogo(svg);
        toast('Logo 已更新（矢量）');
      } else {
        STATE.tpl.logo = cv.toDataURL('image/png');
        persistTpl();
        toast('Logo 已更新');
      }
      render();
    };
    img.onerror = function () { toast('图片读取失败', 'err'); };
    img.src = String(reader.result);
  };
  reader.readAsDataURL(f);
});

