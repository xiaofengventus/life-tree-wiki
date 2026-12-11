<script setup>
/**
 * LifeTreeSvgEditor - 融合站内成熟 XMind 编辑核与本地数据库虚拟机（Snapshot Diff VM）的 SVG 画布页。
 *
 * 核心流程：
 *   1. 按当前根节点懒加载窗口树（默认 3 层、每层 200；点「⋯」补拉后续子级并同步并入基准快照）；
 *   2. 画布直接复用 evolution_mind_map 同款 simple-mind-map 引擎（Drag / Select / KeyboardNavigation /
 *      TouchEvent / Export / 原生 Ctrl+Z 撤销重做 / 直角分支连接线 / 叶子右对齐 / .xmind 文件直导）；
 *   3. 所有改名、面板编辑、导入、粘贴、拖拽、删除都留在画布虚拟机内，实时与基准快照做 Diff；
 *   4. 点击「提交到数据库」弹出 LifeTreeCommitDialog：展示 Token 拆分预览、强制非空节点具备拉丁学名、
 *      运行 /api/tx/validate 检查重名并逐条确认是否为异物同名，最后通过 /api/tx/commit 单事务原子落库。
 */
import { computed, markRaw, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from "vue";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import MindMap from "simple-mind-map";
import Drag from "simple-mind-map/src/plugins/Drag.js";
import Export from "simple-mind-map/src/plugins/Export.js";
import KeyboardNavigation from "simple-mind-map/src/plugins/KeyboardNavigation.js";
import Select from "simple-mind-map/src/plugins/Select.js";
import TouchEvent from "simple-mind-map/src/plugins/TouchEvent.js";
import "simple-mind-map/dist/simpleMindMap.esm.css";
import navBar from "@/components/navBar.vue";
import LifeTreeNodePanel from "@/components/LifeTreeNodePanel.vue";
import LifeTreeCommitDialog from "@/components/LifeTreeCommitDialog.vue";
import {
  fetchDbChildren,
  fetchDbNode,
  fetchDbTree,
  searchDbNodes,
} from "@/services/lifeTreeDb";
import { MORE_PREFIX, parseMoreNodeId } from "@/utils/lifeTreeDbDocument";
import { parseClipboardOutline, xmindTopicToDraftTree } from "@/utils/lifeTreeOutline";
import {
  diffSnapshots,
  isTempUid,
  newTempUid,
  normalizeCanvasNodeUids,
  snapshotFromMindData,
} from "@/utils/lifeTreeTx";

MindMap.usePlugin(Drag)
  .usePlugin(Select)
  .usePlugin(TouchEvent)
  .usePlugin(KeyboardNavigation)
  .usePlugin(Export);

const DEFAULT_ROOT = "n_ott_805080";
const WINDOW_DEPTH = 3;
const PAGE_LIMIT = 200;
const EXPAND_LIMIT = 200;
const EVOLUTION_LINE_WIDTH = 1;

const CANVAS_THEME = {
  backgroundColor: "transparent",
  lineColor: "#b7cdc1",
  lineWidth: 1,
  lineStyle: "straight",
  nodeUseLineStyle: true,
  root: {
    fillColor: "#2f7a55",
    color: "#ffffff",
    borderColor: "#9dbdab",
    borderWidth: 0,
    borderRadius: 3,
    fontSize: 14,
    paddingX: 12,
    paddingY: 8,
  },
  second: {
    fillColor: "#ffffff",
    color: "#24352d",
    borderColor: "#9dbdab",
    borderWidth: 1,
    borderRadius: 3,
    fontSize: 13,
    paddingX: 10,
    paddingY: 6,
  },
  node: {
    fillColor: "#ffffff",
    color: "#33493d",
    borderColor: "#cfe0d6",
    borderWidth: 1,
    borderRadius: 3,
    fontSize: 13,
    paddingX: 10,
    paddingY: 6,
  },
};

const BLANK_NODE_STYLE = {
  fillColor: "transparent",
  borderColor: "transparent",
  borderWidth: 0,
  color: "transparent",
  paddingX: 8,
  paddingY: 5,
};

function blankStylePatch(blank) {
  const patch = {};
  Object.keys(BLANK_NODE_STYLE).forEach((key) => {
    patch[key] = blank ? BLANK_NODE_STYLE[key] : undefined;
  });
  return patch;
}

const route = useRoute();
const router = useRouter();

const containerRef = ref(null);
const xmindFileInput = ref(null);
const mindMap = shallowRef(null);
let resizeObserver = null;
let connectorGuideGroup = null;

const loading = ref(false);
const error = ref("");
const busy = ref(false);
const toast = ref("");
const zoomPercent = ref(100);
const layoutName = ref("logicalStructure");
const alignLeavesRight = ref(false);
const hideInternalNames = ref(false);
const layoutMenuOpen = ref(false);
const exportMenuOpen = ref(false);

const treeMeta = ref(null);
const stats = ref(null);
const ancestors = ref([]);
const rootLabel = ref("");

// 搜索
const keyword = ref("");
const searching = ref(false);
const searchResults = ref([]);
const searchOpen = ref(false);

// 选中 & 面板
const selected = ref(null); // { uid, label, childTotal, entityUid, data }
const detail = ref(null);
const detailLoading = ref(false);

// 虚拟机快照 & Diff
const baseSnapshot = shallowRef(null);
const currentDiff = ref({ creates: [], updates: [], moves: [], deletes: [], totalCount: 0 });
const commitOpen = ref(false);
const exitAskOpen = ref(false);

const currentRootId = computed(() => String(route.query.root || DEFAULT_ROOT));
const pendingCount = computed(() => currentDiff.value?.totalCount || 0);
const statusText = computed(() => {
  if (loading.value) return "正在读取本地数据库…";
  if (error.value) return error.value;
  const count = stats.value?.nodeCount ?? 0;
  return `已载入 ${count} 个节点 · 单节点上限 ${PAGE_LIMIT}，超出点「⋯」继续`;
});

let toastTimer = 0;
function showToast(message) {
  toast.value = message;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.value = "";
  }, 3600);
}

// ---------- 文档转换 ----------
function isMoreUid(uid) {
  return String(uid || "").startsWith(MORE_PREFIX);
}

function moreDoc(parentId, loaded, total) {
  const remaining = Math.max(total - loaded, 0);
  return {
    data: {
      uid: `${MORE_PREFIX}${parentId}_${loaded}`,
      text: loaded > 0 ? `⋯ 再展开其余 ${remaining} 个直接子级` : `⋯ 展开 ${remaining} 个直接子级`,
      childTotal: 0,
      isPlaceholder: true,
      expand: true,
    },
    children: [],
  };
}

