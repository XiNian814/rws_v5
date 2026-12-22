/* ===================== 常量 ===================== */
var PAPERS = {
  A4L: { key: 'A4L', name: 'A4 横向', w: 297, h: 210, size: 'A4 landscape' },
  A4P: { key: 'A4P', name: 'A4 纵向', w: 210, h: 297, size: 'A4 portrait' },
  A5L: { key: 'A5L', name: 'A5 横向', w: 210, h: 148, size: 'A5 landscape' },
  A5P: { key: 'A5P', name: 'A5 纵向', w: 148, h: 210, size: 'A5 portrait' }
};
/* ============ 维度体系（与物料管理系统同口径） ============ */
var DIMS = [
  { k: 'line', name: '产品线' },
  { k: 'model', name: '机型' },
  { k: 'status', name: '状态' },
  { k: 'color', name: '颜色' },
  { k: 'form', name: '形态' },
  { k: 'batch', name: '批次' },
  { k: 'warehouse', name: '仓库' },
  { k: 'date', name: '日期' }
];
var DIM_ENUMS = {
  model: ['X100', 'X200', 'A1', 'A2'],
  status: ['合格', '待检', '不良'],
  color: ['黑色', '白色', '蓝色', '灰色'],
  form: ['成品', '半成品', '原材料'],
  warehouse: ['成品仓', '物料仓', '待检仓'],
  batch: [],
  date: []
};
var FONTS = {
  simsun: '"SimSun","Songti SC","宋体",serif',
  kai: '"KaiTi","STKaiti","楷体",serif',
  hei: '"Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif'
};
var FONT_NAMES = { simsun: '宋体（公文）', kai: '楷体', hei: '黑体' };
var FTYPES = [['text', '单行文本'], ['textarea', '多行文本'], ['number', '数字'], ['date', '日期'], ['select', '下拉选择'], ['checkbox', '勾选']];
var CTYPES = [['text', '文本'], ['number', '数字'], ['date', '日期']];

function newTemplate() {
  return {
    id: uid('tpl'), name: '未命名模板', desc: '', productId: '', prodIds: [],
    paper: 'A4L', margin: 12,
    title: '未命名报表', subtitle: '', showNo: true, noLabel: '№', noValue: '',
    font: 'simsun', fontSize: 14, titleSize: 30, titleLetter: 8, accent: '#c00000', logo: '',
    fields: [],
    table: { enabled: true, rows: 8, autoNo: true, sumLabel: '合计', caption: '', columns: [] },
    dim: { enabled: false, dims: ['model'], metrics: [{ id: 'm_qty', label: '数量', on: true }], filters: { line: '', from: '', to: '' } },
    footer: { note: '', signs: ['制表人', '审核人'], stub: '' },
    createdAt: Date.now(), updatedAt: Date.now()
  };
}
function dimName(k) {
  for (var i = 0; i < DIMS.length; i++) if (DIMS[i].k === k) return DIMS[i].name;
  return k;
}
function prodMachines(pid) {          /* F20：产品维护的机种清单（复用 enums.model） */
  var p = pid ? DB.getProduct(pid) : null;
  var a = (p && p.enums && p.enums.model) || [];
  return a.filter(function (x) { return String(x || '').trim() !== ''; });
}
function dimOptions(k, productId) {
  if (k === 'line') return DB.products().map(function (p) { return p.name; });
  var prod = productId ? DB.getProduct(productId) : null;
  var own = prod && prod.enums && Array.isArray(prod.enums[k]) ? prod.enums[k] : null;
  if (own && own.length) return own;
  return DIM_ENUMS[k] || [];
}
function dimColsOf(tpl) {
  var d = tpl.dim || {};
  return (d.dims || []).slice(0, 3);
}
function materializeDim(tpl) {
  var d = tpl.dim || {};
  if (!d.enabled) return;
  var dims = dimColsOf(tpl);
  var mets = (d.metrics || []).filter(function (m) { return m.on !== false && m.label; });
  var cols = dims.map(function (k, i) {
    return { id: 'd_' + k, label: dimName(k), type: 'text', weight: i === 0 ? 2.2 : 1.6,
      align: i === 0 ? 'left' : 'center', sum: false, seq: false, dim: k };
  });
  mets.forEach(function (m) {
    cols.push({ id: m.id, label: m.label, type: 'number', weight: 1.4, align: 'right', sum: true, metric: true });
  });
  if (!cols.length) cols = [{ id: 'd_no', label: '项目', type: 'text', weight: 2.4, align: 'left', sum: false }];
  tpl.table = tpl.table || {};
  tpl.table.enabled = true;
  tpl.table.columns = cols;
}
function newField() {
  return { id: uid('f'), label: '新字段', type: 'text', width: 6, required: false, options: '', placeholder: '' };
}
function newColumn() {
  return { id: uid('c'), label: '新列', type: 'text', weight: 1, align: 'center', sum: false, seq: false };
}

