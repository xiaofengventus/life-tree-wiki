import { splitTaxonomyLabel } from "../../shared/taxonomyRanks.js";

export const TEMP_PREFIX = "tmp_";
export const LEGACY_DRAFT_PREFIX = "draft_";

let tempSeq = 0;

export function newTempUid() {
  tempSeq += 1;
  return `${TEMP_PREFIX}${Date.now().toString(36)}_${tempSeq}`;
}

export function isTempUid(uid) {
  const text = String(uid || "");
  return !text || text.startsWith(TEMP_PREFIX) || text.startsWith(LEGACY_DRAFT_PREFIX);
}

export function cleanTaxonName(value) {
  const raw = String(value || "");
  const hadExtinct = /[†‡]/.test(raw);
  const cleaned = raw.replace(/[†‡]/g, "").trim();
  return { cleaned, hadExtinct };
}

export function computeDisplayLabel({
  zhName = "",
  scientificName = "",
  customTitle = "",
  isExtinct = false,
  isBlank = false,
} = {}) {
  if (isBlank) return "";
  const custom = String(customTitle || "").trim();
  if (custom) {
    if (isExtinct && !/^\s*[†‡]/.test(custom)) return `†${custom}`;
    return custom;
  }
  const zh = cleanTaxonName(zhName).cleaned;
  const sci = cleanTaxonName(scientificName).cleaned;
  const combined = [zh, sci].filter(Boolean).join(" ").trim();
  if (!combined) return "";
  return isExtinct ? `†${combined}` : combined;
}

/**
 * 去重并清洗节点 UID：防止 simple-mind-map 自带 Ctrl+C/V 复制出重复的数据库 uid。
 */
export function normalizeCanvasNodeUids(rootData) {
  const seen = new Set();
  function walk(node, isRoot = false) {
    if (!node || !node.data) return;
    if (node.data.isPlaceholder) return;
    const uid = String(node.data.uid || "").trim();
    if (!isRoot && (!uid || seen.has(uid))) {
      node.data.uid = newTempUid();
      node.data.entityUid = "";
      node.data.childTotal = 0;
    } else if (uid && !isTempUid(uid)) {
      seen.add(uid);
    }
    if (Array.isArray(node.children)) {
      node.children.forEach((child) => walk(child, false));
    }
  }
  walk(rootData, true);
  return rootData;
}

function normalizeNodeEntry(data, parentId, sortIndex) {
  const uid = String(data?.uid || "").trim();
  const text = String(data?.text || "").trim();
  const zhName = cleanTaxonName(data?.zhName).cleaned;
  const scientificName = cleanTaxonName(data?.scientificName).cleaned;
  const customTitle = String(data?.customTitle || "").trim();
  const isExtinct = Boolean(data?.isExtinct) || /[†‡]/.test(text);
  const isBlank =
    Boolean(data?.isBlank) ||
    (!text && !zhName && !scientificName && !customTitle);

  return {
    uid,
    parentId,
    sortIndex,
    text,
    isBlank,
    isExtinct,
    entityUid: String(data?.entityUid || "").trim(),
    zhName,
    scientificName,
    rankLabel: String(data?.rankLabel || "unranked").trim() || "unranked",
    customTitle,
    author: String(data?.author || "").trim(),
    aliases: Array.isArray(data?.aliases) ? [...data.aliases] : [],
    maStart: data?.maStart ?? null,
    maEnd: data?.maEnd ?? null,
    epochStart: String(data?.epochStart || "").trim(),
    epochEnd: String(data?.epochEnd || "").trim(),
    environment: String(data?.environment || "").trim(),
    diet: String(data?.diet || "").trim(),
    summary: String(data?.summary || ""),
    note: String(data?.note || ""),
    tags: Array.isArray(data?.tags) ? [...data.tags] : [],
    edgeLabel: String(data?.edgeLabel || "").trim(),
    panelEdited: Boolean(data?.panelEdited),
    childTotal: Number(data?.childTotal) || 0,
  };
}

/**
 * 从当前画布树构建快照（跳过「⋯ 展开」占位节点）。
 */
export function snapshotFromMindData(rootData) {
  const nodes = new Map();
  const childrenMap = new Map();
  let rootUid = "";

  function walk(node, parentId, sortIndex) {
    if (!node || !node.data) return;
    if (node.data.isPlaceholder) return;
    const entry = normalizeNodeEntry(node.data, parentId, sortIndex);
    if (!entry.uid) return;
    if (!rootUid) rootUid = entry.uid;
    nodes.set(entry.uid, entry);
    if (!childrenMap.has(entry.uid)) childrenMap.set(entry.uid, []);
    if (parentId) {
      if (!childrenMap.has(parentId)) childrenMap.set(parentId, []);
      childrenMap.get(parentId).push(entry.uid);
    }
    const rawChildren = (node.children || []).filter((c) => c && !c.data?.isPlaceholder);
    rawChildren.forEach((child, index) => walk(child, entry.uid, index));
  }

  walk(rootData, "", 0);
  return { rootUid, nodes, childrenMap };
}

function arrayEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every((val, i) => val === b[i]);
}

function resolveFieldsForCommit(baseEntry, curEntry) {
  const textChanged = baseEntry ? curEntry.text !== baseEntry.text : true;
  if (!curEntry.text && !curEntry.zhName && !curEntry.scientificName && !curEntry.customTitle) {
    return {
      isBlank: true,
      zhName: "",
      scientificName: "",
      rankLabel: "unranked",
      isExtinct: false,
      customTitle: "",
    };
  }
  // 如果用户在面板里显式改过字段且没有再通过画布内联改文字，保留面板字段
  if (curEntry.panelEdited && (!baseEntry || !textChanged)) {
    return {
      isBlank: false,
      zhName: curEntry.zhName,
      scientificName: curEntry.scientificName,
      rankLabel: curEntry.rankLabel || "unranked",
      isExtinct: Boolean(curEntry.isExtinct),
      customTitle: curEntry.customTitle,
    };
  }
  // 如果文字和基准完全一样，直接沿用基准的拆解字段（避免把已入库的 customTitle/author 等拆丢）
  if (baseEntry && !textChanged && !curEntry.panelEdited) {
    return {
      isBlank: baseEntry.isBlank,
      zhName: baseEntry.zhName,
      scientificName: baseEntry.scientificName,
      rankLabel: baseEntry.rankLabel,
      isExtinct: baseEntry.isExtinct,
      customTitle: baseEntry.customTitle,
    };
  }
  // 新建节点或画布内联改过名字 → 用统一分词器拆分中文名 / 拉丁名 / 阶元 / 灭绝符
  const parsed = splitTaxonomyLabel(curEntry.text, { defaultRank: "unranked" });
  return {
    isBlank: !curEntry.text && !parsed.zhName && !parsed.scientificName,
    zhName: parsed.zhName,
    scientificName: parsed.scientificName,
    rankLabel: parsed.rankLabel || curEntry.rankLabel || "unranked",
    isExtinct: Boolean(parsed.isExtinct),
    customTitle: "",
  };
}

/**
 * 对比「基准快照」与「当前画布快照」，产出最小净变更集（虚拟机 Diff 引擎）。
 */
