// 提供 4 个标准化 API（cellCompletions、commandCompletions、environmentCompletions、
// allCompletions），同时支持传入当前文档激活的 registry 和工程级 
// varTxt / referenceTxt / ast，动态补全扩展包命令（如 \begin{plotly}）、
// 全局 {{var}} 变量名、\eqref{...} 已有公式 ID 以及 \cite{1-N} 文献区间提示：


/**
 * Laup v2.1 —— 编辑器自动补全提供器 (completions.js)
 *
 * 导出 API：
 *   - cellCompletions(options)        : 格首行声明补全 ([code], [luap], [cpp], [input], [output]...)
 *   - commandCompletions(options)     : 命令与导包声明补全 (\textbf, \textcolor, \include<...>...)
 *   - environmentCompletions(options) : 环境块补全 (\begin{todo}...\end{todo}, \begin{card}...)
 *   - variableCompletions(options)    : 工程级 var.txt 变量补全 ({{version}}, {{author}}...)
 *   - allCompletions(options)         : 汇总全量补全项，可直接接入 Monaco / CodeMirror
 */

import { createDefaultBuiltinPackages } from "./plugins/builtins.js";
import { parseVarTxt, parseReferenceTxt } from "./semantic.js";
import { walk } from "./ast.js";

/** 命令参数签名与补全模板映射 */
const COMMAND_SNIPPETS = {
  h1: { detail: "一级标题", snippet: "\\h1{${1:标题}}" },
  h2: { detail: "二级标题", snippet: "\\h2{${1:标题}}" },
  h3: { detail: "三级标题", snippet: "\\h3{${1:标题}}" },
  h4: { detail: "四级标题", snippet: "\\h4{${1:标题}}" },
  h5: { detail: "五级标题", snippet: "\\h5{${1:标题}}" },
  h6: { detail: "六级标题", snippet: "\\h6{${1:标题}}" },
  hr: { detail: "水平分隔线", snippet: "\\hr" },
  toc: { detail: "自动生成目录", snippet: "\\toc" },
  tableofcontents: { detail: "自动生成目录", snippet: "\\tableofcontents" },
  textbf: { detail: "粗体文本", snippet: "\\textbf{${1:文本}}" },
  textit: { detail: "斜体文本", snippet: "\\textit{${1:文本}}" },
  underline: { detail: "下划线文本", snippet: "\\underline{${1:文本}}" },
  sout: { detail: "删除线文本", snippet: "\\sout{${1:文本}}" },
  code: { detail: "行内原样代码", snippet: "\\code{${1:code}}" },
  math: { detail: "行内数学公式", snippet: "\\math{${1:x^2}}" },
  textcolor: { detail: "文字颜色 (#hex 或颜色名)", snippet: "\\textcolor{${1:red}}{${2:文本}}" },
  fontcolor: { detail: "文字颜色 (别名)", snippet: "\\fontcolor{${1:red}}{${2:文本}}" },
  colorbox: { detail: "文字背景高亮", snippet: "\\colorbox{${1:yellow}}{${2:文本}}" },
  fontsize: { detail: "字号 (8–72)", snippet: "\\fontsize{${1:18}}{${2:文本}}" },
  href: { detail: "超链接", snippet: "\\href{${1:https://}}{${2:链接文字}}" },
  url: { detail: "裸网址链接", snippet: "\\url{${1:https://}}" },
  footnote: { detail: "文末汇总脚注", snippet: "\\footnote{${1:脚注说明}}" },
  eqref: { detail: "引用编号公式", snippet: "\\eqref{${1:eq:id}}" },
  cite: { detail: "文献引用 (支持 1,3 或 1-3)", snippet: "\\cite{${1:1}}" },
  linebreak: { detail: "行内硬换行", snippet: "\\linebreak" },
};

