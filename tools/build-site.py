#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""build-site.py — 从内容仓生成字谜分站页面

zimi-site 只存呈现层。内容全部来自 diuci/chinese-character-riddle（字谜真源仓），
由 CI 在 CONTENT_ROOT 检出。本脚本：
  1. 拷贝 CONTENT_ROOT/riddles/**/*.md（除 索引.md）→ site/riddles/
  2. 从 CONTENT_ROOT/data/riddles.json 生成索引、字谜清单、A4 打印版与 catalog.json

分站单向读内容仓，不读其他分站；按需取字段。产物可复算。

用法：
    CONTENT_ROOT=../chinese-character-riddle python tools/build-site.py
    python tools/build-site.py --selftest
"""

import argparse
import json
import re
from html import escape as esc
import os
import shutil
import sys
import tempfile
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / 'site'


def _content_root():
    return Path(os.environ.get('CONTENT_ROOT') or Path(__file__).resolve().parent.parent.parent / 'chinese-character-riddle')


def render_index(riddles):
    lines = ['# 字谜索引', '',
             '> 由 `tools/build-site.py` 从内容仓 `data/riddles.json` 生成，共 %d 篇。' % len(riddles), '',
             '按谜种分组，组内按难度排序。',
             '',
             '[打开字谜清单](/list) · [打开 A4 打印版](/print)']
    bytype = {}
    for r in riddles:
        bytype.setdefault(str(r.get('type') or '?'), []).append(r)
    for t in sorted(bytype):
        items = sorted(bytype[t], key=lambda r: (r.get('difficulty') or 0, str(r.get('id') or '')))
        lines += ['', '## %s（%d）' % (t, len(items)), '']
        for r in items:
            lines.append('- [%s](%s) → **%s**（难度 %d）' % (
                r.get('title'), r.get('path').replace('riddles/', '', 1), r.get('answer'), r.get('difficulty') or 0))
    return '\n'.join(lines).rstrip() + '\n'


def load_related(site_dir):
    """谜底 → 延伸阅读（由根仓库 tools/build-cross-links.mjs 生成；缺文件时静默跳过）。"""
    f = site_dir.parent / 'tools' / 'related.json'
    if not f.exists():
        return {}
    try:
        data = json.loads(f.read_text(encoding='utf-8'))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def append_related(text, answer, related):
    items = (related.get(answer) or [])[:3]
    if not items or '## 延伸阅读' in text:
        return text
    block = ['', '## 延伸阅读', '']
    for it in items:
        label = str(it.get('label') or '').replace('[', '').replace(']', '')
        href = str(it.get('href') or '')
        if label and href:
            block.append('- [%s](%s)' % (label, href))
    if len(block) <= 3:
        return text
    return text.rstrip() + '\n' + '\n'.join(block) + '\n'


def riddle_details(riddle, content_root):
    page = content_root / str(riddle.get('path') or '')
    if not page.exists():
        return str(riddle.get('title') or ''), ''
    body = page.read_text(encoding='utf8')
    clue = re.search(r'\*\*谜面\*\*：([^\n]+)', body)
    explanation = ''
    if '## 解析' in body:
        explanation = body.split('## 解析', 1)[1].split('## 出处', 1)[0].strip()
        explanation = re.sub(r'[\`*_#>]', '', explanation)
        explanation = re.sub(r'\s*\n\s*', '', explanation)
    return (clue.group(1).strip() if clue else str(riddle.get('title') or '')), explanation


def render_list(riddles, content_root):
    lines = ['---', 'title: 字谜清单', '---', '', '# 字谜清单', '',
             '共 %d 篇，按谜种和难度排列。适合浏览、挑选和安排猜谜顺序。' % len(riddles), '',
             '<div class="riddle-list-toolbar"><a href="/book/print.html">打开 A4 打印版 →</a></div>']
    bytype = {}
    for r in riddles:
        bytype.setdefault(str(r.get('type') or '其他'), []).append(r)
    for kind in sorted(bytype):
        items = sorted(bytype[kind], key=lambda r: (r.get('difficulty') or 0, str(r.get('title') or '')))
        lines += ['', '<section class="riddle-list-group">', '  <h2>%s<span>%d 篇</span></h2>' % (esc(kind), len(items)), '  <div class="riddle-list-grid">']
        for r in items:
            clue, _ = riddle_details(r, content_root)
            href = str(r.get('path') or '').replace('riddles/', '', 1)
            href = re.sub(r'\.md$', '', href)
            lines.append('    <a class="riddle-list-item" href="/book/riddles/%s.html"><b>%s</b><span>难度 %d</span><em>%s</em></a>' % (
                esc(href), esc(r.get('title') or ''), r.get('difficulty') or 0, esc(clue)))
        lines += ['  </div>', '</section>']
    return '\n'.join(lines).rstrip() + '\n'


def render_print(riddles, content_root):
    lines = ['---', 'title: 字谜打印版', '---', '',
             '<div class="riddle-print-toolbar"><button type="button" onclick="window.print()">打印这一页</button><a href="/book/list.html">返回字谜清单</a></div>',
             '<div class="riddle-print-document">',
             '  <header class="riddle-print-cover"><h1>字谜 · A4 打印版</h1><p>共 %d 篇。先猜谜面，答案与解析统一放在最后。</p></header>' % len(riddles)]
    ordered = sorted(riddles, key=lambda r: (str(r.get('type') or ''), r.get('difficulty') or 0, str(r.get('title') or '')))
    lines.append('  <section class="riddle-puzzle-section"><h2>谜面</h2><div class="riddle-print-grid">')
    for number, r in enumerate(ordered, 1):
        clue, _ = riddle_details(r, content_root)
        stars = '★' * (r.get('difficulty') or 0)
        lines.append('    <article class="riddle-print-card"><span>%d · %s · %s</span><h3>%s</h3><p>%s</p><em>谜底：____________</em></article>' % (
            number, esc(r.get('type') or '其他'), stars, esc(r.get('title') or ''), esc(clue)))
    lines += ['  </div></section>', '  <section class="riddle-answer-section"><h2>答案与解析</h2>']
    for number, r in enumerate(ordered, 1):
        _, explanation = riddle_details(r, content_root)
        lines.append('    <article class="riddle-answer-card"><h3>%d. %s</h3><p><b>谜底：%s</b></p><p>%s</p></article>' % (
            number, esc(r.get('title') or ''), esc(r.get('answer') or ''), esc(explanation)))
    lines += ['  </section>', '</div>']
    return '\n'.join(lines).rstrip() + '\n'


def render_lamp_index(lamps):
    lines = ['---', 'title: 灯谜专题', 'description: 字谜、成语、地名、物品、诗词、节令六类灯谜共 %d 条，附谜底与解析。' % len(lamps), '---', '',
             '# 灯谜专题', '',
             '> 由 `tools/build-site.py` 从内容仓 `data/lamps.json` 生成，共 %d 条。灯谜与字谜同源而异趣：从拆字会意到成语典故，按类分列，附谜底与解析。' % len(lamps), '',
             '[打开字谜索引](/riddles/索引) · [打开字谜清单](/list) · [去猜字谜游戏](/)', '']
    bycat = {}
    for it in lamps:
        bycat.setdefault(str(it.get('category') or '其他'), []).append(it)
    for cat in sorted(bycat):
        items = sorted(bycat[cat], key=lambda x: (x.get('difficulty') or 0, str(x.get('id') or '')))
        lines += ['', '## %s（%d）' % (cat, len(items)), '']
        for it in items:
            lines.append('- [%s](/lamp/%s) → **%s**（难度 %d）' % (it.get('title'), it.get('id'), it.get('answer'), it.get('difficulty') or 1))
    lines += ['', '## 延伸', '', '- [画甲骨 · 字源故事](https://jiagu.diuci.com/stories/)', '- [学语文 · 字词辨析](https://k12.diuci.com/zibian/)', '- [汉兜猜字](https://handle.diuci.com/)', '']
    return '\n'.join(lines) + '\n'


def render_lamp_detail(it):
    title = str(it.get('title') or '')
    lines = ['---', 'title: %s' % title, 'description: 灯谜「%s」——谜底：%s。' % (title, it.get('answer') or ''), '---', '',
             '# %s' % title, '',
             '<div class="riddle-meta">',
             '  <span class="riddle-tag">%s</span>' % esc(str(it.get('category') or '灯谜')),
             '  <span class="riddle-tag">难度 %d</span>' % (it.get('difficulty') or 1),
             '</div>', '',
             '**谜面**：%s' % title, '',
             '**谜底**：%s' % (it.get('answer') or ''), '',
             '## 解析', '',
             str(it.get('explanation') or '').strip(), '',
             '## 出处', '',
             '作者：%s · 许可：%s' % (it.get('author') or '丢词大作战', it.get('license') or 'cc-by-4.0'), '',
             '<div class="riddle-pager"><a href="/book/lamp/">← 全部灯谜</a><a href="/">去猜字谜 →</a></div>', '']
    return '\n'.join(lines) + '\n'


def build(content_root, site_dir):
    riddles_src = content_root / 'riddles'
    data_json = content_root / 'data' / 'riddles.json'
    out_riddles = site_dir / 'riddles'
    out_public = site_dir / 'public'

    # 缺数据必须炸，不能静默产出 0 篇的索引/清单/打印版（2026-12-12 换真源时踩过）
    if not data_json.exists():
        raise SystemExit('找不到内容仓数据 %s；先跑内容仓构建或检查 CONTENT_ROOT' % data_json)
    payload = json.loads(data_json.read_text(encoding='utf-8'))

    if out_riddles.exists():
        shutil.rmtree(out_riddles)
    out_riddles.mkdir(parents=True, exist_ok=True)
    out_public.mkdir(parents=True, exist_ok=True)

    related = load_related(site_dir)
    copied = 0
    for p in sorted(riddles_src.rglob('*.md')):
        if p.name == '索引.md':
            continue
        rel = p.relative_to(riddles_src)
        dest = out_riddles / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        text = p.read_text(encoding='utf-8')
        m = re.search(r'^answer:\s*["\']?([^"\'\n]+)["\']?\s*$', text, re.M)
        if m and related:
            text = append_related(text, m.group(1).strip(), related)
        dest.write_text(text, encoding='utf-8')
        copied += 1

    # 让谜书首页文案随真源篇数同步，避免“98 道”这类旧数字写死在模板里
    idx_path = site_dir / 'index.md'
    if idx_path.exists():
        idx_txt = idx_path.read_text(encoding='utf-8')
        total = int(payload.get('count', 0) or len(payload.get('riddles', [])))
        lo = int(payload.get('lampsCount', 0) or 0)
        idx_txt = re.sub(r'(\n  text: ).*', r'\g<1>%d 道字谜，成书于此' % total, idx_txt, count=1)
        idx_txt = re.sub(r'(\n  tagline: ).*', r'\g<1>谜面、谜底、解析按谜种与难度交叉索引，可浏览、可搜索、可打印。', idx_txt, count=1)
        idx_path.write_text(idx_txt, encoding='utf-8')
    catalog = {
        'version': payload.get('version', 1),
        'count': payload.get('count', 0),
        'types': payload.get('types', {}),
        'riddles': payload.get('riddles', []),
    }
    (out_public / 'catalog.json').write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    riddles = payload.get('riddles', [])
    (out_riddles / '索引.md').write_text(render_index(riddles), encoding='utf-8')
    (site_dir / 'list.md').write_text(render_list(riddles, content_root), encoding='utf-8')
    (site_dir / 'print.md').write_text(render_print(riddles, content_root), encoding='utf-8')

    lamps_json = content_root / 'data' / 'lamps.json'
    if not lamps_json.exists():
        raise SystemExit('找不到内容仓数据 %s；先跑内容仓构建或检查 CONTENT_ROOT' % lamps_json)
    lamps = json.loads(lamps_json.read_text(encoding='utf-8')).get('items') or []
    if not lamps:
        raise SystemExit('灯谜数据为空：%s' % lamps_json)
    out_lamp = site_dir / 'lamp'
    if out_lamp.exists():
        shutil.rmtree(out_lamp)
    out_lamp.mkdir(parents=True, exist_ok=True)
    (out_lamp / 'index.md').write_text(render_lamp_index(lamps), encoding='utf-8')
    for it in lamps:
        if not it.get('id'):
            raise SystemExit('灯谜缺 id：%r' % it)
        (out_lamp / (str(it['id']) + '.md')).write_text(render_lamp_detail(it), encoding='utf-8')
    (out_public / 'lamps.json').write_text(
        json.dumps({'count': len(lamps), 'lamps': lamps}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return copied, payload.get('count', 0)


def selftest():
    with tempfile.TemporaryDirectory() as td:
        tdr = Path(td)
        content = tdr / 'content'
        (content / 'riddles' / '增损').mkdir(parents=True)
        (content / 'riddles' / '增损' / '山上还有山.md').write_text(
            '---\nid: t\ntitle: 山上还有山\nanswer: 出\nanswer_len: 1\ntype: 增损\n'
            'difficulty: 1\nauthor: 佚名\nera: 清\nsource: S1\nlicense: public-domain\n'
            'copyright: { text: public-domain, annotations: cc-by-4.0 }\n---\n\n# 山上还有山\n\n**谜面**：山上还有山\n**谜底**：出\n\n## 解析\n两山相叠。\n', encoding='utf-8')
        (content / 'data').mkdir(parents=True)
        (content / 'data' / 'riddles.json').write_text(json.dumps({
            'version': 1, 'count': 1, 'types': {'增损': 1},
            'riddles': [{'id': 't', 'title': '山上还有山', 'answer': '出', 'answer_len': 1,
                         'type': '增损', 'difficulty': 1, 'author': '佚名', 'era': '清', 'source': 'S1',
                         'license': 'public-domain', 'copyright': {'text': 'public-domain', 'annotations': 'cc-by-4.0'},
                         'tags': [], 'path': 'riddles/增损/山上还有山.md'}]}), encoding='utf-8')
        (content / 'data' / 'lamps.json').write_text(json.dumps({'count': 1, 'items': [
            {'id': 'ld-001', 'title': '山上还有山', 'answer': '出', 'category': '字谜', 'difficulty': 1,
             'explanation': '两山相叠为出。', 'author': '丢词大作战', 'license': 'cc-by-4.0'}]}, ensure_ascii=False), encoding='utf-8')
        site = tdr / 'site'
        copied, count = build(content, site)
        failures = []
        if copied != 1 or count != 1:
            failures.append('拷贝/计数错：%d/%d' % (copied, count))
        if not (site / 'riddles' / '增损' / '山上还有山.md').exists():
            failures.append('谜目页未生成')
        if not (site / 'riddles' / '索引.md').exists():
            failures.append('索引页未生成')
        if not (site / 'public' / 'catalog.json').exists():
            failures.append('catalog 未生成')
        if not (site / 'list.md').exists() or not (site / 'print.md').exists():
            failures.append('清单/打印版未生成')
        printed = (site / 'print.md').read_text(encoding='utf-8')
        if '山上还有山' not in printed or '答案与解析' not in printed or '两山相叠' not in printed:
            failures.append('打印版缺谜面、答案或解析')
        cat = json.loads((site / 'public' / 'catalog.json').read_text(encoding='utf-8'))
        if cat.get('count') != 1:
            failures.append('catalog count 错')
        body = (site / 'riddles' / '增损' / '山上还有山.md').read_text(encoding='utf-8')
        if '谜面' not in body:
            failures.append('谜目页内容缺 谜面')
        if not (site / 'lamp' / 'index.md').exists() or not (site / 'lamp' / 'ld-001.md').exists():
            failures.append('灯谜页未生成')
        lamp_body = (site / 'lamp' / 'ld-001.md').read_text(encoding='utf-8') if (site / 'lamp' / 'ld-001.md').exists() else ''
        if '两山相叠为出' not in lamp_body or '谜底' not in lamp_body:
            failures.append('灯谜详情缺解析或谜底')
    if failures:
        print('build-site.py selftest FAILED:')
        for f in failures:
            print('  - ' + f)
        return 1
    print('build-site.py selftest ok')
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description='从内容仓生成字谜分站页面')
    ap.add_argument('--selftest', action='store_true')
    args = ap.parse_args(argv)
    if args.selftest:
        return selftest()
    content_root = _content_root()
    if not (content_root / 'riddles').exists():
        print('找不到内容仓 riddles/：CONTENT_ROOT=%s' % content_root)
        print('先 checkout 内容仓，或用 CONTENT_ROOT 指向它。')
        return 1
    copied, count = build(content_root, SITE)
    print('built zimi-site: %d riddle pages, catalog %d (content: %s)' % (copied, count, content_root))
    return 0


if __name__ == '__main__':
    sys.exit(main())