function nodeDoc(node, depth = 0) {
  const children = node.children || [];
  const total = Number(node.childTotal) || 0;
  const docs = children.map((child) => nodeDoc(child, depth + 1));
  if (total > children.length) docs.push(moreDoc(node.id, children.length, total));
  const label = node.isBlank ? "" : node.label || node.scientificName || node.id;
  return {
    data: {
      uid: node.id,
      text: label,
      entityUid: node.entityUid || "",
      zhName: node.zhName || "",
      scientificName: node.scientificName || "",
      rankLabel: node.rankLabel || "unranked",
      isExtinct: Boolean(node.isExtinct),
      isBlank: Boolean(node.isBlank) || !label,
      customTitle: node.customTitle || "",
      author: node.author || "",
      aliases: Array.isArray(node.aliases) ? [...node.aliases] : [],
      maStart: node.maStart ?? null,
      maEnd: node.maEnd ?? null,
      epochStart: node.epochStart || "",
      epochEnd: node.epochEnd || "",
      environment: node.environment || "",
      diet: node.diet || "",
      summary: node.summary || "",
      note: node.note || "",
      tags: Array.isArray(node.tags) ? [...node.tags] : [],
      edgeLabel: node.edgeLabel || "",
      childTotal: total,
      isHomonym: Boolean(node.isHomonym),
      isPlaceholder: false,
      panelEdited: false,
      ...(Boolean(node.isBlank) || !label ? BLANK_NODE_STYLE : {}),
      expand: depth === 0,
    },
    children: docs,
  };
}

// ---------- 节点查找与数据辅助 ----------
function nodeUid(node) {
  if (!node) return "";
  if (typeof node.getData === "function") return node.getData("uid") || "";
  return node?.data?.uid || "";
}

function findNodeByUid(uid) {
  const root = mindMap.value?.renderer?.root;
  if (!root || !uid) return null;
  let hit = null;
  const walk = (node) => {
    if (!node || hit) return;
    if (nodeUid(node) === uid) hit = node;
    (node.children || []).forEach(walk);
  };
  walk(root);
  return hit;
}

function activeNode() {
  if (!selected.value?.uid) return null;
  return findNodeByUid(selected.value.uid);
}

function dataChildrenOf(node) {
  return Array.isArray(node?.nodeData?.children) ? node.nodeData.children : [];
}

function realDataChildrenOf(node) {
  return dataChildrenOf(node).filter((child) => !child?.data?.isPlaceholder);
}

function refreshDiff() {
  if (!mindMap.value || !baseSnapshot.value) return;
  try {
    const rawTree = mindMap.value.getData(false);
    normalizeCanvasNodeUids(rawTree);
    currentDiff.value = diffSnapshots(baseSnapshot.value, snapshotFromMindData(rawTree));
  } catch {
    // 忽略渲染过渡期的临时读取异常
  }
}

// ---------- 进化树直角连接线绘制（移植自 evolution_mind_map.vue） ----------
function walkRenderedNodes(node, callback) {
  if (!node) return;
  callback(node);
  (node.children || []).forEach((child) => walkRenderedNodes(child, callback));
}

function restoreEvolutionPresentation(instance = mindMap.value) {
  connectorGuideGroup?.remove?.();
  connectorGuideGroup = null;
  walkRenderedNodes(instance?.renderer?.root, (node) => {
    node._textData?.node?.opacity?.(1);
    (node._lines || []).forEach((line) => line.opacity?.(1));
    if (!Number.isFinite(node.__evolutionOriginalLeft)) return;
    const transform = node.group?.transform?.();
    if (transform && node.group) {
      node.group.translate(
        node.__evolutionOriginalLeft - transform.translateX,
        node.top - transform.translateY,
      );
    }
    node.left = node.__evolutionOriginalLeft;
    delete node.__evolutionOriginalLeft;
  });
}

function drawLogicalConnectors(instance, nodes) {
  if (!["logicalStructure", "logicalStructureLeft"].includes(layoutName.value)) return;
  const isLeft = layoutName.value === "logicalStructureLeft";
  const layout = instance?.renderer?.layout;
  if (!layout?.getMarginX || !instance?.otherDraw) return;

  const alwaysShowExpandBtn = Boolean(instance.getConfig("alwaysShowExpandBtn"));
  const notShowExpandBtn = Boolean(instance.getConfig("notShowExpandBtn"));
  connectorGuideGroup = instance.otherDraw.group().addClass("evolution-uniform-connectors");
  connectorGuideGroup.attr({ "pointer-events": "none" });

  const segments = [];
  const dashedSegments = [];
  const addSegment = (x1, y1, x2, y2, color, dashed = false) => {
    if (![x1, y1, x2, y2].every(Number.isFinite)) return;
    const segmentColor = /^#[0-9a-f]{6}$/i.test(color || "") ? color : "#5a7566";
    const target = dashed ? dashedSegments : segments;
    if (Math.abs(y1 - y2) < 0.01) {
      target.push({
        direction: "h",
        color: segmentColor,
        axis: (y1 + y2) / 2,
        start: Math.min(x1, x2),
        end: Math.max(x1, x2),
      });
    } else if (Math.abs(x1 - x2) < 0.01) {
      target.push({
        direction: "v",
        color: segmentColor,
        axis: (x1 + x2) / 2,
        start: Math.min(y1, y2),
        end: Math.max(y1, y2),
      });
    }
  };

  nodes.forEach((node) => {
    const children = node.children || [];
    if (!children.length) return;
    (node._lines || []).forEach((line) => line.opacity?.(0));

    let expandBtnSize = node.expandBtnSize || 0;
    if (!alwaysShowExpandBtn || notShowExpandBtn || node.isRoot) expandBtnSize = 0;

    const marginX = layout.getMarginX(node.layerIndex + 1);
    const branchOffset = (marginX - expandBtnSize) * 0.6;
    const parentX = isLeft ? node.left - expandBtnSize : node.left + node.width + expandBtnSize;
    const branchX = isLeft ? parentX - branchOffset : parentX + branchOffset;
    const parentY = node.isRoot ? node.top + node.height / 2 : node.top + node.height;
    const childLines = children.map((child) => ({
      y: child.top + child.height,
      left: child.left,
      width: child.width,
      originalLeft: child.__evolutionOriginalLeft,
      endX: isLeft ? child.left : child.left + child.width,
      color: child.getData?.("lineColor") || child.getStyle?.("lineColor", true),
    }));
    const parentColor = node.getData?.("lineColor") || node.getStyle?.("lineColor", true);
    const verticalPoints = [parentY, ...childLines.map((child) => child.y)];
    addSegment(parentX, parentY, branchX, parentY, parentColor);
    addSegment(branchX, Math.min(...verticalPoints), branchX, Math.max(...verticalPoints), parentColor);
    childLines.forEach((child) => {
      if (!isLeft && Number.isFinite(child.originalLeft)) {
        addSegment(branchX, child.y, child.originalLeft, child.y, child.color);
        addSegment(child.originalLeft, child.y, child.left, child.y, child.color, true);
        addSegment(child.left, child.y, child.left + child.width, child.y, child.color);
      } else {
        addSegment(branchX, child.y, child.endX, child.y, child.color);
      }
    });
  });

  const drawSegments = (source, dasharray = null) => {
    const grouped = new Map();
    source.forEach((seg) => {
      const key = `${seg.color}:${seg.direction}:${seg.axis.toFixed(2)}`;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(seg);
    });
    const merged = [];
    grouped.forEach((group) => {
      group.sort((a, b) => a.start - b.start);
      group.forEach((seg) => {
        const prev = merged[merged.length - 1];
        if (
          prev &&
          prev.direction === seg.direction &&
          prev.color === seg.color &&
          Math.abs(prev.axis - seg.axis) < 0.01 &&
          seg.start <= prev.end + 0.01
        ) {
          prev.end = Math.max(prev.end, seg.end);
        } else {
          merged.push({ ...seg });
        }
      });
    });
    const byColor = new Map();
    merged.forEach((seg) => {
      const cmd =
        seg.direction === "h"
          ? `M ${seg.start},${seg.axis} L ${seg.end},${seg.axis}`
          : `M ${seg.axis},${seg.start} L ${seg.axis},${seg.end}`;
      byColor.set(seg.color, [...(byColor.get(seg.color) || []), cmd]);
    });
    byColor.forEach((cmds, color) => {
      connectorGuideGroup
        .path(cmds.join(" "))
        .fill("none")
        .stroke({
          color,
          width: EVOLUTION_LINE_WIDTH,
          ...(dasharray ? { dasharray } : {}),
          linecap: "butt",
          linejoin: "miter",
        })
        .attr({ "vector-effect": "non-scaling-stroke", "shape-rendering": "geometricPrecision" });
    });
  };

  drawSegments(segments);
  drawSegments(dashedSegments, "7 6");
}

