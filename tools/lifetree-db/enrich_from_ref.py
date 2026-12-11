#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从旧库（资料库）给工作库补信息 —— 只跑一次，只补空字段。

规则：
  - 只挑工作库里「还有空字段」的行，已经填过的不再跑；
  - 只按拉丁学名精确匹配（大小写不敏感），中文名不参与；
  - 旧库里同名有多条时跳过，不猜（会列出来给你手动处理）；
  - 只填空，不覆盖你手写过或改过的值。

用法：
    python tools/lifetree-db/enrich_from_ref.py --dry-run --limit 5
    python tools/lifetree-db/enrich_from_ref.py
    python tools/lifetree-db/enrich_from_ref.py --report enrich_report.json

默认：
    工作库  E:\\database\\html\\lifetree_work.db
    资料库  E:\\database\\html\\lifetree_v2.db（只读打开）
"""

import argparse
import json
import os
import re
import sqlite3
import time

WORK_DB = r"E:\database\html\lifetree_work.db"
REF_DB = r"E:\database\html\lifetree_v2.db"

# 可以补的字段：工作库这一列 -> 旧库 entities 里的列
FILL_TEXT = [
    ("author", "author"),
    ("en_name", "en_name"),
    ("rank_label", "rank_label"),
    ("epoch_start", "epoch_start"),
    ("epoch_end", "epoch_end"),
    ("environment", "environment"),
    ("diet", "diet"),
    ("summary_md", "summary_md"),
]
FILL_NUMBER = [("ma_start", "ma_start"), ("ma_end", "ma_end")]
FILL_JSON = [
    ("synonyms_json", "synonyms_json"),
    ("aliases_json", "aliases_json"),
    ("external_ids_json", "external_ids_json"),
]

EMPTY_JSON = ("", None, "[]", "{}")


def norm_name(value):
    """学名归一化：去 †/*、去末尾括号里的作者年份、压缩空格、小写。"""
    text = str(value or "").strip()
    if not text:
        return ""
    text = text.replace("†", "").replace("*", "").replace("×", "x")
    text = re.sub(r"\s*[\(（][^()（）]*[)）]\s*$", "", text)
    text = re.sub(r"\s+", " ", text).strip().lower()
    return text


def is_empty(value):
    return value is None or (isinstance(value, str) and not value.strip())


def missing_columns(row):
    """返回这一行还能补哪些字段（只看空字段）。"""
    missing = []
    for column, _ in FILL_TEXT:
        value = row[column]
        if column == "rank_label":
            if is_empty(value) or str(value).strip().lower() == "unranked":
                missing.append(column)
        elif is_empty(value):
            missing.append(column)
    for column, _ in FILL_NUMBER:
        if row[column] is None:
            missing.append(column)
    for column, _ in FILL_JSON:
        if is_empty(row[column]) or str(row[column]).strip() in EMPTY_JSON:
            missing.append(column)
    return missing


def load_candidates(conn):
    conn.row_factory = sqlite3.Row
    rows = conn.execute(
        """
        SELECT n.node_id, e.uid AS entity_uid, e.scientific_name, e.zh_name,
               e.author, e.en_name, e.rank_label,
               e.ma_start, e.ma_end, e.epoch_start, e.epoch_end,
               e.environment, e.diet, e.summary_md,
               e.synonyms_json, e.aliases_json, e.external_ids_json
        FROM tree_nodes n
        JOIN entities e ON e.uid = n.entity_uid
        ORDER BY n.path
        """
    ).fetchall()
    result = []
    for row in rows:
        missing = missing_columns(row)
        if missing and norm_name(row["scientific_name"]):
            result.append((row, missing))
    return result


def lookup_ref(ref_conn, names):
    """一次查一批学名，返回 {归一化学名: [ref rows]}。"""
    found = {}
    names = [name for name in names if name]
    chunk = 400
    ref_conn.row_factory = sqlite3.Row
    for start in range(0, len(names), chunk):
        part = names[start : start + chunk]
        placeholders = ",".join("?" for _ in part)
        rows = ref_conn.execute(
            f"""
            SELECT uid, scientific_name, zh_name, author, en_name, rank_label,
                   is_extinct, ma_start, ma_end, epoch_start, epoch_end,
                   environment, diet, summary_md,
                   synonyms_json, aliases_json, external_ids_json
            FROM entities
            WHERE scientific_name COLLATE NOCASE IN ({placeholders})
            """,
            part,
        ).fetchall()
        for row in rows:
            key = norm_name(row["scientific_name"])
            if key:
                found.setdefault(key, []).append(row)
    return found


def build_update(row, missing, ref_row):
    """只填充空字段，返回 (sets, values) 和变更明细。"""
    sets = []
    values = []
    changes = {}
    for column, ref_column in FILL_TEXT:
        if column not in missing:
            continue
        value = ref_row[ref_column]
        if is_empty(value):
            continue
        value = str(value).strip()
        if column == "rank_label" and value.lower() == "unranked":
            continue
        sets.append(f"{column} = ?")
        values.append(value)
        changes[column] = value
    for column, ref_column in FILL_NUMBER:
        if column not in missing:
            continue
        value = ref_row[ref_column]
        if value is None:
            continue
        sets.append(f"{column} = ?")
        values.append(float(value))
        changes[column] = float(value)
    for column, ref_column in FILL_JSON:
        if column not in missing:
            continue
        value = ref_row[ref_column]
        if is_empty(value) or str(value).strip() in EMPTY_JSON:
            continue
        sets.append(f"{column} = ?")
        values.append(str(value).strip())
        changes[column] = str(value).strip()
    if sets:
        sets.append("updated_at = CURRENT_TIMESTAMP")
    return sets, values, changes


def main():
    parser = argparse.ArgumentParser(description="从资料库给工作库补空字段")
    parser.add_argument("--db", default=os.environ.get("LIFETREE_WORK_DB") or WORK_DB)
    parser.add_argument("--ref", default=os.environ.get("LIFETREE_REF_DB") or REF_DB)
    parser.add_argument("--limit", type=int, default=0, help="本次最多处理多少行（0 = 全部）")
    parser.add_argument("--dry-run", action="store_true", help="只看会改什么，不写库")
    parser.add_argument("--report", default="", help="把结果写成 JSON 文件")
    args = parser.parse_args()

    work_path = os.path.abspath(args.db)
    ref_path = os.path.abspath(args.ref)
    if not os.path.exists(work_path):
        raise SystemExit(f"工作库不存在：{work_path}")
    if not os.path.exists(ref_path):
        raise SystemExit(f"资料库不存在：{ref_path}")

    work = sqlite3.connect(work_path)
    ref = sqlite3.connect(f"file:{ref_path}?mode=ro", uri=True)

    candidates = load_candidates(work)
    if args.limit:
        candidates = candidates[: args.limit]
    print(f"工作库里还需要补信息的行：{len(candidates)}")

    names = sorted({norm_name(row["scientific_name"]) for row, _ in candidates})
    ref_map = lookup_ref(ref, names)

    stats = {"updated": 0, "fields": 0, "unmatched": [], "ambiguous": []}
    started = time.time()
    for row, missing in candidates:
        name = norm_name(row["scientific_name"])
        hits = ref_map.get(name) or []
        if not hits:
            stats["unmatched"].append(row["scientific_name"])
            continue
        # 同一个学名命中多条实体：不猜，留给人工
        if len(hits) > 1:
            stats["ambiguous"].append(
                {"name": row["scientific_name"], "hitCount": len(hits)}
            )
            continue
        sets, values, changes = build_update(row, missing, hits[0])
        if not sets:
            continue
        stats["updated"] += 1
        stats["fields"] += len(changes)
        if args.dry_run:
            print(f"[dry-run] {row['scientific_name']} -> {changes}")
            continue
        values.append(row["entity_uid"])
        work.execute(
            f"UPDATE entities SET {', '.join(sets)} WHERE uid = ?", values
        )

    if not args.dry_run:
        work.commit()
    work.close()
    ref.close()

    elapsed = int((time.time() - started) * 1000)
    print("")
    print(f"补上信息的行：{stats['updated']}，字段：{stats['fields']}，耗时 {elapsed} ms")
    print(f"没匹配到：{len(stats['unmatched'])}，同名多条：{len(stats['ambiguous'])}")
    for name in stats["unmatched"][:10]:
        print(f"  未匹配  {name}")
    for item in stats["ambiguous"][:10]:
        print(f"  同名 {item['hitCount']} 条  {item['name']}")

    if args.report:
        with open(args.report, "w", encoding="utf-8") as handle:
            json.dump(stats, handle, ensure_ascii=False, indent=2)
        print(f"报告已写入：{os.path.abspath(args.report)}")


if __name__ == "__main__":
    main()
