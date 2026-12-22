/* 数据层 v5 单测：在 Node 里用假 localStorage 实跑 00-util / 01-store / 02-schema。
   覆盖：全新安装、v4→v5 迁移幂等、报表分键增量写入、回收站、快照回滚、迁移失败回退。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function ck(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log('  [FAIL] ' + name); }
}
function mkStorage(init) {
  const m = {};
  if (init) Object.keys(init).forEach(function (k) { m[k] = init[k]; });
  return {
    get length() { return Object.keys(m).length; },
    key: function (i) { return Object.keys(m)[i] || null; },
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },
    setItem: function (k, v) { m[k] = String(v); },
    removeItem: function (k) { delete m[k]; },
    _dump: function () { return m; }
  };
}
function load(storage) {
  const code = ['00-util.js', '01-store.js', '02-schema.js']
    .map(function (f) { return fs.readFileSync(path.join(ROOT, 'src/js', f), 'utf8'); }).join('\n');
  const ctx = {
    console: console, JSON: JSON, Math: Math, Date: Date, Object: Object, Array: Array,
    String: String, Number: Number, parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite,
    encodeURIComponent: encodeURIComponent, decodeURIComponent: decodeURIComponent,
    setTimeout: setTimeout, clearTimeout: clearTimeout, btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
    localStorage: storage,
    document: {
      querySelector: function () { return { textContent: '', className: '' }; },
      querySelectorAll: function () { return []; },
      createElement: function () { return {}; },
      body: { appendChild: function () { } }
    },
    appLang: function () { return 'zh-Hans'; },
    hantText: function (s) { return s; },
    RWS_VER: '5.0.0'
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx;
}
const OLD = {
  rws_products_v1: JSON.stringify([
    { id: 'p1', name: '产品一', code: 'P1', note: '', createdAt: 1, updatedAt: 2 },
    { id: 'p2', name: '产品二', code: 'P2', note: '', createdAt: 1, updatedAt: 3 }
  ]),
  rws_templates_v1: JSON.stringify([
    { id: 't_a', name: '普通模板', fields: [], table: { columns: [] } },
    { id: 'tpl_qc_detail', name: '品质明细报表', fields: [], table: { columns: [] } }
  ]),
  rws_reports_v1: JSON.stringify([
    { id: 'r1', tplId: 't_a', tplName: '普通模板', no: '001', date: '2026-12-01', values: { a: 1 }, rows: [{}, {}], createdAt: 1, updatedAt: 2 },
    { id: 'r2', tplId: 't_a', tplName: '普通模板', no: '002', date: '2026-12-02', values: { a: 2 }, rows: [], createdAt: 3, updatedAt: 3 }
  ]),
  rws_seed_ids_v1: JSON.stringify(['t_a']),
  rws_seed_add: '{}'
};

/* ---- 1. 全新安装 ---- */
(function () {
  const st = mkStorage();
  const c = load(st);
  const DB = c.DB;
  DB.init();
  const meta = c.LS.get('rws5.meta', null);
  ck('新装：meta.schema=5', meta && meta.schema === 5);
  ck('新装：默认产品', DB.products().length === 1 && DB.products()[0].id === 'p_default');
  ck('新装：内置模板已种入', DB.templates().length >= 9);
  ck('新装：模板默认不归属产品', DB.templates().every(function (t) { return !t.productId && !(t.prodIds && t.prodIds.length); }));
  ck('新装：报表为空', DB.reports().length === 0);
})();

/* ---- 2. v4 → v5 迁移 ---- */
(function () {
  const st = mkStorage(OLD);
  const c = load(st);
  const DB = c.DB;
  DB.init();
  const meta = c.LS.get('rws5.meta', null);
  ck('迁移：meta.migratedFrom=4.x', meta && meta.migratedFrom === '4.x');
  ck('迁移：旧键已备份 rws4.backup.*', Object.keys(st._dump()).some(function (k) { return k.indexOf('rws4.backup.') === 0; }));
  ck('迁移：产品 2 条', DB.products().length === 2);
  ck('迁移：模板不强制归属产品', !DB.getTpl('t_a').productId);
  ck('迁移：品质明细模板升级 qc 版式', DB.getTpl('tpl_qc_detail').layout === 'qc' && DB.getTpl('tpl_qc_detail').paper === 'A4P');
  ck('迁移：白名单补 tpl_fx_qc', !!DB.getTpl('tpl_fx_qc') && !DB.getTpl('tpl_fx_qc').productId);
  ck('迁移：模板总数 3（2+1）', DB.templates().length === 3);
  ck('迁移：报表 2 份且正文完整', DB.reports().length === 2 && DB.getRep('r1').rows.length === 2);
  const idxRaw = JSON.parse(st.getItem('rws5.reports'));
  ck('迁移：索引不含正文', idxRaw.length === 2 && idxRaw[0].rows === undefined && idxRaw[0].id === 'r1');
  ck('迁移：报表正文单独成键', !!st.getItem('rws5.report.r1') && !!st.getItem('rws5.report.r2'));
  /* 幂等 */
  const m2 = c.migrate4to5();
  ck('迁移幂等：meta 不变', m2 && m2.createdAt === meta.createdAt);
  ck('迁移幂等：模板不重复', DB.templates().length === 3);
  /* 回读 */
  const c2 = load(st);
  c2.DB.init();
  ck('迁移：重载后数据一致', c2.DB.products().length === 2 && c2.DB.reports().length === 2);
})();

