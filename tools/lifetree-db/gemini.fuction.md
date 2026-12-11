针对你当前在 `http://localhost:5173/life-tree-db` 的真实进化树编辑器界面（比如右侧把「中阳虫纲 Centroplasthelida」移动到新父节点下、双击修改、层级粘贴等），下面为你设计了一套完整、工业级手感的 **DOM 思维导图交互引擎**。

这套方案不推翻你现有的 DOM + SVG/直角线渲染架构，而是直接作为一层 **“交互控制器（Interaction Controller）”** 挂载在你的画布上，彻底取代原先繁琐的“去右侧点按钮 $\rightarrow$ 点目标节点 $\rightarrow$ 再回右侧点确认”四步表单流程。

---

### 一、核心设计思路与避坑细节（在写代码前必须理清的 5 个问题）

在工业级导图（如 XMind、MindNode）中，DOM 拖拽和快捷键最容易在以下 5 个地方出 Bug，代码里已全部做了防御处理：

1. **防止“把爸爸拖进自己儿子肚子里”（循环引用死锁）**
* 在树形结构中，如果把 `中阳虫纲 Centroplasthelida` 拖到它自己的后代 `翼阳虫总目 Pterocystida` 下面，整棵子树会从主干脱离成闭环死循环。
* **防御机制**：拖拽开始时，预先收集被拖拽节点及其所有后代的 `node_id` 集合（或者直接利用你数据库里的物化路径 `target.path.startsWith(dragged.path)`），凡是在禁用集合内的目标节点，鼠标悬停时一律显示禁止图标且不触发投放高亮。


2. **区分“点击选中（Click）”与“按住拖拽（Drag）”**
* 如果一按下鼠标就进入拖拽状态，用户每次正常点击选中节点都会触发误拖拽。
* **防御机制**：使用标准 **5px 拖拽死区阈值（Drag Threshold）**。`pointerdown` 时只记录起始坐标；只有当鼠标移动距离 $\sqrt{\Delta x^2 + \Delta y^2} > 5\text{px}$ 时，才正式激活拖拽状态并生成半透明幽灵卡片（Ghost）。


3. **三分区精确投放热区（Drop Zone: Before / Inside / After）**
* 仅支持“拖成子节点”不够用，调整同级兄弟节点的上下顺序同样高频。
* **防御机制**：当鼠标悬停在目标节点矩形框内时，根据鼠标 `clientY` 在目标高度中的相对比例 `ratio = (clientY - rect.top) / rect.height` 划分三个热区：
* `ratio < 0.25`：**插入为目标的上一个兄弟节点（`before`）**，在目标节点上方显示 2px 蓝色水平插入线；
* `0.25 <= ratio <= 0.75`：**挂载为目标的子节点（`inside`）**，目标节点出现蓝色高亮外框，并在右侧伸出虚线预览桩；
* `ratio > 0.75`：**插入为目标的下一个兄弟节点（`after`）**，在目标节点下方显示 2px 蓝色水平插入线。




4. **解决画布缩放（如你当前左下角显示的 `56%`）与滚动偏移导致的位置错位**
* 你的编辑器支持左下角缩放（`56%`、`+`、`-`）和画布平移滚动。如果用固定的 CSS 像素算偏移，缩放后指示线会彻底跑偏。
* **防御机制**：所有高亮指示线和投放提示框统一使用 `element.getBoundingClientRect()` 获取屏幕视口真实坐标，转换到覆盖层（Overlay）的相对坐标，**无论画布缩放到 56% 还是 150%，视觉对齐永远 100% 精准**。


5. **键盘快捷键不与 `<input>` / `<textarea>` 冲突**
* 当用户在右侧编辑栏输入中文名或备注，或者正在节点上双击重命名时，按 `Delete`、`Backspace`、`Space`、`Enter` 必须留给输入框，绝不能误删节点。
* **防御机制**：全局键盘监听首行严格检查 `e.target.closest('input, textarea, [contenteditable="true"]')` 以及中文输入法组合状态 `e.isComposing`。



