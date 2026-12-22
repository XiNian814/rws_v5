/* 跨文件引用检查（两道）
   ① index.html 里用到的 RWS.* / RWS.fx.* 必须在 core 里真的有定义。
   ② index.html 里调用的 fxXxx(...) 必须在 index 内有 function/var 声明，或 core 里有同名 function。
   起因：F37 用了 fxColorSuffix —— core 里没导出、index 里也没声明 → 运行时白屏
   「fxColorSuffix is not defined」。node --check 只管语法、snapshot 只管字符串是否存在，都抓不到。 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const core = fs.readFileSync(path.join(ROOT, 'core/rws-core.js'), 'utf8');
const html = fs.readFileSync(path.join(ROOT, 'assets/index.html'), 'utf8');

let bad = 0;

/* ---------- ① RWS.* 引用 ---------- */
const defined = new Set();
let m;
const assignRe = /RWS\.([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)\s*=/g;
while ((m = assignRe.exec(core))) defined.add(m[1] + '.' + m[2]);
const flatRe = /RWS\.([A-Za-z0-9_]+)\s*=(?!=)/g;
while ((m = flatRe.exec(core))) defined.add(m[1] + '.*');
const aliasBlocks = core.match(/var _fxAlias = \{[\s\S]*?\};/g) || [];
aliasBlocks.forEach(function (b) {
  const re = /([A-Za-z0-9_]+)\s*:\s*[A-Za-z0-9_]+/g;
  let k;
  while ((k = re.exec(b))) defined.add('fx.' + k[1]);
});

const used = new Map();
const useRe = /RWS\.([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)/g;
while ((m = useRe.exec(html))) {
  const key = m[1] + '.' + m[2];
  if (!used.has(key)) used.set(key, html.slice(0, m.index).split('\n').length);
}
console.log('--- ① core 导出引用 ---');
used.forEach(function (line, key) {
  const ns = key.split('.')[0];
  if (defined.has(key) || defined.has(ns + '.*')) {
    console.log('  [ok] RWS.' + key);
  } else {
    console.log('  [MISSING] RWS.' + key + '  (index.html 第 ' + line + ' 行，core 未定义/未导出)');
    bad++;
  }
});

/* ---------- ② index 内的 fx 前缀调用 ---------- */
function hasDecl(src, name) {
  return new RegExp('function\\s+' + name + '\\s*\\(').test(src) ||
    new RegExp('var\\s+' + name + '\\s*=').test(src) ||
    new RegExp('var\\s+' + name + '\\s*,').test(src);
}
const calls = new Map();
const callRe = /(?<![\w.])(fx[A-Za-z0-9_]+)\s*\(/g;   /* 排除 RWS.fxXxx( 这种带点号的成员调用 */
while ((m = callRe.exec(html))) {
  const name = m[1];
  const lineTxt = html.slice(html.lastIndexOf('\n', m.index) + 1, html.indexOf('\n', m.index));
  if (/function\s+$/.test(lineTxt.slice(0, lineTxt.indexOf(name)))) continue;   /* 自己的声明行 */
  if (!calls.has(name)) calls.set(name, html.slice(0, m.index).split('\n').length);
}
console.log('--- ② index 内 fx* 调用 ---');
calls.forEach(function (line, name) {
  if (hasDecl(html, name)) {
    console.log('  [ok] ' + name);
  } else if (hasDecl(core, name)) {
    console.log('  [MISSING-BRIDGE] ' + name + '  (core 有定义但 index 无桥接，第 ' + line + ' 行)');
    bad++;
  } else {
    console.log('  [UNDEFINED] ' + name + '  (core 与 index 都没有，第 ' + line + ' 行)');
    bad++;
  }
});

console.log(bad ? 'REFS_FAILED ' + bad : 'REFS_OK (' + used.size + ' 条导出引用 + ' + calls.size + ' 个 fx 函数调用全部落地)');
if (bad) process.exitCode = 1;