function applyEvolutionPresentation(instance = mindMap.value) {
  const root = instance?.renderer?.root;
  if (!root) return;
  restoreEvolutionPresentation(instance);
  const nodes = [];
  walkRenderedNodes(root, (node) => nodes.push(node));

  if (hideInternalNames.value) {
    nodes
      .filter((node) => node.nodeData?.children?.length > 0 && !node.getData?.("isPlaceholder"))
      .forEach((node) => node._textData?.node?.opacity?.(0));
  }

  if (alignLeavesRight.value && layoutName.value === "logicalStructure") {
    const leaves = nodes.filter(
      (node) => node.nodeData?.children?.length === 0 && node.group && !node.isRoot,
    );
    if (leaves.length >= 2) {
      const targetRight = Math.max(...leaves.map((node) => node.left + node.width)) + 72;
      leaves.forEach((node) => {
        const originalLeft = node.left;
        const transform = node.group.transform();
        const alignedLeft = targetRight - node.width;
        node.__evolutionOriginalLeft = originalLeft;
        node.group.translate(alignedLeft - transform.translateX, node.top - transform.translateY);
        node.left = alignedLeft;
      });
    }
  }
  drawLogicalConnectors(instance, nodes);
}

// ---------- 载入窗口 ----------
async function loadWindow({ fit = true } = {}) {
  loading.value = true;
  error.value = "";
  try {
    const payload = await fetchDbTree({
      root: currentRootId.value,
      depth: WINDOW_DEPTH,
      limit: PAGE_LIMIT,
    });
    treeMeta.value = payload.tree;
    stats.value = payload.stats;
    ancestors.value = payload.ancestors || [];
    rootLabel.value = payload.root?.isBlank ? "（空白演化支）" : payload.root?.label || "";
    await nextTick();
    const data = nodeDoc(payload.root);
    baseSnapshot.value = snapshotFromMindData(data);
    currentDiff.value = { creates: [], updates: [], moves: [], deletes: [], totalCount: 0 };

    if (!mindMap.value) {
      createMindMap(data, fit);
    } else {
      mindMap.value.setData(data);
      mindMap.value.command?.clearHistory?.();
      if (fit) window.setTimeout(focusRootView, 60);
    }
    const focusId = String(route.query.node || "");
    if (focusId) await selectByUid(focusId);
  } catch (exception) {
    error.value = exception.message;
  } finally {
    loading.value = false;
  }
}

function createMindMap(data, fit) {
  const instance = markRaw(
    new MindMap({
      el: containerRef.value,
      data,
      layout: layoutName.value,
      theme: "default",
      themeConfig: CANVAS_THEME,
      readonly: false,
      fit: false,
      scaleRatio: 0.08,
      minZoomRatio: 20,
      maxZoomRatio: 320,
      mousewheelAction: "move",
      mousewheelZoomActionReverse: true,
      enableCtrlKeyNodeSelection: true,
      useLeftKeySelectionRightKeyDrag: true,
      enableShortcutOnlyWhenMouseInSvg: false,
      enableAutoEnterTextEditWhenKeydown: true,
      autoEmptyTextWhenKeydownEnterEdit: false,
      selectTextOnEnterEditText: true,
      createNewNodeBehavior: "notActive",
      maxHistoryCount: 300,
      fitPadding: 80,
      openPerformance: true,
      performanceConfig: {
        time: 120,
        padding: 160,
        removeNodeWhenOutCanvas: true,
      },
      beforeDragStart: handleBeforeDragStart,
      beforeDragEnd: handleBeforeDragEnd,
      beforeShortcutRun: handleBeforeShortcutRun,
      errorHandler: (_code, err) => console.error(err),
    }),
  );
  mindMap.value = instance;

  instance.on("node_active", (node, nodes) => {
    const target = node || (nodes && nodes[0]) || null;
    if (!target) {
      selected.value = null;
      detail.value = null;
      return;
    }
    if (target.getData("isPlaceholder")) {
      selected.value = null;
      detail.value = null;
      void loadFromPlaceholder(target);
      return;
    }
    const uid = target.getData("uid");
    const rawData = target.getData() || {};
    if (isTempUid(uid)) {
      selected.value = { uid, label: rawData.text || "", data: rawData, childTotal: 0 };
      detail.value = null;
      return;
    }
    selected.value = {
      uid,
      label: rawData.text || "",
      data: rawData,
      entityUid: rawData.entityUid || "",
      childTotal: rawData.childTotal || 0,
    };
    void selectByUid(uid);
  });

  instance.on("expand_btn_click", (node) => {
    if (!node.getData("expand")) return;
    const total = Number(node.getData("childTotal")) || 0;
    const loaded = realDataChildrenOf(node).length;
    if (total > loaded && loaded < Math.min(total, 20)) {
      void fetchChildrenIntoNode(node, loaded);
      return;
    }
    ensureMorePlaceholder(node);
  });

  instance.on("hide_text_edit", (_el, _nodes, node) => {
    if (!node) return;
    const text = String(node.getData("text") || "").trim();
    const blank = !text;
    node.setData({ isBlank: blank, ...blankStylePatch(blank) });
    if (selected.value?.uid === node.getData("uid")) {
      selected.value = { ...selected.value, label: text, data: node.getData() };
    }
    refreshDiff();
  });

  instance.on("data_change", () => {
    window.setTimeout(() => {
      refreshDiff();
    }, 0);
  });

  instance.on("scale", (scale) => {
    zoomPercent.value = Math.round(scale * 100);
  });

  instance.on("node_tree_render_end", () => {
    applyEvolutionPresentation(instance);
    if (!instance._firstFitDone) {
      instance._firstFitDone = true;
      if (fit) focusRootView();
    }
  });
}

