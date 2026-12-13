#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Bump the app build id in index.html and version.json.

Run this before every publish. Devices only auto-reload when version.json
differs from the tower26-build meta of the page they already have, so a
publish that keeps the old id never reaches an open app.

    python3 tools/bump-build.py v69-some-label
"""
import json, re, sys, os

if len(sys.argv) != 2 or not re.fullmatch(r'[a-z0-9][a-z0-9.-]{0,40}', sys.argv[1]):
    sys.exit('usage: bump-build.py <build-id>  (lowercase letters, digits, . or -)')
new = sys.argv[1]
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
idx = os.path.join(root, 'index.html')
ver = os.path.join(root, 'version.json')

s = open(idx, encoding='utf-8').read()
s2, n = re.subn(r'(<meta name="tower26-build" content=")[^"]*(")', lambda m: m.group(1) + new + m.group(2), s)
if n != 1:
    sys.exit('expected exactly one tower26-build meta, found %d' % n)
open(idx, 'w', encoding='utf-8').write(s2)
open(ver, 'w', encoding='utf-8').write(json.dumps({'version': new}, separators=(',', ':')) + '\n')
print('build id ->', new)
