/**
 * Laup v2 —— 类型化 AST（纯 JS 高级增强版）
 *
 * 设计原则：
 *   1. 统一节点形状：{ type, attrs, children, span }
 *   2. 零重型运行时校验，靠 JSDoc 获得 IDE 智能补全与类型检查
 *   3. 将“构造”、“遍历/变换”、“语义收集”解耦，便于做笔记/文档渲染
 */

/**
 * @typedef {[number, number]} LineSpan 1-based 闭区间源码行号 [start, end]
 *
 * @typedef {Object} AstNode
 * @property {string} type
 * @property {Object.<string, any>} attrs
 * @property {Array<AstNode>|null} children
 * @property {LineSpan|null} span
 *
 * @typedef {Object} WalkContext
 * @property {AstNode|null} parent
 * @property {Array<AstNode>} ancestors
 * @property {number} index
 * @property {Array<AstNode>|null} siblings
 * @property {number} depth
 */

// ── 内部工具：节点创建与行号附加 ──────────────────────────────────────────────

const createNode = (type, attrs = {}, children = null, span = null) => ({
  type,
  attrs,
  children,
  span,
});

/**
 * 为节点（或节点树）附加行号区间，返回新节点或原节点链式调用
 * @template {AstNode|null|undefined} T
 * @param {T} targetNode
 * @param {LineSpan|null} span
 * @returns {T}
 */
export function withSpan(targetNode, span) {
  if (!targetNode) return targetNode;
  targetNode.span = span;
  return targetNode;
}

/**
 * 递归冻结 AST，防止渲染/分析阶段意外修改节点结构（开发/测试期很有用）
 * @template {AstNode|null|undefined} T
 * @param {T} targetNode
 * @returns {T}
 */
export function freezeAst(targetNode) {
  if (!targetNode || typeof targetNode !== "object") return targetNode;
  Object.freeze(targetNode);
  if (targetNode.attrs && typeof targetNode.attrs === "object") {
    Object.freeze(targetNode.attrs);
  }
  if (Array.isArray(targetNode.children)) {
    targetNode.children.forEach(freezeAst);
    Object.freeze(targetNode.children);
  }
  return targetNode;
}

// ── 节点工厂 ─────────────────────────────────────────────────────────────────

export const N = {
  // 文档
  /** @param {Array<AstNode>} children */
  doc: (children) => createNode("Doc", {}, children),

  // 块级
  /** @param {number} level @param {Array<AstNode>} children */
  heading: (level, children) => createNode("Heading", { level }, children),
  /** @param {Array<AstNode>} children */
  para: (children) => createNode("Para", {}, children),
  /** @param {boolean} ordered @param {number|null} start @param {Array<AstNode>} items */
  list: (ordered, start, items) =>
    createNode("List", { ordered, start }, items),
  /** @param {Array<AstNode>} children */
  item: (children) => createNode("Item", {}, children),
  /** @param {Array<AstNode>} children */
  quote: (children) => createNode("Quote", {}, children),
  /** @param {Array<AstNode>} children */
  center: (children) => createNode("Center", {}, children),
  /** @param {string} lang @param {string} value */
  code: (lang, value) => createNode("Code", { lang, value }),
  /** 输入/输出案例卡：panes = [{ kind: 'input' | 'output', value }] */
  sample: (panes) => createNode("Sample", { panes }),
  hr: () => createNode("Hr"),
  /** @param {string} tex @param {boolean} display */
  math: (tex, display) => createNode("Math", { tex, display }),
  /** @param {string} id @param {string} tex */
  equation: (id, tex) => createNode("Equation", { id, tex, number: null }),
  /**
   * @param {string} src
   * @param {{ alt?: string, caption?: string, title?: string }} [opts]
   */
  image: (src, opts = {}) =>
    createNode("Image", {
      src,
      alt: opts.alt ?? "",
      caption: opts.caption ?? "",
      title: opts.title ?? "",
    }),
  /** 文档封面：独立于正文图片，渲染成通栏大图 */
  cover: (src, caption = "") => createNode("Cover", { src, caption }),
  /**
   * @param {{ caption?: string, align?: string, head?: Array<any>, rows?: Array<any> }} data
   */
  table: (data) =>
    createNode("Table", {
      caption: data.caption ?? "",
      align: data.align ?? "",
      head: data.head ?? [],
      rows: data.rows ?? [],
    }),
  toc: () => createNode("Toc"),
  /** @param {Array<any>} entries */
  references: (entries) => createNode("References", { entries }),
  /** 待办清单：items = [{ done, text }] */
  todo: (items) => createNode("Todo", { items }),
  /** 分类卡：name 是行内节点数组，color 是主题色，rows = [{ label, value: 行内节点[] }] */
  card: (name, color, rows) => createNode("Card", { name, color, rows }),
  /** 研究树嵌入：id 是站内研究树 uid；title 可选 */
  treeEmbed: (id, opts = {}) =>
    createNode("TreeEmbed", { id, title: opts.title ?? "" }),
  /** 环境节点：mode 决定 body 的展开方式 */
  env: (name, mode, value) => createNode("Env", { name, mode, value }),
  /** 语法错误/未知命令：保留源码，不静默丢弃 */
  broken: (message, src) => createNode("Broken", { message, src }),
  /** @param {Array<AstNode>} items */
  footnotes: (items) => createNode("Footnotes", {}, items),

  // 行内
  /** @param {string} value */
  text: (value) => createNode("Text", { value }),
  /** @param {Array<AstNode>} children */
  strong: (children) => createNode("Strong", {}, children),
  /** @param {Array<AstNode>} children */
  em: (children) => createNode("Em", {}, children),
  /** @param {Array<AstNode>} children */
  del: (children) => createNode("Del", {}, children),
  /** @param {Array<AstNode>} children */
  underline: (children) => createNode("Underline", {}, children),
  /** @param {string} value */
  codeInline: (value) => createNode("CodeInline", { value }),
  /** @param {string} href @param {Array<AstNode>} children @param {string} [title] */
  link: (href, children, title = "") =>
    createNode("Link", { href, title }, children),
  /** @param {string|null} color @param {string|null} bg @param {Array<AstNode>} children */
  color: (color, bg, children) => createNode("Color", { color, bg }, children),
  /** @param {string|number} size @param {Array<AstNode>} children */
  size: (size, children) => createNode("Size", { size }, children),
  /** @param {Array<AstNode>} children */
  footnoteRef: (children) => createNode("FootnoteRef", {}, children),
  /** @param {string} id */
  eqRef: (id) => createNode("EqRef", { id, number: null }),
  /** @param {Array<string>} ids */
  cite: (ids) => createNode("Cite", { ids, numbers: [] }),
  /** @param {string} name */
  varRef: (name) => createNode("Var", { name }),
  br: () => createNode("Break"),
};

