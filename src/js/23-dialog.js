/* F24：输入焦点跟随 —— 键盘弹出后若输入框被遮住，自动滚到可视区中部 */
document.addEventListener('focusin', function (ev) {
  var el = ev.target;
  if (!el || !el.tagName || !/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
  setTimeout(function () {
    try {
      var r = el.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      if (r.bottom > vh - 96 || r.top < 56) {
        if (el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    } catch (e) { }
  }, 320);
});
/* ============ 应用内对话框 ============ */
function closeSheetBox() {
  var b = $('#asheet');
  if (b) { b.classList.remove('on'); b.innerHTML = ''; }
}
function closeDlg() {
  var b = $('#dlg');
  if (b) { b.classList.remove('on'); b.innerHTML = ''; }
}
function askDialog(title, msg, okText, onOk) {
  var box = $('#dlg');
  if (!box) return null;
  var danger = /删除|清空/.test(okText || '');
  box.innerHTML = '<div class="dlg-mask" data-act="closeDlg"></div><div class="dlg">' +
    '<div class="dlg-hd">' + esc(title) + '</div>' +
    (msg ? '<div class="dlg-bd">' + esc(msg) + '</div>' : '') +
    '<div class="dlg-ft"><button class="btn" data-act="closeDlg">取消</button>' +
    '<button class="btn ' + (danger ? 'danger-solid' : 'primary') + '" id="dlgOk">' + esc(okText || '确定') + '</button></div></div>';
  box.classList.add('on');
  setTimeout(function () { try { var b = $('#dlgOk'); if (b && b.focus) b.focus(); } catch (e) { } }, 60);
  $('#dlgOk').onclick = function () { closeDlg(); onOk(); };
  return box;
}
function inputDialog(title, fields, okText, onOk) {
  var box = $('#dlg');
  if (!box) return null;
  box.innerHTML = '<div class="dlg-mask" data-act="closeDlg"></div><div class="dlg">' +
    '<div class="dlg-hd">' + esc(title) + '</div>' +
    fields.map(function (f, i) {
      var ctrl;
      if (f.type === 'textarea') {
        ctrl = '<textarea class="inp" rows="2" data-i="' + i + '" placeholder="' + esc(f.ph || '') + '">' + esc(f.value || '') + '</textarea>';
      } else if (f.type === 'color') {
        ctrl = '<div class="sw-row">' + LINE_PALETTE.map(function (c) {
          return '<button type="button" class="sw-btn" data-sw="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>';
        }).join('') + '</div>' +
          '<input class="inp" data-i="' + i + '" maxlength="7" placeholder="#3b82f6" value="' + esc(f.value || LINE_PALETTE[0]) + '">';
      } else {
        ctrl = '<input class="inp" data-i="' + i + '" placeholder="' + esc(f.ph || '') + '" value="' + esc(f.value || '') + '">';
      }
      return '<div class="dlg-field"><label>' + esc(f.label) + '</label>' + ctrl + '</div>';
    }).join('') +
    '<div class="dlg-ft"><button class="btn" data-act="closeDlg">取消</button>' +
    '<button class="btn primary" id="dlgOk">' + esc(okText || '保存') + '</button></div></div>';
  box.classList.add('on');
  var ins = box.querySelectorAll('[data-i]');
  /* F24：打开即聚焦首个输入框，光标跟随输入法 */
  if (ins.length) {
    setTimeout(function () {
      try { ins[0].focus(); if (ins[0].select) ins[0].select(); } catch (e) { }
    }, 90);
  }
  $('#dlgOk').onclick = function () {
    var vals = [].map.call(ins, function (el) { return String(el.value || '').trim(); });
    closeDlg();
    onOk(vals);
  };
  return box;
}
/* 颜色弹层：点色块 → 写进同一字段的色值输入框 */
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest ? e.target.closest('[data-sw]') : null;
  if (!b) return;
  var fld = b.closest('.dlg-field');
  var inp = fld ? fld.querySelector('input[data-i]') : null;
  if (!inp) return;
  inp.value = b.getAttribute('data-sw') || '';
  e.preventDefault();
});
/* 键盘 Esc 关闭最上层弹层 / 对话框 */
document.addEventListener('keydown', function (e) {
  if (!e || e.key !== 'Escape') return;
  var dg = $('#dlg'), sh = $('#asheet');
  if (dg && dg.classList.contains('on')) { closeDlg(); e.preventDefault(); }
  else if (sh && sh.classList.contains('on')) { closeSheetBox(); e.preventDefault(); }
});
