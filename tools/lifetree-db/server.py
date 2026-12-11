#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生命时序 · 本地生命树数据库服务（SQLite -> HTTP JSON）

把工作库 E:\\database\\html\\lifetree_work.db 以 JSON 接口暴露给站点新页面 /life-tree-db。
仅监听 127.0.0.1，不对外网开放；前端通过 CORS 直连。
旧资料库 lifetree_v2.db 只读，只用来跑 enrich_from_ref.py 补 author / 年代。

启动：
    python tools/lifetree-db/init_work_db.py     # 第一次：建空树
    python tools/lifetree-db/server.py
    python tools/lifetree-db/server.py --port 8765 --db "E:\\database\\html\\lifetree_work.db"

接口：
    GET  /api/health
    GET  /api/trees
    GET  /api/tree?id=tree_backbone&root=<nodeId>&depth=3&limit=60&maxNodes=4000&expand=<id>&expandLimit=300
    GET  /api/node?id=<nodeId>
    GET  /api/search?q=<关键词>
    POST /api/node/blank    {parentId, edgeLabel}
    POST /api/node/create   {parentId, scientificName, zhName, ...}
    POST /api/node/update   {nodeId, node:{...}, entity:{...}, comment}
    POST /api/node/move     {nodeId, newParentId, sortOrder}
    POST /api/node/delete   {nodeId, confirmNodeId}
"""

import argparse
import json
import os
import secrets
import sqlite3
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

CROCKFORD_BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
_ULID_LOCK = threading.Lock()
_ULID_LAST_MS = 0
_ULID_LAST_RAND = 0


def new_ulid():
    """生成 26 位时间有序、密码学随机的 ULID（48-bit ms + 80-bit monotonic random）。"""
    global _ULID_LAST_MS, _ULID_LAST_RAND
    with _ULID_LOCK:
        now_ms = int(time.time() * 1000)
        if now_ms > _ULID_LAST_MS:
            _ULID_LAST_MS = now_ms
            _ULID_LAST_RAND = secrets.randbits(80)
        else:
            _ULID_LAST_RAND = (_ULID_LAST_RAND + 1) & ((1 << 80) - 1)
            if _ULID_LAST_RAND == 0:
                _ULID_LAST_MS += 1
        value = (_ULID_LAST_MS << 80) | _ULID_LAST_RAND

    chars = []
    for _ in range(26):
        chars.append(CROCKFORD_BASE32[value & 31])
        value >>= 5
    return "".join(reversed(chars))


def new_node_id(prefix="nd"):
    return f"{prefix}_{new_ulid()}"


def new_entity_uid():
    return f"ent_{new_ulid()}"


def clean_taxon_name(value):
    """剥离灭绝符号 †/‡ 与多余空白，保证中文名与学名表字段纯净。"""
    raw = str(value or "")
    had_extinct = ("†" in raw) or ("‡" in raw)
    cleaned = raw.replace("†", "").replace("‡", "").strip()
    return cleaned, had_extinct


_TX_CACHE_LOCK = threading.Lock()
_TX_CACHE = {}
_TX_CACHE_ORDER = []
_TX_CACHE_MAX = 128

DEFAULT_DB = r"E:\database\html\lifetree_work.db"
DEFAULT_TREE = "tree_backbone"
# 单次移动允许的最大后代数：path 前缀重写的成本与后代数成正比
MAX_MOVE_SUBTREE = 5000
DB_PATH = os.environ.get("LIFETREE_DB") or DEFAULT_DB
# 删除前把整棵子树落一份 JSON 到这里，误删可以从文件恢复
BACKUP_DIR = os.environ.get("LIFETREE_BACKUP") or r"E:\database\backup"

# 过滤 OTT 里的“环境样本 / 未定种 / 未分类”噪声节点，保证树面干净
JUNK_FILTER = """(
    n.entity_uid IS NULL
    OR e.scientific_name IS NULL
    OR (
        e.scientific_name NOT LIKE '%environmental%'
        AND e.scientific_name NOT LIKE '%uncultured%'
        AND e.scientific_name NOT LIKE '%unidentified%'
        AND e.scientific_name NOT LIKE '%miscellaneous%'
        AND e.scientific_name NOT LIKE '%metagenome%'
        AND e.scientific_name NOT LIKE '%metagenomic%'
        AND e.scientific_name NOT LIKE '%enrichment culture%'
        AND e.scientific_name NOT LIKE '%mixed culture%'
        AND e.scientific_name NOT LIKE '% sp.%'
        AND e.scientific_name NOT LIKE 'unclassified %'
    )
)"""

NODE_SELECT = """
SELECT
    n.node_id, n.parent_id, n.path, n.entity_uid, n.custom_title, n.subtitle,
    n.note_md, n.tags_json, n.branch_kind, n.edge_label, n.sort_order,
    n.group_type, n.divergence_ma,
    e.scientific_name, e.zh_name, e.en_name, e.author, e.rank_label,
    e.is_extinct, e.ma_start, e.ma_end, e.epoch_start, e.epoch_end,
    e.environment, e.diet, e.phylopic_uid, e.summary_md, e.tier,
    e.aliases_json, e.synonyms_json,
    (SELECT 1 FROM homonym_tags h WHERE h.uid = e.uid) AS is_homonym
