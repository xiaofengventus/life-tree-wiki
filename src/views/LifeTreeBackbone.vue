<script setup>
/**
 * LifeTreeBackbone 页面 - 用 LifeTreeDom 渲染本地 SQLite 生命树（lifetree_v2.db）。
 *
 * 与 /life-tree/:id 的区别：
 *   - 数据不来自站点 D1，而来自本地服务 tools/lifetree-db/server.py（127.0.0.1:8765）；
 *   - 全库 467 万节点，绝不可能整棵树塞进浏览器，所以按“窗口”加载：
 *     先取当前根节点 + 下两层，子级没取全的节点挂一个「⋯ 展开 N 个」占位叶节点，
 *     点它再向后端要下一批（相当于懒加载）；
 *   - 面包屑 / 搜索可以随时把任意节点换成新的“渲染根”，避免只能从生命总根一层层点下去；
 *   - 打开「编辑」后点击节点即可改名字、年代、简介、备注、标签，或新建 / 移动 / 删除节点，
 *     所有写入都落回 SQLite 并记进 entity_revisions。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import navBar from "@/components/navBar.vue";
import LifeTreeDom from "@/components/LifeTreeDom.vue";
import LifeTreeNodePanel from "@/components/LifeTreeNodePanel.vue";
import LifeTreeCommitDialog from "@/components/LifeTreeCommitDialog.vue";
import {
  DEFAULT_DB_API_BASE,
  createBlankNode,
  createNamedNode,
  deleteDbNode,
  fetchDbChildren,
  fetchDbNode,
  fetchDbTree,
  getDbApiBase,
  moveDbNode,
  searchDbNodes,
  setDbApiBase,
} from "@/services/lifeTreeDb";
import {
  buildTreeDocument,
  isMoreNodeId,
  mergeChildrenCache,
  parseMoreNodeId,
} from "@/utils/lifeTreeDbDocument";
import { parseClipboardOutline } from "@/utils/lifeTreeOutline";
import { cleanTaxonName, newTempUid } from "@/utils/lifeTreeTx";

const DEFAULT_ROOT = "n_ott_805080"; // OTT 的 life，全库唯一根
const PAGE_LIMIT = 200; // 单个节点一次展示多少直接子级
const WINDOW_DEPTH = 3; // 首屏向下加载层数

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const error = ref("");
const windowRoot = ref(null);
const treeMeta = ref(null);
const stats = ref(null);
const ancestors = ref([]);

// 懒加载缓存：nodeId -> { children, total, nextOffset }
const childCache = new Map();
const cacheVersion = ref(0);

const collapsedIds = ref(new Set());
const selectedId = ref("");
const detail = ref(null);
const detailLoading = ref(false);
const editMode = ref(false);
const busy = ref(false);
const toast = ref("");

const keyword = ref("");
const searching = ref(false);
const searchResults = ref([]);
const searchOpen = ref(false);

const zoom = ref(1);
const scrollerRef = ref(null);
const stageRef = ref(null);

const apiBase = ref(getDbApiBase());

const moveMode = ref(false);
const moveTarget = ref(null);
const deleteConfirm = ref("");
const newChild = reactive({ scientificName: "", zhName: "", allowHomonym: false });

const pasteOpen = ref(false);
const pasteText = ref("");
const commitOpen = ref(false);
const commitDiff = ref(null);
const commitParentId = ref("");

const currentRootId = computed(() => String(route.query.root || DEFAULT_ROOT));

const treeDocument = computed(() => {
  // 读一下版本号，让 Map 里的懒加载结果能触发重算
  cacheVersion.value;
  return windowRoot.value ? buildTreeDocument(windowRoot.value, childCache) : null;
});

const statsText = computed(() => {
  if (!stats.value) return "";
  const parts = [
    `已渲染 ${stats.value.nodeCount} 个节点`,
    `单节点上限 ${stats.value.limit}`,
    `${stats.value.elapsedMs} ms`,
  ];
  if (stats.value.truncated) parts.push("（已达节点上限，可点「⋯」继续展开）");
  return parts.join(" · ");
});

const canDelete = computed(
  () =>
    Boolean(detail.value?.node?.parentId) &&
    deleteConfirm.value === (detail.value?.node?.id || ""),
);

let toastTimer = 0;
function showToast(message) {
  toast.value = message;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.value = "";
  }, 3600);
}

// ---------- 树窗口 ----------
function collectCollapsibleIds(node, depth = 0, result = new Set()) {
  const children = Array.isArray(node?.children) ? node.children : [];
  if (depth >= 1 && children.length) result.add(node.data.uid);
  children.forEach((child) => collectCollapsibleIds(child, depth + 1, result));
  return result;
}

async function focusRootNode() {
  await nextTick();
  const target = scrollerRef.value?.querySelector(
    `[data-node-id="${currentRootId.value}"]`,
  );
  if (target) target.scrollIntoView({ block: "center", inline: "start" });
}

async function loadWindow({ resetCollapse = false } = {}) {
  loading.value = true;
  error.value = "";
  try {
    const payload = await fetchDbTree({
      root: currentRootId.value,
      depth: WINDOW_DEPTH,
      limit: PAGE_LIMIT,
    });
    windowRoot.value = payload.root;
    treeMeta.value = payload.tree;
    stats.value = payload.stats;
    ancestors.value = payload.ancestors || [];
    childCache.clear();
    cacheVersion.value += 1;
    // 首屏只展开总根：其余内部节点默认收起，靠「+N」和折叠三角逐层展开
    collapsedIds.value = resetCollapse && treeDocument.value
      ? collectCollapsibleIds(treeDocument.value.root)
      : collapsedIds.value;
    if (resetCollapse) focusRootNode();
  } catch (exception) {
    error.value = exception.message;
    windowRoot.value = null;
    stats.value = null;
  } finally {
    loading.value = false;
  }
}

watch(
  currentRootId,
  async () => {
    moveMode.value = false;
    moveTarget.value = null;
    await loadWindow({ resetCollapse: true });
    const focusId = String(route.query.node || "");
    if (focusId) selectNode(focusId);
  },
  { immediate: true },
);

function openAsRoot(nodeId, focusNodeId = "") {
  if (!nodeId || nodeId === currentRootId.value) {
    if (focusNodeId) selectNode(focusNodeId);
    return;
  }
  router.replace({
    query: { root: nodeId, ...(focusNodeId ? { node: focusNodeId } : {}) },
  });
}

function backToDefaultRoot() {
  router.replace({ query: {} });
}

/** 带着当前渲染根与选中节点进入 SVG 画布，返回时还能回到同一位置。 */
function openSvgEditor() {
  router.push({
    path: "/life-tree-db/svg",
    query: {
      root: currentRootId.value,
      ...(selectedId.value ? { node: selectedId.value } : {}),
    },
  });
}