export function diffSnapshots(baseSnap, currentSnap) {
  const creates = [];
  const updates = [];
  const moves = [];
  const deletes = [];

  if (!baseSnap || !currentSnap) {
    return { creates, updates, moves, deletes, totalCount: 0 };
  }

  // 1. 删除：在 baseSnap 中出现，但 currentSnap 已不存在（祖先已删则跳过后代）
  const deletedSet = new Set();
  for (const [uid] of baseSnap.nodes) {
    if (uid === baseSnap.rootUid) continue;
    if (!currentSnap.nodes.has(uid)) deletedSet.add(uid);
  }
  for (const uid of deletedSet) {
    const baseEntry = baseSnap.nodes.get(uid);
    let ancestorDeleted = false;
    let p = baseEntry?.parentId || "";
    while (p) {
      if (deletedSet.has(p)) {
        ancestorDeleted = true;
        break;
      }
      p = baseSnap.nodes.get(p)?.parentId || "";
    }
    if (!ancestorDeleted && baseEntry) {
      deletes.push({
        nodeId: uid,
        label: baseEntry.text || "（空白节点）",
        childTotal: baseEntry.childTotal || 0,
      });
    }
  }

  // 2. 新建：在 currentSnap 中但不在 baseSnap 中（按先序遍历保证父先于子）
  for (const [uid, curEntry] of currentSnap.nodes) {
    if (uid === currentSnap.rootUid) continue;
    if (!baseSnap.nodes.has(uid) || isTempUid(uid)) {
      const fields = resolveFieldsForCommit(null, curEntry);
      creates.push({
        tempId: uid,
        parentRef: curEntry.parentId,
        sortOrder: curEntry.sortIndex + 1,
        rawText: curEntry.text,
        isBlank: fields.isBlank,
        zhName: fields.zhName,
        scientificName: fields.scientificName,
        rankLabel: fields.rankLabel,
        isExtinct: fields.isExtinct,
        customTitle: fields.customTitle,
        author: curEntry.author,
        aliases: curEntry.aliases,
        maStart: curEntry.maStart,
        maEnd: curEntry.maEnd,
        epochStart: curEntry.epochStart,
        epochEnd: curEntry.epochEnd,
        environment: curEntry.environment,
        diet: curEntry.diet,
        summary: curEntry.summary,
        note: curEntry.note,
        tags: curEntry.tags,
        edgeLabel: curEntry.edgeLabel,
      });
    }
  }

  // 3. 更新：同 UID 节点文字或属性字段变化
  for (const [uid, curEntry] of currentSnap.nodes) {
    const baseEntry = baseSnap.nodes.get(uid);
    if (!baseEntry || isTempUid(uid)) continue;
    const fields = resolveFieldsForCommit(baseEntry, curEntry);

    const nodePatch = {};
    const entityPatch = {};
    let hasChange = false;

    if (fields.isBlank && !baseEntry.isBlank) {
      hasChange = true;
    } else if (!fields.isBlank) {
      if (fields.zhName !== baseEntry.zhName) entityPatch.zhName = fields.zhName;
      if (fields.scientificName !== baseEntry.scientificName) {
        entityPatch.scientificName = fields.scientificName;
      }
      if (fields.rankLabel !== baseEntry.rankLabel) entityPatch.rankLabel = fields.rankLabel;
      if (fields.isExtinct !== baseEntry.isExtinct) entityPatch.isExtinct = fields.isExtinct;
      if (fields.customTitle !== baseEntry.customTitle) nodePatch.customTitle = fields.customTitle;

      if (curEntry.panelEdited) {
        if (curEntry.author !== baseEntry.author) entityPatch.author = curEntry.author;
        if (!arrayEqual(curEntry.aliases, baseEntry.aliases)) entityPatch.aliases = curEntry.aliases;
        if (curEntry.maStart !== baseEntry.maStart) entityPatch.maStart = curEntry.maStart;
        if (curEntry.maEnd !== baseEntry.maEnd) entityPatch.maEnd = curEntry.maEnd;
        if (curEntry.epochStart !== baseEntry.epochStart) entityPatch.epochStart = curEntry.epochStart;
        if (curEntry.epochEnd !== baseEntry.epochEnd) entityPatch.epochEnd = curEntry.epochEnd;
        if (curEntry.environment !== baseEntry.environment) entityPatch.environment = curEntry.environment;
        if (curEntry.diet !== baseEntry.diet) entityPatch.diet = curEntry.diet;
        if (curEntry.summary !== baseEntry.summary) entityPatch.summary = curEntry.summary;
        if (curEntry.note !== baseEntry.note) nodePatch.note = curEntry.note;
        if (curEntry.edgeLabel !== baseEntry.edgeLabel) nodePatch.edgeLabel = curEntry.edgeLabel;
        if (!arrayEqual(curEntry.tags, baseEntry.tags)) nodePatch.tags = curEntry.tags;
      }
      if (Object.keys(nodePatch).length || Object.keys(entityPatch).length) {
        hasChange = true;
      }
    }

    if (hasChange) {
      updates.push({
        nodeId: uid,
        rawText: curEntry.text,
        previousText: baseEntry.text,
        isBlank: fields.isBlank,
        zhName: fields.zhName,
        scientificName: fields.scientificName,
        rankLabel: fields.rankLabel,
        isExtinct: fields.isExtinct,
        customTitle: fields.customTitle,
        node: nodePatch,
        entity: entityPatch,
      });
    }
  }

  // 4. 移动：父节点改变，或同父节点下现有兄弟顺序相对变化
  for (const [uid, curEntry] of currentSnap.nodes) {
    const baseEntry = baseSnap.nodes.get(uid);
    if (!baseEntry || isTempUid(uid) || uid === currentSnap.rootUid) continue;

    if (curEntry.parentId !== baseEntry.parentId) {
      const siblings = currentSnap.childrenMap.get(curEntry.parentId) || [];
      const posIndex = siblings.indexOf(uid);
      const prevExisting = siblings
        .slice(0, posIndex)
        .reverse()
        .find((sibId) => baseSnap.nodes.has(sibId) && sibId !== uid);
      const nextExisting = siblings
        .slice(posIndex + 1)
        .find((sibId) => baseSnap.nodes.has(sibId) && sibId !== uid);

      moves.push({
        nodeId: uid,
        label: curEntry.text || "（空白节点）",
        targetRef: prevExisting || nextExisting || curEntry.parentId,
        position: prevExisting ? "after" : nextExisting ? "before" : "inside",
        expectedParentId: baseEntry.parentId,
      });
      continue;
    }

    // 检查同一父节点下与现有兄弟的相对顺序是否变化
    const baseSiblings = (baseSnap.childrenMap.get(baseEntry.parentId) || []).filter(
      (id) => currentSnap.nodes.has(id) && currentSnap.nodes.get(id).parentId === curEntry.parentId,
    );
    const curSiblings = (currentSnap.childrenMap.get(curEntry.parentId) || []).filter((id) =>
      baseSnap.nodes.has(id) && baseSnap.nodes.get(id).parentId === baseEntry.parentId,
    );
    const bIdx = baseSiblings.indexOf(uid);
    const cIdx = curSiblings.indexOf(uid);
    if (bIdx >= 0 && cIdx >= 0 && bIdx !== cIdx) {
      const anchor = cIdx > 0 ? curSiblings[cIdx - 1] : curSiblings[1];
      if (anchor) {
        moves.push({
          nodeId: uid,
          label: curEntry.text || "（空白节点）",
          targetRef: anchor,
          position: cIdx > 0 ? "after" : "before",
          expectedParentId: baseEntry.parentId,
        });
      }
    }
  }

  return {
    creates,
    updates,
    moves,
    deletes,
    totalCount: creates.length + updates.length + moves.length + deletes.length,
  };
}
