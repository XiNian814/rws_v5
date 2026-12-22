/* ===================== 存储（v5：分键 + 迁移 + 快照 + 回收站） ===================== */
/* 旧键（v4 及以前）—— 只在迁移与失败回退时使用 */
var K_TPL = 'rws_templates_v1';
var K_REP = 'rws_reports_v1';
var K_SEED = 'rws_seed_ids_v1';
var K_PROD = 'rws_products_v1';
var K_PMIG = 'rws_prod_mig1';
var K_QCMIG = 'rws_qc_mig1';
/* 新键（v5） */
var K5_META = 'rws5.meta';
var K5_PROD = 'rws5.products';
var K5_TPL = 'rws5.templates';
var K5_REP = 'rws5.reports';           /* 报表索引（不含正文） */
var K5_REP_ = 'rws5.report.';          /* + id，单份报表正文 */
var K5_TRASH = 'rws5.trash';           /* 回收站 */
var K5_SNAP_ = 'rws5.snap.';           /* 1..3 自动快照（1 最新） */
var K5_SCHEMA = 5;
var TRASH_MAX = 50;
var TRASH_DAYS = 30;

var LS_OK = true;
/* 原始字符串读写：报表正文按份存，比较原文即可只写有变化的那一份 */
var RAW = {
  get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: function (k, s) {
    try { localStorage.setItem(k, s); return true; }
    catch (e) {
      LS_OK = false;
      if (!window.__lsWarned) {
        window.__lsWarned = 1;
        try { toast('存储写入失败：空间可能已满，请先导出备份', 'err'); } catch (e2) { }
      }
      return false;
    }
  },
  del: function (k) { try { localStorage.removeItem(k); } catch (e) { } }
};
var LS = {
  get: function (k, d) {
    try { var s = localStorage.getItem(k); return s ? JSON.parse(s) : d; }
    catch (e) { LS_OK = false; return d; }
  },
  set: function (k, v) { return RAW.set(k, JSON.stringify(v)); },
  del: function (k) { RAW.del(k); }
};

/* 安装后新增的内置模板：老用户升级时按白名单补一次 */
var SEED_ADD_NEW = ['tpl_fx_qc'];

function defaultProduct() {
  return { id: 'p_default', name: '默认产品', code: '', note: '内置示例模板都在这里，可改名或新建自己的产品', createdAt: Date.now(), updatedAt: Date.now() };
}
/* 报表索引项：列表页只读这些字段 */
function repIndex(r) {
  return {
    id: r.id, tplId: r.tplId || '', productId: r.productId || '', tplName: r.tplName || '',
    no: r.no || '', date: r.date || '', createdAt: r.createdAt || 0, updatedAt: r.updatedAt || 0
  };
}
/* v5 模板归一：补齐产品归属 + 品质明细模板一次版式升级（与 v4 的迁移口径一致） */
function normalizeTpls(tpls, prods) {
  /* 模板默认不归属产品：不再自动补 productId；关联关系见 t.prodIds */
  tpls.forEach(function (t) {
    if (!t) return;
    if (!t.layout && (t.id === 'tpl_qc_detail' || /品质明细/.test(t.name || ''))) {
      t.layout = 'qc';
      t.paper = 'A4P';
      t.margin = 8;
    }
  });
  return tpls;
}
/* 老数据升级时补内置模板（白名单一次 + 从未种过种子则补齐） */
function migrateSeedAdd(tpls, prods) {
  var have = {};
  tpls.forEach(function (t) { if (t && t.id) have[t.id] = 1; });
  var doneAdd = LS.get('rws_seed_add', {}) || {};
  var seeds = seedTemplates();
  seeds.forEach(function (st) {
    if (SEED_ADD_NEW.indexOf(st.id) < 0) return;
    if (have[st.id] || doneAdd[st.id]) return;
    tpls.push(st); have[st.id] = 1;
  });
  if (!LS.get(K_SEED, null)) {
    seeds.forEach(function (st) {
      if (have[st.id]) return;
      tpls.push(st); have[st.id] = 1;
    });
  }
  return tpls;
}

