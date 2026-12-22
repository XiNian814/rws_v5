/* F37 汇总表取数逻辑验证：直接从 tools/sum_block.js 摘真实函数，核心计算用 core 的 fxColBad */
const fs = require('fs');
global.window = global;
require('/sdcard/Download/Operit/rws_v1/core/rws-core.js');

const SRC = fs.readFileSync('/sdcard/Download/Operit/rws_v1/tools/sum_block.js', 'utf8');
const code = SRC.slice(SRC.indexOf('function sumStat('), SRC.indexOf('function sumSheetHTML('));

function fxNum(v) { var x = parseFloat(v); return isFinite(x) ? x : 0; }
function fxHas(v) { return String(v == null ? '' : v).trim() !== ''; }
var fxColBad = window.RWS.fx.colBad;
eval(code);

var f = {
  cols: 2, times: [{ a: 't0' }, { a: 't1' }, { a: 't2' }, { a: 't3' }],
  mins: [100, 50, 200, '', '', 300, 400, 10],
  items: [
    { n: 'A', cs: [1, 2, '', 5, 7, '', '', 1] },
    { n: 'B', cs: ['', '', 10, '', '', '', '', ''] },
    { n: 'Z', cs: ['', '', '', '', '', '', '', ''] }
  ]
};
var bad = 0;
function eq(n, got, want) {
  if (String(got) !== String(want)) { console.log('FAIL ' + n + ': got=' + got + ' want=' + want); bad++; }
  else console.log('  ok ' + n + ' = ' + got);
}
var s0 = sumStat(f, 0), s1 = sumStat(f, 1), s2 = sumStat(f, 2), s3 = sumStat(f, 3);
eq('seg0.inn', s0.inn, 150); eq('seg0.good', s0.good, 147); eq('seg0.rate', s0.rate, '98%');
eq('seg1.inn', s1.inn, 200); eq('seg1.bad', s1.bad, 15); eq('seg1.good', s1.good, 185); eq('seg1.rate', s1.rate, '92.5%');
eq('seg2.inn', s2.inn, 300); eq('seg2.rate', s2.rate, '97.67%');
eq('seg3.inn', s3.inn, 410); eq('seg3.rate', s3.rate, '99.76%');
var tops = sumTopItems(f, 8);
eq('tops.len', tops.length, 2);
eq('tops[0]', tops[0].it.n, 'A');
eq('tops[1]', tops[1].it.n, 'B');
eq('A@seg2', sumItemCell(f, tops[0].it, 2), 7);
eq('A@seg1', sumItemCell(f, tops[0].it, 1), 5);
eq('B@seg0(空)', sumItemCell(f, tops[1].it, 0), '');
console.log(bad ? 'SUM_TEST_FAILED ' + bad : 'SUM_TEST_OK');