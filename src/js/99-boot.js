/* 启动 */
(function boot() {
  if (!location.hash) location.hash = '#/';
  applyTheme();
  try { DB.init(); } catch (e) { }
  try { DB.snapDaily(); } catch (e2) { }
  render();
  initLocalizeObs();
  /* 顶栏滚动阴影：内容滑到标题下方时给出层次 */
  window.addEventListener('scroll', function () {
    var ph = document.querySelector('.ph');
    if (ph) ph.classList.toggle('scrolled', window.pageYOffset > 4);
  }, { passive: true });
})();
