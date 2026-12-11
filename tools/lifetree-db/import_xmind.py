#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 .xmind 文件直接导入工作库（不经过剪贴板文本）。

为什么不用粘贴：
  - .xmind 是一个 zip，真正的树在 content.json 里；
  - 剪贴板文本会把「空白主题」变成空行、把标题里的换行拆成多行，
    层级就会错位。直接读文件可以原样保留层级和空白节点。

用法：
    python tools/lifetree-db/import_xmind.py --file "x.xmind" --dry-run
    python tools/lifetree-db/import_xmind.py --file "x.xmind" --parent n_root_life

默认导入到根节点 n_root_life 下面，并跳过 XMind 自己的中心主题（生命Life），
只导入它的子级。要连中心主题一起导入，加 --include-root。
"""

import argparse
import json
import os
import re
import sqlite3
import time
import zipfile
from datetime import datetime

DEFAULT_DB = r"E:\database\html\lifetree_work.db"
BACKUP_DIR = os.environ.get("LIFETREE_BACKUP") or r"E:\database\backup"
TREE_ID = "tree_backbone"
ZW = re.compile(r"[\u200b-\u200d\ufeff]")


def normalize_title(raw):
    """去掉零宽字符；标题里的换行压成空格；首尾空白去掉。"""
    text = ZW.sub("", str(raw or ""))
    text = text.replace("\r", "\n")
    text = re.sub(r"\s*\n\s*", " ", text)
    return text.strip()


def load_root(path, sheet_index=0):
    with zipfile.ZipFile(path) as archive:
        names = archive.namelist()
        if "content.json" not in names:
            raise SystemExit("这个 .xmind 里没有 content.json，可能是旧格式，先另存为新版 XMind")
        data = json.loads(archive.read("content.json").decode("utf-8"))
    sheets = data if isinstance(data, list) else [data]
    if sheet_index >= len(sheets):
        raise SystemExit(f"只有 {len(sheets)} 个画布，取不到第 {sheet_index + 1} 个")
    sheet = sheets[sheet_index]
    root = sheet.get("rootTopic") or sheet.get("root")
    if not root:
        raise SystemExit("content.json 里没有 rootTopic")
    return sheet.get("title") or "", root


def flatten(root, include_root):
    """按先序展开成 [(depth, title, parent_index)]，索引就是父级在列表里的位置。"""
    rows = []

    def walk(topic, depth, parent_index):
        title = normalize_title(topic.get("title"))
        index = len(rows)
        rows.append((depth, title, parent_index))
        children = (topic.get("children") or {}).get("attached") or []
        for child in children:
            walk(child, depth + 1, index)

    if include_root:
        walk(root, 0, -1)
    else:
        children = (root.get("children") or {}).get("attached") or []
        for child in children:
            walk(child, 0, -1)
    return rows


def path_range(path):
    prefix = path or ""
    if prefix.endswith("/"):
        return prefix, prefix[:-1] + "0"
    return prefix, prefix + "0"


def backup_subtree(conn, parent_id):
    conn.row_factory = sqlite3.Row
    rows = conn.execute(
        "SELECT * FROM tree_nodes WHERE node_id = ?", (parent_id,)
    ).fetchall()
    if not rows:
        return ""
    parent = rows[0]
    low, high = path_range(parent["path"])
    nodes = conn.execute(
        "SELECT * FROM tree_nodes WHERE path >= ? AND path < ? ORDER BY path",
        (low, high),
    ).fetchall()
    os.makedirs(BACKUP_DIR, exist_ok=True)
    name = f"xmind_clear_{datetime.now():%Y%m%d_%H%M%S}_{parent_id}.json"
    target = os.path.join(BACKUP_DIR, name)
    with open(target, "w", encoding="utf-8") as handle:
        json.dump([dict(row) for row in nodes], handle, ensure_ascii=False, indent=2)
    return target


def main():
    parser = argparse.ArgumentParser(description="导入 .xmind 到工作库")
    parser.add_argument("--file", required=True)
    parser.add_argument("--db", default=os.environ.get("LIFETREE_WORK_DB") or DEFAULT_DB)
    parser.add_argument("--parent", default="n_root_life")
    parser.add_argument("--sheet", type=int, default=0, help="第几个画布（从 0 开始）")
    parser.add_argument("--include-root", action="store_true", help="连 XMind 中心主题一起导入")
    parser.add_argument("--clear", action="store_true", help="导入前清空父节点下已有的子树（会先备份）")
    parser.add_argument("--dry-run", action="store_true", help="只统计，不写库")
    args = parser.parse_args()

    file_path = os.path.abspath(args.file)
    db_path = os.path.abspath(args.db)
    if not os.path.exists(file_path):
        raise SystemExit(f"文件不存在：{file_path}")
    if not os.path.exists(db_path):
        raise SystemExit(f"工作库不存在：{db_path}")

    sheet_title, root = load_root(file_path, args.sheet)
    rows = flatten(root, args.include_root)
    blanks = sum(1 for _, title, _ in rows if not title)
    depth = max((d for d, _, _ in rows), default=0) + 1
    print(f"画布：{sheet_title!r}，主题：{len(rows)}，空白主题：{blanks}，层数：{depth}")
    print(f"前 10 条：")
    for d, title, _ in rows[:10]:
        print(f'  {"  " * d}{title!r}')

    if args.dry_run:
        print("dry-run：没有写库")
        return

    conn = sqlite3.connect(db_path)
    cur = conn.cursor()
    parent = cur.execute(
        "SELECT node_id, path FROM tree_nodes WHERE node_id = ?", (args.parent,)
    ).fetchone()
    if not parent:
        raise SystemExit(f"父节点不存在：{args.parent}")

    if args.clear:
        backup = backup_subtree(conn, args.parent)
        low, high = path_range(parent[1])
        cur.execute(
            "DELETE FROM tree_nodes WHERE path >= ? AND path < ? AND node_id <> ?",
            (low, high, args.parent),
        )
        print(f"已清空父节点下的旧子树，备份：{backup or '（没有可备份的节点）'}")

    order = cur.execute(
        "SELECT COALESCE(MAX(sort_order), 0) FROM tree_nodes WHERE parent_id = ?",
        (args.parent,),
    ).fetchone()[0]
    stamp = int(time.time() * 1000)
    ids = []
    paths = []
    for index, (_, title, parent_index) in enumerate(rows):
        node_id = f"n_xm_{stamp}_{index}"
        if parent_index < 0:
            parent_node_id = args.parent
            parent_path = parent[1]
        else:
            parent_node_id = ids[parent_index]
            parent_path = paths[parent_index]
        node_path = f"{parent_path}{node_id}/"
        ids.append(node_id)
        paths.append(node_path)
        cur.execute(
            """
            INSERT INTO tree_nodes
                (node_id, tree_id, parent_id, path, sort_order, branch_kind,
                 entity_uid, custom_title, collapsed)
            VALUES (?, ?, ?, ?, ?, ?, NULL, ?, 0)
            """,
            (
                node_id,
                TREE_ID,
                parent_node_id,
                node_path,
                order + index,
                "unnamed_clade" if not title else "attached",
                title or None,
            ),
        )
    conn.commit()
    print(f"已导入 {len(rows)} 个节点到 {args.parent}")
    conn.close()


if __name__ == "__main__":
    main()
