/* F37/F39 渲染实跑验证：把 sumSheetHTML 整条链路在 Node 里真跑一遍
   教训：语法检查过了、字符串断言过了，但运行时 fxColorSuffix 未定义直接白屏。
   这里 stub 掉 DOM/样式依赖，用真实函数 + 真实 core 计算，检查输出 HTML 的内容。
   F39 起数据来源改为「快照 + 源报表合计值」：良品数/不良品数/良率只在合计列有值。 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = global;
require(ROOT + '/core/rws-core.js');

const html = fs.readFileSync(ROOT + '/assets/index.html', 'utf8');

/* --- stub：只有 sumSheetHTML 用到的外部依赖 --- */
function esc(x) {
  return String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '"');
}
var PAPERS = {
  A4L: { key: 'A4L', w: 297, h: 210, size: 'A4 landscape' },
  A4P: { key: 'A4P', w: 210, h: 297, size: 'A4 portrait' }
};
var FONTS = { simsun: 'SimSun' };
var fxNum = function () { return RWS.fx.fxNum.apply(null, arguments); };
var fxHas = function () { return RWS.fx.fxHas.apply(null, arguments); };
var fxColBad = function () { return RWS.fx.fxColBad.apply(null, arguments); };
var fxColorSuffix = function () { return RWS.fx.fxColorSuffix.apply(null, arguments); };
var fxInnTotal = function () { return RWS.fx.fxInnTotal.apply(null, arguments); };
var fxAutoGoodText = function () { return RWS.fx.fxAutoGoodText.apply(null, arguments); };
var fxTotalBad = function () { return RWS.fx.fxTotalBad.apply(null, arguments); };
var fxRateText = function () { return RWS.fx.fxRateText.apply(null, arguments); };
var fxEnsure = function (r) { return r.fx; };
var fmtTime = function () { return '2026-12-12 09:11'; };
var autoShift = function () { return '白班'; };
var fxCutOff = function () { return '12/13 09:11'; };

var SRC = {
  id: 'rep1', no: '20261212-005', tplName: 'FX-品質明細報表', date: '2026-12-12',
  productName: 'FX2616', tplId: 'tplFX',
  values: {
    fx_date: '2026-12-12', fx_shift: '白班', fx_machine: 'FX2616',
    fx_process: '陽極檢包', fx_color: '银色 / A料', fx_cut: '12/13 09:11'
  },
  fx: {
    cols: 2,
    times: [{ a: '08:10-10:10', b: '20:10-22:10' }, { a: '10:10-12:10', b: '22:10-00:10' }],
    mins: [192, '', 176, ''],
    items: [
      { n: '小A碰', cs: [1, '', '', 3] },
      { n: '麻点', cs: [18, '', 4, ''] }
    ]
  }
};
var SRC_TPL = { id: 'tplFX', name: 'FX模板', logo: 'data:image/png;base64,LOGOFROMSRC' };
var DB = {
  __list: [SRC],
  reports: function () { return DB.__list; },
  getTpl: function (id) { return id === 'tplFX' ? SRC_TPL : null; }
};

/* core 的 fxColorSuffix 内部用注入的 esc，必须先 fxConfigure（App 启动时也做这一步） */
RWS.fxConfigure({
  PAPERS: PAPERS, FONTS: FONTS, esc: esc,
  T: function (k) { return k; },
  exportTpl: function (t) { return t; },
  logoFallback: function () { return ''; },
  fxEnsure: fxEnsure,
  autoShift: function () { return ''; },
  fxProductName: function () { return ''; }
});

/* eval 出来的函数会去全局作用域找依赖，先把 stub 挂到 global */
['esc', 'PAPERS', 'FONTS', 'fxNum', 'fxHas', 'fxColBad', 'fxColorSuffix', 'fxInnTotal',
  'fxAutoGoodText', 'fxTotalBad', 'fxRateText', 'fxEnsure', 'DB', 'autoShift', 'fxCutOff'].forEach(function (k) {
    global[k] = eval(k);
  });

/* 摘真实实现：sumSrcRep 起到 sumFillView 之前（sumStat/sumTopItems 也要，用于快照计算） */
const code = html.slice(html.indexOf('function sumSrcRep('), html.indexOf('function sumFillView('));
eval(code);

var bad = 0;
function ck(name, cond, extra) {
  if (cond) console.log('  ok ' + name);
  else { console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); bad++; }
}
function count(ss, sub) { return ss.split(sub).length - 1; }

