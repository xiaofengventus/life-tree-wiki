<script setup>
import { computed, reactive, ref, watch } from "vue";
import { commitDbTransaction, validateDbTransaction } from "@/services/lifeTreeDb";
import { cleanTaxonName } from "@/utils/lifeTreeTx";
import { TAXONOMY_RANKS } from "../../shared/taxonomyRanks.js";

const props = defineProps({
  open: { type: Boolean, default: false },
  diff: { type: Object, default: null },
  title: { type: String, default: "提交更改到数据库" },
});

const emit = defineEmits(["close", "committed"]);

const rankGroups = computed(() => {
  const groups = new Map();
  TAXONOMY_RANKS.forEach((rank) => {
    const label = rank.group || "其他";
    if (!groups.has(label)) groups.set(label, { label, ranks: [] });
    groups.get(label).ranks.push(rank);
  });
  return [...groups.values()];
});

const state = reactive({
  creates: [],
  updates: [],
  moves: [],
  deletes: [],
});

const validating = ref(false);
const committing = ref(false);
const errorMsg = ref("");
const validationMap = ref(new Map()); // key -> conflict item from /api/tx/validate
const recreatedMap = ref(new Map()); // key -> deletedNodes[] from /api/tx/validate
let clientTxId = "";

function resetFromDiff() {
  const d = props.diff || {};
  clientTxId = `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  errorMsg.value = "";
  validationMap.value = new Map();
  recreatedMap.value = new Map();

  state.creates = (d.creates || []).map((item) => ({
    ...item,
    isBlank: Boolean(item.isBlank),
    isExtinct: Boolean(item.isExtinct),
    zhName: cleanTaxonName(item.zhName).cleaned,
    scientificName: cleanTaxonName(item.scientificName).cleaned,
    rankLabel: item.rankLabel || "unranked",
    resolution: item.resolution || "", // "" | "homonym" | "reuse" | "skip"
    reuseNodeId: item.reuseNodeId || "",
  }));

  state.updates = (d.updates || []).map((item) => ({
    ...item,
    isBlank: Boolean(item.isBlank),
    isExtinct: Boolean(item.isExtinct),
    zhName: cleanTaxonName(item.zhName).cleaned,
    scientificName: cleanTaxonName(item.scientificName).cleaned,
    rankLabel: item.rankLabel || "unranked",
    resolution: item.resolution || "",
  }));

  state.moves = (d.moves || []).map((m) => ({ ...m }));
  state.deletes = (d.deletes || []).map((del) => ({ ...del, canceled: false }));
}

function buildValidatePayload() {
  return {
    creates: state.creates
      .filter((c) => c.resolution !== "skip")
      .map((c) => ({
        tempId: c.tempId,
        parentRef: c.parentRef,
        isBlank: c.isBlank,
        zhName: cleanTaxonName(c.zhName).cleaned,
        scientificName: cleanTaxonName(c.scientificName).cleaned,
        customTitle: c.customTitle || "",
      })),
    updates: state.updates
      .filter((u) => u.resolution !== "skip")
      .map((u) => ({
        nodeId: u.nodeId,
        isBlank: u.isBlank,
        node: u.node,
        entity: {
          ...(u.entity || {}),
          zhName: cleanTaxonName(u.zhName).cleaned,
          scientificName: cleanTaxonName(u.scientificName).cleaned,
          rankLabel: u.rankLabel || "unranked",
          isExtinct: Boolean(u.isExtinct),
        },
      })),
    deletes: state.deletes.filter((d) => !d.canceled).map((d) => d.nodeId),
  };
}

async function runValidation() {
  validating.value = true;
  errorMsg.value = "";
  try {
    const res = await validateDbTransaction(buildValidatePayload());
    const map = new Map();
    (res.conflicts || []).forEach((c) => {
      map.set(c.key, c);
    });
    validationMap.value = map;
    const recMap = new Map();
    (res.recreatedMatches || []).forEach((item) => {
      recMap.set(item.key, item.deletedNodes || []);
    });
    recreatedMap.value = recMap;
  } catch (err) {
    errorMsg.value = err.message || "预检失败";
  } finally {
    validating.value = false;
  }
}

watch(
  () => [props.open, props.diff],
  ([isOpen]) => {
    if (!isOpen) return;
    resetFromDiff();
    void runValidation();
  },
  { immediate: true },
);

function onNameInput(row) {
  const zh = cleanTaxonName(row.zhName);
  const sci = cleanTaxonName(row.scientificName);
  if (zh.hadExtinct || sci.hadExtinct) {
    row.isExtinct = true;
  }
  row.zhName = zh.cleaned;
  row.scientificName = sci.cleaned;
  if (row.zhName || row.scientificName) row.isBlank = false;
  // 改名后清掉旧的重名决议，提醒重新校验
  if (row.resolution === "homonym" || row.resolution === "reuse") {
    row.resolution = "";
    row.reuseNodeId = "";
  }
}

function toggleBlank(row) {
  if (row.isBlank) {
    row.zhName = "";
    row.scientificName = "";
    row.customTitle = "";
    row.isExtinct = false;
    row.resolution = "";
  }
}

const activeCreates = computed(() => state.creates.filter((c) => c.resolution !== "skip"));
const activeUpdates = computed(() => state.updates.filter((u) => u.resolution !== "skip"));
const activeDeletes = computed(() => state.deletes.filter((d) => !d.canceled));

const missingScientificKeys = computed(() => {
  const bad = new Set();
  for (const c of activeCreates.value) {
    if (!c.isBlank && !cleanTaxonName(c.scientificName).cleaned) bad.add(c.tempId);
  }
  for (const u of activeUpdates.value) {
    if (!u.isBlank && !cleanTaxonName(u.scientificName).cleaned) bad.add(u.nodeId);
  }
  return bad;
});

function conflictFor(key) {
  return validationMap.value.get(key) || null;
}

const unresolvedConflictCount = computed(() => {
  let count = 0;
  for (const c of activeCreates.value) {
    const conflict = conflictFor(c.tempId);
    if (conflict && !["homonym", "reuse", "skip"].includes(c.resolution)) {
      count += 1;
    }
  }
  for (const u of activeUpdates.value) {
    const conflict = conflictFor(u.nodeId);
    if (conflict && !["homonym", "skip"].includes(u.resolution)) {
      count += 1;
    }
  }
  return count;
});

const totalActiveOps = computed(
  () =>
    activeCreates.value.length +
    activeUpdates.value.length +
    state.moves.length +
    activeDeletes.value.length,
);

const canCommit = computed(
  () =>
    !validating.value &&
    !committing.value &&
    totalActiveOps.value > 0 &&
    missingScientificKeys.value.size === 0 &&
    unresolvedConflictCount.value === 0,
);

async function submitCommit() {
  if (!canCommit.value) return;
  committing.value = true;
  errorMsg.value = "";
  try {
    // 提交前先再跑一次最新预检，避免用户改完表格没点「重新检测」直接提交
    const check = await validateDbTransaction(buildValidatePayload());
    const latestMap = new Map();
    (check.conflicts || []).forEach((c) => latestMap.set(c.key, c));
    validationMap.value = latestMap;

    const stillMissing =
      (check.missingScientific || []).length > 0 || missingScientificKeys.value.size > 0;
    if (stillMissing || unresolvedConflictCount.value > 0) {
      errorMsg.value = "检测到新的学名缺失或重复冲突，请在表中确认后再提交";
      return;
    }

    const skipIds = new Set(
      state.creates.filter((c) => c.resolution === "skip").map((c) => c.tempId),
    );

    const payload = {
      clientTxId,
      comment: "生命树工作台批量提交",
      creates: activeCreates.value
        .filter((c) => !skipIds.has(c.parentRef))
        .map((c) => ({
          tempId: c.tempId,
          parentRef: c.parentRef,
          sortOrder: c.sortOrder,
          isBlank: c.isBlank,
          zhName: cleanTaxonName(c.zhName).cleaned,
          scientificName: cleanTaxonName(c.scientificName).cleaned,
          rankLabel: c.rankLabel || "unranked",
          isExtinct: Boolean(c.isExtinct),
          customTitle: c.customTitle || "",
          author: c.author || "",
          aliases: c.aliases || [],
          maStart: c.maStart ?? null,
          maEnd: c.maEnd ?? null,
          epochStart: c.epochStart || "",
          epochEnd: c.epochEnd || "",
          environment: c.environment || "",
          diet: c.diet || "",
          summary: c.summary || "",
          note: c.note || "",
          tags: c.tags || [],
          edgeLabel: c.edgeLabel || "",
          resolution: c.resolution || "create",
          reuseNodeId: c.reuseNodeId || "",
        })),
      updates: activeUpdates.value.map((u) => {
        const zh = cleanTaxonName(u.zhName).cleaned;
        const sci = cleanTaxonName(u.scientificName).cleaned;
        return {
          nodeId: u.nodeId,
          isBlank: u.isBlank,
          resolution: u.resolution || "update",
          node: u.node || {},
          entity: u.isBlank
            ? {}
            : {
                ...(u.entity || {}),
                zhName: zh,
                scientificName: sci,
                rankLabel: u.rankLabel || "unranked",
                isExtinct: Boolean(u.isExtinct),
              },
        };
      }),
      moves: state.moves.filter((m) => !skipIds.has(m.targetRef)),
      deletes: activeDeletes.value.map((d) => d.nodeId),
    };

    const result = await commitDbTransaction(payload);
    emit("committed", result);
  } catch (err) {
    errorMsg.value = err.message || "提交失败";
  } finally {
    committing.value = false;
  }
}

function chooseReuse(row, match) {
  row.resolution = "reuse";
  row.reuseNodeId = match.nodeId;
}

function directDeletedMatchFor(key) {
  const list = recreatedMap.value.get(key) || [];
  return list.find((d) => state.deletes.some((del) => del.nodeId === d.nodeId && !del.canceled)) || null;
}

function inheritDeletedNode(row, deletedNode) {
  const delRow = state.deletes.find((d) => d.nodeId === deletedNode.nodeId);
  if (delRow) delRow.canceled = true;
  row.resolution = "reuse";
  row.reuseNodeId = deletedNode.nodeId;
  void runValidation();
}

function cancelInheritDeletedNode(row) {
  const delRow = state.deletes.find((d) => d.nodeId === row.reuseNodeId);
  if (delRow) delRow.canceled = false;
  row.resolution = "";
  row.reuseNodeId = "";
  void runValidation();
}
</script>

<template>
  <div v-if="open" class="tx-mask" role="dialog" aria-modal="true" :aria-label="title">
    <div class="tx-dialog">
      <header class="tx-head">
        <div>
          <h3>{{ title }}</h3>
          <p class="tx-sub">
            新增 {{ activeCreates.length }} · 修改 {{ activeUpdates.length }} · 移动
            {{ state.moves.length }} · 删除 {{ activeDeletes.length }}
          </p>
        </div>
        <button type="button" class="tx-close" :disabled="committing" @click="emit('close')">
          ×
        </button>
      </header>

      <div class="tx-banner">
        <span>规则：非空白节点必须拆分出<b>拉丁学名</b>，且拉丁名若与库中已有物种重复需明确是否为<b>异物同名</b>；无文字的<b>空白节点</b>允许直接作为无名演化支提交。</span>
        <button type="button" class="tx-recheck" :disabled="validating || committing" @click="runValidation">
          {{ validating ? "检测中…" : "重新检测学名" }}
        </button>
      </div>

      <div class="tx-body">
        <section v-if="state.creates.length || state.updates.length" class="tx-section">
          <h4>命名拆分与查重校对（{{ state.creates.length + state.updates.length }}）</h4>
          <div class="tx-table-wrap">
            <table class="tx-table">
              <thead>
                <tr>
                  <th>动作</th>
                  <th>原始文本</th>
                  <th>空白支</th>
                  <th>†</th>
                  <th>中文名</th>
                  <th>拉丁学名（必填）</th>
                  <th>阶元</th>
                  <th>查重与状态</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in [...state.creates.map((c) => ({ ...c, _kind: 'create', _key: c.tempId, _ref: c })), ...state.updates.map((u) => ({ ...u, _kind: 'update', _key: u.nodeId, _ref: u }))]"
                  :key="row._key"
                  :class="{
                    'is-skipped': row._ref.resolution === 'skip',
                    'is-error': missingScientificKeys.has(row._key),
                    'is-warn': Boolean(conflictFor(row._key)),
                  }"
                >
                  <td>
                    <span class="badge" :class="row._kind">
                      {{ row._kind === "create" ? "新增" : "改名" }}
                    </span>
                  </td>
                  <td class="col-raw" :title="row.rawText">{{ row.rawText || "（空）" }}</td>
                  <td class="col-center">
                    <input
                      v-model="row._ref.isBlank"
                      type="checkbox"
                      @change="toggleBlank(row._ref)"
                    />
                  </td>
                  <td class="col-center">
                    <input
                      v-model="row._ref.isExtinct"
                      type="checkbox"
                      :disabled="row._ref.isBlank"
                    />
                  </td>
                  <td>
                    <input
                      v-model="row._ref.zhName"
                      type="text"
                      :disabled="row._ref.isBlank || row._ref.resolution === 'skip'"
                      placeholder="中文名（不含†）"
                      @input="onNameInput(row._ref)"
                    />
                  </td>
                  <td>
                    <input
                      v-model="row._ref.scientificName"
                      type="text"
                      :disabled="row._ref.isBlank || row._ref.resolution === 'skip'"
                      placeholder="如 Osteichthyes"
                      @input="onNameInput(row._ref)"
                    />
                  </td>
                  <td>
                    <select
                      v-model="row._ref.rankLabel"
                      :disabled="row._ref.isBlank || row._ref.resolution === 'skip'"
                    >
                      <option value="unranked">未标</option>
                      <optgroup v-for="g in rankGroups" :key="g.label" :label="g.label">
                        <option v-for="r in g.ranks" :key="r.key" :value="r.key">
                          {{ r.zh }}
                        </option>
                      </optgroup>
                    </select>
                  </td>
                  <td class="col-status">
                    <template v-if="row._ref.resolution === 'skip'">
                      <span class="st-muted">已跳过</span>
                      <button type="button" class="mini-btn" @click="row._ref.resolution = ''">
                        恢复
                      </button>
                    </template>
                    <template v-else-if="row._ref.isBlank">
                      <span class="st-ok">空白演化支（允许）</span>
                    </template>
                    <template v-else-if="missingScientificKeys.has(row._key)">
                      <span class="st-err">缺少拉丁学名</span>
                    </template>
                    <template v-else-if="conflictFor(row._key)">
                      <div class="conflict-box">
                        <strong class="st-warn">拉丁名重复，请确认：</strong>
                        <p v-if="conflictFor(row._key).batchSiblings.length" class="conflict-line">
                          • 本次待提交内还有 {{ conflictFor(row._key).batchSiblings.length }} 个同名
                        </p>
                        <p
                          v-for="m in conflictFor(row._key).dbMatches"
                          :key="m.entityUid"
                          class="conflict-line"
                        >
                          • 库中已有：<b>{{ m.zhName || "无中文名" }} {{ m.scientificName }}</b>
                          <small v-if="m.breadcrumb">（{{ m.breadcrumb }}）</small>
                        </p>
                        <div class="conflict-actions">
                          <label>
                            <input
                              type="radio"
                              :name="`res-${row._key}`"
                              value="homonym"
                              v-model="row._ref.resolution"
                            />
                            确认为异物同名（新建 UID 并标同名）
                          </label>
                          <label
                            v-if="row._kind === 'create' && conflictFor(row._key).dbMatches.length === 1 && conflictFor(row._key).dbMatches[0].nodeId"
                          >
                            <input
                              type="radio"
                              :name="`res-${row._key}`"
                              value="reuse"
                              :checked="row._ref.resolution === 'reuse'"
                              @change="chooseReuse(row._ref, conflictFor(row._key).dbMatches[0])"
                            />
                            是同一物种（把原节点移到此处）
                          </label>
                          <label>
                            <input
                              type="radio"
                              :name="`res-${row._key}`"
                              value="skip"
                              v-model="row._ref.resolution"
                            />
                            暂不提交此节点
                          </label>
                        </div>
                      </div>
                    </template>
                    <template v-else-if="row._ref.resolution === 'reuse'">
                      <span class="st-ok">将迁移保留原节点（{{ row._ref.reuseNodeId }}）</span>
                      <button
                        v-if="(recreatedMap.get(row._key) || []).some((d) => d.nodeId === row._ref.reuseNodeId)"
                        type="button"
                        class="mini-btn"
                        @click="cancelInheritDeletedNode(row._ref)"
                      >
                        改回删旧建新
                      </button>
                    </template>
                    <template v-else>
                      <span class="st-ok">通过</span>
                      <div v-if="directDeletedMatchFor(row._key)" class="recreate-hint">
                        <span>本轮删除了同名节点</span>
                        <button
                          type="button"
                          class="mini-btn"
                          @click="inheritDeletedNode(row._ref, directDeletedMatchFor(row._key))"
                        >
                          改为迁移原节点（保留 UID）
                        </button>
                      </div>
                    </template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section v-if="state.moves.length" class="tx-section">
          <h4>移动 / 调整顺序（{{ state.moves.length }}）</h4>
          <ul class="tx-simple-list">
            <li v-for="m in state.moves" :key="m.nodeId">
              <span>{{ m.label }}</span>
              <small>→ {{ m.position }} {{ m.targetRef }}</small>
            </li>
          </ul>
        </section>

        <section v-if="state.deletes.length" class="tx-section">
          <h4>删除节点（{{ activeDeletes.length }}/{{ state.deletes.length }}，删前自动备份子树）</h4>
          <ul class="tx-simple-list">
            <li v-for="d in state.deletes" :key="d.nodeId" :class="{ canceled: d.canceled }">
              <span>{{ d.label }}（{{ d.nodeId }}）</span>
              <button type="button" class="mini-btn" @click="d.canceled = !d.canceled">
                {{ d.canceled ? "恢复删除" : "取消删除" }}
              </button>
            </li>
          </ul>
        </section>
      </div>

      <p v-if="errorMsg" class="tx-error">{{ errorMsg }}</p>

      <footer class="tx-foot">
        <div class="tx-checks">
          <span v-if="missingScientificKeys.size" class="st-err">
            还有 {{ missingScientificKeys.size }} 个非空节点缺少拉丁学名
          </span>
          <span v-else-if="unresolvedConflictCount" class="st-warn">
            还有 {{ unresolvedConflictCount }} 个重名冲突未裁决是否为异物同名
          </span>
          <span v-else-if="totalActiveOps === 0" class="st-muted">没有需要提交的修改</span>
          <span v-else class="st-ok">预检通过，将在单个事务内原子落库</span>
        </div>
        <div class="tx-btns">
          <button type="button" :disabled="committing" @click="emit('close')">取消</button>
          <button type="button" class="primary" :disabled="!canCommit" @click="submitCommit">
            {{ committing ? "提交中…" : `确认提交（${totalActiveOps} 项）` }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.tx-mask {
  position: fixed;
  inset: 0;
  z-index: 400;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(16, 32, 23, 0.45);
}

.tx-dialog {
  width: min(1140px, 100%);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 24px 60px rgba(15, 36, 25, 0.28);
  overflow: hidden;
  color: #24352d;
}

.tx-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid #e4ece7;
}

.tx-head h3 {
  margin: 0;
  font-size: 16px;
}

.tx-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: #6b8074;
}

.tx-close {
  border: 0;
  background: transparent;
  font-size: 22px;
  color: #7b8f83;
  cursor: pointer;
}

.tx-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 18px;
  background: #f3f8f5;
  border-bottom: 1px solid #e4ece7;
  font-size: 12px;
  color: #365244;
}

.tx-recheck {
  flex: none;
  padding: 5px 10px;
  border: 1px solid #bfd2c6;
  border-radius: 7px;
  background: #fff;
  color: #245d43;
  font-size: 12px;
  cursor: pointer;
}

.tx-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.tx-section h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: #24352d;
}

.tx-table-wrap {
  overflow: auto;
  border: 1px solid #e2eae5;
  border-radius: 10px;
}

.tx-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}

.tx-table th,
.tx-table td {
  padding: 7px 8px;
  border-bottom: 1px solid #edf2ef;
  text-align: left;
  vertical-align: top;
}

.tx-table th {
  background: #f7faf8;
  color: #5b7164;
  font-weight: 600;
  white-space: nowrap;
}

.tx-table td input[type="text"],
.tx-table td select {
  width: 100%;
  min-width: 110px;
  box-sizing: border-box;
  padding: 4px 6px;
  border: 1px solid #d5e2da;
  border-radius: 6px;
  font-size: 12px;
}

.tx-table tr.is-error {
  background: #fff6f5;
}

.tx-table tr.is-warn {
  background: #fffdf2;
}

.tx-table tr.is-skipped {
  opacity: 0.52;
}

.col-raw {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #4a5d53;
}

.col-center {
  text-align: center !important;
}

.col-status {
  min-width: 240px;
}

.badge {
  display: inline-block;
  padding: 2px 6px;
  border-radius: 5px;
  font-size: 11px;
}

.badge.create {
  background: #e7f6ee;
  color: #1f6b47;
}

.badge.update {
  background: #eef3ff;
  color: #2c52a0;
}

.conflict-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.conflict-line {
  margin: 0;
  font-size: 11px;
  color: #524317;
}

.conflict-line small {
  color: #7b6b3e;
}

.conflict-actions {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 3px;
}

.conflict-actions label {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: #2d4a3c;
  cursor: pointer;
}

.tx-simple-list {
  margin: 0;
  padding: 8px 12px;
  list-style: none;
  border: 1px solid #e2eae5;
  border-radius: 9px;
  display: grid;
  gap: 6px;
  font-size: 12px;
}

.tx-simple-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tx-simple-list li.canceled span {
  text-decoration: line-through;
  color: #9aa8a0;
}

.mini-btn {
  padding: 2px 8px;
  border: 1px solid #d5e2da;
  border-radius: 6px;
  background: #fff;
  font-size: 11px;
  cursor: pointer;
}

.recreate-hint {
  margin-top: 4px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #365f7a;
}

.tx-error {
  margin: 0 18px 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fdf1ef;
  color: #b3423a;
  font-size: 12px;
}

.tx-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-top: 1px solid #e4ece7;
  background: #fafcfb;
}

.tx-checks {
  font-size: 12px;
}

.tx-btns {
  display: flex;
  gap: 8px;
}

.tx-btns button {
  padding: 7px 14px;
  border: 1px solid #d5e2da;
  border-radius: 8px;
  background: #fff;
  color: #2d4a3c;
  font-size: 13px;
  cursor: pointer;
}

.tx-btns button.primary {
  background: #2f7a55;
  border-color: #2f7a55;
  color: #fff;
}

.tx-btns button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.st-ok {
  color: #21704b;
}

.st-warn {
  color: #9c6514;
}

.st-err {
  color: #b42318;
  font-weight: 600;
}

.st-muted {
  color: #7b8f83;
}
</style>
