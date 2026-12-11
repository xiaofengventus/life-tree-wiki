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
rank_score = lambda rk: RANK_ORDER.get((rk or "").strip().lower(), 0)

c = sqlite3.connect(DB, timeout=60)
c.row_factory = sqlite3.Row

groups = c.execute(
    """SELECT scientific_name AS sci FROM entities
       GROUP BY scientific_name COLLATE NOCASE
       HAVING COUNT(DISTINCT COALESCE(rank_label,'')) > 1
       ORDER BY scientific_name"""
).fetchall()
print(f"待处理组：{len(groups):,}")

rows_out = []
same_origin, homonym = [], []
for g in groups:
    items = c.execute(
        """SELECT e.uid, e.scientific_name, COALESCE(e.rank_label,'') AS rk,
                  e.zh_name, e.external_ids_json,
                  (SELECT path FROM tree_nodes n WHERE n.entity_uid = e.uid LIMIT 1) AS path
           FROM entities e WHERE e.scientific_name = ? COLLATE NOCASE""",
        (g["sci"],),
    ).fetchall()
    if len(items) < 2:
        continue
    tops = {}
    for it in items:
        parts = [p for p in (it["path"] or "").split("/") if p]
        top = parts[1] if len(parts) > 1 else f"?{it['uid']}"
        tops.setdefault(top, []).append(it)
    if len(tops) > 1:
        homonym.append((g["sci"], tops))
    else:
        same_origin.append((g["sci"], items))

print(f"同源跨阶元（只差阶元）：{len(same_origin):,} 组")
print(f"同名异物（顶层分支不同）：{len(homonym):,} 组")

# 备份涉及的实体
os.makedirs(BK, exist_ok=True)
bk = os.path.join(BK, f"homonym_merge_{STAMP}.jsonl.gz")
n_bk = 0
with gzip.open(bk, "wt", encoding="utf-8") as out:
    for sci, items in same_origin:
        for it in items:
            out.write(json.dumps(dict(it), ensure_ascii=False, default=str) + "\n")
            n_bk += 1
print(f"备份 {n_bk:,} 行 -> {bk}")

# 合并：保留阶元最高的一条
merged_groups = merged_rows = 0
for sci, items in same_origin:
    ordered = sorted(items, key=lambda i: (-rank_score(i["rk"]), len(i["uid"])))
    canon = ordered[0]
    try:
        ext = json.loads(canon["external_ids_json"] or "{}")
    except Exception:
        ext = {}
    for dup in ordered[1:]:
        c.execute("UPDATE tree_nodes SET entity_uid = ? WHERE entity_uid = ?", (canon["uid"], dup["uid"]))
        if not (canon["zh_name"] or "").strip() and (dup["zh_name"] or "").strip():
            c.execute("UPDATE entities SET zh_name = ? WHERE uid = ?", (dup["zh_name"], canon["uid"]))
            canon = dict(canon)
            canon["zh_name"] = dup["zh_name"]
        try:
            ext.update({k: v for k, v in json.loads(dup["external_ids_json"] or "{}").items() if k not in ext})
        except Exception:
            pass
        c.execute("DELETE FROM entities WHERE uid = ?", (dup["uid"],))
        merged_rows += 1
    c.execute("UPDATE entities SET external_ids_json = ? WHERE uid = ?",
              (json.dumps(ext, ensure_ascii=False), canon["uid"]))
    merged_groups += 1

print(f"合并 {merged_groups:,} 组，删除 {merged_rows:,} 行实体")

# 同名异物打标：单独小表，只存有歧义的
c.execute(
    """CREATE TABLE IF NOT EXISTS homonym_tags (
           uid TEXT PRIMARY KEY,
           name TEXT NOT NULL,
           top_clade TEXT,
           rank_label TEXT,
           note TEXT,
           created_at TEXT DEFAULT CURRENT_TIMESTAMP)"""
)
tagged = 0
for sci, tops in homonym:
    for top, items in tops.items():
        for it in items:
            c.execute(
                """INSERT OR REPLACE INTO homonym_tags(uid, name, top_clade, rank_label, note)
                   VALUES (?,?,?,?,?)""",
                (it["uid"], sci, top, it["rk"], "同名异物：顶层分支不同"),
            )
            tagged += 1
c.commit()
print(f"同名异物打标 {tagged:,} 行")

print("\n=== 同名异物样例 ===")
for r in c.execute(
    """SELECT name, GROUP_CONCAT(top_clade || ':' || rank_label, ' | ') AS tops
       FROM homonym_tags GROUP BY name LIMIT 10"""
):
    print(f"  {r['name']:<22}{r['tops']}")

print("\n=== 合并样例（保留高阶元）===")
for r in c.execute(
    """SELECT scientific_name, rank_label FROM entities
       WHERE scientific_name IN ('Aquificae','Erysipelotrichaceae','Chlamydiae')"""
):
    print(f"  {r[0]:<24}{r[1]}")

print("\n最终：entities", f"{c.execute('SELECT COUNT(*) FROM entities').fetchone()[0]:,}",
      "| homonym_tags", f"{c.execute('SELECT COUNT(*) FROM homonym_tags').fetchone()[0]:,}")
c.close()