// ── 遍历、查询与纯函数变换 ──────────────────────────────────────────────────

/**
 * 带上下文的深度优先遍历；回调返回 `false` 可跳过当前节点的子树
 * @param {AstNode|null|undefined} root
 * @param {(node: AstNode, ctx: WalkContext) => boolean|void} enter
 * @param {(node: AstNode, ctx: WalkContext) => void} [leave]
 */
export function walk(root, enter, leave) {
  if (!root) return;

  function visit(current, parent, ancestors, index, siblings) {
    const ctx = {
      parent,
      ancestors,
      index,
      siblings,
      depth: ancestors.length,
    };

    const shouldDescend = enter(current, ctx);
    if (shouldDescend !== false && Array.isArray(current.children)) {
      const nextAncestors = [...ancestors, current];
      const kids = current.children;
      for (let i = 0; i < kids.length; i++) {
        visit(kids[i], current, nextAncestors, i, kids);
      }
    }

    if (typeof leave === "function") {
      leave(current, ctx);
    }
  }

  visit(root, null, [], 0, null);
}

/**
 * 查找所有满足条件的节点
 * @param {AstNode|null|undefined} root
 * @param {(node: AstNode, ctx: WalkContext) => boolean} predicate
 * @returns {Array<{ node: AstNode, ctx: WalkContext }>}
 */
export function findAll(root, predicate) {
  const results = [];
  walk(root, (node, ctx) => {
    if (predicate(node, ctx)) {
      results.push({ node, ctx });
    }
  });
  return results;
}

/**
 * 纯函数式 AST 变换（不直接突变原树，适合做宏展开、变量替换、编号回填、清理节点）
 * 约定：
 *   - 返回 `null` 或 `undefined`：保留原节点（浅拷贝其 children 变换结果）
 *   - 返回新节点对象：替换当前节点
 *   - 在数组子节点中返回特殊标记 `REMOVE_NODE`：删除该节点
 *
 * @template {AstNode|null|undefined} T
 * @param {T} root
 * @param {(node: AstNode, ctx: WalkContext) => AstNode|symbol|null|undefined} visitor
 * @returns {T}
 */
export const REMOVE_NODE = Symbol("REMOVE_NODE");

export function transform(root, visitor) {
  if (!root) return root;

  function mapNode(current, parent, ancestors, index, siblings) {
    const ctx = {
      parent,
      ancestors,
      index,
      siblings,
      depth: ancestors.length,
    };

    let nextChildren = current.children;
    if (Array.isArray(current.children)) {
      const nextAncestors = [...ancestors, current];
      const mapped = [];
      for (let i = 0; i < current.children.length; i++) {
        const res = mapNode(
          current.children[i],
          current,
          nextAncestors,
          i,
          current.children,
        );
        if (res === REMOVE_NODE) continue;
        mapped.push(res);
      }
      nextChildren = mapped;
    }

    const baseNode =
      nextChildren !== current.children
        ? { ...current, attrs: { ...current.attrs }, children: nextChildren }
        : current;

    const overridden = visitor(baseNode, ctx);
    if (overridden === REMOVE_NODE) return REMOVE_NODE;
    if (overridden && typeof overridden === "object") return overridden;
    return baseNode;
  }

  const result = mapNode(root, null, [], 0, null);
  return /** @type {T} */ (result === REMOVE_NODE ? null : result);
}

