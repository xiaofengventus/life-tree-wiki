export const TAXONOMY_RANK_GROUPS = Object.freeze([
  {
    label: "常规分类阶元",
    ranks: [
      ["realm", "域", "Realm"],
      ["subrealm", "亚域", "Subrealm"],
      ["clade", "演化支", "Clade"],
      ["grade", "等级群", "Grade"],
      ["supergroup", "超群", "Supergroup"],

      ["domain", "域", "Domain"],
      ["kingdom", "界", "Kingdom"],
      ["subkingdom", "亚界", "Subkingdom"],
      ["branch", "支", "Branch"],
      ["infrakingdom", "下界", "Infrakingdom"],

      ["superphylum", "总门、超门", "Superphylum"],
      ["superdivision", "总门、超门", "Superdivision", "植物学"],

      ["phylum", "门", "Phylum", "植物学用 Division"],
      ["subphylum", "亚门", "Subphylum", "植物学用 Subdivision"],
      ["infraphylum", "下门", "Infraphylum", "植物学用 Infradivision"],
      ["microphylum", "小门", "Microphylum"],
      ["megaclass", "高纲", "Megaclass"],
      ["superclass", "总纲", "Superclass"],
      ["class", "纲", "Class"],
      ["subclass", "亚纲", "Subclass"],
      ["infraclass", "下纲", "Infraclass"],
      ["parvclass", "小纲", "Parvclass / Subterclass"],
      ["superlegion", "总部", "Superlegion"],
      ["legion", "部", "Legion"],
      ["sublegion", "亚部", "Sublegion"],
      ["infralegion", "下部", "Infralegion"],
      ["supercohort", "总群", "Supercohort"],
      ["cohort", "群", "Cohort"],
      ["subcohort", "亚群", "Subcohort"],
      ["infracohort", "下群", "Infracohort"],
      ["gigaorder", "宏目", "Gigaorder"],
      ["magnorder", "高目", "Magnorder / Megaorder"],
      ["grandorder", "大目", "Grandorder / Capaxorder"],
      ["mirorder", "上目", "Mirorder / Hyperorder"],
      ["superorder", "总目", "Superorder", "一些分类体系置于高目及大目之间"],
      ["fish-series", "系", "Series", "常用于鱼类"],
      ["order", "目", "Order"],
      ["nanorder", "从目", "Nanorder"],
      ["hypoorder", "次目", "Hypoorder"],
      ["minorder", "若目", "Minorder"],
      ["suborder", "亚目", "Suborder"],
      ["infraorder", "下目", "Infraorder"],
      ["parvorder", "小目", "Parvorder / Microorder"],
      ["gigafamily", "宏科", "Gigafamily"],
      ["megafamily", "高科", "Megafamily"],
      ["grandfamily", "大科", "Grandfamily"],
      ["hyperfamily", "上科", "Hyperfamily"],
      ["superfamily", "总科", "Superfamily"],
      ["epifamily", "领科", "Epifamily"],
      ["lepidoptera-series", "系", "Series", "常用于鳞翅类"],
      ["lepidoptera-group", "组", "Group", "常用于鳞翅类"],
      ["family", "科", "Family"],
      ["subfamily", "亚科", "Subfamily"],
      ["infrafamily", "下科", "Infrafamily"],
      ["supertribe", "总族", "Supertribe"],
      ["tribe", "族", "Tribe"],
      ["subtribe", "亚族", "Subtribe"],
      ["infratribe", "下族", "Infratribe"],
      ["genus", "属", "Genus"],
      ["subgenus", "亚属", "Subgenus"],
      ["infraspecific", "下属", "Infraspecific"],
      ["botany-section", "节（台湾）、组（大陆）", "Section", "常用于植物学"],
      [
        "botany-subsection",
        "亚节（台湾）、亚组（大陆）",
        "Subsection",
        "常用于植物学",
      ],
      ["botany-series", "系", "Series", "常用于植物学"],
      ["botany-subseries", "亚系", "Subseries", "常用于植物学"],
      ["species-group", "种团", "Superspecies / Species-group"],
      ["species", "种", "Species"],
      ["subspecies", "亚种", "Subspecies"],
      ["variety", "变种", "Variety", "常用于植物学"],
      ["subvariety", "亚变种", "Subvariety", "常用于植物学"],
      ["form", "型", "Form", "常用于植物学"],
      ["subform", "亚型", "Subform", "常用于植物学"],
    ],
  },
  {
    label: "可在任意位置使用的阶元",
    ranks: [
      ["zoology-superdivision", "总类、超类", "Superdivision", "常用于动物学"],
      ["zoology-division", "类", "Division", "常用于动物学"],
      ["zoology-subdivision", "亚类", "Subdivision", "常用于动物学"],
      ["zoology-infradivision", "下类", "Infradivision", "常用于动物学"],
      ["zoology-supersection", "总派", "Supersection", "常用于动物学"],
      ["zoology-section", "派", "Section", "常用于动物学"],
      ["zoology-subsection", "亚派", "Subsection", "常用于动物学"],
      ["zoology-infrasection", "下派", "Infrasection", "常用于动物学"],
      ["zoology-series", "系", "Series", "常用于动物学"],
      ["zoology-subseries", "亚系", "Subseries", "常用于动物学"],
    ],
  },
]);

