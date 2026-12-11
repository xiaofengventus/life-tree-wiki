#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生命时序 · 新建「工作库」（从 0 开始的一棵空树）

和旧库 E:\\database\\html\\lifetree_v2.db 结构完全一致，所以 server.py / 画布 /
DOM 页都不需要改，只要把 --db 指向新文件即可。

用法：
    python tools/lifetree-db/init_work_db.py
    python tools/lifetree-db/init_work_db.py --db "D:\\data\\mytree.db"

建好之后：
    python tools/lifetree-db/server.py --db "E:\\database\\html\\lifetree_work.db"

库里只有一棵树、一个根节点「生命」，其余全是空的，等你从画布上建。
"""

import argparse
import os
import sqlite3

DEFAULT_DB = r"E:\database\html\lifetree_work.db"
TREE_ID = "tree_backbone"
ROOT_ID = "n_root_life"

SCHEMA = [
    """
    CREATE TABLE IF NOT EXISTS trees (
      tree_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      tree_type TEXT DEFAULT 'user_map',
      root_node_id TEXT,
      author_id TEXT,
      theme_config_json TEXT DEFAULT '{}',
      visibility TEXT DEFAULT 'public',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS entities (
      uid TEXT PRIMARY KEY,
      scientific_name TEXT,
      zh_name TEXT,
      en_name TEXT,
      aliases_json TEXT DEFAULT '[]',
      synonyms_json TEXT DEFAULT '[]',
      author TEXT,
      rank_label TEXT,
      is_extinct INTEGER DEFAULT 0,
      ma_start REAL,
      ma_end REAL,
      epoch_start TEXT,
      epoch_end TEXT,
      environment TEXT,
      diet TEXT,
      phylopic_uid TEXT,
      synapomorphies_json TEXT DEFAULT '[]',
      traits_json TEXT DEFAULT '{}',
      summary_md TEXT,
      external_ids_json TEXT DEFAULT '{}',
      tier TEXT DEFAULT 'seed_ott',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS tree_nodes (
      node_id TEXT PRIMARY KEY,
      tree_id TEXT NOT NULL,
      parent_id TEXT,
      path TEXT,
      sort_order REAL DEFAULT 0.0,
      branch_kind TEXT DEFAULT 'attached',
      entity_uid TEXT,
      custom_title TEXT,
      subtitle TEXT,
      note_md TEXT,
      tags_json TEXT DEFAULT '[]',
      divergence_ma REAL,
      group_type TEXT,
      edge_label TEXT,
      collapsed INTEGER DEFAULT 1,
      inline_style_json TEXT DEFAULT '{}'
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS homonym_tags (
      uid TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      top_clade TEXT,
      rank_label TEXT,
      note TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS entity_revisions (
      rev_id TEXT PRIMARY KEY,
      entity_uid TEXT NOT NULL,
      editor_id TEXT,
      diff_json TEXT NOT NULL,
      comment TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
    """,
    """
    CREATE TABLE IF NOT EXISTS tree_annotations (
      anno_id TEXT PRIMARY KEY,
      tree_id TEXT NOT NULL,
      anno_type TEXT NOT NULL,
      source_node_id TEXT NOT NULL,
      target_node_id TEXT,
      label TEXT,
      style_json TEXT DEFAULT '{}'
    )
    """,
    "CREATE INDEX IF NOT EXISTS idx_ent_sci_nocase ON entities(scientific_name COLLATE NOCASE)",
    "CREATE INDEX IF NOT EXISTS idx_ent_zh ON entities(zh_name)",
    "CREATE INDEX IF NOT EXISTS idx_ent_extinct ON entities(is_extinct)",
    "CREATE INDEX IF NOT EXISTS idx_tn_parent ON tree_nodes(parent_id)",
    "CREATE INDEX IF NOT EXISTS idx_tn_path ON tree_nodes(path)",
    "CREATE INDEX IF NOT EXISTS idx_tn_entity ON tree_nodes(entity_uid)",
]


def main():
    parser = argparse.ArgumentParser(description="新建生命树工作库")
    parser.add_argument("--db", default=os.environ.get("LIFETREE_WORK_DB") or DEFAULT_DB)
    parser.add_argument("--root-title", default="生命", help="根节点显示名")
    parser.add_argument("--force", action="store_true", help="库已存在也覆盖")
    args = parser.parse_args()

    path = os.path.abspath(args.db)
    if os.path.exists(path) and not args.force:
        print(f"已存在，未改动：{path}")
        print("要重建请加 --force（会删掉旧文件）。")
        return
    if os.path.exists(path) and args.force:
        os.remove(path)

    folder = os.path.dirname(path)
    if folder:
        os.makedirs(folder, exist_ok=True)

    conn = sqlite3.connect(path)
    cur = conn.cursor()
    cur.execute("PRAGMA journal_mode = WAL")
    for sql in SCHEMA:
        cur.execute(sql)

    cur.execute(
        """
        INSERT INTO trees (tree_id, title, description, tree_type, root_node_id)
        VALUES (?, ?, ?, 'user_map', ?)
        """,
        (TREE_ID, "我的生命树", "从空白开始，自己搭的一棵树", ROOT_ID),
    )
    cur.execute(
        """
        INSERT INTO tree_nodes
            (node_id, tree_id, parent_id, path, sort_order, branch_kind,
             entity_uid, custom_title, collapsed)
        VALUES (?, ?, NULL, ?, 0, 'root', NULL, ?, 0)
        """,
        (ROOT_ID, TREE_ID, f"/{ROOT_ID}/", args.root_title),
    )
    conn.commit()
    conn.close()

    print(f"已建好：{path}")
    print(f"根节点：{ROOT_ID}（{args.root_title}）")
    print("")
    print("启动服务（指向新库）：")
    print(f'  python tools/lifetree-db/server.py --db "{path}"')
    print("")
    print("打开画布：")
    print("  http://localhost:5174/life-tree-db/svg?root=n_root_life")
    print("")
    print("补信息（只跑没有信息的行，一次性）：")
    print(f'  python tools/lifetree-db/enrich_from_ref.py --db "{path}"')


if __name__ == "__main__":
    main()