const tpl = { layout: 'sum', paper: 'A4L', margin: 8, font: 'simsun', title: '检包段截止前八项品质明细', table: { linkRepId: 'rep1' } };
let out = '', err = '';
try { out = sumSheetHTML(tpl, { sumLink: 'rep1' }); } catch (e) { err = e.message; }
ck('渲染不抛异常', !err, err);
ck('无 undefined 字样', out.indexOf('undefined') < 0);
ck('标题正确', out.indexOf('检包段截止前八项品质明细') >= 0);
ck('已去掉时间段列', out.indexOf('08:10-10:10') < 0);
ck('纸张为 A4 纵向', out.indexOf('width:210mm') >= 0 && out.indexOf('min-height:297mm') >= 0);
ck('行首为颜色 /形态标签格', out.indexOf('>颜色 /形态</td>') >= 0);
ck('颜色/形态行有值', out.indexOf('>银色 / A料<') >= 0);
ck('一致时不输出表头行', out.indexOf('颜色 /形态</th>') < 0);
/* F53：不良项目区三列（不良项目 / 不良数 / 不良率） */
ck('不良项目区表头三列', out.indexOf('>不良项目<') >= 0 && out.indexOf('>不良数<') >= 0 && out.indexOf('>不良率<') >= 0);
ck('不良率按本组投入数计算', out.indexOf('5.98%') >= 0, '麻点 22/368 = 5.98%，实际输出里没有');
ck('不良率数值红色', out.indexOf('color:#c62828;font-weight:700">5.98%') >= 0);
ck('窄行跨三列整表', out.indexOf('colspan="3"') >= 0, '单组 3 列整表跨满');
ck('不良项目斑马纹', count(out, 'background:#f5f6f8') === 12, '4 行 × 3 格 = 12 处');
ck('固定八行不足留空', count(out, '<tr>') === 15, '颜色/4 汇总/窄行/表头/8 项目 = 15 行（无验证值不出验证行），实际 ' + count(out, '<tr>') + ' 行');
ck('不良项目前有窄行', out.indexOf('height:0.65mm') >= 0);
ck('窄行为上下双细线', out.indexOf('border-top:0.2mm solid #000') >= 0 && out.indexOf('border-bottom:0.2mm solid #000') >= 0);
ck('窄行跨越整表列', out.indexOf('colspan=') >= 0);
ck('窄行在不良项目上方', out.indexOf('height:0.65mm') < out.indexOf('>麻点</td>'));
ck('良品数数值绿色', out.indexOf('color:#0f7a3d;font-weight:700">342') >= 0);
ck('不良品数数值红色', out.indexOf('color:#c62828;font-weight:700">26') >= 0);
ck('第一列文字居中', count(out, 'text-align:left') === 0, '仍有 ' + count(out, 'text-align:left') + ' 处左对齐');
/* F55：验证改为人工填写值，没填就不出行 */
ck('无验证值不输出验证行', count(out, '>验证</td>') === 0);

/* 段值 */
ck('段值 192 不再出现', out.indexOf('>192<') < 0);
ck('段值 176 不再出现', out.indexOf('>176<') < 0);
ck('投入数 合计=368', out.indexOf('>368<') >= 0, '192+176');
/* 合计值 */
ck('良品数 合计=342', out.indexOf('>342<') >= 0, '368-26');
ck('不良品数 合计=26', out.indexOf('>26<') >= 0, '19+4+3');
ck('良率≈92.9%', out.indexOf('92.9') >= 0, '342/368');
/* 良品/不良/良率：只在合计列有值 → 出现次数 = 段数 + 1 = 3 */
ck('良品行只有一组', count(out, '>良品数</td>') === 1, '出现 ' + count(out, '>良品数</td>') + ' 次');
ck('良率行只有一组', count(out, '>良率</td>') === 1, '出现 ' + count(out, '>良率</td>') + ' 次');
/* 前八项 */
ck('项目名 麻点', out.indexOf('麻点') >= 0);
ck('不良段值 18 不再出现', out.indexOf('>18<') < 0);
ck('小A碰行合计=4', out.indexOf('>4<') >= 0);
ck('麻点 合计=22', out.indexOf('>22<') >= 0);
ck('排序：麻点(22) 在小A碰(4) 之前', out.indexOf('麻点') < out.indexOf('小A碰'));
ck('自身无logo时继承源模板', out.indexOf('LOGOFROMSRC') >= 0);

