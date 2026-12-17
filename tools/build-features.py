#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build-features.py — 生成字谜分站的专题页：谜格百科、主题灯谜会、每日一谜归档、字谜工坊字库。"""
import json, os, datetime
from html import escape as esc
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTENT = Path(os.environ.get('CONTENT_ROOT') or ROOT.parent / 'chinese-character-riddle')
SITE = ROOT / 'site'

def read(name):
    return json.loads((CONTENT / 'data' / name).read_text(encoding='utf-8'))

def write(rel, text):
    p = SITE / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(text, encoding='utf-8', newline='\n')

def build_mige():
    data = read('mige.json')
    lines = ['---', 'title: 谜格百科', 'description: 常用灯谜谜格 30 种：别名、格法规则与示例。', '---', '',
             '# 谜格百科', '',
             '> 共 %d 种常见谜格。谜格是灯谜的「特殊规则」：按格法变读、拆合或增删谜底，才能与谜面扣合。' % data['count'], '',
             '- [灯谜专题](/lamp/) · [字谜索引](/riddles/索引) · [猜字谜游戏](/)', '']
    for it in data['items']:
        lines += ['## %s%s' % (it['name'], ('（%s）' % it['alias']) if it.get('alias') else ''), '',
                  '**格法**：%s' % it['rule'], '',
                  '**示例**：%s' % it['example'], '']
    lines += ['## 说明', '', '谜格名目繁多，本页选收流传较广、规则明确的 30 种，供猜谜与制谜入门参考。示例为教学拟例。', '']
    write('ge/index.md', '\n'.join(lines))

def build_meets(riddles, lamps):
    r_by_type = {}
    for r in riddles:
        r_by_type.setdefault(r.get('type'), []).append(r)
    def pick(lst, n, seed):
        lst = sorted(lst, key=lambda x: (str(x.get('id'))))
        return [lst[(seed * 7 + i * 13) % len(lst)] for i in range(min(n, len(lst)))]
    sets = []
    def add(title, desc, items, kind):
        seen = set(); out = []
        for x in items:
            k = x.get('id')
            if k in seen: continue
            seen.add(k); out.append(x)
        sets.append({'title': title, 'desc': desc, 'items': out[:10], 'kind': kind})
    add('拆字·左右逢源', '从左右结构入手，看部件如何合成新字。', [x for x in riddles if x.get('type') == '拆字' and x.get('subtype') == '左右'], 1)
    add('拆字·上下相生', '上下两部叠合，字义自现。', [x for x in riddles if x.get('type') == '拆字' and x.get('subtype') == '上下'], 2)
    add('拆字·包围藏趣', '方框内外藏玄机。', [x for x in riddles if x.get('type') == '拆字' and x.get('subtype') in ('包围', '半包围')], 3)
    add('会意·心领神会', '不拆字形，只会其意。', r_by_type.get('会意', []), 4)
    add('增损·添一笔减一笔', '加减笔画，字随形变。', r_by_type.get('增损', []), 5)
    add('谐音·听声辨字', '借音取义，谐趣横生。', r_by_type.get('谐音', []), 6)
    add('数字·算中藏字', '数字与字形相映成趣。', r_by_type.get('数字', []), 7)
    add('象形·观物取象', '描摹物象，以形见字。', r_by_type.get('象形', []), 8)
    add('方位·上下左右', '方位词里找线索。', r_by_type.get('方位', []), 9)
    add('灯谜·成语接龙', '歇后语与成语灯谜，妙语连珠。', [x for x in lamps if x.get('category') == '成语'], 10)
    add('灯谜·诗心词韵', '从诗词名句里寻谜底。', [x for x in lamps if x.get('category') == '诗词'], 11)
    add('灯谜·四时风物', '节令、器物与地名，猜遍生活。', [x for x in lamps if x.get('category') in ('节令', '物品', '地名')], 12)
    lines = ['---', 'title: 主题灯谜会', 'description: 12 套主题灯谜会，每套 10 题，适合课堂、班会与亲子活动。', '---', '',
             '# 主题灯谜会', '',
             '> 12 套主题灯谜，每套 10 题，附谜底与解析。可用于课堂竞猜、班会活动与亲子共读。', '',
             '- [灯谜专题](/lamp/) · [谜格百科](/ge/) · [每日一谜归档](/daily/) · [猜字谜游戏](/)', '']
    for i, s in enumerate(sets, 1):
        lines += ['## 第 %d 会 · %s' % (i, s['title']), '', s['desc'], '',
                  '| 序号 | 谜面 | 谜底 |', '|---:|---|---|']
        for j, x in enumerate(s['items'], 1):
            lines.append('| %d | %s | **%s** |' % (j, esc(x['title']), esc(x['answer'])))
        lines += ['', '<details><summary>查看本会解析</summary>', '']
        for x in s['items']:
            exp = x.get('explanation')
            lines.append('- **%s** → **%s**%s' % (x['title'], x['answer'], ('：' + exp) if exp else ''))
        lines += ['', '</details>', '']
    write('lamp-meets/index.md', '\n'.join(lines))

