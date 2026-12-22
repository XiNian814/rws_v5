/* ===================== 存储动作 ===================== */
var saveTplTimer = null;
function saveTplDebounced() {
  clearTimeout(saveTplTimer);
  saveTplTimer = setTimeout(persistTpl, 400);
}
function persistTpl() {
  var tpl = STATE.tpl;
  if (!tpl) return;
  tpl.updatedAt = Date.now();
  var list = DB.templates();
  var i = -1;
  for (var k = 0; k < list.length; k++) if (list[k].id === tpl.id) i = k;
  if (i >= 0) list[i] = tpl; else list.push(tpl);
  DB.saveTemplates(list);
}
var draftTimer = null;
function saveDraftDebounced() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(function () {
    if (STATE.rep && STATE.tpl) LS.set('rws_draft_' + STATE.tpl.id, STATE.rep);
  }, 500);
}

/* 只读自动字段同步（投入数/明细改动后立即刷新） */
function fxSync() {
  if (!STATE.rep || !STATE.tpl || STATE.tpl.layout !== 'fx') return;
  var f = fxEnsure(STATE.rep);
  var set = function (k, v) {
    var el = document.querySelector('[data-fxsync="' + k + '"]');
    if (el) el.value = (v == null ? '' : String(v));
  };
  var bd = fxTotalBad(f);
  set('bad', bd === '' ? '' : bd);
  set('qty', bd === '' ? '' : bd);
  set('good', fxAutoGoodText(f));
  set('rate', fxRateText(f) || '—');
}