// ---------- 懒加载 ----------
async function expandMore(placeholderId) {
  const parsed = parseMoreNodeId(placeholderId);
  if (!parsed) return;
  busy.value = true;
  try {
    const payload = await fetchDbChildren(parsed.parentId, {
      offset: parsed.offset,
      limit: PAGE_LIMIT,
    });
    mergeChildrenCache(childCache, parsed.parentId, payload, parsed.offset > 0);
    cacheVersion.value += 1;
  } catch (exception) {
    showToast(exception.message);
  } finally {
    busy.value = false;
  }
}

async function expandAllChildren(nodeId) {
  const total = detail.value?.node?.id === nodeId ? detail.value.node.childTotal : 0;
  if (!total) return;
  busy.value = true;
  try {
    const payload = await fetchDbChildren(nodeId, { offset: 0, limit: Math.min(total, 300) });
    mergeChildrenCache(childCache, nodeId, payload, false);
    cacheVersion.value += 1;
    if (collapsedIds.value.has(nodeId)) {
      const next = new Set(collapsedIds.value);
      next.delete(nodeId);
      collapsedIds.value = next;
    }
    showToast(
      payload.nextOffset
        ? `已展开前 ${payload.children.length} 个，该节点共 ${total} 个直接子级`
        : `已展开全部 ${total} 个直接子级`,
    );
  } catch (exception) {
    showToast(exception.message);
  } finally {
    busy.value = false;
  }
}

// ---------- 节点详情 / 编辑 ----------
async function selectNode(nodeId) {
  selectedId.value = nodeId;
  detailLoading.value = true;
  try {
    const payload = await fetchDbNode(nodeId);
    detail.value = payload;
    deleteConfirm.value = "";
  } catch (exception) {
    detail.value = null;
    showToast(exception.message);
  } finally {
    detailLoading.value = false;
  }
}

function onNodeSelect(nodeId) {
  if (moveMode.value) {
    if (isMoreNodeId(nodeId) || nodeId === detail.value?.node?.id) return;
    moveTarget.value = nodeId;
    return;
  }
  if (isMoreNodeId(nodeId)) {
    expandMore(nodeId);
    return;
  }
  selectNode(nodeId);
}

function findTreeNodeById(node, targetId) {
  if (!node) return null;
  if (node.id === targetId) return node;
  for (const child of node.children || []) {
    const hit = findTreeNodeById(child, targetId);
    if (hit) return hit;
  }
  return null;
}

async function toggleCollapse(nodeId) {
  const next = new Set(collapsedIds.value);
  const expanding = next.has(nodeId);
  if (expanding) next.delete(nodeId);
  else next.add(nodeId);
  collapsedIds.value = next;

  if (!expanding) return;
  const cached = childCache.get(nodeId);
  const rawNode = cached ? null : findTreeNodeById(windowRoot.value, nodeId);
  const total = cached ? cached.total : Number(rawNode?.childTotal || 0);
  const existingChildren = cached ? cached.children : rawNode?.children || [];
  const loaded = existingChildren.length;
  // 若该节点在首屏窗口中被截断为 0 个或仅有 1~2 个，展开时自动补拉整层，避免一层只看到 1~2 个
  if (total > loaded && loaded < Math.min(total, 20)) {
    busy.value = true;
    try {
      const payload = await fetchDbChildren(nodeId, { offset: loaded, limit: PAGE_LIMIT });
      if (loaded > 0 && !cached && rawNode) {
        childCache.set(nodeId, { children: [...existingChildren], total, offset: 0, nextOffset: null });
      }
      mergeChildrenCache(childCache, nodeId, payload, loaded > 0);
      cacheVersion.value += 1;
    } catch (exception) {
      showToast(exception.message);
    } finally {
      busy.value = false;
    }
  }
}

async function reloadAfterWrite(focusNodeId) {
  childCache.clear();
  cacheVersion.value += 1;
  await loadWindow();
  const target = focusNodeId || selectedId.value;
  if (target) await selectNode(target);
}

async function onPanelSaved(payload) {
  showToast(payload.changed ? `已保存 ${payload.changed} 处修改` : "没有检测到修改");
  await reloadAfterWrite(payload.nodeId);
}