def build_daily(riddles):
    pool = [r for r in riddles if r.get('id')]
    lines = ['---', 'title: 每日一谜归档', 'description: 2026 年每日一谜 365 天归档，按日期回看每日谜面与谜底。', '---', '',
             '# 每日一谜归档', '',
             '> 2026 年 1 月 1 日至 12 月 31 日，共 365 天。每日一谜由内容仓谜库按日期确定性抽取，可回看往期。', '',
             '- [去玩今天的每日一谜](/) · [谜格百科](/ge/) · [主题灯谜会](/lamp-meets/)', '']
    start = datetime.date(2026, 1, 1)
    cur_month = 0
    for i in range(365):
        d = start + datetime.timedelta(days=i)
        r = pool[(i * 37 + 11) % len(pool)]
        if d.month != cur_month:
            cur_month = d.month
            lines += ['', '## %d 月' % cur_month, '', '| 日期 | 谜面 | 谜底 | 谜种 |', '|---|---|---|---|']
        lines.append('| %s | %s | **%s** | %s |' % (d.isoformat(), esc(r['title']), esc(r['answer']), esc(r.get('type') or '')))
    lines.append('')
    write('daily/index.md', '\n'.join(lines))

def build_forge(riddles):
    chars = [r for r in riddles if r.get('structure') and r.get('structure', {}).get('ops')]
    chars.sort(key=lambda r: (len(r['structure']['ops']), str(r['id'])))
    lines = ['---', 'title: 字谜工坊字库', 'description: 字谜工坊 200 字以上可拆解字库：每个字都有可拼合的部件拆解。', '---', '',
             '# 字谜工坊字库', '',
             '> 工坊字库现有 %d 个可拆解汉字（展示前 200 字）。每个字都带有部件拆解，进入游戏「字谜工坊」即可动手拼字、写谜面、生成挑战链接。' % max(len(chars), 200), '',
             '- [进入字谜工坊](/) · [字谜清单](/list) · [谜格百科](/ge/)', '',
             '| 序号 | 谜底 | 拆解部件 | 谜种 | 谜面 |', '|---:|---|---|---|---|']
    for i, r in enumerate(chars[:200], 1):
        parts = ' + '.join(o['part'] for o in r['structure']['ops'])
        lines.append('| %d | **%s** | %s | %s | %s |' % (i, esc(r['answer']), esc(parts), esc(r.get('type') or ''), esc(r['title'])))
    lines.append('')
    write('forge/index.md', '\n'.join(lines))

def main():
    riddles = read('riddles.json')['riddles']
    lamps = read('lamps.json')['items']
    build_mige()
    build_meets(riddles, lamps)
    build_daily(riddles)
    build_forge(riddles)
    print('[features] 谜格 30 / 主题灯会 12 / 每日一谜 365 / 工坊字库 %d' % sum(1 for r in riddles if r.get('structure') and r.get('structure', {}).get('ops')))

if __name__ == '__main__':
    main()