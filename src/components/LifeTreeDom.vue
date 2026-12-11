<script setup>
/**
 * LifeTreeDom - 维基百科分类树风格的生命树渲染器。
 * 文字、树枝均为真实 DOM 元素（区别于 SVG 画布方案）；
 * 点击带关联内容的节点名，向父级发出 content-links 事件，
 * 由页面挂载的 NodeContentReader（文章卡片阅读器）承接。
 */
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from "vue";
import { computeLifeTreeLayout } from "@/utils/lifeTreeLayout";

const props = defineProps({
  document: { type: Object, required: true },
  layoutOverride: { type: Object, default: null },
  selectable: { type: Boolean, default: false },
  // 需要定位高亮的节点 uid（如从搜索结果跳转进来）
  highlightNodeId: { type: String, default: "" },
  // 已收起的节点 uid 集合（Set 或数组），由页面持有
  collapsedIds: { type: Object, default: null },
  // 编辑模式下开启指针拖拽
  draggable: { type: Boolean, default: false },
  // 当前选中节点，用于选中态样式
  selectedNodeId: { type: String, default: "" },
});

const emit = defineEmits([
  "content-links",
  "toggle-collapse",
  "preview-image",
  "node-select",
  "node-drop",
]);

const layout = computed(() =>
  props.layoutOverride || computeLifeTreeLayout(props.document?.root, {
    collapsed: props.collapsedIds,
  }),
);
const brokenImages = ref(new Set());
const rootEl = ref(null);
const highlightedId = ref("");
let highlightTimer = 0;

watch(
  () => props.highlightNodeId,
  async (nodeId) => {
    window.clearTimeout(highlightTimer);
    highlightedId.value = "";
    if (!nodeId) return;
    await nextTick();
    const target = rootEl.value?.querySelector(`[data-node-id="${nodeId}"]`);
    if (!target) return;
    highlightedId.value = nodeId;
    target.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    highlightTimer = window.setTimeout(() => {
      highlightedId.value = "";
    }, 5000);
  },
  { immediate: true },
);

onBeforeUnmount(() => window.clearTimeout(highlightTimer));

function branchStyle(branch) {
  if (branch.dir === "h") {
    return {
      left: `${branch.x}px`,
      top: `${branch.y - 0.75}px`,
      width: `${branch.length}px`,
      backgroundColor: branch.color || undefined,
      height: "1.5px",
    };
  }
  return {
    left: `${branch.x - 0.75}px`,
    top: `${branch.y}px`,
    width: "1.5px",
    height: `${branch.length}px`,
    backgroundColor: branch.color || undefined,
  };
}

function labelStyle(node) {
  return {
    left: `${node.labelLeft}px`,
    top: `${node.labelTop}px`,
  };
}

function imageStyle(node) {
  const box = node.imageBox;
  if (!box) return {};
  return {
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
  };
}

function nodeTitle(node) {
  return node.segments.map((segment) => segment.text).join(" ");
}

function toggleCollapse(node) {
  if (!node.hasChildren) return;
  emit("toggle-collapse", node.id);
}

function openImagePreview(node) {
  if (!node.imageUrl) return;
  emit("preview-image", { url: node.imageUrl, title: nodeTitle(node) });
}

function firstLinkUrl(node) {
  const link = node.contentLinks[0];
  if (!link) return "";
  return link.url || "";
}

function handleNodeClick(node) {
  if (!node.contentLinks.length) return;
  emit("content-links", {
    nodeTitle: node.segments.map((segment) => segment.text).join(" "),
    links: node.contentLinks,
  });
}

// ---------- 指针拖拽交互层 ----------
// 只做“改父子 / 调同级顺序”，不改布局算法；拖拽期间布局冻结，仅移动覆盖层。
const DRAG_THRESHOLD = 5;
const dragState = reactive({
  dragging: false,
  nodeId: "",
  label: "",
  ghostX: 0,
  ghostY: 0,
  targetId: "",
  position: "",
  rect: null,
});
let pressNode = null;
let pressX = 0;
let pressY = 0;
let suppressClick = false;

// 蓝色插入占位条：松手后会插到这里（对齐 simple-mind-map 的观感）
const dropPillStyle = computed(() => {
  const rect = dragState.rect;
  if (!rect) return {};
  if (dragState.position === "inside") {
    return {
      left: `${rect.left + rect.width + 10}px`,
      top: `${rect.top + rect.height / 2 - 4}px`,
      width: "54px",
    };
  }
  const top = dragState.position === "before" ? rect.top - 7 : rect.top + rect.height + 7;
  return {
    left: `${rect.left + 6}px`,
    top: `${top}px`,
    width: `${Math.min(Math.max(rect.width * 0.55, 44), 88)}px`,
  };
});

