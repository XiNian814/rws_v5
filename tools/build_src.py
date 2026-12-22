#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build_src.py — src/ 源码拼成单文件 assets/index.html（无打包器，纯 python）。"""
import io, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(ROOT, 'assets', 'index.html')

CSS_ORDER = ['tokens.css', 'components.css']
JS_ORDER = [
    '00-util.js', '01-store.js', '02-schema.js',
    '10-sheet-qc.js', '11-sheet-fx.js', '12-sheet-sum.js',
    '20-ui-base.js', '21-nav.js', '22-product-list.js', '23-dialog.js',
    '24-help.js', '25-reports-view.js', '26-design.js', '27-fill.js',
    '28-view-report.js', '29-export.js', '30-previews.js',
    '31-store-actions.js', '32-input.js', '33-actions.js',
    '35-import.js', '36-scan.js', '37-ocr.js', '90-route.js', '99-boot.js',
]

def rd(p):
    return io.open(p, encoding='utf-8').read()

def main():
    ver = rd(os.path.join(ROOT, 'VERSION')).strip()
    tpl = rd(os.path.join(SRC, 'index.template.html'))
    css = ''.join(rd(os.path.join(SRC, 'css', n)) for n in CSS_ORDER)
    js = ''.join(rd(os.path.join(SRC, 'js', n)) for n in JS_ORDER)
    assert css.endswith('\n') and js.endswith('\n'), 'chunk trailing newline missing'
    # 占位符所在行自带的换行由模板提供，这里去掉拼接体最后一个换行，保证与原文件逐字符一致
    out = tpl.replace('/*@INJECT_CSS@*/', css[:-1]).replace('/*@INJECT_JS@*/', js[:-1])
    out, n = re.subn(r"window\.RWS_VER='v[^']*'", "window.RWS_VER='v" + ver + "'", out)
    assert n == 1, 'RWS_VER anchor count=%d' % n
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    io.open(OUT, 'w', encoding='utf-8', newline='').write(out)
    print('BUILD_SRC_OK', OUT, len(out), 'bytes, ver=' + ver)

if __name__ == '__main__':
    main()
