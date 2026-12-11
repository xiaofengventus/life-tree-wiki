/**
 * lifeTreeDb - 本地生命树数据库服务（tools/lifetree-db/server.py）的客户端。
 *
 * 该服务把 E:\database\html\lifetree_v2.db 以 JSON 暴露在 127.0.0.1:8765，
 * 与站点自身的 /api（Cloudflare D1）完全独立，因此这里直接请求绝对地址，
 * 不经过 services/api.js（那边带 same-origin 凭据，且路径会被 Pages 接管）。
 */

const STORAGE_KEY = "lifetree-db-api-base";
export const DEFAULT_DB_API_BASE = "http://127.0.0.1:8765";

export function getDbApiBase() {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_DB_API_BASE;
  } catch {
    return DEFAULT_DB_API_BASE;
  }
}

export function setDbApiBase(value) {
  const normalized = String(value || "").trim().replace(/\/+$/, "") || DEFAULT_DB_API_BASE;
  try {
    localStorage.setItem(STORAGE_KEY, normalized);
  } catch {
    // 隐私模式下写不了 localStorage，就只影响本次会话
  }
  return normalized;
}

async function dbRequest(path, { method = "GET", body, timeout = 30000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const base = getDbApiBase();
  try {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      throw new Error(payload?.error || `本地数据库服务返回 ${response.status}`);
    }
    return payload;
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error("本地数据库服务响应超时，请确认服务仍在运行");
    }
    if (error instanceof TypeError) {
      throw new Error(
        `连接不上本地数据库服务（${base}）。请先在项目根目录运行：python tools/lifetree-db/server.py`,
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** 读取一棵“窗口树”：根 + 向下 depth 层，单节点最多 limit 个子级。 */
export async function fetchDbTree({
  root = "",
  depth = 2,
  limit = 80,
  maxNodes = 4000,
  treeId = "tree_backbone",
} = {}) {
  const query = new URLSearchParams({
    id: treeId,
    depth: String(depth),
    limit: String(limit),
    maxNodes: String(maxNodes),
  });
  if (root) query.set("root", root);
  return dbRequest(`/api/tree?${query}`);
}

/** 按需展开：某个节点的直接子级（分页 + 同层排序）。 */
export async function fetchDbChildren(nodeId, { offset = 0, limit = 80 } = {}) {
  const query = new URLSearchParams({
    id: nodeId,
    offset: String(offset),
    limit: String(limit),
  });
  return dbRequest(`/api/children?${query}`);
}

export async function fetchDbNode(nodeId) {
  return dbRequest(`/api/node?id=${encodeURIComponent(nodeId)}`);
}

export async function searchDbNodes(keyword) {
  const payload = await dbRequest(`/api/search?q=${encodeURIComponent(keyword)}`, {
    timeout: 20000,
  });
  return payload.items || [];
}

export async function fetchDbHealth() {
  return dbRequest("/api/health", { timeout: 8000 });
}

export async function createBlankNode(parentId, edgeLabel = "") {
  return dbRequest("/api/node/blank", {
    method: "POST",
    body: { parentId, edgeLabel },
  });
}

export async function createNamedNode(payload) {
  return dbRequest("/api/node/create", { method: "POST", body: payload });
}

export async function updateDbNode(payload) {
  return dbRequest("/api/node/update", { method: "POST", body: payload });
}

export async function fetchDbNodeNames(nodeId) {
  return dbRequest("/api/node/names", { method: "POST", body: { nodeId } });
}

export async function moveDbNode(nodeId, targetId, options = {}) {
  return dbRequest("/api/node/move", {
    method: "POST",
    body: {
      nodeId,
      targetId,
      position: options.position || "inside",
      expectedParentId: options.expectedParentId || "",
    },
  });
}

export async function deleteDbNode(nodeId, confirmNodeId) {
  return dbRequest("/api/node/delete", {
    method: "POST",
    body: { nodeId, confirmNodeId },
  });
}

export async function validateDbTransaction(payload) {
  return dbRequest("/api/tx/validate", {
    method: "POST",
    body: payload,
    timeout: 60000,
  });
}

export async function commitDbTransaction(payload) {
  return dbRequest("/api/tx/commit", {
    method: "POST",
    body: payload,
    timeout: 60000,
  });
}