export const TAXONOMY_RANKS = Object.freeze(
  TAXONOMY_RANK_GROUPS.flatMap((group) =>
    group.ranks.map(([key, zh, en, note = ""]) =>
      Object.freeze({
        key,
        zh,
        en,
        note,
        group: group.label,
      }),
    ),
  ),
);

export const TAXONOMY_RANK_MAP = new Map(
  TAXONOMY_RANKS.map((rank) => [rank.key, rank]),
);

const TAXONOMY_RANK_FAMILY_DEFINITIONS = Object.freeze([
  ["domain", "域", (rank) => rank.zh.endsWith("域")],
  ["clade", "支", (rank) => rank.zh.endsWith("支")],
  ["grade", "等级群", (rank) => rank.key === "grade"],
  ["kingdom", "界", (rank) => rank.zh.endsWith("界")],
  ["phylum", "门", (rank) => rank.zh.endsWith("门")],
  ["class", "纲", (rank) => rank.zh.endsWith("纲")],
  ["legion", "部", (rank) => rank.zh.endsWith("部")],
  ["cohort", "群", (rank) => rank.zh.endsWith("群")],
  ["order", "目", (rank) => rank.zh.endsWith("目")],
  ["family", "科", (rank) => rank.zh.endsWith("科")],
  ["tribe", "族", (rank) => rank.zh.endsWith("族")],
  ["genus", "属", (rank) => rank.zh.endsWith("属")],
  [
    "section-group",
    "节 / 组",
    (rank) =>
      rank.key === "lepidoptera-group" ||
      rank.key === "botany-section" ||
      rank.key === "botany-subsection",
  ],
  ["series", "系", (rank) => /(?:^|-)series$|(?:^|-)subseries$/.test(rank.key)],
  [
    "species",
    "种",
    (rank) => /种|species|variety/.test(`${rank.zh} ${rank.key}`),
  ],
  ["form", "型", (rank) => rank.zh.endsWith("型")],
  ["division", "类", (rank) => rank.zh.endsWith("类")],
  ["section", "派", (rank) => rank.zh.endsWith("派")],
]);

const ranksByFamily = new Map(
  TAXONOMY_RANK_FAMILY_DEFINITIONS.map(([key, label]) => [
    key,
    { key, label, ranks: [] },
  ]),
);
const unmatchedRanks = [];

TAXONOMY_RANKS.forEach((rank) => {
  const definition = TAXONOMY_RANK_FAMILY_DEFINITIONS.find(([, , matches]) =>
    matches(rank),
  );
  if (definition) {
    ranksByFamily.get(definition[0]).ranks.push(rank);
  } else {
    unmatchedRanks.push(rank);
  }
});

