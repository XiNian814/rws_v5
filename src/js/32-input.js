/* ===================== 输入处理 ===================== */
function handleEdit(e) {
  var el = e.target;
  if (!el || !el.dataset) return;
  var d = el.dataset;
  var val = function () {
    if (el.type === 'checkbox') return el.checked;
    return el.value;
  };
  var changed = false;

  if (d.fxf != null && STATE.rep) {
    if (STATE.rep.values == null) STATE.rep.values = {};
    /* F56：颜色/形态离开输入框时自动补「\」分隔，保证后续分组口径一致 */
    if (d.fxf === 'fx_color' && e.type === 'change') {
      var nv = fxColorAutoSep(el.value);
      if (nv !== el.value) el.value = nv;
    }
    STATE.rep.values[d.fxf] = el.value;
    changed = true;
  } else if (d.fxi != null && STATE.rep) {
    var fx1 = fxEnsure(STATE.rep);
    var it1 = fx1.items[Number(d.fxi)];
    var cix = (Number(STATE.fxSlot) || 0) * (fx1.cols || 2) + (Number(d.fxc) || 0);
    if (it1 && it1.cs && cix >= 0 && cix < it1.cs.length) { it1.cs[cix] = el.value; changed = true; }
  } else if (d.fxinn != null && STATE.rep) {
    var fxI = fxEnsure(STATE.rep);
    var iix = (Number(STATE.fxSlot) || 0) * (fxI.cols || 2) + (Number(d.fxinn) || 0);
    if (iix >= 0 && iix < fxI.mins.length) { fxI.mins[iix] = el.value; changed = true; }
  } else if (d.fxn != null && STATE.rep) {
    var fx2 = fxEnsure(STATE.rep);
    var it2 = fx2.items[Number(d.fxn)];
    if (it2) { it2.n = el.value; changed = true; }
  } else if (d.fxsym != null && STATE.rep) {
    var fxS = fxEnsure(STATE.rep);
    var six = (Number(STATE.fxSlot) || 0) * (fxS.cols || 2) + (Number(d.fxsym) || 0);
    if (six >= 0 && six < fxS.syms.length) {
      fxS.syms[six] = el.value;
      if (six === 0) fxS.m.symbol = el.value;
      changed = true;
    }
  } else if (d.fxhang != null && STATE.rep) {
    var fxH = fxEnsure(STATE.rep);
    var hix = (Number(STATE.fxSlot) || 0) * (fxH.cols || 2) + (Number(d.fxhang) || 0);
    if (hix >= 0 && hix < fxH.hng.length) {
      fxH.hng[hix] = el.value;
      if (hix === 0) fxH.m.hang = el.value;
      changed = true;
    }
  } else if (d.fxm != null && STATE.rep) {
    var fx3 = fxEnsure(STATE.rep);
    fx3.m[d.fxm] = el.value;
    changed = true;
  } else if (d.fxcadd != null && STATE.rep) {
    if (e.type === 'change') {
      var f6 = fxEnsure(STATE.rep);
      var add = Math.max(0, Math.min(FX_COLS_MAX - 2, Number(el.value) || 0));
      fxSetCols(f6, 2 + add);
      try { LS.set('rws_draft_' + (STATE.tpl ? STATE.tpl.id : ''), STATE.rep); } catch (e6) { }
      render();
    }
    return;
  } else if (d.fxt != null && STATE.rep) {
    var fx5 = fxEnsure(STATE.rep);
    var pt5 = String(d.fxt).split(':');
    var t5 = fx5.times[Number(pt5[0])];
    if (t5) { t5[pt5[1] === 'b' ? 'b' : 'a'] = el.value; changed = true; }
  } else if (d.fxr != null && STATE.rep) {
    var fx4 = fxEnsure(STATE.rep);
    var row4 = fx4.rt[Number(d.fxr)];
    if (row4) {
      row4.v[(Number(STATE.fxSlot) || 0) * 2 + (Number(d.fxc) || 0)] = el.value;
      changed = true;
    }
  } else if (d.bind != null && STATE.tpl) {
    var v = d.num ? (Number(el.value) || 0) : val();
    if (d.bind === 'layout') applyLayoutPreset(STATE.tpl, v);
    setPath(STATE.tpl, d.bind, v);
    changed = true;
  } else if (d.signs != null && STATE.tpl) {
    if (!STATE.tpl.footer) STATE.tpl.footer = {};
    STATE.tpl.footer.signs = String(el.value).split(/[,，\s]+/).map(function (s) { return s.trim(); }).filter(Boolean);
    changed = true;
  } else if (d.fld != null && STATE.tpl) {
    var f = STATE.tpl.fields[Number(d.fld)];
    if (f) { f[d.prop] = d.num ? (Number(el.value) || 0) : val(); changed = true; }
  } else if (d.col != null && STATE.tpl) {
    var c = STATE.tpl.table.columns[Number(d.col)];
    if (c) { c[d.prop] = d.num ? (Number(el.value) || 0) : val(); changed = true; }
  } else if (d.qcf != null && STATE.rep) {
    if (!STATE.rep.values) STATE.rep.values = {};
    STATE.rep.values[d.qcf] = el.value;
    changed = true;
  } else if (d.qcn != null && STATE.rep) {
    var qa = qcEnsure(STATE.rep);
    qa.col[Number(STATE.qcSlot) || 0][d.qcn] = el.value;
    changed = true;
  } else if (d.qcd != null && STATE.rep) {
    var qb = qcEnsure(STATE.rep);
    var dq = qb.defs[Number(d.qcd)];
    if (dq) {
      if (d.qcw) dq[d.qcw][Number(STATE.qcSlot) || 0] = el.value;
      else dq.name = el.value;
      changed = true;
    }
  } else if (d.qca != null && STATE.rep) {
    var qc2 = qcEnsure(STATE.rep);
    var ab = qc2.abn[Number(d.qca)];
    if (ab && d.k) { ab[d.k] = el.value; changed = true; }
  } else if (d.fill != null && STATE.rep) {
    if (!STATE.rep.values) STATE.rep.values = {};
    STATE.rep.values[d.fill] = el.type === 'checkbox' ? (el.checked ? '是' : '') : el.value;
    changed = true;
  } else if (d.rep != null && STATE.rep) {
    STATE.rep[d.rep] = el.value;
    changed = true;
  } else if (d.cell != null && STATE.rep) {
    var parts = d.cell.split(',');
    var ri = Number(parts[0]), ci = Number(parts[1]);
    var cols = (STATE.tpl.table && STATE.tpl.table.columns) || [];
    if (!cols[ci]) return;
    if (!STATE.rep.rows[ri]) STATE.rep.rows[ri] = {};
    STATE.rep.rows[ri][cols[ci].id] = el.value;
    changed = true;
  }

  if (d.dim != null && STATE.tpl) {
    var dm = STATE.tpl.dim || (STATE.tpl.dim = { enabled: false, dims: [], metrics: [] });
    if (d.dim === 'enabled') { dm.enabled = el.checked; changed = true; }
    else if (d.dim === 'metricLabel') {
      var mi = Number(d.i);
      if (dm.metrics && dm.metrics[mi]) { dm.metrics[mi].label = el.value; changed = true; }
    }
    if (changed) { saveTplDebounced(); }
    return;
  }
  if (d.sf != null) {
    /* 班别设置页：改时间/名称时只刷新推导出的 B 段时间与规则文案，不重绘整页（避免输入失焦） */
    var sc = shiftCfg();
    var sfv = function (k) {
      var x = document.querySelector('[data-sf="' + k + '"]');
      return x ? String(x.value || '').trim() : sc[k];
    };
    var sp1 = shiftSpans(hhmmFix(sfv('start')) || sfv('start'), hhmmFix(sfv('end')) || sfv('end'),
      sfv('a') || sc.a, sfv('b') || sc.b);
    var bEl = document.getElementById('shBseg');
    if (bEl) bEl.textContent = sp1.segB;
    var rEl = document.getElementById('shRule');
    if (rEl) rEl.textContent = '当前规则：' + sp1.a + '；' + sp1.b;
    return;
  }
  if (d.q != null) {
    if (d.q === 'r') { STATE.rq = el.value; refreshList(); }
    else { STATE.pq = el.value; refreshList(); }
    return;
  }
  if (!changed) return;
  if (STATE.mode === 'design') { saveTplDebounced(); schedulePreview(); }
  else if (STATE.mode === 'fill') {
    saveDraftDebounced(); schedulePreview();
    if (STATE.tpl && STATE.tpl.layout === 'qc') qcSync();
    if (STATE.tpl && STATE.tpl.layout === 'fx') fxSync();
  }
}
function setPath(obj, path, v) {
  var segs = path.split('.');
  var o = obj;
  for (var i = 0; i < segs.length - 1; i++) {
    if (!o[segs[i]] || typeof o[segs[i]] !== 'object') o[segs[i]] = {};
    o = o[segs[i]];
  }
  o[segs[segs.length - 1]] = v;
}
document.addEventListener('input', handleEdit);
document.addEventListener('change', handleEdit);
/* 明细列回车 → 下一行同列，连续录入不用回手 */
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter') return;
  var el = e.target;
  if (!el || !el.dataset || el.dataset.fxc == null) return;
  e.preventDefault();
  var idx = Number(el.dataset.fxi) || 0, col = el.dataset.fxc;
  var nx = document.querySelector('[data-fxi="' + (idx + 1) + '"][data-fxc="' + col + '"]');
  if (nx) { nx.focus(); try { nx.select(); } catch (e2) { } } else el.blur();
});