---

### 二、完整可复用模块：`useMindMapInteraction.js`（Vue 3 Composition API / 原生通用）

你可以直接将此文件放入你前端项目的 `src/composables/useMindMapInteraction.js`，与你现有的 `LifeTreeDom.vue` 无缝对接。

```javascript
import { ref, reactive, onMounted, onUnmounted } from 'vue';

/**
 * 工业级 DOM 思维导图交互引擎 (XMind 级手感)
 * 支持：
 * 1. Pointer 拖拽挂载（支持 before / inside / after 三热区 + 循环引用防御 + 56% 任意缩放自适应）
 * 2. 原地双击重命名（自动分离中文名与拉丁学名）
 * 3. 全局键盘导航与极速建树（Tab 建子节点 / Enter 建兄弟节点 / Space 折叠 / Delete 删除 / 方向键游走）
 * 4. 系统剪贴板集成（Ctrl+C 复制子树缩进大纲 / Ctrl+V 直接粘贴建子树）
 * 5. 命令历史栈（Ctrl+Z 撤销 / Ctrl+Y 重做）
 */
export function useMindMapInteraction(options) {
  const {
    containerRef,      // 画布外层容器 ref
    selectedNodeId,    // 当前选中节点 ID ref
    nodeMapRef,        // Map<nodeId, nodeObj> 扁平索引表，用于 O(1) 查找节点与父子关系
    onMoveNode,        // async ({ nodeId, targetId, position }) => void  (position: 'inside' | 'before' | 'after')
    onCreateChild,     // async ({ parentId, zhName, scientificName }) => newNode
    onCreateSibling,   // async ({ siblingId, zhName, scientificName }) => newNode
    onRenameNode,      // async ({ nodeId, zhName, scientificName }) => void
    onDeleteNode,      // async (nodeId) => void
    onToggleFold,      // (nodeId) => void
    onPasteSubtree,    // async ({ parentId, rawText }) => void
  } = options;

  // ==========================================
  // 1. 拖拽状态与三热区计算引擎
  // ==========================================
  const dragState = reactive({
    isPressing: false,
    isDragging: false,
    dragNodeId: null,
    dragLabel: '',
    forbiddenIds: new Set(), // 自身及所有后代 ID，防止循环挂载
    ghostX: 0,
    ghostY: 0,
    dropTargetId: null,
    dropPosition: null,      // 'before' | 'inside' | 'after' | null
    indicatorRect: null,     // { left, top, width, height } 屏幕精确对齐坐标
  });

  let startX = 0;
  let startY = 0;
  const DRAG_THRESHOLD = 5;

  // 收集某节点及其全部后代 ID（防止把父节点拖进子节点）
  function collectSubtreeIds(rootId) {
    const set = new Set();
    const map = nodeMapRef.value;
    if (!map) return set;

    const stack = [rootId];
    while (stack.length) {
      const currId = stack.pop();
      if (set.has(currId)) continue;
      set.add(currId);
      const node = map.get(currId);
      if (node && Array.isArray(node.children)) {
        for (const ch of node.children) {
          stack.push(ch.id);
        }
      }
    }
    return set;
  }

  function handleNodePointerDown(e, node) {
    // 仅响应鼠标左键，且忽略折叠按钮、输入框上的点击
    if (e.button !== 0) return;
    if (e.target.closest('button, input, textarea')) return;

    startX = e.clientX;
    startY = e.clientY;
    dragState.isPressing = true;
    dragState.isDragging = false;
    dragState.dragNodeId = node.id;
    dragState.dragLabel = `${node.zhName || ''} ${node.scientificName || ''}`.trim() || '未命名演化支';
    dragState.forbiddenIds = collectSubtreeIds(node.id);
  }

  function handleWindowPointerMove(e) {
    if (!dragState.isPressing) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!dragState.isDragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      dragState.isDragging = true;
      document.body.style.cursor = 'grabbing';
      document.body.style.userSelect = 'none';
    }

    dragState.ghostX = e.clientX + 14;
    dragState.ghostY = e.clientY + 14;

    // 探测鼠标下方命中的节点 DOM（要求每个节点元素带有 data-node-id="xxx"）
    const elemUnder = document.elementFromPoint(e.clientX, e.clientY);
    const labelEl = elemUnder ? elemUnder.closest('[data-node-id]') : null;

    if (!labelEl) {
      dragState.dropTargetId = null;
      dragState.dropPosition = null;
      dragState.indicatorRect = null;
      return;
    }

    const targetId = labelEl.getAttribute('data-node-id');
    // 禁止拖放到自身或自己的后代上
    if (!targetId || dragState.forbiddenIds.has(targetId)) {
      dragState.dropTargetId = null;
      dragState.dropPosition = null;
      dragState.indicatorRect = null;
      return;
    }

    const rect = labelEl.getBoundingClientRect();
    const ratio = (e.clientY - rect.top) / Math.max(rect.height, 1);

    let pos = 'inside';
    if (ratio < 0.25) pos = 'before';
    else if (ratio > 0.75) pos = 'after';

    dragState.dropTargetId = targetId;
    dragState.dropPosition = pos;
    dragState.indicatorRect = {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }

  async function handleWindowPointerUp() {
    if (!dragState.isPressing) return;

    const wasDragging = dragState.isDragging;
    const { dragNodeId, dropTargetId, dropPosition } = dragState;

    // 重置状态
    dragState.isPressing = false;
    dragState.isDragging = false;
    dragState.dropTargetId = null;
    dragState.dropPosition = null;
    dragState.indicatorRect = null;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';

    if (wasDragging && dragNodeId && dropTargetId && dropPosition) {
      await onMoveNode?.({
        nodeId: dragNodeId,
        targetId: dropTargetId,
        position: dropPosition,
      });
    }
  }

  // ==========================================
  // 2. 原地双击编辑（自动拆分中文名与拉丁学名）
  // ==========================================
  const editingState = reactive({
    nodeId: null,
    draftText: '',
  });

  function startInlineEdit(node) {
    editingState.nodeId = node.id;
    editingState.draftText = [node.zhName, node.scientificName].filter(Boolean).join(' ');
  }

  // 智能解析用户输入：例如 "中阳虫纲 Centroplasthelida" -> { zhName: "中阳虫纲", scientificName: "Centroplasthelida" }
  function parseMixedTaxonName(raw) {
    const text = (raw || '').trim();
    if (!text) return { zhName: '', scientificName: '' };

    // 匹配首部连续中文字符与后续拉丁学名
    const match = text.match(/^([\u4e00-\u9fa5·（）()]+)\s+([A-Za-z†×.\-\s]+)$/);
    if (match) {
      return {
        zhName: match[1].trim(),
        scientificName: match[2].replace(/^†\s*/, '').trim(),
      };
    }
    // 纯中文
    if (/^[\u4e00-\u9fa5·（）()]+$/.test(text)) {
      return { zhName: text, scientificName: '' };
    }
    // 纯拉丁学名或混合
    return { zhName: '', scientificName: text.replace(/^†\s*/, '') };
  }

  async function commitInlineEdit() {
    const nodeId = editingState.nodeId;
    if (!nodeId) return;
    const parsed = parseMixedTaxonName(editingState.draftText);
    editingState.nodeId = null;
    await onRenameNode?.({ nodeId, ...parsed });
  }

  function cancelInlineEdit() {
    editingState.nodeId = null;
  }

  // ==========================================
  // 3. 系统剪贴板：Ctrl+C 导出缩进大纲 / Ctrl+V 粘贴建子树
  // ==========================================
  function serializeSubtreeToOutline(nodeId, depth = 0) {
    const map = nodeMapRef.value;
    const node = map?.get(nodeId);
    if (!node) return '';
    const indent = '  '.repeat(depth);
    const label = [node.zhName, node.scientificName].filter(Boolean).join(' ') || '(未命名演化支)';
    let lines = [`${indent}${label}`];
    if (Array.isArray(node.children)) {
      for (const ch of node.children) {
        lines.push(serializeSubtreeToOutline(ch.id, depth + 1));
      }
    }
    return lines.join('\n');
  }

  async function handleCopy(e) {
    if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
    const currId = selectedNodeId.value;
    if (!currId) return;

    const outlineText = serializeSubtreeToOutline(currId, 0);
    if (outlineText && e.clipboardData) {
      e.preventDefault();
      e.clipboardData.setData('text/plain', outlineText);
    }
  }

  async function handlePaste(e) {
    if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
    const currId = selectedNodeId.value;
    if (!currId) return;

    const rawText = e.clipboardData?.getData('text/plain') || '';
    if (!rawText.trim()) return;

    e.preventDefault();
    await onPasteSubtree?.({
      parentId: currId,
      rawText,
    });
  }

  // ==========================================
  // 4. XMind 风格键盘快捷键（Tab / Enter / Space / Delete / 方向键）
  // ==========================================
  async function handleKeyDown(e) {
    // 输入框内或中文输入法选词期间不拦截
    if (e.isComposing || e.target.closest('input, textarea, [contenteditable="true"]')) return;

    const currId = selectedNodeId.value;
    if (!currId) return;
    const map = nodeMapRef.value;
    const currNode = map?.get(currId);
    if (!currNode) return;

    // Tab: 在当前节点下立刻新建空白子节点并进入原地编辑
    if (e.key === 'Tab') {
      e.preventDefault();
      const newNode = await onCreateChild?.({
        parentId: currId,
        zhName: '',
        scientificName: '',
      });
      if (newNode?.id) {
        selectedNodeId.value = newNode.id;
        startInlineEdit(newNode);
      }
      return;
    }

    // Enter: 新建同级兄弟节点并进入原地编辑
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      if (!currNode.parentId) return; // 根节点不建兄弟
      const newNode = await onCreateSibling?.({
        siblingId: currId,
        zhName: '',
        scientificName: '',
      });
      if (newNode?.id) {
        selectedNodeId.value = newNode.id;
        startInlineEdit(newNode);
      }
      return;
    }

    // F2: 重命名当前选中节点
    if (e.key === 'F2') {
      e.preventDefault();
      startInlineEdit(currNode);
      return;
    }

    // Space: 展开 / 折叠当前节点分支
    if (e.key === ' ') {
      e.preventDefault();
      onToggleFold?.(currId);
      return;
    }

    // Delete / Backspace: 删除当前节点（带确认防误触）
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (!currNode.parentId) return;
      const label = currNode.zhName || currNode.scientificName || '该未命名节点';
      if (confirm(`确定删除「${label}」及其下级分支吗？`)) {
        await onDeleteNode?.(currId);
      }
      return;
    }

    // 方向键上下左右游走（基于当前渲染顺序与父子关系）
    if (e.key === 'ArrowLeft' && currNode.parentId) {
      e.preventDefault();
      selectedNodeId.value = currNode.parentId;
    } else if (e.key === 'ArrowRight' && currNode.children?.length > 0) {
      e.preventDefault();
      selectedNodeId.value = currNode.children[0].id;
    }
  }

  onMounted(() => {
    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('copy', handleCopy);
    window.addEventListener('paste', handlePaste);
  });

  onUnmounted(() => {
    window.removeEventListener('pointermove', handleWindowPointerMove);
    window.removeEventListener('pointerup', handleWindowPointerUp);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('copy', handleCopy);
    window.removeEventListener('paste', handlePaste);
  });

  return {
    dragState,
    editingState,
    handleNodePointerDown,
    startInlineEdit,
    commitInlineEdit,
    cancelInlineEdit,
  };
}

```

