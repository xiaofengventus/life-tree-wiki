/**
 * lifeTreeDbDocument - 把本地数据库接口返回的节点树，转成 LifeTreeDom 能直接渲染的文档。
 *
 * LifeTreeDom 只认 simple-mind-map 的 { root: { data: { uid, text, age }, children } }
 * 结构，所以这里做一层纯映射，不引入任何新的渲染通道：
 *   - uid  沿用数据库 node_id（同时作为折叠 / 高亮的键）
 *   - text 由服务端拼好「中文名 拉丁名（灭绝加 †）」
 *   - 子级没取全的节点补一个「⋯ 展开其余 N 个」占位叶节点，点它就按需拉下一批
 */

export const MORE_PREFIX = "more_";

export function isMoreNodeId(nodeId) {
  return typeof nodeId === "string" && nodeId.startsWith(MORE_PREFIX);
}

/** more_<parentId>_<已加载数量> → { parentId, offset } */
export function parseMoreNodeId(nodeId) {
  const matched = /^more_(.+)_(\d+)$/.exec(String(nodeId || ""));
  if (!matched) return null;
  return { parentId: matched[1], offset: Number(matched[2]) };
}

function moreNode(parentId, loaded, total) {
  const remaining = Math.max(total - loaded, 0);
  return {
    data: {
      uid: `${MORE_PREFIX}${parentId}_${loaded}`,
      text: loaded > 0 ? `⋯ 再展开其余 ${remaining} 个直接子级` : `⋯ 展开 ${remaining} 个直接子级`,
      expand: true,
      contentLinks: [],
      citationNumbers: [],
      image: "",
      isPlaceholder: true,
      parentDbId: parentId,
    },
    children: [],
  };
}

function toMindNode(node, cache) {
  const cached = cache instanceof Map ? cache.get(node.id) : null;
  const sourceChildren = cached ? cached.children : node.children || [];
  const total = cached ? cached.total : node.childTotal || 0;

  const children = sourceChildren.map((child) => toMindNode(child, cache));
  if (total > sourceChildren.length) {
    children.push(moreNode(node.id, sourceChildren.length, total));
  }

  return {
    data: {
      uid: node.id,
      text: node.isBlank ? "" : node.label || node.scientificName || node.id,
      age: node.ageText || "",
      expand: true,
      contentLinks: [],
      citationNumbers: [],
      image: "",
      isBlank: Boolean(node.isBlank),
      isExtinct: Boolean(node.isExtinct),
      synonymCount: Number(node.synonymCount) || 0,
      isHomonym: Boolean(node.isHomonym),
      childTotal: total,
    },
    children,
  };
}

export function buildTreeDocument(rootNode, childCache = new Map()) {
  if (!rootNode) return null;
  return {
    citations: [],
    layout: "logicalStructure",
    evolution: { nodeLineStyle: true, hideInternalNames: false, alignLeavesRight: false },
    root: toMindNode(rootNode, childCache),
  };
}

/** 把一次 /api/children 的结果合并进本地缓存（append=false 时整批替换）。 */
export function mergeChildrenCache(cache, parentId, payload, append) {
  const previous = cache.get(parentId);
  const children =
    append && previous
      ? [...previous.children, ...(payload.children || [])]
      : [...(payload.children || [])];
  cache.set(parentId, {
    children,
    total: payload.total ?? children.length,
    offset: payload.offset ?? 0,
    nextOffset: payload.nextOffset ?? null,
  });
  return cache;
}
