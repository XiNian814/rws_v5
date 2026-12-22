/* ===================== 路由 ===================== */
function route() {
  var h = String(location.hash || '').replace(/^#\/?/, '');
  var parts = h.split('/');
  if (parts[0] === 'design' && parts[1]) return { view: 'design', id: parts[1] };
  if (parts[0] === 'fill' && parts[1]) return { view: 'fill', id: parts[1], rid: parts[2] || '' };
  if (parts[0] === 'view' && parts[1]) return { view: 'view', id: parts[1] };
  if (parts[0] === 'p' && parts[1]) return { view: 'product', id: parts[1] };
  if (parts[0] === 'pdims' && parts[1]) return { view: 'pdims', id: parts[1] };
  if (parts[0] === 'reports') return { view: 'reports' };
  if (parts[0] === 'settings') return { view: 'settings' };
  if (parts[0] === 'shift') return { view: 'shift' };
  if (parts[0] === 'lines') return { view: 'lines' };
  if (parts[0] === 'tpls') return { view: 'tpls' };
  if (parts[0] === 'help') return { view: 'help' };
  if (parts[0] === 'trash') return { view: 'trash' };
  if (parts[0] === 'products') return { view: 'work' };
  if (parts[0] === 'scan') return { view: 'scan', pid: parts[1] || '' };
  return { view: 'work' };
}

/* F23：返回逻辑同物料管理系统 —— 按当前页面推导父级，不依赖 history 栈 */
function backTarget() {
  var r = route();
  /* 模板统一在模板管理：设计 / 填写 / 图片建模板的上级都是模板管理 */
  if (r.view === 'design') return '#/tpls';
  if (r.view === 'fill') {
    if (r.rid) return '#/view/' + r.rid;
    return '#/tpls';
  }
  if (r.view === 'scan') return '#/tpls';
  if (r.view === 'view') return '#/reports';
  if (r.view === 'product') return '#/lines';
  if (r.view === 'pdims') return '#/p/' + r.id;
  if (r.view === 'help' || r.view === 'trash' || r.view === 'shift' || r.view === 'lines' || r.view === 'tpls') return '#/settings';
  return '';   /* 一级 tab 页（工作台 / 档案 / 设置）：交原生退到后台 */
}
/* 原生返回统一入口（物料管理系统同名约定）：true = 已在页面内处理，false = 交原生 */
window.__handleBack = function () {
  try {
    var pv = document.getElementById('pvDrawer');
    var sh = document.getElementById('asheet');
    var dlg = document.getElementById('dlg');
    if (pv && pv.classList.contains('on')) { if (ACTIONS.closePv) ACTIONS.closePv(); return true; }
    if (sh && sh.classList.contains('on')) { if (ACTIONS.closeSheet) ACTIONS.closeSheet(); return true; }
    if (dlg && dlg.classList.contains('on')) { if (ACTIONS.closeDlg) ACTIONS.closeDlg(); return true; }
    var t = backTarget();
    if (t && t !== location.hash) {
      if (location.hash !== t) location.hash = t;
      render();
      return true;
    }
  } catch (e) { }
  return false;
};
window.RWS_BACK = function () { return window.__handleBack() ? 'handled' : 'pass'; };
function render() {
  var r = route();
  var app = $('#app');
  var isList = (r.view === 'work' || r.view === 'templates' || r.view === 'reports' ||
    r.view === 'product' || r.view === 'settings' || r.view === 'help' || r.view === 'trash' ||
    r.view === 'shift' || r.view === 'lines' || r.view === 'tpls' || r.view === 'pdims');
  app.className = isList ? 'page-list' : 'page-action';
  try {
    if (r.view === 'design') app.innerHTML = viewDesign(r.id);
    else if (r.view === 'fill') app.innerHTML = viewFill(r.id, r.rid);
    else if (r.view === 'view') app.innerHTML = viewReport(r.id);
    else if (r.view === 'reports') { STATE.mode = 'list'; STATE.pid = ''; app.innerHTML = viewReports(); }
    else if (r.view === 'settings') { STATE.mode = 'list'; app.innerHTML = viewSettings(); }
    else if (r.view === 'shift') { STATE.mode = 'list'; app.innerHTML = viewShift(); }
    else if (r.view === 'lines') { STATE.mode = 'list'; app.innerHTML = viewLines(); }
    else if (r.view === 'tpls') { STATE.mode = 'list'; app.innerHTML = viewTpls(); }
    else if (r.view === 'help') { STATE.mode = 'list'; app.innerHTML = viewHelp(); }
    else if (r.view === 'trash') { STATE.mode = 'list'; app.innerHTML = viewTrash(); }
    else if (r.view === 'work' || r.view === 'products') { STATE.mode = 'list'; STATE.pid = ''; app.innerHTML = viewWork(); }
    else if (r.view === 'scan') { app.innerHTML = viewScan(r.pid); }
    else if (r.view === 'product') { STATE.mode = 'list'; STATE.pid = r.id; app.innerHTML = viewProduct(r.id); }
    else if (r.view === 'pdims') { STATE.mode = 'list'; STATE.pid = r.id; app.innerHTML = viewProductDims(r.id); }
    else { STATE.mode = 'list'; STATE.pid = ''; app.innerHTML = viewWork(); }
  } catch (e) {
    app.innerHTML = '<div class="wrap"><div class="empty">页面出错：' + esc(e.message) + '</div></div>';
  }
  var curTab = (r.view === 'reports') ? 'rep'
    : ((r.view === 'settings' || r.view === 'help' || r.view === 'trash' ||
      r.view === 'shift' || r.view === 'lines' || r.view === 'tpls') ? 'set' : 'work');
  app.innerHTML += drawerHTML() + (isList ? tabbarHTML(curTab, r.view) : '');
  window.scrollTo(0, 0);
  localizeDom(app);
  try { scanBind(); } catch (eS) { }
  setTimeout(function () { fitPreviews(); updateTotals(); }, 0);
  ensureVectorLogo();
}
window.addEventListener('hashchange', render);


/* P6-b：把渲染层依赖注入 core（esc/T/PAPERS/FONTS/exportTpl/logoFallback/fxEnsure/autoShift/fxProductName） */
RWS.fxConfigure({ PAPERS: PAPERS, FONTS: FONTS, esc: esc, T: T, exportTpl: exportTpl,
  logoFallback: logoFallback, fxEnsure: fxEnsure, autoShift: autoShift, fxProductName: fxProductName });