function focusRootView() {
  const instance = mindMap.value;
  if (!instance) return;
  instance.view.fit();
  if (instance.view.scale < 0.45) {
    instance.view.setScale(0.45);
    const root = instance.renderer?.root;
    if (root) instance.renderer.moveNodeToCenter(root);
  }
}

// ---------- 占位节点保护 & 原生快捷键守卫 ----------
function handleBeforeShortcutRun(key, activeNodeList) {
  const list = activeNodeList || [];
  if (list.some((n) => n.getData?.("isPlaceholder"))) {
    if (["Tab", "Enter", "Delete", "Backspace", "F2"].includes(key)) {
      showToast("「⋯ 展开」占位节点不能直接编辑，请先点开加载");
      return true;
    }
  }
  return false;
}

function handleBeforeDragStart(nodes) {
  if (!nodes?.length) return true;
  if (nodes.some((node) => node.getData("isPlaceholder"))) {
    showToast("「⋯ 展开」占位节点不能拖动");
    return true;
  }
  return false;
}

function handleBeforeDragEnd({ overlapNodeUid, prevNodeUid, nextNodeUid, beingDragNodeList }) {
  const dragged = beingDragNodeList?.[0];
  if (!dragged || dragged.getData("isPlaceholder")) return true;
  const targetUid = overlapNodeUid || prevNodeUid || nextNodeUid || "";
  if (targetUid && isMoreUid(targetUid)) {
    showToast("「⋯ 展开」占位节点不能作为目标");
    return true;
  }
  return false;
}

// ---------- 懒加载子级并同步并入基准快照 ----------
const loadingIds = new Set();

function ensureMorePlaceholder(node) {
  const uid = node.getData("uid");
  if (!uid || isMoreUid(uid)) return;
  const total = Number(node.getData("childTotal")) || 0;
  const loaded = realDataChildrenOf(node).length;
  if (total <= loaded) return;
  const list = dataChildrenOf(node);
  if (list.some((child) => child?.data?.isPlaceholder)) return;
  list.push(moreDoc(uid, loaded, total));
  mindMap.value?.render();
}

function mergeLoadedDocsIntoBaseSnapshot(parentUid, docs) {
  if (!baseSnapshot.value || !docs.length) return;
  const snap = baseSnapshot.value;
  const subSnap = snapshotFromMindData({ data: { uid: parentUid }, children: docs });
  if (!snap.childrenMap.has(parentUid)) snap.childrenMap.set(parentUid, []);
  const parentChildren = snap.childrenMap.get(parentUid);
  docs.forEach((doc) => {
    const childUid = doc.data.uid;
    const entry = subSnap.nodes.get(childUid);
    if (!entry || snap.nodes.has(childUid)) return;
    entry.sortIndex = parentChildren.length;
    snap.nodes.set(childUid, entry);
    parentChildren.push(childUid);
    if (!snap.childrenMap.has(childUid)) snap.childrenMap.set(childUid, []);
  });
}

async function fetchChildrenIntoNode(parent, offset = 0) {
  const parentUid = parent?.getData?.("uid");
  if (!parentUid || isMoreUid(parentUid) || isTempUid(parentUid) || loadingIds.has(parentUid)) {
    return;
  }
  loadingIds.add(parentUid);
  busy.value = true;
  try {
    const payload = await fetchDbChildren(parentUid, {
      offset,
      limit: EXPAND_LIMIT,
    });
    const instance = mindMap.value;
    if (!instance) return;
    const docs = payload.children.map((child) => nodeDoc(child, 1));
    mergeLoadedDocsIntoBaseSnapshot(parentUid, docs);

    const list = dataChildrenOf(parent);
    const phIdx = list.findIndex((c) => c?.data?.isPlaceholder);
    if (phIdx >= 0) list.splice(phIdx, 1);
    const existingIds = new Set(list.map((c) => c?.data?.uid).filter(Boolean));
    docs.forEach((d) => {
      if (!existingIds.has(d.data.uid)) list.push(d);
    });

    const loadedNow = offset + docs.length;
    const total = Number(payload.total) || loadedNow;
    parent.setData({ childTotal: total });
    if (payload.nextOffset && loadedNow < total) {
      list.push(moreDoc(parentUid, loadedNow, total));
    }
    instance.render();
    if (stats.value) {
      stats.value = { ...stats.value, nodeCount: stats.value.nodeCount + docs.length };
    }
    refreshDiff();
  } catch (exception) {
    showToast(exception.message);
  } finally {
    loadingIds.delete(parentUid);
    busy.value = false;
  }
}

async function loadFromPlaceholder(placeholder) {
  const parent = placeholder?.parent;
  if (!parent) return;
  const parsed = parseMoreNodeId(placeholder.getData("uid"));
  if (!parsed) return;
  await fetchChildrenIntoNode(parent, parsed.offset);
}

// ---------- XMind 导入 & 剪贴板增强粘贴 ----------
function triggerXmindImport() {
  xmindFileInput.value?.click();
}