/** 环境块补全模板映射 */
const ENV_SNIPPETS = {
  quote: {
    detail: "引用容器",
    snippet: "\\begin{quote}\n${1:引用内容}\n\\end{quote}",
  },
  center: {
    detail: "居中容器",
    snippet: "\\begin{center}\n${1:居中内容}\n\\end{center}",
  },
  itemize: {
    detail: "无序列表环境",
    snippet: "\\begin{itemize}\n\\item ${1:第一项}\n\\item ${2:第二项}\n\\end{itemize}",
  },
  enumerate: {
    detail: "有序列表环境",
    snippet: "\\begin{enumerate}\n\\item ${1:第一步}\n\\item ${2:第二步}\n\\end{enumerate}",
  },
  equation: {
    detail: "自动编号公式环境",
    snippet: "\\begin{equation}{${1:eq:id}}\n${2:E = mc^2}\n\\end{equation}",
  },
  stay: {
    detail: "完全原样保留容器 (支持嵌套)",
    snippet: "\\begin{stay}\n${1:原样文本}\n\\end{stay}",
  },
  "stay-line": {
    detail: "逐行保留容器 (行内语法照常解析)",
    snippet: "\\begin{stay-line}\n${1:逐行文本}\n\\end{stay-line}",
  },
  note: {
    detail: "提示信息块",
    snippet: "\\begin{note}\n${1:补充说明}\n\\end{note}",
  },
  warning: {
    detail: "重要警告块",
    snippet: "\\begin{warning}\n${1:警告内容}\n\\end{warning}",
  },
  todo: {
    detail: "待办事项清单 (支持往返导出)",
    snippet: "\\begin{todo}\n- [ ] ${1:待办事项}\n- [x] ${2:已完成事项}\n\\end{todo}",
  },
  card: {
    detail: "分类信息卡片 (支持往返导出)",
    snippet: "\\begin{card}\n[name ${1:分类卡片}]\n[color ${2:skyblue}]\n${3:属性名} ${4:属性值}\n\\end{card}",
  },
  tree: {
    detail: "研究树入口嵌入",
    snippet: "\\begin{tree}\n${1:main-tree}\n${2:研究树标题}\n\\end{tree}",
  },
  plotly: {
    detail: "Plotly 交互图表 (需先 \\include<std/plotly-vue>)",
    snippet: "\\begin{plotly}\ntype: ${1:line}\ntitle: ${2:图表标题}\n\\end{plotly}",
  },
};

/**
 * 1. 格首行声明与分隔符补全
 */
export function cellCompletions(options = {}) {
  const codeLang = options.codeLang || "python";
  const staticLangs = ["cpp", "python", "js", "ts", "bash", "json", "sql", "rust", "go"];

  const items = [
    {
      label: "\\cellbreak",
      kind: "keyword",
      detail: "单元格分隔符 (独占一行)",
      insertText: "\\cellbreak\n",
    },
    {
      label: "[code]",
      kind: "cell",
      detail: `可执行代码格 (当前全局内核: ${codeLang})`,
      insertText: "[code]\n",
    },
    {
      label: "[luap]",
      kind: "cell",
      detail: "标准 Laup 文档格",
      insertText: "[luap]\n",
    },
    {
      label: "[input]",
      kind: "cell",
      detail: "OJ 输入样例栏 (纯文本)",
      insertText: "[input]\n",
    },
    {
      label: "[output]",
      kind: "cell",
      detail: "OJ 输出样例栏 (与相邻 [input] 合并)",
      insertText: "[output]\n",
    },
    ...staticLangs.map((lang) => ({
      label: `[${lang}]`,
      kind: "cell",
      detail: `静态代码展示格 (${lang}，不可运行，免写围栏)`,
      insertText: `[${lang}]\n`,
    })),
  ];

  return items;
}

/**
 * 2. 命令与包导入声明补全
 */
