#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""清理占位符节点 + 合并同阶元重复实体。

阶段：
  1. 备份待删 entities / tree_nodes 到 gzip JSONL
  2. 972 个内部占位节点的子级上提（含 path 重写）
  3. 删除占位符 nodes + entities
  4. 合并「学名 + 阶元」相同的重复实体（挪 tree_nodes.entity_uid）
"""
import gzip
import json
import os
import sqlite3
import sys
import time

DB = r"E:\database\html\lifetree_v2.db"
BK_DIR = r"E:\database\backup"
STAMP = time.strftime("%Y%m%d_%H%M")

PATTERNS = [
    "scientific_name LIKE 'uncultured%'",
    "scientific_name LIKE '%Incertae Sedis%'",
    "scientific_name LIKE '% sp.' OR scientific_name LIKE '% sp.%'",
    "scientific_name LIKE '%bacterium%'",
    "scientific_name LIKE 'environmental%'",
]
MERGED = " OR ".join(f"({p})" for p in PATTERNS)
MERGED_E = MERGED.replace("scientific_name", "e.scientific_name")


def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def next_prefix(path):
    return path[:-1] + chr(ord(path[-1]) + 1)


def main():
    os.makedirs(BK_DIR, exist_ok=True)
    conn = sqlite3.connect(DB, timeout=120)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA main.cache_size = -262144")
    cur = conn.cursor()

    # ---------- 1. 备份 ----------
    ent_path = os.path.join(BK_DIR, f"deleted_entities_{STAMP}.jsonl.gz")
    node_path = os.path.join(BK_DIR, f"deleted_nodes_{STAMP}.jsonl.gz")
    n_e = n_n = 0
    with gzip.open(ent_path, "wt", encoding="utf-8") as ent_out:
        for row in cur.execute(
            f"""SELECT uid, scientific_name, rank_label, zh_name, en_name, external_ids_json
                FROM entities WHERE {MERGED}"""
        ):
            ent_out.write(json.dumps(dict(row), ensure_ascii=False) + "\n")
            n_e += 1
            if n_e % 200000 == 0:
                log(f"  备份 entities {n_e:,}")
    with gzip.open(node_path, "wt", encoding="utf-8") as node_out:
        for row in cur.execute(
            f"""SELECT n.node_id, n.tree_id, n.parent_id, n.path, n.entity_uid
                FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
                WHERE {MERGED_E}"""
        ):
            node_out.write(json.dumps(dict(row), ensure_ascii=False) + "\n")
            n_n += 1
    log(f"备份完成：entities {n_e:,} / nodes {n_n:,}")
    log(f"  {ent_path}")
    log(f"  {node_path}")

    # ---------- 2. 内部占位节点上提 ----------
    cur.execute("CREATE TEMP TABLE del_node(node_id TEXT PRIMARY KEY)")
    cur.execute(
        f"""INSERT OR IGNORE INTO del_node
            SELECT n.node_id FROM tree_nodes n JOIN entities e ON e.uid = n.entity_uid
            WHERE {MERGED_E}"""
    )
    cur.execute(
        """CREATE TEMP TABLE internal AS
           SELECT t.node_id, t.parent_id, t.path FROM tree_nodes t
           WHERE t.node_id IN (SELECT node_id FROM del_node)
             AND EXISTS (SELECT 1 FROM tree_nodes c WHERE c.parent_id = t.node_id)"""
    )
    internal = cur.execute("SELECT * FROM internal").fetchall()
    log(f"内部占位节点 {len(internal):,} 个，开始上提子级")

    hoisted = skipped = 0
    for item in internal:
        pid, ppath = item["parent_id"], item["path"]
        if not pid:
            skipped += 1  # 占位符若是根，跳过删除，避免整棵树失根
            cur.execute("DELETE FROM del_node WHERE node_id = ?", (item["node_id"],))
            continue
        prow = cur.execute("SELECT path FROM tree_nodes WHERE node_id = ?", (pid,)).fetchone()
        if not prow:
            skipped += 1
            cur.execute("DELETE FROM del_node WHERE node_id = ?", (item["node_id"],))
            continue
        new_base = prow["path"]
        cur.execute(
            """UPDATE tree_nodes SET parent_id = ?
               WHERE parent_id = ? AND node_id <> ?""",
            (pid, item["node_id"], item["node_id"]),
        )
        cur.execute(
            """UPDATE tree_nodes SET path = ? || SUBSTR(path, ?)
               WHERE path >= ? AND path < ?""",
            (new_base, len(ppath) + 1, ppath, next_prefix(ppath)),
        )
        hoisted += 1
        if hoisted % 100 == 0:
            log(f"  已上提 {hoisted}/{len(internal)}")
    log(f"上提完成：{hoisted:,} 个，跳过 {skipped} 个")
    conn.commit()

    # ---------- 3. 删除 ----------
    t0 = time.time()
    cur.execute("DELETE FROM tree_nodes WHERE node_id IN (SELECT node_id FROM del_node)")
    log(f"删除 tree_nodes：{cur.rowcount:,} 行（{time.time() - t0:.1f}s）")
    conn.commit()

    t0 = time.time()
    cur.execute(
        """DELETE FROM entities WHERE uid IN (
               SELECT n.entity_uid FROM tree_nodes n JOIN del_node d ON d.node_id = n.node_id)"""
    )
    log(f"删除 entities（仍被节点引用的）：{cur.rowcount:,} 行")
    # 剩余：已无节点的占位实体
    cur.execute(
        f"""DELETE FROM entities WHERE {MERGED}
            AND uid NOT IN (SELECT entity_uid FROM tree_nodes WHERE entity_uid IS NOT NULL)"""
    )
    log(f"删除孤立占位实体：{cur.rowcount:,} 行（{time.time() - t0:.1f}s）")
    conn.commit()

    left = cur.execute(
        f"SELECT COUNT(*) FROM entities WHERE {MERGED}"
    ).fetchone()[0]
    log(f"残留占位实体：{left:,}")

    # ---------- 4. 合并同阶元重复 ----------
    groups = cur.execute(
        """SELECT scientific_name, COALESCE(rank_label,'') AS rk, COUNT(*) AS n
           FROM entities
           GROUP BY scientific_name COLLATE NOCASE, COALESCE(rank_label,'')
           HAVING n > 1"""
    ).fetchall()
    log(f"同阶元重复组：{len(groups):,}，开始合并")

    merged_rows = 0
    for idx, g in enumerate(groups):
        rows = cur.execute(
            """SELECT uid, zh_name, external_ids_json FROM entities
               WHERE scientific_name = ? COLLATE NOCASE
                 AND COALESCE(rank_label,'') = ?
               ORDER BY (zh_name IS NULL OR zh_name = ''), LENGTH(uid), uid""",
            (g["scientific_name"], g["rk"]),
        ).fetchall()
        if len(rows) < 2:
            continue
        canon = rows[0]
        try:
            ext = json.loads(canon["external_ids_json"] or "{}")
        except Exception:
            ext = {}
        for row in rows[1:]:
            cur.execute("UPDATE tree_nodes SET entity_uid = ? WHERE entity_uid = ?", (canon["uid"], row["uid"]))
            try:
                dup_ext = json.loads(row["external_ids_json"] or "{}")
            except Exception:
                dup_ext = {}
            for key, value in dup_ext.items():
                ext.setdefault(key, value)
            cur.execute("DELETE FROM entities WHERE uid = ?", (row["uid"],))
            merged_rows += 1
        cur.execute(
            "UPDATE entities SET external_ids_json = ? WHERE uid = ?",
            (json.dumps(ext, ensure_ascii=False), canon["uid"]),
        )
        if (idx + 1) % 2000 == 0:
            log(f"  已处理 {idx + 1}/{len(groups)} 组，合并 {merged_rows:,} 行")
            conn.commit()
    conn.commit()
    log(f"合并完成：删除重复实体 {merged_rows:,} 行")

    for table in ("entities", "tree_nodes"):
        log(f"  {table}: {cur.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]:,}")

    cur.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    conn.close()
    log("完成")


if __name__ == "__main__":
    sys.exit(main())