async function addChild() {
  const parentId = detail.value?.node?.id;
  if (!parentId) return;
  const sci = cleanTaxonName(newChild.scientificName);
  const zh = cleanTaxonName(newChild.zhName);
  if (zh.cleaned && !sci.cleaned) {
    showToast("新建命名子节点时必须填写拉丁学名（空白节点请两项都留空）");
    return;
  }
  busy.value = true;
  try {
    const named = Boolean(sci.cleaned || zh.cleaned);
    const result = named
      ? await createNamedNode({
          parentId,
          scientificName: sci.cleaned,
          zhName: zh.cleaned,
          isExtinct: sci.hadExtinct || zh.hadExtinct,
          allowHomonym: newChild.allowHomonym,
        })
      : await createBlankNode(parentId);
    newChild.scientificName = "";
    newChild.zhName = "";
    newChild.allowHomonym = false;
    showToast(named ? "已新建物种节点" : "已新建空白演化支");
    await reloadAfterWrite(result.nodeId);
  } catch (exception) {
    showToast(exception.message);
  } finally {
    busy.value = false;
  }
}

// ---------- 层级粘贴（统一缩进栈 + 提交校对窗） ----------
const pasteOutline = computed(() => parseClipboardOutline({ text: pasteText.value }));
const pasteRows = computed(() => pasteOutline.value.flat);

const pasteTopCount = computed(() => pasteRows.value.filter((row) => row.level === 0).length);
const pasteDepth = computed(() =>
  pasteRows.value.reduce((max, row) => Math.max(max, row.level), 0) + 1,
);

function buildCreatesFromOutline(rootId, roots) {
  const creates = [];
  let orderSeq = 0;
  function walk(nodes, parentRef) {
    for (const node of nodes) {
      const tempId = newTempUid();
      orderSeq += 1;
      creates.push({
        tempId,
        parentRef,
        sortOrder: orderSeq,
        rawText: node.text,
        isBlank: Boolean(node.isBlank),
        zhName: node.zhName || "",
        scientificName: node.scientificName || "",
        rankLabel: node.rankLabel || "unranked",
        isExtinct: Boolean(node.isExtinct),
      });
      if (node.children?.length) walk(node.children, tempId);
    }
  }
  walk(roots, rootId);
  return creates;
}

function openPasteCommit(rootId, outline) {
  if (!rootId || !outline?.roots?.length) return;
  const creates = buildCreatesFromOutline(rootId, outline.roots);
  commitParentId.value = rootId;
  commitDiff.value = {
    creates,
    updates: [],
    moves: [],
    deletes: [],
    totalCount: creates.length,
  };
  commitOpen.value = true;
}

function createPasted() {
  const rootId = detail.value?.node?.id;
  if (!rootId || !pasteOutline.value.roots.length) return;
  openPasteCommit(rootId, pasteOutline.value);
}

async function onPasteCommitted(result) {
  commitOpen.value = false;
  pasteText.value = "";
  pasteOpen.value = false;
  showToast(`已写入 ${result.stats?.created || 0} 个节点`);
  await reloadAfterWrite(commitParentId.value);
}

// 画布内 Ctrl+V：解析剪贴板（优先 HTML 嵌套列表，其次缩进纯文本）后弹出提交校对窗
async function handleCanvasPaste(event) {
  if (!editMode.value || busy.value || commitOpen.value) return;
  const target = event.target;
  if (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable='true']")) {
    return;
  }
  const text = event.clipboardData?.getData("text/plain") || "";
  const html = event.clipboardData?.getData("text/html") || "";
  if (!text.trim() && !html.trim()) return;
  const outline = parseClipboardOutline({ text, html });
  if (!outline.roots.length) return;

  const rootId = detail.value?.node?.id || windowRoot.value?.id;
  if (!rootId) return;
  event.preventDefault();
  openPasteCommit(rootId, outline);
}

onMounted(() => window.addEventListener("paste", handleCanvasPaste));
onBeforeUnmount(() => window.removeEventListener("paste", handleCanvasPaste));

function startMove() {
  moveMode.value = true;
  moveTarget.value = null;
  showToast("请在树上点击要挂到其下的新父节点");
}

async function confirmMove() {
  const nodeId = detail.value?.node?.id;
  if (!nodeId || !moveTarget.value) return;
  busy.value = true;
  try {
    await moveDbNode(nodeId, moveTarget.value);
    showToast("已移动节点");
    moveMode.value = false;
    moveTarget.value = null;
    await reloadAfterWrite(nodeId);
  } catch (exception) {
    showToast(exception.message);
  } finally {
    busy.value = false;
  }
}

function findCachedParentId(nodeId) {
  for (const [parentId, entry] of childCache.entries()) {
    if ((entry.children || []).some((child) => child.id === nodeId)) return parentId;
  }
  return "";
}

// 乐观更新：先在缓存里把节点挪过去，界面立刻重排，再静默落库
function applyLocalMove(nodeId, targetId, position) {
  let moved = null;
  let oldParent = "";
  for (const [parentId, entry] of childCache.entries()) {
    const index = (entry.children || []).findIndex((child) => child.id === nodeId);
    if (index < 0) continue;
    moved = entry.children[index];
    oldParent = parentId;
    entry.children.splice(index, 1);
    entry.total = Math.max(0, (entry.total || 1) - 1);
    break;
  }
  if (!moved) return null;

  const newParent = position === "inside" ? targetId : findCachedParentId(targetId);
  const entry = childCache.get(newParent);
  if (!entry) {
    cacheVersion.value += 1;
    return { oldParent, newParent, applied: false };
  }
  const list = entry.children;
  if (position === "inside") {
    list.push(moved);
  } else {
    const index = list.findIndex((child) => child.id === targetId);
    list.splice(position === "before" ? Math.max(index, 0) : index + 1, 0, moved);
  }
  entry.total = (entry.total || list.length - 1) + 1;
  cacheVersion.value += 1;
  return { oldParent, newParent, applied: true };
}