FROM tree_nodes n
LEFT JOIN entities e ON e.uid = n.entity_uid
"""

ENTITY_FIELDS = {
    "scientificName": "scientific_name",
    "zhName": "zh_name",
    "enName": "en_name",
    "author": "author",
    "rankLabel": "rank_label",
    "isExtinct": "is_extinct",
    "maStart": "ma_start",
    "maEnd": "ma_end",
    "epochStart": "epoch_start",
    "epochEnd": "epoch_end",
    "environment": "environment",
    "diet": "diet",
    "summary": "summary_md",
    "tier": "tier",
}

NODE_FIELDS = {
    "customTitle": "custom_title",
    "subtitle": "subtitle",
    "note": "note_md",
    "edgeLabel": "edge_label",
    "branchKind": "branch_kind",
    "groupType": "group_type",
    "divergenceMa": "divergence_ma",
    "sortOrder": "sort_order",
}


def get_conn():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout = 8000")
    return conn


def parse_json(value, fallback):
    try:
        return json.loads(value) if value else fallback
    except Exception:
        return fallback


def fmt_ma(value):
    if value is None:
        return "?"
    return f"{float(value):.1f}"


def age_text(row):
    if row["ma_start"] is None and row["ma_end"] is None:
        if row["epoch_start"]:
            return f'{row["epoch_start"]}–{row["epoch_end"] or "现生"}'
        return ""
    if row["ma_start"] is None:
        return ""
    if row["is_extinct"]:
        end = fmt_ma(row["ma_end"]) if row["ma_end"] is not None else "?"
    else:
        end = "0" if not row["ma_end"] else fmt_ma(row["ma_end"])
    return f'{fmt_ma(row["ma_start"])}–{end} Ma'


def is_blank_node(row):
    return not row["entity_uid"] and not (row["custom_title"] or "").strip()


def node_label(row):
    if is_blank_node(row):
        return ""
    custom = (row["custom_title"] or "").strip()
    if custom:
        if row["is_extinct"] and not custom.lstrip().startswith(("†", "‡")):
            return f"†{custom}"
        return custom
    zh, _ = clean_taxon_name(row["zh_name"])
    sci, _ = clean_taxon_name(row["scientific_name"] or row["node_id"])
    text = f"{zh} {sci}".strip()
    if row["is_extinct"] and text:
        return f"†{text}"
    return text


def format_node(row, child_total=0, shown=0):
    zh_clean, _ = clean_taxon_name(row["zh_name"])
    sci_clean, _ = clean_taxon_name(row["scientific_name"])
    return {
        "id": row["node_id"],
        "parentId": row["parent_id"],
        "path": row["path"],
        "entityUid": row["entity_uid"],
        "isBlank": is_blank_node(row),
        "label": node_label(row),
        "labelText": "",
        "zhName": zh_clean,
        "scientificName": sci_clean,
        "enName": row["en_name"] or "",
        "author": row["author"] or "",
        "rankLabel": row["rank_label"] or "",
        "isExtinct": bool(row["is_extinct"]),
        "ageText": age_text(row),
        "maStart": row["ma_start"],
        "maEnd": row["ma_end"],
        "epochStart": row["epoch_start"] or "",
        "epochEnd": row["epoch_end"] or "",
        "environment": row["environment"] or "",
        "diet": row["diet"] or "",
        "customTitle": row["custom_title"] or "",
        "subtitle": row["subtitle"] or "",
        "note": row["note_md"] or "",
        "tags": parse_json(row["tags_json"], []),
        "edgeLabel": row["edge_label"] or "",
        "branchKind": row["branch_kind"] or "attached",
        "sortOrder": row["sort_order"],
        "groupType": row["group_type"] or "",
        "divergenceMa": row["divergence_ma"],
        "summary": row["summary_md"] or "",
        "aliases": parse_json(row["aliases_json"], []),
        "synonymCount": len(parse_json(row["synonyms_json"], [])),
        "isHomonym": bool(row["is_homonym"]),
        "tier": row["tier"] or "",
        "childTotal": int(child_total or 0),
        "shownChildren": int(shown or 0),
        "children": [],
    }


def get_child_counts(cur, parent_ids, chunk=800):
    ids = [i for i in parent_ids if i]
    if not ids:
        return {}
    result = {}
    for start in range(0, len(ids), chunk):
        part = ids[start : start + chunk]
        placeholders = ",".join("?" for _ in part)
        rows = cur.execute(
            f"""
            SELECT n.parent_id AS pid, COUNT(*) AS cnt
            FROM tree_nodes n
            LEFT JOIN entities e ON e.uid = n.entity_uid
            WHERE n.parent_id IN ({placeholders}) AND {JUNK_FILTER}
            GROUP BY n.parent_id
            """,
            part,
        ).fetchall()
        result.update({r["pid"]: r["cnt"] for r in rows})
    return result


def fetch_children(cur, parent_id, cap):
    if cap <= 0:
        return []
    return cur.execute(
        f"""
        {NODE_SELECT}
        WHERE n.parent_id = ? AND {JUNK_FILTER}
        ORDER BY n.sort_order, n.node_id
        LIMIT ?
        """,
        (parent_id, cap),
    ).fetchall()


def fetch_node_row(cur, node_id):
    return cur.execute(f"{NODE_SELECT} WHERE n.node_id = ?", (node_id,)).fetchone()


def path_range(path):
    """把 '/a/b/' 变成 ['/a/b/','/a/b0') —— 走 idx_tn_path 的 BINARY 范围扫描。

    LIKE 'prefix%' 在 SQLite 默认大小写不敏感时不走索引，4.67M 行的表上会全表扫。
    """
    prefix = path or ""
    if prefix.endswith("/"):
        return prefix, prefix[:-1] + "0"
    return prefix, prefix + "0"


def sort_child_rows(rows, counts):
    """同层排序：用户空白支优先 → 手动 sort_order → 直接子级多的演化支靠前 → id"""
    return sorted(
        rows,
        key=lambda r: (
            0 if r["entity_uid"] is None else 1,
            r["sort_order"] or 0,
            -counts.get(r["node_id"], 0),
            r["node_id"],
        ),
    )


def build_window(cur, root_id, depth, limit, max_nodes, expand_ids, expand_limit):
    """按层 BFS 抓取一棵“窗口树”：总节点数受 max_nodes 限制，避免单个父节点被饿死成 1~2 个。"""
    started = time.time()
    root_row = fetch_node_row(cur, root_id)
    if not root_row:
        return None

    root_counts = get_child_counts(cur, [root_id])
    root = format_node(root_row, root_counts.get(root_id, 0))
    total = 1
    frontier = [root]
    index = {root["id"]: root}

    for _ in range(depth):
        if not frontier or total >= max_nodes:
            break

        remaining = max_nodes - total
        # 如果剩余预算不足以给每个父节点分到像样的子级数量，就把配额均分，
        # 避免前几个节点各吃 200 个把下一个节点饿死到只剩 1~2 个。
        fair_cap = (
            max(16, remaining // len(frontier))
            if remaining < len(frontier) * limit
            else limit
        )

        child_rows = {}
        child_ids = []
        for parent in frontier:
            cap = expand_limit if parent["id"] in expand_ids else min(limit, fair_cap)
            rows = fetch_children(cur, parent["id"], cap)
            child_rows[parent["id"]] = rows
            child_ids.extend(r["node_id"] for r in rows)

        next_counts = get_child_counts(cur, child_ids)
        next_frontier = []

        for parent in frontier:
            shown = 0
            for row in sort_child_rows(child_rows[parent["id"]], next_counts):
                if total >= max_nodes:
                    break
                node = format_node(row, next_counts.get(row["node_id"], 0))
                index[row["node_id"]] = node
                parent["children"].append(node)
                total += 1
                shown += 1
                if node["childTotal"] > 0:
                    next_frontier.append(node)
            parent["shownChildren"] = shown
            if total >= max_nodes:
                break
        frontier = next_frontier

    return {
        "root": root,
        "nodeCount": total,
        "truncated": total >= max_nodes,
        "elapsedMs": int((time.time() - started) * 1000),
    }


def write_revision(cur, node_id, entity_uid, scope, before, after, comment, editor):
    cur.execute(
        """
        INSERT INTO entity_revisions (rev_id, entity_uid, editor_id, diff_json, comment)
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            f"rev_{new_ulid()}",
            entity_uid or "",
            editor or "local",
            json.dumps(
                {"scope": scope, "nodeId": node_id, "before": before, "after": after},
                ensure_ascii=False,
            ),
            comment or "",
        ),
    )


def decode_qs(values, default=""):
    """还原查询参数的 UTF-8。

    BaseHTTPRequestHandler 把请求行按 latin-1 解码，中文参数到手里已是乱码，
    这里再编回 latin-1 按 UTF-8 解一次即可（ASCII 参数不受影响）。
    """
    if isinstance(values, list):
        value = values[0] if values else default
    else:
        value = values or default
    try:
        return value.encode("latin-1").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return value


def clip(value, size=2000):
    if isinstance(value, str) and len(value) > size:
        return value[:size] + "…"
    return value


