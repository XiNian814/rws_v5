/* ===================== F32：图片识别建模板（离线网格检测） ===================== */
function scanState() {
  if (!STATE.scan) STATE.scan = { img: '', cv: null, hLines: [], vLines: [], cols: [], rows: 0, names: [], name: '', info: '', cells: [] };
  return STATE.scan;
}
/* Otsu 阈值：把白纸黑线分出前后景 */
function scanOtsu(hist, total) {
  var sum = 0, i;
  for (i = 0; i < 256; i++) sum += i * hist[i];
  var sumB = 0, wB = 0, best = -1, thr = 128;
  for (i = 0; i < 256; i++) {
    wB += hist[i];
    if (!wB) continue;
    var wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    var mB = sumB / wB, mF = (sum - sumB) / wF;
    var v = wB * wF * (mB - mF) * (mB - mF);
    if (v > best) { best = v; thr = i; }
  }
  /* 判定用的是 gray < thr，所以阈值要落在最优分割点之上；纯黑白线稿下 t=0 会漏掉黑色本身 */
  return Math.min(254, thr + 1);
}
/* 把相邻的候选像素聚成一条线 */
function scanCluster(list, gap) {
  var out = [], cur = null, i;
  for (i = 0; i < list.length; i++) {
    if (cur === null) { cur = [list[i]]; continue; }
    if (list[i] - cur[cur.length - 1] <= gap) cur.push(list[i]);
    else { out.push(Math.round((cur[0] + cur[cur.length - 1]) / 2)); cur = [list[i]]; }
  }
  if (cur) out.push(Math.round((cur[0] + cur[cur.length - 1]) / 2));
  return out;
}
/* 网格检测：横线用整行投影，竖线只在横线区间内统计（避开头尾文字干扰） */
function scanDetect(img) {
  var maxW = 1200;
  var sc = Math.min(1, maxW / img.width);
  var w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
  var cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  var ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  var px = ctx.getImageData(0, 0, w, h).data;
  var gray = new Uint8Array(w * h), hist = new Array(256), i, x, y;
  for (i = 0; i < 256; i++) hist[i] = 0;
  for (y = 0; y < h; y++) {
    for (x = 0; x < w; x++) {
      var o = (y * w + x) * 4;
      var g = ((px[o] * 299 + px[o + 1] * 587 + px[o + 2] * 114) / 1000) | 0;
      gray[y * w + x] = g; hist[g]++;
    }
  }
  var thr = scanOtsu(hist, w * h);
  var rowCnt = new Int32Array(h);
  for (y = 0; y < h; y++) {
    var c0 = 0;
    for (x = 0; x < w; x++) if (gray[y * w + x] < thr) c0++;
    rowCnt[y] = c0;
  }
  var hCand = [], ratio = 0.5;
  for (y = 0; y < h; y++) if (rowCnt[y] >= w * ratio) hCand.push(y);
  if (hCand.length < 3) {
    ratio = 0.35; hCand = [];
    for (y = 0; y < h; y++) if (rowCnt[y] >= w * ratio) hCand.push(y);
  }
  var hLines = scanCluster(hCand, 4);
  var ret = { ok: false, w: w, h: h, cv: cv, hLines: hLines, vLines: [], cols: [], rows: 0, dataRows: 0, msg: '' };
  if (hLines.length < 2) { ret.msg = '没找到横线：可能不是表格，或框线太淡'; return ret; }
  var y0 = hLines[0], y1 = hLines[hLines.length - 1], span = Math.max(1, y1 - y0);
  var colCnt = new Int32Array(w);
  for (y = y0; y <= y1; y++) {
    for (x = 0; x < w; x++) if (gray[y * w + x] < thr) colCnt[x]++;
  }
  var vCand = [], vr = 0.7;
  for (x = 0; x < w; x++) if (colCnt[x] >= span * vr) vCand.push(x);
  if (vCand.length < 3) {
    vr = 0.45; vCand = [];
    for (x = 0; x < w; x++) if (colCnt[x] >= span * vr) vCand.push(x);
  }
  var vLines = scanCluster(vCand, 5);
  if (vLines.length < 2) { ret.msg = '没找到竖线：可能是不带框线的表格'; return ret; }
  var cols = [], minW = 1e9;
  for (i = 0; i < vLines.length - 1; i++) {
    var wd = vLines[i + 1] - vLines[i];
    if (wd >= Math.max(6, w * 0.01)) { cols.push({ x0: vLines[i], x1: vLines[i + 1], wpx: wd }); if (wd < minW) minW = wd; }
  }
  if (!cols.length) { ret.msg = '竖线太密，没能切出列'; return ret; }
  cols.forEach(function (c) { c.weight = Math.max(1, Math.round(c.wpx / minW * 10) / 10); });
  ret.ok = true;
  ret.vLines = vLines; ret.cols = cols;
  ret.rows = Math.max(1, hLines.length - 1);
  ret.dataRows = Math.max(1, ret.rows - 1);
  return ret;
}
/* 把检测线叠到图上 */
function scanOverlay(ctx, sc) {
  if (!ctx || !sc) return;
  var W = ctx.canvas.width, H = ctx.canvas.height, i;
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(37,99,235,.85)';
  for (i = 0; i < (sc.hLines || []).length; i++) {
    var y = sc.hLines[i];
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,38,38,.85)';
  for (i = 0; i < (sc.vLines || []).length; i++) {
    var x = sc.vLines[i];
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke();
  }
}
function scanDraw() {
  var sc = scanState();
  if (!sc.cv || !sc.img) return;
  var cv = sc.cv, ctx = cv.getContext('2d');
  var im = new Image();
  im.onload = function () {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(im, 0, 0, cv.width, cv.height);
    scanOverlay(ctx, sc);
  };
  im.src = sc.img;
}
/* 选图 → 读像素 → 检测 → 重绘页面 */
function scanLoadFile(f) {
  var file = f && f.files && f.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function () {
    var img = new Image();
    img.onload = function () {
      var r;
      try { r = scanDetect(img); } catch (err) { toast('识别失败：' + err.message, 'err'); return; }
      var sc = scanState(), oldNames = sc.names || [];
      sc.img = String(reader.result);
      sc.cv = r.cv; sc.hLines = r.hLines; sc.vLines = r.vLines;
      sc.cols = r.cols || [];
      sc.rows = r.dataRows || 8;
      sc.names = sc.cols.map(function (c, i) { return oldNames[i] || ''; });
      sc.info = r.ok ? ('识别到 ' + sc.cols.length + ' 列 · 数据 ' + sc.rows + ' 行（可手动校正）') : (r.msg || '未识别出表格');
      render();
      if (r.ok && sc.cols.length) {
        /* F34：选图后直接接 OCR，不再需要手动点按钮 */
        setTimeout(function () { scanOcrAll(); }, 60);
      } else {
        toast(r.msg || '未识别出表格', 'err');
      }
    };
    img.onerror = function () { toast('图片读取失败', 'err'); };
    img.src = String(reader.result);
  };
  reader.readAsDataURL(file);
}
function scanBind() {
  var f = document.getElementById('scanFile');
  if (f) f.addEventListener('change', function () { scanLoadFile(f); });
  var sc = scanState();
  var stage = document.getElementById('scanStage');
  if (stage && sc.cv) {
    sc.cv.style.maxWidth = '100%';
    sc.cv.style.height = 'auto';
    sc.cv.style.display = 'block';
    sc.cv.style.borderRadius = '10px';
    stage.innerHTML = '';
    stage.appendChild(sc.cv);
    scanDraw();
  }
  var vels = document.querySelectorAll('[data-scv]');
  for (var vi = 0; vi < vels.length; vi++) {
    vels[vi].addEventListener('input', function (e) {
      var p = String(e.target.dataset.scv || '').split(',');
      var st = scanState();
      var rr = Number(p[0]), cc = Number(p[1]);
      if (!st.cells) st.cells = [];
      if (!st.cells[rr]) st.cells[rr] = [];
      st.cells[rr][cc] = e.target.textContent || '';
    });
  }
  var els = document.querySelectorAll('[data-scn]');
  for (var i = 0; i < els.length; i++) {
    els[i].addEventListener('input', function (e) {
      var el = e.target, k = el.dataset.scn, st = scanState();
      if (k === 'name') st.name = el.value;
      else if (k === 'rows') st.rows = Math.max(1, Math.min(60, Number(el.value) || 1));
      else if (k === 'col') st.names[Number(el.dataset.i)] = el.value;
    });
  }
}
/* F36: 按图片还原的预览表格（列宽用检测到的像素比例，数据格可直接改字） */
function scanPreviewHTML(sc) {
  var cols = sc.cols || [], cells = sc.cells || [];
  if (!cols.length) return '';
  var head = '<div class="sec-title mt">按图片还原的预览<small>点格子可改字</small></div>';
  if (!cells.length) {
    return head + '<div class="empty" style="padding:14px">选完图片会自动识别，整表文字出现在这里</div>';
  }
  var totalW = 0, i;
  for (i = 0; i < cols.length; i++) totalW += (Number(cols[i].wpx) || 1);
  if (!totalW) totalW = 1;
  var h = head + '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px"><tbody>';
  h += '<tr><td colspan="' + cols.length +
    '" style="border:1px solid #cbd5e1;background:#f8fafc;padding:6px;text-align:center;font-weight:600">' +
    esc(String(sc.name || '').trim() || '（表名称待填）') + '</td></tr>';
  for (var r = 0; r < cells.length; r++) {
    var rc = cells[r] || [];
    h += '<tr>';
    for (var c = 0; c < cols.length; c++) {
      var w = Math.round((Number(cols[c].wpx) || 1) * 100 / totalW);
      var v = esc(rc[c] || '');
      if (r === 0) {
        h += '<th style="width:' + w + '%;border:1px solid #cbd5e1;background:#f1f5f9;padding:5px 4px;text-align:center;font-weight:600">' +
          (v || esc('列' + (c + 1))) + '</th>';
      } else {
        h += '<td contenteditable="true" data-scv="' + r + ',' + c +
          '" style="border:1px solid #cbd5e1;padding:5px 4px;text-align:center">' + v + '</td>';
      }
    }
    h += '</tr>';
  }
  return h + '</tbody></table></div>';
}
function viewScan(pid) {
  STATE.scanPid = pid || '';
  STATE.mode = 'list';
  var sc = scanState();
  var prod = pid ? DB.getProduct(pid) : null;
  var colsHTML = sc.cols.map(function (c, i) {
    return '<div class="fr"><label>第 ' + (i + 1) + ' 列 · 相对宽 ' + c.weight + '</label>' +
      '<input class="inp" data-scn="col" data-i="' + i + '" placeholder="列名（如：规格 / 数量）" value="' +
      esc(sc.names[i] || '') + '"></div>';
  }).join('');
  return bar('图片识别建模板', '', '#/tpls') +
    '<div class="wrap">' +
    '<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:12px;font-size:12.5px;line-height:1.7;color:#1e3a8a">' +
    '选一张表格图片：自动检测横线 / 竖线数出列与行、把网格叠在图上，随后<b>自动读出表名称与每列列名</b>' +
    '（离线 OCR，首次加载模型约需数秒）。识别结果直接填进下面输入框，只需对照图片核对修改。' +
    (prod ? '<br>关联产品：<b>' + esc(prod.name) + '</b>' : '<br>模板默认不关联产品，保存后可在模板管理 →「关联产品」里关联') +
    '</div>' +
    '<div class="pl-btns" style="margin-top:12px">' +
    '<label class="pl-btn" for="scanFile" style="cursor:pointer">' + icon('image') + '<span>选图片</span></label>' +
    '<button class="pl-btn pl-btn-g" data-act="scanReset">' + icon('trash') + '<span>清空重来</span></button>' +
    '<button class="pl-btn pl-btn-b" data-act="scanAddCol">' + icon('plus') + '<span>加一列</span></button>' +
    '</div>' +
    '<input type="file" id="scanFile" accept="image/*" hidden>' +
    (sc.cv ? '<div id="scanStage" style="margin-top:12px"></div>' :
      '<div style="margin-top:12px" class="empty">还没有图片<br>点上面「选图片」挑一张表格照片或截图</div>') +
    '<div id="ocrProg" style="margin-top:10px;font-size:12.5px;line-height:1.7;color:#0f172a">' +
    esc(STATE.ocrProg || '') + '</div>' +
    '<div class="sec-title mt">识别结果<small>' + esc(sc.info || '待识别') + '</small></div>' +
    '<div class="grid2">' +
    '<div class="fr"><label>表名称（用图片上的标题）</label>' +
    '<input class="inp" data-scn="name" placeholder="如：来料检验记录表" value="' + esc(sc.name || '') + '"></div>' +
    '<div class="fr"><label>数据行数</label>' +
    '<input class="inp" type="number" min="1" max="60" data-scn="rows" value="' + (sc.rows || 8) + '"></div>' +
    '</div>' +
    colsHTML +
    scanPreviewHTML(sc) +
    '<div class="scroll-acts mt6">' +
    '<button class="btn primary col2" data-act="scanBuild">' + icon('save') + '保存模板</button>' +
    '<button class="btn sm" data-act="scanDelCol">' + icon('trash') + '减少一列</button>' +
    '</div>' +
    '<div class="sp-8"></div></div>';
}