async function refreshParents(parentIds) {
  let changed = false;
  for (const parentId of parentIds) {
    if (!parentId || !childCache.has(parentId)) continue;
    try {
      const payload = await fetchDbChildren(parentId, { offset: 0, limit: PAGE_LIMIT });
      mergeChildrenCache(childCache, parentId, payload, false);
      changed = true;
    } catch (exception) {
      /* 单个父节点失败不影响整体 */
    }
  }
  if (changed) cacheVersion.value += 1;
}

async function handleNodeDrop({ nodeId, targetId, position }) {
  if (!editMode.value || !nodeId || !targetId || nodeId === targetId) return;
  const oldParent = findCachedParentId(nodeId);
  const local = applyLocalMove(nodeId, targetId, position);
  busy.value = true;
  try {
    await moveDbNode(nodeId, targetId, { position, expectedParentId: oldParent });
    showToast(
      position === "inside" ? "已移动为子节点" : position === "before" ? "已插到上方" : "已插到下方",
    );
    await refreshParents([oldParent, local?.newParent || ""]);
    if (detail.value?.node?.id === nodeId) await selectNode(nodeId);
  } catch (exception) {
    showToast(exception.message);
    await reloadAfterWrite(nodeId);
  } finally {
    busy.value = false;
  }
}

async function removeNode() {
  const nodeId = detail.value?.node?.id;
  if (!nodeId || deleteConfirm.value !== nodeId) return;
  busy.value = true;
  try {
    const result = await deleteDbNode(nodeId, nodeId);
    showToast(`已删除 ${result.removed} 个节点`);
    detail.value = null;
    selectedId.value = "";
    deleteConfirm.value = "";
    await reloadAfterWrite("");
  } catch (exception) {
    showToast(exception.message);
  } finally {
    busy.value = false;
  }
}

function closePanel() {
  detail.value = null;
  selectedId.value = "";
  moveMode.value = false;
  moveTarget.value = null;
}

// ---------- 搜索 ----------
async function runSearch() {
  const query = keyword.value.trim();
  if (!query) return;
  searching.value = true;
  try {
    searchResults.value = await searchDbNodes(query);
    searchOpen.value = true;
    if (!searchResults.value.length) {
      showToast(`没有匹配「${query}」，可改用拉丁学名（如 Vertebrata）再试`);
    }
  } catch (exception) {
    showToast(exception.message);
  } finally {
    searching.value = false;
  }
}

function pickSearchResult(item) {
  searchOpen.value = false;
  searchResults.value = [];
  keyword.value = "";
  openAsRoot(item.id, item.id);
}

// ---------- 缩放 ----------
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 3;

