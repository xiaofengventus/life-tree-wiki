# 异物同名（同名异物）名单

> 判定标准：**不同物种用了同一个学名**（同名异物），与「同一物种的多个异名」区分开。
> 异名只在编辑面板里查看，不再上树挂徽章；树上徽章只表示本条记录属于同名异物。

## 现状（2026-12-05）

- 名单表：`homonym_tags`（`uid` 主键，另存 `name / top_clade / rank_label / note`）
- 规模：**66 组 / 132 行**，每组恰好 2 个实体
- 与库内实际重复完全对齐：树上按学名（不区分大小写）分组、实体数 > 1 的组同样为 **66** 组
- 校验：`/api/node`、`/api/children` 返回的 161 个同名节点全部 `isHomonym = true`

## 写入闸门

| 入口 | 行为 |
|---|---|
| 新建节点 `/api/node/create` | 学名已存在 → 拒绝，提示「已存在同名实体…」；`allowHomonym: true` 时放行并登记双方 |
| 改名 `/api/node/update` | 目标学名已存在 → 同样拒绝；`allowHomonym: true` 放行并登记 |
| 改名离开旧名 | 自动撤掉旧登记；旧名组只剩 1 个实体时整组撤销 |
| 删除节点 `/api/node/delete` | 同步清掉该实体的登记；组内只剩 1 个时整组撤销 |
| 前端 | 新建区、编辑面板各有「允许同名异物」勾选框，默认关闭 |

## 明细（66 组）

