import gzip
import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")

LIFE = "n_ott_805080"
CELL = "n_ott_93302"
KEEP_LIFE = {"n_ott_93302", "n_ott_304358", "n_pbdb_288516", "n_pbdb_325028"}
KEEP_CELL = {"n_ott_996421"}  # Archaea

c = sqlite3.connect(DB, timeout=60)
c.row_factory = sqlite3.Row


def next_prefix(p):
    return p[:-1] + chr(ord(p[-1]) + 1)


def targets(parent, keep):
    rows = c.execute(
        "SELECT node_id, path, sort_order FROM tree_nodes WHERE parent_id = ?", (parent,)
    ).fetchall()
    return [r for r in rows if r["node_id"] not in keep]


victims = targets(LIFE, KEEP_LIFE) + targets(CELL, KEEP_CELL)
print(f"待删分支 {len(victims)} 个")

nodes, entities = [], []
for v in victims:
    for r in c.execute(
        """SELECT n.node_id, n.parent_id, n.path, n.entity_uid,
                  e.scientific_name, e.rank_label
           FROM tree_nodes n LEFT JOIN entities e ON e.uid = n.entity_uid
           WHERE n.path >= ? AND n.path < ?""",
        (v["path"], next_prefix(v["path"])),
    ):
        nodes.append(dict(r))

print(f"待删节点 {len(nodes):,}")
os.makedirs(BK, exist_ok=True)
bk = os.path.join(BK, f"top_junk_{STAMP}.jsonl.gz")
with gzip.open(bk, "wt", encoding="utf-8") as out:
    for n in nodes:
        out.write(json.dumps(n, ensure_ascii=False, default=str) + "\n")
print("备份 ->", bk)

ids = [n["node_id"] for n in nodes]
c.executemany("DELETE FROM tree_nodes WHERE node_id = ?", [(i,) for i in ids])
print("删除 tree_nodes", len(ids))

uids = [n["entity_uid"] for n in nodes if n["entity_uid"]]
c.executemany(
    """DELETE FROM entities WHERE uid = ?
       AND NOT EXISTS (SELECT 1 FROM tree_nodes n WHERE n.entity_uid = entities.uid)""",
    [(u,) for u in set(uids)],
)
print("清理孤立实体完成")
c.commit()

q = lambda s: c.execute(s).fetchone()[0]
print("\nlife 剩余子级:")
for r in c.execute(
    """SELECT e.scientific_name, e.zh_name, e.rank_label FROM tree_nodes n
       LEFT JOIN entities e ON e.uid = n.entity_uid
       WHERE n.parent_id = ? ORDER BY n.sort_order""", (LIFE,)):
    print(f"  {str(r[0]):<20}{r[1] or '':<8}{r[2] or ''}")

print("\ncellular organisms 剩余子级:")
for r in c.execute(
    """SELECT e.scientific_name, e.zh_name FROM tree_nodes n
       LEFT JOIN entities e ON e.uid = n.entity_uid
       WHERE n.parent_id = ? ORDER BY n.sort_order""", (CELL,)):
    print(f"  {str(r[0]):<20}{r[1] or ''}")

print(f"\nentities {q('SELECT COUNT(*) FROM entities'):,} | tree_nodes {q('SELECT COUNT(*) FROM tree_nodes'):,}")
print("孤儿", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid WHERE n.entity_uid IS NOT NULL AND e.uid IS NULL"))
print("断链", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN tree_nodes p ON p.node_id=n.parent_id WHERE n.parent_id IS NOT NULL AND p.node_id IS NULL"))
c.close()
