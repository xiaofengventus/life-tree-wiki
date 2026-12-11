#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 GBIF backbone 归档里抽取中文俗名（vernacular names, language=chi）。

backbone.zip 有 926MB，但只需要里面两个条目：
  VernacularName.tsv  俗名表（taxonID / vernacularName / language / ...）
  Taxon.tsv           分类单元表（取 taxonID -> canonicalName）
因此这里用 HTTP Range 读 zip 中央目录，只下载这两个条目，避免整包落盘。

用法：
    python tools/lifetree-db/fetch_zh_gbif.py --list          # 看归档里有什么
    python tools/lifetree-db/fetch_zh_gbif.py                 # 生成 TSV
    python tools/lifetree-db/fetch_zh_gbif.py --out xxx.tsv

输出：两列 TSV「学名\t中文名」，可直接喂给 enrich_zh_names.py --source tsv
"""

import argparse
import collections
import io
import os
import re
import sys
import unicodedata
import zipfile

import requests

URL = "https://hosted-datasets.gbif.org/datasets/backbone/current/backbone.zip"
DEFAULT_OUT = r"E:\database\zh-sources\gbif_zh.tsv"

# GBIF 用 ISO 639-2/B 三字码，中文是 chi；顺带兼容几个变体
ZH_LANGS = {"chi", "zho", "zh", "zh-cn", "zh-hans", "zh-tw", "zh-hant", "chs"}
CHUNK = 4 * 1024 * 1024
BAD_ZH_CHARS = set("或、/·，,；;：:丨|")


class HttpFile(io.RawIOBase):
    """把远端文件伪装成可 seek 的本地文件，供 zipfile 随机访问。"""

    def __init__(self, url):
        self.url = url
        self.session = requests.Session()
        head = self.session.head(url, timeout=60, allow_redirects=True)
        head.raise_for_status()
        self.size = int(head.headers["Content-Length"])
        self.pos = 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def seek(self, offset, whence=0):
        if whence == 0:
            self.pos = offset
        elif whence == 1:
            self.pos += offset
        else:
            self.pos = self.size + offset
        return self.pos

    def tell(self):
        return self.pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        if n <= 0 or self.pos >= self.size:
            return b""
        end = min(self.pos + n, self.size) - 1
        resp = self.session.get(
            self.url, headers={"Range": f"bytes={self.pos}-{end}"}, timeout=300
        )
        resp.raise_for_status()
        data = resp.content
        self.pos += len(data)
        return data

    def readinto(self, buffer):
        data = self.read(len(buffer))
        buffer[: len(data)] = data
        return len(data)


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


def open_zip():
    log(f"连接归档：{URL}")
    remote = HttpFile(URL)
    log(f"  归档体积：{remote.size / 1024 / 1024:.0f} MB（只按需取条目）")
    # 大缓冲减少 Range 请求次数，否则逐行读会退化成海量小请求
    return zipfile.ZipFile(io.BufferedReader(remote, buffer_size=CHUNK))


def find_entry(zf, suffix):
    hits = [n for n in zf.namelist() if n.lower().endswith(suffix)]
    if not hits:
        return None
    return sorted(hits, key=len)[0]


def read_tsv(zf, entry):
    """流式读 zip 内条目，返回 (表头, 行迭代器)。"""
    handle = zf.open(entry)
    stream = io.TextIOWrapper(handle, encoding="utf-8-sig", errors="replace")
    header = stream.readline().rstrip("\r\n").split("\t")
    return header, stream, header


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default=DEFAULT_OUT)
    parser.add_argument("--list", action="store_true")
    args = parser.parse_args()

    zf = open_zip()
    if args.list:
        for info in zf.infolist():
            log(f"  {info.file_size / 1024 / 1024:9.1f} MB  {info.filename}")
        return 0

    vn_entry = find_entry(zf, "vernacularname.tsv")
    tx_entry = find_entry(zf, "taxon.tsv")
    if not vn_entry or not tx_entry:
        log(f"归档里没找到需要的条目，实际内容：{zf.namelist()}")
        return 1
    log(f"俗名表：{vn_entry}\n分类表：{tx_entry}")

    # --- 第一遍：收集 chi 俗名，按 taxonID 归组 ---
    header, stream, _ = read_tsv(zf, vn_entry)
    idx = {name.lower(): i for i, name in enumerate(header)}
    log(f"俗名表表头：{header}")
    try:
        i_id = idx["taxonid"]
        i_name = idx["vernacularname"]
        i_lang = idx["language"]
    except KeyError:
        log("表头和预期不符，停止")
        return 1

    lang_stat = collections.Counter()
    raw = collections.defaultdict(list)
    total = 0
    for line in stream:
        total += 1
        parts = line.rstrip("\r\n").split("\t")
        if len(parts) <= max(i_id, i_name, i_lang):
            continue
        lang = parts[i_lang].strip().lower()
        if not lang:
            continue
        lang_stat[lang] += 1
        if lang in ZH_LANGS:
            zh = parts[i_name].strip()
            if valid_zh(zh):
                raw[parts[i_id].strip()].append(zh)
    stream.close()
    log(f"俗名表总行数：{total:,}；中文相关语言分布：")
    for lang, count in lang_stat.most_common():
        if lang in ZH_LANGS or lang.startswith("zh"):
            log(f"  {lang:<8}{count:>9,}")
    log(f"带合法中文名的 taxonID：{len(raw):,}")

    if not raw:
        log("没有取到中文俗名")
        return 1

    # --- 第二遍：Taxon.tsv 取 taxonID -> canonicalName ---
    header, stream, _ = read_tsv(zf, tx_entry)
    idx = {name.lower(): i for i, name in enumerate(header)}
    log(f"分类表表头：{header[:12]}{' ...' if len(header) > 12 else ''}")
    i_id = idx["taxonid"]
    i_canon = idx.get("canonicalname")
    if i_canon is None:
        log("Taxon.tsv 缺少 canonicalName 列")
        return 1
    # 只有 属 + 种加词 的二元学名能和 entities.scientific_name 对上
    pairs = collections.defaultdict(list)
    matched_taxon = 0
    for line in stream:
        parts = line.rstrip("\r\n").split("\t")
        tid = parts[i_id].strip() if len(parts) > i_id else ""
        if tid not in raw:
            continue
        matched_taxon += 1
        canon = parts[i_canon].strip() if len(parts) > i_canon else ""
        if not canon or len(canon.split()) != 2:
            continue
        if not canon.split()[0][:1].isupper() or not canon.split()[1][:1].islower():
            continue
        pairs[normalize_sci(canon)].extend(raw[tid])
    stream.close()
    log(f"命中的中文 taxonID：{matched_taxon:,}；可用于匹配的二元学名：{len(pairs):,}")

    # --- 同名多译名时择优：字数少的优先（通常是正名），其次频次 ---
    out_rows = []
    for key, names in pairs.items():
        counter = collections.Counter(names)
        best = sorted(counter.items(), key=lambda kv: (len(kv[0]) > 5, -kv[1], len(kv[0])))[0][0]
        out_rows.append((key, best))
    out_rows.sort()

    out_dir = os.path.dirname(os.path.abspath(args.out))
    os.makedirs(out_dir, exist_ok=True)
    with io.open(args.out, "w", encoding="utf-8", newline="\n") as fh:
        fh.write("# source=GBIF backbone vernacularNames, language=chi\n")
        for key, zh in out_rows:
            fh.write(f"{key}\t{zh}\n")
    log(f"写出 {len(out_rows):,} 条 -> {args.out}")
    for key, zh in out_rows[:10]:
        log(f"  {key:<32}{zh}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