/* F44：两份报表颜色不同 → 两组列，各自填本组数值 */
var rb = JSON.parse(JSON.stringify(SRC));
rb.id = 'rep2'; rb.no = '20261212-006';
rb.values.fx_color = '黑色 / B料';
rb.values.fx_verify = '已確認';   /* F55：B 料组填了验证 → 汇总表按组输出验证行 */
rb.fx.mins = [100, '', 0, ''];
rb.fx.items = [{ n: '麻点', cs: [5, '', 0, ''] }];
DB.__list = [SRC, rb];
var outX = '';
try {
  outX = sumSheetHTML({ layout: 'sum', paper: 'A4P', margin: 8, font: 'simsun', title: 'X', table: { linkRepId: 'rep1' } }, { sumLink: 'rep1' });
} catch (ex) { err = ex.message; }
DB.__list = [SRC];
ck('有验证值按组输出', outX.indexOf('>验证</td>') > 0 && outX.indexOf('已確認') >= 0);
ck('验证行也按组出两格', count(outX, '>验证</td>') === 2);
ck('不一致时额外生成列', outX.indexOf('黑色 / B料') >= 0);
ck('多组也不出表头行', count(outX, '</th>') === 0);
ck('第二组颜色值在首行', count(outX, '>黑色 / B料</td>') === 1);
ck('第二组填本组投入', count(outX, '>100<') === 1, 'B 料的投入只出现在自己那列');
ck('第二组填本组项目值', count(outX, '>5<') === 2, 'B 料不良=5、麻点=5');
ck('第一组仍填本组投入', outX.indexOf('>368<') >= 0);
ck('各组各用自己行名', count(outX, '>麻点</td>') === 2 && count(outX, '>小A碰</td>') === 1,
  '麻点两组各一次=2，小A碰只有 A 料有=1，实际 ' + count(outX, '>麻点</td>') + ' / ' + count(outX, '>小A碰</td>'));
ck('多组也固定八行', count(outX, '<tr>') === 16, 'A 料 2 项、B 料 1 项 → 仍 8 行，实际 ' + count(outX, '<tr>') + ' 行');
ck('一致场景不额外生成列', out.indexOf('黑色 / B料') < 0);

/* F57：颜色 /形态 /验证 三要素分组 */
var rc = JSON.parse(JSON.stringify(SRC));
rc.id = 'rep3'; rc.no = '20261212-007';
rc.values.fx_color = '银色A料';   /* 与 SRC 的「银色 / A料」等价，只是没写分隔符 */
rc.fx.items = [{ n: '麻点', cs: [1, '', '', ''] }];
DB.__list = [SRC, rc];
var outY = '';
try {
  outY = sumSheetHTML({ layout: 'sum', paper: 'A4P', margin: 8, font: 'simsun', title: 'Y', table: { linkRepId: 'rep1' } }, { sumLink: 'rep1' });
} catch (ex2) { err = ex2.message; }
ck('等价写法合并为一组', count(outY, '颜色 /形态') === 1,
  '「银色 \\A料」与「银色A料」应同组，实际 ' + count(outY, '颜色 /形态') + ' 组');
var rd2 = JSON.parse(JSON.stringify(SRC));
rd2.id = 'rep4'; rd2.no = '20261212-008';
rd2.values.fx_verify = 'NG';
DB.__list = [SRC, rd2];
var outZ = '';
try {
  outZ = sumSheetHTML({ layout: 'sum', paper: 'A4P', margin: 8, font: 'simsun', title: 'Z', table: { linkRepId: 'rep1' } }, { sumLink: 'rep1' });
} catch (ex3) { err = ex3.message; }
DB.__list = [SRC];
ck('验证不同即不同组', count(outZ, '颜色 /形态') === 2);

var out3 = '';
try {
  out3 = sumSheetHTML({ paper: 'A4L', margin: 8, font: 'simsun', title: 'T', logo: 'data:image/png;base64,OWNLOGO', table: { linkRepId: 'rep1' } }, { sumLink: 'rep1' });
} catch (e3) { err = e3.message; }
ck('自身logo优先', out3.indexOf('OWNLOGO') >= 0 && out3.indexOf('LOGOFROMSRC') < 0);
ck('logo在标题前', out3.indexOf('OWNLOGO') < out3.indexOf('>T<'));
/* F43：同日 + 同产品 + 同模板的多份报表要合并计入 */
var r2 = JSON.parse(JSON.stringify(SRC));
r2.id = 'rep2'; r2.no = '20261212-006';
r2.fx.mins = [100, '', 0, ''];
r2.fx.items = [{ n: '麻点', cs: [5, '', 0, ''] }];
var rOld = JSON.parse(JSON.stringify(SRC));
rOld.id = 'rep3'; rOld.no = '20261212-007'; rOld.date = '2026-12-11';
DB.__list = [SRC, r2, rOld];
var outM = '';
try { outM = sumSheetHTML(tpl, { sumLink: 'rep1' }); } catch (e4) { err = e4.message; }
DB.__list = [SRC];
ck('多报表投入合计相加', outM.indexOf('>468<') >= 0, '368+100');
ck('多报表不良项目相加', outM.indexOf('>27<') >= 0, '麻点 22+5');
ck('不同日期不计入', outM.indexOf('>836<') < 0, '368+100+368 不该出现');
/* F52：抬头只留日期/班别/截止三栏，机种、制程、合计移除 */
ck('抬头有日期班别截止', outM.indexOf('日期：') >= 0 && outM.indexOf('班别：') >= 0 && outM.indexOf('截止：') >= 0);
ck('抬头无机种制程合计', outM.indexOf('机种：') < 0 && outM.indexOf('制程：') < 0 && outM.indexOf('份报表') < 0);