export const TAXONOMY_RANK_FAMILIES = Object.freeze([
  ...TAXONOMY_RANK_FAMILY_DEFINITIONS.map(([key]) => ranksByFamily.get(key))
    .filter((family) => family.ranks.length)
    .map((family) =>
      Object.freeze({
        ...family,
        ranks: Object.freeze([...family.ranks]),
      }),
    ),
  ...(unmatchedRanks.length
    ? [
        Object.freeze({
          key: "other",
          label: "其他",
          ranks: Object.freeze(unmatchedRanks),
        }),
      ]
    : []),
]);

export const TAXONOMY_RANK_FAMILY_MAP = new Map(
  TAXONOMY_RANK_FAMILIES.flatMap((family) =>
    family.ranks.map((rank) => [rank.key, family]),
  ),
);

// ---------------------------------------------------------------------------
// 标签拆分：中文名 + 拉丁学名 + 分类阶元
// 例：「等辐骨虫纲 Acantharia」「Acantharia (class)」「† 三叶虫纲 Trilobita」
// ---------------------------------------------------------------------------

/** 中文后缀 → 阶元 key，长后缀必须排在短后缀前面（亚纲 先于 纲）。 */
const ZH_RANK_SUFFIXES = Object.freeze([
  ["亚门", "subphylum"],
  ["亚纲", "subclass"],
  ["亚目", "suborder"],
  ["亚科", "subfamily"],
  ["亚属", "subgenus"],
  ["亚族", "subtribe"],
  ["亚界", "subkingdom"],
  ["亚种", "subspecies"],
  ["亚变种", "subvariety"],
  ["亚型", "subform"],
  ["亚系", "botany-subseries"],
  ["亚节", "botany-subsection"],
  ["总门", "superphylum"],
  ["总纲", "superclass"],
  ["总目", "superorder"],
  ["总科", "superfamily"],
  ["总族", "supertribe"],
  ["超群", "supergroup"],
  ["下门", "infraphylum"],
  ["下纲", "infraclass"],
  ["下目", "infraorder"],
  ["下科", "infrafamily"],
  ["下族", "infratribe"],
  ["小纲", "parvclass"],
  ["小目", "parvorder"],
  ["域", "domain"],
  ["界", "kingdom"],
  ["门", "phylum"],
  ["纲", "class"],
  ["目", "order"],
  ["科", "family"],
  ["族", "tribe"],
  ["属", "genus"],
  ["种", "species"],
  ["型", "form"],
  ["支", "clade"],
  ["群", "cohort"],
  ["部", "legion"],
]);

/** 英文阶元词 → key（含常见同义写法）。 */
const EN_RANK_WORDS = new Map([
  ["domain", "domain"],
  ["kingdom", "kingdom"],
  ["subkingdom", "subkingdom"],
  ["phylum", "phylum"],
  ["division", "phylum"],
  ["subphylum", "subphylum"],
  ["superclass", "superclass"],
  ["class", "class"],
  ["subclass", "subclass"],
  ["infraclass", "infraclass"],
  ["superorder", "superorder"],
  ["order", "order"],
  ["suborder", "suborder"],
  ["infraorder", "infraorder"],
  ["superfamily", "superfamily"],
  ["family", "family"],
  ["subfamily", "subfamily"],
  ["tribe", "tribe"],
  ["subtribe", "subtribe"],
  ["genus", "genus"],
  ["subgenus", "subgenus"],
  ["species", "species"],
  ["subspecies", "subspecies"],
  ["clade", "clade"],
  ["grade", "grade"],
  ["section", "botany-section"],
  ["series", "botany-series"],
  ["variety", "variety"],
  ["form", "form"],
]);

const SPLIT_CJK_ALL = /[\u4e00-\u9fff]+/g;
const SPLIT_CJK_ONE = /[\u4e00-\u9fff]/;
const SPLIT_LATIN_HEAD = /^[A-Z\u00c0-\u024f]/;
const SPLIT_LATIN_INITIAL = /^[A-Z\u00c0-\u024f]\.$/;
const SPLIT_TRIM = /^[\s,，;；:：、|/\-–—]+|[\s,，;；:：、|/\-–—]+$/g;

