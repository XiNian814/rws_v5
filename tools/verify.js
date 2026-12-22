#!/usr/bin/env node
/**
 * verify.js —— 报表工坊 core 单测（零依赖，node 环境）
 * 用法: node verify.js [corePath]
 * 覆盖：RWS 暴露、logoMaskPath 轮廓正确性、边界（空 mask / 全填充 / 单像素）、
 *       index.html 关键函数静态存在性
 * 退出码 0 通过 / 1 失败
 */
const fs = require('fs');
const path = require('path');

const CORE = process.argv[2] || '/sdcard/Download/Operit/rws_v1/core/rws-core.js';
const cands = [
  path.join(path.dirname(CORE), '..', 'index.html'),          // proj/assets/core -> proj/assets/index.html
  path.join(path.dirname(path.dirname(CORE)), 'assets', 'index.html'), // SRC/core -> SRC/assets/index.html
];
const HTML = cands.find(f => fs.existsSync(f)) || cands[0];

let fail = 0;
function ok(name, cond, extra) {
  if (cond) { console.log('  [ok] ' + name + (extra ? ' — ' + extra : '')); }
  else { console.error('  [FAIL] ' + name + (extra ? ' — ' + extra : '')); fail++; }
}

// ---- 1. 加载 core（IIFE 参数为 window）----
if (!fs.existsSync(CORE)) { console.error('NO_CORE ' + CORE); process.exit(1); }
const sandbox = {};
const src = fs.readFileSync(CORE, 'utf8');
try {
  new Function('window', src)(sandbox);
} catch (e) {
  console.error('CORE_LOAD_FAILED: ' + e.message);
  process.exit(1);
}
const RWS = sandbox.RWS || {};
ok('RWS 命名空间暴露', !!sandbox.RWS);
ok('RWS.logoMaskPath 是函数', typeof RWS.logoMaskPath === 'function');
ok('RWS.logoSvgText 是函数', typeof RWS.logoSvgText === 'function');
ok('RWS.version 为字符串', typeof RWS.version === 'string');

const mpath = RWS.logoMaskPath;
if (typeof mpath !== 'function') { console.error('VERIFY_ABORT'); process.exit(1); }

function mkMask(W, H, fn) {
  const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fn(x, y)) m[y * W + x] = 1;
  return m;
}
const countPaths = s => (s.match(/Z/g) || []).length;

// ---- 2. 空 mask ----
let p = mpath(mkMask(20, 10, () => false), 20, 10, 0.7);
ok('空 mask → 无路径', p === '' || countPaths(p) === 0, JSON.stringify(String(p).slice(0, 20)));

// ---- 3. 实心矩形 ----
p = mpath(mkMask(20, 10, (x, y) => x > 4 && x < 16 && y > 2 && y < 8), 20, 10, 0.7);
ok('实心矩形 → 1 条闭合路径', countPaths(p) === 1, 'paths=' + countPaths(p));
ok('实心矩形路径以 M 开头', /^\s*M/.test(p));
ok('路径坐标在亚像素范围(0~' + 2 * 20 + ')',
  !/M\s*(-|2[1-9]|[3-9]\d)\b/.test(p), 'snippet=' + p.slice(0, 40));

// ---- 4. 全填充 ----
p = mpath(mkMask(8, 8, () => true), 8, 8, 0.7);
ok('全填充 → 1 条路径', countPaths(p) === 1, 'paths=' + countPaths(p));

// ---- 5. 单像素 ----
p = mpath(mkMask(6, 6, (x, y) => x === 3 && y === 3), 6, 6, 0.7);
ok('单像素 → 0 或 1 条路径（碎片过滤）', countPaths(p) <= 1, 'paths=' + countPaths(p));

// ---- 6. 两个分离方块 ----
p = mpath(mkMask(30, 10, (x, y) => ((x > 2 && x < 9) || (x > 20 && x < 27)) && y > 2 && y < 8), 30, 10, 0.7);
ok('两个分离方块 → 2 条路径', countPaths(p) === 2, 'paths=' + countPaths(p));

// ---- 7. 确定性（同输入同输出）----
const m1 = mkMask(16, 16, (x, y) => (x + y) % 3 === 0);
ok('确定性：两次调用结果一致', mpath(m1, 16, 16, 0.7) === mpath(m1, 16, 16, 0.7));

// ---- 8. index.html 静态断言 ----
if (fs.existsSync(HTML)) {
  const h = fs.readFileSync(HTML, 'utf8');
  ok('index.html 无残留 logoSvgText 定义', !/function logoSvgText\s*\(/.test(h));
  ok('index.html 调用 RWS.logoSvgText 2 处', (h.match(/RWS\.logoSvgText\(/g) || []).length === 2,
    'n=' + (h.match(/RWS\.logoSvgText\(/g) || []).length);
  ok('index.html 引入 core（assets 相对路径）', h.includes('src="core/rws-core.js"'));
} else {
  console.log('  [skip] 未找到 index.html（' + HTML + '）');
}

if (fail) { console.error('VERIFY_FAILED (' + fail + ')'); process.exit(1); }
console.log('VERIFY_OK');