function clampZoom(value) {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

async function applyZoom(nextZoom, clientX, clientY) {
  const clamped = clampZoom(nextZoom);
  const scroller = scrollerRef.value;
  const stage = stageRef.value;
  if (!scroller || !stage || clamped === zoom.value) {
    zoom.value = clamped;
    return;
  }
  const scrollerRect = scroller.getBoundingClientRect();
  const before = stage.getBoundingClientRect();
  const anchorX =
    typeof clientX === "number" ? clientX : scrollerRect.left + scroller.clientWidth / 2;
  const anchorY =
    typeof clientY === "number" ? clientY : scrollerRect.top + scroller.clientHeight / 2;
  const ratioX = before.width ? (anchorX - before.left) / before.width : 0.5;
  const ratioY = before.height ? (anchorY - before.top) / before.height : 0.5;

  zoom.value = clamped;
  await nextTick();

  const after = stage.getBoundingClientRect();
  scroller.scrollLeft += after.left + ratioX * after.width - anchorX;
  scroller.scrollTop += after.top + ratioY * after.height - anchorY;
}

function zoomIn() {
  applyZoom(zoom.value * 1.15);
}

function zoomOut() {
  applyZoom(zoom.value / 1.15);
}

function resetZoom() {
  applyZoom(1);
}

function handleKeydown(event) {
  if (event.key === "Escape") {
    if (moveMode.value) {
      moveMode.value = false;
      moveTarget.value = null;
      return;
    }
    if (searchOpen.value) {
      searchOpen.value = false;
      return;
    }
    if (detail.value) closePanel();
    return;
  }
  if (!event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key === "=" || event.key === "+") {
    event.preventDefault();
    zoomIn();
  } else if (event.key === "-") {
    event.preventDefault();
    zoomOut();
  } else if (event.key === "0") {
    event.preventDefault();
    resetZoom();
  }
}

function handleWheel(event) {
  if (!event.ctrlKey) return;
  event.preventDefault();
  applyZoom(
    zoom.value * (event.deltaY < 0 ? 1.1 : 1 / 1.1),
    event.clientX,
    event.clientY,
  );
}

function applyApiBase() {
  apiBase.value = setDbApiBase(apiBase.value || DEFAULT_DB_API_BASE);
  loadWindow();
}

function retryIfEmpty() {
  if (!windowRoot.value && !loading.value) loadWindow();
}

onMounted(() => {
  window.addEventListener("keydown", handleKeydown);
  scrollerRef.value?.addEventListener("wheel", handleWheel, { passive: false });
  retryIfEmpty();
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", handleKeydown);
  scrollerRef.value?.removeEventListener("wheel", handleWheel);
  window.clearTimeout(toastTimer);
});
</script>

<template>
  <navBar />
  <main class="db-page" aria-label="本地生命树">
    <header class="db-toolbar">
      <div class="tb-left">
        <button type="button" class="tb-btn" @click="backToDefaultRoot">⟲ 生命总根</button>
        <nav class="crumb" aria-label="当前渲染根">
          <button
            v-for="crumb in ancestors"
            :key="crumb.id"
            type="button"
            class="crumb-item"
            @click="openAsRoot(crumb.id)"
          >
            {{ crumb.label || "（空白）" }}
          </button>
          <span v-if="ancestors.length" class="crumb-sep">›</span>
          <span class="crumb-current">{{
            windowRoot?.isBlank ? "（空白演化支）" : windowRoot?.label || "…"
          }}</span>
        </nav>
      </div>

      <div class="tb-search">
        <input
          v-model="keyword"
          type="search"
          placeholder="搜索学名 / 中文名（回车）"
          @keydown.enter.prevent="runSearch"
          @focus="searchOpen = searchResults.length > 0"
        />
        <button type="button" class="tb-btn" :disabled="searching" @click="runSearch">
          {{ searching ? "搜索中…" : "搜索" }}
        </button>
        <ul v-if="searchOpen && searchResults.length" class="search-pop">
          <li v-for="item in searchResults" :key="item.id">
            <button type="button" @click="pickSearchResult(item)">
              <span class="pop-label">{{ item.label }}</span>
              <span class="pop-meta">{{ item.rankLabel || "unranked" }} · {{ item.ageText || "—" }}</span>
            </button>
          </li>
        </ul>
      </div>

      <div class="tb-right">
        <label class="tb-toggle">
          <input v-model="editMode" type="checkbox" />
          编辑
        </label>
        <button type="button" class="tb-btn" @click="openSvgEditor">SVG 画布</button>
        <button type="button" class="tb-btn" :disabled="loading" @click="loadWindow">刷新</button>
      </div>
    </header>

    <div class="db-status">
      <span v-if="loading">正在读取本地数据库…</span>
      <span v-else-if="error" class="status-error">{{ error }}</span>
      <span v-else>{{ statsText }}</span>
      <span v-if="moveMode" class="status-move">
        移动模式：点击树上新的父节点
        <button type="button" @click="moveMode = false; moveTarget = null">取消</button>
      </span>
    </div>

    <div ref="scrollerRef" class="db-scroll">
      <div v-if="error && !windowRoot" class="db-error">
        <h2>读不到本地生命树数据库</h2>
        <p>{{ error }}</p>
        <label>
          本地服务地址
          <input v-model="apiBase" type="text" spellcheck="false" />
        </label>
        <button type="button" @click="applyApiBase">保存并重试</button>
        <p class="hint">先在项目根目录运行：python tools/lifetree-db/server.py</p>
      </div>

      <div v-else-if="treeDocument" ref="stageRef" class="db-stage" :style="{ zoom }">
        <LifeTreeDom
          :document="treeDocument"
          :selectable="true"
          :draggable="editMode"
          :selected-node-id="selectedId"
          :highlight-node-id="selectedId"
          :collapsed-ids="collapsedIds"
          @node-select="onNodeSelect"
          @node-drop="handleNodeDrop"
          @toggle-collapse="toggleCollapse"
        />
      </div>
    </div>

    <div class="page-controls">
      <div class="zoom-controls" role="group" aria-label="画布缩放">
        <button type="button" aria-label="缩小" @click="zoomOut">−</button>
        <span class="zoom-value">{{ Math.round(zoom * 100) }}%</span>
        <button type="button" aria-label="放大" @click="zoomIn">＋</button>
        <button type="button" aria-label="重置缩放" @click="resetZoom">⟲</button>
      </div>
      <small class="db-source">{{ treeMeta?.title || "" }}</small>
    </div>

    <aside v-if="detail" class="node-panel" aria-label="节点详情">
      <LifeTreeNodePanel
        :node="detail.node"
        :busy="busy || detailLoading"
        :editable="editMode"
        @saved="onPanelSaved"
        @close="closePanel"
      >
        <template #top-extra>
          <p v-if="detailLoading" class="panel-hint">正在读取节点…</p>

          <div v-if="moveMode" class="move-bar">
            <template v-if="moveTarget">
              把「{{ detail.node.label || "（空白节点）" }}」移到「{{ moveTarget }}」之下？
              <button type="button" :disabled="busy" @click="confirmMove">确认移动</button>
              <button type="button" @click="moveTarget = null">重选</button>
            </template>
            <template v-else>点击树上任意节点作为新的父节点</template>
          </div>

          <div class="panel-actions">
            <button type="button" @click="openAsRoot(detail.node.id)">以此节点为渲染根</button>
            <button
              v-if="detail.node.childTotal"
              type="button"
              :disabled="busy"
              @click="expandAllChildren(detail.node.id)"
            >
              展开全部 {{ detail.node.childTotal }} 个直接子级
            </button>
          </div>
        </template>

        <template #bottom-extra>
          <section v-if="editMode" class="edit-block">
            <h3>结构操作</h3>
            <div class="new-child">
              <div class="field-row">
                <label class="field">
                  <span>新子节点 · 学名</span>
                  <input v-model="newChild.scientificName" type="text" />
                </label>
                <label class="field">
                  <span>新子节点 · 中文名</span>
                  <input v-model="newChild.zhName" type="text" />
                </label>
              </div>
              <label class="homonym-check">
                <input v-model="newChild.allowHomonym" type="checkbox" />
                <span>允许同名异物（不同物种使用相同学名，会登记到同名名单）</span>
              </label>
              <button type="button" :disabled="busy" @click="addChild">
                在「{{ detail.node.label || "（空白节点）" }}」下新建
              </button>
              <p class="hint">两个名字都留空 → 新建空白演化支（entity_uid = NULL）</p>

              <button type="button" class="paste-toggle" :disabled="busy" @click="pasteOpen = !pasteOpen">
                {{ pasteOpen ? "收起层级粘贴" : "层级粘贴（按缩进批量建子树）…" }}
              </button>

              <div v-if="pasteOpen" class="paste-panel">
                <label class="field">
                  <span>每行一个节点，缩进表示层级（Tab 或空格均可，支持空白节点行）</span>
                  <textarea
                    v-model="pasteText"
                    rows="7"
                    spellcheck="false"
                    placeholder="硬骨鱼纲 Osteichthyes&#10;  辐鳍亚纲 Actinopterygii&#10;    鲟形目 Acipenseriformes&#10;  肉鳍亚纲 Sarcopterygii"
                  />
                </label>
                <p v-if="pasteRows.length" class="hint">
                  解析出 {{ pasteRows.length }} 个节点，共 {{ pasteDepth }} 层，第一层 {{ pasteTopCount }} 个
                </p>
                <p v-else-if="pasteText.trim()" class="hint">没有解析出可用内容</p>
                <ul v-if="pasteRows.length" class="paste-preview">
                  <li
                    v-for="row in pasteRows.slice(0, 40)"
                    :key="row.index"
                    :style="{ marginLeft: `${row.level * 14}px` }"
                  >
                    <template v-if="row.isBlank">
                      <span class="paste-sci">（空白演化支）</span>
                    </template>
                    <template v-else>
                      <span class="paste-zh">{{ row.isExtinct ? "†" : "" }}{{ row.zhName || "（无中文名）" }}</span>
                      <span class="paste-sci">{{ row.scientificName || "（缺拉丁名，提交窗可补）" }}</span>
                      <em v-if="row.rankLabel && row.rankLabel !== 'unranked'">{{ row.rankLabel }}</em>
                    </template>
                  </li>
                </ul>
                <p v-if="pasteRows.length > 40" class="hint">…… 其余 {{ pasteRows.length - 40 }} 行未显示</p>
                <button
                  type="button"
                  class="primary"
                  :disabled="busy || !pasteRows.length"
                  @click="createPasted"
                >
                  下一步：拆分校对并提交
                </button>
              </div>
            </div>

            <button type="button" :disabled="busy" @click="startMove">移动到其他节点下…</button>

            <div class="delete-block">
              <p>危险操作：删除该节点及其全部后代（不可撤销，会记一条修订）。</p>
              <label class="field">
                <span>输入节点 ID 确认：{{ detail.node.id }}</span>
                <input v-model="deleteConfirm" type="text" spellcheck="false" />
              </label>
              <button type="button" class="danger" :disabled="busy || !canDelete" @click="removeNode">
                删除节点
              </button>
            </div>
          </section>

          <section v-if="detail.revisions?.length" class="revision-block">
            <h3>最近修订</h3>
            <ul>
              <li v-for="rev in detail.revisions" :key="rev.revId">
                <strong>{{ rev.diff?.scope || "update" }}</strong>
                <span>{{ rev.comment || "（无说明）" }}</span>
                <small>{{ rev.createdAt }}</small>
              </li>
            </ul>
          </section>
        </template>
      </LifeTreeNodePanel>
    </aside>

    <LifeTreeCommitDialog
      :open="commitOpen"
      :diff="commitDiff"
      title="层级粘贴预检与提交"
      @close="commitOpen = false"
      @committed="onPasteCommitted"
    />

    <div v-if="toast" class="db-toast">{{ toast }}</div>
  </main>
</template>

<style scoped>
.db-page {
  position: fixed;
  top: 64px;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10;
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  background: #fff;
}

@media (max-width: 760px) {
  .db-page {
    top: 62px;
  }
}

/* ---------- 顶部工具条 ---------- */
.db-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 14px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  border-bottom: 1px solid #e5e7eb;
  background: #fff;
}