function appendDraftTreesUnder(parentNode, draftDocs) {
  const instance = mindMap.value;
  if (!instance || !parentNode || !draftDocs.length) return;
  const list = dataChildrenOf(parentNode);
  const phIndex = list.findIndex((c) => c?.data?.isPlaceholder);
  const placeholder = phIndex >= 0 ? list.splice(phIndex, 1)[0] : null;

  function applyBlankStyleRecursive(doc) {
    if (doc.data?.isBlank) Object.assign(doc.data, BLANK_NODE_STYLE);
    if (Array.isArray(doc.children)) doc.children.forEach(applyBlankStyleRecursive);
  }
  draftDocs.forEach((doc) => {
    applyBlankStyleRecursive(doc);
    list.push(doc);
  });
  if (placeholder) list.push(placeholder);
  parentNode.setData({ expand: true });
  instance.execCommand("SET_NODE_EXPAND", parentNode, true);
  instance.render();
  refreshDiff();
}

async function handleXmindFile(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  try {
    const { parseXmindTextFile } = await import("@/utils/xmindTextImport");
    const xmindRoot = await parseXmindTextFile(file);
    const parentNode = pasteTargetNode();
    if (!parentNode) {
      showToast("画布尚未加载完成");
      return;
    }
    const includeRoot = window.confirm(
      `是否将 XMind 中心主题「${xmindRoot?.data?.text || "中心主题"}」也作为节点导入？\n\n点「确定」连中心主题一起导入；点「取消」只导入它的直接子分支。`,
    );
    const docs = xmindTopicToDraftTree(xmindRoot, {
      includeRoot,
      allocateUid: newTempUid,
    });
    if (!docs.length) {
      showToast("这个 XMind 文件里没有可导入的子节点");
      return;
    }
    appendDraftTreesUnder(parentNode, docs);
    showToast(`已将 ${file.name} 导入画布，点顶部「提交到数据库」可校对拆分并落库`);
  } catch (err) {
    showToast(err.message || "XMind 解析失败");
  }
}

function pasteTargetNode() {
  const node = activeNode();
  if (!node) return mindMap.value?.renderer?.root || null;
  if (node.getData("isPlaceholder")) return node.parent || null;
  return node;
}

function outlineRootsToMindDocs(roots) {
  return roots.map((node) => ({
    data: {
      uid: newTempUid(),
      text: node.text,
      zhName: node.zhName,
      scientificName: node.scientificName,
      rankLabel: node.rankLabel,
      isExtinct: Boolean(node.isExtinct),
      isBlank: Boolean(node.isBlank),
      expand: true,
      panelEdited: false,
      ...(node.isBlank ? BLANK_NODE_STYLE : {}),
    },
    children: outlineRootsToMindDocs(node.children || []),
  }));
}

function handlePasteEvent(event) {
  const target = event.target;
  if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) {
    return;
  }
  if (commitOpen.value || mindMap.value?.renderer?.textEdit?.isShowTextEdit?.()) {
    return;
  }
  const text = event.clipboardData?.getData("text/plain") || "";
  const html = event.clipboardData?.getData("text/html") || "";
  if (!text.trim() && !html.trim()) return;

  const outline = parseClipboardOutline({ text, html });
  if (!outline.roots.length) return;

  const parentNode = pasteTargetNode();
  if (!parentNode) return;
  event.preventDefault();
  event.stopPropagation();

  const docs = outlineRootsToMindDocs(outline.roots);
  appendDraftTreesUnder(parentNode, docs);
  showToast(`已按缩进粘贴 ${outline.flat.length} 个节点到画布（支持 Ctrl+Z 撤销）`);
}

// ---------- 节点详情 & 面板联动 ----------
async function selectByUid(uid) {
  if (!uid || isMoreUid(uid)) return;
  detailLoading.value = true;
  try {
    const payload = await fetchDbNode(uid);
    detail.value = payload;
  } catch (exception) {
    showToast(exception.message);
  } finally {
    detailLoading.value = false;
  }
}

const panelNode = computed(() => {
  if (!selected.value) return null;
  const uid = selected.value.uid;
  const liveNode = findNodeByUid(uid);
  const liveData = liveNode?.getData?.() || selected.value.data || {};

  if (isTempUid(uid)) {
    return {
      id: uid,
      label: liveData.text || "",
      isBlank: Boolean(liveData.isBlank),
      entityUid: "",
      zhName: liveData.zhName || "",
      scientificName: liveData.scientificName || "",
      rankLabel: liveData.rankLabel || "unranked",
      aliases: liveData.aliases || [],
      author: liveData.author || "",
      isExtinct: Boolean(liveData.isExtinct),
      maStart: liveData.maStart ?? null,
      maEnd: liveData.maEnd ?? null,
      epochStart: liveData.epochStart || "",
      epochEnd: liveData.epochEnd || "",
      environment: liveData.environment || "",
      diet: liveData.diet || "",
      summary: liveData.summary || "",
      note: liveData.note || "",
      tags: liveData.tags || [],
      edgeLabel: liveData.edgeLabel || "",
      customTitle: liveData.customTitle || "",
      childTotal: 0,
    };
  }

  const dbNode = detail.value?.node;
  if (!dbNode || dbNode.id !== uid) {
    return { id: uid, label: liveData.text || "", isBlank: Boolean(liveData.isBlank) };
  }
  if (!liveData.panelEdited) {
    // 若画布内联改过名字，让面板看到最新文本拆解结果
    return { ...dbNode, label: liveData.text ?? dbNode.label };
  }
  return {
    ...dbNode,
    label: liveData.text || "",
    isBlank: Boolean(liveData.isBlank),
    zhName: liveData.zhName ?? dbNode.zhName,
    scientificName: liveData.scientificName ?? dbNode.scientificName,
    rankLabel: liveData.rankLabel ?? dbNode.rankLabel,
    isExtinct: liveData.isExtinct ?? dbNode.isExtinct,
    customTitle: liveData.customTitle ?? dbNode.customTitle,
    author: liveData.author ?? dbNode.author,
    aliases: liveData.aliases ?? dbNode.aliases,
    maStart: liveData.maStart ?? dbNode.maStart,
    maEnd: liveData.maEnd ?? dbNode.maEnd,
    epochStart: liveData.epochStart ?? dbNode.epochStart,
    epochEnd: liveData.epochEnd ?? dbNode.epochEnd,
    environment: liveData.environment ?? dbNode.environment,
    diet: liveData.diet ?? dbNode.diet,
    summary: liveData.summary ?? dbNode.summary,
    note: liveData.note ?? dbNode.note,
    tags: liveData.tags ?? dbNode.tags,
    edgeLabel: liveData.edgeLabel ?? dbNode.edgeLabel,
  };
});