/* 4.x → v5 幂等迁移：先备份旧键，再写 rws5.*，最后回读校验 + 写 meta */
function migrate4to5() {
  var meta = LS.get(K5_META, null);
  if (meta && Number(meta.schema) >= K5_SCHEMA) return meta;
  var oldP = LS.get(K_PROD, null), oldT = LS.get(K_TPL, null), oldR = LS.get(K_REP, null);
  var hasOld = !!((oldP && oldP.length) || (oldT && oldT.length) || (oldR && oldR.length));
  var now = Date.now();
  var prods, tpls, reps;
  if (hasOld) {
    try { localStorage.setItem('rws4.backup.' + now, JSON.stringify({ products: oldP || [], templates: oldT || [], reports: oldR || [] })); } catch (eB) { }
    prods = (oldP && oldP.length) ? oldP : [defaultProduct()];
    tpls = (oldT && oldT.length) ? oldT : seedTemplates();
    tpls = migrateSeedAdd(normalizeTpls(tpls, prods), prods);
    reps = oldR || [];
  } else {
    prods = [defaultProduct()];
    tpls = normalizeTpls(seedTemplates(), prods);
    reps = [];
  }
  var okP = LS.set(K5_PROD, prods), okT = LS.set(K5_TPL, tpls), okR = LS.set(K5_REP, reps.map(repIndex));
  if (!okP || !okT || !okR) throw new Error('迁移写入失败（存储空间不足）');
  for (var i = 0; i < reps.length; i++) {
    var r = reps[i];
    if (!r || !r.id) continue;
    if (!RAW.set(K5_REP_ + r.id, JSON.stringify(r))) throw new Error('报表正文写入失败（存储空间不足）');
  }
  var chkP = LS.get(K5_PROD, []), chkT = LS.get(K5_TPL, []), chkR = LS.get(K5_REP, []);
  if (chkP.length !== prods.length || chkT.length !== tpls.length || chkR.length !== reps.length) {
    throw new Error('迁移校验失败：条数不一致');
  }
  var m = {
    schema: K5_SCHEMA, appVersion: (window.RWS_VER || ''),
    createdAt: now, updatedAt: now, migratedFrom: hasOld ? '4.x' : ''
  };
  if (!LS.set(K5_META, m)) throw new Error('迁移元数据写入失败');
  return m;
}

