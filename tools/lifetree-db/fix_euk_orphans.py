import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")
ROOT = "n_ott_304358"

NON_TAXA = [
    "herbal medicine", "phototrophic eukaryote", "named eukaryotic clones",
    "mixed libraries", "mixed DNA libraries", "mixed EST libraries",
]
c = sqlite3.connect(DB, timeout=120)
c.row_factory = sqlite3.Row


def nxt(p):
    return p[:-1] + chr(ord(p[-1]) + 1)


def path_of(nid):
    r = c.execute("SELECT path FROM tree_nodes WHERE node_id = ?", (nid,)).fetchone()
    return r["path"] if r else None


log = []

print("=== 1. 清理非分类单元 ===")
for name in NON_TAXA:
    r = c.execute(
        """SELECT n.node_id, n.path, n.entity_uid FROM tree_nodes n
           JOIN entities e ON e.uid = n.entity_uid
           WHERE e.scientific_name = ? COLLATE NOCASE""", (name,)
    ).fetchone()
    if not r:
        continue
    ids = [x[0] for x in c.execute(
        "SELECT node_id FROM tree_nodes WHERE path >= ? AND path < ?", (r["path"], nxt(r["path"])))]
    c.executemany("DELETE FROM tree_nodes WHERE node_id = ?", [(i,) for i in ids])
    c.execute(
        """DELETE FROM entities WHERE uid = ?
           AND NOT EXISTS (SELECT 1 FROM tree_nodes WHERE entity_uid = ?)""",
        (r["entity_uid"], r["entity_uid"]))
    log.append(("delete_non_taxon", name, len(ids)))
    print(f"  删除 {name:<28}{len(ids)} 节点")

print("=== 2. 种 → 属 回填 ===")
low = c.execute(
    """SELECT n.node_id, n.path, e.scientific_name AS sci
       FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
       WHERE n.parent_id = ?
         AND COALESCE(e.rank_label,'') IN ('species','subspecies','varietas','forma')""",
    (ROOT,)
).fetchall()
moved = 0
for r in low:
    genus = r["sci"].split()[0]
    g = c.execute(
        """SELECT n.node_id, n.path FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
           WHERE e.scientific_name = ? COLLATE NOCASE
             AND n.path >= '/n_ott_805080/n_ott_304358/'
             AND n.path < '/n_ott_805080/n_ott_3043580'
             AND n.node_id <> ? LIMIT 1""",
        (genus, r["node_id"]),
    ).fetchone()
    if not g:
        continue
    old, np = r["path"], g["path"]
    if old.startswith(np):
        continue
    c.execute(
        "UPDATE tree_nodes SET path = ? || SUBSTR(path, ?) WHERE path >= ? AND path < ?",
        (np, len(old) + 1, old, nxt(old)))
    order = c.execute(
        "SELECT COALESCE(MAX(sort_order),0)+1 FROM tree_nodes WHERE parent_id = ?",
        (g["node_id"],)).fetchone()[0]
    c.execute("UPDATE tree_nodes SET parent_id = ?, sort_order = ? WHERE node_id = ?",
              (g["node_id"], order, r["node_id"]))
    log.append(("move_to_genus", r["node_id"], g["node_id"]))
    moved += 1
print(f"  回填 {moved} 个")

c.commit()
os.makedirs(BK, exist_ok=True)
with open(os.path.join(BK, f"euk_orphan_{STAMP}.json"), "w", encoding="utf-8") as f:
    json.dump(log, f, ensure_ascii=False)

q = lambda s: c.execute(s).fetchone()[0]
print("\n=== 剩余 Eukaryota 直接子级 ===")
for r in c.execute(
    """SELECT COALESCE(e.rank_label,'-') AS rk, COUNT(*) AS n
       FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
       WHERE n.parent_id = ? GROUP BY rk ORDER BY n DESC""", (ROOT,)
):
    print(f"  {r['rk']:<16}{r['n']:>5}")
print("\n孤儿", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid WHERE n.entity_uid IS NOT NULL AND e.uid IS NULL"),
      "| 断链", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN tree_nodes p ON p.node_id=n.parent_id WHERE n.parent_id IS NOT NULL AND p.node_id IS NULL"))
print(f"tree_nodes {q('SELECT COUNT(*) FROM tree_nodes'):,}")
c.close()