const dropBadge = computed(() => {
  if (dragState.position === "inside") return "设为子级";
  if (dragState.position === "before") return "插到上方";
  if (dragState.position === "after") return "插到下方";
  return "";
});

function labelText(node) {
  return node.segments.map((segment) => segment.text).join(" ") || "（空白节点）";
}

function resetDropTarget() {
  dragState.targetId = "";
  dragState.position = "";
  dragState.rect = null;
}

// 指针落在空白处时，按几何距离吸附到最近的节点（xmind 的手感来源之一）
function nearestNodeAt(clientX, clientY) {
  const root = rootEl.value;
  if (!root) return null;
  const box = root.getBoundingClientRect();
  const factor = box.width / Math.max(layout.value.width, 1);
  let best = null;
  for (const node of layout.value.nodes) {
    const top = box.top + node.labelTop * factor;
    const height = 18 * factor;
    const distance = Math.abs(clientY - (top + height / 2));
    if (!best || distance < best.distance) {
      best = {
        id: node.id,
        distance,
        rect: {
          left: box.left + node.labelLeft * factor,
          top,
          width: (node.labelWidth || 80) * factor,
          height,
        },
      };
    }
  }
  return best && best.rect ? best : null;
}

function scrollParentOf(element) {
  let node = element?.parentElement;
  while (node) {
    const style = window.getComputedStyle(node);
    if (/(auto|scroll)/.test(`${style.overflowY}${style.overflow}`)) return node;
    node = node.parentElement;
  }
  return null;
}

function autoScroll(clientY) {
  const scroller = scrollParentOf(rootEl.value);
  if (!scroller || scroller.scrollHeight <= scroller.clientHeight) return;
  const rect = scroller.getBoundingClientRect();
  const margin = 56;
  if (clientY < rect.top + margin) scroller.scrollTop -= 18;
  else if (clientY > rect.bottom - margin) scroller.scrollTop += 18;
}

function onLabelPointerDown(event, node) {
  if (!props.draggable || event.button !== 0) return;
  if (event.target.closest("button, a, input, textarea")) return;
  pressNode = node;
  pressX = event.clientX;
  pressY = event.clientY;
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
}