function latinLetterCount(word) {
  return (String(word).match(/[A-Za-z\u00c0-\u024f]/g) || []).length;
}

function isAllCaps(word) {
  const letters = String(word).replace(/[^A-Za-z\u00c0-\u024f]/g, "");
  return letters.length >= 2 && letters === letters.toUpperCase();
}

function isTaxonLike(token) {
  if (!SPLIT_LATIN_HEAD.test(token.text)) return false;
  // 「E. coli」的属名缩写
  if (SPLIT_LATIN_INITIAL.test(token.text)) return true;
  return latinLetterCount(token.text) >= 2 && !isAllCaps(token.text);
}

function isEpithet(token) {
  return (
    /^[a-z\u00df-\u00ff]/.test(token.text) &&
    latinLetterCount(token.text) >= 3 &&
    !isAllCaps(token.text)
  );
}

/**
 * 从一串拉丁词里取学名：第一个像学名的词 + 紧邻的小写种加词。
 * 中文语境下不允许退回全大写缩写（DNA/RNA 是名字的一部分，不是学名）。
 */
function pickScientific(tokens, raw, { allowAbbreviation = true } = {}) {
  if (!tokens.length) return { name: "", start: -1, end: -1 };
  let index = tokens.findIndex(isTaxonLike);
  if (index < 0 && allowAbbreviation) {
    index = tokens.findIndex((token) => SPLIT_LATIN_HEAD.test(token.text));
  }
  if (index < 0) return { name: "", start: -1, end: -1 };

  const base = tokens[index];
  // 「E.」这种属名缩写保留点；其余去掉末尾的句点/连字符
  let name = SPLIT_LATIN_INITIAL.test(base.text)
    ? base.text
    : base.text.replace(/[.\-]+$/, "");
  let end = base.index + base.text.length;

  const next = tokens[index + 1];
  if (next && isEpithet(next)) {
    const gap = raw.slice(end, next.index);
    // 只有中间只隔空格才并入，避免把「(class)」「, 1758」当成种加词
    if (/^\s+$/.test(gap)) {
      name = `${name} ${next.text.replace(/[.\-]+$/, "")}`;
      end = next.index + next.text.length;
    }
  }
  return { name, start: base.index, end };
}

/** 按中文后缀推断阶元 key；推不出来返回空串。 */
export function inferRankByChinese(zhText) {
  const zh = String(zhText || "").trim();
  if (!zh) return "";
  // 病毒域 = realm（双链DNA病毒域 Duplodnaviria）；普通「域」才是 cellular 的 domain
  if (/病毒域$/.test(zh)) return "realm";
  const hit = ZH_RANK_SUFFIXES.find(([suffix]) => zh.endsWith(suffix));
  return hit ? hit[1] : "";
}

/**
 * 把一段节点标签拆成 { zhName, scientificName, rankLabel }。
 *
 * 规则（与「层级粘贴」共用同一套，避免两处解析结果不一致）：
 *   - 学名 = 中文名后面那段拉丁词；中文里嵌的 DNA / RNA 不会被当成学名。
 *     整条没有中文时，取开头的拉丁词 + 紧邻的小写种加词。
 *   - 中文名 = 去掉学名后的整段，允许内嵌拉丁缩写；汉字少于 2 或多于 12 个才丢弃。
 *   - 阶元 = 中文后缀（「病毒域」→ realm）→ 括号英文 → 独立英文阶元词。
 *
 * 例：
 *   「双链DNA病毒域Duplodnaviria」→ 双链DNA病毒域 / Duplodnaviria / realm
 *   「等辐骨虫纲 Acantharia」      → 等辐骨虫纲 / Acantharia / class
 *   「Homo sapiens」              → "" / Homo sapiens / unranked
 */
