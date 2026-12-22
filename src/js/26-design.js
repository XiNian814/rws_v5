/* ===================== 视图：设计器 ===================== */
function viewDesign(id) {
  var tpl = DB.getTpl(id);
  if (!tpl) return '<div class="wrap"><div class="empty">模板不存在<br><br><a href="#/lines">返回产品线管理</a></div></div>';
  if (STATE.id !== id) { STATE.id = id; STATE.tab = 'basic'; }
  STATE.tpl = tpl; STATE.rep = null; STATE.mode = 'design';
  var tabs = [['basic', '基本'], ['fields', '抬头'], ['dim', '维度'], ['table', '明细'], ['footer', '页脚']];
  var tabsHtml = tabs.map(function (t) {
    return '<button class="' + (STATE.tab === t[0] ? 'on' : '') + '" data-act="tab" data-i="' + t[0] + '">' + t[1] + '</button>';
  }).join('');
  return bar('设计 · ' + tpl.name,
    '<button class="btn sm primary" data-act="fill" data-id="' + tpl.id + '">' + icon('edit') + '填写</button>') +
    '<div class="wrap">' +
    '<div class="subbar no-print"><div class="tabs">' + tabsHtml + '</div></div>' +
    '<div class="design">' +
    '<div class="paper-col' + pvFoldCls() + '"><div class="sec-title"><span>实时预览</span>' +
    '<button class="pv-tg" data-act="pvFold">' + pvFoldTxt() + '</button></div>' +
    '<div class="pv-clip" data-act="openPv">' + previewBlock(tpl, null) + '</div></div>' +
    '<div class="editor no-print">' + tabBody(tpl, STATE.tab) + '</div></div>' +
    '</div>' +
    '<button class="fab-eye no-print" data-act="openPv" aria-label="预览成表">' + icon('eye') + '</button>';
}
function opt(list, cur) {
  return list.map(function (o) {
    return '<option value="' + o[0] + '"' + (String(cur) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
  }).join('');
}

function tabBody(tpl, tab) {
  if (tab === 'fields') return tabFields(tpl);
  if (tab === 'dim') return tabDim(tpl);
  if (tab === 'table') return tabTable(tpl);
  if (tab === 'footer') return tabFooter(tpl);
  return tabBasic(tpl);
}

function tabBasic(tpl) {
  var papers = Object.keys(PAPERS).map(function (k) { return [k, PAPERS[k].name + '（' + PAPERS[k].w + '×' + PAPERS[k].h + 'mm）']; });
  var fonts = Object.keys(FONTS).map(function (k) { return [k, FONT_NAMES[k]]; });
  return '<div class="card"><div class="sec-title">基本信息</div>' +
    '<div class="fr"><label>模板名称</label><input class="inp" data-bind="name" value="' + esc(tpl.name) + '"></div>' +
    '<div class="fr mt6"><label>模板说明</label><input class="inp" data-bind="desc" value="' + esc(tpl.desc || '') + '" placeholder="一句话说明用途"></div>' +
    '<div class="grid2 mt6">' +
    '<div class="fr"><label>纸张</label><select class="inp" data-bind="paper">' + opt(papers, tpl.paper) + '</select></div>' +
    '<div class="fr"><label>页边距 mm</label><input class="inp" type="number" min="5" max="30" data-bind="margin" data-num="1" value="' + tpl.margin + '"></div>' +
    '</div>' +
    '<div class="fr mt6"><label>报表版式</label><select class="inp" data-bind="layout">' +
    opt([['std', '标准表格（自定义列）'], ['qc', '品质明细表 QPO1004-08（专用版式）'], ['fx', 'FX阳极检包品质明细（报表版式）']], tpl.layout || 'std') + '</select></div>' +
    '<div class="fr mt6"><label>报表标题</label><input class="inp" data-bind="title" value="' + esc(tpl.title) + '"></div>' +
    '<div class="fr mt6"><label>副标题（可留空）</label><input class="inp" data-bind="subtitle" value="' + esc(tpl.subtitle || '') + '"></div>' +
    '<div class="grid2 mt6">' +
    '<div class="fr"><label>编号前缀</label><input class="inp" data-bind="noLabel" value="' + esc(tpl.noLabel || '') + '"></div>' +
    '<div class="fr"><label>编号默认值</label><input class="inp" data-bind="noValue" value="' + esc(tpl.noValue || '') + '"></div>' +
    '</div>' +
    '<label class="chk mt6"><input type="checkbox" data-bind="showNo"' + (tpl.showNo ? ' checked' : '') + '> 显示右上角编号</label>' +
    '<div class="sec-title mt">排版</div>' +
    '<div class="grid2">' +
    '<div class="fr"><label>字体</label><select class="inp" data-bind="font">' + opt(fonts, tpl.font) + '</select></div>' +
    '<div class="fr"><label>正文字号 px</label><input class="inp" type="number" min="9" max="20" data-bind="fontSize" data-num="1" value="' + tpl.fontSize + '"></div>' +
    '</div>' +
    '<div class="grid3 mt6">' +
    '<div class="fr"><label>标题字号</label><input class="inp" type="number" min="14" max="52" data-bind="titleSize" data-num="1" value="' + tpl.titleSize + '"></div>' +
    '<div class="fr"><label>标题字距</label><input class="inp" type="number" min="0" max="30" data-bind="titleLetter" data-num="1" value="' + tpl.titleLetter + '"></div>' +
    '<div class="fr"><label>编号颜色</label><input class="inp" type="color" data-bind="accent" value="' + esc(tpl.accent || '#c00000') + '" style="padding:4px;height:40px"></div>' +
    '</div>' +
    '<div class="row mt"><button class="btn sm" data-act="pickLogo">' + (tpl.logo ? '更换 Logo' : '上传 Logo') + '</button>' +
    '<button class="btn sm" data-act="revLogo">重绘为矢量</button>' +
    (tpl.logo ? '<button class="btn sm danger" data-act="clearLogo">移除 Logo</button>' : '') + '</div>' +
    '</div>';
}

function tabFields(tpl) {
  var list = (tpl.fields || []).map(function (f, i) {
    var types = FTYPES.map(function (t) { return [t[0], t[1]]; });
    return '<div class="item"><div class="hd"><div class="idx">' + (i + 1) + '</div>' +
      '<div class="nm">' + esc(f.label || '未命名') + '</div>' +
      '<button class="btn sm" data-act="upField" data-i="' + i + '">↑</button>' +
      '<button class="btn sm" data-act="downField" data-i="' + i + '">↓</button>' +
      '<button class="btn sm danger" data-act="delField" data-i="' + i + '">删</button></div>' +
      '<div class="mini">' +
      '<div class="fr"><label>标签</label><input class="inp" data-fld="' + i + '" data-prop="label" value="' + esc(f.label) + '"></div>' +
      '<div class="fr"><label>类型</label><select class="inp" data-fld="' + i + '" data-prop="type">' + opt(types, f.type) + '</select></div>' +
      '</div>' +
      '<div class="mini two mt6">' +
      '<div class="fr"><label>宽度 1-12</label><input class="inp" type="number" min="1" max="12" data-fld="' + i + '" data-prop="width" data-num="1" value="' + f.width + '"></div>' +
      '<label class="chk"><input type="checkbox" data-fld="' + i + '" data-prop="required"' + (f.required ? ' checked' : '') + '> 必填</label>' +
      '</div>' +
      (f.type === 'select' ? '<div class="fr mt6"><label>选项（逗号分隔）</label><input class="inp" data-fld="' + i + '" data-prop="options" value="' + esc(f.options || '') + '" placeholder="甲，乙，丙"></div>' : '') +
      '</div>';
  }).join('');
  return '<div class="card"><div class="sec-title">抬头字段（表格上方的信息栏）</div>' +
    (list || '<div class="empty" style="padding:24px">暂未添加字段</div>') +
    '<button class="btn soft mt" data-act="addField" style="width:100%;justify-content:center">＋ 添加字段</button>' +
    '<p style="font-size:12.5px;color:var(--sub);margin:10px 0 0;line-height:1.7">宽度合计 12 为一行排满；例如 6+6 两列、4+4+4 三列。</p>' +
    '</div>';
}

function tabDim(tpl) {
  var d = tpl.dim || { enabled: false, dims: [], metrics: [] };
  var on = !!d.enabled;
  var dims = d.dims || [];
  var mets = d.metrics || [];
  var chips = DIMS.filter(function (x) { return x.k !== 'date' || true; }).map(function (x) {
    var sel = dims.indexOf(x.k) >= 0;
    return '<button class="chip' + (sel ? ' on' : '') + '" data-act="dimToggle" data-v="' + x.k + '">' + x.name + '</button>';
  }).join('');
  var metHtml = mets.map(function (m, i) {
    return '<div class="mini two mt6">' +
      '<input class="inp" data-dim="metricLabel" data-i="' + i + '" value="' + esc(m.label || '') + '" placeholder="指标名称，如 数量">' +
      '<button class="btn sm danger" data-act="dimDelMetric" data-i="' + i + '">' + icon('trash') + '删除</button>' +
      '</div>';
  }).join('');
  var cols = (tpl.table && tpl.table.columns) || [];
  var fxCard = '';
  if (tpl.layout === 'fx') {
    var pids0 = tplProdIds(tpl).filter(function (id) { return !!DB.getProduct(id); });
    var sole0 = pids0.length === 1 ? pids0[0] : '';
    var prod0 = sole0 ? DB.getProduct(sole0) : null;
    var cf0 = sole0 ? prodTplCfg(sole0, tpl.id) : null;
    var tc0 = (cf0 && cf0.fxTime) || tpl.fxTime || null;
    var tprev0 = fxAutoTimes(tpl, sole0) || [];
    var items0 = fxItemsOf(tpl, sole0);
    var btn0 = pids0.map(function (id) {
      var pp = DB.getProduct(id) || {};
      return '<button class="btn soft block mt6" data-act="goPdims" data-id="' + esc(id) + '">' +
        icon('clock') + '打开「' + esc(pp.name || '未命名产品线') + '」的模板维度</button>';
    }).join('');
    fxCard = '<div class="card"><div class="sec-title">时间 / 项目维度<small>关联产品 ' + pids0.length + ' 个</small></div>' +
      (pids0.length
        ? '<p class="hint">' +
          '模板默认不归属产品；维度按「产品 × 模板」配置：设置 → 产品线管理 → 进入产品 → 模板维度 → 本模板。' +
          (pids0.length === 1 ? '当前关联：' + esc(prod0.name || '') + (cf0 ? '（已配置）' : '（未配置，用默认）')
            : '当前关联：' + pids0.map(function (id) { return esc((DB.getProduct(id) || {}).name || ''); }).join('、')) + '</p>'
        : '<p class="hint">' +
          '本模板还未关联产品（在 模板管理 → 卡片「⋯」→「关联产品」里关联）。关联后进入产品页 →「模板维度」里配置。</p>') +
      (pids0.length === 1 ? '<p class="hint">时间维度：' +
        (tc0 ? ('首个时段 ' + esc(tc0.start || '08:10') + ' · 每段 ' + (Number(tc0.dur) || 120) + ' 分钟 · 夜班偏移 ' +
          (tc0.shift == null ? 12 : Number(tc0.shift)) + ' 小时 · 时段 ' + (Number(tc0.slots) || FX_SLOTS) + ' 段')
          : '未配置（填表页可手填时间段）') + '</p>' +
        '<p class="hint">项目维度：共 ' + items0.length + ' 项' +
        (((cf0 && cf0.fxItems) || (typeof tpl.fxItems === 'string' && tpl.fxItems.trim())) ? '' : '（默认清单）') + '</p>' +
        '<p class="hint">当前生成：' +
        (tprev0.map(function (t) { return esc(t.a + ' / ' + t.b); }).join('　') || '—') + '</p>'
        : '') +
      btn0 +
      '</div>';
  }
  return fxCard + '<div class="card">' +
    '<div class="sec-title">维度配置<small>' + (on ? '已启用' : '未启用') + '</small></div>' +
    '<label class="chk"><input type="checkbox" data-dim="enabled"' + (on ? ' checked' : '') + '> 用维度配置生成明细列</label>' +
    '<p class="hint">启用后，明细表按「行维度 + 指标」自动生成列：一行是一个维度组合，指标列自动合计。</p>' +
    '<div class="mt"><div class="lbl">行维度（可多选，1~3 个）</div><div class="chiprow">' + chips + '</div></div>' +
    '<div class="mt"><div class="lbl">指标列</div>' + (metHtml || '<p style="margin:0;font-size:12px;color:var(--mut)">还没有指标，先添加一个「数量」</p>') +
    '<button class="btn soft block mt6" data-act="dimAddMetric">' + icon('plus') + '添加指标</button></div>' +
    '<div class="mt"><div class="lbl">枚举来源</div>' +
    '<p style="margin:0;font-size:12px;color:var(--mut);line-height:1.7">机型 / 状态 / 颜色 / 形态 / 仓库 的候选值取自当前产品的「维度值」，未配置时用系统内置默认值。</p></div>' +
    '<div class="mt" style="display:flex;gap:8px">' +
    '<button class="btn primary" style="flex:1" data-act="dimApply">' + icon('table') + '生成明细列</button>' +
    '<button class="btn" data-act="dimClear" style="flex:1">' + icon('trash') + '清空列</button>' +
    '</div>' +
    '<p class="draft-tip" style="text-align:left;margin-top:10px">当前明细列 ' + cols.length + ' 个：' +
    (cols.map(function (c) { return esc(c.label); }).join(' / ') || '无') + '</p>' +
    '</div>';
}
function tabTable(tpl) {
  var tb = tpl.table || { columns: [] };
  var cols = tb.columns || [];
  var aligns = [['left', '左对齐'], ['center', '居中'], ['right', '右对齐']];
  var types = CTYPES.map(function (t) { return [t[0], t[1]]; });
  var list = cols.map(function (c, i) {
    return '<div class="item"><div class="hd"><div class="idx">' + (i + 1) + '</div>' +
      '<div class="nm">' + esc(c.label || '未命名') + (c.seq ? '（自动序号）' : '') + '</div>' +
      '<button class="btn sm" data-act="upCol" data-i="' + i + '">↑</button>' +
      '<button class="btn sm" data-act="downCol" data-i="' + i + '">↓</button>' +
      '<button class="btn sm danger" data-act="delCol" data-i="' + i + '">删</button></div>' +
      '<div class="mini two">' +
      '<div class="fr"><label>列名</label><input class="inp" data-col="' + i + '" data-prop="label" value="' + esc(c.label) + '"></div>' +
      '<div class="fr"><label>类型</label><select class="inp" data-col="' + i + '" data-prop="type">' + opt(types, c.type) + '</select></div>' +
      '</div>' +
      '<div class="grid3 mt6">' +
      '<div class="fr"><label>宽度权重</label><input class="inp" type="number" min="0.3" max="6" step="0.1" data-col="' + i + '" data-prop="weight" data-num="1" value="' + c.weight + '"></div>' +
      '<div class="fr"><label>对齐</label><select class="inp" data-col="' + i + '" data-prop="align">' + opt(aligns, c.align) + '</select></div>' +
      '<div style="display:flex;flex-direction:column;justify-content:flex-end">' +
      '<label class="chk" style="padding:2px 0"><input type="checkbox" data-col="' + i + '" data-prop="sum"' + (c.sum ? ' checked' : '') + '> 合计</label>' +
      '<label class="chk" style="padding:2px 0"><input type="checkbox" data-col="' + i + '" data-prop="seq"' + (c.seq ? ' checked' : '') + '> 序号</label>' +
      '</div></div></div>';
  }).join('');

  return '<div class="card"><div class="sec-title">明细表</div>' +
    '<label class="chk"><input type="checkbox" data-bind="table.enabled"' + (tb.enabled ? ' checked' : '') + '> 启用明细表</label>' +
    '<div class="grid3 mt6">' +
    '<div class="fr"><label>默认行数</label><input class="inp" type="number" min="0" max="40" data-bind="table.rows" data-num="1" value="' + (tb.rows || 0) + '"></div>' +
    '<div class="fr"><label>合计标签</label><input class="inp" data-bind="table.sumLabel" value="' + esc(tb.sumLabel || '') + '"></div>' +
    '<div class="fr"><label>表标题</label><input class="inp" data-bind="table.caption" value="' + esc(tb.caption || '') + '" placeholder="可空"></div>' +
    '</div>' +
    '<div class="sec-title mt">列定义（' + cols.length + ' 列）</div>' +
    (list || '<div class="empty" style="padding:20px">还没有列，先添加一列</div>') +
    '<button class="btn soft mt" data-act="addCol" style="width:100%;justify-content:center">＋ 添加列</button>' +
    '<p style="font-size:12.5px;color:var(--sub);margin:10px 0 0;line-height:1.7">勾选「合计」的数字列会自动求和；勾选「序号」的列由系统自动填 01、02…。</p>' +
    '</div>';
}

function tabFooter(tpl) {
  var f = tpl.footer || { signs: [] };
  return '<div class="card"><div class="sec-title">页脚</div>' +
    '<div class="fr"><label>表尾备注</label><textarea class="inp" rows="3" data-bind="footer.note" placeholder="如：本表一式三联……">' + esc(f.note || '') + '</textarea></div>' +
    '<div class="fr mt6"><label>签字栏（逗号分隔）</label><input class="inp" data-signs="1" value="' + esc((f.signs || []).join('，')) + '" placeholder="制表人，审核人，批准人"></div>' +
    '<div class="fr mt6"><label>侧边竖排文字（存根联等，可空）</label><input class="inp" data-bind="footer.stub" value="' + esc(f.stub || '') + '" placeholder="一存根（白）　二仓库（红）"></div>' +
    '</div>';
}