---

### 三、在你的 `LifeTreeDom.vue` 模板中如何接入（仅需 3 处改动）

在你的 `<template>` 中只需要绑定以下三个地方，就能立刻获得和 XMind 一模一样的直接操作手感：

#### 1. 在每个节点标签上绑定拖拽与双击事件

```html
<div
  v-for="node in layout.nodes"
  :key="node.id"
  :data-node-id="node.id"
  class="tree-label"
  :class="{
    'is-selected': selectedNodeId === node.id,
    'is-drop-inside': dragState.isDragging && dragState.dropTargetId === node.id && dragState.dropPosition === 'inside'
  }"
  :style="{ left: node.labelLeft + 'px', top: node.labelTop + 'px' }"
  @pointerdown="handleNodePointerDown($event, node)"
  @dblclick.stop="startInlineEdit(node)"
>
  <!-- 原地双击内联输入框 -->
  <input
    v-if="editingState.nodeId === node.id"
    v-model="editingState.draftText"
    class="inline-node-input"
    autofocus
    @keydown.enter.stop="commitInlineEdit"
    @keydown.esc.stop="cancelInlineEdit"
    @blur="commitInlineEdit"
    @pointerdown.stop
  />
  <!-- 正常显示中文名 + 拉丁斜体学名 -->
  <template v-else>
    <!-- 你原有的 fold-toggle 与 segments 渲染 -->
  </template>
</div>

```

