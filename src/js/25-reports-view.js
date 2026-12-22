/* ===================== 视图：报表档案 ===================== */
function viewReports() {
  var reps = DB.reports();
  return '<header class="ph no-print">' +
    '<div><h1>报表档案</h1><p class="ph-sub ph-sub-blue">' + today() + ' · 共 ' + reps.length + ' 份 · 历史填报档案</p></div>' +
    '<div class="ph-actions">' +
    '<button class="icon-btn" data-act="newReport" aria-label="新建报表">' + icon('plus') + '</button>' +
    '</div></header>' +
    '<div class="wrap">' +
    '<div class="sec-title">全部报表<small>按生成时间倒序</small></div>' +
    '<div class="searchbar"><input class="inp" data-q="r" placeholder="搜索报表名称 / 产品 / 编号 / 日期"' +
    ' value="' + esc(STATE.rq) + '">' +
    '<button class="btn sm soft" id="btnClear" data-act="clearQ"' + (STATE.rq ? '' : ' hidden') + '>清空</button></div>' +
    '<div id="listBox" data-kind="rep">' + repListHTML() + '</div>' +
    '</div>';
}