.tb-left {
  display: flex;
  min-width: 0;
  flex: 1 1 320px;
  gap: 10px;
  align-items: center;
}

.tb-btn {
  flex: none;
  padding: 5px 11px;
  border: 1px solid #d7dbe0;
  border-radius: 7px;
  background: #fff;
  color: #374151;
  font: inherit;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
}

.tb-btn:hover:not(:disabled) {
  border-color: #9ca3af;
  color: #111827;
}

.tb-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.crumb {
  display: flex;
  min-width: 0;
  gap: 4px;
  align-items: center;
  overflow: hidden;
  white-space: nowrap;
}

.crumb-item {
  max-width: 130px;
  overflow: hidden;
  padding: 2px 4px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: #2563eb;
  font: inherit;
  font-size: 12px;
  text-overflow: ellipsis;
  cursor: pointer;
}

.crumb-item:hover {
  background: #eff6ff;
}

.crumb-sep {
  color: #9ca3af;
  font-size: 12px;
}

.crumb-current {
  overflow: hidden;
  color: #111827;
  font-family: Georgia, "Noto Serif SC", serif;
  font-size: 13px;
  font-weight: 700;
  text-overflow: ellipsis;
}

.tb-search {
  position: relative;
  display: flex;
  flex: 0 1 300px;
  gap: 6px;
  align-items: center;
}

