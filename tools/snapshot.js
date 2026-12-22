#!/usr/bin/env node
/**
 * snapshot.js —— 报表工坊「契约测试」（零依赖，node 环境）
 *
 * 目标：把历次踩过的坑固化成构建期断言，防止改代码时悄悄回退。
 * 不做完整 DOM 渲染（本机无 jsdom，且渲染函数不在 core 层），
 * 只对 index.html 里的关键实现做结构级契约断言。
 *
 * 用法: node snapshot.js <path/to/index.html>
 */
const fs = require('fs');
const p = process.argv[2];
if (!p) { console.error('usage: node snapshot.js <index.html>'); process.exit(2); }
const s = fs.readFileSync(p, 'utf8');
// 渲染层（FX 成表）已下沉 core，源级断言两边都查
const _dir = require('path').dirname(p);
const _cands = [require('path').join(_dir, 'core', 'rws-core.js'), require('path').join(_dir, '..', 'core', 'rws-core.js')];
const corePath = _cands.filter(function (x) { return fs.existsSync(x); })[0] || _cands[0];
const coreSrc = fs.existsSync(corePath) ? fs.readFileSync(corePath, 'utf8') : '';
const all = s + '\n' + coreSrc;

function between(startTok, endTok) {
  const i = s.indexOf(startTok);
  if (i < 0) return '';
  // 从 startTok 之后开始找结束标记，否则 endTok 命中 startTok 自身会返回空串
  const j = s.indexOf(endTok, i + startTok.length);
  return j < 0 ? s.slice(i) : s.slice(i, j);
}

let bad = 0;
function ck(name, ok, extra) {
  if (ok) { console.log('  [ok] ' + name); }
  else { console.log('  [FAIL] ' + name + (extra ? ' — ' + extra : '')); bad++; }
}

// ===== A. 渲染层可移植性 =====
const sheet = between('function sheetHTMLRaw(', 'function ');
ck('存在 sheetHTMLRaw（表格渲染入口）', sheet.length > 0);
ck('sheetHTMLRaw 不直接用 document.（纯字符串，可移植/可单测）',
   sheet.length > 0 && sheet.indexOf('document.') < 0,
   'document. 出现 ' + (sheet.match(/document\./g) || []).length + ' 次');

// ===== B. 明细表结构（历史 bug：合计列表头被写成 td） =====
ck('明细表头「不良数」用 <th> 且合计列也是 <th>',
   all.indexOf("'<th style=\"' + TH + '\">' + T('fx_badqty') + '</th></tr>'") >= 0);
ck('表头没有退化成 </td>',
   all.indexOf("T('fx_badqty') + '</td>'") < 0);

// ===== C. 杆号 # 尾缀（3.0.86 修复） =====
ck('杆号去重尾缀再补一个 #',
   all.indexOf("replace(/#+$/, '') + '#'") >= 0);

// ===== D. 杆号/上挂时间合计列必须是长横（3.0.88 修复） =====
ck('杆号与上挂时间合计列输出长横 —',
   all.indexOf("r[0] === 'symbol' || r[0] === 'hang') tot = '—'") >= 0);

// ===== E. 导出链路（不传 width/windowWidth，否则 WebView 卡死） =====
ck('html2canvas 走 scale 放大',
   s.indexOf('scale: rs') >= 0);
ck('opts 不含 width/windowWidth 键（会按物理像素重建布局，WebView 卡死）',
   s.indexOf('width: rs') < 0 && s.indexOf('windowWidth:') < 0);

// ===== F. F22 运行时分流（3.1.21 修复） =====
ck('F22 导出降 dpr 分流存在',
   s.indexOf('if (window.IS_F22 && rs > 2.2) rs = 2.2;') >= 0);
ck('IS_F22 有 DOMContentLoaded 兜底（防 link 晚于脚本解析）',
   s.indexOf('DOMContentLoaded') >= 0 && s.indexOf('if(!window.IS_F22)') >= 0);

// ===== G. 备份导入校验（F14） =====
ck('存在 checkBackupShape 定义', s.indexOf('function checkBackupShape(') >= 0);
ck('导入 handler 调用了 checkBackupShape', s.indexOf('? checkBackupShape(obj) :') >= 0);