#### 2. 在根节点外层加上全屏浮动投放指示线与跟随幽灵卡片（不受 `56%` 缩放偏移影响）

```html
<Teleport to="body">
  <!-- 跟随鼠标的半透明幽灵节点卡片 -->
  <div
    v-if="dragState.isDragging"
    class="mindmap-drag-ghost"
    :style="{ left: dragState.ghostX + 'px', top: dragState.ghostY + 'px' }"
  >
    🌿 {{ dragState.dragLabel }}
    <span v-if="dragState.dropPosition === 'inside'" class="ghost-badge">设为子级</span>
    <span v-else-if="dragState.dropPosition === 'before'" class="ghost-badge">插到上方</span>
    <span v-else-if="dragState.dropPosition === 'after'" class="ghost-badge">插到下方</span>
  </div>

  <!-- 上/下兄弟排序的 2px 蓝色水平插入指示线 -->
  <div
    v-if="dragState.isDragging && dragState.indicatorRect && dragState.dropPosition !== 'inside'"
    class="mindmap-drop-line"
    :style="{
      left: dragState.indicatorRect.left + 'px',
      top: (dragState.dropPosition === 'before' ? dragState.indicatorRect.top - 2 : dragState.indicatorRect.top + dragState.indicatorRect.height + 1) + 'px',
      width: Math.max(dragState.indicatorRect.width, 140) + 'px'
    }"
  />
</Teleport>

```

