/* ===================== 视图：使用帮助（F13） ===================== */
function viewHelp() {
  var ver = window.RWS_VER || '';
  var isF = !!window.IS_F22;
  return '<header class="ph no-print">' +
    '<div class="ph-lead">' +
    '<div><h1>使用帮助</h1><p class="ph-sub">说明书 · 备份恢复 · 版本信息</p></div></div></header>' +
    '<div class="wrap">' +
    '<div class="sec"><div class="sec-t">' + icon('file') + '三条主线</div>' +
    '<div class="sub-note">① <b>产品</b> → <b>模板</b> → <b>报表</b>：一个产品下挂多套模板，模板彼此独立。<br>' +
    '② 模板里先设抬头字段和表格列，再点「填写出表」。<br>' +
    '③ 生成的报表都在「报表档案」里，可打印，可导出 PDF / CSV / JSON / A4 图片。</div></div>' +
    '<div class="sec"><div class="sec-t">' + icon('save') + '备份与恢复</div>' +
    '<div class="sub-note"><b>备份</b>：设置页 →「数据」→ 备份全部，导出完整 JSON（产品 + 模板 + 报表），存到 Download/报表工坊/。<br>' +
    '<b>恢复</b>：新设备上设置页 →「数据」→ 恢复备份，选 JSON 即可；与现有内容相同的数据会自动跳过，重复恢复不会翻倍。<br>' +
    '<b>合并规则</b>：产品/模板按 id 合并（同 id 覆盖、新 id 追加），报表一律新建副本，不会冲掉已有档案。<br>' +
    '<b>自动快照 / 回收站</b>：每天首次打开自动存 3 份快照，设置页可恢复上一份；删除的模板 / 报表 / 产品线先进回收站，可再恢复。<br>' +
    '<b>结构校验</b>：备份文件带 app=rws、type=backup、version 字段；结构不符或版本高于本程序会被直接拒绝，避免写进半截数据。</div></div>' +
    '<div class="sec"><div class="sec-t">' + icon('gear') + '构建与交付（维护者）</div>' +
    '<div class="sub-note">源码在 <code>rws_v5/</code>（<code>src/</code> 分模块，<code>python3 tools/build_src.py</code> 生成单文件）。<br>' +
    '版本唯一来源是 <code>VERSION</code> 文件，versionCode = 主*10000 + 次*1000 + 修，只增不减。<br>' +
    '每次出通用 / F22 两个包，交付目录固定 8 个文件（6 APK + 更新说明 md/txt）。<br>' +
    '构建内置 7 道闸门：JS 语法、HTML 标签配对、core 单测、契约测试 18 条、版本锚点唯一、APK 内文件一致性、F22 资源隔离。</div></div>' +
    '<div class="sec"><div class="sec-t">' + icon('eye') + '版本信息</div>' +
    '<div class="sub-note">版本 <b>' + esc(ver) + '</b>' + (isF ? ' · F22 小屏版' : ' · 通用版') +
    '<br>导出分辨率：' + (isF ? '2.2x（省内存，小屏优先）' : '3.65x（A4 / 350dpi）') + '</div></div>' +
    '<div class="sp-8"></div></div>';
}
function viewSettings() {
  var c = shiftCfg();
  var sn = shiftNow();
  var th = themeMode(), lg = appLang();
  var snaps = DB.snapList();
  var snap0 = snaps.length ? snaps[0] : null;
  var nTrash = DB.trash().length;
  var opts = function (act, list, cur) {
    return '<div class="ap-opts">' + list.map(function (o) {
      return '<div class="' + (o[0] === cur ? 'on' : '') + '" data-act="' + act + '" data-v="' + o[0] + '">' +
        esc(o[1]) + '</div>';
    }).join('') + '</div>';
  };
  return '<header class="ph no-print">' +
    '<div><h1>' + esc(T('set_title')) + '</h1><p class="ph-sub ph-sub-blue">' + esc(T('set_sub')) + '</p></div>' +
    '</header>' +
    '<div class="wrap">' +
    '<div class="group-t">' + esc(T('g_appear')) + '</div>' +
    '<div class="ap-card"><div class="ap-title">' + icon('gear') + esc(T('ap_appear')) + '</div>' +
    opts('setTheme', [['system', T('m_system')], ['light', T('m_light')], ['dark', T('m_dark')]], th) +
    '</div>' +
    '<div class="group-t">' + esc(T('g_lang')) + '</div>' +
    '<div class="ap-card"><div class="ap-title">' + icon('file') + esc(T('ap_lang')) + '</div>' +
    opts('setLang', [['zh-Hans', '简体中文'], ['zh-Hant', '繁體中文']], lg) +
    '</div>' +
    '<div class="group-t">' + esc(T('g_shift')) + '<small>' + esc(T('auto_tip')) + '</small></div>' +
    '<div class="cellgrp">' +
    '<div class="cell" data-act="goShift">' +
    '<div class="cell-ic" style="background:rgba(13,148,136,.12);color:#0d9488">' + icon('clock') + '</div>' +
    '<div class="cell-tx"><div class="cell-t">' + esc(T('g_shift')) + '</div>' +
    '<div class="cell-sub">当前 ' + esc(sn.name) + ' · ' + esc(c.start) + '–' + esc(c.end) + ' · ' + esc(c.a) + ' / ' + esc(c.b) + '</div></div>' +
    '<span class="cell-arr">›</span></div>' +
    '</div>' +
    '<div class="group-t">' + esc(T('g_prod')) + '<small>名称 · 标识色 · 排序</small></div>' +
    '<div class="cellgrp">' +
    '<div class="cell" data-act="goLines">' +
    '<div class="cell-ic" style="background:rgba(37,99,235,.12);color:#2563eb">' + icon('grid') + '</div>' +
    '<div class="cell-tx"><div class="cell-t">' + esc(T('line_title')) + '</div>' +
    '<div class="cell-sub">共 ' + DB.products().length + ' 条 · 维度值 / 标识色 / 拖动排序</div></div>' +
    '<span class="cell-arr">›</span></div>' +
    '</div>' +
    '<div class="group-t">模板<small>全部模板统一在这里维护</small></div>' +
    '<div class="cellgrp">' +
    '<div class="cell" data-act="goTpls">' +
    '<div class="cell-ic" style="background:rgba(217,119,6,.12);color:#d97706">' + icon('file') + '</div>' +
    '<div class="cell-tx"><div class="cell-t">模板管理</div>' +
    '<div class="cell-sub">共 ' + DB.templates().length + ' 套 · 填写出表 / 设计 / 复制到其他产品 / 导出</div></div>' +
    '<span class="cell-arr">›</span></div>' +
    '</div>' +
    '<div class="group-t">数据<small>换设备 / 卸装前先备份</small></div>' +
    '<div class="cellgrp">' +
    '<div class="cell" data-act="allToFx">' +
    '<div class="cell-ic" style="background:rgba(124,58,237,.12);color:#7c3aed">' + icon('table') + '</div>' +
    '<div class="cell-tx"><div class="cell-t">全部模板设为报表版式</div>' +
    '<div class="cell-sub">一键切到 FX 阳极检包明细 · 共 ' + DB.templates().length + ' 个模板</div></div>' +
    '<span class="cell-arr">›</span></div>' +
    '<div class="cell" data-act="exportAll">' +
    '<div class="cell-ic" style="background:rgba(5,150,105,.12);color:#059669">' + icon('save') + '</div>' +
    '<div class="cell-t">备份全部</div>' +
    '<div class="cell-v">产品 · 模板 · 报表</div>' +
    '<span class="cell-arr">›</span></div>' +
    '<div class="cell" data-act="importTpl">' +
    '<div class="cell-ic" style="background:rgba(217,119,6,.12);color:#d97706">' + icon('up') + '</div>' +
    '<div class="cell-t">恢复备份</div>' +
    '<div class="cell-v">选 .json</div>' +
    '<span class="cell-arr">›</span></div>' +
    '<div class="cell" data-act="snapRestore">' +
    '<div class="cell-ic" style="background:rgba(13,148,136,.12);color:#0d9488">' + icon('refresh') + '</div>' +
    '<div class="cell-tx"><div class="cell-t">恢复上一份快照</div>' +
    '<div class="cell-sub">每天首次打开自动快照 3 份' + (snap0 ? ' · 最近 ' + fmtTime(snap0.at) : ' · 暂无') + '</div></div>' +
    '<span class="cell-arr">›</span></div>' +
    '<div class="cell" data-act="goTrash">' +
    '<div class="cell-ic" style="background:rgba(100,116,139,.12);color:var(--mut)">' + icon('trash') + '</div>' +
    '<div class="cell-t">回收站</div>' +
    '<div class="cell-v">' + nTrash + ' 条</div>' +
    '<span class="cell-arr">›</span></div>' +
    (DB.hasLegacy()
      ? '<div class="cell" data-act="dropLegacy">' +
        '<div class="cell-ic" style="background:rgba(220,38,38,.10);color:#dc2626">' + icon('trash') + '</div>' +
        '<div class="cell-tx"><div class="cell-t">清理旧版数据</div>' +
        '<div class="cell-sub">迁移前的旧版本地存储，确认稳定后可删</div></div>' +
        '<span class="cell-arr">›</span></div>'
      : '') +
    '<div class="cell-note">备份存到 Download/报表工坊/；恢复前先校验结构并自动留快照；删除进回收站（' + TRASH_MAX + ' 条 / ' + TRASH_DAYS + ' 天）</div>' +
    '</div>' +
    '<div class="group-t">帮助</div>' +
    '<div class="cellgrp">' +
    '<div class="cell" data-act="goHelp">' +
    '<div class="cell-ic" style="background:rgba(37,99,235,.12);color:#2563eb">' + icon('file') + '</div>' +
    '<div class="cell-t">使用帮助</div>' +
    '<div class="cell-v">v' + esc(window.RWS_VER || '') + '</div>' +
    '<span class="cell-arr">›</span></div>' +
    '<div class="cell-note">三条主线、备份恢复、构建交付都在这里</div>' +
    '</div>' +
    '</div>';
}
/* 班别设置（独立页，参照物料管理系统） */
function viewShift() {
  var c = shiftCfg();
  var sn = shiftNow();
  var sp = shiftSpans(c.start, c.end, c.a, c.b);
  var cellIn = function (ic, bg, color, label, type, key, val, extra) {
    return '<div class="cell">' +
      '<div class="cell-ic" style="background:' + bg + ';color:' + color + '">' + icon(ic) + '</div>' +
      '<div class="cell-t">' + esc(label) + '</div>' +
      '<input class="cell-in" type="' + type + '" data-sf="' + key + '" value="' + esc(val) + '"' + (extra || '') + '>' +
      '</div>';
  };
  return bar(T('g_shift'),
    '<button class="btn sm primary" data-act="saveShift">' + icon('save') + esc(T('save')) + '</button>', '#/settings') +
    '<div class="wrap">' +
    '<div class="sh-hero">' +
    '<div class="sh-top"><span class="sh-clock">' + esc(sn.clock) + '</span>' +
    '<span class="sh-tag">' + esc(T('cur_shift')) + '</span></div>' +
    '<div class="sh-name">' + esc(sn.name) + '</div>' +
    '<div class="sh-sub">' + (sn.nextName ? '距 ' + esc(sn.nextName) + ' 还有 ' + esc(sn.nextTxt) : '全天同一班别') + '</div>' +
    '</div>' +
    '<div class="sec-title mt">班次时间段<small>其余时间为 ' + esc(c.b) + '</small></div>' +
    '<div class="cellgrp">' +
    cellIn('up', 'rgba(13,148,136,.12)', '#0d9488', T('a_start'), 'time', 'start', c.start) +
    cellIn('down', 'rgba(13,148,136,.12)', '#0d9488', T('a_end'), 'time', 'end', c.end) +
    '<div class="cell">' +
    '<div class="cell-ic" style="background:rgba(124,58,237,.12);color:#7c3aed">' + icon('refresh') + '</div>' +
    '<div class="cell-t">班次 B 时间（自动）</div>' +
    '<div class="cell-v" id="shBseg">' + esc(sp.segB) + '</div>' +
    '</div>' +
    cellIn('edit', 'rgba(37,99,235,.12)', '#2563eb', T('a_name'), 'text', 'a', c.a, ' maxlength="8"') +
    cellIn('edit', 'rgba(124,58,237,.12)', '#7c3aed', T('b_name'), 'text', 'b', c.b, ' maxlength="8"') +
    '<div class="cell-note" id="shRule">当前规则：' + esc(sp.a) + '；' + esc(sp.b) + '</div>' +
    '</div>' +
    '<div class="sh-acts">' +
    '<button class="btn primary block" data-act="saveShift">' + icon('save') + '保存班别设置</button>' +
    '<button class="btn block" data-act="resetShift">' + icon('refresh') + '恢复默认（08:00–20:00 / 白班 / 夜班）</button>' +
    '</div>' +
    '<div class="sub-note">开始晚于结束表示跨天：A 班覆盖当晚与次日凌晨（如 20:00 → 次日 08:00）；' +
    '报表里的班别按 A / B 存储，改名称后历史报表自动显示新名称。当前判定按本机时间计算。</div>' +
    '<div class="sp-8"></div></div>';
}
/* 产品线管理（独立页，参照物料管理系统）：拖动排序 / 标识色 / 维护入口（不进工作台） */
function lineCardsHTML(list) {
  var prods = list || DB.products();
  var tpls = DB.templates();
  if (!prods.length) return '<div class="empty">还没有产品线<br>点右上角「新增」建第一个</div>';
  return prods.map(function (p, i) {
    var c = lineColor(p, i);
    var en = p.enums || {};
    var nt = tpls.filter(function (t) { return tplInProd(t, p.id); }).length;
    return '<div class="ln-card" data-act="lineMenu" data-id="' + p.id + '">' +
      '<div class="ln-no" style="background:' + c + '">' + (i + 1) + '</div>' +
      '<div class="ln-main">' +
      '<div class="ln-top">' +
      '<span class="ln-name" style="color:' + c + '">' + esc(p.name) + '</span>' +
      '<span class="pl-tag">模板 ' + nt + ' 套</span>' +
      '<button class="ln-drag" data-drag="1" data-idx="' + i + '" aria-label="拖动排序">' + icon('drag') + '</button>' +
      '</div>' +
      '<div class="pl-meta">' + icon('grid') + '<span>机型 ' + (en.model || []).length + ' · 状态 ' + (en.status || []).length + '</span></div>' +
      '<div class="pl-meta">' + icon('file') + '<span>颜色 ' + (en.color || []).length + ' 项 · 形态 ' + (en.form || []).length + ' 项</span></div>' +
      '</div></div>';
  }).join('');
}
function viewLines() {
  var prods = DB.products();
  return bar(T('line_title'),
    '<button class="btn sm primary" data-act="newLine">' + icon('plus') + esc(T('line_new')) + '</button>', '#/settings') +
    '<div class="wrap">' +
    '<div class="sec-title mt">产品列表<small>按住 ≡ 拖动排序</small></div>' +
    '<div id="lineBox">' + lineCardsHTML(prods) + '</div>' +
    '<div class="sub-note">点卡片可维护产品线：维度值（机型 / 状态 / 颜色 / 形态 / 仓库）、标识色、改名 / 编码 / 备注、复制、删除；拖动排序后工作台顺序同步更新。</div>' +
    '<div class="sp-8"></div></div>';
}
/* 回收站视图（设置 → 回收站） */
function viewTrash() {
  var list = DB.trash();
  var KL = { tpl: '模板', rep: '报表', prod: '产品线' };
  var html = list.map(function (e, i) {
    var it = e.item || {};
    var nm = it.name || it.tplName || ('编号 ' + (it.no || ''));
    return '<div class="rec">' +
      '<div class="rec-top"><span class="rec-no">' + esc(nm || '未命名') + '</span>' +
      '<span class="chip b">' + (KL[e.kind] || e.kind || '') + '</span></div>' +
      '<div class="rec-mid"><span class="rec-goods">删除于 ' + fmtTime(e.at) + '</span></div>' +
      '<div class="scroll-acts mt6">' +
      '<button class="btn sm primary" data-act="restoreTrash" data-id="' + i + '">' + icon('refresh') + '恢复</button>' +
      '<button class="btn sm danger" data-act="dropTrash" data-id="' + i + '">' + icon('trash') + '彻底删除</button>' +
      '</div></div>';
  }).join('');
  return bar('回收站',
    list.length ? '<button class="btn sm danger" data-act="clearTrash">' + icon('trash') + '清空</button>' : '',
    '#/settings') +
    '<div class="wrap">' +
    '<div class="sec-title mt">已删除<small>最多保留 ' + TRASH_MAX + ' 条 / ' + TRASH_DAYS + ' 天</small></div>' +
    (html || '<div class="empty">回收站是空的<br>删除的模板 / 报表 / 产品线会先放这里</div>') +
    '</div>';
}
/* 设置页里的产品线列表（参照物料管理系统产品线：名称 / 编码 / 备注 / 统计） */
function plCardsHTML() {
  var prods = DB.products(), tpls = DB.templates(), reps = DB.reports();
  var q = (STATE.pq || '').trim().toLowerCase();
  var rows = prods.filter(function (p) {
    if (!q) return true;
    return ((p.name || '') + ' ' + (p.code || '') + ' ' + (p.note || '')).toLowerCase().indexOf(q) >= 0;
  });
  var COLORS = ['#E39A2B', '#4B7BE5', '#3BA55D', '#7C5CE0', '#E0655B', '#12A5A5'];
  if (!rows.length) {
    return '<div class="pl-empty">' + (q ? '没有匹配的产品线' : '还没有产品线，点上面「新增产品线」建第一个') + '</div>';
  }
  var activeId = (prods[0] || {}).id;
  return rows.map(function (p) {
    var i = prods.indexOf(p);
    var c = COLORS[(i < 0 ? 0 : i) % COLORS.length];
    var nt = tpls.filter(function (t) { return tplInProd(t, p.id); }).length;
    var nr = reps.filter(function (r) { return (r.productId || '') === p.id; }).length;
    return '<div class="pl-card" data-act="openProduct" data-id="' + p.id + '">' +
      '<div class="pl-no" style="background:' + c + '">' + (i < 0 ? 1 : i + 1) + '</div>' +
      '<div class="pl-main">' +
        '<div class="pl-top">' +
          '<span class="pl-name" style="color:' + c + '">' + esc(p.name) + '</span>' +
          (p.id === activeId ? '<span class="pl-tag">使用中</span>' : '') +
          '<button class="pl-more" data-act="prodMenu" data-id="' + p.id + '" aria-label="更多">' + icon('dots') + '</button>' +
        '</div>' +
        '<div class="pl-meta">' + icon('grid') + '<span>' + esc(p.code || '未设编码') + ' · ' + esc(p.note || '无备注') + '</span></div>' +
        '<div class="pl-meta">' + icon('file') + '<span>模板 ' + nt + ' 套 · 报表 ' + nr + ' 份</span></div>' +
      '</div></div>';
  }).join('');
}
/* 工作台首屏：产品线（主入口）+ 最近报表 */
function recentRepsHTML(n) {
  var all = DB.reports().slice().sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  if (!all.length) return '';
  var list = all.slice(0, n || 3).map(function (r) {
    return '<div class="rec" data-act="openRep" data-id="' + r.id + '">' +
      '<div class="rec-top"><span class="rec-no">' + esc(r.tplName || '报表') + '</span>' +
      (prodNameOfRep(r) ? '<span class="chip b">' + esc(prodNameOfRep(r)) + '</span>' : '') + '</div>' +
      '<div class="rec-mid"><span class="rec-goods">编号 ' + esc(r.no || '—') + ' · ' + esc(r.date || '') + '</span>' +
      '<span class="rec-qty">' + (r.rows || []).length + '<small>行</small></span></div>' +
      '<div class="rec-bot"><span>' + fmtTime(r.createdAt) + '</span></div></div>';
  }).join('');
  return '<div class="sec-title mt">最近报表<small>共 ' + all.length + ' 份 · 全部在「' + esc(T('tab_report')) + '」</small></div>' + list;
}
function viewWork() {
  var reps = DB.reports();
  var nr = reps.length;
  var td = today();
  var todayN = reps.filter(function (r) { return (r.date || '') === td; }).length;
  var sn = '';
  try { sn = shiftNow().name || ''; } catch (e) { sn = ''; }
  return '<header class="ph no-print">' +
    '<div><h1>' + esc(T('tab_work')) + '</h1><p class="ph-sub ph-sub-blue">' + td +
    ' · 报表 ' + nr + ' 份</p></div>' +
    '<div class="ph-actions">' +
    '<button class="icon-btn" data-act="newReport" aria-label="新建报表">' + icon('plus') + '</button>' +
    '</div></header>' +
    '<div class="wrap">' +
    '<div class="hero">' +
    '<div class="hero-top"><b>' + esc(sn || '今日') + '</b><span>' + td + '</span></div>' +
    '<div class="hero-num">' +
    '<div><b>' + todayN + '</b><span>今日报表</span></div>' +
    '<div><b>' + DB.templates().length + '</b><span>模板</span></div>' +
    '<div><b>' + DB.products().length + '</b><span>产品</span></div>' +
    '</div></div>' +
    '<div class="quick">' +
    '<button class="qk" data-act="newReport"><span class="qk-ic">' + icon('plus') + '</span><span>新建报表</span></button>' +
    '<button class="qk" data-act="goTpls"><span class="qk-ic g">' + icon('file') + '</span><span>模板管理</span></button>' +
    '<button class="qk" data-act="goLines"><span class="qk-ic o">' + icon('grid') + '</span><span>产品线</span></button>' +
    '</div>' +
    (nr ? recentRepsHTML(3)
      : '<div class="empty">还没有报表<br>点上方「新建报表」选模板开始填写</div>') +
    '<div class="sp-8"></div></div>';
}
/* 模板管理（独立页：跨产品统一维护全部模板） */
function viewTpls() {
  var tpls = DB.templates().slice().sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
  var list = tpls.map(function (t) {
    var nf = (t.fields || []).length;
    var nc = (t.table && t.table.columns) ? t.table.columns.length : 0;
    var p = PAPERS[t.paper] || PAPERS.A4L;
    var pids = tplProdIds(t).filter(function (id) { return !!DB.getProduct(id); });
    var chips = pids.length
      ? pids.map(function (id) {
          var pp = DB.getProduct(id) || {};
          return '<span class="chip' + (prodTplCfg(id, t.id) ? ' b' : '') + '">' + esc(pp.name || '未命名产品线') + '</span>';
        }).join(' ')
      : '<span class="chip">未关联产品</span>';
    return '<div class="rec">' +
      '<div class="rec-top"><span class="rec-no">' + esc(t.name) + '</span>' +
      '<span class="chip b">' + esc(p.name) + '</span></div>' +
      '<div class="rec-mid"><span class="rec-goods">' + esc(t.desc || '未填写说明') + '</span>' +
      '<span class="rec-qty">' + nc + '<small>列</small></span></div>' +
      '<div class="rec-bot">' + chips +
      '<span>·</span><span>抬头 ' + nf + ' 项</span><span>·</span><span>' + fmtTime(t.updatedAt) + '</span>' +
      '<span class="grow"></span>' +
      '<button class="more" data-act="tplMenu" data-id="' + t.id + '" aria-label="更多">' + icon('dots') + '</button>' +
      '</div>' +
      '<div class="scroll-acts mt6">' +
      '<button class="btn primary col2" data-act="fill" data-id="' + t.id + '">' + icon('edit') + '填写出表</button>' +
      '<button class="btn sm" data-act="design" data-id="' + t.id + '">' + icon('table') + '设计</button>' +
      '<button class="btn sm" data-act="dup" data-id="' + t.id + '">' + icon('copy') + '复制</button>' +
      '<button class="btn sm" data-act="expTpl" data-id="' + t.id + '">' + icon('down') + '导出</button>' +
      '<button class="btn sm danger" data-act="delTpl" data-id="' + t.id + '">' + icon('trash') + '删除</button>' +
      '</div></div>';
  }).join('');
  return bar('模板管理',
    '<button class="btn sm" data-act="scanGo" data-pid="">' + icon('image') + '图片建模板</button>' +
    '<button class="btn sm primary" data-act="newTpl">' + icon('plus') + '新建</button>', '#/settings') +
    '<div class="wrap">' +
    '<div class="sec-title mt">全部模板<small>共 ' + tpls.length + ' 套 · 按更新时间</small></div>' +
    '<div>' + (list || '<div class="empty">还没有模板<br>点右上角「新建」建一个</div>') + '</div>' +
    '<div class="sub-note">模板统一在这里维护，默认不归属产品；点卡片右上「⋯」→「关联产品」可关联一个或多个产品。' +
    '关联后进入产品页 →「模板维度」里配置该模板在此产品下的时间 / 项目维度。</div>' +
    '<div class="sp-8"></div></div>';
}
/* 产品页：只保留产品信息与该产品报表；模板统一在「模板管理」，这里不再放模板列表和新建模板 */
function viewProduct(pid) {
  var prod = pid ? DB.getProduct(pid) : null;
  if (!prod) return '<div class="wrap"><div class="empty">产品不存在<br><br><a href="#/lines">返回产品线管理</a></div></div>';
  var reps = DB.reports().filter(function (r) { return (r.productId || '') === pid; })
    .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  var list = reps.map(function (r) {
    return '<div class="rec" data-act="openRep" data-id="' + r.id + '">' +
      '<div class="rec-top"><span class="rec-no">' + esc(r.no || '未编号') + '</span>' +
      '<span class="chip">' + esc(r.tplName || '') + '</span></div>' +
      '<div class="rec-mid"><span class="rec-goods">' + esc(r.tplName || '') + '</span></div>' +
      '<div class="rec-bot"><span>' + esc(r.date || '') + '</span><span>·</span><span>' + fmtTime(r.updatedAt || r.createdAt) + '</span></div>' +
      '</div>';
  }).join('');
  var nt = prodTpls(pid).length;
  return bar(prod.name, '', '#/lines') +
    '<div class="wrap">' +
    '<div class="hero"><div class="hero-top"><b>' + esc(prod.name) + '</b>' +
    '<span>' + (prod.code ? esc(prod.code) : fmtTime(prod.updatedAt)) + '</span></div>' +
    '<div class="hero-num">' +
    '<div><b>' + nt + '</b><span>关联模板</span></div>' +
    '<div><b>' + reps.length + '</b><span>报表</span></div>' +
    '</div>' +
    (prod.note ? '<div style="margin-top:12px;font-size:12px;opacity:.8;line-height:1.6">' + esc(prod.note) + '</div>' : '') +
    '</div>' +
    '<div class="sec-title mt">模板维度<small>关联模板 ' + nt + ' 套</small></div>' +
    '<button class="btn soft block" data-act="goPdims" data-id="' + esc(pid) + '">' + icon('clock') + '模板维度（时间 / 项目）</button>' +
    '<div class="sec-title mt">本产品报表<small>共 ' + reps.length + ' 份</small></div>' +
    '<div>' + (list || '<div class="empty">这个产品还没有报表<br>到 设置 → 模板管理 选模板填写出表</div>') + '</div>' +
    '<div class="sub-note">模板统一在「设置 → 模板管理」维护；本产品关联哪些模板、模板在本产品下的时间 / 项目维度，点上方「模板维度」进入单独页面配置。</div>' +
    '<div class="sp-8"></div></div>';
}
/* 模板维度页（单独页面）：某产品 × 各关联模板 的时间 / 项目维度 */
function viewProductDims(pid) {
  var prod = pid ? DB.getProduct(pid) : null;
  if (!prod) return '<div class="wrap"><div class="empty">产品不存在<br><br><a href="#/lines">返回产品线管理</a></div></div>';
  var tpls = prodTpls(pid);
  var list = tpls.map(function (t) {
    var cf = (prod.tplCfg && prod.tplCfg[t.id]) || null;
    var tc = (cf && cf.fxTime) || null;
    var items = (cf && typeof cf.fxItems === 'string' && cf.fxItems.trim()) ? cf.fxItems : '';
    return '<div class="rec">' +
      '<div class="rec-top"><span class="rec-no">' + esc(t.name || '未命名模板') + '</span>' +
      '<span class="chip' + (cf ? ' b' : '') + '">' + (cf ? '已配置' : '未配置') + '</span></div>' +
      '<div class="rec-mid"><span class="rec-goods">' +
      (tc ? ('时间：首个时段 ' + esc(tc.start || '08:10') + ' · 每段 ' + (Number(tc.dur) || 120) + ' 分钟 · 夜班偏移 ' +
        (tc.shift == null ? 12 : Number(tc.shift)) + ' 小时 · 时段 ' + (Number(tc.slots) || FX_SLOTS) + ' 段')
        : '时间：未配置（用模板默认）') + '</span></div>' +
      '<div class="rec-bot"><span>' + (items ? ('项目：' + esc(items)) : '项目：未配置（用模板默认）') + '</span></div>' +
      '<div class="scroll-acts mt6">' +
      '<button class="btn primary col2" data-act="lineTplDim" data-id="' + esc(pid + '|' + t.id) + '">' + icon('clock') + '配置时间 / 项目维度</button>' +
      '</div></div>';
  }).join('');
  return bar('模板维度', '', '#/p/' + pid) +
    '<div class="wrap">' +
    '<div class="sec-title mt">' + esc(prod.name) + '<small>关联模板 ' + tpls.length + ' 套</small></div>' +
    '<div>' + (list || '<div class="empty">这个产品还没有关联模板<br>到 设置 → 模板管理 → 卡片「⋯」→「关联产品」里关联</div>') + '</div>' +
    '<div class="sub-note">这里的配置只作用于「' + esc(prod.name) + '」；填写该产品的报表时，时间段与不良项目按此配置生成。</div>' +
    '<div class="sp-8"></div></div>';
}

