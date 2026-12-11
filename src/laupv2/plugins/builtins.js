/**
 * Laup v2.1 —— 内置标准包清单 (std/md, std/latex, std/laup + 扩展包)
 */

export const STD_MD_PACKAGE = {
  name: "std/md",
  commands: {},
  environments: {},
  features: {
    headingHash: true,
    hrDash: true,
    fencedCode: true,
    pipeTable: true,
    blockquote: true,
    markdownList: true,
    inlineEmphasis: true,
    markdownLinkImage: true,
  },
};

export const STD_LATEX_PACKAGE = {
  name: "std/latex",
  commands: {
    h1: { scope: "block", args: ["inline"] },
    h2: { scope: "block", args: ["inline"] },
    h3: { scope: "block", args: ["inline"] },
    h4: { scope: "block", args: ["inline"] },
    h5: { scope: "block", args: ["inline"] },
    h6: { scope: "block", args: ["inline"] },
    hr: { scope: "block", args: [] },
    toc: { scope: "block", args: [] },
    tableofcontents: { scope: "block", args: [] },

    textbf: { scope: "inline", args: ["inline"] },
    textit: { scope: "inline", args: ["inline"] },
    underline: { scope: "inline", args: ["inline"] },
    sout: { scope: "inline", args: ["inline"] },
    code: { scope: "inline", args: ["text"] },
    math: { scope: "inline", args: ["text"] },
    textcolor: { scope: "inline", args: ["color", "inline"] },
    fontcolor: { scope: "inline", args: ["color", "inline"] },
    colorbox: { scope: "inline", args: ["color", "inline"] },
    fontsize: { scope: "inline", args: ["number", "inline"] },
    href: { scope: "inline", args: ["text", "inline"] },
    url: { scope: "inline", args: ["text"] },
    footnote: { scope: "inline", args: ["inline"] },
    eqref: { scope: "inline", args: ["text"] },
    cite: { scope: "inline", args: ["text"] },
    linebreak: { scope: "inline", args: [] },
  },
  environments: {
    quote: { mode: "blocks" },
    itemize: { mode: "items", ordered: false },
    enumerate: { mode: "items", ordered: true },
    equation: { mode: "raw" },
  },
};

export const STD_LAUP_PACKAGE = {
  name: "std/laup",
  commands: {
    raw: { scope: "block", args: ["text"], disabled: true },
  },
  environments: {
    center: { mode: "blocks" },
    note: { mode: "blocks", tone: "note" },
    warning: { mode: "blocks", tone: "warning" },
    stay: { mode: "raw" },
    "stay-line": { mode: "blocks", keepLineBreaks: true },
    todo: { mode: "custom" },
    card: { mode: "custom" },
    tree: { mode: "custom" },
  },
};

/** 需通过 include.txt 或文件头 \include<std/plotly-vue> 显式引入的高阶扩展包 */
export const STD_PLOTLY_VUE_PACKAGE = {
  name: "std/plotly-vue",
  commands: {},
  environments: {
    plotly: { mode: "plugin", component: "PlotlyChart" },
  },
};

export function createDefaultBuiltinPackages() {
  return new Map([
    ["std/md", STD_MD_PACKAGE],
    ["std/latex", STD_LATEX_PACKAGE],
    ["std/laup", STD_LAUP_PACKAGE],
    ["std/plotly-vue", STD_PLOTLY_VUE_PACKAGE],
  ]);
}