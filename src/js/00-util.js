"use strict";
/* ===================== 基础工具 ===================== */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var uid = function (p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
var esc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '\u0026quot;', "'": '&#39;' }[c];
  });
};
var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
var pad2 = function (n) { return String(n).padStart(2, '0'); };
var today = function () { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
var todayCompact = function () { return today().replace(/-/g, ''); };
var num2 = function (v) { var n = Math.round((parseFloat(v) || 0) * 100) / 100; return String(n); };

var toastTimer = null;
function toast(msg, type) {
  var t = $('#toast');
  t.textContent = appLang() === 'zh-Hant' ? hantText(msg) : msg;
  t.className = 'show ' + (type || 'ok');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.className = ''; }, 1900);
}

function download(name, text, mime) {
  try {
    if (window.AndroidNative && window.AndroidNative.saveFile) {
      var r = String(window.AndroidNative.saveFile(name, text));
      if (r && r.indexOf('ERR:') !== 0) { toast('已保存：' + r); return; }
      toast('保存失败：' + r, 'err');
    }
  } catch (e) { /* fallback */ }
  try {
    var blob = new Blob([text], { type: (mime || 'application/json') + ';charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1200);
    toast('已导出：' + name);
  } catch (e) {
    toast('导出失败：' + e.message, 'err');
  }
}