function onPanelSaved({ nodeId, label, payload }) {
  const node = findNodeByUid(nodeId);
  if (!node || !mindMap.value) return;
  const blank = Boolean(payload?.isBlank);
  node.setData({
    ...payload,
    panelEdited: true,
    isBlank: blank,
    ...blankStylePatch(blank),
  });
  mindMap.value.execCommand("SET_NODE_TEXT", node, label || "");
  if (selected.value?.uid === nodeId) {
    selected.value = { ...selected.value, label: label || "", data: node.getData() };
  }
  refreshDiff();
  showToast("已更新到画布虚拟机（点击顶部「提交到数据库」统一入库）");
}

// ---------- 快捷结构操作 ----------
function insertChildNode({ blank = false } = {}) {
  const target = pasteTargetNode();
  if (!target || !mindMap.value) return;
  const uid = newTempUid();
  mindMap.value.execCommand("INSERT_CHILD_NODE", !blank, [target], {
    uid,
    text: "",
    isBlank: blank,
    panelEdited: false,
    ...(blank ? BLANK_NODE_STYLE : {}),
  });
  refreshDiff();
}

function insertSiblingNode() {
  const target = activeNode();
  if (!target || target.isRoot || target.getData("isPlaceholder")) {
    insertChildNode();
    return;
  }
  const uid = newTempUid();
  mindMap.value?.execCommand("INSERT_NODE", true, [target], {
    uid,
    text: "",
    isBlank: false,
    panelEdited: false,
  });
  refreshDiff();
}

function toggleSelectedExtinct() {
  const node = activeNode();
  if (!node || !mindMap.value || node.getData("isPlaceholder")) return;
  const text = String(node.getData("text") || "").trim();
  if (!text) {
    showToast("空白节点无法标记灭绝 †");
    return;
  }
  const had = /^\s*[†‡]/.test(text);
  const nextText = had ? text.replace(/^\s*[†‡]\s*/, "") : `†${text}`;
  node.setData({ isExtinct: !had });
  mindMap.value.execCommand("SET_NODE_TEXT", node, nextText);
  refreshDiff();
}

function removeSelected() {
  const list = (mindMap.value?.renderer?.activeNodeList || []).filter(
    (n) => n && !n.isRoot && !n.getData("isPlaceholder"),
  );
  if (!list.length) {
    showToast("先选中要删除的节点（根节点和占位节点不可删）");
    return;
  }
  mindMap.value?.execCommand("REMOVE_NODE");
  selected.value = null;
  detail.value = null;
  refreshDiff();
}

function undoCanvas() {
  mindMap.value?.execCommand("BACK");
}

function redoCanvas() {
  mindMap.value?.execCommand("FORWARD");
}

// ---------- 布局与导出 ----------
function zoomIn() {
  mindMap.value?.view.enlarge();
}
function zoomOut() {
  mindMap.value?.view.narrow();
}
function resetZoom() {
  mindMap.value?.view.setScale(1);
}
function fitView() {
  mindMap.value?.view.fit();
}
function expandAll() {
  mindMap.value?.execCommand("EXPAND_ALL");
}
function collapseAll() {
  mindMap.value?.execCommand("UNEXPAND_ALL");
}
function changeLayout() {
  const instance = mindMap.value;
  if (!instance) return;
  instance.setLayout(layoutName.value, true);
  instance.reRender(() => {
    window.setTimeout(focusRootView, 60);
  });
}
function refreshPresentation() {
  applyEvolutionPresentation();
}