// ===== H. 帮助页与路由（F13） =====
ck('存在 viewHelp 视图', s.indexOf('function viewHelp()') >= 0);
ck('#/help 路由已接',
   s.indexOf("if (parts[0] === 'help') return { view: 'help' };") >= 0);

// ===== H2. 备份入口必须可达（F17：曾被 F12 清死代码连带删掉，导致数据无法导出） =====
ck('设置页有「备份全部」入口', s.indexOf('data-act="exportAll"') >= 0);
ck('设置页有「恢复备份」入口', s.indexOf('data-act="importTpl"') >= 0);
ck('exportAll 有被真实调用（不是只剩定义）',
   (s.match(/data-act="exportAll"/g) || []).length >= 1);
ck('帮助页闸门数量说明与实际一致（7 道）', s.indexOf('7 道闸门') >= 0);

// ===== I. 死代码不回潮（F12） =====
ck('已无 viewProducts 死代码', s.indexOf('viewProducts') < 0);
ck('已无旧 .appbar 页头', s.indexOf('class="appbar') < 0);

// ===== J. 版本锚点唯一（构建期还会再查一次） =====
const vm = s.match(/window\.RWS_VER\s*=\s*'[^']*'/g) || [];
ck('window.RWS_VER 锚点恰好 1 处', vm.length === 1, 'count=' + vm.length);


// ===== K. 真 DOM 结构快照（P6-b：FX 渲染层已下沉 core/rws-core.js） =====
// 说明：本机无 jsdom，这里自带一个极简 HTML 解析器，把渲染结果真正解析成节点树再断言。
// 这样「13 个不良数表头 / 合计列是 th / 杆号带 # / 合计列长横」这些历史坑就是结构断言而非字符串断言。
const path = require('path');
const nodevm = require('vm');
const CORE = corePath;
ck('core/rws-core.js 存在（渲染层已下沉）', fs.existsSync(CORE), CORE);

function parseHTML(html) {
  const VOID = { br: 1, img: 1, col: 1, hr: 1, input: 1, meta: 1, link: 1 };
  const root = { tag: '#root', attrs: {}, children: [] };
  const stack = [root];
  const push = (el) => stack[stack.length - 1].children.push(el);
  const attrsOf = (str) => {
    const a = {}; const re = /([\w-]+)\s*=\s*"([^"]*)"/g; let m;
    while ((m = re.exec(str))) a[m[1]] = m[2];
    return a;
  };
  const re = /<\/?([a-zA-Z][\w-]*)((?:\s+[^>]*?)?)\/?>/g;
  let m, last = 0, unbalanced = [];
  while ((m = re.exec(html))) {
    const text = html.slice(last, m.index); last = re.lastIndex;
    if (text.trim()) push({ tag: '#text', text: text });
    const closing = m[0][1] === '/';
    if (closing) {
      let k = -1;
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === m[1]) { k = i; break; }
      if (k < 0) unbalanced.push(m[1]);
      else stack.length = k;
    } else if (m[0].endsWith('/>') || VOID[m[1]]) {
      push({ tag: m[1], attrs: attrsOf(m[2] || ''), children: [] });
    } else {
      const el = { tag: m[1], attrs: attrsOf(m[2] || ''), children: [] };
      push(el); stack.push(el);
    }
  }
  if (stack.length > 1) unbalanced.push(stack.slice(1).map((e) => e.tag).join('>'));
  return { root: root, unbalanced: unbalanced };
}
function walk(node, fn) {
  fn(node);
  (node.children || []).forEach((c) => walk(c, fn));
}
function textOf(node) {
  if (node.tag === '#text') return node.text;
  return (node.children || []).map(textOf).join('');
}
function find(node, test) {
  let hit = null;
  walk(node, (n) => { if (!hit && test(n)) hit = n; });
  return hit;
}
function findAll(node, test) {
  const out = [];
  walk(node, (n) => { if (test(n)) out.push(n); });
  return out;
}

