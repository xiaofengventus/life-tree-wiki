import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
COL = r"E:\database\Catalogue of Life (COL)\col_taxonomy.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")
ROOT = "n_ott_304358"

c = sqlite3.connect(DB, timeout=120)
c.row_factory = sqlite3.Row
col = sqlite3.connect(COL)
col.row_factory = sqlite3.Row


def nxt(p):
    return p[:-1] + chr(ord(p[-1]) + 1)


def path_of(nid):
    r = c.execute("SELECT path FROM tree_nodes WHERE node_id = ?", (nid,)).fetchone()
    return r["path"] if r else None


def find_child_named(parent_path, name):
    return c.execute(
        """SELECT n.node_id, n.path FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
           WHERE e.scientific_name = ? COLLATE NOCASE
             AND n.path >= ? AND n.path < ? LIMIT 1""",
        (name, parent_path, parent_path[:-1] + "0"),
    ).fetchone()


def move(nid, new_parent, label):
    old = path_of(nid)
    np = path_of(new_parent)
    if not old or not np or old.startswith(np):
        return False
    c.execute(
        "UPDATE tree_nodes SET path = ? || SUBSTR(path, ?) WHERE path >= ? AND path < ?",
        (np, len(old) + 1, old, nxt(old)))
    order = c.execute(
        "SELECT COALESCE(MAX(sort_order),0)+1 FROM tree_nodes WHERE parent_id = ?",
        (new_parent,)).fetchone()[0]
    c.execute("UPDATE tree_nodes SET parent_id = ?, sort_order = ? WHERE node_id = ?",
              (new_parent, order, nid))
    return True


root_path = path_of(ROOT)
log = []
moved = skipped = 0

for rank, col_field in (("genus", "family"), ("family", "order"), ("order", "class")):
    rows = c.execute(
        """SELECT n.node_id, e.scientific_name AS sci FROM tree_nodes n
           JOIN entities e ON e.uid = n.entity_uid
           WHERE n.parent_id = ? AND COALESCE(e.rank_label,'') = ?""", (ROOT, rank)
    ).fetchall()
    if not rows:
        continue
    names = [r["sci"] for r in rows]
    info = {}
    for i in range(0, len(names), 400):
        part = names[i:i + 400]
        ph = ",".join("?" for _ in part)
        for r in col.execute(
            f"""SELECT scientificName, "{col_field}" AS parent_name, rank
                FROM taxa WHERE scientificName IN ({ph}) AND rank = ?""",
            part + [rank],
        ):
            info.setdefault(r["scientificName"], set()).add(r["parent_name"])

    print(f"\n[{rank}] 孤儿 {len(rows)}，COL 有 {col_field} 的 {len(info)}")
    for r in rows:
        parents = {p for p in info.get(r["sci"], set()) if p}
        if len(parents) != 1:
            skipped += 1
            continue
        target = find_child_named(root_path, next(iter(parents)))
        if not target:
            skipped += 1
            continue
        if move(r["node_id"], target["node_id"], r["sci"]):
            log.append(("col_move", r["node_id"], r["sci"], target["node_id"]))
            moved += 1

c.commit()
os.makedirs(BK, exist_ok=True)
with open(os.path.join(BK, f"euk_col_orphan_{STAMP}.json"), "w", encoding="utf-8") as f:
    json.dump(log, f, ensure_ascii=False)

q = lambda s: c.execute(s).fetchone()[0]
print(f"\n移动 {moved}，跳过 {skipped}")
print("\n剩余 Eukaryota 直接子级:")
for r in c.execute(
    """SELECT COALESCE(e.rank_label,'-') AS rk, COUNT(*) AS n
       FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
       WHERE n.parent_id = ? GROUP BY rk ORDER BY n DESC""", (ROOT,)
):
    print(f"  {r['rk']:<16}{r['n']:>5}")
print("\n孤儿", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid WHERE n.entity_uid IS NOT NULL AND e.uid IS NULL"),
      "| 断链", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN tree_nodes p ON p.node_id=n.parent_id WHERE n.parent_id IS NOT NULL AND p.node_id IS NULL"))
c.close()
col.close()