async function exportCanvas(type) {
  exportMenuOpen.value = false;
  if (!mindMap.value) return;
  try {
    if (type === "xmind") {
      const { createXmindBlob } = await import("@/utils/xmindExport");
      const raw = mindMap.value.getData(false);
      const { blob } = await createXmindBlob(raw, rootLabel.value || "生命时序");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${rootLabel.value || "生命时序"}.xmind`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      showToast("XMind 导出完成");
      return;
    }
    await mindMap.value.export(type, true, rootLabel.value || "生命时序");
  } catch (err) {
    showToast(err.message || "导出失败");
  }
}

// ---------- 搜索跳转 ----------
async function runSearch() {
  const q = keyword.value.trim();
  if (!q) return;
  searching.value = true;
  try {
    searchResults.value = await searchDbNodes(q);
    searchOpen.value = true;
    if (!searchResults.value.length) showToast(`没有匹配「${q}」`);
  } catch (err) {
    showToast(err.message);
  } finally {
    searching.value = false;
  }
}

function pickSearchResult(item) {
  searchOpen.value = false;
  searchResults.value = [];
  keyword.value = "";
  setRoot(item.id);
}

// ---------- 提交 / 放弃 / 路由离开保护 ----------
function openCommitDialog() {
  refreshDiff();
  if (!pendingCount.value) {
    showToast("画布上还没有未提交的改动");
    return;
  }
  commitOpen.value = true;
}

async function onCommitted(result) {
  commitOpen.value = false;
  const s = result?.stats || {};
  showToast(
    `已原子写入数据库：新增 ${s.created || 0}、修改 ${s.updated || 0}、移动 ${s.moved || 0}、删除 ${s.deleted || 0}`,
  );
  selected.value = null;
  detail.value = null;
  await loadWindow({ fit: false });
  if (exitAskOpen.value) {
    exitAskOpen.value = false;
    backToDom(true);
  }
}

function discardAll() {
  selected.value = null;
  detail.value = null;
  void loadWindow({ fit: false });
  showToast("已放弃未提交的更改");
}

function setRoot(uid) {
  if (!uid) return;
  if (pendingCount.value) {
    showToast("还有未提交的更改，请先提交或放弃后再切换渲染根");
    return;
  }
  router.replace({ query: { root: uid } });
  selected.value = null;
  detail.value = null;
  void loadWindow();
}

function goParentRoot() {
  const parent = ancestors.value[ancestors.value.length - 1];
  if (parent?.id) setRoot(parent.id);
}

let allowLeave = false;
function backToDom(force = false) {
  if (!force && pendingCount.value) {
    exitAskOpen.value = true;
    return;
  }
  allowLeave = true;
  router.push({
    path: "/life-tree-db",
    query: {
      root: currentRootId.value,
      ...(selected.value?.uid && !isTempUid(selected.value.uid)
        ? { node: selected.value.uid }
        : {}),
    },
  });
}

onBeforeRouteLeave(() => {
  if (allowLeave || !pendingCount.value) return true;
  exitAskOpen.value = true;
  return false;
});

function closeDropdowns(event) {
  if (!event.target?.closest?.(".tb-dropdown")) {
    layoutMenuOpen.value = false;
    exportMenuOpen.value = false;
  }
}

onMounted(async () => {
  await loadWindow();
  window.addEventListener("paste", handlePasteEvent, true);
  window.addEventListener("click", closeDropdowns);
  if (containerRef.value) {
    resizeObserver = new ResizeObserver(() => mindMap.value?.resize());
    resizeObserver.observe(containerRef.value);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener("paste", handlePasteEvent, true);
  window.removeEventListener("click", closeDropdowns);
  window.clearTimeout(toastTimer);
  resizeObserver?.disconnect();
  restoreEvolutionPresentation();
  mindMap.value?.destroy();
  mindMap.value = null;
});
</script>

<template>
  <navBar />
  <main class="svg-page">
    <header class="svg-toolbar">
      <div class="tb-left">
        <button type="button" class="tb-btn" @click="backToDom()">← DOM 页</button>
        <button type="button" class="tb-btn" title="撤销 Ctrl+Z" @click="undoCanvas">↩</button>
        <button type="button" class="tb-btn" title="重做 Ctrl+Y" @click="redoCanvas">↪</button>
        <button
          type="button"
          class="tb-btn primary"
          :disabled="!pendingCount"
          @click="openCommitDialog"
        >
          提交到数据库<span v-if="pendingCount">（{{ pendingCount }}）</span>
        </button>
        <button
          v-if="pendingCount"
          type="button"
          class="tb-btn"
          @click="discardAll"
        >
          放弃
        </button>
        <button type="button" class="tb-btn" :disabled="!ancestors.length" @click="goParentRoot">
          ↑ 上一级
        </button>
        <nav class="crumb" aria-label="当前渲染根">
          <button
            v-for="crumb in ancestors"
            :key="crumb.id"
            type="button"
            class="crumb-btn"
            @click="setRoot(crumb.id)"
          >
            {{ crumb.label || "（空白）" }}
          </button>
          <span v-if="ancestors.length" class="crumb-sep">›</span>
          <strong class="crumb-current">{{ rootLabel || "…" }}</strong>
        </nav>
      </div>

      <div class="tb-search">
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索学名/中文名切换根"
          @keydown.enter.prevent="runSearch"
          @focus="searchOpen = searchResults.length > 0"
        />
        <button type="button" class="tb-btn" :disabled="searching" @click="runSearch">
          {{ searching ? "…" : "搜" }}
        </button>
        <ul v-if="searchOpen && searchResults.length" class="search-pop">
          <li v-for="item in searchResults" :key="item.id">
            <button type="button" @click="pickSearchResult(item)">
              <span>{{ item.label || item.scientificName }}</span>
              <small>{{ item.rankLabel || "unranked" }}</small>
            </button>
          </li>
        </ul>
      </div>

      <div class="tb-group">
        <button type="button" class="tb-btn" @click="triggerXmindImport">导入 .xmind</button>
        <input
          ref="xmindFileInput"
          type="file"
          accept=".xmind"
          hidden
          @change="handleXmindFile"
        />

        <div class="tb-dropdown">
          <button type="button" class="tb-btn" @click="layoutMenuOpen = !layoutMenuOpen; exportMenuOpen = false">
            布局 ▾
          </button>
          <div v-if="layoutMenuOpen" class="tb-menu">
            <label class="menu-row">
              <span>树形</span>
              <select v-model="layoutName" @change="changeLayout">
                <option value="logicalStructure">矩形进化树</option>
                <option value="logicalStructureLeft">向左矩形树</option>
                <option value="organizationStructure">层级树</option>
              </select>
            </label>
            <label class="menu-check">
              <input v-model="alignLeavesRight" type="checkbox" @change="refreshPresentation" />
              <span>叶子右对齐</span>
            </label>
            <label class="menu-check">
              <input v-model="hideInternalNames" type="checkbox" @change="refreshPresentation" />
              <span>隐藏内部节点</span>
            </label>
          </div>
        </div>

        <div class="tb-dropdown">
          <button type="button" class="tb-btn" @click="exportMenuOpen = !exportMenuOpen; layoutMenuOpen = false">
            导出 ▾
          </button>
          <div v-if="exportMenuOpen" class="tb-menu">
            <button type="button" @click="exportCanvas('xmind')">XMind (.xmind)</button>
            <button type="button" @click="exportCanvas('png')">图片 (.png)</button>
            <button type="button" @click="exportCanvas('svg')">矢量图 (.svg)</button>
          </div>
        </div>

        <button type="button" class="tb-btn" @click="fitView">适应</button>
        <button type="button" class="tb-btn" @click="zoomOut">−</button>
        <span class="zoom-value">{{ zoomPercent }}%</span>
        <button type="button" class="tb-btn" @click="zoomIn">＋</button>
        <button type="button" class="tb-btn" @click="resetZoom">100%</button>
        <button type="button" class="tb-btn" @click="expandAll">展开</button>
        <button type="button" class="tb-btn" @click="collapseAll">收起</button>
        <button type="button" class="tb-btn" :disabled="loading" @click="loadWindow()">刷新</button>
      </div>
    </header>

    <div class="svg-status">
      <span v-if="error" class="status-error">{{ error }}</span>
      <span v-else>{{ statusText }}</span>
      <span class="hint">
        双击直接改名 · Tab 子级 · Enter 同级 · Delete 删除 · Ctrl+Z 撤销 · 支持直接 Ctrl+V 粘贴 XMind 节点或导入 .xmind 文件
      </span>
    </div>

    <div class="svg-body">
      <div ref="containerRef" class="svg-canvas"></div>

      <div v-if="error && !loading" class="canvas-error">
        <h2>读不到本地生命树数据库</h2>
        <p>{{ error }}</p>
        <p class="hint">先在项目根目录运行：python tools/lifetree-db/server.py</p>
        <button type="button" @click="loadWindow()">重试</button>
      </div>

      <aside v-if="selected" class="svg-panel" aria-label="节点编辑">
        <LifeTreeNodePanel
          :node="panelNode"
          :busy="detailLoading"
          :draft="isTempUid(selected.uid)"
          :canvas-mode="true"
          @saved="onPanelSaved"
          @close="selected = null; detail = null"
        >
          <template #bottom-extra>
            <div class="panel-foot">
              <div class="topology-actions">
                <button type="button" :disabled="busy" @click="insertChildNode()">＋ 子级</button>
                <button type="button" :disabled="busy" @click="insertChildNode({ blank: true })">＋ 空白支</button>
                <button type="button" :disabled="busy" @click="insertSiblingNode">＋ 同级</button>
              </div>
              <div class="topology-actions">
                <button type="button" :disabled="busy" @click="toggleSelectedExtinct">† 灭绝标记</button>
                <button type="button" class="danger" :disabled="busy" @click="removeSelected">删除</button>
              </div>
              <button
                type="button"
                class="set-root"
                :disabled="busy || isTempUid(selected.uid) || selected.uid === currentRootId"
                @click="setRoot(selected.uid)"
              >
                把这个节点设为画布根
              </button>
            </div>
          </template>
        </LifeTreeNodePanel>
      </aside>
    </div>

    <LifeTreeCommitDialog
      :open="commitOpen"
      :diff="currentDiff"
      title="提交画布变更到数据库（拆分校验 & 异物同名确认）"
      @close="commitOpen = false"
      @committed="onCommitted"
    />

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>

    <div v-if="exitAskOpen" class="paste-mask">
      <div class="paste-card">
        <h3>画布上还有 {{ pendingCount }} 项未提交</h3>
        <p class="paste-hint">返回 DOM 页前请先提交校对或放弃更改。</p>
        <div class="paste-actions">
          <button type="button" class="primary" @click="commitOpen = true">
            去校验并提交
          </button>
          <button type="button" @click="exitAskOpen = false; backToDom(true)">放弃并离开</button>
          <button type="button" @click="exitAskOpen = false">取消</button>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.svg-page {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 64px);
  background: #f6f9f7;
  color: #24352d;
}

.svg-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 14px;
  background: #ffffff;
  border-bottom: 1px solid #e2eae5;
}

.tb-left {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1 1 320px;
}

.tb-search {
  position: relative;
  display: flex;
  align-items: center;
  gap: 5px;
}

.tb-search input {
  width: 170px;
  padding: 5px 8px;
  border: 1px solid #d5e2da;
  border-radius: 8px;
  font-size: 12px;
}

.search-pop {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 60;
  width: 280px;
  max-height: 280px;
  overflow: auto;
  margin: 0;
  padding: 4px;
  list-style: none;
  background: #fff;
  border: 1px solid #d5e2da;
  border-radius: 10px;
  box-shadow: 0 12px 30px rgba(24, 53, 38, 0.16);
}

.search-pop button {
  width: 100%;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  text-align: left;
  font-size: 12px;
  cursor: pointer;
}

.search-pop button:hover {
  background: #eef5f0;
}

.search-pop small {
  color: #7b8f83;
}

.tb-group {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.tb-dropdown {
  position: relative;
}

.tb-menu {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 60;
  min-width: 175px;
  padding: 8px;
  background: #fff;
  border: 1px solid #d5e2da;
  border-radius: 10px;
  box-shadow: 0 12px 30px rgba(24, 53, 38, 0.16);
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.tb-menu > button {
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.tb-menu > button:hover {
  background: #eef5f0;
}

.menu-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.menu-row select {
  padding: 3px 6px;
  border: 1px solid #d5e2da;
  border-radius: 6px;
  font-size: 12px;
}

.menu-check {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.tb-btn {
  padding: 5px 9px;
  border: 1px solid #d5e2da;
  border-radius: 8px;
  background: #fff;
  color: #2d4a3c;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}

.tb-btn.primary {
  background: #2f7a55;
  border-color: #2f7a55;
  color: #fff;
}

.tb-btn:hover:not(:disabled) {
  background: #eef5f0;
}

.tb-btn.primary:hover:not(:disabled) {
  background: #266646;
}

.tb-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.zoom-value {
  min-width: 40px;
  text-align: center;
  font-size: 12px;
  color: #56705f;
}

.crumb {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  font-size: 12px;
  color: #7b8f83;
}

.crumb-btn {
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  border: 0;
  background: transparent;
  color: #4f6c5c;
  font-size: 12px;
  cursor: pointer;
  padding: 2px 4px;
  border-radius: 4px;
}

.crumb-btn:hover {
  background: #eef5f0;
}

.crumb-sep {
  color: #b7c6bd;
}

.crumb-current {
  color: #24352d;
  overflow: hidden;
  text-overflow: ellipsis;
}

.svg-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 16px;
  font-size: 12px;
  color: #6b8074;
  background: #f2f7f4;
  border-bottom: 1px solid #e6eee9;
}

.status-error {
  color: #b3423a;
}

.svg-body {
  position: relative;
  flex: 1;
  min-height: 0;
}

.svg-canvas {
  width: 100%;
  height: 100%;
}

.canvas-error {
  position: absolute;
  inset: 40px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 24px;
  background: #fff;
  border: 1px solid #e2eae5;
  border-radius: 14px;
  text-align: center;
}

.svg-panel {
  position: absolute;
  top: 16px;
  right: 16px;
  bottom: 16px;
  width: 340px;
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #e2eae5;
  border-radius: 14px;
  box-shadow: 0 12px 30px rgba(36, 53, 45, 0.12);
  overflow: hidden;
}

.panel-foot {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid #eef3f0;
}

.topology-actions {
  display: flex;
  gap: 6px;
}

.topology-actions button,
.set-root {
  flex: 1;
  padding: 7px 8px;
  border: 1px solid #d5e2da;
  border-radius: 8px;
  background: #fff;
  font-size: 12px;
  color: #2d4a3c;
  cursor: pointer;
}

.topology-actions .danger {
  color: #b3423a;
  border-color: #f0d3cf;
}

.set-root {
  width: 100%;
}

.hint {
  color: #8fa396;
}

.toast {
  position: fixed;
  left: 50%;
  bottom: 32px;
  transform: translateX(-50%);
  padding: 9px 16px;
  border-radius: 999px;
  background: rgba(36, 53, 45, 0.92);
  color: #fff;
  font-size: 12px;
  z-index: 450;
}

.toast-enter-active,
.toast-leave-active {
  transition: opacity 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}

.paste-mask {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(24, 36, 30, 0.38);
  z-index: 420;
}

.paste-card {
  width: min(460px, calc(100vw - 40px));
  padding: 18px 20px 16px;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 18px 48px rgba(24, 36, 30, 0.28);
}

.paste-card h3 {
  margin: 0 0 6px;
  font-size: 15px;
}

.paste-hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: #6b8074;
}

.paste-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.paste-actions button {
  padding: 8px 12px;
  border: 1px solid #d5e2da;
  border-radius: 9px;
  background: #fff;
  font-size: 12px;
  color: #2d4a3c;
  cursor: pointer;
}

.paste-actions .primary {
  background: #2f7a55;
  border-color: #2f7a55;
  color: #fff;
}
</style>