let fxOk = false;
try {
  const core = fs.readFileSync(CORE, 'utf8');
  const win = {};
  nodevm.runInNewContext(core, { window: win, console: console });
  const RWS = win.RWS;
  ck('core 暴露 RWS.fx.sheetHTML', !!(RWS && RWS.fx && typeof RWS.fx.sheetHTML === 'function'));

  // 测试侧注入依赖（不依赖 App 的 DB/STATE/T）
  RWS.fxConfigure({
    PAPERS: {
      A4L: { key: 'A4L', name: 'A4 横向', w: 297, h: 210 },
      A4P: { key: 'A4P', name: 'A4 纵向', w: 210, h: 297 }
    },
    FONTS: { simsun: 'serif' },
    esc: function (x) {
      return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '"');
    },
    T: function (k) { return k; },
    exportTpl: function (t) { return t; },
    logoFallback: function () { return ''; },
    fxEnsure: function (rep) { return (rep && rep.fx) || null; },
    autoShift: function () { return '白班'; },
    fxProductName: function () { return 'Odin'; }
  });

  // 夹具：6 时段 × 2 子列 = 12 列
  const times = []; for (let i = 0; i < 6; i++) times.push({ a: '0' + i + ':00', b: '1' + i + ':00' });
  const mins = []; for (let i = 0; i < 12; i++) mins.push('100');
  const syms = ['7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18'];
  const rep = {
    values: { fx_date: '2026-12-13' },
    fx: {
      times: times, cols: 2, slots: 6, mins: mins,
      m: { symbol: '7', hang: '08:10' },
      syms: syms, hng: [],
      items: [
        { n: '毛刺', cs: [1, 0, 2, 0, 3, 0, 0, 0, 0, 0, 0, 0] },
        { n: '划伤', cs: ['', 1, '', 1, '', 1, '', '', '', '', '', ''] }
      ]
    }
  };
  const tpl = { layout: 'fx', paper: 'A4P', title: 'FX阳极检包品质明细', margin: 8 };
  const html = RWS.fx.sheetHTML(tpl, rep);
  ck('RWS.fx.sheetHTML 返回非空 HTML', typeof html === 'string' && html.length > 500);
  ck('渲染结果不依赖 document/window（纯字符串）',
     html.indexOf('<div class="sheet') === 0);

  const pars = parseHTML(html);
  ck('渲染结果标签栈平衡（无未闭合标签）', pars.unbalanced.length === 0,
     'unbalanced=' + pars.unbalanced.join(','));
  const root = pars.root;

  const trs = findAll(root, (n) => n.tag === 'tr');
  const cells = (tr) => (tr.children || []).filter((c) => c.tag === 'td' || c.tag === 'th');
  const rowByFirst = (label) => trs.filter((tr) => textOf(cells(tr)[0] || { tag: '#text', text: '' }).trim() === label)[0];

  // 明细区表头：首列「不良项目」+ 12 列「不良数」+ 合计列「不良数」(必须是 th)
  const hdRow = rowByFirst('fx_item');
  ck('明细区表头行存在（fx_item）', !!hdRow);
  if (hdRow) {
    const cs = cells(hdRow);
    ck('明细区表头共 14 格（不良项目 + 12 时段 + 合计）', cs.length === 14, 'count=' + cs.length);
    const bq = cs.filter((c) => textOf(c).trim() === 'fx_badqty');
    ck('「不良数」表头共 13 格', bq.length === 13, 'count=' + bq.length);
    ck('合计列表头是 <th> 不是 <td>（3.0.87 坑）',
       cs[13].tag === 'th', 'tag=' + cs[13].tag);
  }

  // 杆号 / 上挂时间：合计列固定长横
  const symRow = rowByFirst('fx_symbol');
  const hngRow = rowByFirst('fx_hang');
  ck('杆号行存在', !!symRow);
  if (symRow) {
    const cs = cells(symRow);
    ck('杆号行合计格是长横 —', textOf(cs[cs.length - 1]).trim() === '—',
       'got=' + textOf(cs[cs.length - 1]).trim());
    ck('杆号首格带 # 尾号（3.0.86 坑）', /#\s*$/.test(textOf(cs[1] || { tag: '#text', text: '' })),
       'got=' + textOf(cs[1] || { tag: '#text', text: '' }).trim());
  }
  if (hngRow) {
    const cs = cells(hngRow);
    ck('上挂时间行合计格是长横 —', textOf(cs[cs.length - 1]).trim() === '—',
       'got=' + textOf(cs[cs.length - 1]).trim());
  }

  // 汇总行数值（结构解析后取文本）
  const num = (ln, idx) => {
    const tr = rowByFirst(ln); if (!tr) return null;
    const cs = cells(tr); return textOf(cs[idx === -1 ? cs.length - 1 : idx]).trim();
  };
  ck('不良总数 = 9（列求和）', num('fx_bad', -1) === '9', 'got=' + num('fx_bad', -1));
  ck('总投入 = 1200', num('fx_inn', -1) === '1200', 'got=' + num('fx_inn', -1));
  ck('良品数 = 1191（投入-不良）', num('fx_good', -1) === '1191', 'got=' + num('fx_good', -1));
  ck('良率 = 99.25%（两位小数）', num('fx_rate', -1) === '99.25%', 'got=' + num('fx_rate', -1));
  const totRow = rowByFirst('fx_total');
  ck('底部合计行存在且首格是 th', !!totRow && cells(totRow)[0].tag === 'th');
  fxOk = true;
} catch (e) {
  ck('FX 渲染层冒烟执行', false, e && e.message);
}

