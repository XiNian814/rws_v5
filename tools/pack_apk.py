#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""pack_apk.py — 应急链打包（无 aapt2/javac 时使用）

以已签名 APK 为基底：
  1. 替换 assets/index.html（F22 版额外注入 <link href="f22.css"> 并追加 assets/f22.css）
  2. 二进制改写 AndroidManifest.xml 的 versionCode / versionName（重建字符串池）
  3. 重写 zip：保持条目顺序与压缩方式，剔除 META-INF/*，STORED 条目 4 字节对齐
  4. 自检输出（manifest 回读、index 版本、f22 隔离、对齐、zip testzip）

签名由 apksigner 另行完成（本脚本输出未签名 APK）。

用法：
  python3 tools/pack_apk.py --base 4.0.71.apk --out out.apk \
      --index assets/index.html --f22-css src/css/f22.css \
      --version-name 5.0.0 --version-code 50000
"""
import argparse
import hashlib
import os
import struct
import sys
import zipfile

AXML = b'\x03\x00\x08\x00'
CHUNK_POOL = 0x0001
CHUNK_START_ELEM = 0x0102
ANCHOR = '<script>window.RWS_VER'
F22_LINK = '<link rel="stylesheet" href="f22.css">\n'


# ---------------- AndroidManifest.xml（二进制 AXML） ----------------
def parse_pool_strings(data, p):
    """返回 (strings, header_tuple)；p 为字符串池块起点。"""
    pt, phs, psz, sc, stc, flags, sstart, ststart = struct.unpack_from('<HHIIIIII', data, p)
    if pt != CHUNK_POOL:
        raise SystemExit('manifest: bad string pool chunk')
    utf8 = bool(flags & 0x100)
    strs = []
    for i in range(sc):
        off = struct.unpack_from('<I', data, p + phs + i * 4)[0]
        q = p + sstart + off
        if utf8:
            n = data[q]
            q += 1
            if n & 0x80:
                q += 1
            ln = data[q]
            q += 1
            if ln & 0x80:
                ln = ((ln & 0x7F) << 8) | data[q]
                q += 1
            strs.append(data[q:q + ln].decode('utf-8'))
        else:
            ln = struct.unpack_from('<H', data, q)[0]
            q += 2
            strs.append(data[q:q + ln * 2].decode('utf-16-le'))
    return strs, (phs, psz, sc, stc, flags, sstart)


def encode_pool(strings, flags):
    """按原标志（UTF-8/UTF-16）重建字符串池块。"""
    utf8 = bool(flags & 0x100)
    offs = []
    blob = bytearray()
    for s in strings:
        offs.append(len(blob))
        if utf8:
            u8 = s.encode('utf-8')
            n16 = len(s.encode('utf-16-le')) // 2
            if n16 > 0x7F:
                blob += bytes([0x80 | (n16 >> 8), n16 & 0xFF])
            else:
                blob += bytes([n16])
            if len(u8) > 0x7F:
                blob += bytes([0x80 | (len(u8) >> 8), len(u8) & 0xFF])
            else:
                blob += bytes([len(u8)])
            blob += u8 + b'\x00'
        else:
            u16 = s.encode('utf-16-le')
            n = len(u16) // 2
            if n > 0x7FFF:
                blob += struct.pack('<HH', 0x8000 | (n >> 16), n & 0xFFFF)
            else:
                blob += struct.pack('<H', n)
            blob += u16 + b'\x00\x00'
    while len(blob) % 4:
        blob += b'\x00'
    sstart = 28 + len(strings) * 4
    size = sstart + len(blob)
    out = bytearray()
    out += struct.pack('<HHIIIIII', CHUNK_POOL, 28, size, len(strings), 0, flags, sstart, 0)
    for o in offs:
        out += struct.pack('<I', o)
    out += blob
    return bytes(out)


def manifest_attrs(rest, strs):
    """扫描元素块，产出 (元素名, 属性名, dataType, data, data绝对偏移) 用于回读校验。"""
    res = []
    q = 0
    while q < len(rest):
        ct, ch, cs = struct.unpack_from('<HHI', rest, q)
        if ct == CHUNK_START_ELEM:
            ns, nm = struct.unpack_from('<II', rest, q + 16)
            astart, asize, acount = struct.unpack_from('<HHH', rest, q + 24)
            ename = strs[nm] if nm != 0xFFFFFFFF else ''
            for i in range(acount):
                ao = q + 16 + astart + i * asize
                ans, anm, araw, asz, ares, adt, adv = struct.unpack_from('<IIIHBBI', rest, ao)
                res.append((ename, strs[anm], adt, adv, ao + 16))
        q += cs
    return res


def patch_manifest(data, old_name, new_name, old_code, new_code):
    t, hs, total = struct.unpack_from('<HHI', data, 0)
    if t != 0x0003 or hs != 8 or total != len(data):
        raise SystemExit('manifest: bad XML chunk header')
    strs, (phs, psz, sc, stc, flags, sstart) = parse_pool_strings(data, hs)
    rest = bytearray(data[hs + psz:])

    # 自检：不替换内容时重建字符串池必须与原池逐字节一致
    if encode_pool(strs, flags) != data[hs:hs + psz]:
        raise SystemExit('manifest: string pool roundtrip mismatch')

    hits = [i for i, s in enumerate(strs) if s == old_name]
    if not hits:
        raise SystemExit('manifest: versionName %r not in pool' % old_name)
    for i in hits:
        strs[i] = new_name
    new_pool = encode_pool(strs, flags)

    # 改 versionCode（4 字节 int，原位）
    attrs = manifest_attrs(rest, strs)
    done_code = False
    for ename, aname, adt, adv, off in attrs:
        if ename == 'manifest' and aname == 'versionCode':
            if adv != old_code:
                raise SystemExit('manifest: versionCode=%d != %d' % (adv, old_code))
            if adt != 0x10:
                raise SystemExit('manifest: versionCode type != INT_DEC')
            struct.pack_into('<I', rest, off, new_code)
            done_code = True
    if not done_code:
        raise SystemExit('manifest: versionCode attr not found')

    out = bytearray()
    out += struct.pack('<HHI', 0x0003, 8, 8 + len(new_pool) + len(rest))
    out += new_pool
    out += rest
    return bytes(out)


def read_manifest_versions(mdata):
    """回读 manifest：返回 (versionCode, versionName)。"""
    t, hs, total = struct.unpack_from('<HHI', mdata, 0)
    if t != 0x0003:
        raise SystemExit('verify: bad XML chunk')
    strs, (phs, psz, sc, stc, flags, sstart) = parse_pool_strings(mdata, hs)
    rest = mdata[hs + psz:]
    code = None
    name = None
    for ename, aname, adt, adv, off in manifest_attrs(rest, strs):
        if ename != 'manifest':
            continue
        if aname == 'versionCode':
            code = adv
        elif aname == 'versionName':
            name = strs[adv]
    return code, name


# ---------------- zip 组装 ----------------
def _write_entry(zw, f, name, data, date_time, external_attr, create_system, ct, align):
    zi = zipfile.ZipInfo(name, date_time)
    zi.compress_type = ct
    zi.external_attr = external_attr
    zi.create_system = create_system
    if ct == zipfile.ZIP_STORED and align:
        off = f.tell()
        base = off + 30 + len(name.encode('utf-8'))
        need = (4 - (base % 4)) % 4
        if need:
            need += 4  # 额外字段头 4 字节
            zi.extra = struct.pack('<HH', 0xFFFF, need - 4) + b'\x00' * (need - 4)
    zw.writestr(zi, data)


def build_zip(base_path, out_path, replacements, additions):
    """replacements: name -> (bytes, compress_type, align)
    additions:    name -> (bytes, compress_type, after_name)"""
    zin = zipfile.ZipFile(base_path)
    with open(out_path, 'wb') as f:
        zw = zipfile.ZipFile(f, 'w', zipfile.ZIP_DEFLATED)
        for info in zin.infolist():
            name = info.filename
            if name.startswith('META-INF/'):
                continue
            data, ct, align = replacements.get(name, (None, None, None))
            if data is None and name == 'assets/f22.css':
                continue  # 通用版一律不带 f22.css
            if data is None:
                data = zin.read(name)
                ct = info.compress_type
                align = ct == zipfile.ZIP_STORED
            _write_entry(zw, f, name, data, info.date_time, info.external_attr,
                         info.create_system, ct, align)
            for aname, (adata, act, aafter) in additions.items():
                if aafter == name:
                    _write_entry(zw, f, aname, adata, info.date_time, (0o100644 << 16), 0,
                                 act, act == zipfile.ZIP_STORED)
        for aname, (adata, act, aafter) in additions.items():
            if aafter is None:
                _write_entry(zw, f, aname, adata, (2026, 1, 1, 0, 0, 0), (0o100644 << 16), 0,
                             act, act == zipfile.ZIP_STORED)
        zw.close()
    return zin


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('--index', required=True)
    ap.add_argument('--f22-css')
    ap.add_argument('--version-name', required=True)
    ap.add_argument('--version-code', type=int, required=True)
    ap.add_argument('--old-name', default='4.0.71')
    ap.add_argument('--old-code', type=int, default=40071)
    a = ap.parse_args()

    index = open(a.index, 'rb').read().decode('utf-8')
    is_f22 = bool(a.f22_css)
    if is_f22:
        if 'href="f22.css"' in index:
            raise SystemExit('index already has f22 link')
        if index.count(ANCHOR) != 1:
            raise SystemExit('index: RWS_VER anchor count != 1')
        index = index.replace(ANCHOR, F22_LINK + ANCHOR, 1)
    index_b = index.encode('utf-8')

    zin = zipfile.ZipFile(a.base)
    if 'AndroidManifest.xml' not in zin.namelist():
        raise SystemExit('base apk: no AndroidManifest.xml')
    m_old = zin.read('AndroidManifest.xml')
    m_new = patch_manifest(m_old, a.old_name, a.version_name, a.old_code, a.version_code)

    replacements = {
        'AndroidManifest.xml': (m_new, zipfile.ZIP_DEFLATED, False),
        'assets/index.html': (index_b, zipfile.ZIP_DEFLATED, False),
    }
    additions = {}
    if is_f22:
        css = open(a.f22_css, 'rb').read()
        additions['assets/f22.css'] = (css, zipfile.ZIP_DEFLATED, 'assets/index.html')

    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    build_zip(a.base, a.out, replacements, additions)

    # ---------- 自检 ----------
    z = zipfile.ZipFile(a.out)
    bad = z.testzip()
    if bad is not None:
        raise SystemExit('verify: testzip bad entry ' + bad)
    names = z.namelist()
    if any(n.startswith('META-INF/') for n in names):
        raise SystemExit('verify: META-INF not stripped')
    has_css = 'assets/f22.css' in names
    if has_css != is_f22:
        raise SystemExit('verify: f22.css presence %s != %s' % (has_css, is_f22))
    code, name = read_manifest_versions(z.read('AndroidManifest.xml'))
    if code != a.version_code or name != a.version_name:
        raise SystemExit('verify: manifest reads %s / %s' % (code, name))
    idx = z.read('assets/index.html').decode('utf-8')
    if idx != index:
        raise SystemExit('verify: index.html mismatch')
    if "window.RWS_VER='v%s'" % a.version_name not in idx:
        raise SystemExit('verify: index RWS_VER not v%s' % a.version_name)
    if is_f22 and not idx.count('href="f22.css"') == 1:
        raise SystemExit('verify: f22 link missing')
    # STORED 条目对齐（用本地头实际偏移复核）
    with open(a.out, 'rb') as f:
        raw = f.read()
    for info in z.infolist():
        if info.compress_type != zipfile.ZIP_STORED:
            continue
        off = info.header_offset
        nlen, elen = struct.unpack_from('<HH', raw, off + 26)
        dstart = off + 30 + nlen + elen
        if dstart % 4:
            raise SystemExit('verify: STORED %s not 4-byte aligned (%d)' % (info.filename, dstart))

    md5 = hashlib.md5(open(a.out, 'rb').read()).hexdigest()
    sha = hashlib.sha256(open(a.out, 'rb').read()).hexdigest()
    print('PACK_OK %s f22=%s manifest=%s/%s entries=%d index=%d bytes md5=%s sha256=%s' % (
        os.path.basename(a.out), is_f22, name, code, len(names), len(index_b), md5, sha))


if __name__ == '__main__':
    main()