var DB = {
  _inited: false, _legacy: false, _repCache: null, _repRaw: {},
  init: function () {
    if (DB._inited) return;
    DB._inited = true;
    try { migrate4to5(); }
    catch (e) {
      DB._legacy = true;
      try { toast('数据迁移失败，已按旧存储运行：' + e.message, 'err'); } catch (e2) { }
    }
  },
  isV5: function () { DB.init(); return !DB._legacy; },

  templates: function () {
    DB.init();
    if (DB._legacy) return legacyTplList();
    var a = LS.get(K5_TPL, null);
    if (!a || !a.length) {
      a = normalizeTpls(seedTemplates(), DB.products());
      LS.set(K5_TPL, a);
      return a;
    }
    var need = false;
    for (var i = 0; i < a.length; i++) {
      var _t0 = a[i];
      if (_t0 && !_t0.layout && (_t0.id === 'tpl_qc_detail' || /品质明细/.test(_t0.name || ''))) { need = true; break; }
    }
    if (need) {
      normalizeTpls(a, DB.products());
      LS.set(K5_TPL, a);
    }
    return a;
  },
  saveTemplates: function (a) { DB.init(); if (DB._legacy) return LS.set(K_TPL, a); return LS.set(K5_TPL, a); },

  reports: function () {
    DB.init();
    if (DB._legacy) return LS.get(K_REP, []) || [];
    if (DB._repCache) return DB._repCache;
    var idx = LS.get(K5_REP, []) || [];
    var out = [], rawMap = {};
    for (var i = 0; i < idx.length; i++) {
      var e = idx[i];
      if (!e || !e.id) continue;
      var raw = RAW.get(K5_REP_ + e.id);
      if (!raw) { out.push(e); continue; }     /* 正文缺失：退化为索引项，不丢条目 */
      try { out.push(JSON.parse(raw)); rawMap[e.id] = raw; } catch (e1) { out.push(e); }
    }
    DB._repCache = out;
    DB._repRaw = rawMap;
    return out;
  },
  /* 只重写有变化的报表正文；被移除的报表删除其正文键 */
  saveReports: function (a) {
    DB.init();
    if (DB._legacy) return LS.set(K_REP, a);
    a = a || [];
    DB._repCache = a;
    var idx = [], seen = {}, i;
    for (i = 0; i < a.length; i++) {
      var r = a[i];
      if (!r || !r.id) continue;
      seen[r.id] = 1;
      var raw = JSON.stringify(r);
      if (DB._repRaw[r.id] !== raw) {
        RAW.set(K5_REP_ + r.id, raw);
        DB._repRaw[r.id] = raw;
      }
      idx.push(repIndex(r));
    }
    var olds = Object.keys(DB._repRaw);
    for (i = 0; i < olds.length; i++) {
      if (!seen[olds[i]]) { RAW.del(K5_REP_ + olds[i]); delete DB._repRaw[olds[i]]; }
    }
    return LS.set(K5_REP, idx);
  },

  products: function () {
    DB.init();
    if (DB._legacy) return legacyProdList();
    var a = LS.get(K5_PROD, null);
    if (!a || !a.length) {
      a = [defaultProduct()];
      LS.set(K5_PROD, a);
    }
    return a;
  },
  saveProducts: function (a) { DB.init(); if (DB._legacy) return LS.set(K_PROD, a); return LS.set(K5_PROD, a); },

  getProduct: function (id) {
    var a = DB.products();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  },
  getTpl: function (id) {
    var a = DB.templates();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  },
  getRep: function (id) {
    var a = DB.reports();
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  },

  /* ---------- 回收站 ---------- */
  trash: function () { return LS.get(K5_TRASH, []) || []; },
  saveTrash: function (a) { return LS.set(K5_TRASH, a); },
  trashPush: function (kind, item) {
    if (!item) return;
    var a = DB.trash();
    a.unshift({ kind: kind, at: Date.now(), item: clone(item) });
    var cut = Date.now() - TRASH_DAYS * 86400000;
    a = a.filter(function (x, i) { return i < TRASH_MAX && x && x.at >= cut; });
    DB.saveTrash(a);
  },
  trashRestore: function (i) {
    var a = DB.trash(), e = a[i];
    if (!e || !e.item) return false;
    var ok = false;
    if (e.kind === 'tpl') {
      var t = clone(e.item);
      if (DB.getTpl(t.id)) t.id = uid('tpl');
      t.updatedAt = Date.now();
      var list = DB.templates(); list.push(t); DB.saveTemplates(list); ok = true;
    } else if (e.kind === 'rep') {
      var r = clone(e.item);
      if (DB.getRep(r.id)) r.id = uid('rep');
      var reps = DB.reports(); reps.push(r); DB.saveReports(reps); ok = true;
    } else if (e.kind === 'prod') {
      var p = clone(e.item);
      if (DB.getProduct(p.id)) p.id = uid('prod');
      var prods = DB.products(); prods.push(p); DB.saveProducts(prods); ok = true;
    }
    if (ok) { a.splice(i, 1); DB.saveTrash(a); }
    return ok;
  },
  trashDrop: function (i) {
    var a = DB.trash();
    if (i < 0 || i >= a.length) return;
    a.splice(i, 1); DB.saveTrash(a);
  },
  trashClear: function () { DB.saveTrash([]); },

  /* ---------- 自动快照（环形 3 份，1 最新） ---------- */
  snapSave: function (reason) {
    DB.init();
    if (DB._legacy) return false;
    try {
      var data = { products: DB.products(), templates: DB.templates(), reports: DB.reports() };
      var s1 = LS.get(K5_SNAP_ + 1, null), s2 = LS.get(K5_SNAP_ + 2, null);
      if (s2) LS.set(K5_SNAP_ + 3, s2);
      if (s1) LS.set(K5_SNAP_ + 2, s1);
      var rec = { at: Date.now(), reason: reason || '', appVersion: (window.RWS_VER || ''), data: data };
      if (!LS.set(K5_SNAP_ + 1, rec)) {
        /* 空间不足：丢最旧的两份再试一次，仍失败就放弃（不打扰用户） */
        RAW.del(K5_SNAP_ + 3); RAW.del(K5_SNAP_ + 2);
        LS.set(K5_SNAP_ + 1, rec);
      }
      return true;
    } catch (e) { return false; }
  },
  /* 每天首次打开自动拍一份 */
  snapDaily: function () {
    DB.init();
    if (DB._legacy) return;
    try {
      var s1 = LS.get(K5_SNAP_ + 1, null);
      var d0 = new Date(); d0.setHours(0, 0, 0, 0);
      if (s1 && s1.at >= d0.getTime()) return;
      if (!DB.reports().length && !DB.templates().length) return;
      DB.snapSave('每日自动快照');
    } catch (e) { }
  },
  snapList: function () {
    var out = [];
    for (var i = 1; i <= 3; i++) {
      var s = LS.get(K5_SNAP_ + i, null);
      if (!s || !s.data) continue;
      out.push({
        i: i, at: s.at || 0, reason: s.reason || '',
        products: (s.data.products || []).length, templates: (s.data.templates || []).length,
        reports: (s.data.reports || []).length
      });
    }
    return out;
  },
  snapRestore: function (i) {
    DB.init();
    var s = LS.get(K5_SNAP_ + i, null);
    if (!s || !s.data) return false;
    DB.snapSave('恢复快照前');
    var oldIds = Object.keys(DB._repRaw);
    LS.set(K5_PROD, s.data.products || []);
    LS.set(K5_TPL, s.data.templates || []);
    DB._repCache = null;
    DB._repRaw = {};
    DB.saveReports(s.data.reports || []);
    var keep = {};
    (s.data.reports || []).forEach(function (r) { if (r && r.id) keep[r.id] = 1; });
    oldIds.forEach(function (id) { if (!keep[id]) RAW.del(K5_REP_ + id); });
    return true;
  },

  /* ---------- 旧版数据清理 ---------- */
  hasLegacy: function () {
    if (!DB.isV5()) return false;
    try {
      return !!(localStorage.getItem(K_PROD) || localStorage.getItem(K_TPL) || localStorage.getItem(K_REP));
    } catch (e) { return false; }
  },
  dropLegacy: function () {
    var keys = [K_TPL, K_REP, K_SEED, K_PROD, K_PMIG, K_QCMIG, 'rws_seed_add'];
    keys.forEach(function (k) { RAW.del(k); });
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var k = localStorage.key(i);
        if (k && k.indexOf('rws4.backup.') === 0) localStorage.removeItem(k);
      }
    } catch (e) { }
    return true;
  }
};