function onPointerMove(event) {
  if (!pressNode) return;
  if (!dragState.dragging) {
    if (Math.hypot(event.clientX - pressX, event.clientY - pressY) < DRAG_THRESHOLD) return;
    dragState.dragging = true;
    dragState.nodeId = pressNode.id;
    dragState.label = labelText(pressNode);
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";
  }
  event.preventDefault();
  autoScroll(event.clientY);
  dragState.ghostX = event.clientX + 12;
  dragState.ghostY = event.clientY + 12;

  let targetId = "";
  let rect = null;
  const under = document.elementFromPoint(event.clientX, event.clientY);
  const element = under ? under.closest("[data-node-id]") : null;
  if (element) {
    targetId = element.getAttribute("data-node-id") || "";
    rect = element.getBoundingClientRect();
  } else {
    const nearest = nearestNodeAt(event.clientX, event.clientY);
    if (nearest) {
      targetId = nearest.id;
      rect = nearest.rect;
    }
  }

  if (!targetId || targetId === pressNode.id || !rect) {
    resetDropTarget();
    return;
  }

  // 热区：横向拖到节点右侧一律「设为子级」，否则纵向 30/40/30 三分
  const toRight = event.clientX > rect.left + rect.width;
  const ratio = (event.clientY - rect.top) / Math.max(rect.height, 1);
  dragState.targetId = targetId;
  dragState.position = toRight
    ? "inside"
    : ratio < 0.3
      ? "before"
      : ratio > 0.7
        ? "after"
        : "inside";
  dragState.rect = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function onPointerUp() {
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("pointerup", onPointerUp);
  window.removeEventListener("pointercancel", onPointerUp);

  const wasDragging = dragState.dragging;
  const payload =
    wasDragging && dragState.targetId
      ? {
          nodeId: dragState.nodeId,
          targetId: dragState.targetId,
          position: dragState.position,
        }
      : null;

  dragState.dragging = false;
  dragState.nodeId = "";
  dragState.label = "";
  resetDropTarget();
  document.body.style.cursor = "";
  document.body.style.userSelect = "";
  pressNode = null;

  if (wasDragging) suppressClick = true;
  if (payload) emit("node-drop", payload);
}

function onLabelClick(node) {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  if (!props.selectable) return;
  emit("node-select", node.id);
}

onBeforeUnmount(() => {
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("pointerup", onPointerUp);
  window.removeEventListener("pointercancel", onPointerUp);
});

function markImageBroken(node) {
  brokenImages.value = new Set([...brokenImages.value, node.id]);
}
</script>

<template>
  <div
    ref="rootEl"
    class="life-tree-canvas"
    :style="{ width: `${layout.width}px`, height: `${layout.height}px` }"
  >
    <div
      v-for="branch in layout.branches"
      :key="branch.id"
      class="tree-branch"
      :class="branch.dir === 'h' ? 'is-horizontal' : 'is-vertical'"
      :style="branchStyle(branch)"
      aria-hidden="true"
    ></div>

    <template v-for="node in layout.nodes" :key="node.id">
      <span
        v-if="
          node.segments.length ||
          node.age ||
          node.citationNumbers.length ||
          node.hasChildren ||
          (props.selectable && node.isBlank)
        "
        class="tree-label"
        :class="{
          'is-root': node.isRoot,
          'is-blank': node.isBlank && !node.segments.length,
          'is-highlight': node.id === highlightedId,
          'is-selected': props.selectedNodeId === node.id,
          'is-dragging': dragState.dragging && dragState.nodeId === node.id,
          'is-drop-inside':
            dragState.dragging &&
            dragState.targetId === node.id &&
            dragState.position === 'inside',
        }"
        :data-node-id="node.id"
        @pointerdown="onLabelPointerDown($event, node)"
        @click="onLabelClick(node)"
        :style="labelStyle(node)"
      >
        <button
          v-if="node.hasChildren"
          type="button"
          class="fold-toggle"
          :class="{ 'is-collapsed': node.collapsed }"
          :aria-expanded="!node.collapsed"
          :aria-label="node.collapsed ? '展开分支' : '收起分支'"
          :title="node.collapsed ? '展开分支' : '收起分支'"
          @click.stop.prevent="toggleCollapse(node)"
        ></button>
        <span
          v-if="node.isBlank && !node.segments.length"
          class="blank-hitbox"
          :title="props.selectable ? '空白演化支（点击选中）' : ''"
        ></span>
        <a
          v-if="node.contentLinks.length && firstLinkUrl(node)"
          :href="firstLinkUrl(node)"
          class="label-link"
          @click.prevent="handleNodeClick(node)"
        ><span
            v-for="(segment, index) in node.segments"
            :key="index"
            :class="segment.latin ? 'latin' : 'chinese'"
          >{{ segment.text }}</span
          ></a>
        <span v-else class="label-plain"
        ><span
            v-for="(segment, index) in node.segments"
            :key="index"
            :class="segment.latin ? 'latin' : 'chinese'"
          >{{ segment.text }}</span
        ></span>
        <sup v-if="node.citationNumbers.length" class="citation">
          [{{ node.citationNumbers.join(",") }}]
        </sup>
        <small v-if="node.age" class="age">{{ node.age }}</small>
        <small v-if="node.isHomonym" class="homonym-badge" title="与其他物种同名"
          >同名异物</small
        >
        <span v-if="node.collapsed && node.hiddenCount" class="hidden-count"
          >+{{ node.hiddenCount }}</span
        >
      </span>

      <img
        v-if="node.hasImage && node.imageBox && !brokenImages.has(node.id)"
        class="tree-thumb"
        :src="node.imageUrl"
        :alt="nodeTitle(node)"
        :style="imageStyle(node)"
        loading="lazy"
        @click="openImagePreview(node)"
        @error="markImageBroken(node)"
      />
    </template>
  </div>

  <Teleport to="body">
    <div
      v-if="dragState.dragging"
      class="mindmap-ghost"
      :style="{ left: `${dragState.ghostX}px`, top: `${dragState.ghostY}px` }"
    >
      <span class="ghost-label">{{ dragState.label }}</span>
      <em v-if="dropBadge" class="ghost-badge">{{ dropBadge }}</em>
    </div>

    <div
      v-if="dragState.dragging && dragState.rect && dragState.position"
      class="mindmap-drop-pill"
      :style="dropPillStyle"
    />
  </Teleport>
</template>

<style scoped>
.life-tree-canvas {
  position: relative;
  flex: none;
}

/* 树枝：真实 DOM 矩形 */
.tree-branch {
  position: absolute;
  background: #555;
}

.tree-branch.is-horizontal {
  height: 1.5px;
}

.tree-branch.is-vertical {
  width: 1.5px;
}

/* 节点文字：真实 DOM，可选中 */
.tree-label {
  position: absolute;
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
  color: #1f2328;
}