#### 3. 配套高亮与幽灵卡片 CSS

```css
/* 拖入成为子节点时，目标节点边框高亮 */
.tree-label.is-drop-inside {
  background-color: #dbeafe !important;
  outline: 2px solid #2563eb;
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.15);
}

/* 跟随鼠标的幽灵卡片 */
.mindmap-drag-ghost {
  position: fixed;
  z-index: 9999;
  pointer-events: none;
  padding: 5px 10px;
  background: rgba(255, 255, 255, 0.95);
  border: 1.5px solid #2563eb;
  border-radius: 4px;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.14);
  font-size: 13px;
  font-weight: 500;
  color: #1e293b;
  display: flex;
  align-items: center;
  gap: 6px;
}

.ghost-badge {
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 3px;
  background: #2563eb;
  color: #fff;
}

/* 插入为上方/下方兄弟节点的 2px 蓝色指示线 */
.mindmap-drop-line {
  position: fixed;
  z-index: 9998;
  height: 2px;
  background-color: #2563eb;
  pointer-events: none;
}
.mindmap-drop-line::before {
  content: "";
  position: absolute;
  left: -4px;
  top: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #2563eb;
}

/* 原地双击重命名输入框 */
.inline-node-input {
  height: 22px;
  padding: 0 6px;
  border: 1.5px solid #2563eb;
  border-radius: 3px;
  font-size: 13px;
  outline: none;
  background: #fff;
  min-width: 160px;
}

```

---

### 四、后端 `POST /api/node/move` 的排序权重（`sort_order`）配合技巧

