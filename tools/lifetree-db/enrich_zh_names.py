#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""中文名补录器：把外部中文名映射进 lifetree_v2.db 的 entities.zh_name。

设计原则（硬约束）：
  1. 只填空值：entities.zh_name 非空的记录一律不覆盖，冲突只报告不写入；
  2. 可追溯：每次写入记一条 entity_revisions，并在 external_ids_json 记 zh_source；
  3. 默认 dry-run：不加 --apply 只打印报告，绝不写库。

用法：
    python tools/lifetree-db/enrich_zh_names.py --source site            # 干跑
    python tools/lifetree-db/enrich_zh_names.py --source site --apply    # 真写
    python tools/lifetree-db/enrich_zh_names.py --source col --apply
    python tools/lifetree-db/enrich_zh_names.py --source tsv --tsv names.tsv --apply

数据源：
    site  站点已发布树的 document_json（archive/d1-life-tree-full.json），
          节点文本「中文名 拉丁名」是人工录入的，优先级最高；
    col   Catalogue of Life 的 col_taxonomy.db.chineseName（全库仅 6.3k 条，需学名归一化）；
    tsv   任意 (学名, 中文名) 两列表，便于接入 GBIF vernacular / Wikidata / CoL China。
"""

import argparse
import io
import json
import os
import re
import sqlite3
import tempfile
import time
import unicodedata

DEFAULT_DB = r"E:\database\html\lifetree_v2.db"
DEFAULT_COL = r"E:\database\Catalogue of Life (COL)\col_taxonomy.db"
DEFAULT_ARCHIVE = os.path.join(
    os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
    "archive",
    "d1-life-tree-full.json",
)

CJK_RUN = re.compile(r"[\u4e00-\u9fff]+")
LATIN_RUN = re.compile(r"[A-Za-z\u00c0-\u024f][A-Za-z\u00c0-\u024f'’.\-]*")
PAREN = re.compile(r"[（(][^）)]*[）)]")
STOP_LATIN = {
    "sp",
    "sp.",
    "spp",
    "spp.",
    "cf",
    "cf.",
    "aff",
    "aff.",
    "indet",
    "indet.",
    "incertae",
    "sedis",
    "nov",
    "n",
    "gen",
    "fam",
}
BAD_ZH_CHARS = set("或、/·，,；;：:丨|")
SOURCE_LABEL = {
    "site": "site_trees",
    "col": "col_chinese_name",
    "tsv": "tsv_import",
}


def log(message):
    print(message, flush=True)


def valid_zh(zh):
    if not zh:
        return False
    if not (2 <= len(zh) <= 8):
        return False
    if any(ch in BAD_ZH_CHARS for ch in zh):
        return False
    # 中文名不该混入拉丁字母或数字
    if re.search(r"[A-Za-z0-9]", zh):
        return False
    return True


def normalize_sci(sci):
    """归一化学名：去作者、去年份、只保留属 + 种加词。"""
    text = unicodedata.normalize("NFKC", str(sci or "")).replace("†", "").strip()
    tokens = [t for t in re.split(r"\s+", text) if t]
    tokens = [t for t in tokens if not re.search(r"\d", t)]
    if not tokens:
        return ""
    keep = [tokens[0]]
    if len(tokens) > 1 and tokens[1][:1].islower():
        keep.append(tokens[1])
    name = " ".join(keep)
    return name.strip(".,;:()[]").lower()


def split_label(text):
    """把节点文本拆成 (中文名, 学名)；混合脚本 token 会按字符类型切开。"""
    cleaned = PAREN.sub(" ", str(text or ""))
    zh_runs = CJK_RUN.findall(cleaned)
    latin_runs = [t for t in LATIN_RUN.findall(cleaned) if t.lower() not in STOP_LATIN]
    if not zh_runs or not latin_runs:
        return None
    zh = zh_runs[0]
    if not valid_zh(zh):
        return None
    if len(latin_runs) > 2:
        return None
    if len(latin_runs) == 2:
        if not latin_runs[1][:1].islower() or len(latin_runs[1]) < 2:
            return None
    sci = " ".join(latin_runs)
    if len(sci) < 4 or not latin_runs[0][:1].isupper():
        return None
    return zh, sci


# ---------------- 数据源适配 ----------------
def load_site_pairs(archive_path):
    pairs = {}
    ambiguous = 0
    with io.open(archive_path, encoding="utf-8") as handle:
        data = json.load(handle)
    trees = data.get("tables", {}).get("published_trees", [])

    def walk(node):
        nonlocal ambiguous
        text = (node.get("data") or {}).get("text")
        parsed = split_label(text)
        if parsed:
            zh, sci = parsed
            key = sci.lower()
            if key in pairs and pairs[key][0] != zh:
                ambiguous += 1
            pairs.setdefault(key, (zh, sci))
        for child in node.get("children") or []:
            walk(child)

    for row in trees:
        doc = row.get("document_json")
        if isinstance(doc, str):
            try:
                doc = json.loads(doc)
            except Exception:
                continue
        if isinstance(doc, dict):
            walk(doc.get("root") or {})
    return pairs, {"trees": len(trees), "ambiguous": ambiguous}


def load_col_pairs(col_path):
    pairs = {}
    if not os.path.exists(col_path):
        raise SystemExit(f"COL 源库不存在：{col_path}")
    conn = sqlite3.connect(col_path)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(
        """SELECT scientificName, chineseName FROM taxa
           WHERE chineseName IS NOT NULL AND chineseName<>''"""
    ).fetchall()
    conn.close()
    for row in rows:
        zh = str(row["chineseName"]).strip()
        if not valid_zh(zh):
            continue
        key = normalize_sci(row["scientificName"])
        if not key:
            continue
        pairs.setdefault(key, (zh, row["scientificName"]))
    return pairs, {"col_rows": len(rows)}


def load_tsv_pairs(tsv_path):
    pairs = {}
    with io.open(tsv_path, encoding="utf-8-sig") as handle:
        for index, line in enumerate(handle):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            parts = re.split(r"\t|,", line)
            if len(parts) < 2:
                continue
            sci, zh = parts[0].strip(), parts[1].strip()
            if index == 0 and not LATIN_RUN.match(sci):
                continue
            if not valid_zh(zh):
                continue
            key = normalize_sci(sci)
            if key:
                pairs.setdefault(key, (zh, sci))
    return pairs, {"tsv_rows": len(pairs)}


# ---------------- 匹配与写入 ----------------
def fetch_entities(cur, names, chunk=150):
    found = {}
    for start in range(0, len(names), chunk):
        part = names[start : start + chunk]
        placeholders = ",".join("?" for _ in part)
        rows = cur.execute(
            f"""SELECT uid, scientific_name, zh_name, rank_label, external_ids_json, tier
                FROM entities
                WHERE scientific_name COLLATE NOCASE IN ({placeholders})""",
            part,
        ).fetchall()
        for row in rows:
            found.setdefault(normalize_sci(row["scientific_name"]), row)
    return found


def apply_fills(cur, fills, source):
    written = 0
    label = SOURCE_LABEL[source]
    for row, zh in fills:
        cur.execute(
            """UPDATE entities
               SET zh_name = ?, updated_at = CURRENT_TIMESTAMP
               WHERE uid = ? AND (zh_name IS NULL OR zh_name = '')""",
            (zh, row["uid"]),
        )
        if cur.rowcount == 0:
            continue
        try:
            external = json.loads(row["external_ids_json"] or "{}")
        except Exception:
            external = {}
        external["zh_source"] = label
        cur.execute(
            "UPDATE entities SET external_ids_json = ? WHERE uid = ?",
            (json.dumps(external, ensure_ascii=False), row["uid"]),
        )
        cur.execute(
            """INSERT INTO entity_revisions
                   (rev_id, entity_uid, editor_id, diff_json, comment)
               VALUES (?, ?, ?, ?, ?)""",
            (
                f"rev_zh_{int(time.time() * 1000)}_{written}",
                row["uid"],
                f"system:{label}",
                json.dumps(
                    {
                        "scope": "entity",
                        "field": "zh_name",
                        "before": None,
                        "after": zh,
                        "source": label,
                    },
                    ensure_ascii=False,
                ),
                f"补录中文名（来源 {label}）",
            ),
        )
        written += 1
    return written


def main():
    parser = argparse.ArgumentParser(description="中文名补录（默认 dry-run）")
    parser.add_argument("--source", choices=["site", "col", "tsv"], required=True)
    parser.add_argument("--db", default=DEFAULT_DB)
    parser.add_argument("--col", default=DEFAULT_COL)
    parser.add_argument("--archive", default=DEFAULT_ARCHIVE)
    parser.add_argument("--tsv", default="")
    parser.add_argument("--apply", action="store_true", help="真正的写库开关")
    parser.add_argument("--report", default="", help="报告输出路径（默认临时目录）")
    args = parser.parse_args()

    if args.source == "site":
        if not os.path.exists(args.archive):
            raise SystemExit(f"归档不存在：{args.archive}")
        pairs, meta = load_site_pairs(args.archive)
    elif args.source == "col":
        pairs, meta = load_col_pairs(args.col)
    else:
        if not args.tsv:
            raise SystemExit("--source tsv 需要 --tsv <文件>")
        pairs, meta = load_tsv_pairs(args.tsv)

    log(f"[源 {args.source}] 提取可用配对：{len(pairs):,}  {meta}")

    conn = sqlite3.connect(args.db, timeout=15)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    found = fetch_entities(cur, list(pairs.keys()))
    log(f"命中 entities：{len(found):,}")

    fills, conflicts, missing = [], [], 0
    for key, (zh, sci) in pairs.items():
        row = found.get(key)
        if not row:
            missing += 1
            continue
        current = (row["zh_name"] or "").strip()
        if not current:
            fills.append((row, zh))
        elif current != zh:
            conflicts.append((sci, current, zh, row["uid"]))
        else:
            missing += 1  # 已一致，无需动作

    log(f"  可补录（当前为空）：{len(fills):,}")
    log(f"  冲突（已有不同中文名）：{len(conflicts):,}")
    log(f"  未命中/已一致：{missing:,}")

    if conflicts:
        log("\n冲突清单（不会自动覆盖，请人工判断）：")
        for sci, current, candidate, uid in conflicts[:30]:
            log(f"  {sci:<32} 现有「{current}」 vs 候选「{candidate}」  [{uid}]")
        if len(conflicts) > 30:
            log(f"  …… 其余 {len(conflicts) - 30} 条见报告")

    if fills:
        log("\n可补录样例：")
        for row, zh in fills[:20]:
            log(f"  {row['scientific_name']:<32} -> {zh}   ({row['rank_label']})")
        if len(fills) > 20:
            log(f"  …… 其余 {len(fills) - 20} 条见报告")

    report = {
        "source": args.source,
        "mode": "apply" if args.apply else "dry-run",
        "pairs": len(pairs),
        "meta": meta,
        "matched": len(found),
        "fillable": [{"uid": r["uid"], "sci": r["scientific_name"], "zh": zh} for r, zh in fills],
        "conflicts": [
            {"sci": sci, "current": current, "candidate": candidate, "uid": uid}
            for sci, current, candidate, uid in conflicts
        ],
        "generated_at": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    report_path = args.report or os.path.join(
        tempfile.gettempdir(), f"lifetree-zh-{args.source}-report.json"
    )
    with io.open(report_path, "w", encoding="utf-8") as handle:
        json.dump(report, handle, ensure_ascii=False, indent=1)
    log(f"\n报告：{report_path}")

    if not args.apply:
        log("当前是 dry-run，未写入数据库；确认无误后加 --apply 执行。")
        conn.close()
        return

    try:
        written = apply_fills(cur, fills, args.source)
        conn.commit()
        log(f"已写入 {written:,} 条中文名（每次写入都已记 entity_revisions）。")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


if __name__ == "__main__":
    main()
