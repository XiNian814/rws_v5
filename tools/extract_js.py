#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 index.html 抽出内联 JS 做 node --check 语法闸门"""
import re, sys

p = sys.argv[1] if len(sys.argv) > 1 else '/tmp/rwsbuild/proj/assets/index.html'
out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/rwsbuild/_check.js'
s = open(p, encoding='utf-8').read()
blocks = []
for m in re.finditer(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', s, re.S):
    body = m.group(1)
    if body.strip():
        blocks.append(body)
if not blocks:
    print('NO_INLINE_JS')
    sys.exit(1)
open(out, 'w', encoding='utf-8').write('\n;\n'.join(blocks))
print('blocks', len(blocks), 'bytes', sum(len(b) for b in blocks))