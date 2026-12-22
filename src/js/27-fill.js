/* ===================== 视图：填写 ===================== */
/* 填写目标产品：本次「填写」入口选的产品优先（按模板 id 匹配且必须仍关联）；否则模板唯一关联产品，可空 */
function fillWantPid(tpl) {
  if (!tpl) return '';
  var sp = (typeof STATE !== 'undefined' && STATE.fillProd && STATE.fillProd.tid === tpl.id) ? (STATE.fillProd.pid || '') : '';
  if (sp && tplInProd(tpl, sp)) return sp;
  return tplSoleProd(tpl);
}
/* 草稿按「模板 + 目标产品」匹配：产品对不上（旧草稿 / 选了别的产品）就不用，确保按该产品维度生成 */
function fillDraftOf(tpl, kind) {
  if (!tpl) return null;
  var d = null;
  try { d = LS.get('rws_draft_' + tpl.id, null); } catch (e) { d = null; }
  if (!d || !d[kind]) return null;
  if ((d.productId || '') !== fillWantPid(tpl)) return null;
  return d;
}
function newReport(tpl) {
  var list = DB.reports();
  var n = String(list.length + 1);
  while (n.length < 3) n = '0' + n;
  var rows = [];
  var cnt = (tpl.table && tpl.table.rows) || 0;
  var preset = (tpl.table && tpl.table.presetRows) || null;
  for (var i = 0; i < cnt; i++) rows.push(preset && preset[i] ? clone(preset[i]) : {});
  /* 选定产品：本次「填写」入口选的产品优先（保留在 STATE.fillProd，避免二次渲染丢产品）；否则模板唯一关联产品 */
  var fpid = fillWantPid(tpl);
  return {
    id: uid('rep'), tplId: tpl.id, tplName: tpl.name,
    productId: fpid, productName: (DB.getProduct(fpid) || {}).name || '',
    no: (tpl.noValue || (todayCompact() + '-' + n)), date: today(),
    values: {}, rows: rows, snapshot: clone(tpl),
    createdAt: Date.now(), updatedAt: Date.now()
  };
}

function fillFieldsHTML(tpl, rep) {
  var vs = rep.values || {};
  var items = (tpl.fields || []).map(function (f) {
    var v = vs[f.id] == null ? '' : vs[f.id];
    var ctrl = '';
    var ph = esc(f.placeholder || '');
    if (f.type === 'textarea') {
      ctrl = '<textarea class="inp" rows="2" data-fill="' + f.id + '" placeholder="' + ph + '">' + esc(v) + '</textarea>';
    } else if (f.type === 'select') {
      var opts = String(f.options || '').split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
      ctrl = '<select class="inp" data-fill="' + f.id + '"><option value="">（未选择）</option>' +
        opts.map(function (o) {
          return '<option value="' + esc(o) + '"' + (String(v) === o ? ' selected' : '') + '>' + esc(o) + '</option>';
        }).join('') + '</select>';
    } else if (f.type === 'checkbox') {
      ctrl = '<label class="chk"><input type="checkbox" data-fill="' + f.id + '"' + (v ? ' checked' : '') + '> 是</label>';
    } else {
      var tp = f.type === 'number' ? 'number' : (f.type === 'date' ? 'date' : 'text');
      ctrl = '<input class="inp" type="' + tp + '" data-fill="' + f.id + '" value="' + esc(v) + '" placeholder="' + ph + '">';
    }
    return '<div class="fr"><label>' + esc(f.label) + (f.required ? ' *' : '') + '</label>' + ctrl + '</div>';
  }).join('');
  return items || '<div class="empty" style="padding:16px">该模板没有抬头字段</div>';
}