class Handler(BaseHTTPRequestHandler):
    server_version = "LifeTreeDB/1.0"

    # ---------- 基础设施 ----------
    def log_message(self, fmt, *args):  # 静默访问日志；错误在 _error 里打印
        return

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "86400")

    def send_json(self, data, status=200):
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self._cors()
        self.end_headers()
        self.wfile.write(raw)

    def send_error_json(self, message, status=400):
        self.send_json({"error": message}, status)

    def read_json_body(self):
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        try:
            return json.loads(raw or "{}")
        except Exception:
            raise ValueError("请求体不是合法 JSON")

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Content-Length", "0")
        self._cors()
        self.end_headers()

    # ---------- 入口 ----------
    def do_GET(self):
        parsed = urlparse(self.path)
        qs = parse_qs(parsed.query)
        conn = get_conn()
        cur = conn.cursor()
        try:
            path = parsed.path
            if path == "/api/health":
                return self.api_health(cur)
            if path == "/api/trees":
                return self.api_trees(cur)
            if path == "/api/tree":
                return self.api_tree(cur, qs)
            if path == "/api/children":
                return self.api_children(cur, qs)
            if path == "/api/node":
                return self.api_node(cur, qs)
            if path == "/api/search":
                return self.api_search(cur, qs)
            return self.send_error_json("接口不存在", 404)
        except ValueError as exc:
            return self.send_error_json(str(exc), 400)
        except Exception as exc:  # 兜底，避免线程直接崩掉
            print(f"[lifetree-db] GET {self.path} 失败: {exc}")
            return self.send_error_json(f"服务端错误：{exc}", 500)
        finally:
            conn.close()

    def do_POST(self):
        parsed = urlparse(self.path)
        conn = get_conn()
        cur = conn.cursor()
        try:
            body = self.read_json_body()
            path = parsed.path
            if path == "/api/node/blank":
                return self.api_node_blank(conn, cur, body)
            if path == "/api/node/create":
                return self.api_node_create(conn, cur, body)
            if path == "/api/node/update":
                return self.api_node_update(conn, cur, body)
            if path == "/api/node/move":
                return self.api_node_move(conn, cur, body)
            if path == "/api/node/delete":
                return self.api_node_delete(conn, cur, body)
            if path == "/api/node/names":
                return self.api_node_names(conn, cur, body)
            if path == "/api/tx/validate":
                return self.api_tx_validate(cur, body)
            if path == "/api/tx/commit":
                return self.api_tx_commit(conn, cur, body)
            return self.send_error_json("接口不存在", 404)
        except ValueError as exc:
            conn.rollback()
            return self.send_error_json(str(exc), 400)
        except Exception as exc:
            conn.rollback()
            print(f"[lifetree-db] POST {self.path} 失败: {exc}")
            return self.send_error_json(f"服务端错误：{exc}", 500)
        finally:
            conn.close()

    # ---------- 读接口 ----------
    def api_health(self, cur):
        counts = {}
        for table in ("entities", "tree_nodes", "trees", "entity_revisions"):
            counts[table] = cur.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
        self.send_json({"ok": True, "db": DB_PATH, "counts": counts})

    def api_trees(self, cur):
        rows = cur.execute(
            """
            SELECT tree_id, title, description, tree_type, root_node_id,
                   author_id, visibility, created_at
            FROM trees ORDER BY created_at
            """
        ).fetchall()
        self.send_json({"trees": [dict(r) for r in rows]})

    def api_tree(self, cur, qs):
        tree_id = (qs.get("id") or [DEFAULT_TREE])[0]
        row = cur.execute("SELECT * FROM trees WHERE tree_id = ?", (tree_id,)).fetchone()
        if not row:
            return self.send_error_json(f"树不存在：{tree_id}", 404)

        root_id = (qs.get("root") or [""])[0].strip() or row["root_node_id"]
        # 换库时前端可能还带着旧库的根 id：找不到就退回这棵树自己的根，
        # 免得打开画布直接 404（新工作库的根是 n_root_life）。
        if root_id and not fetch_node_row(cur, root_id) and row["root_node_id"]:
            root_id = row["root_node_id"]
        depth = max(1, min(6, int((qs.get("depth") or ["3"])[0])))
        limit = max(1, min(500, int((qs.get("limit") or ["60"])[0])))
        max_nodes = max(50, min(20000, int((qs.get("maxNodes") or ["4000"])[0])))
        expand_limit = max(limit, min(5000, int((qs.get("expandLimit") or ["300"])[0])))
        expand_ids = set(qs.get("expand") or [])

        window = build_window(
            cur, root_id, depth, limit, max_nodes, expand_ids, expand_limit
        )
        if not window:
            return self.send_error_json(f"节点不存在：{root_id}", 404)

        ancestors = self.ancestors_of(cur, window["root"]["path"], root_id)
        self.send_json(
            {
                "tree": {
                    "treeId": row["tree_id"],
                    "title": row["title"],
                    "description": row["description"] or "",
                    "rootNodeId": row["root_node_id"],
                },
                "ancestors": ancestors,
                "stats": {
                    "nodeCount": window["nodeCount"],
                    "truncated": window["truncated"],
                    "elapsedMs": window["elapsedMs"],
                    "depth": depth,
                    "limit": limit,
                },
                "root": window["root"],
            }
        )

    def api_children(self, cur, qs):
        """按需展开：只取某个节点的直接子级（分页 + 同层重要度排序）。"""
        parent_id = (qs.get("id") or [""])[0].strip()
        if not parent_id:
            return self.send_error_json("缺少节点 id", 400)
        offset = max(0, int((qs.get("offset") or ["0"])[0]))
        limit = max(1, min(500, int((qs.get("limit") or ["80"])[0])))

        if not fetch_node_row(cur, parent_id):
            return self.send_error_json(f"节点不存在：{parent_id}", 404)

        rows = cur.execute(
            f"""
            {NODE_SELECT}
            WHERE n.parent_id = ? AND {JUNK_FILTER}
            ORDER BY n.sort_order, n.node_id
            LIMIT 20000
            """,
            (parent_id,),
        ).fetchall()
        counts = get_child_counts(cur, [r["node_id"] for r in rows])
        ordered = sort_child_rows(rows, counts)
        page = ordered[offset : offset + limit]
        items = [format_node(r, counts.get(r["node_id"], 0)) for r in page]
        next_offset = offset + len(page) if offset + len(page) < len(ordered) else None
        self.send_json(
            {
                "parentId": parent_id,
                "total": len(ordered),
                "offset": offset,
                "children": items,
                "nextOffset": next_offset,
            }
        )

    def ancestors_of(self, cur, path, node_id):
        ids = [p for p in (path or "").split("/") if p and p != node_id]
        if not ids:
            return []
        placeholders = ",".join("?" for _ in ids)
        rows = cur.execute(
            f"""
            SELECT n.node_id, n.custom_title, n.entity_uid,
                   e.scientific_name, e.zh_name, e.is_extinct
            FROM tree_nodes n
            LEFT JOIN entities e ON e.uid = n.entity_uid
            WHERE n.node_id IN ({placeholders})
            """,
            ids,
        ).fetchall()
        found = {r["node_id"]: r for r in rows}
        result = []
        for aid in ids:
            r = found.get(aid)
            if not r:
                continue
            zh, _ = clean_taxon_name(r["zh_name"])
            sci, _ = clean_taxon_name(r["scientific_name"])
            custom = (r["custom_title"] or "").strip()
            label = zh or custom or sci or ""
            if r["is_extinct"] and label and not label.lstrip().startswith(("†", "‡")):
                label = f"†{label}"
            result.append({"id": aid, "label": label})
        return result

    def api_node(self, cur, qs):
        node_id = (qs.get("id") or [""])[0].strip()
        if not node_id:
            return self.send_error_json("缺少节点 id", 400)
        row = fetch_node_row(cur, node_id)
        if not row:
            return self.send_error_json(f"节点不存在：{node_id}", 404)

        counts = get_child_counts(cur, [node_id])
        node = format_node(row, counts.get(node_id, 0))
        node["children"] = [
            format_node(r, 0) for r in fetch_children(cur, node_id, 200)
        ]

        rev_rows = cur.execute(
            """
            SELECT rev_id, entity_uid, editor_id, diff_json, comment, created_at
            FROM entity_revisions
            WHERE entity_uid = ? OR json_extract(diff_json, '$.nodeId') = ?
            ORDER BY created_at DESC, rev_id DESC
            LIMIT 30
            """,
            (row["entity_uid"] or "", node_id),
        ).fetchall()
        revisions = [
            {
                "revId": r["rev_id"],
                "editor": r["editor_id"] or "",
                "comment": r["comment"] or "",
                "createdAt": r["created_at"],
                "diff": parse_json(r["diff_json"], {}),
            }
            for r in rev_rows
        ]

        self.send_json(
            {
                "node": node,
                "ancestors": self.ancestors_of(cur, row["path"], node_id),
                "revisions": revisions,
            }
        )

    def api_search(self, cur, qs):
        """搜索必须从 entities 起手。

        反面教材：从 tree_nodes（467 万行、path 字段很长）起手全表扫再 JOIN entities，
        7 GB 的库上一次查询就超时；entities 表的全表扫只要 2~3 秒。

        另外不能「三档都跑」：只要上一档有结果就立刻返回，否则每次搜索都要
        白白吃掉中文名全表扫 + 包含匹配全表扫的 6 秒。
        """
        q = decode_qs(qs.get("q")).strip()
        if not q:
            return self.send_json({"items": []})

        prefix = f"{q}%"
        contains = f"%{q}%"

        def run_stage(sql, params):
            found = []
            seen = set()
            for row in cur.execute(sql, params):
                uid = row["uid"]
                if uid and uid not in seen:
                    seen.add(uid)
                    found.append(uid)
                    if len(found) >= 40:
                        break
            return found

        def lookup(uids):
            placeholders = ",".join("?" for _ in uids)
            rows = cur.execute(
                f"""
                {NODE_SELECT}
                WHERE n.entity_uid IN ({placeholders})
                  AND {JUNK_FILTER}
                ORDER BY length(n.path)
                LIMIT 200
                """,
                uids,
            ).fetchall()
            # 同一个实体可能被挂在多处，只保留路径最短（离根最近）的那个节点
            picked = {}
            for row in rows:
                picked.setdefault(row["entity_uid"], row)
            result = []
            for uid in uids:
                row = picked.get(uid)
                if not row:
                    continue
                item = format_node(row)
                item.pop("children", None)
                result.append(item)
            return result

        def rank(items):
            lowered = q.lower()
            items.sort(
                key=lambda item: (
                    0
                    if lowered
                    in {
                        (item["scientificName"] or "").lower(),
                        (item["zhName"] or "").lower(),
                    }
                    else 1,
                    len(item["scientificName"] or item["zhName"] or ""),
                )
            )
            return items

        # 三档依次尝试；某一档「有实体但全被噪声过滤掉」时继续往下走，
        # 而不是直接返回空（vertebrate 这种半截词会落到第三档）。
        stages = [
            (
                "prefix-sci",
                """
                SELECT uid FROM entities
                WHERE scientific_name LIKE ?
                ORDER BY scientific_name COLLATE NOCASE
                LIMIT 40
                """,
                (prefix,),
            ),
            (
                "prefix-zh",
                """
                SELECT uid FROM entities
                WHERE zh_name LIKE ?
                LIMIT 40
                """,
                (prefix,),
            ),
            (
                "contains",
                """
                SELECT uid FROM entities
                WHERE scientific_name LIKE ? OR zh_name LIKE ?
                LIMIT 40
                """,
                (contains, contains),
            ),
        ]

        used_mode = stages[0][0]
        for used_mode, sql, params in stages:
            uids = run_stage(sql, params)
            if not uids:
                continue
            items = lookup(uids)
            if items:
                return self.send_json(
                    {"items": rank(items)[:30], "query": q, "mode": used_mode}
                )

        return self.send_json({"items": [], "query": q, "mode": used_mode})

    # ---------- 写接口共享事务原语 ----------
    def _json_list(self, items):
        return json.dumps(
            [str(item).strip() for item in (items or []) if str(item).strip()],
            ensure_ascii=False,
        )

    def _create_blank_node_tx(self, cur, parent_id, edge_label="", sort_order=None, comment="", editor=""):
        parent = cur.execute(
            "SELECT node_id, path FROM tree_nodes WHERE node_id = ?", (parent_id,)
        ).fetchone()
        if not parent:
            raise ValueError("父节点不存在")

        new_id = new_node_id("nd")
        new_path = f'{parent["path"]}{new_id}/'
        if sort_order is None:
            order = cur.execute(
                "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM tree_nodes WHERE parent_id = ?",
                (parent_id,),
            ).fetchone()[0]
        else:
            order = float(sort_order)

        cur.execute(
            """
            INSERT INTO tree_nodes
                (node_id, tree_id, parent_id, path, sort_order, branch_kind,
                 entity_uid, edge_label, collapsed)
            VALUES (?, ?, ?, ?, ?, 'unnamed_clade', NULL, ?, 0)
            """,
            (
                new_id,
                DEFAULT_TREE,
                parent_id,
                new_path,
                order,
                (edge_label or "").strip() or None,
            ),
        )
        write_revision(
            cur,
            new_id,
            "",
            "node_create",
            None,
            {"id": new_id, "parentId": parent_id, "edgeLabel": edge_label or ""},
            comment or "新建空白演化支",
            editor,
        )
        return {"nodeId": new_id, "path": new_path, "entityUid": None}

    def _create_named_node_tx(self, cur, parent_id, body, allow_homonym=False, sort_order=None, comment="", editor=""):
        parent = cur.execute(
            "SELECT node_id, path FROM tree_nodes WHERE node_id = ?", (parent_id,)
        ).fetchone()
        if not parent:
            raise ValueError("父节点不存在")

        sci, sci_ext = clean_taxon_name(body.get("scientificName"))
        zh, zh_ext = clean_taxon_name(body.get("zhName"))
        if not sci and not zh:
            raise ValueError("请至少填写学名或中文名")

        is_extinct = bool(body.get("isExtinct")) or sci_ext or zh_ext

        dup_uids = []
        if sci:
            dups = cur.execute(
                """
                SELECT e.uid
                FROM entities e
                WHERE e.scientific_name = ? COLLATE NOCASE
                  AND EXISTS (SELECT 1 FROM tree_nodes tn WHERE tn.entity_uid = e.uid)
                """,
                (sci,),
            ).fetchall()
            if dups:
                if not allow_homonym:
                    raise ValueError(
                        f"已存在同名实体「{sci}」。若是不同物种的同名异物，"
                        "请确认为「同名异物」后再提交。"
                    )
                dup_uids = [d["uid"] for d in dups]

        entity_uid = new_entity_uid()
        node_id = new_node_id("nd")
        new_path = f'{parent["path"]}{node_id}/'
        if sort_order is None:
            order = cur.execute(
                "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM tree_nodes WHERE parent_id = ?",
                (parent_id,),
            ).fetchone()[0]
        else:
            order = float(sort_order)

        cur.execute(
            """
            INSERT INTO entities
                (uid, scientific_name, zh_name, en_name, aliases_json, synonyms_json,
                 author, rank_label, is_extinct, ma_start, ma_end,
                 epoch_start, epoch_end, environment, diet, summary_md, tier)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'community_verified')
            """,
            (
                entity_uid,
                sci or zh,
                zh or None,
                (body.get("enName") or "").strip() or None,
                self._json_list(body.get("aliases")),
                self._json_list(body.get("synonyms")),
                (body.get("author") or "").strip() or None,
                (body.get("rankLabel") or "").strip() or "unranked",
                1 if is_extinct else 0,
                body.get("maStart"),
                body.get("maEnd"),
                (body.get("epochStart") or "").strip() or None,
                (body.get("epochEnd") or "").strip() or None,
                (body.get("environment") or "").strip() or None,
                (body.get("diet") or "").strip() or None,
                (body.get("summary") or "").strip() or None,
            ),
        )
        if dup_uids:
            for tag_uid in [*dup_uids, entity_uid]:
                cur.execute(
                    """INSERT OR REPLACE INTO homonym_tags
                           (uid, name, top_clade, rank_label, note)
                       VALUES (?, ?, '', '', '用户登记的同名异物')""",
                    (tag_uid, sci),
                )
        cur.execute(
            """
            INSERT INTO tree_nodes
                (node_id, tree_id, parent_id, path, sort_order, branch_kind,
                 entity_uid, custom_title, note_md, tags_json, edge_label, collapsed)
            VALUES (?, ?, ?, ?, ?, 'attached', ?, ?, ?, ?, ?, 0)
            """,
            (
                node_id,
                DEFAULT_TREE,
                parent_id,
                new_path,
                order,
                entity_uid,
                (body.get("customTitle") or "").strip() or None,
                (body.get("note") or "").strip() or None,
                self._json_list(body.get("tags")),
                (body.get("edgeLabel") or "").strip() or None,
            ),
        )
        write_revision(
            cur,
            node_id,
            entity_uid,
            "entity_create",
            None,
            {"id": node_id, "scientificName": sci, "zhName": zh, "isExtinct": is_extinct},
            comment or "新建物种节点",
            editor,
        )
        return {"nodeId": node_id, "entityUid": entity_uid, "path": new_path}

    def check_homonym_allowed(self, cur, sci, entity_uid, allow):
        """同名闸门：学名已被树上其他在用实体占用时，必须显式确认「允许同名异物」。"""
        if not sci:
            return
        dups = cur.execute(
            """
            SELECT e.uid
            FROM entities e
            WHERE e.scientific_name = ? COLLATE NOCASE
              AND e.uid <> ?
              AND EXISTS (SELECT 1 FROM tree_nodes tn WHERE tn.entity_uid = e.uid)
            """,
            (sci, entity_uid or ""),
        ).fetchall()
        if not dups:
            return
        if not allow:
            raise ValueError(
                f"已存在同名实体「{sci}」。若是不同物种的同名异物，"
                "请勾选「允许同名异物」后再保存。"
            )
        for tag_uid in [*[d["uid"] for d in dups], entity_uid]:
            cur.execute(
                """INSERT OR REPLACE INTO homonym_tags
                       (uid, name, top_clade, rank_label, note)
                   VALUES (?, ?, '', '', '用户登记的同名异物')""",
                (tag_uid, sci),
            )

    def drop_homonym_name(self, cur, name, entity_uid):
        """改名离开旧名后撤掉旧登记；旧名组只剩一个实体时整组撤销。"""
        if not name:
            return
        others = cur.execute(
            "SELECT COUNT(*) FROM homonym_tags WHERE name = ? AND uid <> ?",
            (name, entity_uid or ""),
        ).fetchone()[0]
        cur.execute(
            "DELETE FROM homonym_tags WHERE name = ? AND uid = ?", (name, entity_uid or "")
        )
        if others <= 1:
            cur.execute("DELETE FROM homonym_tags WHERE name = ?", (name,))

    def _update_node_tx(self, cur, node_id, node_patch, entity_patch, allow_homonym=False, comment="", editor="", clear_entity=False):
        row = fetch_node_row(cur, node_id)
        if not row:
            raise ValueError(f"节点不存在：{node_id}")

        node_patch = dict(node_patch or {})
        entity_patch = dict(entity_patch or {})
        before = {}
        after = {}

        if clear_entity and row["entity_uid"]:
            old_sci = (row["scientific_name"] or "").strip()
            before["entity_uid"] = row["entity_uid"]
            after["entity_uid"] = None
            cur.execute(
                "UPDATE tree_nodes SET entity_uid = NULL, branch_kind = 'unnamed_clade', custom_title = NULL WHERE node_id = ?",
                (node_id,),
            )
            self.drop_homonym_name(cur, old_sci, row["entity_uid"])
            entity_patch = {}
            row = fetch_node_row(cur, node_id)

        # ---- 节点自身字段 ----
        node_sets = []
        node_values = []
        for key, column in NODE_FIELDS.items():
            if key not in node_patch:
                continue
            value = node_patch[key]
            if column in ("note_md", "custom_title", "subtitle", "edge_label"):
                value = (value or "").strip() or None
            elif column in ("divergence_ma", "sort_order"):
                value = float(value) if value not in (None, "") else None
            if row[column] == value:
                continue
            before[column] = clip(row[column])
            after[column] = clip(value)
            node_sets.append(f"{column} = ?")
            node_values.append(value)
        if "tags" in node_patch:
            value = self._json_list(node_patch.get("tags"))
            if (row["tags_json"] or "[]") != value:
                before["tags_json"] = clip(row["tags_json"])
                after["tags_json"] = clip(value)
                node_sets.append("tags_json = ?")
                node_values.append(value)
        if node_sets:
            node_values.append(node_id)
            cur.execute(
                f"UPDATE tree_nodes SET {', '.join(node_sets)} WHERE node_id = ?",
                node_values,
            )

        # ---- 关联物种档案 ----
        entity_uid = row["entity_uid"]
        entity_sets = []
        entity_values = []
        if entity_patch:
            sci_cleaned, sci_ext = clean_taxon_name(entity_patch.get("scientificName"))
            zh_cleaned, zh_ext = clean_taxon_name(entity_patch.get("zhName"))
            if "scientificName" in entity_patch:
                entity_patch["scientificName"] = sci_cleaned
            if "zhName" in entity_patch:
                entity_patch["zhName"] = zh_cleaned
            if (sci_ext or zh_ext) and "isExtinct" not in entity_patch:
                entity_patch["isExtinct"] = True

            entity_row = None
            if entity_uid:
                entity_row = cur.execute(
                    "SELECT * FROM entities WHERE uid = ?", (entity_uid,)
                ).fetchone()
            else:
                if sci_cleaned or zh_cleaned:
                    entity_uid = new_entity_uid()
                    self.check_homonym_allowed(cur, sci_cleaned, entity_uid, allow_homonym)
                    cur.execute(
                        """
                        INSERT INTO entities (uid, scientific_name, zh_name, rank_label, tier)
                        VALUES (?, ?, ?, ?, 'user_draft')
                        """,
                        (entity_uid, sci_cleaned or zh_cleaned, zh_cleaned or None, "unranked"),
                    )
                    cur.execute(
                        "UPDATE tree_nodes SET entity_uid = ?, branch_kind = 'attached' WHERE node_id = ?",
                        (entity_uid, node_id),
                    )
                    before["entity_uid"] = None
                    after["entity_uid"] = entity_uid
                    entity_row = cur.execute(
                        "SELECT * FROM entities WHERE uid = ?", (entity_uid,)
                    ).fetchone()

            if entity_row is not None:
                new_sci = (entity_patch.get("scientificName") or "").strip()
                old_sci = (entity_row["scientific_name"] or "").strip()
                if new_sci and new_sci.lower() != old_sci.lower():
                    self.check_homonym_allowed(cur, new_sci, entity_uid, allow_homonym)
                for key, column in ENTITY_FIELDS.items():
                    if key not in entity_patch:
                        continue
                    value = entity_patch[key]
                    if column in ("scientific_name", "zh_name"):
                        value, _ = clean_taxon_name(value)
                        value = value or None
                    elif column in ("en_name", "author", "epoch_start", "epoch_end", "environment", "diet"):
                        value = (value or "").strip() or None
                    elif column == "rank_label":
                        value = (value or "").strip() or "unranked"
                    elif column == "is_extinct":
                        value = 1 if value else 0
                    elif column in ("ma_start", "ma_end"):
                        value = float(value) if value not in (None, "") else None
                    elif column == "summary_md":
                        value = (value or "").strip() or None
                    if entity_row[column] == value:
                        continue
                    before[column] = clip(entity_row[column])
                    after[column] = clip(value)
                    entity_sets.append(f"{column} = ?")
                    entity_values.append(value)
                if "aliases" in entity_patch:
                    value = self._json_list(entity_patch.get("aliases"))
                    if (entity_row["aliases_json"] or "[]") != value:
                        before["aliases_json"] = clip(entity_row["aliases_json"])
                        after["aliases_json"] = clip(value)
                        entity_sets.append("aliases_json = ?")
                        entity_values.append(value)
                if entity_sets:
                    entity_sets.append("updated_at = CURRENT_TIMESTAMP")
                    entity_values.append(entity_uid)
                    cur.execute(
                        f"UPDATE entities SET {', '.join(entity_sets)} WHERE uid = ?",
                        entity_values,
                    )
                if new_sci and new_sci.lower() != old_sci.lower():
                    self.drop_homonym_name(cur, old_sci, entity_uid)

        if before:
            write_revision(
                cur,
                node_id,
                entity_uid,
                "node_update",
                before,
                after,
                comment,
                editor,
            )
        return len(before), entity_uid

    def _move_node_tx(self, cur, node_id, target_id, position="inside", expected_parent="", sort_order=None, comment="", editor=""):
        if not node_id or not target_id:
            raise ValueError("缺少 nodeId / targetId")
        if position not in ("inside", "before", "after"):
            raise ValueError("position 只支持 inside / before / after")
        if node_id == target_id:
            raise ValueError("不能移动到自身之下")

        node = cur.execute(
            "SELECT node_id, parent_id, path, sort_order FROM tree_nodes WHERE node_id = ?",
            (node_id,),
        ).fetchone()
        target = cur.execute(
            "SELECT node_id, parent_id, path, sort_order FROM tree_nodes WHERE node_id = ?",
            (target_id,),
        ).fetchone()
        if not node or not target:
            raise ValueError("节点不存在")
        if expected_parent and (node["parent_id"] or "") != expected_parent:
            raise ValueError("该节点已被其他窗口移动过，请刷新后重试")

        if position == "inside":
            new_parent_id = target["node_id"]
        else:
            if not target["parent_id"]:
                raise ValueError("根节点没有同级位置")
            new_parent_id = target["parent_id"]

        parent = cur.execute(
            "SELECT node_id, path FROM tree_nodes WHERE node_id = ?", (new_parent_id,)
        ).fetchone()
        if not parent:
            raise ValueError("目标父节点不存在")
        if parent["path"].startswith(node["path"]):
            raise ValueError("不能把节点移动到自己的后代之下")

        low, high = path_range(node["path"])
        descendants = cur.execute(
            """SELECT COUNT(*) FROM tree_nodes
               WHERE path >= ? AND path < ? AND node_id <> ?""",
            (low, high, node_id),
        ).fetchone()[0]
        if descendants > MAX_MOVE_SUBTREE:
            raise ValueError(
                f"该分支含 {descendants:,} 个后代，超过单次移动上限 {MAX_MOVE_SUBTREE:,}，请分批移动"
            )

        old_path = node["path"]
        new_path = f'{parent["path"]}{node_id}/'
        if sort_order is not None:
            order = float(sort_order)
        elif position == "inside":
            order = cur.execute(
                "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM tree_nodes WHERE parent_id = ?",
                (new_parent_id,),
            ).fetchone()[0]
        else:
            order = self.compute_sibling_order(cur, target, position, node_id)

        cur.execute(
            "UPDATE tree_nodes SET parent_id = ?, path = ?, sort_order = ? WHERE node_id = ?",
            (new_parent_id, new_path, order, node_id),
        )
        cur.execute(
            """
            UPDATE tree_nodes
            SET path = ? || substr(path, ?)
            WHERE path >= ? AND path < ? AND node_id <> ?
            """,
            (new_path, len(old_path) + 1, low, high, node_id),
        )
        if position == "inside":
            cur.execute("UPDATE tree_nodes SET collapsed = 0 WHERE node_id = ?", (new_parent_id,))
        write_revision(
            cur,
            node_id,
            "",
            "node_move",
            {"parentId": node["parent_id"], "path": old_path, "sortOrder": node["sort_order"]},
            {"parentId": new_parent_id, "path": new_path, "sortOrder": order, "position": position},
            comment or "移动节点",
            editor,
        )
        return {"nodeId": node_id, "path": new_path, "sortOrder": order}

    def _delete_node_tx(self, cur, node_id, comment="", editor=""):
        node = cur.execute(
            "SELECT node_id, parent_id, path, entity_uid FROM tree_nodes WHERE node_id = ?",
            (node_id,),
        ).fetchone()
        if not node:
            return {"removed": 0, "backup": ""}
        if node["parent_id"] is None:
            raise ValueError("根节点不允许删除")

        low, high = path_range(node["path"])
        sub_rows = cur.execute(
            "SELECT entity_uid FROM tree_nodes WHERE path >= ? AND path < ?",
            (low, high),
        ).fetchall()
        removed = len(sub_rows)
        backup_path = self.backup_subtree(cur, node_id, low, high)
        cur.execute(
            "DELETE FROM tree_nodes WHERE path >= ? AND path < ?",
            (low, high),
        )

        # 清理整棵被删子树涉及的 homonym_tags，避免只剩 1 个成员的同名组误挂徽章
        sub_uids = {r["entity_uid"] for r in sub_rows if r["entity_uid"]}
        touched_names = set()
        for uid in sub_uids:
            still_used = cur.execute(
                "SELECT 1 FROM tree_nodes WHERE entity_uid = ? LIMIT 1", (uid,)
            ).fetchone()
            if still_used:
                continue
            tag_rows = cur.execute(
                "SELECT name FROM homonym_tags WHERE uid = ?", (uid,)
            ).fetchall()
            for tr in tag_rows:
                touched_names.add(tr["name"])
            cur.execute("DELETE FROM homonym_tags WHERE uid = ?", (uid,))

        for name in touched_names:
            left = cur.execute(
                "SELECT COUNT(*) FROM homonym_tags WHERE name = ?", (name,)
            ).fetchone()[0]
            if left <= 1:
                cur.execute("DELETE FROM homonym_tags WHERE name = ?", (name,))

        write_revision(
            cur,
            node_id,
            node["entity_uid"] or "",
            "node_delete",
            {"path": node["path"], "removedNodes": removed},
            None,
            comment or f"删除节点及其 {max(removed - 1, 0)} 个后代",
            editor,
        )
        return {"removed": removed, "backup": backup_path}

    # ---------- 单接口兼容写入口 ----------
    def api_node_blank(self, conn, cur, body):
        parent_id = (body.get("parentId") or "").strip()
        res = self._create_blank_node_tx(
            cur,
            parent_id,
            edge_label=body.get("edgeLabel") or "",
            comment=body.get("comment") or "",
            editor=body.get("editor"),
        )
        conn.commit()
        self.send_json({"ok": True, **res})

    def api_node_create(self, conn, cur, body):
        parent_id = (body.get("parentId") or "").strip()
        res = self._create_named_node_tx(
            cur,
            parent_id,
            body,
            allow_homonym=bool(body.get("allowHomonym")),
            comment=body.get("comment") or "",
            editor=body.get("editor"),
        )
        conn.commit()
        self.send_json({"ok": True, "nodeId": res["nodeId"], "entityUid": res["entityUid"]})

    def api_node_update(self, conn, cur, body):
        node_id = (body.get("nodeId") or "").strip()
        changed, _ = self._update_node_tx(
            cur,
            node_id,
            body.get("node") or {},
            body.get("entity") or {},
            allow_homonym=bool(body.get("allowHomonym")),
            comment=body.get("comment") or "",
            editor=body.get("editor"),
            clear_entity=bool(body.get("clearEntity")),
        )
        if not changed:
            conn.commit()
            return self.send_json({"ok": True, "changed": 0, "nodeId": node_id})
        conn.commit()
        fresh = fetch_node_row(cur, node_id)
        counts = get_child_counts(cur, [node_id])
        node = format_node(fresh, counts.get(node_id, 0))
        node.pop("children", None)
        self.send_json({"ok": True, "changed": changed, "node": node})

    def compute_sibling_order(self, cur, target, position, node_id):
        """三分区排序：取前后兄弟的中点，间隔过小时退化为 ±1，避免浮点精度耗尽。"""
        siblings = cur.execute(
            """SELECT node_id, sort_order FROM tree_nodes
               WHERE parent_id = ? AND node_id <> ?
               ORDER BY sort_order, node_id""",
            (target["parent_id"], node_id),
        ).fetchall()
        index = next((i for i, row in enumerate(siblings) if row["node_id"] == target["node_id"]), -1)
        current = float(target["sort_order"] or 0)

        if position == "before":
            if index <= 0:
                return current - 1
            previous = float(siblings[index - 1]["sort_order"] or 0)
            return (previous + current) / 2 if abs(current - previous) > 1e-6 else current - 1

        if index < 0 or index >= len(siblings) - 1:
            return current + 1
        following = float(siblings[index + 1]["sort_order"] or 0)
        return (current + following) / 2 if abs(following - current) > 1e-6 else current + 1

    def api_node_move(self, conn, cur, body):
        node_id = (body.get("nodeId") or "").strip()
        target_id = (body.get("targetId") or body.get("newParentId") or "").strip()
        position = (body.get("position") or "inside").strip()
        expected_parent = (body.get("expectedParentId") or "").strip()
        res = self._move_node_tx(
            cur,
            node_id,
            target_id,
            position=position,
            expected_parent=expected_parent,
            comment=body.get("comment") or "",
            editor=body.get("editor"),
        )
        conn.commit()
        self.send_json({"ok": True, **res})

    def api_node_names(self, conn, cur, body):
        """返回节点的其他名称（aliases）与异名（synonyms），用于详情面板查询。"""
        node_id = (body.get("nodeId") or "").strip()
        row = fetch_node_row(cur, node_id)
        if not row:
            raise ValueError("节点不存在")
        self.send_json(
            {
                "ok": True,
                "nodeId": node_id,
                "aliases": parse_json(row["aliases_json"], []),
                "synonyms": parse_json(row["synonyms_json"], []),
            }
        )

    def backup_subtree(self, cur, node_id, low, high):
        """删除前把整棵子树（节点 + 实体）写成 JSON，误删可从文件恢复。"""
        rows = cur.execute(
            """SELECT node_id, parent_id, path, sort_order, branch_kind, entity_uid,
                      edge_label, collapsed, custom_title, subtitle, note_md, tags_json
               FROM tree_nodes WHERE path >= ? AND path < ?""",
            (low, high),
        ).fetchall()
        nodes = [dict(row) for row in rows]
        entity_uids = [row["entity_uid"] for row in rows if row["entity_uid"]]
        entities = []
        if entity_uids:
            placeholders = ",".join("?" for _ in entity_uids)
            entity_rows = cur.execute(
                f"SELECT * FROM entities WHERE uid IN ({placeholders})", entity_uids
            ).fetchall()
            entities = [dict(row) for row in entity_rows]
        try:
            os.makedirs(BACKUP_DIR, exist_ok=True)
            stamp = time.strftime("%Y%m%d_%H%M%S")
            path = os.path.join(BACKUP_DIR, f"delete_{stamp}_{node_id}.json")
            with open(path, "w", encoding="utf-8") as fp:
                json.dump(
                    {
                        "deletedAt": stamp,
                        "rootNodeId": node_id,
                        "nodes": nodes,
                        "entities": entities,
                    },
                    fp,
                    ensure_ascii=False,
                    indent=2,
                )
            return path
        except Exception as error:  # 备份失败就不要删，宁可删不掉也不能删了没退路
            raise ValueError(f"删除前备份失败，已中止：{error}")

    def api_node_delete(self, conn, cur, body):
        node_id = (body.get("nodeId") or "").strip()
        confirm = (body.get("confirmNodeId") or "").strip()
        if not node_id:
            raise ValueError("缺少 nodeId")
        if confirm != node_id:
            raise ValueError("确认文本与节点 id 不一致")
        if not cur.execute("SELECT 1 FROM tree_nodes WHERE node_id = ?", (node_id,)).fetchone():
            raise ValueError("节点不存在")
        res = self._delete_node_tx(
            cur,
            node_id,
            comment=body.get("comment") or "",
            editor=body.get("editor"),
        )
        conn.commit()
        self.send_json({"ok": True, **res})

    # ---------- 批量事务预检与原子提交 ----------
    def api_tx_validate(self, cur, body):
        """提交前预检：必填拉丁名检查 + 批次内与库内拉丁学名查重。"""
        creates = body.get("creates") or []
        updates = body.get("updates") or []
        deletes = set(body.get("deletes") or [])

        # 收集被删除节点子树内的 node_id 与实体信息，避免「删了 A 又建 A」误报冲突，
        # 同时把被删除的同名节点信息返给前端，让用户选择「继承原节点 A」还是「删旧建新」。
        deleted_node_ids = set()
        deleted_by_sci = {}
        for del_id in deletes:
            row = cur.execute("SELECT path FROM tree_nodes WHERE node_id = ?", (del_id,)).fetchone()
            if not row:
                continue
            low, high = path_range(row["path"])
            for r in cur.execute(
                """
                SELECT n.node_id, n.path, n.entity_uid,
                       e.scientific_name, e.zh_name, e.rank_label
                FROM tree_nodes n
                LEFT JOIN entities e ON e.uid = n.entity_uid
                WHERE n.path >= ? AND n.path < ?
                """,
                (low, high),
            ).fetchall():
                deleted_node_ids.add(r["node_id"])
                sci_del, _ = clean_taxon_name(r["scientific_name"])
                if sci_del:
                    deleted_by_sci.setdefault(sci_del.lower(), []).append({
                        "nodeId": r["node_id"],
                        "entityUid": r["entity_uid"] or "",
                        "scientificName": sci_del,
                        "zhName": (r["zh_name"] or "").strip(),
                        "rankLabel": r["rank_label"] or "unranked",
                    })

        entries = []
        missing_scientific = []

        for item in creates:
            key = str(item.get("tempId") or "").strip()
            is_blank = bool(item.get("isBlank"))
            sci, _ = clean_taxon_name(item.get("scientificName"))
            zh, _ = clean_taxon_name(item.get("zhName"))
            custom = (item.get("customTitle") or "").strip()
            if not is_blank:
                if not sci:
                    missing_scientific.append({"key": key, "kind": "create", "zhName": zh, "customTitle": custom})
                else:
                    entries.append({"key": key, "kind": "create", "sci": sci, "zhName": zh, "ownEntityUid": ""})

        for item in updates:
            node_id = str(item.get("nodeId") or "").strip()
            if not node_id or node_id in deletes:
                continue
            row = fetch_node_row(cur, node_id)
            if not row:
                continue
            is_blank = bool(item.get("isBlank"))
            if is_blank:
                continue
            entity_patch = item.get("entity") or {}
            node_patch = item.get("node") or {}
            sci_raw = entity_patch["scientificName"] if "scientificName" in entity_patch else row["scientific_name"]
            zh_raw = entity_patch["zhName"] if "zhName" in entity_patch else row["zh_name"]
            custom_raw = node_patch["customTitle"] if "customTitle" in node_patch else row["custom_title"]
            sci, _ = clean_taxon_name(sci_raw)
            zh, _ = clean_taxon_name(zh_raw)
            custom = (custom_raw or "").strip()
            if not sci and (zh or custom or row["entity_uid"]):
                missing_scientific.append({"key": node_id, "kind": "update", "zhName": zh, "customTitle": custom})
            elif sci:
                old_sci, _ = clean_taxon_name(row["scientific_name"])
                # 只有新增实体或改了拉丁学名才参与重复询问
                if not row["entity_uid"] or sci.lower() != old_sci.lower():
                    entries.append({
                        "key": node_id,
                        "kind": "update",
                        "sci": sci,
                        "zhName": zh,
                        "ownEntityUid": row["entity_uid"] or "",
                    })

        # 批次内同拉丁名分组
        by_sci_lower = {}
        for entry in entries:
            by_sci_lower.setdefault(entry["sci"].lower(), []).append(entry)

        # 批量查询数据库已有实体
        unique_names = list({entry["sci"] for entry in entries})
        db_hits = {}
        for start in range(0, len(unique_names), 400):
            part = unique_names[start : start + 400]
            placeholders = ",".join("?" for _ in part)
            rows = cur.execute(
                f"""
                SELECT e.uid AS entity_uid, e.scientific_name, e.zh_name, e.rank_label, e.is_extinct,
                       n.node_id, n.path,
                       (SELECT 1 FROM homonym_tags h WHERE h.uid = e.uid) AS is_homonym
                FROM entities e
                JOIN tree_nodes n ON n.entity_uid = e.uid
                WHERE e.scientific_name COLLATE NOCASE IN ({placeholders})
                ORDER BY length(COALESCE(n.path, ''))
                """,
                part,
            ).fetchall()
            for r in rows:
                if r["node_id"] in deleted_node_ids:
                    continue
                k = (r["scientific_name"] or "").strip().lower()
                if k:
                    db_hits.setdefault(k, []).append(r)

        conflicts = []
        recreated_matches = []
        for entry in entries:
            sci_low = entry["sci"].lower()
            if entry["kind"] == "create" and deleted_by_sci.get(sci_low):
                recreated_matches.append({
                    "key": entry["key"],
                    "scientificName": entry["sci"],
                    "deletedNodes": deleted_by_sci[sci_low],
                })
            batch_siblings = [
                other["key"]
                for other in by_sci_lower.get(sci_low, [])
                if other["key"] != entry["key"]
            ]
            seen_uids = set()
            db_matches = []
            for r in db_hits.get(sci_low, []):
                uid = r["entity_uid"]
                if uid == entry["ownEntityUid"] or uid in seen_uids:
                    continue
                seen_uids.add(uid)
                breadcrumb = ""
                if r["path"] and r["node_id"]:
                    crumbs = self.ancestors_of(cur, r["path"], r["node_id"])
                    breadcrumb = " › ".join(c["label"] or "（空白）" for c in crumbs[-4:])
                db_matches.append({
                    "entityUid": uid,
                    "nodeId": r["node_id"] or "",
                    "scientificName": r["scientific_name"] or "",
                    "zhName": r["zh_name"] or "",
                    "rankLabel": r["rank_label"] or "unranked",
                    "isExtinct": bool(r["is_extinct"]),
                    "isHomonym": bool(r["is_homonym"]),
                    "breadcrumb": breadcrumb,
                })
            if batch_siblings or db_matches:
                conflicts.append({
                    "key": entry["key"],
                    "kind": entry["kind"],
                    "scientificName": entry["sci"],
                    "zhName": entry["zhName"],
                    "batchSiblings": batch_siblings,
                    "dbMatches": db_matches,
                })

        self.send_json({
            "ok": True,
            "missingScientific": missing_scientific,
            "conflicts": conflicts,
            "recreatedMatches": recreated_matches,
        })

    def _topo_sort_creates(self, creates):
        """按父子依赖排序新建列表，保证父临时节点先于子临时节点落库。"""
        by_id = {str(c.get("tempId") or "").strip(): c for c in creates}
        pending = list(creates)
        ordered = []
        done = set()
        while pending:
            next_pending = []
            progressed = False
            for item in pending:
                parent_ref = str(item.get("parentRef") or "").strip()
                if parent_ref not in by_id or parent_ref in done:
                    ordered.append(item)
                    done.add(str(item.get("tempId") or "").strip())
                    progressed = True
                else:
                    next_pending.append(item)
            if not progressed:
                raise ValueError("新建节点之间存在循环父子引用，无法提交")
            pending = next_pending
        return ordered

    def api_tx_commit(self, conn, cur, body):
        """单 SQLite 事务原子提交（支持幂等 clientTxId、异物同名登记、ULID 签发）。"""
        client_tx_id = str(body.get("clientTxId") or "").strip()
        if client_tx_id:
            with _TX_CACHE_LOCK:
                cached = _TX_CACHE.get(client_tx_id)
                if cached is not None:
                    return self.send_json(cached)

        creates = self._topo_sort_creates(body.get("creates") or [])
        updates = body.get("updates") or []
        moves = body.get("moves") or []
        deletes = body.get("deletes") or []
        comment = (body.get("comment") or "画布批量提交").strip()
        editor = body.get("editor")

        id_map = {}
        entity_map = {}
        stats = {"created": 0, "updated": 0, "moved": 0, "deleted": 0}

        def resolve_ref(ref):
            text = str(ref or "").strip()
            return id_map.get(text, text)

        conn.execute("BEGIN IMMEDIATE")

        # 1. 删除优先释放或后置？先建新再删旧避免「删父节点下又建」误判；
        #    唯一需要注意的是「先删掉重名旧节点再建同名新节点」：所以这里先执行 deletes？
        #    注意：如果新节点挂在已有节点下，且删掉的节点不可能是新节点的祖先，
        #    先删后建反而能让同批次「删掉旧同名节点 + 新建同名节点」不撞库！
        #    但为防前端同时删掉一个节点又把它作为 parentRef，先检查 parentRef 不能在 deletes 里。
        delete_set = {str(d).strip() for d in deletes if str(d).strip()}
        for item in creates:
            if str(item.get("parentRef") or "").strip() in delete_set:
                raise ValueError("待新建节点的父节点同时被标记删除")

        for del_id in deletes:
            target_id = str(del_id).strip()
            if not target_id:
                continue
            res = self._delete_node_tx(cur, target_id, comment=comment, editor=editor)
            if res["removed"]:
                stats["deleted"] += res["removed"]

        # 2. 新建节点
        for item in creates:
            temp_id = str(item.get("tempId") or "").strip()
            parent_id = resolve_ref(item.get("parentRef"))
            if not parent_id:
                raise ValueError(f"节点 {temp_id} 缺少父节点")
            resolution = (item.get("resolution") or "create").strip()
            sort_order = item.get("sortOrder")

            if resolution == "reuse":
                reuse_id = str(item.get("reuseNodeId") or "").strip()
                if not reuse_id:
                    raise ValueError(f"节点 {temp_id} 选择了复用已有实体但缺少 reuseNodeId")
                self._move_node_tx(
                    cur,
                    reuse_id,
                    parent_id,
                    position="inside",
                    sort_order=sort_order,
                    comment=comment,
                    editor=editor,
                )
                id_map[temp_id] = reuse_id
                stats["moved"] += 1
                continue

            if item.get("isBlank"):
                res = self._create_blank_node_tx(
                    cur,
                    parent_id,
                    edge_label=item.get("edgeLabel") or "",
                    sort_order=sort_order,
                    comment=comment,
                    editor=editor,
                )
                id_map[temp_id] = res["nodeId"]
                stats["created"] += 1
                continue

            res = self._create_named_node_tx(
                cur,
                parent_id,
                item,
                allow_homonym=(resolution == "homonym"),
                sort_order=sort_order,
                comment=comment,
                editor=editor,
            )
            id_map[temp_id] = res["nodeId"]
            if res.get("entityUid"):
                entity_map[temp_id] = res["entityUid"]
            stats["created"] += 1

        # 3. 更新节点与实体
        for item in updates:
            node_id = resolve_ref(item.get("nodeId"))
            if not node_id or node_id in delete_set:
                continue
            resolution = (item.get("resolution") or "update").strip()
            changed, ent_uid = self._update_node_tx(
                cur,
                node_id,
                item.get("node") or {},
                item.get("entity") or {},
                allow_homonym=(resolution == "homonym"),
                comment=comment,
                editor=editor,
                clear_entity=bool(item.get("isBlank")),
            )
            if changed:
                stats["updated"] += 1
            if ent_uid:
                entity_map[node_id] = ent_uid

        # 4. 移动节点 / 同层重排
        for item in moves:
            node_id = resolve_ref(item.get("nodeId"))
            target_id = resolve_ref(item.get("targetRef"))
            if not node_id or not target_id or node_id in delete_set:
                continue
            self._move_node_tx(
                cur,
                node_id,
                target_id,
                position=(item.get("position") or "inside").strip(),
                expected_parent=str(item.get("expectedParentId") or "").strip(),
                sort_order=item.get("sortOrder"),
                comment=comment,
                editor=editor,
            )
            stats["moved"] += 1

        conn.commit()
        result = {
            "ok": True,
            "idMap": id_map,
            "entityMap": entity_map,
            "stats": stats,
        }
        if client_tx_id:
            with _TX_CACHE_LOCK:
                if client_tx_id not in _TX_CACHE:
                    _TX_CACHE[client_tx_id] = result
                    _TX_CACHE_ORDER.append(client_tx_id)
                    if len(_TX_CACHE_ORDER) > _TX_CACHE_MAX:
                        oldest = _TX_CACHE_ORDER.pop(0)
                        _TX_CACHE.pop(oldest, None)
        self.send_json(result)


class LifetreeServer(ThreadingHTTPServer):
    # Windows 下 SO_REUSEADDR 允许两个进程同时绑同一个端口，
    # 结果是新代码起不来、旧进程继续接请求。关掉它，端口被占就直接报错。
    allow_reuse_address = False


def main():
    global DB_PATH
    parser = argparse.ArgumentParser(description="生命时序本地生命树数据库服务")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--db", default=DB_PATH)
    args = parser.parse_args()

    DB_PATH = args.db
    if not os.path.exists(DB_PATH):
        raise SystemExit(
            f"数据库不存在：{DB_PATH}\n"
            "先建库：python tools/lifetree-db/init_work_db.py"
        )

    server = LifetreeServer((args.host, args.port), Handler)
    server.daemon_threads = True
    print(f"[lifetree-db] 数据库：{DB_PATH}")
    print(f"[lifetree-db] 服务已启动：http://{args.host}:{args.port}")
    print("[lifetree-db] 站点页面：http://localhost:5173/life-tree-db")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[lifetree-db] 已停止")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