| 学名 | 成员 A | 成员 B |
|---|---|---|
| Acantharia | genus @ Reticularea | class @ Retaria（等辐骨虫纲） |
| Aegle | genus @ Aurantioideae（木橘属） | subgenus @ Cancer |
| Anisoptera | genus @ Dipterocarpoideae | infraorder @ Epiprocta（差翅亚目） |
| Anisopus | genus @ Apocynaceae | subgenus @ Anisopodinae |
| Appendicularia | genus @ Melastomataceae | class @ Tunicata（尾海鞘纲） |
| Archaea | domain @ cellular organisms（古菌域） | genus @ Prokaryota |
| Brenesia | subgenus @ Acianthera | genus @ Lecithodendriidae |
| Charybdis | genus @ Urgineoideae（𫊻属） | subgenus @ Portunus |
| Christianella | genus @ Malpighiaceae | subgenus @ Christianiidae |
| Cleistostoma | genus @ Calymperaceae（网藓属） | subgenus @ Ocypode |
| Ctenophora | genus @ Fragilariales | phylum @ Eumetazoa（栉水母动物门） |
| Cynoglossinae | subtribe @ Cynoglosseae（琉璃草亚族） | subfamily @ Cynoglossidae |
| Dicera | genus @ Coccolithophoridae | subgenus @ Tipulidae |
| Digenea | genus @ Rhodymeniophycidae | subclass @ Trematoda（复殖亚纲） |
| Dione | genus @ Bangiaceae | subgenus @ Maja |
| Diplura | genus @ Scytosiphonaceae | order @ Hexapoda（双尾目） |
| Echinacea | genus @ Heliantheae（松果菊属） | superorder @ Euechinoidea |
| Electra | subgenus @ Delphinidae（琥珀苔虫属） | genus @ Electridae（琥珀苔虫属） |
| Filosa | subphylum @ Cercozoa（缕虫门） | genus @ Clausiliidae |
| Galene | genus @ Rhodymeniophycidae（静蟹属） | subgenus @ Cancer |
| Glomera | genus @ Coelogyninae（球序兰属） | subgenus @ Cylindera |
| Glomerinae | subtribe @ Orchidaceae | subfamily @ Glomeridae |
| Heteromorpha | genus @ Heteromorpha clade | subgenus @ Heteropodarke |
| Hexasterias | genus @ Prorodontida | subgenus @ Leptasterias |
| Histrio | subgenus @ Oxytricha | genus @ Antennariidae |
| Hololepis | genus @ Lychnophorinae | subgenus @ Etheostoma |
| Hypnidae | subclass @ homocostate pleurocarps | family @ Torpediniformes |
| Hypotrichia | subclass @ Spirotrichea（少毛亚纲） | genus @ Melolonthinae |
| Johnstonella | genus @ Amsinckiinae | subgenus @ Tomopteris |
| Lycoris | genus @ Amaryllidoideae（秀丽石蒜） | subgenus @ Nereis |
| Macleaya | genus @ Papaveroideae（博落回属） | subgenus @ Aedes |
| Mauritiella | genus @ Mauritiinae（南美棕属） | subgenus @ Sarcophaga |
| Mila | genus @ Trichocereeae（小槌球属） | subgenus @ Stolidotidae |
| Monista | infraphylum @ Stramenopiles | genus @ Staphylinidae |
| Muelleriella | genus @ Orthotrichaceae | subgenus @ Neomuelleriella |
| Neja | genus @ North American clade | subgenus @ Hydrium subgenus complex |
| Nematophora | genus @ Rhodymeniophycidae | superorder @ Helminthomorpha（绩马陆总目） |
| Oligochaeta | genus @ Centaureinae | subclass @ Clitellata（寡毛亚纲） |
| Oxygyne | genus @ Burmanniaceae（水玉针属） | subgenus @ Crematogaster |
| Paludicola | genus @ Ruminococcaceae | infraorder @ Tricladida |
| Peritrichia | subclass @ Oligohymenophorea（缘毛亚纲） | genus @ Melolonthinae |
| Phaneroglossa | genus @ Senecioninae | order @ Amphibia |
| Pholidota | genus @ Coelogyninae（鳞甲目） | order @ Laurasiatheria（鳞甲目） |
| Phyla | genus @ Lantaneae（过江藤属） | subgenus @ Bembidion |
| Phyllacantha | genus @ Sargassaceae | suborder @ Arthracanthida |
| Polystemma | genus @ Gonolobinae（多星草属） | subgenus @ Cribrina |
| Ponerinae | subtribe @ Epidendreae | subfamily @ Poneria（猛蚁亚科） |
| Potosia | genus @ Orchidaceae（曲萼肉舌兰属） | subgenus @ Protaetia |
| Proboscidea | genus @ Bacillariophyceae | order @ Afrotheria（长鼻目） |
| Pterygota | genus @ Sterculioideae | subclass @ Paranotalia（有翅亚纲） |
| Rhodonema | subgenus @ Dasya | genus @ Bunonematidae |
| Rhynchodia | subclass @ Phyllopharyngea | genus @ Noctuidae（尖子藤属） |
| Rodriguezia | genus @ Oncidiinae（凹萼兰属） | subgenus @ Trichodactylus |
| Ruteria | genus @ Fabaceae | subgenus @ Echinodera |
| Sagenista | subphylum @ Stramenopiles（网黏菌门） | genus @ Crabronidae |
| Spirillum | genus @ Spirillaceae（螺菌属） | subgenus @ Spirorbis |
| Spirulina | genus @ FamilyI（螺旋藻属） | suborder @ Spirulida |
| Syrinx | genus @ Bacillariophyceae | subgenus @ Turbinellinae |
| Taenidia | genus @ Perennial Endemic North American clade | subgenus @ Cephalota |
| Tridentinae | subtribe @ Cynodonteae（三齿稃亚族） | subfamily @ Trichomycteridae |
| Tristemma | genus @ Melastomataceae | subgenus @ Cribrina |
| Valdivia | genus @ Escalloniaceae | subgenus @ Trichodactylus |
| Vertebrata | genus @ Rhodymeniophycidae | subphylum @ Craniata（脊椎动物亚门） |
| Vexillaria | subgenus @ Oikopleura | genus @ Fabaceae |
| Xantho | subgenus @ Cancer | genus @ Asteraceae |
| Yvesia | genus @ Melinidinae | subgenus @ Crella |

## 待办

- `Bacteria` 等节点的 `synonyms_json` 里混入了下级类群名（科名列表），属于导入缺陷；目前只在编辑面板可见，尚未清理。
