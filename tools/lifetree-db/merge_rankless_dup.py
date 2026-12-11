import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")

c = sqlite3.connect(DB, timeout=120)
c.row_factory = sqlite3.Row
c.execute("PRAGMA synchronous = NORMAL")

def nxt(p):
    return p[:-1] + chr(ord(p[-1]) + 1)

def path_of(nid):
    r = c.execute("SELECT path FROM tree_nodes WHERE node_id = ?", (nid,)).fetchone()
    return r["path"] if r else None

dup = c.execute(
    """SELECT scientific_name AS sci FROM entities
       GROUP BY scientific_name COLLATE NOCASE HAVING COUNT(*) > 1"""
).fetchall()

plan = []
for r in dup:
    rows = c.execute(
        """SELECT e.uid, e.rank_label, e.zh_name, n.node_id, n.path,
                  (SELECT COUNT(*) FROM tree_nodes k WHERE k.parent_id = n.node_id) AS kids
           FROM entities e LEFT JOIN tree_nodes n ON n.entity_uid = e.uid
           WHERE e.scientific_name = ? COLLATE NOCASE""", (r["sci"],)).fetchall()
    ranked = [x for x in rows if (x["rank_label"] or "")]
    blank = [x for x in rows if not (x["rank_label"] or "")]
    if not ranked or not blank:
        continue
    keep = max(ranked, key=lambda x: (x["kids"] or 0))
    for b in blank:
        plan.append({"sci": r["sci"], "keep_node": keep["node_id"], "keep_uid": keep["uid"],
                     "drop_node": b["node_id"], "drop_uid": b["uid"], "kids": b["kids"] or 0})

leaf = [p for p in plan if p["kids"] == 0]
withkids = [p for p in plan if p["kids"] > 0]
print(f"计划：{len(plan)} 组，叶子 {len(leaf)}，带子级 {len(withkids)}", flush=True)

t0 = time.time()
for p in withkids:
    old = path_of(p["drop_node"])
    new = path_of(p["keep_node"])
    if not old or not new:
        continue
    c.execute(
        "UPDATE tree_nodes SET path = ? || SUBSTR(path, ?) WHERE path >= ? AND path < ?",
        (new, len(old) + 1, old, nxt(old)))
    c.execute("UPDATE tree_nodes SET parent_id = ? WHERE parent_id = ?",
              (p["keep_node"], p["drop_node"]))
print(f"子级接管完成 {time.time() - t0:.1f}s", flush=True)

t0 = time.time()
drop_nodes = [p["drop_node"] for p in plan if p["drop_node"]]
c.executemany("DELETE FROM tree_nodes WHERE node_id = ?", [(i,) for i in drop_nodes])
drop_uids = [p["drop_uid"] for p in plan if p["drop_uid"]]
c.executemany(
    """DELETE FROM entities WHERE uid = ?
       AND NOT EXISTS (SELECT 1 FROM tree_nodes WHERE entity_uid = ?)""",
    [(u, u) for u in drop_uids])
c.commit()
print(f"删除空阶元副本 {len(drop_nodes)} 个节点 / {len(drop_uids)} 个实体，{time.time() - t0:.1f}s", flush=True)

os.makedirs(BK, exist_ok=True)
with open(os.path.join(BK, f"drop_rankless_dup_{STAMP}.json"), "w", encoding="utf-8") as f:
    json.dump(plan, f, ensure_ascii=False)

q = lambda s: c.execute(s).fetchone()[0]
print("\n剩余同名组:", q("""SELECT COUNT(*) FROM (
        SELECT scientific_name FROM entities GROUP BY scientific_name COLLATE NOCASE
        HAVING COUNT(*) > 1)"""), flush=True)
print("孤儿", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid WHERE n.entity_uid IS NOT NULL AND e.uid IS NULL"),
      "| 断链", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN tree_nodes p ON p.node_id=n.parent_id WHERE n.parent_id IS NOT NULL AND p.node_id IS NULL"))
print("entities", f"{q('SELECT COUNT(*) FROM entities'):,}", "| tree_nodes", f"{q('SELECT COUNT(*) FROM tree_nodes'):,}")
c.close()