function fillTableHTML(tpl, rep) {
  var tb = tpl.table || {};
  var cols = tb.columns || [];
  if (!tb.enabled || !cols.length) return '<div class="empty" style="padding:20px">该模板没有明细表</div>';
  var rows = (rep.rows && rep.rows.length) ? rep.rows : [{}];
  var cards = rows.map(function (r, ri) {
    var cells = cols.map(function (c, ci) {
      var v = (r && r[c.id] != null) ? r[c.id] : '';
      if (c.seq) {
        return '<div class="fr"><label>' + esc(c.label) + '</label>' +
          '<div class="rc-seq">' + pad2(ri + 1) + '</div></div>';
      }
      if (c.dim) {
        var opts = dimOptions(c.dim, (rep && rep.productId) || tplSoleProd(tpl));
        if (opts.length) {
          return '<div class="fr"><label>' + esc(c.label) + '</label>' +
            '<select class="inp" data-cell="' + ri + ',' + ci + '"><option value="">（选择' + esc(c.label) + '）</option>' +
            opts.map(function (o) {
              return '<option value="' + esc(o) + '"' + (String(v) === o ? ' selected' : '') + '>' + esc(o) + '</option>';
            }).join('') + '</select></div>';
        }
        return '<div class="fr"><label>' + esc(c.label) + '</label>' +
          '<input class="inp" data-cell="' + ri + ',' + ci + '" value="' + esc(v) + '" placeholder="输入' + esc(c.label) + '"></div>';
      }
      var tp = c.type === 'number' ? ' type="number" inputmode="decimal"' : ' type="text"';
      return '<div class="fr"><label>' + esc(c.label) + '</label>' +
        '<input class="inp" data-cell="' + ri + ',' + ci + '"' + tp + ' value="' + esc(v) + '" placeholder="' + esc(c.label) + '"></div>';
    }).join('');
    return '<div class="rowcard">' +
      '<div class="rc-hd"><span class="rc-no">第 ' + (ri + 1) + ' 行</span>' +
      '<button class="rc-del" data-act="delRow" data-i="' + ri + '" aria-label="删除本行">' + icon('trash') + '</button></div>' +
      '<div class="rc-grid">' + cells + '</div></div>';
  }).join('');
  return '<div class="rows">' + cards + '</div>';
}
function viewFill(tplId, repId) {
  var tpl = DB.getTpl(tplId);
  var rep = null;
  if (repId) rep = DB.getRep(repId);
  if (rep) {
    tpl = rep.snapshot || tpl;
  }
  if (!tpl) return '<div class="wrap"><div class="empty">模板不存在<br><br><a href="#/lines">返回产品线管理</a></div></div>';
  if (tpl.layout === 'qc') return qcFillView(tpl, rep);
  if (tpl.layout === 'fx') return fxFillView(tpl, rep);
  if (tpl.layout === 'sum') return sumFillView(tpl, rep);
  if (!rep) {
    rep = fillDraftOf(tpl, 'values') || newReport(tpl);
  }
  STATE.tpl = tpl; STATE.rep = rep; STATE.mode = 'fill'; STATE.id = tplId;
  return bar('填写 · ' + tpl.name, expBtnHTML()) +
    '<div class="wrap">' +
    '<div class="pv-dock' + pvFoldCls() + '"><div class="pv-hd"><span>实时预览</span>' +
    '<button class="pv-tg" data-act="pvFold">' + pvFoldTxt() + '</button></div>' +
    '<div class="pv-clip" data-act="openPv">' + previewBlock(tpl, rep) + '</div></div>' +
    '<div class="card"><div class="sec-title">抬头信息</div>' +
    '<div class="grid2">' +
    '<div class="fr"><label>报表编号</label><input class="inp" data-rep="no" value="' + esc(rep.no || '') + '"></div>' +
    '<div class="fr"><label>日期</label><input class="inp" type="date" data-rep="date" value="' + esc(rep.date || today()) + '"></div>' +
    '</div>' +
    '<div class="grid2 mt6">' + fillFieldsHTML(tpl, rep) + '</div>' +
    '</div>' +
    '<div class="card mt"><div class="sec-title">明细</div><div id="fillTableBox">' + fillTableHTML(tpl, rep) + '</div>' +
    '<div class="totalbar"><span id="totalBox"></span></div>' +
    '<button class="btn soft block mt6" data-act="addRow">' + icon('plus') + '添加一行</button>' +
    '</div>' +
    '<p class="draft-tip">输入内容会自动暂存，返回后再次进入可继续填写。</p>' +
    '</div>' +
    '<button class="fab-eye no-print" data-act="openPv" aria-label="预览成表">' + icon('eye') + '</button>' +
    '<div class="save-bar no-print">' +
    '<button class="btn" data-act="clearRep">清空</button>' +
    '<button class="btn primary" data-act="saveRep">' + icon('save') + '保存报表</button>' +
    '</div>';
}
