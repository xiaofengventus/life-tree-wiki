<script setup>
/**
 * LifeTreeNodePanel - 节点编辑面板，DOM 页（LifeTreeBackbone）与 SVG 画布共用一份。
 *
 * - canvasMode=false（DOM 页）：直接调 /api/node/update 写回数据库；
 * - canvasMode=true（SVG 虚拟机画布）：把修改暂存到画布虚拟机中，最终由提交总表统一检验与落库。
 */
import { computed, reactive, ref, watch } from "vue";
import { fetchDbNodeNames, updateDbNode } from "@/services/lifeTreeDb";
import { cleanTaxonName, computeDisplayLabel } from "@/utils/lifeTreeTx";
import { TAXONOMY_RANKS } from "../../shared/taxonomyRanks.js";

const props = defineProps({
  node: { type: Object, default: null },
  busy: { type: Boolean, default: false },
  draft: { type: Boolean, default: false },
  canvasMode: { type: Boolean, default: false },
  editable: { type: Boolean, default: true },
  heading: { type: String, default: "" },
});

const emit = defineEmits(["saved", "close"]);

const rankOptions = TAXONOMY_RANKS.map((rank) => rank.key);
const rankGroups = computed(() => {
  const groups = new Map();
  TAXONOMY_RANKS.forEach((rank) => {
    const label = rank.group || "其他";
    if (!groups.has(label)) groups.set(label, { label, ranks: [] });
    groups.get(label).ranks.push(rank);
  });
  return [...groups.values()];
});
const saving = ref(false);
const errorText = ref("");
const synonyms = ref([]);
const synonymOpen = ref(false);

const disabled = computed(() => props.busy || saving.value);
const headingLabel = computed(
  () => props.heading || (props.editable ? "节点编辑" : "节点信息"),
);
const nodeTitleText = computed(() => {
  if (!props.node) return "—";
  if (props.node.isBlank) return "（空白演化支）";
  return props.node.label || props.node.scientificName || props.node.zhName || "（空白演化支）";
});

const form = reactive({
  zhName: "",
  scientificName: "",
  rankLabel: "unranked",
  aliases: "",
  author: "",
  isExtinct: false,
  maStart: "",
  maEnd: "",
  epochStart: "",
  epochEnd: "",
  environment: "",
  diet: "",
  summary: "",
  note: "",
  tags: "",
  edgeLabel: "",
  customTitle: "",
  allowHomonym: false,
});

function fill(node) {
  const zh = cleanTaxonName(node?.zhName);
  const sci = cleanTaxonName(node?.scientificName);
  form.zhName = zh.cleaned;
  form.scientificName = sci.cleaned;
  form.rankLabel = node?.rankLabel || "unranked";
  form.aliases = (node?.aliases || []).join(", ");
  form.author = node?.author || "";
  form.isExtinct = Boolean(node?.isExtinct) || zh.hadExtinct || sci.hadExtinct;
  form.maStart = node?.maStart ?? "";
  form.maEnd = node?.maEnd ?? "";
  form.epochStart = node?.epochStart || "";
  form.epochEnd = node?.epochEnd || "";
  form.environment = node?.environment || "";
  form.diet = node?.diet || "";
  form.summary = node?.summary || "";
  form.note = node?.note || "";
  form.tags = (node?.tags || []).join(", ");
  form.edgeLabel = node?.edgeLabel || "";
  form.customTitle = node?.customTitle || "";
  form.allowHomonym = false;
  synonyms.value = [];
  synonymOpen.value = false;
  errorText.value = "";
}

watch(() => props.node, fill, { immediate: true });

const rankKnown = computed(
  () => form.rankLabel === "unranked" || rankOptions.includes(form.rankLabel),
);