.tb-search input {
  flex: 1;
  min-width: 0;
  padding: 5px 9px;
  border: 1px solid #d7dbe0;
  border-radius: 7px;
  font: inherit;
  font-size: 12px;
}

.search-pop {
  position: absolute;
  z-index: 40;
  top: 34px;
  left: 0;
  width: min(420px, 90vw);
  max-height: 340px;
  margin: 0;
  padding: 4px;
  overflow-y: auto;
  list-style: none;
  border: 1px solid #d7dbe0;
  border-radius: 9px;
  background: #fff;
  box-shadow: 0 14px 40px rgba(17, 24, 39, 0.16);
}

.search-pop button {
  display: grid;
  width: 100%;
  gap: 2px;
  padding: 7px 9px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.search-pop button:hover {
  background: #f3f4f6;
}

.pop-label {
  color: #111827;
  font-size: 13px;
}

.pop-meta {
  color: #6b7280;
  font-size: 11px;
}

.tb-right {
  display: flex;
  gap: 10px;
  align-items: center;
}

.tb-toggle {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  color: #374151;
  font-size: 12px;
  cursor: pointer;
  user-select: none;
}

/* ---------- 状态行 ---------- */
.db-status {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  padding: 4px 14px;
  border-bottom: 1px solid #f0f1f3;
  background: #fafbfc;
  color: #6b7280;
  font-size: 11px;
}

.status-error {
  color: #b42318;
}

.status-move {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  color: #9a3412;
}

.status-move button {
  padding: 1px 7px;
  border: 1px solid #fdba74;
  border-radius: 999px;
  background: #fff7ed;
  color: #9a3412;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

/* ---------- 画布 ---------- */
.db-scroll {
  min-height: 0;
  overflow: auto;
  background: #fff;
}

.db-stage {
  min-width: 100%;
  min-height: 100%;
  padding: 0;
}

.db-error {
  display: grid;
  max-width: 620px;
  gap: 10px;
  margin: 12vh auto;
  padding: 0 18px;
  color: #374151;
}

.db-error h2 {
  margin: 0;
  color: #b42318;
  font-size: 18px;
}

.db-error label {
  display: grid;
  gap: 5px;
  color: #6b7280;
  font-size: 12px;
}

.db-error input {
  padding: 7px 10px;
  border: 1px solid #d7dbe0;
  border-radius: 7px;
  font: inherit;
}

.db-error button {
  justify-self: start;
  padding: 7px 14px;
  border: 1px solid #2f806a;
  border-radius: 7px;
  background: #2f806a;
  color: #fff;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.hint {
  margin: 0;
  color: #9ca3af;
  font-size: 11px;
  line-height: 1.6;
}

.page-controls {
  position: fixed;
  z-index: 20;
  bottom: 14px;
  left: 14px;
  display: flex;
  gap: 10px;
  align-items: center;
}

.zoom-controls {
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 3px 8px;
  border: 1px solid #dfe3e8;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.94);
  box-shadow: 0 4px 18px rgba(17, 24, 39, 0.1);
}

.zoom-controls button {
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid #d7dbe0;
  border-radius: 7px;
  background: #fff;
  color: #374151;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.zoom-value {
  min-width: 44px;
  color: #6b7280;
  font-size: 12px;
  text-align: center;
  user-select: none;
}

.db-source {
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: #9ca3af;
  font-size: 11px;
}

/* ---------- 右侧节点面板 ---------- */
.node-panel {
  position: fixed;
  z-index: 70;
  top: 78px;
  right: 18px;
  bottom: 18px;
  display: flex;
  flex-direction: column;
  width: min(460px, 94vw);
  overflow: hidden;
  border: 1px solid #cfdad3;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 18px 60px rgba(23, 48, 34, 0.22);
}

.panel-heading {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 13px 16px;
  border-bottom: 1px solid #dce5df;
}

.panel-heading > div {
  display: grid;
  min-width: 0;
  gap: 3px;
}

.panel-heading span {
  color: #687a70;
  font-size: 11px;
}

.panel-heading strong {
  overflow: hidden;
  color: #183c29;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-heading button {
  flex: none;
  padding: 6px 10px;
  border: 1px solid #c6d3ca;
  border-radius: 7px;
  background: #fff;
  color: #245d43;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.panel-body {
  overflow-y: auto;
  padding: 16px 16px 40px;
  background: #f4f8f6;
}

.panel-hint {
  margin: 0 0 10px;
  color: #6b7280;
  font-size: 12px;
}

.facts {
  display: grid;
  margin: 0 0 12px;
  overflow: hidden;
  border: 1px solid #d7e1da;
  border-radius: 10px;
  background: #fff;
}

.facts div {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  gap: 8px;
  padding: 7px 12px;
  border-top: 1px solid #e3ebe6;
}

.facts div:first-child {
  border-top: 0;
}

.facts dt {
  color: #687a70;
  font-size: 12px;
}

.facts dd {
  margin: 0;
  overflow-wrap: anywhere;
  color: #183c29;
  font-size: 12px;
}

.node-note {
  margin: 0 0 10px;
  padding: 10px 12px;
  border-left: 3px solid #9bc3ae;
  background: #fff;
  color: #34463f;
  font-size: 12px;
  line-height: 1.7;
  white-space: pre-wrap;
}

.node-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0 0 12px;
}

.node-tags i {
  padding: 2px 7px;
  border-radius: 99px;
  background: #e8f3ee;
  color: #2b6b57;
  font-size: 11px;
  font-style: normal;
}

.panel-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
}

