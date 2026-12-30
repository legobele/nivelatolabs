#!/usr/bin/env python3
"""Split assets/ai-disclosure.js at //==CHUNK:NN== markers into assets/payloads/NN.js + manifest.json."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
src = (ROOT / 'assets/ai-disclosure.js').read_text()
# Split: header before first marker stays in chunk 01 (IIFE wrapper needs it).
parts = re.split(r'//==CHUNK:(\d\d)==', src)
# parts: [pre, name1, body1, name2, body2, ...]
outdir = ROOT / 'assets/payloads'; outdir.mkdir(exist_ok=True)
manifest = {'chunks': []}
for i in range(1, len(parts), 2):
    name, body = parts[i], parts[i + 1]
    content = (parts[0] + body) if i == 1 else body
    fn = outdir / f'{name}.js'
    fn.write_text(content)
    manifest['chunks'].append(f'/assets/payloads/{name}.js')
    print('chunk:', fn)
(outdir / 'manifest.json').write_text(json.dumps(manifest, indent=2))
print('manifest:', manifest)
