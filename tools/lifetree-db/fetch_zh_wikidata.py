#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 Wikidata 拉取「学名(P225) -> 中文标签(zh)」映射。

走 QLever（比 WDQS 快且没有 60s 限制），一次取全量约 25 万条。
输出两列 TSV「学名\t中文名」，可直接喂给 enrich_zh_names.py --source tsv

用法：
    python tools/lifetree-db/fetch_zh_wikidata.py
    python tools/lifetree-db/fetch_zh_wikidata.py --out xxx.tsv
"""

import argparse
import io
import os
import re
import sys
import unicodedata

import requests

ENDPOINT = "https://qlever.dev/api/wikidata"
DEFAULT_OUT = r"E:\database\zh-sources\wikidata_zh.tsv"

QUERY = """PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?name ?label WHERE {
  ?taxon wdt:P225 ?name .
  ?taxon rdfs:label ?label .
  FILTER(lang(?label) = "zh")
}"""

BAD_ZH_CHARS = set("或、/·，,；;：:丨|")


def log(msg):
    print(msg, flush=True)


def valid_zh(zh):
    if not (2 <= len(zh) <= 10):
        return False
    if any(ch in BAD_ZH_CHARS for ch in zh):
        return False
    if re.search(r"[A-Za-z0-9]", zh):
        return False
    return True


def normalize_sci(sci):
    text = unicodedata.normalize("NFKC", str(sci or "")).replace("†", "").strip()
    tokens = [t for t in re.split(r"\s+", text) if t]
    tokens = [t for t in tokens if not re.search(r"\d", t)]
    if not tokens:
        return ""
    keep = [tokens[0]]
    if len(tokens) > 1 and tokens[1][:1].islower():
        keep.append(tokens[1])
    return " ".join(keep).strip(".,;:()[]").lower()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=DEFAULT_OUT)
    args = parser.parse_args()

    log("查询 QLever / Wikidata ...")
    resp = requests.post(
        ENDPOINT,
        data={"query": QUERY},
        headers={"Accept": "text/csv"},
        timeout=600,
    )
    resp.raise_for_status()
    log(f"  响应 {len(resp.content) / 1024 / 1024:.1f} MB")

    lines = resp.content.decode("utf-8").splitlines()
    pairs = {}
    skipped = 0
    for line in lines[1:]:
        if not line.strip():
            continue
        # CSV：QLever 只在含逗号/引号时加引号，学名与标签都可能带逗号
        parts = _split_csv(line)
        if len(parts) < 2:
            continue
        sci, zh = parts[0].strip(), parts[1].strip()
        if not valid_zh(zh):
            skipped += 1
            continue
        key = normalize_sci(sci)
        if not key:
            continue
        pairs.setdefault(key, zh)

    log(f"  原始行 {len(lines) - 1:,}；清洗后可用配对 {len(pairs):,}（丢弃 {skipped:,}）")

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    with io.open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        fh.write("# source=Wikidata, P225 scientific name -> zh rdfs:label\n")
        for key in sorted(pairs):
            fh.write(f"{key}\t{pairs[key]}\n")
    log(f"写出 {len(pairs):,} 条 -> {args.out}")
    for key in list(sorted(pairs))[:10]:
        log(f"  {key:<32}{pairs[key]}")
    return 0


def _split_csv(line):
    out, buf, quoted = [], [], False
    i = 0
    while i < len(line):
        ch = line[i]
        if quoted:
            if ch == '"':
                if i + 1 < len(line) and line[i + 1] == '"':
                    buf.append('"')
                    i += 1
                else:
                    quoted = False
            else:
                buf.append(ch)
        else:
            if ch == '"':
                quoted = True
            elif ch == ",":
                out.append("".join(buf))
                buf = []
            else:
                buf.append(ch)
        i += 1
    out.append("".join(buf))
    return out


if __name__ == "__main__":
    sys.exit(main())