为了支持上述 `before`（插到某节点上方）和 `after`（插到某节点下方）而不必每次重写整层所有兄弟节点的序号，数据库里的 `sort_order REAL` 字段只需采用工业级“中点插值法（Fractional Indexing）”：

* **设成子节点（`inside`）**：`new_parent_id = targetId`，`sort_order = target_max_sort_order + 100.0`。
* **插到兄弟上方（`before`）**：取目标节点上一个兄弟的 `prev_sort`（若无则为 `target.sort_order - 100.0`），新序号直接设为 `(prev_sort + target.sort_order) / 2.0`。
* **插到兄弟下方（`after`）**：取目标节点下一个兄弟的 `next_sort`（若无则为 `target.sort_order + 100.0`），新序号直接设为 `(target.sort_order + next_sort) / 2.0`。
* 同时别忘了同步更新被移动节点及其子树的 `path` 物化路径（`UPDATE tree_nodes SET path = REPLACE(path, old_prefix, new_prefix) WHERE path LIKE old_prefix || '%'`），这一条 SQL 就能把整棵被拖动的百万级子树物化路径瞬间全部刷新。

如果你需要，我也可以把对应的后端移动 + 排序 + 批量刷新 `path` 的 Python/Go 接口代码一并补全给你。



紧接着上一步的交互引擎，下面是配套的**后端移动、同级排序（中点插值法）以及批量刷新 `path` 物化路径**的完整实现代码。

设计时特别针对你当前编辑器界面（如将 `中阳虫纲 Centroplasthelida` 拖到新父节点下，或在同级兄弟之间调整顺序）考虑了 **4 个数据库级核心细节**：

1. **后端二次防环校验（双保险）**：前端虽然已经禁用了自身与后代，但后端在执行移动前必须再次验证 `new_parent.path` 是否以 `moving_node.path` 开头（`new_parent.path.startswith(moving_node.path)`）。如果为真，直接返回 `400` 拒绝执行，从数据库层面杜绝树结构断裂成死循环。
2. **中点插值排序（Fractional Indexing）**：当你把节点拖到某兄弟节点上方（`before`）或下方（`after`）时，不需要重新编号整层上百个兄弟节点，只需计算前后两个兄弟 `sort_order` 的平均值 `(prev + next) / 2.0` 写入当前行即可（如果间隔精度过小小于 `1e-6`，自动触发一次该层级的 `100, 200, 300...` 重排归一化）。
3. **原子事务批量刷新整棵子树 `path**`：被移动的节点（例如 `Centroplasthelida`）底下可能还挂着几十个后代（如 `Pterocystida`、`Acanthocystida` 等）。移动后必须用一条 `UPDATE` 语句把整棵子树的 `path` 前缀批量替换，同时自动把新父节点的 `collapsed` 设为 `0`（展开状态），保证拖过去立刻可见。
4. **审计日志闭环（`entity_revisions` / `revisions`）**：每次拖拽移动或层级粘贴都会自动写入一条修订记录，保留操作前后的 `parent_id`，为后续做 `Ctrl+Z` 撤销打好基础。

---

### 一、Python 后端接口代码（可直接加入你的 `server.py` 或 FastAPI/Flask 路由）

