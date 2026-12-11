import { splitTaxonomyLabel } from "../../shared/taxonomyRanks.js";

const ZERO_WIDTH_RE = /[\u200b-\u200d\ufeff]/g;

export function cleanOutlineText(raw) {
  return String(raw || "")
    .replace(ZERO_WIDTH_RE, "")
    .replace(/\s*\r?\n\s*/g, " ")
    .trim();
}

export function buildParsedNode(rawText) {
  const cleaned = cleanOutlineText(rawText);
  if (!cleaned) {
    return {
      text: "",
      zhName: "",
      scientificName: "",
      rankLabel: "unranked",
      isExtinct: false,
      isBlank: true,
    };
  }
  const parsed = splitTaxonomyLabel(cleaned, { defaultRank: "unranked" });
  return {
    text: cleaned,
    zhName: parsed.zhName,
    scientificName: parsed.scientificName,
    rankLabel: parsed.rankLabel || "unranked",
    isExtinct: Boolean(parsed.isExtinct),
    isBlank: false,
  };
}

function measureIndent(line) {
  const match = String(line || "").match(/^[\t \u3000]*/);
  if (!match) return 0;
  return match[0]
    .replace(/\t/g, "    ")
    .replace(/\u3000/g, "  ").length;
}

/**
 * 解析纯文本缩进大纲（兼容 XMind Ctrl+C 标准 Tab 缩进、空格缩进与空白节点行）。
 * 使用单调缩进栈而非固定步长除法，避免混用缩进时出现跳层或四舍五入错位。
 */
export function parsePlainOutline(raw, { maxNodes = 2000 } = {}) {
  const rawLines = String(raw || "")
    .replace(ZERO_WIDTH_RE, "")
    .split(/\r?\n/);

  const rawItems = rawLines.map((line) => ({
    indent: measureIndent(line),
    text: line.trim(),
  }));

  // 过滤纯分隔空行，但保留：
  // 1) 有缩进的空白节点行（XMind 子节点为空主题时输出 "\t\t"）
  // 2) 后面紧跟更深缩进的顶层空白行（XMind 顶层空主题后跟子节点）
  const items = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const cur = rawItems[i];
    if (cur.text || cur.indent > 0) {
      items.push({ ...cur, blank: !cur.text });
      continue;
    }
    let nextNonEmptyIndent = -1;
    for (let j = i + 1; j < rawItems.length; j += 1) {
      if (rawItems[j].text || rawItems[j].indent > 0) {
        nextNonEmptyIndent = rawItems[j].indent;
        break;
      }
    }
    if (nextNonEmptyIndent > 0) {
      items.push({ indent: 0, text: "", blank: true });
    }
  }

  const clipped = items.slice(0, maxNodes);
  const stack = [{ indent: -1, children: [] }];
  const flat = [];

  clipped.forEach((item, index) => {
    while (stack.length > 1 && item.indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    const parsed = buildParsedNode(item.text);
    const node = {
      ...parsed,
      level: stack.length - 1,
      index,
      children: [],
    };
    parent.children.push(node);
    flat.push(node);
    stack.push({ indent: item.indent, children: node.children });
  });

  return { roots: stack[0].children, flat };
}

function directLiText(li) {
  const parts = [];
  for (const child of Array.from(li.childNodes || [])) {
    if (child.nodeType === 3) {
      parts.push(child.textContent || "");
    } else if (child.nodeType === 1) {
      const tag = child.tagName?.toLowerCase();
      if (tag === "ul" || tag === "ol") continue;
      parts.push(child.textContent || "");
    }
  }
  return cleanOutlineText(parts.join(" "));
}

/**
 * 解析剪贴板 HTML 嵌套列表（XMind / 幕布等复制常带 <ul><li> 结构，层级比纯文本更可靠）。
 */
export function parseHtmlOutline(html, { maxNodes = 2000 } = {}) {
  if (!html || typeof DOMParser === "undefined" || !/<li\b/i.test(html)) {
    return null;
  }
  const doc = new DOMParser().parseFromString(html, "text/html");
  const topLists = Array.from(doc.body.children).filter((el) =>
    ["UL", "OL"].includes(el.tagName),
  );
  if (!topLists.length) return null;

  const flat = [];
  function walkList(listEl, level) {
    const result = [];
    for (const child of Array.from(listEl.children || [])) {
      if (child.tagName !== "LI" || flat.length >= maxNodes) continue;
      const parsed = buildParsedNode(directLiText(child));
      const node = {
        ...parsed,
        level,
        index: flat.length,
        children: [],
      };
      flat.push(node);
      for (const sub of Array.from(child.children || [])) {
        if (sub.tagName === "UL" || sub.tagName === "OL") {
          node.children.push(...walkList(sub, level + 1));
        }
      }
      result.push(node);
    }
    return result;
  }

  const roots = topLists.flatMap((list) => walkList(list, 0));
  return flat.length ? { roots, flat } : null;
}

export function parseClipboardOutline({ text = "", html = "" } = {}, options = {}) {
  const htmlResult = parseHtmlOutline(html, options);
  if (htmlResult && htmlResult.flat.length) return htmlResult;
  return parsePlainOutline(text, options);
}

/**
 * 将 parseXmindTextFile() 解析出的 XMind 树转换为带 Token 拆分的标准节点树。
 */
export function xmindTopicToDraftTree(xmindRoot, { includeRoot = true, allocateUid } = {}) {
  if (!xmindRoot) return [];
  let seq = 0;
  const nextUid = () => (typeof allocateUid === "function" ? allocateUid() : `tmp_xm_${Date.now().toString(36)}_${++seq}`);

  function convert(topic) {
    const parsed = buildParsedNode(topic?.data?.text || "");
    const children = Array.isArray(topic?.children)
      ? topic.children.map((child) => convert(child))
      : [];
    return {
      data: {
        uid: nextUid(),
        text: parsed.text,
        zhName: parsed.zhName,
        scientificName: parsed.scientificName,
        rankLabel: parsed.rankLabel,
        isExtinct: parsed.isExtinct,
        isBlank: parsed.isBlank,
        expand: true,
        panelEdited: false,
      },
      children,
    };
  }

  if (includeRoot) return [convert(xmindRoot)];
  return Array.isArray(xmindRoot.children)
    ? xmindRoot.children.map((child) => convert(child))
    : [];
}