/* ---- 3. 报表分键增量写入 ---- */
(function () {
  const st = mkStorage(OLD);
  const c = load(st);
  const DB = c.DB;
  DB.init();
  const rawR2 = st.getItem('rws5.report.r2');
  const reps = DB.reports();
  reps[0].values.a = 99;
  DB.saveReports(reps);
  ck('增量写：未改的 r2 正文不变', st.getItem('rws5.report.r2') === rawR2);
  ck('增量写：r1 正文已更新', JSON.parse(st.getItem('rws5.report.r1')).values.a === 99);
  /* 删除一份：正文键一起删 */
  DB.saveReports(reps.filter(function (r) { return r.id === 'r1'; }));
  ck('删除报表：正文键被清理', st.getItem('rws5.report.r2') === null);
  ck('删除报表：索引剩 1 条', JSON.parse(st.getItem('rws5.reports')).length === 1);
  const c2 = load(st);
  ck('增量写：重载读到新值', c2.DB.getRep('r1').values.a === 99 && c2.DB.reports().length === 1);
})();

/* ---- 4. 回收站 ---- */
(function () {
  const st = mkStorage();
  const c = load(st);
  const DB = c.DB;
  DB.init();
  const t0 = DB.templates()[0];
  const nTpl = DB.templates().length;
  DB.trashPush('tpl', t0);
  DB.saveTemplates(DB.templates().filter(function (x) { return x.id !== t0.id; }));
  ck('回收站：模板进站', DB.trash().length === 1 && DB.templates().length === nTpl - 1);
  ck('回收站：恢复模板', DB.trashRestore(0) === true && !!DB.getTpl(t0.id) && DB.trash().length === 0);
  const rep = { id: 'rep_x', tplId: 'tpl_in_stock', tplName: '入库单', values: {}, rows: [], createdAt: 1 };
  const list = DB.reports(); list.push(rep); DB.saveReports(list);
  DB.trashPush('rep', rep);
  DB.saveReports(DB.reports().filter(function (r) { return r.id !== 'rep_x'; }));
  ck('回收站：报表进站且正文键已删', DB.trash().length === 1 && !st.getItem('rws5.report.rep_x'));
  ck('回收站：恢复报表', DB.trashRestore(0) === true && !!DB.getRep('rep_x') && DB.trash().length === 0);
  DB.trashPush('tpl', { id: 'zz', name: 'zz' });
  DB.trashDrop(0);
  ck('回收站：彻底删除', DB.trash().length === 0);
  DB.trashPush('tpl', { id: 'y1', name: 'y1' });
  DB.trashPush('tpl', { id: 'y2', name: 'y2' });
  DB.trashClear();
  ck('回收站：清空', DB.trash().length === 0);
})();

/* ---- 5. 自动快照 + 回滚 ---- */
(function () {
  const st = mkStorage();
  const c = load(st);
  const DB = c.DB;
  DB.init();
  DB.saveReports([{ id: 'a', tplId: 't', tplName: 'T', values: { x: 1 }, rows: [], createdAt: 1 }]);
  DB.snapSave('第一次');
  DB.saveReports([
    { id: 'a', tplId: 't', tplName: 'T', values: { x: 2 }, rows: [], createdAt: 1 },
    { id: 'b', tplId: 't', tplName: 'T', values: { x: 3 }, rows: [], createdAt: 2 }
  ]);
  DB.snapSave('第二次');
  const sl = DB.snapList();
  ck('快照：环形 2 份', sl.length === 2 && sl[0].reports === 2 && sl[1].reports === 1);
  /* 回到第 2 槽（「第一次」，只有 a=1） */
  ck('快照：回滚成功', DB.snapRestore(2) === true);
  ck('快照：回滚后报表回到 a(1)', DB.reports().length === 1 && DB.getRep('a').values.x === 1);
  ck('快照：回滚后孤立正文被清理', st.getItem('rws5.report.b') === null);
  ck('快照：回滚前自动留一份', DB.snapList()[0].reason === '恢复快照前' && DB.snapList()[0].reports === 2);
  /* 环形只保留最近 3 份 */
  DB.snapSave('p1'); DB.snapSave('p2');
  ck('快照：只保留最近 3 份', DB.snapList().length === 3);
})();

/* ---- 6. 迁移失败回退旧存储 ---- */
(function () {
  const st = mkStorage(OLD);
  const orig = st.setItem;
  st.setItem = function (k, v) { if (k.indexOf('rws5.') === 0) throw new Error('quota'); return orig(k, v); };
  const c = load(st);
  const DB = c.DB;
  DB.init();
  ck('回退：DB._legacy=true', DB._legacy === true && DB.isV5() === false);
  ck('回退：读旧产品 2 条', DB.products().length === 2);
  ck('回退：读旧报表 2 份', DB.reports().length === 2);
  ck('回退：旧模板可读', DB.templates().length >= 2);
  ck('回退：不覆盖旧数据', JSON.parse(st.getItem('rws_products_v1')).length === 2);
})();

console.log((fail ? 'STORE_TEST_FAIL ' : 'STORE_TEST_OK ') + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