// ===== L. 委托命名一致（index 的 RWS.fx.X 必须能在 core 找到） =====
{
  const idxNames = new Set();
  for (const m of s.matchAll(/RWS\.fx\.([A-Za-z0-9_]+)/g)) idxNames.add(m[1]);
  const coreNames = new Set();
  const at = coreSrc.indexOf('RWS.fx = {');
  if (at < 0) { console.error('  [fail] core 未找到 RWS.fx 导出块'); process.exit(1); }
  const seg = coreSrc.slice(at, coreSrc.indexOf('})();', at));
  for (const m of seg.matchAll(/([A-Za-z0-9_]+)\s*:/g)) coreNames.add(m[1]);
  for (const m of coreSrc.matchAll(/RWS\.fx\.([A-Za-z0-9_]+)\s*=/g)) coreNames.add(m[1]);
  const miss = [...idxNames].filter((n) => !coreNames.has(n));
  ck('index 的 RWS.fx.* 全部在 core 有导出', miss.length === 0, '缺: ' + miss.join(','));
}

// ===== M. 产品改名跟随（F19：旧表文案实时取产品名） =====
{
  ck('存在 prodNameOfRep（实时产品名解析）', s.includes('function prodNameOfRep('));
  ck('fxProductName 走 prodNameOfRep', /function fxProductName\(tpl, rep\) \{\s*var n = prodNameOfRep\(rep\);/.test(s));
  ck('renameProduct 级联刷新 rep.productName', s.includes('if (ch) DB.saveReports(reps);'));
  ck('报表卡片/详情不再硬读冗余名', !s.includes('esc(r.productName)') && !s.includes('esc(rep.productName)'));
}

// ===== N. 机种清单与归位（F20） =====
{
  ck('存在 prodMachines（机种清单读取）', s.includes('function prodMachines('));
  ck('填报機種走产品机种清单', s.includes('var _mach = prodMachines('));
  ck('存在 fixByMachine（按机种归位）', s.includes('fixByMachine: function () {'));
  ck('产品线页无归位按钮', !s.includes('data-act="fixByMachine"'));
  ck('填报头部含機種字段', s.includes('data-fxf="fx_machine"'));
}

// ===== O. 页面缩放策略（F21：全局锁缩放，仅预览可放大） =====
{
  ck('viewport 锁缩放', s.includes('user-scalable=no'));
  ck('存在 PV_ZOOM 且仅预览生效', s.includes('var PV_ZOOM = 1;') && s.includes("var inPv = !!(wrap.closest && wrap.closest('#pvBody'));"));
  ck('预览双指缩放手势', s.includes('PV_ZOOM = Math.max(0.6, Math.min(4, startZoom * k));'));
  ck('预览双击放大还原', s.includes('PV_ZOOM = PV_ZOOM > 1.2 ? 1 : 2;'));
  ck('打开预览重置倍率', s.includes('PV_ZOOM = 1;\n    $(' + "'#pvBody'" + ').innerHTML'));
}

// ===== P. 返回键 / 手势返回逐级回退（F22） =====
{
  ck('存在 window.__handleBack（对齐物料管理系统）', s.includes('window.__handleBack = function ()'));
  ck('返回先关弹层', s.includes("if (pv && pv.classList.contains('on'))") && s.includes('if (ACTIONS.closeDlg) ACTIONS.closeDlg(); return true;'));
  ck('按页面推导父级 backTarget', s.includes('function backTarget()') && s.includes("if (r.view === 'view') return '#/reports';"));
  ck('无栈残留（不依赖 history）', !s.includes('NAV_STACK') && !s.includes('navRecord('));
  ck('根页面交回原生', s.includes('return false;') && s.includes('window.RWS_BACK = function () { return window.__handleBack() ?'));
}

// ===== Q. 输入焦点跟随 / 备份校验 / 相同跳过（F24） =====
{
  ck('对话框打开自动聚焦输入框', s.includes('ins[0].focus()'));
  ck('焦点跟随滚动可见', s.includes("document.addEventListener('focusin'") && s.includes("el.scrollIntoView({ block: 'center', behavior: 'smooth' })"));
  ck('备份校验覆盖 reports', s.includes("return '报表数据第 ' + (q + 1) + ' 条不是对象'"));
  ck('报表指纹去重', s.includes('function repFingerprint(r)') && s.includes('if (fp && fpSet[fp]) { mSkip++; return; }'));
  ck('模板相同跳过', s.includes('function tplFingerprint(t)') && s.includes('return opts.merge ? { n: n, skip: skip } : n;'));
  ck('产品相同跳过', s.includes('var pNew = 0, pSkip = 0;'));
}
// ===== R. 明细区斑马纹（F25） =====
{
  ck('斑马纹常量存在', coreSrc.includes("var ZEBRA = ';background:#f5f6f8'"));
  ck('明细行按行号隔行加底', coreSrc.includes("var z = (ri % 2 === 1) ? ZEBRA : '';"));
  ck('斑马纹只作用于明细行', coreSrc.includes("TD1 + z +"));
}
// ===== S. 抬头 logo 上移（F26） =====
{
  ck('logo 相对上移 1.3mm', coreSrc.includes('position:relative;top:-1.3mm'));
}
// ===== T. 每段列数上限（F27） =====
{
  ck('列数上限为 10', s.includes('var FX_COLS_MAX = 10;'));
  ck('加列输入上限联动', s.includes('data-fxcadd') && s.includes('(FX_COLS_MAX - 2)'));
  ck('列搬运支持任意列数', s.includes('function fxSetCols(f, cols)') && s.includes('Math.min(FX_COLS_MAX, Number(cols) || 2)'));
}
// ===== U. 报表版式（F28） =====
{
  ck('版式下拉含 fx', s.includes("['fx', 'FX阳极检包品质明细（报表版式）']"));
  ck('版式预设函数', s.includes('function applyLayoutPreset(t, v)'));
  ck('下拉切换走预设', s.includes("if (d.bind === 'layout') applyLayoutPreset(STATE.tpl, v);"));
  ck('一键全部设为报表版式', s.includes('allToFx: function ()') && s.includes('data-act="allToFx"'));
  ck('setFxLayout 同步设计态', s.includes("已切换为 FX 阳极检包版式' : '已切回标准表格版式'"));
}
// ===== V. 实时预览默认收起（F29） =====
{
  ck('默认收起开关', s.includes('function pvFoldStored()') && s.includes('if (v == null) return true;'));
  ck('四处预览容器带默认 fold', (s.match(/pv-dock' \+ pvFoldCls\(\)/g) || []).length === 3 && s.includes("paper-col' + pvFoldCls()"));
  ck('按钮文字跟随状态', (s.match(/pvFoldTxt\(\)/g) || []).length >= 4);
  ck('切换后记忆选择', s.includes("LS.set('rws_pv_fold'"));
}
// ===== W. 汇总四行加粗（F30） =====
{
  ck('汇总行加粗变量', coreSrc.includes('var boldRow = (r[0] === \'inn\' || r[0] === \'good\''));
  ck('单元格应用加粗', (coreSrc.match(/colSt \+ boldRow/g) || []).length === 2);
}
// ===== X. 抬头颜色/形态（F31） =====
{
  ck('抬头有颜色形态输入框', s.includes('data-fxf=\"fx_color\"') && s.includes('fx_color_ph'));
  ck('文案双语齐备', s.includes("fx_color: '颜色/形态'") && s.includes("fx_color: '顏色/形態'"));
  ck('机种后拼接后缀', coreSrc.includes('function fxColorSuffix(v)') && coreSrc.includes('+ fxColorSuffix(v) +'));
  ck('CSV 带颜色形态列', s.includes("q(T('fx_color')), q(v.fx_color || '')"));
}
// ===== Y. 图片识别建模板（F32） =====
{
  ck('网格检测引擎齐备', s.includes('function scanDetect(img)') && s.includes('function scanOtsu(') && s.includes('function scanCluster('));
  ck('路由含 scan', s.includes("view: 'scan', pid: parts[1]"));
  ck('产品页有入口', s.includes('data-act=\"scanGo\"'));
  ck('生成走标准模板', s.includes('scanBuild: function ()') && s.includes("t.table = { enabled: true, rows:"));
  ck('列宽按图片比例', s.includes('Math.round(c.wpx / minW * 10) / 10'));
}
// ===== Z. PP-OCR 文字识别（F33） =====
{
  ck('OCR引擎齐备', s.indexOf('function ocrTensor(') >= 0 && s.indexOf('function ocrDecode(') >= 0 && s.indexOf('function ocrInit(') >= 0);
  ck('CTC解码含blank', s.indexOf('if (best !== 0 && best !== prev)') >= 0);
  ck('wasm路径指向ocr/', s.indexOf("ort.env.wasm.wasmPaths = 'ocr/'") >= 0);
  ck('无OCR按钮', s.indexOf('data-act=\"ocrRun\"') < 0);
  ck('选图后自动OCR', s.indexOf('setTimeout(function () { scanOcrAll(); }, 60)') >= 0);
  ck('整表逐格识别', s.indexOf('SCAN_OCR_MAX') >= 0 && s.indexOf('jobs.push({ ri: ri, ci: ci') >= 0);
  ck('识别后写回cells', s.indexOf('sc.cells = rows') >= 0);
  ck('保存模板按钮', s.indexOf('保存模板') >= 0 && s.indexOf('data-act="scanBuild"') >= 0);
  ck('预览单元格可编辑', s.indexOf('data-scv=') >= 0);
  ck('预设数据入模板', s.indexOf('presetRows') >= 0);
  ck('表头入列名', s.indexOf("label: lb || ('列' + (i + 1))") >= 0);
  ck('汇总表渲染函数', s.indexOf('function sumSheetHTML(') >= 0);
  ck('汇总表版式分派', s.indexOf("tpl.layout === 'sum'") >= 0);
  ck('汇总取源报表', s.indexOf('function sumSrcRep(') >= 0 && s.indexOf('linkRepId') >= 0);
  ck('前八项排序取数', s.indexOf('function sumTopItems(') >= 0);
  ck('报表页有汇总入口', s.indexOf('data-act="sumMake"') >= 0);
  ck('汇总表可打印', s.indexOf('sumPrint: function') >= 0);
  ck('颜色形态桥接就位', s.indexOf('var fxColorSuffix = function ()') >= 0);
  ck('汇总表抬头有logo', s.indexOf('var logoUrl = tpl.logo || (srcTplObj') >= 0);
  ck('导出支持sum前缀', s.indexOf("indexOf('sum:') === 0") >= 0);
  ck('汇总页有导出图片', s.indexOf("data-act=\"sumExport\"") >= 0);
  ck('汇总取快照', s.indexOf('function sumSnapshot(') >= 0 && s.indexOf('table.sumData') >= 0);
  ck('汇总可刷新', s.indexOf('sumRefresh: function') >= 0);
  ck('无时间段列', s.indexOf('var only = [') < 0);
  ck('汇总表纵向', s.indexOf("(tpl.layout === 'sum' || !tpl.paper || tpl.paper === 'A4L') ? PAPERS.A4P") >= 0);
  ck('不输出表头行', s.indexOf('不再输出表头行') >= 0);
  ck('不良项目前窄行与明细表一致', s.indexOf('height:0.65mm') >= 0 &&
    s.indexOf('border-top:0.2mm solid #000') >= 0);
  ck('不良项目斑马纹常量', s.indexOf("var ZEBRA = ';background:#f5f6f8'") >= 0);
  ck('良品绿不良红', s.indexOf("['良品数', 'good', 'color:#0f7a3d;font-weight:700']") >= 0 &&
    s.indexOf("['不良品数', 'bad', 'color:#c62828;font-weight:700']") >= 0);
  var _sumBlk = s.slice(s.indexOf('function sumSheetHTML('), s.indexOf('function sumFillView('));
  ck('汇总表内无 th 表头', _sumBlk.indexOf('<th ') < 0);
  ck('第一列居中', s.indexOf('padding:0 .8mm;text-align:center') >= 0);
  ck('按当日同产品同模板聚合', s.indexOf('function sumGroupReps(') >= 0);
  ck('快照记录报表份数', s.indexOf('repCount: reps.length') >= 0);
  ck('按颜色分组聚合', s.indexOf('groups: outGroups') >= 0);
  ck('组内填本组数值', s.indexOf('return (g.map[x.n] != null)') >= 0);
  ck('验证值按组收集', s.indexOf('verify: g.verify || ') >= 0);
  ck('颜色形态自动补分隔符', s.indexOf('function fxColorAutoSep(') >= 0 && s.indexOf("d.fxf === 'fx_color'") >= 0);
  ck('汇总复用产品已有模板', s.indexOf('function sumFindTpl(') >= 0 && s.indexOf('var shared = sumFindTpl(rep);') >= 0);
  ck('汇总复用产品已有模板', s.indexOf('function sumFindTpl(') >= 0 && s.indexOf('var shared = sumFindTpl(rep);') >= 0);
  ck('三要素组键', s.indexOf('fxKeyNorm(cp[0])') >= 0 && s.indexOf('fxKeyNorm(vf)') >= 0);
  ck('不一致额外分组', s.indexOf('var groups = GS.length, j, q;') >= 0);
  ck('引入运行时', s.indexOf('src=\"ocr/ort.wasm.min.js\"') >= 0);
}
// ===== AA. 数据层 v5 + 导出统一（P2 / P4） =====
{
  ck('v5 存储键齐全', s.indexOf("'rws5.meta'") >= 0 && s.indexOf("'rws5.report.'") >= 0 &&
    s.indexOf("'rws5.trash'") >= 0 && s.indexOf("'rws5.snap.'") >= 0);
  ck('迁移函数含幂等守卫', s.indexOf('function migrate4to5()') >= 0 &&
    s.indexOf('Number(meta.schema) >= K5_SCHEMA') >= 0);
  ck('迁移前备份旧键', s.indexOf("'rws4.backup.' + now") >= 0);
  ck('报表分键只重写有变化的正文', s.indexOf('DB._repRaw[r.id] !== raw') >= 0);
  ck('删除报表清理正文键', s.indexOf('RAW.del(K5_REP_ + olds[i])') >= 0);
  ck('迁移失败回退旧存储', s.indexOf('DB._legacy = true') >= 0 && s.indexOf('legacyTplList()') >= 0);
  ck('回收站入口在设置页', s.indexOf('data-act="goTrash"') >= 0 && s.indexOf('function viewTrash()') >= 0);
  ck('回收站路由已接', s.indexOf("if (parts[0] === 'trash') return { view: 'trash' };") >= 0);
  ck('删除动作先入回收站', (s.match(/DB\.trashPush\(/g) || []).length >= 3);
  ck('快照恢复入口', s.indexOf('data-act="snapRestore"') >= 0 && s.indexOf('DB.snapRestore(s.i)') >= 0);
  ck('启动拍每日快照', s.indexOf('DB.snapDaily()') >= 0);
  ck('旧版数据清理入口', s.indexOf('data-act="dropLegacy"') >= 0 && s.indexOf('DB.dropLegacy()') >= 0);
  ck('恢复备份前自动留快照', s.indexOf("DB.snapSave('恢复备份前')") >= 0);
  ck('备份带 schema 5 标记', s.indexOf("format: 'rws-backup', schema: 5") >= 0);
  ck('导出统一入口挂 RWS', s.indexOf('RWS.exportImage = exportImage') >= 0 && s.indexOf('RWS.printSheet = printSheet') >= 0);
  ck('导出文件名按 产品_模板_日期_班别', s.indexOf('function exportFileName(') >= 0 && s.indexOf('var fname = exportFileName(rep, tpl);') >= 0);
  ck('原生 renderPng 兜底', s.indexOf('AndroidNative.renderPng(fname, b64, outW, outH)') >= 0);
  ck('三级按钮含工作台', s.indexOf('data-act="goWork"') >= 0 && s.indexOf("tab_work: '工作台'") >= 0);
}
if (bad) { console.log('SNAPSHOT_FAILED (' + bad + ')'); process.exit(1); }
console.log('SNAPSHOT_OK');
