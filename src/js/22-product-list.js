/* ===================== 视图：模板库 ===================== */
/* ============ 产品 / 报表维护：搜索·筛选·列表·弹层 ============ */
function prodMatch(p) {
  var q = (STATE.pq || '').trim().toLowerCase();
  if (!q) return true;
  return ((p.name || '') + ' ' + (p.code || '') + ' ' + (p.note || '')).toLowerCase().indexOf(q) >= 0;
}
function prodChipsHTML() {
  var items = [['all', '全部'], ['has', '有模板'], ['none', '空产品']];
  return '<div class="chiprow">' + items.map(function (it) {
    return '<button class="chip' + (STATE.pf === it[0] ? ' on' : '') + '" data-act="setPf" data-v="' + it[0] + '">' + it[1] + '</button>';
  }).join('') + '</div>';
}
function prodListHTML() {
  var tpls = DB.templates(), reps = DB.reports();
  var cnt = {}, rcnt = {};
  tpls.forEach(function (t) { tplProdIds(t).forEach(function (pid) { if (pid) cnt[pid] = (cnt[pid] || 0) + 1; }); });
  reps.forEach(function (r) {
    var k = r.productId || tplSoleProd(DB.getTpl(r.tplId)) || '';
    rcnt[k] = (rcnt[k] || 0) + 1;
  });
  var all = DB.products().slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  var list = all.filter(function (p) {
    if (!prodMatch(p)) return false;
    var n = cnt[p.id] || 0;
    if (STATE.pf === 'has' && !n) return false;
    if (STATE.pf === 'none' && n) return false;
    return true;
  });
  var html = list.map(function (p) {
    var n = cnt[p.id] || 0, rn = rcnt[p.id] || 0;
    return '<div class="rec" data-act="openProduct" data-id="' + p.id + '">' +
      '<div class="rec-top"><span class="rec-no">' + esc(p.name) + '</span>' +
      (p.code ? '<span class="chip b">' + esc(p.code) + '</span>' : '') + '</div>' +
      '<div class="rec-mid"><span class="rec-goods">' + esc(p.note || '无备注') + '</span>' +
      '<span class="rec-qty">' + n + '<small>模板</small></span></div>' +
      '<div class="rec-bot"><span>' + fmtTime(p.updatedAt) + '</span><span>·</span>' +
      '<span>报表 ' + rn + '</span><span class="grow"></span>' +
      '<button class="more" data-act="prodMenu" data-id="' + p.id + '" aria-label="更多">' + icon('dots') + '</button>' +
      '</div></div>';
  }).join('');
  var loose = cnt[''] || 0;
  if (loose) {
    html += '<div class="rec" data-act="openProduct" data-id="__none__">' +
      '<div class="rec-top"><span class="rec-no">未分类</span><span class="chip">历史</span></div>' +
      '<div class="rec-mid"><span class="rec-goods">早期创建、未归属产品的模板</span>' +
      '<span class="rec-qty">' + loose + '<small>模板</small></span></div>' +
      '<div class="rec-bot"><span>点此查看并归入产品</span></div></div>';
  }
  if (!html) {
    html = '<div class="empty">' + (STATE.pq || STATE.pf !== 'all'
      ? '没有匹配的产品<br>换个关键词或筛选条件试试'
      : '还没有产品 · 点右下角「＋」新建第一个') + '</div>';
  }
  return prodChipsHTML() + html;
}
function repMatch(r) {
  var q = (STATE.rq || '').trim().toLowerCase();
  if (!q) return true;
  return ((r.tplName || '') + ' ' + prodNameOfRep(r) + ' ' + (r.no || '') + ' ' + (r.date || '')).toLowerCase().indexOf(q) >= 0;
}
function repChipsHTML() {
  var ym = today().slice(0, 7);
  var items = [['all', '全部'], ['month', '本月'], ['today', '今天']];
  var prods = DB.products();
  var html = '<div class="chiprow">' + items.map(function (it) {
    return '<button class="chip' + (STATE.rf === it[0] ? ' on' : '') + '" data-act="setRf" data-v="' + it[0] + '">' + it[1] + '</button>';
  }).join('') + prods.map(function (p) {
    var v = 'p:' + p.id;
    return '<button class="chip' + (STATE.rf === v ? ' on' : '') + '" data-act="setRf" data-v="' + v + '">' + esc(p.name) + '</button>';
  }).join('') + '</div>';
  return html;
}
function repListHTML() {
  var rf = STATE.rf || 'all';
  var ym = today().slice(0, 7), td = today();
  var reps = DB.reports().slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  var list = reps.filter(function (r) {
    if (!repMatch(r)) return false;
    if (rf === 'month' && String(r.date || '').slice(0, 7) !== ym) return false;
    if (rf === 'today' && r.date !== td) return false;
    if (rf.indexOf('p:') === 0 && (r.productId || '') !== rf.slice(2)) return false;
    return true;
  });
  var html = list.map(function (r) {
    var rows = (r.rows || []).length;
    return '<div class="rec" data-act="openRep" data-id="' + r.id + '">' +
      '<div class="rec-top"><span class="rec-no">' + esc(r.tplName || '报表') + '</span>' +
      (prodNameOfRep(r) ? '<span class="chip b">' + esc(prodNameOfRep(r)) + '</span>' : '') + '</div>' +
      '<div class="rec-mid"><span class="rec-goods">编号 ' + esc(r.no || '—') + ' · ' + esc(r.date || '') + '</span>' +
      '<span class="rec-qty">' + rows + '<small>行</small></span></div>' +
      '<div class="rec-bot"><span>' + fmtTime(r.createdAt) + '</span><span class="grow"></span>' +
      '<button class="more" data-act="repMenu" data-id="' + r.id + '" aria-label="更多">' + icon('dots') + '</button>' +
      '</div></div>';
  }).join('');
  if (!html) {
    html = '<div class="empty">' + (STATE.rq || rf !== 'all'
      ? '没有匹配的报表<br>换个关键词或筛选条件试试'
      : '还没有生成过报表 · 去「产品」里点模板的「填写出表」') + '</div>';
  }
  return repChipsHTML() + html;
}
function refreshList() {
  var box = $('#listBox');
  if (!box) return;
  var kind = box.dataset.kind;
  var isRep = kind === 'rep';
  box.innerHTML = isRep ? repListHTML() : (kind === 'plist' ? plCardsHTML() : prodListHTML());
  var cl = $('#btnClear');
  if (cl) {
    if (isRep ? STATE.rq : STATE.pq) cl.removeAttribute('hidden');
    else cl.setAttribute('hidden', '');
  }
}
function openSheet(title, acts, anchorEl) {
  var box = $('#asheet');
  if (!box) return;
  box.classList.remove('pop');
  box.innerHTML = '<div class="asheet-mask" data-act="closeSheet"></div><div class="asheet">' +
    '<div class="asheet-tt">' + esc(title) + '</div>' +
    acts.map(function (a) {
      return '<button class="asheet-item' + (a[3] ? ' ' + a[3] : '') + '" data-act="' + a[1] + '" data-id="' + (a[2] || '') + '">' +
        icon(a[4] || 'dots') + a[0] + '</button>';
    }).join('') +
    '<button class="asheet-item cancel" data-act="closeSheet">取消</button></div>';
  box.classList.add('on');
  var pop = box.querySelector('.asheet');
  if (anchorEl && anchorEl.getBoundingClientRect && pop) {
    box.classList.add('pop');
    var r = anchorEl.getBoundingClientRect();
    var W = window.innerWidth, H = window.innerHeight;
    var w = pop.offsetWidth || 200, h = pop.offsetHeight || 220;
    var left = Math.max(8, Math.min(r.right - w, W - w - 8));
    var top;
    if (r.bottom + 8 + h > H - 8 && r.top - 8 - h > 8) top = r.top - 8 - h;
    else top = Math.min(r.bottom + 8, H - h - 8);
    pop.style.left = left + 'px';
    pop.style.right = 'auto';
    pop.style.top = Math.max(8, top) + 'px';
    pop.style.bottom = 'auto';
  }
}