.panel-actions button {
  padding: 6px 11px;
  border: 1px solid #6e5aa5;
  border-radius: 7px;
  background: #fff;
  color: #604b98;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.panel-actions button:disabled {
  opacity: 0.55;
  cursor: default;
}

.move-bar {
  display: grid;
  gap: 6px;
  margin-bottom: 12px;
  padding: 9px 11px;
  border: 1px dashed #fdba74;
  border-radius: 9px;
  background: #fff7ed;
  color: #9a3412;
  font-size: 12px;
  line-height: 1.6;
}

.move-bar button {
  justify-self: start;
  padding: 3px 9px;
  border: 1px solid #fdba74;
  border-radius: 6px;
  background: #fff;
  color: #9a3412;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

/* ---------- 编辑表单 ---------- */
.edit-block {
  margin-bottom: 16px;
  padding: 12px;
  border: 1px solid #d7e1da;
  border-radius: 11px;
  background: #fff;
}

.edit-block h3 {
  margin: 14px 0 8px;
  color: #183c29;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.edit-block h3:first-child {
  margin-top: 0;
}

.field {
  display: grid;
  gap: 4px;
  margin-bottom: 9px;
}

.field > span {
  color: #687a70;
  font-size: 11px;
}

.field input[type="text"],
.field input[type="number"],
.field input:not([type]),
.field textarea {
  width: 100%;
  padding: 6px 9px;
  border: 1px solid #cfdad3;
  border-radius: 7px;
  background: #fcfefd;
  color: #183c29;
  font: inherit;
  font-size: 12px;
  box-sizing: border-box;
}

.field textarea {
  resize: vertical;
  line-height: 1.6;
}

.field.inline {
  grid-auto-flow: column;
  justify-content: start;
  gap: 7px;
  align-items: center;
}

.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.syn-block {
  margin-top: 8px;
}

.syn-toggle {
  padding: 5px 10px;
  border: 1px dashed #cfdad3;
  border-radius: 7px;
  background: #fbfdfc;
  color: #245d43;
  font-size: 12px;
  cursor: pointer;
}

.syn-list {
  margin: 8px 0 0;
  padding: 8px 10px 8px 26px;
  max-height: 180px;
  overflow: auto;
  border-radius: 7px;
  background: #f6faf7;
  color: #4b5a52;
  font-size: 12px;
  line-height: 1.7;
}

.edit-block > button {
  margin-top: 6px;
  padding: 7px 12px;
  border: 1px solid #cfdad3;
  border-radius: 7px;
  background: #fff;
  color: #245d43;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.edit-block > button.primary {
  border-color: #2f806a;
  background: #2f806a;
  color: #fff;
}

.edit-block > button.danger {
  border-color: #d92d20;
  background: #fff;
  color: #b42318;
}

.edit-block > button:disabled {
  opacity: 0.55;
  cursor: default;
}

.new-child {
  margin-bottom: 10px;
  padding: 10px;
  border: 1px dashed #cfdad3;
  border-radius: 9px;
  background: #f9fbfa;
}

.paste-toggle {
  width: 100%;
  margin-top: 8px;
  padding: 6px 10px;
  border: 1px dashed #cfdad3;
  border-radius: 7px;
  background: #fff;
  color: #245d43;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.paste-panel {
  margin-top: 8px;
  padding: 9px;
  border: 1px solid #cfdad3;
  border-radius: 8px;
  background: #fff;
}

.paste-preview {
  max-height: 240px;
  margin: 6px 0;
  padding: 6px 8px;
  overflow: auto;
  list-style: none;
  border: 1px solid #e6eeea;
  border-radius: 7px;
  background: #fbfdfc;
  font-size: 11px;
  line-height: 1.7;
}

.paste-preview li {
  display: flex;
  gap: 6px;
  align-items: baseline;
}

.paste-zh {
  color: #183c29;
}

.paste-sci {
  color: #687a70;
  font-style: italic;
}

.paste-preview em {
  color: #8a9a91;
  font-size: 10px;
  font-style: normal;
}

.delete-block {
  margin-top: 14px;
  padding: 10px;
  border: 1px solid #fecaca;
  border-radius: 9px;
  background: #fff5f5;
}

.delete-block p {
  margin: 0 0 8px;
  color: #b42318;
  font-size: 11px;
  line-height: 1.6;
}

/* ---------- 修订 ---------- */
.revision-block {
  padding: 12px;
  border: 1px solid #d7e1da;
  border-radius: 11px;
  background: #fff;
}

.revision-block h3 {
  margin: 0 0 8px;
  color: #183c29;
  font-size: 12px;
}

.revision-block ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.revision-block li {
  display: grid;
  gap: 2px;
  padding-bottom: 7px;
  border-bottom: 1px dashed #e3ebe6;
  color: #374151;
  font-size: 11px;
}

.revision-block li:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

.revision-block small {
  color: #9ca3af;
}

.db-toast {
  position: fixed;
  z-index: 300;
  bottom: 26px;
  left: 50%;
  padding: 9px 18px;
  transform: translateX(-50%);
  border-radius: 999px;
  background: rgba(24, 60, 41, 0.94);
  color: #fff;
  font-size: 12px;
  box-shadow: 0 10px 30px rgba(23, 48, 34, 0.3);
}

@media (max-width: 900px) {
  .tb-search {
    flex: 1 1 100%;
  }

  .node-panel {
    top: 62px;
    right: 0;
    bottom: 0;
    left: 0;
    width: auto;
    border-radius: 0;
  }
}
</style>