/* 快照优先：模板里已有 sumData 时，即使源报表数据变了也显示快照值 */
var tplSnap = {
  paper: 'A4L', margin: 8, font: 'simsun', title: 'S',
  table: {
    linkRepId: 'rep1',
    sumData: {
      at: 1765500000000, srcId: 'rep1', srcNo: '20261212-005', srcTplName: 'FX',
      meta: { date: '2026-12-12', shift: '白班', machine: 'FX2616', color: '', process: '檢包', cut: '12/13' },
      cols: 2, times: [{ a: 'A1', b: '' }], inn: ['999'],
      innTotal: '999', good: '888', bad: '111', rate: '88.89%',
      items: [{ n: '快照项目', total: '111', vals: ['111'] }]
    }
  }
};
var out4 = sumSheetHTML(tplSnap, { sumLink: 'rep1' });
ck('模板快照优先于源报表', out4.indexOf('>999<') >= 0 && out4.indexOf('>192<') < 0);
ck('快照项目名生效', out4.indexOf('快照项目') >= 0);
ck('快照良率生效', out4.indexOf('88.89%') >= 0);

/* 源报表缺失且无快照 */
let out2 = '', err2 = '';
try { out2 = sumSheetHTML({ paper: 'A4L', margin: 8, font: 'simsun', table: { linkRepId: 'nope' } }, {}); } catch (e2) { err2 = e2.message; }
ck('无源无快照时给提示', out2.indexOf('源报表已删除') >= 0);
ck('缺源也不抛异常', !err2, err2);

/* F59：生成汇总表时套用该产品下已有的前八项品质明细模板 */
var code59 = html.slice(html.indexOf('function sumFindTpl('), html.indexOf('/* F44：颜色/形态不一致时'));
eval(code59);
var sumTpls = [
  { id: 'tpX', name: '其它产品汇总', layout: 'sum', productId: 'pX' },
  { id: 'tp1', name: '前八项品质明细', layout: 'sum', productId: 'p1' },
  { id: 'tp2', name: '前八项品质明细（旧）', layout: 'sum', productId: 'p1' },
  { id: 'tpS', name: '标准报表', layout: 'std', productId: 'p1' }
];
DB.templates = function () { return sumTpls; };
var hitT = sumFindTpl({ productId: 'p1' });
ck('套用本产品已有汇总模板', !!hitT && hitT.id === 'tp2' && hitT.layout === 'sum', hitT && hitT.id);
ck('不套用其它产品的汇总模板', hitT && hitT.productId === 'p1');
var hitNone = sumFindTpl({ productId: 'pZZ' });
ck('本产品无汇总模板时不误套', hitNone === null, hitNone && hitNone.id);

/* F59：生成汇总表时套用该产品下已有的前八项品质明细模板 */
var code59 = html.slice(html.indexOf('function sumFindTpl('), html.indexOf('/* F44：颜色/形态不一致时'));
eval(code59);
var sumTpls = [
  { id: 'tpX', name: '其它产品汇总', layout: 'sum', productId: 'pX' },
  { id: 'tp1', name: '前八项品质明细', layout: 'sum', productId: 'p1' },
  { id: 'tp2', name: '前八项品质明细（旧）', layout: 'sum', productId: 'p1' },
  { id: 'tpS', name: '标准报表', layout: 'std', productId: 'p1' }
];
DB.templates = function () { return sumTpls; };
var hitT = sumFindTpl({ productId: 'p1' });
ck('套用本产品已有汇总模板', !!hitT && hitT.id === 'tp2' && hitT.layout === 'sum', hitT && hitT.id);
ck('不套用其它产品的汇总模板', hitT && hitT.productId === 'p1');
var hitNone = sumFindTpl({ productId: 'pZZ' });
ck('本产品无汇总模板时不误套', hitNone === null, hitNone && hitNone.id);

console.log(bad ? 'RENDER_TEST_FAILED ' + bad : 'RENDER_TEST_OK');
if (bad) process.exitCode = 1;