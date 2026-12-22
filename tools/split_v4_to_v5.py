#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""一次性：把 rws_v1/assets/index.html 拆成 rws_v5/src/ 源码骨架（无损，断言逐字符一致）。"""
import io, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
S4 = '/sdcard/Download/Operit/rws_v1/assets/index.html'

text = io.open(S4, encoding='utf-8').read()
L = text.split('\n')

def seg(a, b):
    return '\n'.join(L[a-1:b]) + '\n'

# ---- 主脚本分区（文件行号，1-based 起始行）
JS_BOUND = [
    (752, '00-util.js'),
    (799, '01-store.js'),
    (924, '02-schema.js'),
    (1164, '10-sheet-qc.js'),
    (1537, '11-sheet-fx.js'),
    (2035, '12-sheet-sum.js'),
    (2601, '20-ui-base.js'),
    (2791, '21-nav.js'),
    (2858, '22-product-list.js'),
    (3001, '23-dialog.js'),
    (3065, '24-help.js'),
    (3266, '25-reports-view.js'),
    (3282, '26-design.js'),
    (3494, '27-fill.js'),
    (3612, '28-view-report.js'),
    (3638, '29-export.js'),
    (3928, '30-previews.js'),
    (3956, '31-store-actions.js'),
    (3995, '32-input.js'),
    (4166, '33-actions.js'),
    (5124, '35-import.js'),
    (5368, '36-scan.js'),
    (5633, '37-ocr.js'),
    (5820, '90-route.js'),
    (5910, '99-boot.js'),
]
JS_END = 5916

starts = [b for b, _ in JS_BOUND]
parts = []
for i, (b, name) in enumerate(JS_BOUND):
    e = (starts[i+1] - 1) if i + 1 < len(starts) else JS_END
    parts.append((name, seg(b, e)))
assert ''.join(t for _, t in parts) == seg(752, JS_END), 'JS split not lossless'

# ---- CSS 分区
css_all = seg(22, 714)
css_parts = [('tokens.css', seg(22, 57)), ('components.css', seg(58, 714))]
assert ''.join(t for _, t in css_parts) == css_all, 'CSS split not lossless'

# ---- 模板
T = L[:]
T[751:5916] = ['/*@INJECT_JS@*/']   # 正文 JS 内容（行752..5916）
T[21:714] = ['/*@INJECT_CSS@*/']      # CSS 内容（行22..714）
tpl = '\n'.join(T)
# 占位符两侧的 '\n' 由模板提供，替换体不带尾换行，才能逐字符还原原文
css_region = seg(22, 714)[:-1]
js_region = seg(752, JS_END)[:-1]
assert tpl.replace('/*@INJECT_CSS@*/', css_region).replace('/*@INJECT_JS@*/', js_region) == text, 'template roundtrip not equal'

os.makedirs(os.path.join(SRC, 'css'), exist_ok=True)
os.makedirs(os.path.join(SRC, 'js'), exist_ok=True)
io.open(os.path.join(SRC, 'index.template.html'), 'w', encoding='utf-8').write(tpl)
for n, t in css_parts:
    io.open(os.path.join(SRC, 'css', n), 'w', encoding='utf-8').write(t)
for n, t in parts:
    io.open(os.path.join(SRC, 'js', n), 'w', encoding='utf-8').write(t)
print('SPLIT_OK', len(parts), 'js chunks,', len(css_parts), 'css files')
