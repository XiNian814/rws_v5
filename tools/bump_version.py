#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""版本推进（唯一来源 = SRC/VERSION）
用法: bump_version.py [minor|major|patch] [--file PATH] [--print-only]
  minor/patch -> 第三段 +1
  major       -> 第二段 +1，第三段归零
"""
import sys, os

DEF = '/sdcard/Download/Operit/rws_v1/VERSION'
args = [a for a in sys.argv[1:] if not a.startswith('--')]
mode = (args[0] if args else 'minor').lower()
vf = DEF
print_only = False
for i, a in enumerate(sys.argv):
    if a == '--file' and i + 1 < len(sys.argv):
        vf = sys.argv[i + 1]
    if a == '--print-only':
        print_only = True

if not os.path.exists(vf):
    sys.stderr.write('NO_VERSION_FILE: %s\n' % vf)
    sys.exit(3)

cur = open(vf).read().strip().lstrip('vV')
a = [int(x) for x in cur.split('.')]
while len(a) < 3:
    a.append(0)
if mode == 'major':
    a = [a[0] + 1, 0, 0]
elif mode in ('minor', 'patch'):
    a = [a[0], a[1], a[2] + 1]
else:
    sys.stderr.write('bad mode: %s（可选 minor/major/patch）\n' % mode)
    sys.exit(2)
ver = '%d.%d.%d' % tuple(a)
if not print_only:
    open(vf, 'w').write(ver + '\n')
print(ver)