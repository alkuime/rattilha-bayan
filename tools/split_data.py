#!/usr/bin/env python3
"""يقسّم quran_all.json (المصدر الواحد للبيانات) إلى ملف لكل سورة، لكل تطبيق ما يحتاجه فقط.

الاستخدام:
  python3 tools/split_data.py quran_all.json surah_names.json --bayan ../rattilha-bayan/data --mizan ../rattilha-mizan/data

بيان:  data/s/001.json = {"s":1,"n":"الفاتحة","a":[[["بِسْمِ","بِسْ"],...],...]}       النص والنطق
ميزان: data/s/001.json = {"s":1,"n":"الفاتحة","a":[[["بِسْمِ","syl_closed,tarqeeq",null],...]]}  النص ورموز الأحكام والوقف
وفي كل مجلد data/index.json بأسماء السور وعدد آياتها.
"""
import json, sys, os, argparse
from collections import defaultdict

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('names')
ap.add_argument('--bayan'); ap.add_argument('--mizan')
o = ap.parse_args()
d = json.load(open(o.src, encoding='utf-8'))
names = json.load(open(o.names, encoding='utf-8'))
words, waqf = d['words'], d.get('waqf', {})

by = defaultdict(lambda: defaultdict(dict))
for loc, v in words.items():
    s, a, w = map(int, loc.split(':'))
    by[s][a][w] = (loc, v)

def ayat(s, fn):
    out = []
    for a in sorted(by[s]):
        out.append([fn(loc, v) for _, (loc, v) in sorted(by[s][a].items())])
    return out

index = [{'s': s, 'n': names[s - 1], 'ayat': len(by[s])} for s in range(1, 115)]
meta = {'version': d.get('version'), 'reference': d.get('reference')}

def write(root, fn):
    os.makedirs(os.path.join(root, 's'), exist_ok=True)
    json.dump({'meta': meta, 'surahs': index}, open(os.path.join(root, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for s in range(1, 115):
        json.dump({'s': s, 'n': names[s - 1], 'a': ayat(s, fn)}, open(os.path.join(root, 's', f'{s:03d}.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

if o.bayan:
    write(o.bayan, lambda loc, v: [v[0], v[1]])
if o.mizan:
    def mz(loc, v):
        w = waqf.get(loc)
        return [v[0], v[3], w['mark'] if w and w.get('type') != 'ayah_end' else None]
    write(o.mizan, mz)
print('done')
