/* ===================== 预览刷新 ===================== */
var previewTimer = null;
function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(function () {
    refreshPreview();
    updateTotals();
  }, 90);
}
function refreshPreview() {
  var host = $('.paper-wrap .pv');
  if (!host || !STATE.tpl) return;
  var rep = (STATE.mode === 'design') ? null : STATE.rep;
  host.innerHTML = sheetHTML(STATE.tpl, rep);
  fitPreviews();
}
function updateTotals() {
  var box = $('#totalBox');
  if (!box || !STATE.tpl || !STATE.rep) return;
  var cols = (STATE.tpl.table && STATE.tpl.table.columns) || [];
  var rows = STATE.rep.rows || [];
  var parts = cols.filter(function (c) { return c.sum; }).map(function (c) {
    var s = rows.reduce(function (a, r) { return a + (parseFloat(r && r[c.id]) || 0); }, 0);
    return esc(c.label) + '：<b>' + num2(s) + '</b>';
  });
  box.innerHTML = '<span>明细 ' + rows.length + ' 行</span><span>' + (parts.join('　') || '—') + '</span>';
}

