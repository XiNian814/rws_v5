/* ===================== F33：PP-OCR 逐格文字识别（onnxruntime-web） ===================== */
var OCR = { loading: null, sess: null, dict: null, busy: false };

/* file:// 下 fetch 不可用，统一走 XHR 读本地资源 */
function ocrXhr(url, asText) {
  return new Promise(function (res, rej) {
    var u = url;
    try { u = new URL(url, location.href).href; } catch (e) { }
    var x = new XMLHttpRequest();
    x.open('GET', u, true);
    x.responseType = asText ? 'text' : 'arraybuffer';
    x.onload = function () {
      if (x.status === 0 || (x.status >= 200 && x.status < 300)) res(x.response);
      else rej(new Error('HTTP ' + x.status + ' ' + u));
    };
    x.onerror = function () { rej(new Error('读取失败 ' + u)); };
    x.send();
  });
}
/* onnxruntime 内部用 fetch 加载 wasm，这里包一层把它导到 XHR */
function ocrHookFetch() {
  if (window.__ocrFetch || typeof fetch !== 'function') return;
  window.__ocrFetch = 1;
  var orig = fetch.bind(window);
  window.fetch = function (input, init) {
    var url = (typeof input === 'string') ? input : ((input && input.url) || '');
    var abs = url;
    try { abs = new URL(url, location.href).href; } catch (e) { }
    if (/^file:/i.test(abs)) {
      return ocrXhr(url, false).then(function (buf) {
        try {
          return new Response(buf, { status: 200, headers: { 'Content-Type': 'application/wasm' } });
        } catch (eR) {
          throw new Error('无法构造 Response');
        }
      });
    }
    return orig(input, init);
  };
}
function ocrSetProg(t) {
  STATE.ocrProg = t || '';
  var el = document.getElementById('ocrProg');
  if (el) el.textContent = STATE.ocrProg;
}
/* 首次调用加载运行时 + 模型（约 21MB，手机上首次 5~15 秒） */
function ocrInit() {
  if (OCR.sess) return Promise.resolve(OCR);
  if (OCR.loading) return OCR.loading;
  OCR.loading = new Promise(function (res, rej) {
    if (typeof ort === 'undefined') { rej(new Error('OCR 运行时未加载')); return; }
    ocrHookFetch();
    try {
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.simd = true;
      ort.env.wasm.proxy = false;
      ort.env.wasm.wasmPaths = 'ocr/';
    } catch (e0) { }
    Promise.all([ocrXhr('ocr/ppocr_keys_v1.txt', true), ocrXhr('ocr/ch_PP-OCRv4_rec_infer.onnx', false)])
      .then(function (r) {
        var lines = String(r[0]).split('\n');
        while (lines.length && lines[lines.length - 1] === '') lines.pop();
        OCR.dict = lines;
        return ort.InferenceSession.create(new Uint8Array(r[1]), { executionProviders: ['wasm'] });
      })
      .then(function (s) { OCR.sess = s; res(OCR); })
      .catch(function (e) { OCR.loading = null; rej(e); });
  });
  return OCR.loading;
}
/* 把一个矩形区域裁出来，缩放到高 48 的 RGB 张量（PP-OCR rec 标准输入） */
function ocrTensor(src, sx, sy, sw, sh) {
  var H = 48;
  var ratio = Math.max(0.12, sw / Math.max(1, sh));
  var W = Math.min(1024, Math.max(24, Math.round(H * ratio)));
  var cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  var ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  try { ctx.imageSmoothingQuality = 'high'; } catch (e) { }
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
  var d = ctx.getImageData(0, 0, W, H).data;
  var plane = H * W;
  var arr = new Float32Array(3 * plane);
  for (var i = 0; i < plane; i++) {
    var p = i * 4;
    arr[i] = d[p] / 127.5 - 1;
    arr[plane + i] = d[p + 1] / 127.5 - 1;
    arr[plane * 2 + i] = d[p + 2] / 127.5 - 1;
  }
  return { data: arr, W: W, H: H };
}
/* CTC 贪心解码：去 blank、去重复 */
function ocrDecode(tensor, W, H) {
  var dict = OCR.dict || [];
  var t = new ort.Tensor('float32', tensor, [1, 3, H, W]);
  return OCR.sess.run({ x: t }).then(function (out) {
    var keys = Object.keys(out);
    var o = out[keys[0]];
    var T = o.dims[1], C = o.dims[2], data = o.data;
    var txt = '', prev = -1;
    for (var i = 0; i < T; i++) {
      var off = i * C, best = 0, bv = data[off];
      for (var c = 1; c < C; c++) {
        if (data[off + c] > bv) { bv = data[off + c]; best = c; }
      }
      if (best !== 0 && best !== prev) txt += (best <= dict.length ? dict[best - 1] : ' ');
      prev = best;
    }
    return txt.trim();
  });
}
function ocrReadRegion(src, sx, sy, sw, sh) {
  return ocrInit().then(function () {
    var t = ocrTensor(src, sx, sy, sw, sh);
    return ocrDecode(t.data, t.W, t.H);
  });
}
var SCAN_OCR_MAX = 90;
/* 主流程：先读表名称，再逐格读整张表 */
function scanOcrAll() {
  var sc = scanState();
  if (!sc.img || !sc.cv) { toast('先选图片'); return; }
  if (OCR.busy) { toast('正在识别中…'); return; }
  var hl = sc.hLines || [], cols = sc.cols || [];
  if (!cols.length || hl.length < 2) { toast('网格没识别出来，先把各列补齐'); return; }
  OCR.busy = true;
  var cv = sc.cv, y0 = hl[0];
  var left = cols[0].x0, right = cols[cols.length - 1].x1;
  var jobs = [];
  if (y0 > 12) {
    jobs.push({ name: 1, sx: Math.max(0, left), sy: 0,
      sw: Math.min(cv.width - left, Math.max(40, right - left)), sh: y0 - 4 });
  }
  var capped = false;
  for (var ri = 0; ri < hl.length - 1 && !capped; ri++) {
    for (var ci = 0; ci < cols.length; ci++) {
      if (jobs.length >= SCAN_OCR_MAX) { capped = true; break; }
      var c = cols[ci];
      jobs.push({ ri: ri, ci: ci, sx: c.x0 + 3, sy: hl[ri] + 3,
        sw: Math.max(6, (c.x1 - c.x0) - 6), sh: Math.max(6, (hl[ri + 1] - hl[ri]) - 6) });
    }
  }
  var got = [], nameTxt = '', i = 0;
  function step() {
    if (i >= jobs.length) {
      OCR.busy = false;
      var rows = [];
      for (var k = 0; k < got.length; k++) rows.push(got[k] || []);
      sc.cells = rows;
      sc.names = (rows[0] || []).map(function (t, ci) { return t || (sc.names[ci] || ''); });
      if (nameTxt) sc.name = nameTxt;
      sc.rows = Math.max(1, Math.min(60, (rows.length - 1) || 1));
      sc.info = '识别到 ' + sc.cols.length + '列 × ' + rows.length + '行' +
        (capped ? '（格子较多，只识别了前面部分）' : '');
      ocrSetProg('识别完成：核对下面的预览，改好点「保存模板」');
      render();
      toast('识别完成，请核对预览');
      return;
    }
    var j = jobs[i];
    ocrSetProg('正在识别 ' + (i + 1) + '/' + jobs.length +
      (j.name ? '（表名称）' : '（第 ' + (j.ri + 1) + ' 行 第 ' + (j.ci + 1) + ' 列）') + '…');
    ocrReadRegion(cv, j.sx, j.sy, j.sw, j.sh).then(function (txt) {
      if (j.name) nameTxt = txt;
      else {
        if (!got[j.ri]) got[j.ri] = [];
        if (txt) got[j.ri][j.ci] = txt;
      }
      i++;
      setTimeout(step, 0);
    }).catch(function (err) {
      OCR.busy = false;
      ocrSetProg('识别失败：' + err.message);
      toast('OCR 失败：' + err.message, 'err');
    });
  }
  ocrSetProg('正在加载 OCR 模型（首次约 21MB，稍等）…');
  ocrInit().then(function () { i = 0; step(); }).catch(function (err) {
    OCR.busy = false;
    ocrSetProg('OCR 引擎启动失败：' + err.message);
    toast('OCR 引擎启动失败', 'err');
  });
}

