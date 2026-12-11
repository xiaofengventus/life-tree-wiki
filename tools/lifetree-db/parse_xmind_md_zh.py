#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 docs/xmind-export 下的人工思维导图 markdown 解析成「学名\t中文名」TSV。

导图里的节点写法高度统一：「中文名 + 拉丁名」连写或空格分隔，例如
    珊瑚壶菌 Corallochytrium limacisporum
    多形生物Pluriformea
    领鞭生物Choanozoa
少数只有拉丁名（?†Bicellum brasieri）或只有「属」这种残留前缀，直接丢弃。

用法：
    python tools/lifetree-db/parse_xmind_md_zh.py                 # 生成 TSV
    python tools/lifetree-db/parse_xmind_md_zh.py --dir <目录> --out <文件>
    python tools/lifetree-db/parse_xmind_md_zh.py --stats         # 只统计不写文件

产物可直接喂给 enrich_zh_names.py --source tsv
"""

import argparse
import io
import os
import re
import sys
import unicodedata

DEFAULT_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "docs",
    "xmind-export",
)
DEFAULT_OUT = r"E:\database\zh-sources\xmind_zh.tsv"

CJK_RUN = re.compile(r"[\u4e00-\u9fff]+")
TOKEN = re.compile(r"[\u4e00-\u9fff]+|[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f'’.\-]*")
GAP_OK = set(" \t（）()、,，.。;；:：/·-")
LATIN_RUN = re.compile(r"[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f'’.\-]*")
BULLET = re.compile(r"^\s*-\s+")
TITLE_DROP = re.compile(r"^(?:\?|†|‡|cf\.|aff\.)\s*")
BAD_ZH_CHARS = set("或、/·，,；;：:丨|")
# 导图里常见的不带学名的分组前缀
RANK_ONLY = {"属", "科", "目", "纲", "门", "界", "亚属", "亚科", "亚目", "亚纲", "亚门", "总科", "总目", "总纲", "类"}
# 两字残词：原节点被生僻字/换行打断后只剩一半，宁可不收
FRAGMENT = {"贝塔", "伽马", "泽塔", "阿尔法", "超科", "广义", "谱系", "形目", "等滑", "小鶆", "装甲"}


def valid_zh(zh):
    if not (2 <= len(zh) <= 10):
        return False
    if zh in RANK_ONLY:
        return False
    if any(ch in BAD_ZH_CHARS for ch in zh):
        return False
    if re.search(r"[A-Za-z0-9]", zh):
        return False
    return True


def normalize_sci(sci):
    """只保留属 + 种加词；单名（属/科/目等）保留原名。"""
    text = unicodedata.normalize("NFKC", str(sci or "")).replace("†", "").strip()
    tokens = [t for t in re.split(r"\s+", text) if t]
    tokens = [t for t in tokens if not re.search(r"\d", t)]
    if not tokens:
        return ""
    keep = [tokens[0]]
    if len(tokens) > 1 and tokens[1][:1].islower():
        keep.append(tokens[1])
    return " ".join(keep).strip(".,;:()[]").lower()


def split_title(title):
    """'珊瑚壶菌 Corallochytrium limacisporum' -> ('珊瑚壶菌', 'Corallochytrium limacisporum')

    导图节点写法杂乱，中文名一律按「与拉丁名紧邻」来定位：
      †棘螈 Acanthostega gunnari Jarvik, 1952（泥盆纪）1932格陵兰岛  -> 棘螈
      秀丽.触角棘足虫（Antennacanthopodia gracilis)                -> 触角棘足虫
      Actaeus.armatus装甲.阿克泰乌斯虫（Actaeus armatus）            -> 阿克泰乌斯虫
    """
    text = TITLE_DROP.sub("", str(title or "").strip())
    tokens = []
    for match in TOKEN.finditer(text):
        raw = match.group()
        is_cjk = bool(CJK_RUN.fullmatch(raw))
        tokens.append((match.start(), match.end(), raw, is_cjk))

    # 拉丁名：大写开头、长度 > 2，排除 "(pronounced)" 这类说明
    latin = [t for t in tokens if not t[3] and t[2][:1].isupper() and len(t[2]) > 2]
    cjk = [t for t in tokens if t[3] and valid_zh(t[2])]
    if not latin or not cjk:
        return None

    first_latin_start = latin[0][0]
    best = None
    for start, end, zh, _ in cjk:
        if len(zh) <= 2 and (zh[-1] == "氏" or zh in FRAGMENT):
            continue
        gap_ok = False
        for l_start, l_end, _, _ in latin:
            if l_end <= start and set(text[l_end:start]) <= GAP_OK:
                gap_ok = True
                break
            if l_start >= end and set(text[end:l_start]) <= GAP_OK:
                gap_ok = True
                break
        if not gap_ok:
            continue
        key = (0 if end <= first_latin_start else 1, -len(zh))
        if best is None or key < best[0]:
            best = (key, zh)
    if not best:
        return None
    zh = best[1]

    first = latin[0][2].strip(".-")
    if len(latin) > 1:
        second = latin[1][2].strip(".-")
        if second[:1].islower() and len(second) >= 3:
            first = f"{first} {second}"
    if len(first) < 4:
        return None
    return zh, first


def parse_dir(path):
    pairs = {}
    files = 0
    lines = 0
    skipped = 0
    for name in sorted(os.listdir(path)):
        if not name.endswith(".md") or name == "index.md":
            continue
        files += 1
        with io.open(os.path.join(path, name), encoding="utf-8") as handle:
            for line in handle:
                if not BULLET.match(line):
                    continue
                lines += 1
                parsed = split_title(BULLET.sub("", line).rstrip("\n"))
                if not parsed:
                    skipped += 1
                    continue
                zh, sci = parsed
                key = normalize_sci(sci)
                if key:
                    pairs.setdefault(key, (zh, sci, name))
    return pairs, {"files": files, "bullet_lines": lines, "skipped": skipped}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", default=DEFAULT_DIR)
    parser.add_argument("--out", default=DEFAULT_OUT)
    parser.add_argument("--stats", action="store_true")
    args = parser.parse_args()

    if not os.path.isdir(args.dir):
        raise SystemExit(f"目录不存在：{args.dir}")

    pairs, meta = parse_dir(args.dir)
    print(f"扫描 {meta['files']} 份 md、{meta['bullet_lines']:,} 个节点，"
          f"丢弃无中文/无学名 {meta['skipped']:,}，可用配对 {len(pairs):,}")

    if args.stats:
        for key, (zh, sci, _) in list(pairs.items())[:15]:
            print(f"  {sci:<40}{zh}")
        return 0

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    with io.open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        fh.write("# source=xmind 人工思维导图（docs/xmind-export）\n")
        for key in sorted(pairs):
            zh, _sci, _src = pairs[key]
            fh.write(f"{key}\t{zh}\n")
    print(f"写出 {len(pairs):,} 条 -> {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
