#!/usr/bin/env node
/**
 * check_html.js —— 报表工坊 HTML 结构闸门（零依赖）
 * 用法: node check_html.js <index.html>
 * 检查项：
 *  1) 标签栈配对（忽略 void 元素、自闭合、注释；script/style 内容不解析）
 *  2) 关键锚点存在性（版本变量、core 引入、render 函数、#app）
 *  3) 重复 id 提示（warning，不失败）
 * 退出码：0 通过 / 1 结构错误 / 2 锚点缺失
 */
const fs = require('fs');

const p = process.argv[2];
if (!p) { console.error('usage: node check_html.js <index.html>'); process.exit(1); }

let s = fs.readFileSync(p, 'utf8');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr']);
// 允许隐式结束的标签（HTML 规范宽容项，避免误报）
const OPTIONAL = new Set(['li', 'p', 'td', 'th', 'tr', 'option', 'dt', 'dd', 'tbody', 'thead']);

// --- 1. 遮蔽 script/style 内容（保留换行以维持行号） ---
function maskBlock(text, tag) {
  const re = new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'gi');
  return text.replace(re, (m, inner) => {
    const keep = m.slice(0, m.indexOf('>') + 1) + '<\/' + tag + '>';
    const nl = (inner.match(/\n/g) || []).length;
    return keep.slice(0, keep.indexOf('<\/')) + '\n'.repeat(nl) + keep.slice(keep.indexOf('<\/'));
  });
}
let t = maskBlock(s, 'script');
t = maskBlock(t, 'style');
t = t.replace(/<!--[\s\S]*?-->/g, m => '\n'.repeat((m.match(/\n/g) || []).length));

// --- 2. 标签栈 ---
const stack = [];
const errors = [];
let i = 0;
const tagRe = /<\/?([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
let m;
while ((m = tagRe.exec(t)) !== null) {
  const raw = m[0];
  const name = m[1].toLowerCase();
  const attrs = m[2] || '';
  const line = t.slice(0, m.index).split('\n').length;
  if (raw[1] === '/') {
    // 关闭标签
    let k = stack.length - 1;
    while (k >= 0 && stack[k].name !== name) k--;
    if (k < 0) {
      errors.push(`line ${line}: 多余关闭标签 </${name}>`);
      continue;
    }
    // 中间未闭合的标签
    for (let j = stack.length - 1; j > k; j--) {
      const open = stack[j];
      if (!OPTIONAL.has(open.name)) {
        errors.push(`line ${line}: <${open.name}>（line ${open.line}）未闭合就遇到 </${name}>`);
      }
    }
    stack.length = k;
  } else {
    if (VOID.has(name) || /\/\s*$/.test(attrs)) continue;
    stack.push({ name, line });
  }
}
for (const open of stack) {
  if (!OPTIONAL.has(open.name)) errors.push(`line ${open.line}: <${open.name}> 未闭合`);
}

// --- 3. 锚点 ---
const anchors = [
  ["window.RWS_VER", /window\.RWS_VER\s*=\s*'[^']*'/],
  ['core 引入', /<script src="core\/rws-core\.js"><\/script>/],
  ['#app 容器', /id="app"/],
  ['render 函数', /function render\s*\(/],
];
const missing = anchors.filter(([, re]) => !re.test(s)).map(([n]) => n);

// --- 4. 重复 id（warning） ---
const ids = {};
const idRe = /\sid="([^"]+)"/g;
let im;
while ((im = idRe.exec(t)) !== null) ids[im[1]] = (ids[im[1]] || 0) + 1;
const dupIds = Object.keys(ids).filter(k => ids[k] > 1);

console.log(`check_html: ${p}  size=${s.length}B  lines=${s.split('\n').length}`);
if (dupIds.length) console.log(`  [warn] 重复 id: ${dupIds.join(', ')}`);
if (missing.length) {
  console.error(`  [fail] 锚点缺失: ${missing.join(', ')}`);
}
if (errors.length) {
  console.error(`  [fail] 结构错误 ${errors.length} 处：`);
  errors.slice(0, 20).forEach(e => console.error('    ' + e));
  if (errors.length > 20) console.error('    ...');
}

if (errors.length) { console.error('HTML_STRUCT_FAILED'); process.exit(1); }
if (missing.length) { console.error('HTML_ANCHOR_FAILED'); process.exit(2); }
// --- 4. 资源存在性：script/link 的本地相对路径必须真实存在（防 assets/ 前缀重复导致整页白屏） ---
{
  const path = require('path');
  const dir = path.dirname(path.resolve(p));
  // 允许两处基目录：assets 目录本身，以及项目根（core/ 源码在项目根，由 build.sh 复制进 assets/core/）
  const bases = [dir, path.join(dir, '..')];
  const bad = [];
  const re = /<(?:script|link)[^>]*(?:src|href)="([^"]+)"/g;
  let m;
  while ((m = re.exec(s))) {
    const u = m[1];
    if (/^(https?:|data:|#)/.test(u)) continue;
    const rel = u.split('?')[0];
    if (!bases.some((b) => fs.existsSync(path.join(b, rel)))) bad.push(u);
  }
  if (bad.length) {
    console.error(`  [fail] 资源路径不存在（相对 ${dir}）: ${bad.join(', ')}`);
    process.exit(2);
  }
}
console.log('  [ok] 标签配对正常，锚点齐全' + (dupIds.length ? '（有重复 id）' : ''));
console.log('HTML_CHECK_OK');