function seedTemplates() {
  var t1 = newTemplate();
  t1.id = 'tpl_in_stock';
  t1.name = '入库单';
  t1.desc = '供货单位入库登记，含品名规格、数量单位，A4 横向三联样式';
  t1.title = '入库单';
  t1.noLabel = '№'; t1.noValue = '0053903';
  t1.titleSize = 32; t1.titleLetter = 16;
  t1.fields = [
    { id: 'f_supplier', label: '供货单位', type: 'text', width: 5, required: true, options: '', placeholder: '' },
    { id: 'f_date', label: '日期', type: 'date', width: 4, required: false, options: '', placeholder: '' },
    { id: 'f_person', label: '送货人', type: 'text', width: 3, required: false, options: '', placeholder: '' }
  ];
  t1.table = {
    enabled: true, rows: 8, autoNo: true, sumLabel: '合计', caption: '',
    columns: [
      { id: 'c_seq', label: '序号', type: 'text', weight: 0.8, align: 'center', sum: false, seq: true },
      { id: 'c_name', label: '品名规格', type: 'text', weight: 3, align: 'left', sum: false, seq: false },
      { id: 'c_qty', label: '数量', type: 'number', weight: 1, align: 'center', sum: true, seq: false },
      { id: 'c_unit', label: '单位', type: 'text', weight: 1, align: 'center', sum: false, seq: false },
      { id: 'c_use', label: '用途/去向', type: 'text', weight: 2, align: 'left', sum: false, seq: false },
      { id: 'c_remark', label: '备注', type: 'text', weight: 2, align: 'left', sum: false, seq: false }
    ]
  };
  t1.footer = { note: '第一联存根（白）　第二联仓库（红）　第三联财务（黄）', signs: ['送货人', '验收员', '仓库主管'], stub: '' };

  var t2 = newTemplate();
  t2.id = 'tpl_check';
  t2.name = '设备点检表';
  t2.desc = '每日/每周设备点检记录，带勾选结果与异常备注';
  t2.title = '设备点检表';
  t2.paper = 'A4L';
  t2.titleSize = 30; t2.titleLetter = 12;
  t2.fields = [
    { id: 'f_line', label: '产线/区域', type: 'text', width: 3, required: true, options: '', placeholder: '' },
    { id: 'f_dev', label: '设备名称', type: 'text', width: 3, required: true, options: '', placeholder: '' },
    { id: 'f_code', label: '设备编号', type: 'text', width: 3, required: false, options: '', placeholder: '' },
    { id: 'f_date2', label: '点检日期', type: 'date', width: 3, required: true, options: '', placeholder: '' }
  ];
  t2.table = {
    enabled: true, rows: 10, autoNo: true, sumLabel: '', caption: '',
    columns: [
      { id: 'c_seq2', label: '序号', type: 'text', weight: 0.7, align: 'center', sum: false, seq: true },
      { id: 'c_item', label: '点检项目', type: 'text', weight: 3, align: 'left', sum: false, seq: false },
      { id: 'c_std', label: '标准/要求', type: 'text', weight: 3, align: 'left', sum: false, seq: false },
      { id: 'c_res', label: '结果(O/×)', type: 'text', weight: 1.2, align: 'center', sum: false, seq: false },
      { id: 'c_ng', label: '异常描述与处理', type: 'text', weight: 3, align: 'left', sum: false, seq: false }
    ]
  };
  t2.footer = { note: '说明：结果栏合格填「○」，不合格填「×」并在异常栏注明处理措施。', signs: ['点检人', '班长', '设备主管'], stub: '' };

  var t3 = newTemplate();
  t3.id = 'tpl_month';
  t3.name = '月度汇总报表';
  t3.desc = 'A4 纵向，适用于产量/费用等月度汇总，含合计行';
  t3.title = '月度汇总报表';
  t3.paper = 'A4P';
  t3.margin = 15;
  t3.titleSize = 26; t3.titleLetter = 6; t3.fontSize = 13;
  t3.fields = [
    { id: 'f_month', label: '统计月份', type: 'text', width: 4, required: true, options: '', placeholder: '2026-12' },
    { id: 'f_dept2', label: '部门', type: 'text', width: 4, required: true, options: '', placeholder: '' },
    { id: 'f_maker', label: '制表人', type: 'text', width: 4, required: false, options: '', placeholder: '' }
  ];
  t3.table = {
    enabled: true, rows: 12, autoNo: true, sumLabel: '合计', caption: '',
    columns: [
      { id: 'c_seq3', label: '序号', type: 'text', weight: 0.7, align: 'center', sum: false, seq: true },
      { id: 'c_proj', label: '项目', type: 'text', weight: 3, align: 'left', sum: false, seq: false },
      { id: 'c_spec', label: '规格', type: 'text', weight: 2, align: 'left', sum: false, seq: false },
      { id: 'c_num', label: '数量', type: 'number', weight: 1.2, align: 'right', sum: true, seq: false },
      { id: 'c_price', label: '单价', type: 'number', weight: 1.2, align: 'right', sum: false, seq: false },
      { id: 'c_amt', label: '金额', type: 'number', weight: 1.4, align: 'right', sum: true, seq: false }
    ]
  };
  t3.footer = { note: '注：本表数据来源于各工序日报汇总，如有差异请在备注中说明。', signs: ['制表', '审核', '批准'], stub: '' };

  var t4 = newTemplate();
  t4.id = 'tpl_qc_detail';
  t4.name = '品质明细报表';
  t4.desc = '来料/制程/成品检验明细，含判定与不良原因，A4 横向';
  t4.title = '品质明细报表';
  t4.paper = 'A4L';
  t4.margin = 12;
  t4.titleSize = 30; t4.titleLetter = 10; t4.fontSize = 13;
  t4.fields = [
    { id: 'f_prod', label: '产品名称/型号', type: 'text', width: 5, required: true, options: '', placeholder: '' },
    { id: 'f_lot', label: '批次号', type: 'text', width: 4, required: true, options: '', placeholder: '' },
    { id: 'f_qcday', label: '检验日期', type: 'date', width: 3, required: true, options: '', placeholder: '' },
    { id: 'f_kind', label: '检验类别', type: 'select', width: 4, required: false, options: 'IQC 来料检验,IPQC 制程检验,FQC 成品检验,OQC 出货检验', placeholder: '' },
    { id: 'f_sample', label: '抽样数', type: 'number', width: 2, required: false, options: '', placeholder: '' },
    { id: 'f_bad', label: '不良数', type: 'number', width: 2, required: false, options: '', placeholder: '' },
    { id: 'f_qcman', label: '检验员', type: 'text', width: 4, required: false, options: '', placeholder: '' }
  ];
  t4.table = {
    enabled: true, rows: 10, autoNo: true, sumLabel: '', caption: '',
    columns: [
      { id: 'c_qseq', label: '序号', type: 'text', weight: 0.6, align: 'center', sum: false, seq: true },
      { id: 'c_qitem', label: '检验项目', type: 'text', weight: 2.2, align: 'left', sum: false, seq: false },
      { id: 'c_qstd', label: '标准/规格要求', type: 'text', weight: 2.8, align: 'left', sum: false, seq: false },
      { id: 'c_qval', label: '实测值', type: 'text', weight: 1.6, align: 'center', sum: false, seq: false },
      { id: 'c_qres', label: '判定', type: 'text', weight: 0.9, align: 'center', sum: false, seq: false },
      { id: 'c_qng', label: '不良原因/处理措施', type: 'text', weight: 2.6, align: 'left', sum: false, seq: false }
    ]
  };
  t4.footer = { note: '注：判定合格填「√」，不合格填「×」；不合格项须写明不良原因与处理措施。', signs: ['检验员', '品质主管', '审核'], stub: '' };
  var t5 = newTemplate();
  t5.id = 'tpl_fx_qc';
  t5.name = 'FX阳极检包品质明细';
  t5.desc = '阳极检包六时段×可重工/不可重工，54 项不良明细，A4 纵向';
  t5.title = 'FX阳极检包品质明细';
  t5.layout = 'fx';
  t5.paper = 'A4P';
  t5.margin = 8;
  t5.titleSize = 26; t5.titleLetter = 4; t5.fontSize = 11;
  t5.fields = [];
  t5.table = { enabled: false, rows: 0, autoNo: false, sumLabel: '', caption: '', columns: [] };
  t5.footer = { note: '', signs: [], stub: '' };
  var out = [t1, t2, t3, t4, t5];
  var docs = [
    ['tpl_out_stock', '出库单', '仓库物资出库登记，A4 横向', '领用单位', ['领料人', '仓库主管', '审核']],
    ['tpl_requisition', '领料单', '生产领料申请与发放凭据', '领用部门', ['领料人', '发料人', '部门主管']],
    ['tpl_issue', '发料单', '仓库发料凭据，与领料单对应', '领用单位', ['发料人', '领料人', '仓库主管']],
    ['tpl_batching', '配料单', '配料/称量记录，可留档追溯', '生产批次', ['配料人', '复核人', '班长']]
  ];
  docs.forEach(function (d) {
    var t = newTemplate();
    t.id = d[0];
    t.name = d[1];
    t.desc = d[2];
    t.title = d[1];
    t.titleSize = 32;
    t.titleLetter = 16;
    t.noValue = '';
    t.fields = [
      { id: 'f_unit', label: d[3], type: 'text', width: 5, required: true, options: '', placeholder: '' },
      { id: 'f_date', label: '日期', type: 'date', width: 4, required: false, options: '', placeholder: '' },
      { id: 'f_person', label: '经办人', type: 'text', width: 3, required: false, options: '', placeholder: '' }
    ];
    t.table = clone(t1.table);
    t.footer = { note: '', signs: d[4], stub: '' };
    out.push(t);
  });

  return out;
}