// ── 文本与锚点工具 ────────────────────────────────────────────────────────────

/**
 * 提取纯文本（用于目录标题、摘要、搜索索引）
 * @param {AstNode|null|undefined} n
 * @returns {string}
 */
export function plainText(n) {
  if (!n) return "";
  switch (n.type) {
    case "Text":
    case "CodeInline":
      return n.attrs?.value ?? "";
    case "Break":
      return " ";
    case "Math":
      return n.attrs?.tex ?? "";
    case "Equation":
      return n.attrs?.number != null
        ? `(${n.attrs.number})`
        : (n.attrs?.tex ?? "");
    case "EqRef":
      return n.attrs?.number != null
        ? `(${n.attrs.number})`
        : (n.attrs?.id ?? "");
    case "Cite":
      return Array.isArray(n.attrs?.numbers) && n.attrs.numbers.length
        ? `[${n.attrs.numbers.join(", ")}]`
        : Array.isArray(n.attrs?.ids)
          ? `[${n.attrs.ids.join(", ")}]`
          : "";
    case "Var":
      return `{{${n.attrs?.name ?? ""}}}`;
    default:
      return Array.isArray(n.children)
        ? n.children.map(plainText).join("")
        : "";
  }
}

/**
 * 生成唯一锚点 id（自动处理重名标题，如 `intro`、`intro-1`、`intro-2`）
 * @param {string} text
 * @param {Set<string>} [usedIds]
 * @returns {string}
 */
export function slugify(text, usedIds) {
  const base =
    String(text ?? "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^\p{L}\p{N}-]/gu, "")
      .replace(/-{2,}/g, "-")
      .replace(/^-|-$/g, "") || "section";

  if (!usedIds) return base;

  let candidate = base;
  let counter = 1;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${counter++}`;
  }
  usedIds.add(candidate);
  return candidate;
}

// ── 笔记/文档渲染专用语义收集器 ──────────────────────────────────────────────

/**
 * 扫描整篇文档 AST，收集大纲、公式编号、引用、变量、诊断信息
 * 渲染前调用一次，渲染器直接消费结果，避免在渲染时到处乱扫树
 *
 * @param {AstNode} docNode
 */
export function collectDocumentMeta(docNode) {
  const usedSlugs = new Set();
  const headings = [];
  const equations = new Map(); // id -> { number, node, span }
  const eqRefs = [];
  const cites = [];
  const vars = new Set();
  const embeds = [];
  const diagnostics = [];

  let eqCounter = 0;

  walk(docNode, (node, ctx) => {
    if (node.type === "Heading") {
      const title = plainText(node).trim();
      const id = slugify(title, usedSlugs);
      headings.push({
        level: node.attrs.level,
        title,
        id,
        span: node.span,
        depth: ctx.depth,
      });
    } else if (node.type === "Equation") {
      eqCounter += 1;
      const num = eqCounter;
      node.attrs.number = num;
      if (node.attrs.id) {
        if (equations.has(node.attrs.id)) {
          diagnostics.push({
            level: "warn",
            code: "DUPLICATE_EQ_ID",
            message: `重复的公式编号 id: ${node.attrs.id}`,
            span: node.span,
          });
        }
        equations.set(node.attrs.id, { number: num, node, span: node.span });
      }
    } else if (node.type === "EqRef") {
      eqRefs.push({ node, span: node.span });
    } else if (node.type === "Cite") {
      cites.push({ node, span: node.span });
    } else if (node.type === "Var") {
      if (node.attrs.name) vars.add(node.attrs.name);
    } else if (node.type === "TreeEmbed") {
      embeds.push({
        id: node.attrs.id,
        title: node.attrs.title,
        span: node.span,
      });
    } else if (node.type === "Broken") {
      diagnostics.push({
        level: "error",
        code: "BROKEN_SYNTAX",
        message: node.attrs.message,
        span: node.span,
      });
    }
  });

  // 回填公式引用编号并检查未定义引用
  for (const ref of eqRefs) {
    const target = equations.get(ref.node.attrs.id);
    if (target) {
      ref.node.attrs.number = target.number;
    } else {
      diagnostics.push({
        level: "warn",
        code: "UNRESOLVED_EQ_REF",
        message: `未找到公式引用: ${ref.node.attrs.id}`,
        span: ref.span,
      });
    }
  }

  return {
    headings,
    equations,
    cites,
    vars: Array.from(vars),
    embeds,
    diagnostics,
  };
}
