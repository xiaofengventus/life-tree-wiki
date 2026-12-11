import gzip
import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")

RANK_ORDER = {
    "domain": 100, "superkingdom": 95, "kingdom": 90, "subkingdom": 85,
    "superphylum": 82, "phylum": 80, "subphylum": 75, "infraphylum": 72,
    "superclass": 68, "class": 65, "subclass": 60, "infraclass": 58,
    "superorder": 55, "order": 50, "suborder": 45, "infraorder": 43,
    "superfamily": 40, "family": 35, "subfamily": 32, "tribe": 30,
    "subtribe": 28, "genus": 25, "subgenus": 22, "section": 20,
    "species": 10, "subspecies": 8,
}
score = lambda rk: RANK_ORDER.get((rk or "").strip().lower(), 0)

c = sqlite3.connect(DB, timeout=60)
c.row_factory = sqlite3.Row

groups = c.execute(
    """SELECT scientific_name AS sci, COUNT(*) AS n FROM entities
       GROUP BY scientific_name COLLATE NOCASE HAVING n > 1
       ORDER BY scientific_name"""
).fetchall()
print(f"当前同名组：{len(groups):,}")

# 收集 (name, top_clade) 内的重复
items = []
for g in groups:
    for e in c.execute(
        """SELECT e.uid, e.scientific_name, COALESCE(e.rank_label,'') AS rk, e.zh_name,
                  e.external_ids_json,
                  (SELECT path FROM tree_nodes n WHERE n.entity_uid = e.uid LIMIT 1) AS path
           FROM entities e WHERE e.scientific_name = ? COLLATE NOCASE""",
        (g["sci"],),
    ):
        parts = [p for p in (e["path"] or "").split("/") if p]
        items.append((dict(e), parts[1] if len(parts) > 1 else None))

buckets = {}
for it, top in items:
    buckets.setdefault((it["scientific_name"].lower(), top), []).append(it)

to_merge = [(k, v) for k, v in buckets.items() if len(v) > 1]
print(f"同一分支内仍重复的桶：{len(to_merge):,}，涉及 {sum(len(v) for _, v in to_merge):,} 行")

if to_merge:
    os.makedirs(BK, exist_ok=True)
    bk = os.path.join(BK, f"intra_clade_merge_{STAMP}.jsonl.gz")
    with gzip.open(bk, "wt", encoding="utf-8") as out:
        for _, rows in to_merge:
            for r in rows:
                out.write(json.dumps(r, ensure_ascii=False, default=str) + "\n")
    print("备份 ->", bk)

    merged = 0
    for _, rows in to_merge:
        rows = sorted(rows, key=lambda r: (-score(r["rk"]), len(r["uid"])))
        canon = rows[0]
        try:
            ext = json.loads(canon["external_ids_json"] or "{}")
        except Exception:
            ext = {}
        for dup in rows[1:]:
            c.execute("UPDATE tree_nodes SET entity_uid = ? WHERE entity_uid = ?", (canon["uid"], dup["uid"]))
            if not (canon["zh_name"] or "").strip() and (dup["zh_name"] or "").strip():
                c.execute("UPDATE entities SET zh_name = ? WHERE uid = ?", (dup["zh_name"], canon["uid"]))
                canon["zh_name"] = dup["zh_name"]
            try:
                for k, v in json.loads(dup["external_ids_json"] or "{}").items():
                    ext.setdefault(k, v)
            except Exception:
                pass
            c.execute("DELETE FROM entities WHERE uid = ?", (dup["uid"],))
            merged += 1
        c.execute("UPDATE entities SET external_ids_json = ? WHERE uid = ?",
                  (json.dumps(ext, ensure_ascii=False), canon["uid"]))
    c.commit()
    print(f"合并删除 {merged:,} 行")

# 重建标签
c.execute("DELETE FROM homonym_tags")
final = []
for g in c.execute(
    """SELECT scientific_name AS sci, COUNT(*) AS n FROM entities
       GROUP BY scientific_name COLLATE NOCASE HAVING n > 1"""
):
    rows = c.execute(
        """SELECT e.uid, e.scientific_name, COALESCE(e.rank_label,'') AS rk,
                  (SELECT path FROM tree_nodes n WHERE n.entity_uid = e.uid LIMIT 1) AS path
           FROM entities e WHERE e.scientific_name = ? COLLATE NOCASE""",
        (g["sci"],),
    ).fetchall()
    tops = {}
    for r in rows:
        parts = [p for p in (r["path"] or "").split("/") if p]
        top = parts[1] if len(parts) > 1 else f"?{r['uid']}"
        tops.setdefault(top, []).append(r)
    for top, rs in tops.items():
        for r in rs:
            c.execute(
                """INSERT OR REPLACE INTO homonym_tags(uid, name, top_clade, rank_label, note)
                   VALUES (?,?,?,?,?)""",
                (r["uid"], r["scientific_name"], top, r["rk"],
                 f"同名异物：共 {len(tops)} 个顶层分支"),
            )
    final.append((g["sci"], len(tops), len(rows)))

c.commit()
tagged = c.execute("SELECT COUNT(*) FROM homonym_tags").fetchone()[0]
print(f"\n最终同名组 {len(final):,} 组，标签行 {tagged:,}")
print("\n顶层分支最多的同名组：")
for sci, ntops, nrows in sorted(final, key=lambda x: -x[1])[:10]:
    print(f"  {sci:<24}{ntops} 个分支 / {nrows} 行")
c.close()