/* ---------- 旧存储读取（迁移失败回退 / 迁移前旧数据） ---------- */
function legacyProdList() {
  var a = LS.get(K_PROD, null);
  if (!a || !a.length) {
    a = [defaultProduct()];
    LS.set(K_PROD, a);
  }
  return a;
}
function legacyTplList() {
  var a = LS.get(K_TPL, null);
  if (!a || !a.length) {
    a = seedTemplates();
    LS.set(K_TPL, a);
    LS.set(K_SEED, a.map(function (t) { return t.id; }));
    return tplFinish(a);
  }
  var have0 = {};
  a.forEach(function (t) { have0[t.id] = 1; });
  var doneAdd = LS.get('rws_seed_add', {}) || {};
  var add0 = seedTemplates().filter(function (t) {
    return SEED_ADD_NEW.indexOf(t.id) >= 0 && !have0[t.id] && !doneAdd[t.id];
  });
  if (add0.length) {
    a = a.concat(add0);
    LS.set(K_TPL, a);
    add0.forEach(function (t) { doneAdd[t.id] = 1; });
    LS.set('rws_seed_add', doneAdd);
  }
  if (!LS.get(K_SEED, null)) {
    var have = {};
    a.forEach(function (t) { have[t.id] = 1; });
    var add = seedTemplates().filter(function (t) { return !have[t.id]; });
    if (add.length) { a = a.concat(add); LS.set(K_TPL, a); }
    LS.set(K_SEED, a.map(function (t) { return t.id; }));
  }
  return tplFinish(a);
}
function migrateQcLayout(a) {
  if (LS.get(K_QCMIG, null)) return a;
  var ch = false;
  a.forEach(function (t) {
    if (!t || t.layout) return;
    if (t.id === 'tpl_qc_detail' || /品质明细/.test(t.name || '')) {
      t.layout = 'qc';
      t.paper = 'A4P';
      t.margin = 8;
      ch = true;
    }
  });
  if (ch) LS.set(K_TPL, a);
  LS.set(K_QCMIG, 1);
  return a;
}
function tplFinish(a) {
  /* 模板默认不归属产品：旧版自动补 productId 的迁移已停用 */
  return migrateQcLayout(migrateTplProducts(a));
}
function migrateTplProducts(a) {
  if (!LS.get(K_PMIG, null)) LS.set(K_PMIG, 1);
  return a;
}