.tree-label.is-root {
  font-size: 16px;
  font-weight: 700;
}

.tree-label.is-highlight {
  z-index: 2;
  padding: 0 6px;
  border-radius: 5px;
  outline: 2px solid #f0a30a;
  background: #fff3c4;
  box-shadow: 0 0 0 6px rgba(240, 163, 10, 0.18);
  transition: box-shadow 0.6s ease;
}

.label-plain,
.label-link {
  color: inherit;
  text-decoration: none;
}

.label-link {
  color: #0645ad;
  cursor: pointer;
}

.label-link:hover {
  color: #0b0080;
  text-decoration: underline;
}

.label-link .chinese,
.label-plain .chinese {
  font-style: normal;
}

.latin {
  font-family: Georgia, "Times New Roman", serif;
  font-style: italic;
}

.citation {
  margin-left: 2px;
  color: #1683d8;
  font-size: 10px;
  font-weight: 700;
}

.age {
  margin-left: 7px;
  color: #8a919c;
  font-size: 11px;
}

.homonym-badge {
  margin-left: 6px;
  padding: 0 5px;
  border-radius: 6px;
  background: #fdf1e6;
  color: #b26a2c;
  font-size: 10px;
  line-height: 15px;
  white-space: nowrap;
}

/* 缩略图：白底相框 + 等比完整显示（与编辑器里的观感一致） */
.tree-thumb {
  position: absolute;
  box-sizing: border-box;
  padding: 3px;
  border: 1px solid #ced3d9;
  border-radius: 4px;
  background: #fff;
  object-fit: contain;
  cursor: zoom-in;
}

.tree-thumb:hover {
  border-color: #9aa3ad;
}

/* 收起 / 展开三角：默认朝下，收起后朝右 */
.fold-toggle {
  display: inline-grid;
  width: 14px;
  height: 14px;
  margin-right: 2px;
  padding: 0;
  place-items: center;
  border: 0;
  background: transparent;
  color: #7b838c;
  cursor: pointer;
  vertical-align: -1px;
}

.fold-toggle::before {
  content: "";
  width: 0;
  height: 0;
  border-left: 4px solid currentColor;
  border-top: 4px solid transparent;
  border-bottom: 4px solid transparent;
  transition: transform 0.15s ease;
}

.fold-toggle:not(.is-collapsed)::before {
  transform: rotate(90deg);
}

.fold-toggle:hover,
.fold-toggle:focus-visible {
  color: #1f2328;
}

/* 收起后提示这一支藏了多少后代 */
.hidden-count {
  margin-left: 4px;
  padding: 0 4px;
  border-radius: 999px;
  background: #eef1f4;
  color: #6b7280;
  font-size: 10px;
  vertical-align: 1px;
}

/* ---------- 拖拽交互层（覆盖层，不影响布局） ---------- */
.tree-label.is-selected {
  border-radius: 4px;
  outline: 2px solid #245d43;
  outline-offset: 1px;
}

.tree-label.is-blank {
  display: inline-flex;
  align-items: center;
  min-width: 24px;
  min-height: 20px;
}

.blank-hitbox {
  display: inline-block;
  width: 22px;
  height: 16px;
  border-radius: 4px;
  border: 1px dashed transparent;
  cursor: pointer;
}

.tree-label.is-blank:hover .blank-hitbox,
.tree-label.is-blank.is-selected .blank-hitbox {
  border-color: #9dbdab;
  background: rgba(47, 122, 85, 0.06);
}

.tree-label.is-dragging {
  opacity: 0.45;
}

.tree-label.is-drop-inside {
  border-radius: 4px;
  background: #e6f4ec;
  outline: 2px dashed #2f7a58;
  outline-offset: 1px;
}

.mindmap-ghost {
  position: fixed;
  z-index: 9999;
  display: flex;
  align-items: center;
  gap: 6px;
  max-width: 340px;
  padding: 5px 10px;
  border: 1.5px solid #245d43;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 8px 20px rgba(15, 40, 28, 0.18);
  color: #183c29;
  font-size: 12px;
  pointer-events: none;
}

.ghost-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ghost-badge {
  padding: 1px 5px;
  border-radius: 3px;
  background: #245d43;
  color: #fff;
  font-size: 10px;
  font-style: normal;
  white-space: nowrap;
}

.mindmap-drop-pill {
  position: fixed;
  z-index: 9998;
  height: 8px;
  border-radius: 999px;
  background: #7cc4f2;
  box-shadow: 0 0 0 1px rgba(124, 196, 242, 0.45);
  pointer-events: none;
}
</style>
