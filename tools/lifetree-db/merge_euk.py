#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 Eucarya(PBDB) 与 Eukaryota(OTT) 合成一棵真核树。

保留节点：Eukaryota(OTT, n_ott_304358)
容器：Amorphea(n_xm_1a3a6576ea) ← Opisthokonta
      Diaphoretickes(n_xm_8d5175fd16) ← SAR / Archaeplastida
删除：Eucarya(n_pbdb_288516) 空壳
"""
import json
import os
import sqlite3
import time

DB = r"E:\database\html\lifetree_v2.db"
BK = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")

ROOT = "n_ott_304358"          # Eukaryota，保留
AMORPHEA = "n_xm_1a3a6576ea"
DIAPHOR = "n_xm_8d5175fd16"
EUCARYA = "n_pbdb_288516"      # PBDB 壳，待删

c = sqlite3.connect(DB, timeout=120)
c.row_factory = sqlite3.Row


def nxt(p):
    return p[:-1] + chr(ord(p[-1]) + 1)


def path_of(nid):
    r = c.execute("SELECT path FROM tree_nodes WHERE node_id = ?", (nid,)).fetchone()
    return r["path"] if r else None


def subtree_size(nid):
    p = path_of(nid)
    return c.execute(
        "SELECT COUNT(*) FROM tree_nodes WHERE path >= ? AND path < ?", (p, nxt(p))
    ).fetchone()[0]


def move(nid, new_parent, label=""):
    """把 nid 整棵子树挂到 new_parent 下，重写 path。"""
    old = path_of(nid)
    np = path_of(new_parent)
    if not old or not np:
        raise SystemExit(f"节点不存在：{nid} / {new_parent}")
    if old.startswith(np):
        raise SystemExit(f"拒绝：{nid} 已在 {new_parent} 之下")
    size = subtree_size(nid)
    t0 = time.time()
    c.execute(
        """UPDATE tree_nodes SET path = ? || SUBSTR(path, ?)
           WHERE path >= ? AND path < ?""",
        (np, len(old) + 1, old, nxt(old)),
    )
    order = c.execute(
        "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM tree_nodes WHERE parent_id = ?", (new_parent,)
    ).fetchone()[0]
    c.execute(
        "UPDATE tree_nodes SET parent_id = ?, sort_order = ? WHERE node_id = ?",
        (new_parent, order, nid),
    )
    print(f"  移动 {label or nid:<28} {size:>9,} 节点  {time.time() - t0:.1f}s", flush=True)


def child_named(parent, sci):
    return c.execute(
        """SELECT n.node_id FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
           WHERE n.parent_id = ? AND e.scientific_name = ? COLLATE NOCASE LIMIT 1""",
        (parent, sci),
    ).fetchone()


log = []
print("=== 步骤 1：Opisthokonta → Amorphea ===")
opistho = child_named(EUCARYA, "Opisthokonta")
if opistho:
    move(opistho["node_id"], AMORPHEA, "Opisthokonta")
    log.append(("move", opistho["node_id"], EUCARYA, AMORPHEA))

print("=== 步骤 2：SAR / Archaeplastida → Diaphoretickes ===")
for name in ("SAR", "Archaeplastida"):
    n = child_named(ROOT, name)
    if n:
        move(n["node_id"], DIAPHOR, name)
        log.append(("move", n["node_id"], ROOT, DIAPHOR))

print("=== 步骤 3：Eucarya 其余子级 → Eukaryota ===")
rest = c.execute(
    "SELECT node_id FROM tree_nodes WHERE parent_id = ?", (EUCARYA,)
).fetchall()
for r in rest:
    move(r["node_id"], ROOT, f"PBDB:{r['node_id']}")
    log.append(("move", r["node_id"], EUCARYA, ROOT))

print("=== 步骤 4：删 Eucarya 空壳 ===")
left = c.execute("SELECT COUNT(*) FROM tree_nodes WHERE parent_id = ?", (EUCARYA,)).fetchone()[0]
if left:
    raise SystemExit(f"Eucarya 仍有 {left} 个子级，终止")
uid = c.execute("SELECT entity_uid FROM tree_nodes WHERE node_id = ?", (EUCARYA,)).fetchone()[0]
c.execute("DELETE FROM tree_nodes WHERE node_id = ?", (EUCARYA,))
c.execute(
    """DELETE FROM entities WHERE uid = ?
       AND NOT EXISTS (SELECT 1 FROM tree_nodes WHERE entity_uid = ?)""", (uid, uid))
log.append(("delete", EUCARYA, uid))

os.makedirs(BK, exist_ok=True)
with open(os.path.join(BK, f"euk_merge_{STAMP}.json"), "w", encoding="utf-8") as f:
    json.dump(log, f, ensure_ascii=False, indent=1)
c.commit()

q = lambda s: c.execute(s).fetchone()[0]
print("\n=== 校验 ===")
print("  孤儿", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid WHERE n.entity_uid IS NOT NULL AND e.uid IS NULL"))
print("  断链", q("SELECT COUNT(*) FROM tree_nodes n LEFT JOIN tree_nodes p ON p.node_id=n.parent_id WHERE n.parent_id IS NOT NULL AND p.node_id IS NULL"))
bad = 0
for r in c.execute(
    """SELECT n.node_id, n.path, p.path AS pp FROM tree_nodes n
       JOIN tree_nodes p ON p.node_id=n.parent_id LIMIT 8000"""
):
    if r["path"] != (r["pp"] or "") + r["node_id"] + "/":
        bad += 1
print("  路径不一致(抽样8000)", bad)
print("\nEukaryota 子级:")
for r in c.execute(
    """SELECT e.scientific_name, e.rank_label,
              (SELECT COUNT(*) FROM tree_nodes x WHERE x.parent_id = n.node_id) AS kids
       FROM tree_nodes n LEFT JOIN entities e ON e.uid=n.entity_uid
       WHERE n.parent_id = ? ORDER BY n.sort_order""", (ROOT,)):
    print(f"  {str(r[0]):<22}{str(r[1] or '-'):<16}{r[2]:>4} 个子级")
print(f"\nentities {q('SELECT COUNT(*) FROM entities'):,} | tree_nodes {q('SELECT COUNT(*) FROM tree_nodes'):,}")
c.close()
