/* ===================== 视图：报表查看 ===================== */
function viewReport(id) {
  var rep = DB.getRep(id);
  if (!rep) return '<div class="wrap"><div class="empty">报表不存在<br><br><a href="#/reports">返回档案</a></div></div>';
  var tpl = rep.snapshot || DB.getTpl(rep.tplId) || seedTemplates()[0];
  STATE.mode = 'view'; STATE.tpl = tpl; STATE.rep = rep;
  var vExpBtn = '<button class="btn sm" data-act="expPanel" data-id="' + rep.id +
    '" title="导出（图片 / PDF / CSV / JSON）">' + icon('export') + '导出</button>';
  var vSumBtn = '<button class="btn sm" data-act="sumMake" data-id="' + rep.id +
    '" title="按这份报表生成前八项品质明细汇总表">' + icon('table') + '汇总</button>';
  return bar(tpl.title || rep.tplName || '报表', '', '#/reports') +
    '<div class="wrap">' +
    '<div class="rep-acts no-print">' + vSumBtn + vExpBtn + '</div>' +
    '<div class="card"><div class="meta" style="margin:0">' +
    '<span class="chip b">' + esc(rep.tplName || '') + '</span>' +
    (prodNameOfRep(rep) ? '<span class="chip">产品 ' + esc(prodNameOfRep(rep)) + '</span>' : '') +
    '<span class="chip">编号 ' + esc(rep.no || '—') + '</span>' +
    '<span class="chip">日期 ' + esc(rep.date || '—') + '</span>' +
    '<span class="chip">' + fmtTime(rep.createdAt) + '</span>' +
    '</div></div>' +
    '<div class="mt">' + previewBlock(tpl, rep) + '</div>' +
    '</div>' +
    '<div class="view-acts no-print">' +
    '<button class="btn" data-act="editRep" data-id="' + rep.id + '">' + icon('edit') + '修改</button>' +
    '<button class="btn danger" data-act="delRep" data-id="' + rep.id + '">' + icon('trash') + '删除</button>' +
    '</div>';
}