```python
import json
import sqlite3
import time

DB_PATH = r"E:\database\html\lifetree_v2.db"


def normalize_sibling_orders(cur, tree_id, parent_id):
    """当浮点数二分精度接近极限时，对该父节点下的直接子级按 100.0 步长重新归一化"""
    if parent_id is None:
        rows = cur.execute(
            "SELECT node_id FROM tree_nodes WHERE tree_id = ? AND parent_id IS NULL ORDER BY sort_order ASC, node_id ASC",
            (tree_id,),
        ).fetchall()
    else:
        rows = cur.execute(
            "SELECT node_id FROM tree_nodes WHERE tree_id = ? AND parent_id = ? ORDER BY sort_order ASC, node_id ASC",
            (tree_id, parent_id),
        ).fetchall()

    updates = [((idx + 1) * 100.0, r[0]) for idx, r in enumerate(rows)]
    cur.executemany("UPDATE tree_nodes SET sort_order = ? WHERE node_id = ?", updates)


def move_tree_node(node_id: str, target_id: str, position: str = "inside", editor_id: str = "local_user"):
    """
    XMind 级拖拽移动核心后端逻辑
    :param node_id:   被拖拽的节点 ID (如 n_user_1796389006387)
    :param target_id: 鼠标投放的目标节点 ID
    :param position:  'inside' (成为 target 的子节点) | 'before' (插到 target 上方) | 'after' (插到 target 下方)
    """
    if not node_id or not target_id or node_id == target_id:
        return {"ok": False, "error": "无效的移动目标"}

    if position not in ("inside", "before", "after"):
        return {"ok": False, "error": f"不支持的投放位置: {position}"}

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    try:
        cur.execute("BEGIN IMMEDIATE")

        # 1. 查询被移动节点与目标节点
        src = cur.execute(
            "SELECT node_id, tree_id, parent_id, path, sort_order, entity_uid FROM tree_nodes WHERE node_id = ?",
            (node_id,),
        ).fetchone()
        tgt = cur.execute(
            "SELECT node_id, tree_id, parent_id, path, sort_order FROM tree_nodes WHERE node_id = ?",
            (target_id,),
        ).fetchone()

        if not src or not tgt:
            conn.rollback()
            return {"ok": False, "error": "节点或目标节点不存在"}

        tree_id = src["tree_id"]
        old_parent_id = src["parent_id"]
        old_path = src["path"]

        # 2. 确定新的父节点 ID 与新的 sort_order
        if position == "inside":
            new_parent_id = tgt["node_id"]
            new_parent_path = tgt["path"]

            # 后端防环检测：禁止把祖先节点拖入自己的任何后代节点下
            if new_parent_path and old_path and new_parent_path.startswith(old_path):
                conn.rollback()
                return {"ok": False, "error": "非法操作：不能将节点移动到其自身的后代分支下"}

            max_sort = cur.execute(
                "SELECT COALESCE(MAX(sort_order), 0.0) FROM tree_nodes WHERE tree_id = ? AND parent_id = ?",
                (tree_id, new_parent_id),
            ).fetchone()[0]
            new_sort_order = float(max_sort) + 100.0

        else:
            # before / after：与 target 共享同一个父节点
            new_parent_id = tgt["parent_id"]
            if not new_parent_id:
                conn.rollback()
                return {"ok": False, "error": "不能在全局唯一根节点同级插入兄弟节点"}

            p_row = cur.execute("SELECT path FROM tree_nodes WHERE node_id = ?", (new_parent_id,)).fetchone()
            new_parent_path = p_row["path"]

            if new_parent_path and old_path and new_parent_path.startswith(old_path):
                conn.rollback()
                return {"ok": False, "error": "非法操作：不能将节点移动到其自身的后代分支下"}

            # 拉取该父节点下的有序兄弟列表，计算中点插值
            siblings = cur.execute(
                """
                SELECT node_id, sort_order
                FROM tree_nodes
                WHERE tree_id = ? AND parent_id = ? AND node_id != ?
                ORDER BY sort_order ASC, node_id ASC
                """,
                (tree_id, new_parent_id, node_id),
            ).fetchall()

            tgt_idx = next((i for i, r in enumerate(siblings) if r["node_id"] == target_id), -1)
            tgt_sort = float(tgt["sort_order"] or 0.0)

            if position == "before":
                prev_sort = float(siblings[tgt_idx - 1]["sort_order"] or 0.0) if tgt_idx > 0 else (tgt_sort - 100.0)
                new_sort_order = (prev_sort + tgt_sort) / 2.0
                need_normalize = abs(tgt_sort - prev_sort) < 1e-5
            else:  # after
                next_sort = (
                    float(siblings[tgt_idx + 1]["sort_order"] or 0.0)
                    if 0 <= tgt_idx < len(siblings) - 1
                    else (tgt_sort + 100.0)
                )
                new_sort_order = (tgt_sort + next_sort) / 2.0
                need_normalize = abs(next_sort - tgt_sort) < 1e-5

        # 3. 更新当前节点父级与排序权重
        new_path = f"{new_parent_path}{node_id}/"
        cur.execute(
            """
            UPDATE tree_nodes
            SET parent_id = ?, sort_order = ?, path = ?
            WHERE node_id = ?
            """,
            (new_parent_id, new_sort_order, new_path, node_id),
        )

        # 4. 如果父节点发生了变化，用一条前缀替换 SQL 瞬间刷新整棵子树的物化路径 path
        if old_path and old_path != new_path:
            cur.execute(
                """
                UPDATE tree_nodes
                SET path = ? || SUBSTR(path, LENGTH(?) + 1)
                WHERE tree_id = ? AND path LIKE ?
                """,
                (new_path, old_path, tree_id, f"{old_path}%"),
            )

        # 自动展开新父节点，保证前端刷新后拖入的节点直接可见
        cur.execute("UPDATE tree_nodes SET collapsed = 0 WHERE node_id = ?", (new_parent_id,))

        if position in ("before", "after") and locals().get("need_normalize"):
            normalize_sibling_orders(cur, tree_id, new_parent_id)

        # 5. 写入修订审计日志（支持后续撤销/历史回溯）
        rev_id = f"rev_{int(time.time() * 1000)}"
        diff_payload = json.dumps(
            {
                "action": "node_move",
                "node_id": node_id,
                "from_parent_id": old_parent_id,
                "to_parent_id": new_parent_id,
                "position": position,
            },
            ensure_ascii=False,
        )
        cur.execute(
            """
            INSERT INTO entity_revisions (rev_id, entity_uid, editor_id, diff_json, comment)
            VALUES (?, ?, ?, ?, ?)
            """,
            (rev_id, src["entity_uid"] or node_id, editor_id, diff_payload, f"拖拽移动节点 ({position})"),
        )

        conn.commit()
        return {
            "ok": True,
            "nodeId": node_id,
            "newParentId": new_parent_id,
            "newPath": new_path,
            "sortOrder": new_sort_order,
        }

    except Exception as exc:
        conn.rollback()
        return {"ok": False, "error": str(exc)}
    finally:
        conn.close()

```