export function splitTaxonomyLabel(text, options = {}) {
  const { maxZhLength = 12, defaultRank = "unranked" } = options;
  const normalized = String(text || "")
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\s*\r?\n\s*/g, " ")
    .trim();
  const isExtinct = /[†‡]/.test(normalized);
  const raw = normalized
    .replace(/^\s*(?:[-*•·]|\d+[.、)])\s+/, "")
    .replace(/[†‡]/g, "")
    .replace(/^\s*[*＊]+\s*/, "")
    .trim();
  if (!raw) {
    return {
      zhName: "",
      scientificName: "",
      rankLabel: defaultRank,
      isExtinct,
      raw: "",
    };
  }

  const cjkMatches = [];
  const cjkRe = new RegExp(SPLIT_CJK_ALL.source, "g");
  let cjkMatch;
  while ((cjkMatch = cjkRe.exec(raw))) {
    cjkMatches.push({ text: cjkMatch[0], index: cjkMatch.index });
  }

  const latinTokens = [];
  // 允许数字跟在字母后面：SARS-CoV-2、H1N1 这类病毒名要完整保留
  const latinRe = /[A-Za-z\u00c0-\u024f][A-Za-z0-9\u00c0-\u024f'’.\-]*/g;
  let latinMatch;
  while ((latinMatch = latinRe.exec(raw))) {
    latinTokens.push({ text: latinMatch[0], index: latinMatch.index });
  }

  let scientific = { name: "", start: -1, end: -1 };
  if (cjkMatches.length) {
    const firstCjk = cjkMatches[0];
    const lastCjk = cjkMatches[cjkMatches.length - 1];
    // 中文后面的拉丁词才是学名
    const tail = latinTokens.filter(
      (token) => token.index >= lastCjk.index + lastCjk.text.length,
    );
    scientific = pickScientific(tail, raw, { allowAbbreviation: false });
    // 少数写法是「Acantharia 等辐骨虫纲」：学名在开头、中文在后面
    if (!scientific.name && !/^\s*[\u4e00-\u9fff]/.test(raw)) {
      const head = latinTokens.filter((token) => token.index < firstCjk.index);
      scientific = pickScientific(head, raw, { allowAbbreviation: false });
    }
  } else {
    scientific = pickScientific(latinTokens, raw);
  }

  let zhName = "";
  if (scientific.name) {
    const beforeSci = raw.slice(0, scientific.start);
    const afterSci = raw.slice(scientific.end);
    // 中文在学名之前时，忽略学名后面残留的命名人/年份/英文阶元括号；反之亦然
    if (SPLIT_CJK_ONE.test(beforeSci) && !SPLIT_CJK_ONE.test(afterSci)) {
      zhName = beforeSci;
    } else if (SPLIT_CJK_ONE.test(afterSci) && !SPLIT_CJK_ONE.test(beforeSci)) {
      zhName = afterSci;
    } else {
      zhName = `${beforeSci}${afterSci}`;
    }
  } else if (cjkMatches.length) {
    zhName = raw;
  }
  zhName = zhName
    .replace(/[（(]\s*[A-Za-z\s.,0-9\-]*[)）]/g, "")
    .replace(/[（(]\s*[)）]/g, "")
    .replace(/[†‡]/g, "")
    .replace(SPLIT_TRIM, "")
    .trim();
  if (zhName && !SPLIT_CJK_ONE.test(zhName)) zhName = "";
  const cjkCount = (zhName.match(/[\u4e00-\u9fff]/g) || []).length;
  if (zhName && (cjkCount < 2 || cjkCount > maxZhLength)) zhName = "";

  // 阶元：中文后缀 → 括号内英文 → 独立英文词
  let rankLabel = inferRankByChinese(zhName);
  if (!rankLabel) {
    const bracket = raw.match(/[（(]\s*([A-Za-z]+)\s*[)）]/);
    if (bracket) rankLabel = EN_RANK_WORDS.get(bracket[1].toLowerCase()) || "";
  }
  if (!rankLabel) {
    const words = String(raw).toLowerCase().match(/[a-z]+/g) || [];
    const hit = words.find((word) => EN_RANK_WORDS.has(word));
    if (hit) rankLabel = EN_RANK_WORDS.get(hit);
  }

  return {
    zhName,
    scientificName: scientific.name.replace(/[†‡]/g, "").trim(),
    rankLabel: rankLabel || defaultRank,
    isExtinct,
    raw,
  };
}
