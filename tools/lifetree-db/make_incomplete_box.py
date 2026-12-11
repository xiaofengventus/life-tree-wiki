import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")
ROOT = "n_ott_304358"
KEEP = {"n_xm_1a3a6576ea", "n_xm_8d5175fd16"}
BOX_ID = "n_user_incomplete_euk"
BOX_UID = "ent_user_incomplete_euk"

c = sqlite3.connect(DB, timeout=120)
c.row_factory = sqlite3.Row

print("path 上的索引:", [r[0] for r in c.execute(
    "SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='tree_nodes'")])

root_path = c.execute("SELECT path FROM tree_nodes WHERE node_id=?", (ROOT,)).fetchone()[0]
tree_id = c.execute("SELECT tree_id FROM tree_nodes WHERE node_id=?", (ROOT,)).fetchone()[0]
box_path = root_path + BOX_ID + "/"

c.execute(
    """INSERT OR IGNORE INTO entities(uid, scientific_name, zh_name, rank_label, tier, updated_at)
       VALUES (?, ?, ?, ?, 'curated', CURRENT_TIMESTAMP)""",
    (BOX_UID, "Eukaryota incertae sedis", "未完整", None))
c.execute(
    """INSERT OR IGNORE INTO tree_nodes(node_id, tree_id, parent_id, path, sort_order, entity_uid)
       VALUES (?, ?, ?, ?, 9999, ?)""",
    (BOX_ID, tree_id, ROOT, box_path, BOX_UID))

kids = c.execute(
    "SELECT node_id FROM tree_nodes WHERE parent_id=? AND node_id<>? ORDER BY sort_order",
    (ROOT, BOX_ID)).fetchall()
mv = [k["node_id"] for k in kids if k["node_id"] not in KEEP]
c.execute("CREATE TEMP TABLE mv(node_id TEXT PRIMARY KEY)")
c.executemany("INSERT INTO mv VALUES(?)", [(i,) for i in mv])
print(f"待移入 {len(mv)} 个直接子级")

t0 = time.time()
c.execute(
    """UPDATE tree_nodes
       SET path = ? || SUBSTR(path, ?)
       WHERE SUBSTR(path, 1, ?) = ?
         AND SUBSTR(path, ?, INSTR(SUBSTR(path, ?), '/') - 1) IN (SELECT node_id FROM mv)""",
    (box_path, len(root_path) + 1, len(root_path), root_path,
     len(root_path) + 1, len(root_path) + 1))
print(f"路径重写完成，{time.time() - t0:.1f}s")

t0 = time.time()
c.executemany(
    "UPDATE tree_nodes SET parent_id=?, sort_order=? WHERE node_id=?",
    [(BOX_ID, i + 1, n) for i, n in enumerate(mv)])
print(f"父级更新完成，{time.time() - t0:.1f}s")
c.commit()

os.makedirs(BK, exist_ok=True)
with open(os.path.join(BK, f"incomplete_box_{STAMP}.json"), "w", encoding="utf-8") as f:
    json.dump(mv, f, ensure_ascii=False)

q = lambda s: c.execute(s).fetchone()[0]
print("\nEukaryota 直接子级:", q("SELECT COUNT(*) FROM tree_nodes WHERE parent_id='n_ott_304358'"))
print("未完整 子级:", q("SELECT COUNT(*) FROM tree_nodes WHERE parent_id='n_user_incomplete_euk'"))
print("孤儿", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid WHERE n.entity_uid IS NOT NULL AND e.uid IS NULL"),
      "| 断链", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN tree_nodes p ON p.node_id=n.parent_id WHERE n.parent_id IS NOT NULL AND p.node_id IS NULL"))

bad = 0
for r in c.execute(
    """SELECT n.node_id, n.path, p.path AS pp FROM tree_nodes n JOIN tree_nodes p ON p.node_id=n.parent_id
       WHERE n.path >= ? AND n.path < ?""", (box_path, box_path[:-1] + "0")):
    if r["path"] != (r["pp"] or "") + r["node_id"] + "/":
        bad += 1
print("未完整子树路径不一致", bad)
c.close()