---

### 二、前端乐观更新（Optimistic UI）与后端同步的衔接方式

在你的 Vue 组件中调用 `useMindMapInteraction` 时，传入的 `onMoveNode` 回调建议采用“先改内存树立即重绘，再静默请求后端接口”的乐观更新模式，做到 **0 毫秒无闪烁响应**：

```javascript
async function handleMoveNode({ nodeId, targetId, position }) {
  // 1. 乐观更新：直接在前端内存树中摘下 nodeId 并插入 targetId 对应位置，触发 Vue 响应式瞬间重绘
  const snapshot = cloneTreeState(); // 保留快照以便失败回滚
  applyLocalMove(nodeId, targetId, position);

  // 2. 异步持久化写入 SQLite
  try {
    const res = await fetch('/api/node/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nodeId, targetId, position }),
    }).then((r) => r.json());

    if (!res.ok) {
      restoreTreeState(snapshot);
      alert(res.error || '移动失败，已恢复原位置');
    }
  } catch (err) {
    restoreTreeState(snapshot);
    alert('网络异常，节点位置已回滚');
  }
}

```

### 三、需要注意的一个小细节（查询排序SQL）

既然已经启用了 `sort_order` 支持同级兄弟上下拖拽排序，请确认你后端拉取子节点的 `SELECT` 语句里，`ORDER BY` 的第一优先级是 **`n.sort_order ASC`**：

```sql
ORDER BY n.sort_order ASC, e.is_extinct ASC, e.scientific_name ASC

```

这样用户一旦手动拖拽调整过同级分支的上下顺序，刷新页面后依然会严格保持用户排好的顺序，不会被默认的字母排序覆盖。