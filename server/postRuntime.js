// 运行输出的服务端校验。
//
// 文章本来就"只收 Laup 源码、服务端重渲、不收用户 HTML"。运行输出如果按 HTML 存，
// 就等于开了一条直通 HTML 的通道（display(HTML(...)) 什么都可能带）。所以这里存的是
// **结构化数据**：纯文本 + 站内媒体 URL。阅读端再用固定模板拼回 HTML，样式和编辑器一致。
//
// 结构：{ codeOutputs: Array<Array<Block>> }，下标 = 第几个代码格（空输出占位）。

import { ApiError } from "./http.js";

const MAX_TEXT = 20000;
const MAX_TOTAL = 256 * 1024;
const MAX_CODE_CELLS = 400;
const MAX_BLOCKS = 200;
// 只认站内媒体库：/media/<hash> 或 /media/<hash>.<ext>
const MEDIA_SRC_RE = /^\/media\/([A-Za-z0-9_-]{8,80})(?:\.[a-z0-9]{1,8})?$/i;

export const RUNTIME_BLOCK_TYPES = new Set(["stream", "error", "text", "image"]);

/**
 * 校验并序列化运行输出。
 * @returns {{ json: string|null, hashes: string[] }} json=null 表示没有可存的输出
 */
export function normalizeRuntimeOutputs(value) {
  const list = Array.isArray(value?.codeOutputs) ? value.codeOutputs : null;
  if (!list) return { json: null, hashes: [] };
  if (list.length > MAX_CODE_CELLS) {
    throw new ApiError(400, "运行输出格数过多", "RUNTIME_OUTPUT_TOO_LARGE");
  }

  const hashes = new Set();
  let total = 0;
  const codeOutputs = list.map((blocks) => {
    if (!Array.isArray(blocks)) return [];
    return blocks.slice(0, MAX_BLOCKS).flatMap((block) => {
      const type = String(block?.type || "");
      if (type === "stream") {
        const text = String(block.text ?? "").slice(0, MAX_TEXT);
        total += text.length;
        return text ? [{ type, name: block.name === "stderr" ? "stderr" : "stdout", text }] : [];
      }
      if (type === "error" || type === "text") {
        const text = String(block.text ?? "").slice(0, MAX_TEXT);
        total += text.length;
        return text ? [{ type, text }] : [];
      }
      if (type === "image") {
        const src = String(block.src ?? "");
        const matched = MEDIA_SRC_RE.exec(src);
        if (!matched) return [];
        hashes.add(matched[1]);
        return [{ type, src }];
      }
      return [];
    });
  });

  if (total > MAX_TOTAL) {
    throw new ApiError(400, "运行输出过大", "RUNTIME_OUTPUT_TOO_LARGE");
  }
  const json = codeOutputs.some((blocks) => blocks.length) ? JSON.stringify({ codeOutputs }) : null;
  return { json, hashes: [...hashes] };
}

/** 从已落库的 JSON 里挑出图片 hash（媒体引用表要用，否则文件会被回收）。 */
export function runtimeMediaHashes(json) {
  if (!json) return [];
  const hashes = new Set();
  try {
    const data = JSON.parse(json);
    for (const blocks of data?.codeOutputs || []) {
      for (const block of blocks || []) {
        const matched = block?.type === "image" ? MEDIA_SRC_RE.exec(String(block.src || "")) : null;
        if (matched) hashes.add(matched[1]);
      }
    }
  } catch {
    return [];
  }
  return [...hashes];
}