export function commandCompletions(options = {}) {
  const builtins = options.builtinPackages || createDefaultBuiltinPackages();
  const activeCommands = new Set();

  if (options.registry?.commands) {
    for (const cmd of options.registry.commands.keys()) {
      activeCommands.add(cmd);
    }
  } else {
    // 默认包含三大内置基础包命令
    for (const pkgName of ["std/md", "std/latex", "std/laup"]) {
      const pkg = builtins.get(pkgName);
      if (pkg?.commands) {
        Object.keys(pkg.commands).forEach((cmd) => activeCommands.add(cmd));
      }
    }
  }

  const items = [];

  // 头部包导入补全
  for (const pkgName of builtins.keys()) {
    items.push({
      label: `\\include<${pkgName}>`,
      kind: "include",
      detail: `引入内置标准包 ${pkgName}`,
      insertText: `\\include<${pkgName}>`,
    });
  }
  items.push({
    label: '\\include"..."',
    kind: "include",
    detail: "引入工程本地自定义风格文件 (.sty)",
    insertText: '\\include"${1:themes/academic.sty}"',
  });

  // 已激活包内的命令补全
  for (const cmdName of activeCommands) {
    if (cmdName === "raw") continue; // 禁用命令不主动推荐
    const meta = COMMAND_SNIPPETS[cmdName] || {
      detail: "扩展包命令",
      snippet: `\\${cmdName}{\${1}}`,
    };
    items.push({
      label: `\\${cmdName}`,
      kind: "command",
      detail: meta.detail,
      insertText: meta.snippet,
    });
  }

  // 动态上下文引用补全：已有公式 ID 与文献条数
  if (options.ast) {
    walk(options.ast, (node) => {
      if (node.type === "Equation" && node.attrs?.id) {
        items.push({
          label: `\\eqref{${node.attrs.id}}`,
          kind: "reference",
          detail: `引用公式 (${node.attrs.number ?? "?"})`,
          insertText: `\\eqref{${node.attrs.id}}`,
        });
      }
    });
  }

  if (options.referenceTxt) {
    const refs = parseReferenceTxt(options.referenceTxt);
    if (refs.length > 0) {
      items.push({
        label: `\\cite{1-${refs.length}}`,
        kind: "reference",
        detail: `引用参考文献 (共 ${refs.length} 条)`,
        insertText: `\\cite{\${1:1}}`,
      });
    }
  }

  return items;
}

/**
 * 3. 环境块补全 (\begin{...} ... \end{...})
 */
export function environmentCompletions(options = {}) {
  const builtins = options.builtinPackages || createDefaultBuiltinPackages();
  const activeEnvs = new Set();

  if (options.registry?.environments) {
    for (const env of options.registry.environments.keys()) {
      activeEnvs.add(env);
    }
  } else {
    for (const pkgName of ["std/md", "std/latex", "std/laup"]) {
      const pkg = builtins.get(pkgName);
      if (pkg?.environments) {
        Object.keys(pkg.environments).forEach((env) => activeEnvs.add(env));
      }
    }
  }

  const items = [];
  for (const envName of activeEnvs) {
    const meta = ENV_SNIPPETS[envName] || {
      detail: `环境块 ${envName}`,
      snippet: `\\begin{${envName}}\n\${1}\n\\end{${envName}}`,
    };
    items.push({
      label: `\\begin{${envName}}`,
      kind: "environment",
      detail: meta.detail,
      insertText: meta.snippet,
    });
  }

  return items;
}

/**
 * 4. 全局变量补全 ({{var}}，数据源为 var.txt)
 */
export function variableCompletions(options = {}) {
  if (!options.varTxt) return [];
  const varMap = parseVarTxt(options.varTxt);
  const items = [];
  for (const [key, val] of varMap.entries()) {
    items.push({
      label: `{{${key}}}`,
      kind: "variable",
      detail: `全局变量 = ${val}`,
      insertText: `{{${key}}}`,
    });
  }
  return items;
}

/**
 * 5. 汇总所有补全项
 */
export function allCompletions(options = {}) {
  return [
    ...cellCompletions(options),
    ...commandCompletions(options),
    ...environmentCompletions(options),
    ...variableCompletions(options),
  ];
}