function splitList(value) {
  return String(value || "")
    .split(/[,，;；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function numberOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function sanitizedNames() {
  const zh = cleanTaxonName(form.zhName);
  const sci = cleanTaxonName(form.scientificName);
  if (zh.hadExtinct || sci.hadExtinct) {
    form.zhName = zh.cleaned;
    form.scientificName = sci.cleaned;
    form.isExtinct = true;
  }
  return {
    zhName: zh.cleaned,
    scientificName: sci.cleaned,
    isExtinct: Boolean(form.isExtinct) || zh.hadExtinct || sci.hadExtinct,
  };
}

/** 虚拟机 / 草稿节点用的完整字段快照。 */
function buildFullPayload() {
  const { zhName, scientificName, isExtinct } = sanitizedNames();
  const customTitle = form.customTitle.trim();
  const isBlank = !zhName && !scientificName && !customTitle;
  return {
    isBlank,
    scientificName,
    zhName,
    rankLabel: form.rankLabel.trim() || "unranked",
    aliases: splitList(form.aliases),
    author: form.author.trim(),
    isExtinct,
    maStart: numberOrNull(form.maStart),
    maEnd: numberOrNull(form.maEnd),
    epochStart: form.epochStart.trim(),
    epochEnd: form.epochEnd.trim(),
    environment: form.environment.trim(),
    diet: form.diet.trim(),
    summary: form.summary,
    customTitle,
    note: form.note,
    edgeLabel: form.edgeLabel.trim(),
    tags: splitList(form.tags),
    allowHomonym: Boolean(form.allowHomonym),
  };
}

function buildNodePatch(node) {
  const patch = {};
  if (form.customTitle.trim() !== (node.customTitle || "")) patch.customTitle = form.customTitle;
  if (form.note.trim() !== (node.note || "")) patch.note = form.note;
  if (form.edgeLabel.trim() !== (node.edgeLabel || "")) patch.edgeLabel = form.edgeLabel;
  const originalTags = (node.tags || []).join(", ");
  if (form.tags.trim() !== originalTags) {
    patch.tags = form.tags
      .split(/[,，]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return patch;
}

function buildEntityPatch(node, names) {
  const patch = {};
  const putString = (key, value, original) => {
    if (String(value || "").trim() !== String(original || "")) patch[key] = value;
  };
  putString("scientificName", names.scientificName, node.scientificName);
  putString("zhName", names.zhName, node.zhName);
  const aliasList = splitList(form.aliases);
  if (JSON.stringify(aliasList) !== JSON.stringify(node.aliases || [])) {
    patch.aliases = aliasList;
  }
  putString("rankLabel", form.rankLabel, node.rankLabel);
  putString("author", form.author, node.author);
  putString("environment", form.environment, node.environment);
  putString("diet", form.diet, node.diet);
  putString("summary", form.summary, node.summary);
  putString("epochStart", form.epochStart, node.epochStart);
  putString("epochEnd", form.epochEnd, node.epochEnd);
  if (Boolean(names.isExtinct) !== Boolean(node.isExtinct)) patch.isExtinct = Boolean(names.isExtinct);
  if (numberOrNull(form.maStart) !== (node.maStart ?? null)) patch.maStart = numberOrNull(form.maStart);
  if (numberOrNull(form.maEnd) !== (node.maEnd ?? null)) patch.maEnd = numberOrNull(form.maEnd);
  return patch;
}

const displayLabel = computed(() => {
  const zh = cleanTaxonName(form.zhName).cleaned;
  const sci = cleanTaxonName(form.scientificName).cleaned;
  const custom = form.customTitle.trim();
  return computeDisplayLabel({
    zhName: zh,
    scientificName: sci,
    customTitle: custom,
    isExtinct: Boolean(form.isExtinct),
    isBlank: !zh && !sci && !custom,
  });
});

async function save() {
  const node = props.node;
  if (!node?.id || disabled.value || !props.editable) return;

  if (props.draft || props.canvasMode) {
    const payload = buildFullPayload();
    errorText.value = "";
    emit("saved", {
      draft: props.draft,
      vm: props.canvasMode,
      nodeId: node.id,
      label: displayLabel.value,
      payload,
    });
    return;
  }

  const names = sanitizedNames();
  const custom = form.customTitle.trim();
  const clearEntity = Boolean(node.entityUid && !names.zhName && !names.scientificName && !custom);
  if (names.zhName && !names.scientificName) {
    errorText.value = "填写中文名时请同步补充拉丁学名（空白节点请将名字全部留空）";
    return;
  }

  const nodePatch = buildNodePatch(node);
  const hasNames = Boolean(names.scientificName || names.zhName);
  const entityPatch = !clearEntity && (node.entityUid || hasNames) ? buildEntityPatch(node, names) : {};
  if (!clearEntity && !Object.keys(nodePatch).length && !Object.keys(entityPatch).length) {
    errorText.value = "没有检测到修改";
    return;
  }
  saving.value = true;
  errorText.value = "";
  try {
    const payload = await updateDbNode({
      nodeId: node.id,
      node: nodePatch,
      entity: Object.keys(entityPatch).length ? entityPatch : undefined,
      allowHomonym: form.allowHomonym,
      clearEntity,
    });
    emit("saved", {
      nodeId: node.id,
      label: displayLabel.value,
      changed: payload.changed || (clearEntity ? 1 : 0),
    });
  } catch (exception) {
    errorText.value = exception.message;
  } finally {
    saving.value = false;
  }
}

async function toggleSynonyms() {
  if (!props.node?.id) return;
  if (props.draft) {
    errorText.value = "新建临时节点还没入库，提交后再查异名";
    return;
  }
  if (synonymOpen.value) {
    synonymOpen.value = false;
    return;
  }
  try {
    const payload = await fetchDbNodeNames(props.node.id);
    synonyms.value = payload.synonyms || [];
    synonymOpen.value = true;
    if (!synonyms.value.length) errorText.value = "该节点没有异名记录";
  } catch (exception) {
    errorText.value = exception.message;
  }
}
</script>

<template>
  <div class="node-panel">
    <header class="panel-heading">
      <div>
        <span>{{ headingLabel }}</span>
        <strong>{{ nodeTitleText }}</strong>
      </div>
      <button type="button" class="link" @click="emit('close')">关闭</button>
    </header>

    <div v-if="!node" class="panel-empty">先点一个节点</div>

    <div v-else class="panel-body">
      <slot name="top-extra" />

      <template v-if="editable">
        <p v-if="draft || canvasMode" class="draft-hint">
          {{ draft ? "临时节点：字段先存在画布虚拟机中，提交时统一入库。" : "画布编辑模式：所有修改先留在虚拟机中，点顶部「提交到数据库」统一入库。" }}
        </p>
        <div class="field-row">
          <label class="field">
            <span>中文名（勿填 †）</span>
            <input v-model="form.zhName" type="text" placeholder="如：硬骨鱼纲" />
          </label>
          <label class="field">
            <span>拉丁学名</span>
            <input v-model="form.scientificName" type="text" placeholder="如：Osteichthyes" />
          </label>
        </div>

        <div class="field-row">
          <label class="field">
            <span>阶元</span>
            <select v-model="form.rankLabel" :disabled="disabled">
              <option value="unranked">未标</option>
              <option v-if="!rankKnown" :value="form.rankLabel">
                {{ form.rankLabel }}（自定义）
              </option>
              <optgroup v-for="group in rankGroups" :key="group.label" :label="group.label">
                <option v-for="rank in group.ranks" :key="rank.key" :value="rank.key">
                  {{ rank.zh }} · {{ rank.en }}
                </option>
              </optgroup>
            </select>
          </label>
          <label class="field">
            <span>命名人</span>
            <input v-model="form.author" type="text" />
          </label>
        </div>

        <label class="field">
          <span>其他名称 / 俗名（逗号分隔）</span>
          <input v-model="form.aliases" type="text" />
        </label>

        <div class="field-row">
          <label class="field">
            <span>起始 Ma</span>
            <input v-model="form.maStart" type="number" step="0.1" />
          </label>
          <label class="field">
            <span>结束 Ma</span>
            <input v-model="form.maEnd" type="number" step="0.1" />
          </label>
        </div>

        <div class="field-row">
          <label class="field">
            <span>起始年代</span>
            <input v-model="form.epochStart" type="text" />
          </label>
          <label class="field">
            <span>结束年代</span>
            <input v-model="form.epochEnd" type="text" />
          </label>
        </div>

        <div class="field-row">
          <label class="field">
            <span>环境</span>
            <input v-model="form.environment" type="text" />
          </label>
          <label class="field">
            <span>食性</span>
            <input v-model="form.diet" type="text" />
          </label>
        </div>

        <label class="field">
          <span>简介</span>
          <textarea v-model="form.summary" rows="3"></textarea>
        </label>

        <label class="field">
          <span>备注</span>
          <textarea v-model="form.note" rows="2"></textarea>
        </label>

        <div class="field-row">
          <label class="field">
            <span>标签（逗号分隔）</span>
            <input v-model="form.tags" type="text" />
          </label>
          <label class="field">
            <span>边标签</span>
            <input v-model="form.edgeLabel" type="text" />
          </label>
        </div>

        <label class="field">
          <span>自定义显示标题（填了则只显示它，不再拼接中文名）</span>
          <input v-model="form.customTitle" type="text" placeholder="留空则显示「中文名 + 拉丁学名」" />
        </label>

        <label class="check">
          <input v-model="form.isExtinct" type="checkbox" />
          <span>已灭绝（仅在显示标签前加 †，中文名与学名字段不存 †）</span>
        </label>
        <label v-if="!canvasMode && !draft" class="check">
          <input v-model="form.allowHomonym" type="checkbox" />
          <span>允许同名异物（改学名撞车时登记）</span>
        </label>

        <p v-if="errorText" class="panel-error">{{ errorText }}</p>

        <div class="panel-actions">
          <button type="button" class="primary" :disabled="disabled" @click="save">
            {{ saving ? "保存中…" : canvasMode || draft ? "暂存到画布" : "保存修改" }}
          </button>
          <button type="button" :disabled="disabled" @click="toggleSynonyms">
            异名（{{ node.synonymCount || 0 }}）{{ synonymOpen ? "收起" : "查看" }}
          </button>
        </div>
      </template>

      <template v-else>
        <p v-if="node.summary" class="readonly-text">{{ node.summary }}</p>
        <p v-if="node.note" class="readonly-note">{{ node.note }}</p>
        <div v-if="node.tags?.length" class="readonly-tags">
          <span v-for="tag in node.tags" :key="tag">#{{ tag }}</span>
        </div>
        <div v-if="node.synonymCount" class="panel-actions">
          <button type="button" :disabled="disabled" @click="toggleSynonyms">
            异名（{{ node.synonymCount || 0 }}）{{ synonymOpen ? "收起" : "查看" }}
          </button>
        </div>
      </template>

      <ul v-if="synonymOpen && synonyms.length" class="syn-list">
        <li v-for="(name, index) in synonyms" :key="index">{{ name }}</li>
      </ul>

      <dl class="node-meta">
        <div><dt>节点 ID</dt><dd>{{ node.id }}</dd></div>
        <div><dt>物种 UID</dt><dd>{{ node.entityUid || "—（空白演化支）" }}</dd></div>
        <div><dt>分支类型</dt><dd>{{ node.branchKind || "—" }}</dd></div>
        <div><dt>来源层级</dt><dd>{{ node.tier || "—" }}</dd></div>
        <div><dt>阶元</dt><dd>{{ node.rankLabel || "未标" }}</dd></div>
        <div><dt>直接子级</dt><dd>{{ node.childTotal ?? 0 }}</dd></div>
        <div><dt>年代</dt><dd>{{ node.ageText || "—" }}</dd></div>
        <div><dt>异名</dt><dd>{{ node.synonymCount || 0 }} 条</dd></div>
      </dl>

      <slot name="bottom-extra" />
    </div>
  </div>
</template>

<style scoped>
.node-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.panel-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid #eef3f0;
}

.panel-heading span {
  display: block;
  font-size: 11px;
  color: #8fa396;
}

.panel-heading strong {
  display: block;
  margin-top: 2px;
  font-size: 13px;
  color: #24352d;
  word-break: break-all;
}

.link {
  border: 0;
  background: transparent;
  color: #8fa396;
  font-size: 12px;
  cursor: pointer;
}

.panel-empty {
  padding: 18px 14px;
  font-size: 12px;
  color: #8fa396;
}

.panel-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 12px 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.field-row {
  display: flex;
  gap: 8px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: #6b8074;
}

.field input,
.field select,
.field textarea {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 9px;
  border: 1px solid #dbe6df;
  border-radius: 8px;
  font-size: 12px;
  color: #24352d;
  font-family: inherit;
  resize: vertical;
}

.check {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  font-size: 11px;
  color: #7b8f83;
  line-height: 1.4;
}

.draft-hint {
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: #fff8e8;
  color: #8a6a1f;
  font-size: 11px;
  line-height: 1.5;
}

.panel-error {
  margin: 0;
  padding: 6px 8px;
  border-radius: 8px;
  background: #fdf1ef;
  color: #b3423a;
  font-size: 12px;
  line-height: 1.4;
}

.panel-actions {
  display: flex;
  gap: 8px;
}

.panel-actions button {
  flex: 1;
  padding: 7px 10px;
  border: 1px solid #d5e2da;
  border-radius: 8px;
  background: #fff;
  font-size: 12px;
  color: #2d4a3c;
  cursor: pointer;
}

.panel-actions .primary {
  background: #2f7a55;
  border-color: #2f7a55;
  color: #fff;
}

.panel-actions button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.syn-list {
  margin: 0;
  padding: 8px 10px 8px 24px;
  max-height: 160px;
  overflow: auto;
  background: #f7faf8;
  border-radius: 8px;
  font-size: 12px;
  color: #4d6357;
}

.node-meta {
  margin: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px 10px;
  padding: 10px;
  background: #f7faf8;
  border-radius: 10px;
  font-size: 11px;
}

.node-meta dt {
  color: #8fa396;
}

.node-meta dd {
  margin: 2px 0 0;
  color: #33493d;
  word-break: break-all;
}

.readonly-text,
.readonly-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: #34463f;
  white-space: pre-wrap;
}

.readonly-note {
  padding: 8px 10px;
  border-left: 3px solid #9bc3ae;
  background: #f7faf8;
}

.readonly-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.readonly-tags span {
  padding: 2px 7px;
  border-radius: 99px;
  background: #e8f3ee;
  color: #2b6b57;
  font-size: 11px;
}
</style>
