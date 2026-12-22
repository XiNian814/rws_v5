/* ===================== 顶栏 / 导航 ===================== */
function bar(title, acts, backHash) {
  return '<header class="ph no-print">' +
    '<div class="ph-lead">' +
    '<div><h1>' + esc(title) + '</h1></div></div>' +
    '<div class="ph-actions">' + (acts || '') + '</div></header>';
}
/* 旧版顶部切换条：移动端改由底部导航承担，保留空实现以兼容调用 */
function segBar() { return ''; }
/* 顶栏右上角「导出」按钮 */
function expBtnHTML() {
  return '<button class="btn sm" data-act="expNow" title="导出（图片 / PDF / CSV / JSON）">' +
    icon('export') + '导出</button>';
}
/* 唯一的导出入口：所有地方都弹这张面板 */
var expBadgeTimer = null;
function expBadgeShow(txt, kind) {
  var el = document.getElementById('expBadge');
  if (!el) {
    el = document.createElement('div');
    el.id = 'expBadge';
    document.body.appendChild(el);
  }
  el.className = 'exp-badge no-print on' + (kind ? ' ' + kind : '');
  var ico = kind === 'ok'
    ? '<svg viewBox="0 0 24 24"><path d="M4.5 12.5l5 5L19.5 7"/></svg>'
    : kind === 'err'
      ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 8v5"/><path d="M12 16.2v.2"/></svg>'
      : '<svg viewBox="0 0 24 24" class="spin"><path d="M12 3.5a8.5 8.5 0 1 1-8.5 8.5"/></svg>';
  el.innerHTML = '<i class="ico">' + ico + '</i><span>' + esc(txt || '正在后台导出…') + '</span>';
  clearTimeout(expBadgeTimer);
  if (kind === 'ok' || kind === 'err') {
    expBadgeTimer = setTimeout(function () { expBadgeHide(); }, kind === 'ok' ? 2200 : 3400);
  }
}
function expBadgeHide() {
  clearTimeout(expBadgeTimer);
  var el = document.getElementById('expBadge');
  if (el) el.classList.remove('on', 'ok', 'err');
}
function openExpSheet(rep) {
  if (!rep || !rep.id) { toast('请先打开一份报表', 'err'); return; }
  openSheet('导出报表', [
    ['导出 A4 图片（PNG）', 'expImg', rep.id, '', 'image'],
    ['打印 / 存为 PDF', 'print', rep.id, '', 'pdf'],
    ['导出 CSV（明细表）', 'expCsv', rep.id, '', 'table'],
    ['导出 JSON（备份）', 'expRep', rep.id, '', 'code']
  ], STATE.__actEl);
}
function tabbarHTML(cur, view) {
  return '<nav class="tabbar no-print">' +
    '<button class="tb-item' + (cur === 'work' ? ' on' : '') + '" data-act="goWork">' +
    icon('grid') + '<span>' + esc(T('tab_work')) + '</span></button>' +
    '<button class="tb-item' + (cur === 'rep' ? ' on' : '') + '" data-act="goReports">' +
    icon('file') + '<span>' + esc(T('tab_report')) + '</span></button>' +
    '<button class="tb-item' + (cur === 'set' ? ' on' : '') + '" data-act="goSettings">' +
    icon('gear') + '<span>' + esc(T('tab_settings')) + '</span></button>' +
    '</nav>';
}
function drawerHTML() {
  return '<div class="drawer no-print" id="pvDrawer">' +
    '<div class="dr-bar"><div class="dr-tt" id="pvTitle">预览</div>' +
    '<button class="btn sm" data-act="drPrint">' + icon('print') + '打印</button>' +
    '<button class="icon-btn" data-act="closePv" aria-label="关闭">' + icon('close') + '</button></div>' +
    '<div class="dr-body" id="pvBody"></div></div>';
}

