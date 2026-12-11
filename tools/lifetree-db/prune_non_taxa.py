import gzip
import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")

LIKE_PATTERNS = [
    "%metagenome%", "%environmental sample%", "environmental%",
    "unclassified %", "%unclassified%", "%mixed culture%",
    "%unclassified sequences%", "%miscellaneous%", "% clone %", "% clone",
    "%isolate%", "%isolates%", "%unidentified%", "%unknown%",
    "%unassigned%", "%uncultured%",
]
EXACT = {"collection", "hybrid", "mixed culture"}

c = sqlite3.connect(DB, timeout=60)
c.row_factory = sqlite3.Row

where = " OR ".join([f"scientific_name LIKE '{p}'" for p in LIKE_PATTERNS] +
                    [f"LOWER(scientific_name) = '{e}'" for e in EXACT])
rows = c.execute(
    f"""SELECT uid, scientific_name, rank_label FROM entities WHERE {where}"""
).fetchall()
print(f"命中实体 {len(rows):,}")

from collections import Counter
cnt = Counter()
for r in rows:
    for p in LIKE_PATTERNS:
        kw = p.strip("%")
        if kw in (r["scientific_name"] or "").lower():
            cnt[kw] += 1
            break
    else:
        cnt["精确匹配"] += 1
for k, v in cnt.most_common():
    print(f"  {k:<26}{v:>8}")

print("\n样例:")
for r in rows[:12]:
    print(f"  {r['scientific_name']:<46}{r['rank_label'] or '-'}")

# 找出这些实体的节点，按 path 前缀收集子树
nodes = []
seen_prefix = []
uids = [r["uid"] for r in rows]
for i in range(0, len(uids), 500):
    part = uids[i:i + 500]
    ph = ",".join("?" for _ in part)
    for n in c.execute(
        f"SELECT node_id, path, entity_uid FROM tree_nodes WHERE entity_uid IN ({ph})", part
    ):
        nodes.append(dict(n))

nodes.sort(key=lambda n: n["path"])
roots = []
for n in nodes:
    if any(n["path"].startswith(p) for p in seen_prefix):
        continue
    seen_prefix.append(n["path"])
    roots.append(n)

print(f"\n独立子树根 {len(roots):,} 个（节点 {len(nodes):,}）")


def next_prefix(p):
    return p[:-1] + chr(ord(p[-1]) + 1)


subtree = {}
for r in roots:
    cnt_ = c.execute(
        "SELECT COUNT(*) FROM tree_nodes WHERE path >= ? AND path < ?",
        (r["path"], next_prefix(r["path"])),
    ).fetchone()[0]
    subtree[r["node_id"]] = cnt_

big = {k: v for k, v in subtree.items() if v > 200}
print(f"其中子树 >200 节点的：{len(big)} 个")
for k, v in sorted(big.items(), key=lambda x: -x[1])[:8]:
    nm = c.execute(
        """SELECT e.scientific_name FROM tree_nodes n JOIN entities e ON e.uid=n.entity_uid
           WHERE n.node_id=?""", (k,)).fetchone()
    print(f"  {nm[0] if nm else k:<46}{v}")

# 备份并删除（跳过 >200 节点的，留待人工确认）
victims = [(r, subtree[r["node_id"]]) for r in roots if subtree[r["node_id"]] <= 200]
print(f"\n本次删除 {len(victims):,} 个子树，共 {sum(v for _, v in victims):,} 节点")

os.makedirs(BK, exist_ok=True)
bk = os.path.join(BK, f"non_taxa_{STAMP}.jsonl.gz")
n_bk = 0
with gzip.open(bk, "wt", encoding="utf-8") as out:
    for r, _ in victims:
        for n in c.execute(
            """SELECT n.node_id, n.parent_id, n.path, n.entity_uid,
                      e.scientific_name, e.rank_label
               FROM tree_nodes n LEFT JOIN entities e ON e.uid = n.entity_uid
               WHERE n.path >= ? AND n.path < ?""",
            (r["path"], next_prefix(r["path"])),
        ):
            out.write(json.dumps(dict(n), ensure_ascii=False) + "\n")
            n_bk += 1
print("备份", n_bk, "行 ->", bk)

ids = []
for r, _ in victims:
    for n in c.execute(
        "SELECT node_id FROM tree_nodes WHERE path >= ? AND path < ?",
        (r["path"], next_prefix(r["path"])),
    ):
        ids.append(n["node_id"])
c.executemany("DELETE FROM tree_nodes WHERE node_id = ?", [(i,) for i in ids])
print("删除节点", len(ids))

c.execute(
    """DELETE FROM entities WHERE uid IN (
           SELECT uid FROM entities WHERE uid NOT IN (
               SELECT entity_uid FROM tree_nodes WHERE entity_uid IS NOT NULL))
       AND (""" + where + ")"
)
orphan_deleted = c.total_changes
print("清理孤立实体完成")
c.commit()

q = lambda s: c.execute(s).fetchone()[0]
print(f"\nentities {q('SELECT COUNT(*) FROM entities'):,} | tree_nodes {q('SELECT COUNT(*) FROM tree_nodes'):,}")
print("孤儿", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid WHERE n.entity_uid IS NOT NULL AND e.uid IS NULL"))
print("断链", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN tree_nodes p ON p.node_id=n.parent_id WHERE n.parent_id IS NOT NULL AND p.node_id IS NULL"))
c.close()
