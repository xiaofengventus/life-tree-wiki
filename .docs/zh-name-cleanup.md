# 中文名脏值清理清单

数据源：`E:\database\html\lifetree_v2.db` → `entities.zh_name`（共 200,188 条非空）

命中脏值条目：**751** 条（同一行可能命中多类，分类计数有重叠）。「建议」列是脚本按规则推出来的机械修复值，只作参考，**本清单未改动数据库**。

| 类别 | 条数 | 可机械修复 |
|---|---:|---:|
| A 带方括号/括注 | 108 | 62 |
| B 拼音串 | 88 | 79 |
| C 混入拉丁字母 | 18 | 15 |
| D 多译名/分隔符 | 3 | 3 |
| E 超长（>10 字） | 91 | 82 |
| F 繁体字 | 534 | 534 |
| G 拆字残缺/私用区字符 | 67 | 22 |

## A 带方括号/括注（108 条）

| # | uid | 学名 | 现中文名 | 建议 | 依据 | 来源 |
|---:|---|---|---|---|---|---|
| 1 | `ent_ott_6034775` | Pilosocereus polygonus | 希克希克（水果） | 希克希克 | 去括注/取首个译名 | wikidata_p225 |
| 2 | `ent_ott_7054026` | Rostellularia | 爵床属（狭义） | 爵床属 | 去括注/取首个译名 | wikidata_p225 |
| 3 | `ent_ott_166605` | Clerodendrum japonicum | 赪桐(原变种) | 赪桐 | 去括注/取首个译名 | wikidata_p225 |
| 4 | `ent_ott_7053205` | Ervatamia | 狗牙花属(狭义) | 狗牙花属 | 去括注/取首个译名 | wikidata_p225 |
| 5 | `ent_ott_831047` | Wattakaka | 南山藤属(狭义) | 南山藤属 | 去括注/取首个译名 | wikidata_p225 |
| 6 | `ent_ott_952905` | Alibertia edulis | 普鲁伊（水果） | 普鲁伊 | 去括注/取首个译名 | wikidata_p225 |
| 7 | `ent_ott_693272` | Solanum lyratum | 白英 (植物) | 白英 | 去括注/取首个译名 | wikidata_p225 |
| 8 | `ent_ott_4725358` | Tropentis | 棱子芹属(狭义) | 棱子芹属 | 去括注/取首个译名 | wikidata_p225 |
| 9 | `ent_ott_5746234` | Cromapanax | 大参属(狭义) | 大参属 | 去括注/取首个译名 | wikidata_p225 |
| 10 | `ent_ott_365894` | Cirsium japonicum | 大蓟(原变种) | 大蓟 | 去括注/取首个译名 | wikidata_p225 |
| 11 | `ent_ott_1086848` | Leuzea | 漏芦属(狭义) | 漏芦属 | 去括注/取首个译名 | wikidata_p225 |
| 12 | `ent_ott_7610547` | Asteromoea | 马兰属(狭义) | 马兰属 | 去括注/取首个译名 | wikidata_p225 |
| 13 | `ent_ott_3938219` | Campomanesia phaea | 坎布西（水果） | 坎布西 | 去括注/取首个译名 | wikidata_p225 |
| 14 | `ent_ott_467080` | Neoachmandra | 马瓟儿属(狭义) | 马瓟儿属 | 去括注/取首个译名 | wikidata_p225 |
| 15 | `ent_ott_908464` | Rosa multiflora | 七姊妹 (植物) | 七姊妹 | 去括注/取首个译名 | wikidata_p225 |
| 16 | `ent_ott_6109068` | Sarcomphalus joazeiro | 茹阿泽鲁（水果） | 茹阿泽鲁 | 去括注/取首个译名 | wikidata_p225 |
| 17 | `ent_ott_267701` | Myrica | 杨梅属（广义） | 杨梅属 | 去括注/取首个译名 | wikidata_p225 |
| 18 | `ent_ott_373214` | Platonia insignis | 巴库里（水果） | 巴库里 | 去括注/取首个译名 | wikidata_p225 |
| 19 | `ent_ott_6102007` | Byrsonima verbascifolia | 穆里西（水果） | 穆里西 | 去括注/取首个译名 | wikidata_p225 |
| 20 | `ent_ott_5509198` | Sarothamnus | 金雀儿属(狭义) | 金雀儿属 | 去括注/取首个译名 | wikidata_p225 |
| 21 | `ent_ott_7047045` | Daiswa | 重楼属(狭义) | 重楼属 | 去括注/取首个译名 | wikidata_p225 |
| 22 | `ent_ott_3978317` | Anguloa clowesii | 安古兰 (兰花) | 安古兰 | 去括注/取首个译名 | wikidata_p225 |
| 23 | `ent_ott_7642857` | Lycopodioides | 卷柏属(狭义) | 卷柏属 | 去括注/取首个译名 | wikidata_p225 |
| 24 | `ent_ott_4054580` | Sporoschisma nigroseptatum | 黑格裂孢(霉)菌 | 黑格裂孢菌 | 去括注/取首个译名 | wikidata_p225 |
| 25 | `ent_ott_7069352` | Diploderma vela | Fan Bei Pan Xi (帆背龙蜥) | 帆背攀蜥 | GBIF 名录 | - |
| 26 | `ent_ott_298877` | Japalura variegata | ‘攀蜥’ (pronounced as ‘Pan-Xi’) | 攀蜥 | 去括注/取首个译名 | - |
| 27 | `ent_ott_568469` | Sinomicrurus kelloggi | 海南华珊瑚蛇 (Hǎi Nán Huá Shān Hú Shé) [houi] | 海南华珊瑚蛇 | 去括注/取首个译名 | - |
| 28 | `ent_ott_705289` | Azemiops feae | 白头蝰 [kharini] | 白头蝰 | 去括注/取首个译名 | - |
| 29 | `ent_ott_7069700` | Gloydius rubromaculatus | Hóng Bān Gāo Shān Fù (红斑高山蝮) | 红斑高山蝮 | Wikidata 名录 | - |
| 30 | `ent_ott_450721` | Trimeresurus popeiorum | Yíng jiāng zhú yè qīng (盈江竹叶青) [yingjiangensis] | 坡普竹叶青蛇 | GBIF 名录 | - |
| 31 | `ent_ott_4121602` | Trachischium guentheri | Geng Shi Ni She (耿氏坭蛇) | 棕色坭蛇 | Wikidata 名录 | - |
| 32 | `ent_ott_4121093` | Rhabdophis angeli | 广东颈槽蛇 [guangdongensis] | 广东颈槽蛇 | 去括注/取首个译名 | - |
| 33 | `ent_ott_7069577` | Opisthotropis zhaoermii | 赵氏后棱蛇 (“Zhao Shi Hou Leng She”) | 赵氏后棱蛇 | 去括注/取首个译名 | - |
| 34 | `ent_ott_7665042` | Opisthotropis haihaensis | 海河后棱蛇 (Hai He Hou Leng She) | 海河后棱蛇 | 去括注/取首个译名 | - |
| 35 | `ent_ott_460695` | Elaphe zoigeensis | Ruoergai Jinshe (Bopomofo) | 若尔盖锦蛇 | Wikidata 名录 | - |
| 36 | `ent_ott_6157306` | Oligodon nagao | 方斑小头蛇 (Fang Ban Xiao Tou She) | 方斑小头蛇 | 去括注/取首个译名 | - |
| 37 | `ent_ott_762356` | Thermophis baileyi | Xizang Wenquan She (西藏温泉蛇) | 西藏温泉蛇 | GBIF 名录 | - |
| 38 | `ent_ott_582937` | Thermophis zhaoermii | Sichuan Wenquan She (四 川 温 泉 蛇) | 四川温泉蛇 | GBIF 名录 | - |
| 39 | `ent_ott_1072298` | Eryx miliaris | 东方沙蚺 [tataricus] | 东方沙蚺 | 去括注/取首个译名 | - |
| 40 | `ent_ott_7069242` | Takydromus yunkaiensis | Yun Kai Cao Xi (云开草蜥) | 云开草蜥 | Wikidata 名录 | - |
| 41 | `ent_ott_586986` | Hemiphyllodactylus typus | 半叶趾虎 (bàn yѐ zhǐ hǔ) | 半叶趾虎 | 去括注/取首个译名 | - |
| 42 | `ent_ott_5553873` | Goniurosaurus zhelongi | 蒲氏睑虎 (Pu Shi Jian Hu) | 蒲氏睑虎 | 去括注/取首个译名 | - |
| 43 | `ent_ott_224379` | Rhynchotus rufescens | 红翅(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 44 | `ent_ott_3600787` | Rhynchotus maculicollis | 怀科红翅(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 45 | `ent_ott_402466` | Tinamus major | 大(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 46 | `ent_ott_3600785` | Tinamus solitarius | 孤(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 47 | `ent_ott_306216` | Tinamus guttatus | 白喉(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 48 | `ent_ott_466704` | Tinamus tao | 灰(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 49 | `ent_ott_3600786` | Tinamus osgoodi | 黑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 50 | `ent_ott_3600813` | Nothocercus nigrocapillus | 冠林(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 51 | `ent_ott_3600814` | Nothocercus julius | 茶胸林(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 52 | `ent_ott_3600815` | Nothocercus bonapartei | 高原林(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 53 | `ent_ott_784522` | Eudromia formosa | 丽凤头(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 54 | `ent_ott_292461` | Eudromia elegans | 凤头(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 55 | `ent_ott_402446` | Nothoprocta perdicaria | 智利斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 56 | `ent_ott_292464` | Nothoprocta cinerascens | 灰斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 57 | `ent_ott_332613` | Nothoprocta ornata | 丽色斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 58 | `ent_ott_3600806` | Nothoprocta curvirostris | 弯嘴斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 59 | `ent_ott_3600805` | Nothoprocta pentlandii | 安第斯斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 60 | `ent_ott_3600803` | Nothoprocta taczanowskii | 高山斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 61 | `ent_ott_167137` | Crypturellus strigulosus | 巴西穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 62 | `ent_ott_960236` | Crypturellus soui | 小穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 63 | `ent_ott_379420` | Crypturellus parvirostris | 小嘴穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 64 | `ent_ott_983483` | Crypturellus variegatus | 杂色穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 65 | `ent_ott_983480` | Crypturellus obsoletus | 褐穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 66 | `ent_ott_647584` | Crypturellus brevirostris | 锈色穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 67 | `ent_ott_647586` | Crypturellus cinereus | 灰穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 68 | `ent_ott_758347` | Crypturellus tataupa | 塔陶穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 69 | `ent_ott_870607` | Crypturellus undulatus | 波斑穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 70 | `ent_ott_3600789` | Crypturellus noctivagus | 黄腿穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 71 | `ent_ott_3600793` | Crypturellus ptaritepui | 灰喉穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 72 | `ent_ott_3600796` | Crypturellus berlepschi | 伯氏穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 73 | `ent_ott_3600795` | Crypturellus atrocapillus | 黑顶穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 74 | `ent_ott_3600790` | Crypturellus duidae | 灰腿穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 75 | `ent_ott_3600794` | Crypturellus transfasciatus | 淡眉穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 76 | `ent_ott_3600798` | Crypturellus bartletti | 巴氏穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 77 | `ent_ott_3600797` | Crypturellus kerriae | 乔科穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 78 | `ent_ott_3600799` | Crypturellus boucardi | 灰胸穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 79 | `ent_ott_3600788` | Crypturellus casiquiare | 斑穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 80 | `ent_ott_892275` | Nothura darwinii | 达尔文拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 81 | `ent_ott_892276` | Nothura maculosa | 斑拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 82 | `ent_ott_3600800` | Nothura minor | 小拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 83 | `ent_ott_3600801` | Nothura boraquira | 白腹拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 84 | `ent_ott_3600802` | Nothura chacoensis | 查科拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 85 | `ent_ott_599077` | Tinamotis ingoufi | 南山(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 86 | `ent_ott_599078` | Tinamotis pentlandii | 北山(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 87 | `ent_ott_3600811` | Taoniscus nanus | 侏(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 88 | `ent_ott_30435` | Pelodiscus axenaria | 石片鳖 (shi pian bie) [shipian] | 石片鳖 | 去括注/取首个译名 | - |
| 89 | `ent_ott_150932` | Aulichthys japonicus | 管刺鱼(管鱼) | 管刺鱼 | 去括注/取首个译名 | gbif_vernacular |
| 90 | `ent_ott_76990` | Esomus metallicus | 金长须（鱼丹） | 金长须 | 去括注/取首个译名 | wikidata_p225 |
| 91 | `ent_ott_776741` | Esomus longimanus | 长身长须（鱼丹） | 长身长须 | 去括注/取首个译名 | wikidata_p225 |
| 92 | `ent_ott_650881` | Danionella translucida | 透体小（鱼丹） | 透体小 | 去括注/取首个译名 | wikidata_p225 |
| 93 | `ent_ott_1083064` | Devario aequipinnatus | 波条(鱼丹) | 波条 | 去括注/取首个译名 | wikidata_p225 |
| 94 | `ent_ott_1027757` | Danio albolineatus | 闪电(鱼丹) | 闪电 | 去括注/取首个译名 | wikidata_p225 |
| 95 | `ent_ott_881594` | Danio kerri | 克氏(鱼丹) | 克氏 | 去括注/取首个译名 | wikidata_p225 |
| 96 | `ent_ott_497025` | Barbus calidus | (每欠)魮 | — | 需人工（补生僻字/核对） | wikidata_p225 |
| 97 | `ent_ott_859674` | Delminichthys ghetaldii | 吉氏鱼 (鱼丹) | 吉氏鱼 | 去括注/取首个译名 | wikidata_p225 |
| 98 | `ent_ott_3627478` | Gymnodanio strigatus | 条纹裸（鱼丹） | 条纹裸 | 去括注/取首个译名 | wikidata_p225 |
| 99 | `ent_ott_2970963` | Sergia talismani | 塔氏(日本)樱虾 | 塔氏樱虾 | 去括注/取首个译名 | wikidata_p225 |
| 100 | `ent_ott_4191238` | Kuwania pasaniae | 柯树皮珠蚧 [Kē shù pí zhū jiè] | 柯树皮珠蚧 | 去括注/取首个译名 | - |
| 101 | `ent_ott_4190650` | Thoa | 买麻藤属(狭义) | 买麻藤属 | 去括注/取首个译名 | wikidata_p225 |
| 102 | `ent_ott_4390097` | Cyanus | 矢车菊属(狭义) | 矢车菊属 | 去括注/取首个译名 | wikidata_p225 |
| 103 | `ent_ott_6254254` | Himaloaesalus satoi | 普通纹（斑）锹甲 | 普通纹锹甲 | 去括注/取首个译名 | - |
| 104 | `ent_ott_3121408` | Limenitis albomaculata | 白斑线(俳)蛱蝶 | 白斑线蛱蝶 | 去括注/取首个译名 | wikidata_p225 |
| 105 | `ent_ott_3121712` | Limenitis sinensis | 黄线(葩)蛱蝶 | 黄线蛱蝶 | 去括注/取首个译名 | wikidata_p225 |
| 106 | `ent_ott_7151747` | Tacola larymna | 蜡塔(带)蛱蝶 | 蜡塔蛱蝶 | 去括注/取首个译名 | wikidata_p225 |
| 107 | `ent_pbdb_407969` | Echinocarpus | 猴欢喜属(狭义) | 猴欢喜属 | 去括注/取首个译名 | wikidata_p225 |
| 108 | `ent_pbdb_445136` | Cudrania | 柘属(狭义) | 柘属 | 去括注/取首个译名 | wikidata_p225 |

## B 拼音串（88 条）

| # | uid | 学名 | 现中文名 | 建议 | 依据 | 来源 |
|---:|---|---|---|---|---|---|
| 1 | `ent_ott_5269` | Lipotes vexillifer | baiji | 白𬶨豚 | Wikidata 名录 | - |
| 2 | `ent_ott_7069350` | Diploderma laeviventre | Hua Fu Pan Xi | 滑腹龙蜥 | GBIF 名录 | - |
| 3 | `ent_ott_568469` | Sinomicrurus kelloggi | 海南华珊瑚蛇 (Hǎi Nán Huá Shān Hú Shé) [houi] | 海南华珊瑚蛇 | 去括注/取首个译名 | - |
| 4 | `ent_ott_7069700` | Gloydius rubromaculatus | Hóng Bān Gāo Shān Fù (红斑高山蝮) | 红斑高山蝮 | Wikidata 名录 | - |
| 5 | `ent_ott_450721` | Trimeresurus popeiorum | Yíng jiāng zhú yè qīng (盈江竹叶青) [yingjiangensis] | 坡普竹叶青蛇 | GBIF 名录 | - |
| 6 | `ent_ott_7069568` | Hebius yanbianensis | Yanbian Fulianshe | 盐边腹链蛇 | Wikidata 名录 | - |
| 7 | `ent_ott_5856924` | Herpetoreas burbrinki | Chayu Fulianshe | 察隅腹链蛇 | Wikidata 名录 | - |
| 8 | `ent_ott_7069573` | Opisthotropis laui | Liu Shi Hou Leng She | 刘氏后棱蛇 | Wikidata 名录 | - |
| 9 | `ent_ott_7069574` | Opisthotropis shenzhenensis | Shenzhen Hou Leng She | 深圳后棱蛇 | Wikidata 名录 | - |
| 10 | `ent_ott_460695` | Elaphe zoigeensis | Ruoergai Jinshe (Bopomofo) | 若尔盖锦蛇 | Wikidata 名录 | - |
| 11 | `ent_ott_5856942` | Lycodon gongshan | Gongshan Baihuanshe | 贡山白环蛇 | GBIF 名录 | - |
| 12 | `ent_ott_5558580` | Thermophis shangrila | Xianggelila Wenquanshe | 香格里拉温泉蛇 | Wikidata 名录 | - |
| 13 | `ent_ott_586986` | Hemiphyllodactylus typus | 半叶趾虎 (bàn yѐ zhǐ hǔ) | 半叶趾虎 | 去括注/取首个译名 | - |
| 14 | `ent_ott_7068951` | Goniurosaurus zhoui | Zhou Shi Jian Hu | 周氏睑虎 | GBIF 名录 | - |
| 15 | `ent_ott_3633139` | Eleutheronema rhadinum | gor-ah | 多鳞四指马鲅 | Wikidata 名录 | - |
| 16 | `ent_ott_178580` | Chiloscyllium indicum | kau kang sha | 印度斑竹鲨 | Wikidata 名录 | - |
| 17 | `ent_ott_962561` | Chiloscyllium plagiosum | pan chu sha | 条纹斑竹鲨 | Wikidata 名录 | - |
| 18 | `ent_ott_214509` | Rhincodon typus | tofu sa | 鲸鲨 | GBIF 名录 | - |
| 19 | `ent_ott_654133` | Heterodontus zebra | maou urh sha | 狭纹虎鲨 | Wikidata 名录 | - |
| 20 | `ent_ott_2868339` | Luteuthis shuishi | Shuishi-Lu-Shì-Xiāo | 水试卢氏蛸 | Wikidata 名录 | - |
| 21 | `ent_ott_1090968` | Octopus cyanea | Lán-Xiāo | 蓝章 | Wikidata 名录 | - |
| 22 | `ent_ott_711387` | Octopus minor | Cháng-Xiāo | 长腕小章鱼 | Wikidata 名录 | - |
| 23 | `ent_ott_2868123` | Scaeurgus patagiatus | Zuŏ-Wàn-Xiāo | 巴塔左蛸 | Wikidata 名录 | - |
| 24 | `ent_ott_1075050` | Cistopus taiwanicus | Taiwan-Xiāo-Kŏng-Xiāo | 台湾小孔蛸 | Wikidata 名录 | - |
| 25 | `ent_ott_137291` | Amphioctopus aegina | Shā-Xiāo | 白线章鱼 | Wikidata 名录 | - |
| 26 | `ent_ott_324333` | Amphioctopus kagoshimensis | Lù-Ér-Dăo-Xiāo | 鹿儿岛两鳍蛸 | Wikidata 名录 | - |
| 27 | `ent_ott_893890` | Amphioctopus marginatus | Tiáo-Wén-Xiāo | 条纹蛸 | Wikidata 名录 | - |
| 28 | `ent_ott_137296` | Amphioctopus fangsiao | Duăn-Xiāo | 饭蛸 | Wikidata 名录 | - |
| 29 | `ent_ott_826772` | Amphioctopus exannulatus | Wú-Huán-Xiāo | 无环带蛸 | Wikidata 名录 | - |
| 30 | `ent_ott_629526` | Japetella diaphana | Zhà-Bō-Xiāo | 乍波蛸 | Wikidata 名录 | - |
| 31 | `ent_ott_107959` | Bolitaena pygmaea | Dān-Pán-Xiāo | 单盘蛸 | Wikidata 名录 | - |
| 32 | `ent_ott_752589` | Haliphron atlanticus | Yì-Fū-Xiāo | 七胳膊章鱼 | Wikidata 名录 | - |
| 33 | `ent_ott_2868331` | Tremoctopus gracilis | Yìn-Tài-Shuī-Kŏng-Xiāo | — | 需人工（补生僻字/核对） | - |
| 34 | `ent_ott_307141` | Euprymna berryi | Bèi-Ruì-Shì-Sì-Pán-Êr-Wu-Zéi | 柏氏四盘耳乌贼 | Wikidata 名录 | - |
| 35 | `ent_ott_916325` | Euprymna morsei | Mò-Shì-Sì-Pán-Êr-Wu-Zéi | 四盘耳乌贼 | Wikidata 名录 | - |
| 36 | `ent_ott_2868496` | Inioteuthis japonica | Rì-Bĕn-Àn-Êr-Wu-Zéi | 暗耳乌贼 | Wikidata 名录 | - |
| 37 | `ent_ott_2868504` | Austrorossia bipapillata | Shuāng-Rŭ-Tū-Nán-Fāng-Luó-Sù Êr-Wu-Zéi | 双乳突僧头耳乌贼 | Wikidata 名录 | - |
| 38 | `ent_ott_527592` | Sepiolina nipponensis | Yin-Dài-Êr-Wu-Zéi | 日本银带耳乌贼 | Wikidata 名录 | - |
| 39 | `ent_ott_31836` | Sepia furcata | Chā-Wĕi-Wu-Zéi | 叉尾乌贼 | Wikidata 名录 | - |
| 40 | `ent_ott_31837` | Sepia hirunda | Yán-Wĕi-Wu-Zéi | 燕尾乌贼 | Wikidata 名录 | - |
| 41 | `ent_ott_2868397` | Sepia vietnamica | Yuè-Nán-Wu-Zéi | 越南乌贼 | Wikidata 名录 | - |
| 42 | `ent_ott_2868425` | Sepia vossi | Fú-Sī-Shì-Wu-Zéi | 福斯氏乌贼 | Wikidata 名录 | - |
| 43 | `ent_ott_723604` | Sepiella japonica | Mo jam woo chak | 日本无针乌贼 | Wikidata 名录 | - |
| 44 | `ent_ott_616360` | Sepioteuthis lessoniana | Lái-Shì-Nĭ-Wu-Zéi | 莱氏拟乌贼 | Wikidata 名录 | - |
| 45 | `ent_ott_2868514` | Lampadioteuthis megaleia | Dēng-Yóu | 灯鱿 | Wikidata 名录 | - |
| 46 | `ent_ott_2868640` | Abralia astrosticta | Xīng-Bān-Gōu-Wàn-Yóu | — | 需人工（补生僻字/核对） | - |
| 47 | `ent_ott_2868643` | Abralia similis | Xiāng-Sì-Gōu-Wàn-Yóu | 相似钩腕鱿 | Wikidata 名录 | - |
| 48 | `ent_ott_1075045` | Abralia andamanica | Ān-Dá-Màn-Gōu-Wàn-Yóu | 安达曼钩腕乌贼 | Wikidata 名录 | - |
| 49 | `ent_ott_2868644` | Abralia multihamata | Duō- Gōu-Gōu-Wàn-Yóu | 多钩钩腕乌贼 | Wikidata 名录 | - |
| 50 | `ent_ott_2868627` | Enoploteuthis chunii | Kūn- Shì-Wŭ-Zhūang-Yóu | 富山武装乌贼 | Wikidata 名录 | - |
| 51 | `ent_ott_1054846` | Watasenia scintillans | Yíng-Yóu | 萤火鱿 | Wikidata 名录 | - |
| 52 | `ent_ott_983176` | Octopoteuthis sicula | Bā-Wàn-Yóu | 蛸乌贼 | Wikidata 名录 | - |
| 53 | `ent_ott_5973314` | Onykia lonnbergii | Lóng-Shi-Nĭ-Zhăo-Yóu | — | 需人工（补生僻字/核对） | - |
| 54 | `ent_ott_2868527` | Histioteuthis meleagroteuthis | Zhū-Jī-Fān-Yóu | 珠鸡帆鱿 | Wikidata 名录 | - |
| 55 | `ent_ott_905482` | Histioteuthis miranda | Qí-Miào-Fān-Yóu | 奇妙帆鱿 | Wikidata 名录 | - |
| 56 | `ent_ott_7494129` | Histioteuthis pacifica | Tài-Píng-Yáng-Fān-Yóu | 太平洋帆鱿 | Wikidata 名录 | - |
| 57 | `ent_ott_478548` | Todarodes pacificus | Tài-Píng-Yáng-Róu-Yú | 太平洋褶柔鱼指名亚种 | Wikidata 名录 | - |
| 58 | `ent_ott_112265` | Todaropsis eblanae | Duăn-Róu-Yú | 短柔鱼 | Wikidata 名录 | - |
| 59 | `ent_ott_564398` | Nototodarus hawaiiensis | Xià-Wāi-Yí-Róu-Yú | 夏威夷双柔鱼 | Wikidata 名录 | - |
| 60 | `ent_ott_754413` | Ommastrephes bartramii | Bā-Shì-Róu-Yú | 枪鱿鱼 | Wikidata 名录 | - |
| 61 | `ent_ott_564401` | Sthenoteuthis oualaniensis | Ào-Lán-Yuān-Róu-Yú | 奥兰鸢鱿 | Wikidata 名录 | - |
| 62 | `ent_ott_29257` | Ornithoteuthis volatilis | Niăo-Róu-Yú | 飞乌贼 | Wikidata 名录 | - |
| 63 | `ent_ott_968155` | Eucleoteuthis luminosa | Fā-Guāng-Róu-Yú | 发光柔鱼 | Wikidata 名录 | - |
| 64 | `ent_ott_526075` | Thysanoteuthis rhombus | Líng-Qí-Yóu | 菱鳍乌贼 | Wikidata 名录 | - |
| 65 | `ent_ott_461117` | Discoteuthis discus | Pán-Qí-Yóu | 盘鳍鱿 | Wikidata 名录 | - |
| 66 | `ent_ott_2868668` | Chiroteuthis picteti | Pí-Shì-Shŏu-Yóu | 皮氏手鱿 | Wikidata 名录 | - |
| 67 | `ent_ott_329549` | Idioteuthis cordiformis | Xīn- Qí-Biān-Yóu | 心鳍鞭鱿 | Wikidata 名录 | - |
| 68 | `ent_ott_2868598` | Bathothauma lyromma | Shēn-Qí-Yóu | 深奇鱿 | Wikidata 名录 | - |
| 69 | `ent_ott_2868587` | Megalocranchia maxima | Jù-Xiăo-Tóu-Yóu | — | 需人工（补生僻字/核对） | - |
| 70 | `ent_ott_2868595` | Taonius belone | Zhēn-Kŏng-Què-Yóu | — | 需人工（补生僻字/核对） | - |
| 71 | `ent_ott_2868603` | Sandalops melancholicus | Lŭ-Yăn-Yóu | 履乌贼 | Wikidata 名录 | - |
| 72 | `ent_ott_94950` | Leachia pacifica | Tài-Píng-Yáng-Tă-Yóu | 太平洋塔乌贼 | Wikidata 名录 | - |
| 73 | `ent_ott_94944` | Liocranchia valdiviae | Wă-Ĕr-Dí-Wă-Făng-Chuí-Yóu | 瓦尔迪瓦纺锤鱿 | Wikidata 名录 | - |
| 74 | `ent_ott_107973` | Cranchia scabra | Xiăo-Tóu-Yóu | 小头鱿 | Wikidata 名录 | - |
| 75 | `ent_ott_2868686` | Ancistrocheirus lesueurii | Yú- Gōu-Yóu | 鱼钩鱿 | Wikidata 名录 | - |
| 76 | `ent_ott_416668` | Pterygioteuthis giardi | Jì-Shì-Yì-Yóu | — | 需人工（补生僻字/核对） | - |
| 77 | `ent_ott_507561` | Pterygioteuthis gemmata | Băo-Shí-Yì-Yóu | 芽翼鱿 | Wikidata 名录 | - |
| 78 | `ent_ott_507562` | Pyroteuthis margaritifera | Hŭo-Yóu | 火鱿 | Wikidata 名录 | - |
| 79 | `ent_ott_251385` | Architeuthis dux | Dà-Wàng-Yóu | 巨乌贼 | Wikidata 名录 | - |
| 80 | `ent_ott_2868703` | Pholidoteuthis massyae | Mài –Shì-Jiăo-Lín-Yóu | 麦氏角鳞鱿 | Wikidata 名录 | - |
| 81 | `ent_ott_585112` | Orthezia yashushii | yasushi orthezia | 茵𫈟旌介壳虫 | Wikidata 名录 | - |
| 82 | `ent_ott_3445134` | Orthezia japonica | acorus orthezia | — | 需人工（补生僻字/核对） | - |
| 83 | `ent_ott_3445129` | Orthezia argrimoniae | agrimony orthezia | — | 需人工（补生僻字/核对） | - |
| 84 | `ent_ott_585105` | Nipponorthezia ardisiae | bladhia scale | — | 需人工（补生僻字/核对） | - |
| 85 | `ent_ott_4191238` | Kuwania pasaniae | 柯树皮珠蚧 [Kē shù pí zhū jiè] | 柯树皮珠蚧 | 去括注/取首个译名 | - |
| 86 | `ent_ott_391571` | Oracella acuta | nantah oracella | 湿地松粉蚧 | Wikidata 名录 | - |
| 87 | `ent_ott_478692` | Dysmicoccus brevipes | pink pineapple mealybug | 菠萝粉蚧 | Wikidata 名录 | - |
| 88 | `ent_ott_737962` | Dysmicoccus neobrevipes | gray pineapple mealybug | 新菠萝灰粉蚧 | Wikidata 名录 | - |

## C 混入拉丁字母（18 条）

| # | uid | 学名 | 现中文名 | 建议 | 依据 | 来源 |
|---:|---|---|---|---|---|---|
| 1 | `ent_ott_7069352` | Diploderma vela | Fan Bei Pan Xi (帆背龙蜥) | 帆背攀蜥 | GBIF 名录 | - |
| 2 | `ent_ott_298877` | Japalura variegata | ‘攀蜥’ (pronounced as ‘Pan-Xi’) | 攀蜥 | 去括注/取首个译名 | - |
| 3 | `ent_ott_705289` | Azemiops feae | 白头蝰 [kharini] | 白头蝰 | 去括注/取首个译名 | - |
| 4 | `ent_ott_4121602` | Trachischium guentheri | Geng Shi Ni She (耿氏坭蛇) | 棕色坭蛇 | Wikidata 名录 | - |
| 5 | `ent_ott_4121093` | Rhabdophis angeli | 广东颈槽蛇 [guangdongensis] | 广东颈槽蛇 | 去括注/取首个译名 | - |
| 6 | `ent_ott_7069577` | Opisthotropis zhaoermii | 赵氏后棱蛇 (“Zhao Shi Hou Leng She”) | 赵氏后棱蛇 | 去括注/取首个译名 | - |
| 7 | `ent_ott_7665042` | Opisthotropis haihaensis | 海河后棱蛇 (Hai He Hou Leng She) | 海河后棱蛇 | 去括注/取首个译名 | - |
| 8 | `ent_ott_6157306` | Oligodon nagao | 方斑小头蛇 (Fang Ban Xiao Tou She) | 方斑小头蛇 | 去括注/取首个译名 | - |
| 9 | `ent_ott_762356` | Thermophis baileyi | Xizang Wenquan She (西藏温泉蛇) | 西藏温泉蛇 | GBIF 名录 | - |
| 10 | `ent_ott_582937` | Thermophis zhaoermii | Sichuan Wenquan She (四 川 温 泉 蛇) | 四川温泉蛇 | GBIF 名录 | - |
| 11 | `ent_ott_1072298` | Eryx miliaris | 东方沙蚺 [tataricus] | 东方沙蚺 | 去括注/取首个译名 | - |
| 12 | `ent_ott_7069242` | Takydromus yunkaiensis | Yun Kai Cao Xi (云开草蜥) | 云开草蜥 | Wikidata 名录 | - |
| 13 | `ent_ott_5553873` | Goniurosaurus zhelongi | 蒲氏睑虎 (Pu Shi Jian Hu) | 蒲氏睑虎 | 去括注/取首个译名 | - |
| 14 | `ent_ott_30435` | Pelodiscus axenaria | 石片鳖 (shi pian bie) [shipian] | 石片鳖 | 去括注/取首个译名 | - |
| 15 | `ent_ott_6295586` | Cyrtopsis t-sigillata | T纹刺膝螽 | — | 需人工（补生僻字/核对） | - |
| 16 | `ent_ott_4630011` | Dicronocephalus adamsi | 宽带鹿花金龟D | 宽带鹿花金龟 | Wikidata 名录 | - |
| 17 | `ent_ott_3331799` | Liatongus bucerus | 佛和l 蛙蝇 | — | 需人工（补生僻字/核对） | - |
| 18 | `ent_ott_6257834` | Liatongus imitator | 仿手IJ 蝶脚 | — | 需人工（补生僻字/核对） | - |

## D 多译名/分隔符（3 条）

| # | uid | 学名 | 现中文名 | 建议 | 依据 | 来源 |
|---:|---|---|---|---|---|---|
| 1 | `ent_ott_4640741` | Ischnopopillia nana | 矮人修丽金龟/滇西修丽金龟 | 矮人修丽金龟 | 去括注/取首个译名 | - |
| 2 | `ent_ott_5069626` | Pseudorhaetus oberthuri | 紅背漆黑鹿角鍬形蟲/紅背擬鹿角鍬 | 紅背漆黑鹿角鍬形蟲 | 去括注/取首个译名 | - |
| 3 | `ent_ott_6255350` | Pseudorhaetus sinicus | 漆黑鹿角鍬形蟲/黑擬鹿角鍬 | 漆黑鹿角鍬形蟲 | 去括注/取首个译名 | - |

## E 超长（>10 字）（91 条）

| # | uid | 学名 | 现中文名 | 建议 | 依据 | 来源 |
|---:|---|---|---|---|---|---|
| 1 | `ent_ott_7069352` | Diploderma vela | Fan Bei Pan Xi (帆背龙蜥) | 帆背攀蜥 | GBIF 名录 | - |
| 2 | `ent_ott_7069350` | Diploderma laeviventre | Hua Fu Pan Xi | 滑腹龙蜥 | GBIF 名录 | - |
| 3 | `ent_ott_298877` | Japalura variegata | ‘攀蜥’ (pronounced as ‘Pan-Xi’) | 攀蜥 | 去括注/取首个译名 | - |
| 4 | `ent_ott_568469` | Sinomicrurus kelloggi | 海南华珊瑚蛇 (Hǎi Nán Huá Shān Hú Shé) [houi] | 海南华珊瑚蛇 | 去括注/取首个译名 | - |
| 5 | `ent_ott_705289` | Azemiops feae | 白头蝰 [kharini] | 白头蝰 | 去括注/取首个译名 | - |
| 6 | `ent_ott_7069700` | Gloydius rubromaculatus | Hóng Bān Gāo Shān Fù (红斑高山蝮) | 红斑高山蝮 | Wikidata 名录 | - |
| 7 | `ent_ott_450721` | Trimeresurus popeiorum | Yíng jiāng zhú yè qīng (盈江竹叶青) [yingjiangensis] | 坡普竹叶青蛇 | GBIF 名录 | - |
| 8 | `ent_ott_4121602` | Trachischium guentheri | Geng Shi Ni She (耿氏坭蛇) | 棕色坭蛇 | Wikidata 名录 | - |
| 9 | `ent_ott_4121093` | Rhabdophis angeli | 广东颈槽蛇 [guangdongensis] | 广东颈槽蛇 | 去括注/取首个译名 | - |
| 10 | `ent_ott_7069568` | Hebius yanbianensis | Yanbian Fulianshe | 盐边腹链蛇 | Wikidata 名录 | - |
| 11 | `ent_ott_5856924` | Herpetoreas burbrinki | Chayu Fulianshe | 察隅腹链蛇 | Wikidata 名录 | - |
| 12 | `ent_ott_7069573` | Opisthotropis laui | Liu Shi Hou Leng She | 刘氏后棱蛇 | Wikidata 名录 | - |
| 13 | `ent_ott_7069577` | Opisthotropis zhaoermii | 赵氏后棱蛇 (“Zhao Shi Hou Leng She”) | 赵氏后棱蛇 | 去括注/取首个译名 | - |
| 14 | `ent_ott_7069574` | Opisthotropis shenzhenensis | Shenzhen Hou Leng She | 深圳后棱蛇 | Wikidata 名录 | - |
| 15 | `ent_ott_7665042` | Opisthotropis haihaensis | 海河后棱蛇 (Hai He Hou Leng She) | 海河后棱蛇 | 去括注/取首个译名 | - |
| 16 | `ent_ott_460695` | Elaphe zoigeensis | Ruoergai Jinshe (Bopomofo) | 若尔盖锦蛇 | Wikidata 名录 | - |
| 17 | `ent_ott_6157306` | Oligodon nagao | 方斑小头蛇 (Fang Ban Xiao Tou She) | 方斑小头蛇 | 去括注/取首个译名 | - |
| 18 | `ent_ott_5856942` | Lycodon gongshan | Gongshan Baihuanshe | 贡山白环蛇 | GBIF 名录 | - |
| 19 | `ent_ott_762356` | Thermophis baileyi | Xizang Wenquan She (西藏温泉蛇) | 西藏温泉蛇 | GBIF 名录 | - |
| 20 | `ent_ott_582937` | Thermophis zhaoermii | Sichuan Wenquan She (四 川 温 泉 蛇) | 四川温泉蛇 | GBIF 名录 | - |
| 21 | `ent_ott_5558580` | Thermophis shangrila | Xianggelila Wenquanshe | 香格里拉温泉蛇 | Wikidata 名录 | - |
| 22 | `ent_ott_1072298` | Eryx miliaris | 东方沙蚺 [tataricus] | 东方沙蚺 | 去括注/取首个译名 | - |
| 23 | `ent_ott_7069242` | Takydromus yunkaiensis | Yun Kai Cao Xi (云开草蜥) | 云开草蜥 | Wikidata 名录 | - |
| 24 | `ent_ott_586986` | Hemiphyllodactylus typus | 半叶趾虎 (bàn yѐ zhǐ hǔ) | 半叶趾虎 | 去括注/取首个译名 | - |
| 25 | `ent_ott_7068951` | Goniurosaurus zhoui | Zhou Shi Jian Hu | 周氏睑虎 | GBIF 名录 | - |
| 26 | `ent_ott_5553873` | Goniurosaurus zhelongi | 蒲氏睑虎 (Pu Shi Jian Hu) | 蒲氏睑虎 | 去括注/取首个译名 | - |
| 27 | `ent_ott_30435` | Pelodiscus axenaria | 石片鳖 (shi pian bie) [shipian] | 石片鳖 | 去括注/取首个译名 | - |
| 28 | `ent_ott_178580` | Chiloscyllium indicum | kau kang sha | 印度斑竹鲨 | Wikidata 名录 | - |
| 29 | `ent_ott_962561` | Chiloscyllium plagiosum | pan chu sha | 条纹斑竹鲨 | Wikidata 名录 | - |
| 30 | `ent_ott_654133` | Heterodontus zebra | maou urh sha | 狭纹虎鲨 | Wikidata 名录 | - |
| 31 | `ent_ott_2868339` | Luteuthis shuishi | Shuishi-Lu-Shì-Xiāo | 水试卢氏蛸 | Wikidata 名录 | - |
| 32 | `ent_ott_2868123` | Scaeurgus patagiatus | Zuŏ-Wàn-Xiāo | 巴塔左蛸 | Wikidata 名录 | - |
| 33 | `ent_ott_1075050` | Cistopus taiwanicus | Taiwan-Xiāo-Kŏng-Xiāo | 台湾小孔蛸 | Wikidata 名录 | - |
| 34 | `ent_ott_324333` | Amphioctopus kagoshimensis | Lù-Ér-Dăo-Xiāo | 鹿儿岛两鳍蛸 | Wikidata 名录 | - |
| 35 | `ent_ott_893890` | Amphioctopus marginatus | Tiáo-Wén-Xiāo | 条纹蛸 | Wikidata 名录 | - |
| 36 | `ent_ott_826772` | Amphioctopus exannulatus | Wú-Huán-Xiāo | 无环带蛸 | Wikidata 名录 | - |
| 37 | `ent_ott_629526` | Japetella diaphana | Zhà-Bō-Xiāo | 乍波蛸 | Wikidata 名录 | - |
| 38 | `ent_ott_107959` | Bolitaena pygmaea | Dān-Pán-Xiāo | 单盘蛸 | Wikidata 名录 | - |
| 39 | `ent_ott_2868331` | Tremoctopus gracilis | Yìn-Tài-Shuī-Kŏng-Xiāo | — | 需人工（补生僻字/核对） | - |
| 40 | `ent_ott_307141` | Euprymna berryi | Bèi-Ruì-Shì-Sì-Pán-Êr-Wu-Zéi | 柏氏四盘耳乌贼 | Wikidata 名录 | - |
| 41 | `ent_ott_916325` | Euprymna morsei | Mò-Shì-Sì-Pán-Êr-Wu-Zéi | 四盘耳乌贼 | Wikidata 名录 | - |
| 42 | `ent_ott_2868496` | Inioteuthis japonica | Rì-Bĕn-Àn-Êr-Wu-Zéi | 暗耳乌贼 | Wikidata 名录 | - |
| 43 | `ent_ott_2868504` | Austrorossia bipapillata | Shuāng-Rŭ-Tū-Nán-Fāng-Luó-Sù Êr-Wu-Zéi | 双乳突僧头耳乌贼 | Wikidata 名录 | - |
| 44 | `ent_ott_527592` | Sepiolina nipponensis | Yin-Dài-Êr-Wu-Zéi | 日本银带耳乌贼 | Wikidata 名录 | - |
| 45 | `ent_ott_31836` | Sepia furcata | Chā-Wĕi-Wu-Zéi | 叉尾乌贼 | Wikidata 名录 | - |
| 46 | `ent_ott_31837` | Sepia hirunda | Yán-Wĕi-Wu-Zéi | 燕尾乌贼 | Wikidata 名录 | - |
| 47 | `ent_ott_2868397` | Sepia vietnamica | Yuè-Nán-Wu-Zéi | 越南乌贼 | Wikidata 名录 | - |
| 48 | `ent_ott_2868425` | Sepia vossi | Fú-Sī-Shì-Wu-Zéi | 福斯氏乌贼 | Wikidata 名录 | - |
| 49 | `ent_ott_723604` | Sepiella japonica | Mo jam woo chak | 日本无针乌贼 | Wikidata 名录 | - |
| 50 | `ent_ott_616360` | Sepioteuthis lessoniana | Lái-Shì-Nĭ-Wu-Zéi | 莱氏拟乌贼 | Wikidata 名录 | - |
| 51 | `ent_ott_2868640` | Abralia astrosticta | Xīng-Bān-Gōu-Wàn-Yóu | — | 需人工（补生僻字/核对） | - |
| 52 | `ent_ott_2868643` | Abralia similis | Xiāng-Sì-Gōu-Wàn-Yóu | 相似钩腕鱿 | Wikidata 名录 | - |
| 53 | `ent_ott_1075045` | Abralia andamanica | Ān-Dá-Màn-Gōu-Wàn-Yóu | 安达曼钩腕乌贼 | Wikidata 名录 | - |
| 54 | `ent_ott_2868644` | Abralia multihamata | Duō- Gōu-Gōu-Wàn-Yóu | 多钩钩腕乌贼 | Wikidata 名录 | - |
| 55 | `ent_ott_2868627` | Enoploteuthis chunii | Kūn- Shì-Wŭ-Zhūang-Yóu | 富山武装乌贼 | Wikidata 名录 | - |
| 56 | `ent_ott_5973314` | Onykia lonnbergii | Lóng-Shi-Nĭ-Zhăo-Yóu | — | 需人工（补生僻字/核对） | - |
| 57 | `ent_ott_2868527` | Histioteuthis meleagroteuthis | Zhū-Jī-Fān-Yóu | 珠鸡帆鱿 | Wikidata 名录 | - |
| 58 | `ent_ott_905482` | Histioteuthis miranda | Qí-Miào-Fān-Yóu | 奇妙帆鱿 | Wikidata 名录 | - |
| 59 | `ent_ott_7494129` | Histioteuthis pacifica | Tài-Píng-Yáng-Fān-Yóu | 太平洋帆鱿 | Wikidata 名录 | - |
| 60 | `ent_ott_478548` | Todarodes pacificus | Tài-Píng-Yáng-Róu-Yú | 太平洋褶柔鱼指名亚种 | Wikidata 名录 | - |
| 61 | `ent_ott_112265` | Todaropsis eblanae | Duăn-Róu-Yú | 短柔鱼 | Wikidata 名录 | - |
| 62 | `ent_ott_564398` | Nototodarus hawaiiensis | Xià-Wāi-Yí-Róu-Yú | 夏威夷双柔鱼 | Wikidata 名录 | - |
| 63 | `ent_ott_754413` | Ommastrephes bartramii | Bā-Shì-Róu-Yú | 枪鱿鱼 | Wikidata 名录 | - |
| 64 | `ent_ott_564401` | Sthenoteuthis oualaniensis | Ào-Lán-Yuān-Róu-Yú | 奥兰鸢鱿 | Wikidata 名录 | - |
| 65 | `ent_ott_29257` | Ornithoteuthis volatilis | Niăo-Róu-Yú | 飞乌贼 | Wikidata 名录 | - |
| 66 | `ent_ott_968155` | Eucleoteuthis luminosa | Fā-Guāng-Róu-Yú | 发光柔鱼 | Wikidata 名录 | - |
| 67 | `ent_ott_526075` | Thysanoteuthis rhombus | Líng-Qí-Yóu | 菱鳍乌贼 | Wikidata 名录 | - |
| 68 | `ent_ott_2868668` | Chiroteuthis picteti | Pí-Shì-Shŏu-Yóu | 皮氏手鱿 | Wikidata 名录 | - |
| 69 | `ent_ott_329549` | Idioteuthis cordiformis | Xīn- Qí-Biān-Yóu | 心鳍鞭鱿 | Wikidata 名录 | - |
| 70 | `ent_ott_2868598` | Bathothauma lyromma | Shēn-Qí-Yóu | 深奇鱿 | Wikidata 名录 | - |
| 71 | `ent_ott_2868587` | Megalocranchia maxima | Jù-Xiăo-Tóu-Yóu | — | 需人工（补生僻字/核对） | - |
| 72 | `ent_ott_2868595` | Taonius belone | Zhēn-Kŏng-Què-Yóu | — | 需人工（补生僻字/核对） | - |
| 73 | `ent_ott_94950` | Leachia pacifica | Tài-Píng-Yáng-Tă-Yóu | 太平洋塔乌贼 | Wikidata 名录 | - |
| 74 | `ent_ott_94944` | Liocranchia valdiviae | Wă-Ĕr-Dí-Wă-Făng-Chuí-Yóu | 瓦尔迪瓦纺锤鱿 | Wikidata 名录 | - |
| 75 | `ent_ott_107973` | Cranchia scabra | Xiăo-Tóu-Yóu | 小头鱿 | Wikidata 名录 | - |
| 76 | `ent_ott_2868686` | Ancistrocheirus lesueurii | Yú- Gōu-Yóu | 鱼钩鱿 | Wikidata 名录 | - |
| 77 | `ent_ott_416668` | Pterygioteuthis giardi | Jì-Shì-Yì-Yóu | — | 需人工（补生僻字/核对） | - |
| 78 | `ent_ott_507561` | Pterygioteuthis gemmata | Băo-Shí-Yì-Yóu | 芽翼鱿 | Wikidata 名录 | - |
| 79 | `ent_ott_251385` | Architeuthis dux | Dà-Wàng-Yóu | 巨乌贼 | Wikidata 名录 | - |
| 80 | `ent_ott_2868703` | Pholidoteuthis massyae | Mài –Shì-Jiăo-Lín-Yóu | 麦氏角鳞鱿 | Wikidata 名录 | - |
| 81 | `ent_ott_585112` | Orthezia yashushii | yasushi orthezia | 茵𫈟旌介壳虫 | Wikidata 名录 | - |
| 82 | `ent_ott_3445134` | Orthezia japonica | acorus orthezia | — | 需人工（补生僻字/核对） | - |
| 83 | `ent_ott_3445129` | Orthezia argrimoniae | agrimony orthezia | — | 需人工（补生僻字/核对） | - |
| 84 | `ent_ott_585105` | Nipponorthezia ardisiae | bladhia scale | — | 需人工（补生僻字/核对） | - |
| 85 | `ent_ott_4191238` | Kuwania pasaniae | 柯树皮珠蚧 [Kē shù pí zhū jiè] | 柯树皮珠蚧 | 去括注/取首个译名 | - |
| 86 | `ent_ott_391571` | Oracella acuta | nantah oracella | 湿地松粉蚧 | Wikidata 名录 | - |
| 87 | `ent_ott_478692` | Dysmicoccus brevipes | pink pineapple mealybug | 菠萝粉蚧 | Wikidata 名录 | - |
| 88 | `ent_ott_737962` | Dysmicoccus neobrevipes | gray pineapple mealybug | 新菠萝灰粉蚧 | Wikidata 名录 | - |
| 89 | `ent_ott_4640741` | Ischnopopillia nana | 矮人修丽金龟/滇西修丽金龟 | 矮人修丽金龟 | 去括注/取首个译名 | - |
| 90 | `ent_ott_5069626` | Pseudorhaetus oberthuri | 紅背漆黑鹿角鍬形蟲/紅背擬鹿角鍬 | 紅背漆黑鹿角鍬形蟲 | 去括注/取首个译名 | - |
| 91 | `ent_ott_6255350` | Pseudorhaetus sinicus | 漆黑鹿角鍬形蟲/黑擬鹿角鍬 | 漆黑鹿角鍬形蟲 | 去括注/取首个译名 | - |

## F 繁体字（534 条）

| # | uid | 学名 | 现中文名 | 建议 | 依据 | 来源 |
|---:|---|---|---|---|---|---|
| 1 | `ent_ott_232192` | Vibrio | 弧菌屬 | 弧菌屬 | 仅繁简差异 | - |
| 2 | `ent_ott_850936` | Francisella tularensis | 土倫病法蘭西斯氏菌 | 土倫病法蘭西斯氏菌 | 仅繁简差异 | - |
| 3 | `ent_ott_123826` | Helicobacter pylori | 幽門螺桿菌 | 幽門螺桿菌 | 仅繁简差异 | - |
| 4 | `ent_ott_893791` | Aphanizomenon | 束絲藻屬 | 束絲藻屬 | 仅繁简差异 | - |
| 5 | `ent_ott_5296442` | Vibrio | 弧菌屬 | 弧菌屬 | 仅繁简差异 | - |
| 6 | `ent_ott_687218` | Eucoccidiorida | 真球蟲目 | 真球蟲目 | 仅繁简差异 | - |
| 7 | `ent_ott_807487` | Paramecium biaurelia | 雙核草履蟲 | 雙核草履蟲 | 仅繁简差异 | - |
| 8 | `ent_ott_878953` | Rhodophyta | 紅藻門 | 紅藻門 | 仅繁简差异 | - |
| 9 | `ent_ott_4734600` | Hemitoma | 邊凸螺屬 | 邊凸螺屬 | 仅繁简差异 | - |
| 10 | `ent_ott_791548` | Haya | 何耶龍屬 | 何耶龍屬 | 仅繁简差异 | - |
| 11 | `ent_ott_3943413` | Nepenthes peltata | 盾葉毛豬籠草 | 盾葉毛豬籠草 | 仅繁简差异 | - |
| 12 | `ent_ott_5144005` | Nepenthes surigaoensis | 蘇里高豬籠草 | 蘇里高豬籠草 | 仅繁简差异 | - |
| 13 | `ent_ott_10452` | Utricularia aurea | 黃花狸藻 | 黃花狸藻 | 仅繁简差异 | - |
| 14 | `ent_ott_595177` | Callicarpa dichotoma | 白棠子樹 | 白棠子樹 | 仅繁简差异 | - |
| 15 | `ent_ott_195237` | Limnophila | 池大蚊屬 | 池大蚊屬 | 仅繁简差异 | - |
| 16 | `ent_ott_369025` | Ambelania acida | 馬托瓜 | 馬托瓜 | 仅繁简差异 | - |
| 17 | `ent_ott_713560` | Ariadne | 波蛺蝶屬 | 波蛺蝶屬 | 仅繁简差异 | - |
| 18 | `ent_ott_5334216` | Panacea | 炬蛺蝶屬 | 炬蛺蝶屬 | 仅繁简差异 | - |
| 19 | `ent_ott_482586` | Wunderlichioideae | 風菊木亞科 | 風菊木亞科 | 仅繁简差异 | - |
| 20 | `ent_ott_1093016` | Elephantopus scaber | 燈豎朽 | 燈豎朽 | 仅繁简差异 | - |
| 21 | `ent_ott_371806` | Leucanthemum vulgare | 法蘭西菊 | 法蘭西菊 | 仅繁简差异 | - |
| 22 | `ent_ott_584050` | Hydrangea serrata | 澤八仙花 | 澤八仙花 | 仅繁简差异 | - |
| 23 | `ent_ott_603198` | Micropholis | 小鱗欖屬 | 小鱗欖屬 | 仅繁简差异 | - |
| 24 | `ent_ott_1058509` | Camellia sinensis | 茶樹 | 茶樹 | 仅繁简差异 | - |
| 25 | `ent_ott_587555` | Kalmia procumbens | 蔓山鵑 | 蔓山鵑 | 仅繁简差异 | - |
| 26 | `ent_ott_567253` | Vaccinium corymbosum | 北方高叢藍莓 | 北方高叢藍莓 | 仅繁简差异 | - |
| 27 | `ent_ott_920902` | Enkianthus campanulatus | 紅脈吊鐘花 | 紅脈吊鐘花 | 仅繁简差异 | - |
| 28 | `ent_ott_495951` | Tilia tomentosa | 銀毛椴 | 銀毛椴 | 仅繁简差异 | - |
| 29 | `ent_ott_433610` | Ceiba speciosa | 美人樹 | 美人樹 | 仅繁简差异 | - |
| 30 | `ent_ott_109362` | Shorea robusta | 娑羅樹 | 娑羅樹 | 仅繁简差异 | - |
| 31 | `ent_ott_833642` | Brassica oleracea | 抱子甘藍 | 抱子甘藍 | 仅繁简差异 | col_chinese_name |
| 32 | `ent_ott_951624` | Brassica oleracea var. gemmifera | 抱子甘藍 | 抱子甘藍 | 仅繁简差异 | - |
| 33 | `ent_ott_81281` | Lophostemon confertus | 紅膠木 | 紅膠木 | 仅繁简差异 | - |
| 34 | `ent_ott_113324` | Celtis sinensis | 朴樹 | 朴樹 | 仅繁简差异 | - |
| 35 | `ent_ott_923979` | Artocarpus altilis | 麵包樹 | 麵包樹 | 仅繁简差异 | - |
| 36 | `ent_ott_746756` | Prunus serrulata | 山櫻 | 山櫻 | 仅繁简差异 | - |
| 37 | `ent_ott_3903033` | Pyracantha koidzumii | 臺灣火刺木 | 臺灣火刺木 | 仅繁简差异 | - |
| 38 | `ent_ott_653070` | Crataegus monogyna | 單核山楂 | 單核山楂 | 仅繁简差异 | - |
| 39 | `ent_ott_691478` | Quercus shumardii | 沼澤紅橡 | 沼澤紅橡 | 仅繁简差异 | - |
| 40 | `ent_ott_494536` | Quercus coccinea | 北美鮮紅橡 | 北美鮮紅橡 | 仅繁简差异 | - |
| 41 | `ent_ott_452595` | Betula alleghaniensis | 黃樺 | 黃樺 | 仅繁简差异 | - |
| 42 | `ent_ott_5342279` | Bia | 尖尾褐環蝶屬 | 尖尾褐環蝶屬 | 仅繁简差异 | - |
| 43 | `ent_ott_7634537` | Hymenopus | 花螳螂屬 | 花螳螂屬 | 仅繁简差异 | - |
| 44 | `ent_ott_799964` | Dialium guianense | 圭亞那酸欖豆 | 圭亞那酸欖豆 | 仅繁简差异 | - |
| 45 | `ent_ott_1017871` | Hamadryas | 蛤蟆蛺蝶屬 | 蛤蟆蛺蝶屬 | 仅繁简差异 | - |
| 46 | `ent_ott_137936` | Xerophyllum tenax | 百合科旱葉百合屬 | 百合科旱葉百合屬 | 仅繁简差异 | - |
| 47 | `ent_ott_3948165` | Acrocomia intumescens | 馬卡烏巴 | 馬卡烏巴 | 仅繁简差异 | - |
| 48 | `ent_ott_174053` | Carex atrofusca | 暗褐薹草 | 暗褐薹草 | 仅繁简差异 | - |
| 49 | `ent_ott_178417` | Carex breviculmis | 青绿薹草 | 青绿薹草 | 仅繁简差异 | - |
| 50 | `ent_ott_287459` | Carex japonica | 日本薹草 | 日本薹草 | 仅繁简差异 | - |
| 51 | `ent_ott_304593` | Carex lanceolata | 大披针薹草 | 大披针薹草 | 仅繁简差异 | - |
| 52 | `ent_ott_3958847` | Carex satsumensis | 砂地薹草 | 砂地薹草 | 仅繁简差异 | - |
| 53 | `ent_ott_5325678` | Calisto | 線眼蝶屬 | 線眼蝶屬 | 仅繁简差异 | - |
| 54 | `ent_ott_1088891` | Convallaria majalis | 鈴蘭 | 鈴蘭 | 仅繁简差异 | - |
| 55 | `ent_ott_300565` | Corallorhiza maculata | 斑點珊瑚蘭 | 斑點珊瑚蘭 | 仅繁简差异 | - |
| 56 | `ent_ott_717709` | Polystachya neobenthamia | 香球蘭 | 香球蘭 | 仅繁简差异 | - |
| 57 | `ent_ott_836707` | Cypripedium fasciculatum | 簇生杓蘭 | 簇生杓蘭 | 仅繁简差异 | - |
| 58 | `ent_ott_162493` | Laurelia novae-zelandiae | 紐西蘭桂 | 紐西蘭桂 | 仅繁简差异 | - |
| 59 | `ent_ott_297724` | Aniba | 玫樟屬 | 玫樟屬 | 仅繁简差异 | - |
| 60 | `ent_ott_196082` | Cycas simplicipinna | 單羽蘇鐵 | 單羽蘇鐵 | 仅繁简差异 | - |
| 61 | `ent_ott_614459` | Zamiaceae | 澤米鐵科 | 澤米鐵科 | 仅繁简差异 | - |
| 62 | `ent_ott_994602` | Larix occidentalis | 西部落葉松 | 西部落葉松 | 仅繁简差异 | - |
| 63 | `ent_ott_693237` | Larix lyallii | 亞高山落葉松 | 亞高山落葉松 | 仅繁简差异 | - |
| 64 | `ent_ott_1095217` | Tsuga heterophylla | 美國西部鐵杉 | 美國西部鐵杉 | 仅繁简差异 | - |
| 65 | `ent_ott_684213` | Taxus | 紅豆杉屬 | 紅豆杉屬 | 仅繁简差异 | - |
| 66 | `ent_ott_684215` | Taxus baccata | 歐洲紅豆杉 | 歐洲紅豆杉 | 仅繁简差异 | - |
| 67 | `ent_ott_614421` | Nephrolepis cordifolia | 腎蕨 | 腎蕨 | 仅繁简差异 | - |
| 68 | `ent_ott_764276` | Culcita | 墊囊蕨科 | 墊囊蕨科 | 仅繁简差异 | - |
| 69 | `ent_ott_769675` | Anthoceros | 角苔屬 | 角苔屬 | 仅繁简差异 | - |
| 70 | `ent_ott_688226` | Dendroceros | 樹角苔屬 | 樹角苔屬 | 仅繁简差异 | - |
| 71 | `ent_ott_734789` | Hylocomium | 塔苔屬 | 塔苔屬 | 仅繁简差异 | - |
| 72 | `ent_ott_5028` | Leptodon | 美洲鳶屬 | 美洲鳶屬 | 仅繁简差异 | - |
| 73 | `ent_ott_7570036` | Heterodon | 豬鼻蛇屬 | 豬鼻蛇屬 | 仅繁简差异 | - |
| 74 | `ent_ott_494513` | Ascotaiwania lignicola | 木生臺灣子囊菌 | 木生臺灣子囊菌 | 仅繁简差异 | - |
| 75 | `ent_ott_3704027` | Acremoniella atra | 黑色小枝頂孢菌 | 黑色小枝頂孢菌 | 仅繁简差异 | - |
| 76 | `ent_ott_183724` | Aciculosporium take | 竹叢枝病菌 | 竹叢枝病菌 | 仅繁简差异 | - |
| 77 | `ent_ott_908827` | Epichloe | 香柱菌屬 | 香柱菌屬 | 仅繁简差异 | - |
| 78 | `ent_ott_592037` | Aschersonia cubensis | 小蕉座座殼孢 | 小蕉座座殼孢 | 仅繁简差异 | - |
| 79 | `ent_ott_5481312` | Aschersonia aleyrodis | 粉虱座殼孢 | 粉虱座殼孢 | 仅繁简差异 | - |
| 80 | `ent_ott_449258` | Acremonium charticola | 薄狀枝頂孢菌 | 薄狀枝頂孢菌 | 仅繁简差异 | - |
| 81 | `ent_ott_303595` | Acremonium zonatum | 環帶狀枝頂孢菌 | 環帶狀枝頂孢菌 | 仅繁简差异 | - |
| 82 | `ent_ott_4060314` | Arxiella terrestris | 土棲小船形孢菌 | 土棲小船形孢菌 | 仅繁简差异 | - |
| 83 | `ent_ott_4060369` | Acumispora biseptata | 雙隔膜漸尖孢菌 | 雙隔膜漸尖孢菌 | 仅繁简差异 | - |
| 84 | `ent_ott_4060368` | Acumispora phragmospora | 多隔膜漸尖孢菌 | 多隔膜漸尖孢菌 | 仅繁简差异 | - |
| 85 | `ent_ott_4060370` | Acumispora uniseptata | 單膈膜漸尖孢菌 | 單膈膜漸尖孢菌 | 仅繁简差异 | - |
| 86 | `ent_ott_4060372` | Amphichaetella echinata | 針狀雙剛毛孢菌 | 針狀雙剛毛孢菌 | 仅繁简差异 | - |
| 87 | `ent_ott_4060391` | Alpakesa taiwanensis | 臺灣孢頂附絲孢菌 | 臺灣孢頂附絲孢菌 | 仅繁简差异 | - |
| 88 | `ent_ott_4060233` | Acrodictys bambusicola | 喜竹磚格頂生孢菌 | 喜竹磚格頂生孢菌 | 仅繁简差异 | - |
| 89 | `ent_ott_3694096` | Anthostomella taiwanensis | 臺灣小花口殼菌 | 臺灣小花口殼菌 | 仅繁简差异 | - |
| 90 | `ent_ott_3694264` | Anthostomella taiwaniana | 臺灣長孢小花口殼菌 | 臺灣長孢小花口殼菌 | 仅繁简差异 | - |
| 91 | `ent_ott_4048258` | Amazonia peregrina | 外來雙孢黴菌 | 外來雙孢黴菌 | 仅繁简差异 | - |
| 92 | `ent_ott_4060983` | Herpomyces | 二托菌屬 | 二托菌屬 | 仅繁简差异 | - |
| 93 | `ent_ott_4068536` | Acantharia chaetomoides | 茸毛刺墊腔菌 | 茸毛刺墊腔菌 | 仅繁简差异 | - |
| 94 | `ent_ott_899898` | Alternaria crassa | 厚寬鏈隔孢菌 | 厚寬鏈隔孢菌 | 仅繁简差异 | - |
| 95 | `ent_ott_348584` | Alternaria porri | 孔洞鏈隔孢菌 | 孔洞鏈隔孢菌 | 仅繁简差异 | - |
| 96 | `ent_ott_743205` | Alternaria passiflorae | 西番蓮鏈隔孢菌 | 西番蓮鏈隔孢菌 | 仅繁简差异 | - |
| 97 | `ent_ott_1011965` | Alternaria ricini | 蓖麻鏈隔孢菌 | 蓖麻鏈隔孢菌 | 仅繁简差异 | - |
| 98 | `ent_ott_5319256` | Acrogenospora sphaerocephala | 頭球狀頂生孢菌 | 頭球狀頂生孢菌 | 仅繁简差异 | - |
| 99 | `ent_ott_698877` | Hysterographium fraxini | 白臘樹縫裂殼菌 | 白臘樹縫裂殼菌 | 仅繁简差异 | - |
| 100 | `ent_ott_936537` | Arthrobotrys conoides | 錐狀節叢孢菌 | 錐狀節叢孢菌 | 仅繁简差异 | - |
| 101 | `ent_ott_936535` | Arthrobotrys dactyloides | 指狀節叢孢菌 | 指狀節叢孢菌 | 仅繁简差异 | - |
| 102 | `ent_ott_808920` | Arthrobotrys musiformis | 磚隔節叢孢菌 | 磚隔節叢孢菌 | 仅繁简差异 | - |
| 103 | `ent_ott_306156` | Ascobolus immersus | 埋糞盤菌 | 埋糞盤菌 | 仅繁简差异 | - |
| 104 | `ent_ott_3791391` | Ascobolus lignatilis | 木生糞盤菌 | 木生糞盤菌 | 仅繁简差异 | - |
| 105 | `ent_ott_864072` | Ascobolus lineolatus | 細紋糞盤菌 | 細紋糞盤菌 | 仅繁简差异 | - |
| 106 | `ent_ott_3791400` | Ascobolus mancus | 矮糞盤菌 | 矮糞盤菌 | 仅繁简差异 | - |
| 107 | `ent_ott_3790830` | Ascodesmis microscopica | 微瓶束盤菌 | 微瓶束盤菌 | 仅繁简差异 | - |
| 108 | `ent_ott_3790837` | Ascodesmis porcina | 豬瓶束盤菌 | 豬瓶束盤菌 | 仅繁简差异 | - |
| 109 | `ent_ott_377463` | Ascodesmis nigricans | 黑瓶束盤菌 | 黑瓶束盤菌 | 仅繁简差异 | - |
| 110 | `ent_ott_16914` | Ascodesmis sphaerospora | 球孢瓶束盤菌 | 球孢瓶束盤菌 | 仅繁简差异 | - |
| 111 | `ent_ott_3793961` | Anthracobia maurilabra | 紅火盤菌 | 紅火盤菌 | 仅繁简差异 | - |
| 112 | `ent_ott_926391` | Amylosporus campbellii | 嵌貝澱粉孢菌 | 嵌貝澱粉孢菌 | 仅繁简差异 | - |
| 113 | `ent_ott_760929` | Russula emetica | 毒紅菇 | 毒紅菇 | 仅繁简差异 | - |
| 114 | `ent_ott_3803617` | Haddowia | 雞冠孢芝屬 | 雞冠孢芝屬 | 仅繁简差异 | - |
| 115 | `ent_ott_564405` | Agaricus bisporus | 雙孢蘑菇 | 雙孢蘑菇 | 仅繁简差异 | - |
| 116 | `ent_ott_1036234` | Clavulinopsis laeticolor | 悅色擬鎖瑚菌 | 悅色擬鎖瑚菌 | 仅繁简差异 | - |
| 117 | `ent_ott_58508` | Agrocybe paludosa | 沼生田頭菇 | 沼生田頭菇 | 仅繁简差异 | - |
| 118 | `ent_ott_426391` | Puccinia tanaceti | 艾菊柄銹菌 | 艾菊柄銹菌 | 仅繁简差异 | - |
| 119 | `ent_ott_3847371` | Aecidium prolixum | 遠伸銹孢銹菌 | 遠伸銹孢銹菌 | 仅繁简差异 | - |
| 120 | `ent_ott_138164` | Harpellales | 鉤孢毛菌目 | 鉤孢毛菌目 | 仅繁简差异 | - |
| 121 | `ent_ott_236005` | Allomyces arbusculus | 樹狀異水黴 | 樹狀異水黴 | 仅繁简差异 | - |
| 122 | `ent_ott_236007` | Allomyces javanicus | 爪哇異水黴 | 爪哇異水黴 | 仅繁简差异 | - |
| 123 | `ent_ott_236003` | Allomyces moniliformis | 串珠狀異水黴 | 串珠狀異水黴 | 仅繁简差异 | - |
| 124 | `ent_ott_236004` | Allomyces neomoniliformis | 新串珠狀異水黴 | 新串珠狀異水黴 | 仅繁简差异 | - |
| 125 | `ent_ott_747547` | Allomyces reticulatus | 網紋異水黴 | 網紋異水黴 | 仅繁简差异 | - |
| 126 | `ent_ott_503859` | Allochytridium expandens | 膨大異壺菌 | 膨大異壺菌 | 仅繁简差异 | - |
| 127 | `ent_ott_176715` | Hydnophora | 碓珊瑚屬 | 碓珊瑚屬 | 仅繁简差异 | - |
| 128 | `ent_ott_404483` | Aurelia | 海月水母屬 | 海月水母屬 | 仅繁简差异 | - |
| 129 | `ent_ott_747873` | Lepus saxatilis | 藪兔 | 藪兔 | 仅繁简差异 | - |
| 130 | `ent_ott_630990` | Sciurinae | 松鼠亞科 | 松鼠亞科 | 仅繁简差异 | - |
| 131 | `ent_ott_970408` | Xerinae | 非洲地松鼠亞科 | 非洲地松鼠亞科 | 仅繁简差异 | - |
| 132 | `ent_ott_323053` | Arctocebus | 金熊猴屬 | 金熊猴屬 | 仅繁简差异 | - |
| 133 | `ent_ott_417957` | Pan | 黑猩猩屬 | 黑猩猩屬 | 仅繁简差异 | - |
| 134 | `ent_ott_417949` | Pongo | 猩猩屬 | 猩猩屬 | 仅繁简差异 | - |
| 135 | `ent_ott_166552` | Hylobates | 長臂猿屬 | 長臂猿屬 | 仅繁简差异 | - |
| 136 | `ent_ott_995038` | Hylobates lar | 馬來白掌長臂猿 | 馬來白掌長臂猿 | 仅繁简差异 | col_chinese_name |
| 137 | `ent_ott_96938` | Hylobates lar carpenteri | 卡氏白掌長臂猿 | 卡氏白掌長臂猿 | 仅繁简差异 | - |
| 138 | `ent_ott_96940` | Hylobates lar lar | 馬來白掌長臂猿 | 馬來白掌長臂猿 | 仅繁简差异 | - |
| 139 | `ent_ott_96941` | Hylobates lar entelloides | 中部白掌長臂猿 | 中部白掌長臂猿 | 仅繁简差异 | - |
| 140 | `ent_ott_721473` | Trachypithecus | 烏葉猴屬 | 烏葉猴屬 | 仅繁简差异 | - |
| 141 | `ent_ott_547162` | Semnopithecus | 長尾葉猴屬 | 長尾葉猴屬 | 仅繁简差异 | - |
| 142 | `ent_ott_933322` | Tarsiidae | 眼鏡猴科 | 眼鏡猴科 | 仅繁简差异 | - |
| 143 | `ent_ott_4943694` | Oxypterus | 蒙吉托怪魚 | 蒙吉托怪魚 | 仅繁简差异 | - |
| 144 | `ent_ott_460519` | Cervus | 鹿屬 | 鹿屬 | 仅繁简差异 | - |
| 145 | `ent_ott_510759` | Lama | 羊駝屬 | 羊駝屬 | 仅繁简差异 | - |
| 146 | `ent_ott_131160` | Mustelinae | 鼬亞科 | 鼬亞科 | 仅繁简差异 | - |
| 147 | `ent_ott_5686` | Paradoxurinae | 棕櫚貍亞科 | 棕櫚貍亞科 | 仅繁简差异 | - |
| 148 | `ent_ott_442049` | Lynx pardinus | 伊比利亞猞猁 | 伊比利亞猞猁 | 仅繁简差异 | - |
| 149 | `ent_ott_563163` | Felis silvestris | 野貓 | 野貓 | 仅繁简差异 | - |
| 150 | `ent_ott_563151` | Panthera leo | 獅 | 亚洲狮 | Wikidata 名录 | - |
| 151 | `ent_ott_1068212` | Equus zebra | 哈特曼山斑馬 | 哈特曼山斑馬 | 仅繁简差异 | col_chinese_name |
| 152 | `ent_ott_772646` | Equus zebra hartmannae | 哈特曼山斑馬 | 哈特曼山斑馬 | 仅繁简差异 | - |
| 153 | `ent_ott_842479` | Harpiocephalus | 毛翼管鼻蝠屬 | 毛翼管鼻蝠屬 | 仅繁简差异 | - |
| 154 | `ent_ott_5835530` | Rhinopoma hadramauticum | 葉門鼠尾蝠 | 葉門鼠尾蝠 | 仅繁简差异 | - |
| 155 | `ent_ott_351794` | Centurio | 襞面蝠屬 | 襞面蝠屬 | 仅繁简差异 | - |
| 156 | `ent_ott_222358` | Talpidae | 鼴科 | 鼴科 | 仅繁简差异 | - |
| 157 | `ent_ott_3607227` | Eritreum | 厄利垂亚象属 | 厄利垂亚象属 | 仅繁简差异 | site_trees |
| 158 | `ent_ott_189953` | Lygosominae | 蝘蜓亞科 | 蝘蜓亞科 | 仅繁简差异 | - |
| 159 | `ent_ott_427279` | Uta | 側斑鬣蜥 | 側斑鬣蜥 | 仅繁简差异 | - |
| 160 | `ent_ott_608971` | Iguana | 美洲鬣蜥屬 | 美洲鬣蜥屬 | 仅繁简差异 | - |
| 161 | `ent_ott_233687` | Typhlophis squamosus | 特立尼達盲蛇 | 特立尼達盲蛇 | 仅繁简差异 | - |
| 162 | `ent_ott_4126120` | Helminthophis | 大盲蛇屬 | 大盲蛇屬 | 仅繁简差异 | - |
| 163 | `ent_ott_4119771` | Tetracheilostoma bilineatum | 雙線細盲蛇 | 雙線細盲蛇 | 仅繁简差异 | - |
| 164 | `ent_ott_294900` | Naja multifasciata | 異眼鏡蛇 | 異眼鏡蛇 | 仅繁简差异 | - |
| 165 | `ent_ott_15715` | Micrelaps | 微蛇屬 | 微蛇屬 | 仅繁简差异 | - |
| 166 | `ent_ott_1044808` | Polemon | 草地蛇屬 | 草地蛇屬 | 仅繁简差异 | - |
| 167 | `ent_ott_1044812` | Xenocalamus | 羽吻蛇屬 | 羽吻蛇屬 | 仅繁简差异 | - |
| 168 | `ent_ott_18031` | Atheris | 樹蝰屬 | 樹蝰屬 | 仅繁简差异 | - |
| 169 | `ent_ott_1034159` | Bitis xeropaga | 沙漠噝蝰 | 沙漠噝蝰 | 仅繁简差异 | - |
| 170 | `ent_ott_548995` | Hypnale | 瘤鼻蝮屬 | 瘤鼻蝮屬 | 仅繁简差异 | - |
| 171 | `ent_ott_4121601` | Trachischium fuscum | 紅點坭蛇 | 紅點坭蛇 | 仅繁简差异 | - |
| 172 | `ent_ott_107027` | Thamnophis sirtalis | 束帶蛇 | 束帶蛇 | 仅繁简差异 | - |
| 173 | `ent_ott_1082137` | Regina | 女王蛇屬 | 女王蛇屬 | 仅繁简差异 | - |
| 174 | `ent_ott_959121` | Gyalopion | 鷹鼻蛇屬 | 鷹鼻蛇屬 | 仅繁简差异 | - |
| 175 | `ent_ott_405957` | Heterodon | 豬鼻蛇屬 | 豬鼻蛇屬 | 仅繁简差异 | - |
| 176 | `ent_ott_632192` | Hydrodynastes | 水王蛇屬 | 水王蛇屬 | 仅繁简差异 | - |
| 177 | `ent_ott_769298` | Cerberus | 波加丹蛇屬 | 波加丹蛇屬 | 仅繁简差异 | - |
| 178 | `ent_ott_764397` | Boa | 蚺屬 | 蚺屬 | 仅繁简差异 | - |
| 179 | `ent_ott_264450` | Charina | 橡皮蚺屬 | 橡皮蚺屬 | 仅繁简差异 | - |
| 180 | `ent_ott_4120257` | Rhinophis sanguineus | 紅腹銼尾蛇 | 紅腹銼尾蛇 | 仅繁简差异 | - |
| 181 | `ent_ott_907414` | Melanophidium | 頦溝蛇屬 | 頦溝蛇屬 | 仅繁简差异 | - |
| 182 | `ent_ott_4120333` | Platyplectrurus | 扁槌蛇屬 | 扁槌蛇屬 | 仅繁简差异 | - |
| 183 | `ent_ott_4120338` | Plectrurus | 槌尾蛇屬 | 槌尾蛇屬 | 仅繁简差异 | - |
| 184 | `ent_ott_873990` | Zenaida auriculata | 斑頰哀鴿 | 斑頰哀鴿 | 仅繁简差异 | - |
| 185 | `ent_ott_704538` | Campephilus guatemalensis | 淡嘴啄木鳥 | 淡嘴啄木鳥 | 仅繁简差异 | - |
| 186 | `ent_ott_3600581` | Eriocnemis isabellae | 飾領蓬腿蜂鳥 | 飾領蓬腿蜂鳥 | 仅繁简差异 | - |
| 187 | `ent_ott_3596451` | Corythornis | 科里翠鳥屬 | 科里翠鳥屬 | 仅繁简差异 | - |
| 188 | `ent_ott_316997` | Gymnogyps | 加州兀鷲屬 | 加州兀鷲屬 | 仅繁简差异 | - |
| 189 | `ent_ott_1857` | Ictinaetus | 林鵰属 | 林鵰属 | 仅繁简差异 | - |
| 190 | `ent_ott_677104` | Leptodon | 美洲鳶屬 | 美洲鳶屬 | 仅繁简差异 | - |
| 191 | `ent_ott_154126` | Pagophila eburnea | 象牙鷗 | 象牙鷗 | 仅繁简差异 | - |
| 192 | `ent_ott_332001` | Jacana | 美洲水雉屬 | 美洲水雉屬 | 仅繁简差异 | - |
| 193 | `ent_ott_484896` | Galbula | 鶲鴷屬 | 鶲鴷屬 | 仅繁简差异 | - |
| 194 | `ent_ott_1095262` | Contopus cooperi | 綠脅綠霸鶲 | 綠脅綠霸鶲 | 仅繁简差异 | - |
| 195 | `ent_ott_1019855` | Megaxenops parnaguae | 大彎嘴雀 | 大彎嘴雀 | 仅繁简差异 | - |
| 196 | `ent_ott_96367` | Turdus olivaceus | 橄欖鶇 | 橄欖鶇 | 仅繁简差异 | - |
| 197 | `ent_ott_843515` | Promerops cafer | 開普頓雁 | 開普頓雁 | 仅繁简差异 | - |
| 198 | `ent_ott_5857353` | Leiothlypis | 雷奧蟲森鶯屬 | 雷奧蟲森鶯屬 | 仅繁简差异 | - |
| 199 | `ent_ott_3597367` | Hemignathus lucidus | 短嘴導顎雀 | 短嘴導顎雀 | 仅繁简差异 | - |
| 200 | `ent_ott_515125` | Laniarius atrococcineus | 紅胸黑鵙 | 紅胸黑鵙 | 仅繁简差异 | - |
| 201 | `ent_ott_246460` | Nestor | 啄羊鸚鵡屬 | 啄羊鸚鵡屬 | 仅繁简差异 | - |
| 202 | `ent_ott_864236` | Psittacula columboides | 馬拉巴環頸鸚鵡 | 馬拉巴環頸鸚鵡 | 仅繁简差异 | - |
| 203 | `ent_ott_589927` | Crypturellus erythropus | 哥倫比亞穴䳍 | 哥倫比亞穴䳍 | 仅繁简差异 | col_chinese_name |
| 204 | `ent_ott_6158319` | Haya | 何耶龍屬 | 何耶龍屬 | 仅繁简差异 | - |
| 205 | `ent_ott_243403` | Dermochelys coriacea | 棱皮龜 | 棱皮龜 | 仅繁简差异 | - |
| 206 | `ent_ott_284917` | Chelonoidis niger | 加拉帕戈斯象龜 | 加拉帕戈斯象龜 | 仅繁简差异 | - |
| 207 | `ent_ott_733087` | Emys | 澤龜屬 | 澤龜屬 | 仅繁简差异 | - |
| 208 | `ent_ott_608023` | Trachemys decorata | 海地彩龜 | 海地彩龜 | 仅繁简差异 | - |
| 209 | `ent_ott_5332409` | Micropholis | 小鱗欖屬 | 小鱗欖屬 | 仅繁简差异 | - |
| 210 | `ent_ott_3621406` | Neoceratodontidae | 新角齒魚科 | 新角齒魚科 | 仅繁简差异 | - |
| 211 | `ent_ott_378900` | Acipenser medirostris | 中吻鱘 | 中吻鱘 | 仅繁简差异 | - |
| 212 | `ent_ott_378925` | Acipenser transmontanus | 美國白鱘 | 美國白鱘 | 仅繁简差异 | - |
| 213 | `ent_ott_747290` | Synaphobranchus affinis | 合鰓鰻 | 合鰓鰻 | 仅繁简差异 | - |
| 214 | `ent_ott_245578` | Avocettina infans | 喙吻鰻 | 喙吻鰻 | 仅繁简差异 | - |
| 215 | `ent_ott_157656` | Coregonus nasus | 寬鼻白鮭 | 寬鼻白鮭 | 仅繁简差异 | - |
| 216 | `ent_ott_567666` | Coregonus maraena | 衰白鮭 | 衰白鮭 | 仅繁简差异 | - |
| 217 | `ent_ott_730762` | Oncorhynchus tshawytscha | 帝王鮭 | 帝王鮭 | 仅繁简差异 | - |
| 218 | `ent_ott_198550` | Salmo labrax | 黑海鱒 | 黑海鱒 | 仅繁简差异 | - |
| 219 | `ent_ott_531240` | Myripristis | 锯鱗鱼属 | 锯鱗鱼属 | 仅繁简差异 | - |
| 220 | `ent_ott_183856` | Holocentrus | 真鰃屬 | 真鰃屬 | 仅繁简差异 | - |
| 221 | `ent_ott_493182` | Hoplostethus | 胸棘鯛屬 | 胸棘鯛屬 | 仅繁简差异 | - |
| 222 | `ent_ott_7651577` | Flexor | 屈肌喉盤魚 | 屈肌喉盤魚 | 仅繁简差异 | - |
| 223 | `ent_ott_3639269` | Clinoporus | 斜孔胎䲁 | 斜孔胎䲁 | 仅繁简差异 | - |
| 224 | `ent_ott_3641009` | Atherion africanum | 非洲細銀漢魚 | 非洲細銀漢魚 | 仅繁简差异 | - |
| 225 | `ent_ott_296891` | Iso | 浪花魚屬 | 浪花魚屬 | 仅繁简差异 | - |
| 226 | `ent_ott_3641626` | Anablepsoides speciosus | 燦擬四眼鱂 | 燦擬四眼鱂 | 仅繁简差异 | - |
| 227 | `ent_ott_48800` | Hyporhamphus | 下鱵魚屬 | 下鱵魚屬 | 仅繁简差异 | - |
| 228 | `ent_ott_681510` | Herichthys tamasopoensis | 橫帶德州麗魚 | 橫帶德州麗魚 | 仅繁简差异 | - |
| 229 | `ent_ott_681515` | Herichthys minckleyi | 邁氏德州麗魚 | 邁氏德州麗魚 | 仅繁简差异 | - |
| 230 | `ent_ott_722212` | Herichthys labridens | 厚唇德州麗魚 | 厚唇德州麗魚 | 仅繁简差异 | - |
| 231 | `ent_ott_246417` | Herichthys steindachneri | 斯氏德州麗魚 | 斯氏德州麗魚 | 仅繁简差异 | - |
| 232 | `ent_ott_434270` | Nannacara adoketa | 花臉矮麗魚 | 花臉矮麗魚 | 仅繁简差异 | - |
| 233 | `ent_ott_288087` | Tilapia | 非鯽屬 | 非鯽屬 | 仅繁简差异 | - |
| 234 | `ent_ott_441861` | Neoglyphidodon oxyodon | 尖齒新箭雀鯛 | 尖齒新箭雀鯛 | 仅繁简差异 | - |
| 235 | `ent_ott_652163` | Hemicaranx | 半鰺屬 | 半鰺屬 | 仅繁简差异 | - |
| 236 | `ent_ott_211357` | Trichopodus trichopterus | 三星攀鱸 | 三星攀鱸 | 仅繁简差异 | - |
| 237 | `ent_ott_754864` | Helostoma | 沼口魚屬 | 沼口魚屬 | 仅繁简差异 | - |
| 238 | `ent_ott_146304` | Hephaestus | 弱棘鯻屬 | 弱棘鯻屬 | 仅繁简差异 | - |
| 239 | `ent_ott_5924507` | Cirrhitoidea | 䱵總科 | 䱵總科 | 仅繁简差异 | - |
| 240 | `ent_ott_726672` | Himantolophus | 鞭冠鮟鱇屬 | 鞭冠鮟鱇屬 | 仅繁简差异 | - |
| 241 | `ent_ott_552622` | Himantolophus groenlandicus | 疏刺角鮟鱇 | 疏刺角鮟鱇 | 仅繁简差异 | - |
| 242 | `ent_ott_1079083` | Centrophryne spinulosa | 刺鮟鱇科 | 刺鮟鱇科 | 仅繁简差异 | - |
| 243 | `ent_ott_583647` | Lophius | 鮟鱇属 | 鮟鱇属 | 仅繁简差异 | - |
| 244 | `ent_ott_203288` | Halieutichthys | 副棘茄魚屬 | 副棘茄魚屬 | 仅繁简差异 | - |
| 245 | `ent_ott_540399` | Champsodontidae | 鱷齒鱚科 | 鱷齒鱚科 | 仅繁简差异 | - |
| 246 | `ent_ott_3639724` | Hemerocoetes | 雙犁魚屬 | 雙犁魚屬 | 仅繁简差异 | - |
| 247 | `ent_ott_276160` | Gymnocranius grandoculis | 藍線裸頂鯛 | 藍線裸頂鯛 | 仅繁简差异 | - |
| 248 | `ent_ott_830765` | Siganus guttatus | 點藍子魚 | 點藍子魚 | 仅繁简差异 | - |
| 249 | `ent_ott_137642` | Epinephelus hexagonatus | 六角石斑魚 | 六角石斑魚 | 仅繁简差异 | - |
| 250 | `ent_ott_704743` | Epinephelus epistictus | 小紋石斑魚 | 小紋石斑魚 | 仅繁简差异 | - |
| 251 | `ent_ott_1048369` | Epinephelus latifasciatus | 寬帶石斑魚 | 寬帶石斑魚 | 仅繁简差异 | - |
| 252 | `ent_ott_641693` | Epinephelus ongus | 紋波石斑魚 | 紋波石斑魚 | 仅繁简差异 | - |
| 253 | `ent_ott_624546` | Epinephelus coeruleopunctatus | 藍點石斑魚 | 藍點石斑魚 | 仅繁简差异 | - |
| 254 | `ent_ott_1067729` | Zingel | 金吉鱸屬 | 金吉鱸屬 | 仅繁简差异 | - |
| 255 | `ent_ott_557675` | Sander | 梭吻鱸屬 | 梭吻鱸屬 | 仅繁简差异 | - |
| 256 | `ent_ott_353326` | Atrobucca nibe | 黑姑魚 | 黑姑魚 | 仅繁简差异 | - |
| 257 | `ent_ott_81565` | Centropyge tibicen | 白斑刺尻魚 | 白斑刺尻魚 | 仅繁简差异 | - |
| 258 | `ent_ott_599906` | Platycephalus indicus | 印度鯒 | 印度鯒 | 仅繁简差异 | - |
| 259 | `ent_ott_78403` | Hoplichthys | 針鯒屬 | 針鯒屬 | 仅繁简差异 | - |
| 260 | `ent_ott_3632392` | Scorpaena izensis | 伊豆鮋 | 伊豆鮋 | 仅繁简差异 | - |
| 261 | `ent_ott_3631985` | Eumicrotremus fedorovi | 費氏真圓鰭魚 | 費氏真圓鰭魚 | 仅繁简差异 | - |
| 262 | `ent_ott_996489` | Cottus asper | 多棘杜父魚 | 多棘杜父魚 | 仅繁简差异 | - |
| 263 | `ent_ott_99188` | Cantherhines pardalis | 細斑前孔魨 | 細斑前孔魨 | 仅繁简差异 | - |
| 264 | `ent_ott_1090846` | Canthidermis maculata | 疣鱗魨 | 疣鱗魨 | 仅繁简差异 | - |
| 265 | `ent_ott_419736` | Chlorurus microrhinos | 小鼻綠鸚嘴魚 | 小鼻綠鸚嘴魚 | 仅繁简差异 | - |
| 266 | `ent_ott_419750` | Chlorurus japanensis | 日本綠鸚嘴魚 | 日本綠鸚嘴魚 | 仅繁简差异 | - |
| 267 | `ent_ott_1041708` | Chlorurus oedema | 疣鸚哥魚 | 疣鸚哥魚 | 仅繁简差异 | - |
| 268 | `ent_ott_3636541` | Xyrichtys javanicus | 爪哇連鰭唇魚 | 爪哇連鰭唇魚 | 仅繁简差异 | - |
| 269 | `ent_ott_282833` | Priacanthus hamrur | 寶石大眼鯛 | 寶石大眼鯛 | 仅繁简差异 | - |
| 270 | `ent_ott_799231` | Apsilus | 絲鰭笛鯛屬 | 絲鰭笛鯛屬 | 仅繁简差异 | - |
| 271 | `ent_ott_515526` | Caesio xanthonota | 黃背梅鯛 | 黃背梅鯛 | 仅繁简差异 | - |
| 272 | `ent_ott_3633548` | Lutjanus rufolineatus | 黃線笛鯛 | 黃線笛鯛 | 仅繁简差异 | - |
| 273 | `ent_ott_316795` | Chaetodon semeion | 點綴蝴蝶魚 | 點綴蝴蝶魚 | 仅繁简差异 | - |
| 274 | `ent_ott_766696` | Chaetodon punctatofasciatus | 點斑橫帶蝴蝶魚 | 點斑橫帶蝴蝶魚 | 仅繁简差异 | - |
| 275 | `ent_ott_750600` | Heniochus varius | 黑身立旗鯛 | 黑身立旗鯛 | 仅繁简差异 | - |
| 276 | `ent_ott_3630484` | Halophryne | 小孔蟾魚屬 | 小孔蟾魚屬 | 仅繁简差异 | - |
| 277 | `ent_ott_475644` | Ostorhinchus flagelliferus | 絲鰭鸚竺鯛 | 絲鰭鸚竺鯛 | 仅繁简差异 | - |
| 278 | `ent_ott_3634958` | Lepidamia kalosoma | 美身多鱗天竺鯛 | 美身多鱗天竺鯛 | 仅繁简差异 | - |
| 279 | `ent_ott_3634941` | Jaydia melanopus | 暗鰭天竺鯛 | 暗鰭天竺鯛 | 仅繁简差异 | - |
| 280 | `ent_ott_461306` | Sicyopus zosterophorus | 環帶瓢眼鰕虎魚 | 環帶瓢眼鰕虎魚 | 仅繁简差异 | - |
| 281 | `ent_ott_534053` | Gobius | 鰕虎鱼属 | 鰕虎鱼属 | 仅繁简差异 | - |
| 282 | `ent_ott_806544` | Priolepis cincta | 十二條鋸鱗鰕虎 | 十二條鋸鱗鰕虎 | 仅繁简差异 | - |
| 283 | `ent_ott_98394` | Tridentiger | 缟鰕虎鱼属 | 缟鰕虎鱼属 | 仅繁简差异 | - |
| 284 | `ent_ott_266400` | Scomberomorus tritor | 西非馬鮫 | 西非馬鮫 | 仅繁简差异 | - |
| 285 | `ent_ott_308770` | Sarda | 齿鰆属 | 齿鰆属 | 仅繁简差异 | - |
| 286 | `ent_ott_1050724` | Pseudupeneus | 擬緋鯉屬 | 擬緋鯉屬 | 仅繁简差异 | - |
| 287 | `ent_ott_3642263` | Histiogamphelus | 嵴吻海龍屬 | 嵴吻海龍屬 | 仅繁简差异 | - |
| 288 | `ent_ott_495928` | Hypselognathus | 管吻海龍屬 | 管吻海龍屬 | 仅繁简差异 | - |
| 289 | `ent_ott_3630543` | Physiculus andriashevi | 安氏小褐鱈 | 安氏小褐鱈 | 仅繁简差异 | - |
| 290 | `ent_ott_3630512` | Gaidropsarus granti | 格氏三鬚鱈 | 格氏三鬚鱈 | 仅繁简差异 | - |
| 291 | `ent_ott_609988` | Gaidropsarus vulgaris | 短鰭三鬚鱈 | 短鰭三鬚鱈 | 仅繁简差异 | - |
| 292 | `ent_ott_933408` | Gaidropsarus argentatus | 銀三鬚鱈 | 銀三鬚鱈 | 仅繁简差异 | - |
| 293 | `ent_ott_1088183` | Gaidropsarus mediterraneus | 地中海三鬚鱈 | 地中海三鬚鱈 | 仅繁简差异 | - |
| 294 | `ent_ott_3630516` | Gaidropsarus insularum | 長鰭三鬚鱈 | 長鰭三鬚鱈 | 仅繁简差异 | - |
| 295 | `ent_ott_3630508` | Gaidropsarus parini | 巴氏三鬚鱈 | 巴氏三鬚鱈 | 仅繁简差异 | - |
| 296 | `ent_ott_400678` | Ventrifossa garmani | 加曼氏凹腹鱈 | 加曼氏凹腹鱈 | 仅繁简差异 | - |
| 297 | `ent_ott_3630805` | Ventrifossa nigrodorsalis | 黑背鰭凹腹鱈 | 黑背鰭凹腹鱈 | 仅繁简差异 | - |
| 298 | `ent_ott_3630696` | Coelorinchus cingulatus | 橫帶腔吻鱈 | 橫帶腔吻鱈 | 仅繁简差异 | - |
| 299 | `ent_ott_3630897` | Trachyrincus helolepis | 智利顳孔鱈 | 智利顳孔鱈 | 仅繁简差异 | - |
| 300 | `ent_ott_130636` | Zacco | 鱲属 | 鱲属 | 仅繁简差异 | - |
| 301 | `ent_ott_122741` | Gobio macrocephalus | 大头鮈 | 大头鮈 | 仅繁简差异 | - |
| 302 | `ent_ott_310587` | Crossocheilus reticulatus | 网纹繐唇鲃 | 网纹繐唇鲃 | 仅繁简差异 | - |
| 303 | `ent_ott_541558` | Cyprinus pellegrini | 大頭鯉 | 大頭鯉 | 仅繁简差异 | - |
| 304 | `ent_ott_421037` | Rutilus rutilus | 湖擬鯉 | 湖擬鯉 | 仅繁简差异 | - |
| 305 | `ent_ott_177927` | Rhinogobio typus | 吻鮈 | 吻鮈 | 仅繁简差异 | - |
| 306 | `ent_ott_915927` | Ladislavia taczanowskii | 平口鮈 | 平口鮈 | 仅繁简差异 | - |
| 307 | `ent_ott_24457` | Tor | 結魚屬 | 結魚屬 | 仅繁简差异 | - |
| 308 | `ent_ott_303757` | Saurogobio dabryi | 蛇鮈 | 蛇鮈 | 仅繁简差异 | - |
| 309 | `ent_ott_344701` | Saurogobio immaculatus | 无斑蛇鮈 | 无斑蛇鮈 | 仅繁简差异 | - |
| 310 | `ent_ott_320150` | Garra imberba | 無鬚墨頭魚 | 無鬚墨頭魚 | 仅繁简差异 | - |
| 311 | `ent_ott_19429` | Squalidus argentatus | 銀鮈 | 銀鮈 | 仅繁简差异 | - |
| 312 | `ent_ott_3626124` | Squalidus minor | 小银鮈 | 小银鮈 | 仅繁简差异 | - |
| 313 | `ent_ott_3626717` | Hemiculter tchangi | 張氏鰶 | 張氏鰶 | 仅繁简差异 | - |
| 314 | `ent_ott_363882` | Paracanthobrama guichenoti | 似刺鯿鮈 | 似刺鯿鮈 | 仅繁简差异 | - |
| 315 | `ent_ott_844397` | Discogobio macrophysallidos | 長鰾盤鮈 | 長鰾盤鮈 | 仅繁简差异 | - |
| 316 | `ent_ott_3626033` | Discogobio longibarbatus | 長鬚盤鮈 | 長鬚盤鮈 | 仅繁简差异 | - |
| 317 | `ent_ott_101431` | Hemibarbus longirostris | 長吻䱻 | 長吻䱻 | 仅繁简差异 | - |
| 318 | `ent_ott_3626273` | Microphysogobio kachekensis | 嘉積小鰾鮈 | 嘉積小鰾鮈 | 仅繁简差异 | - |
| 319 | `ent_ott_865372` | Parazacco spilurus | 異鱲 | 異鱲 | 仅繁简差异 | - |
| 320 | `ent_ott_500966` | Barilius barila | 滇西低线鱲 | 滇西低线鱲 | 仅繁简差异 | - |
| 321 | `ent_ott_655303` | Rhodeus fangi | 方氏鰟鮍 | 方氏鰟鮍 | 仅繁简差异 | - |
| 322 | `ent_ott_880690` | Acheilognathus tabira | 巨口鱊 | 巨口鱊 | 仅繁简差异 | - |
| 323 | `ent_ott_3628442` | Aborichthys tikaderi | 蒂氏阿波鰍 | 蒂氏阿波鰍 | 仅繁简差异 | - |
| 324 | `ent_ott_3628059` | Yunnanilus macrolepis | 大鱗雲南鰍 | 大鱗雲南鰍 | 仅繁简差异 | - |
| 325 | `ent_ott_3628372` | Oxynoemacheilus simavicus | 錫馬尖條鰍 | 錫馬尖條鰍 | 仅繁简差异 | - |
| 326 | `ent_ott_341229` | Catostomus catostomus | 真亞口魚 | 真亞口魚 | 仅繁简差异 | - |
| 327 | `ent_ott_7653532` | Gobionidae | 鳅鮀科 | 鳅鮀科 | 仅繁简差异 | - |
| 328 | `ent_ott_3625093` | Hyphessobrycon socolofi | 索氏魮脂鯉 | 索氏魮脂鯉 | 仅繁简差异 | - |
| 329 | `ent_ott_3625776` | Petersius | 彼得桂脂鯉屬 | 彼得桂脂鯉屬 | 仅繁简差异 | - |
| 330 | `ent_ott_328542` | Pterygoplichthys joselimaianus | 帆鰭翼甲鯰 | 帆鰭翼甲鯰 | 仅繁简差异 | - |
| 331 | `ent_ott_64003` | Hoplosternum littorale | 濱岸護胸鯰 | 濱岸護胸鯰 | 仅繁简差异 | - |
| 332 | `ent_ott_6141807` | Trichomycterus pirabitira | 豹紋毛鼻鯰 | 豹紋毛鼻鯰 | 仅繁简差异 | - |
| 333 | `ent_ott_777020` | Xiurenbagrus xiurenensis | 修仁䱀 | 修仁䱀 | 仅繁简差异 | - |
| 334 | `ent_ott_203415` | Cranoglanis bouderius | 长臀鮠 | 长臀鮠 | 仅繁简差异 | - |
| 335 | `ent_ott_700872` | Heteropneustes fossilis | 印度囊鰓鯰 | 印度囊鰓鯰 | 仅繁简差异 | - |
| 336 | `ent_ott_195728` | Sciades parkeri | 派克沼海鯰 | 派克沼海鯰 | 仅繁简差异 | - |
| 337 | `ent_ott_1071074` | Helicophagus | 螺𩷶屬 | 螺𩷶屬 | 仅繁简差异 | - |
| 338 | `ent_ott_272344` | Silurus glanis | 歐鯰 | 歐鯰 | 仅繁简差异 | - |
| 339 | `ent_ott_256910` | Exostoma | 鰋属 | 鰋属 | 仅繁简差异 | - |
| 340 | `ent_ott_3621986` | Parachiloglanis hodgarti | 平唇鮡 | 平唇鮡 | 仅繁简差异 | - |
| 341 | `ent_ott_785877` | Glaridoglanis andersonii | 凿齿鮡 | 凿齿鮡 | 仅繁简差异 | - |
| 342 | `ent_ott_542349` | Glyptothorax trilineatus | 三线纹胸鮡 | 三线纹胸鮡 | 仅繁简差异 | - |
| 343 | `ent_ott_738859` | Gymnorhamphichthys | 南美裸吻電鰻 | 南美裸吻電鰻 | 仅繁简差异 | - |
| 344 | `ent_ott_441815` | Anodontostoma chacunda | 无齿鰶 | 无齿鰶 | 仅繁简差异 | - |
| 345 | `ent_ott_519453` | Alosa sapidissima | 美洲西鯡 | 美洲西鯡 | 仅繁简差异 | - |
| 346 | `ent_ott_335728` | Campylomormyrus elephas | 大彎頜象鼻魚 | 大彎頜象鼻魚 | 仅繁简差异 | - |
| 347 | `ent_ott_1027216` | Hemiscyllium | 長尾鬚鯊屬 | 長尾鬚鯊屬 | 仅繁简差异 | - |
| 348 | `ent_ott_103472` | Holohalaelurus | 似梅花鯊屬 | 似梅花鯊屬 | 仅繁简差异 | - |
| 349 | `ent_ott_201994` | Haploblepharus | 寬瓣鯊屬 | 寬瓣鯊屬 | 仅繁简差异 | - |
| 350 | `ent_ott_103243` | Hexatrygon bickelli | 六鳃魟 | 六鳃魟 | 仅繁简差异 | - |
| 351 | `ent_ott_970801` | Urolophus aurantiacus | 褐黄扁魟 | 褐黄扁魟 | 仅繁简差异 | - |
| 352 | `ent_ott_1032962` | Platyrhinoidis | 擬團扇鰩屬 | 擬團扇鰩屬 | 仅繁简差异 | - |
| 353 | `ent_ott_1033776` | Epigonichthys | 側殖文昌魚屬 | 側殖文昌魚屬 | 仅繁简差异 | - |
| 354 | `ent_ott_685342` | Echinocardium | 心形海膽屬 | 心形海膽屬 | 仅繁简差异 | - |
| 355 | `ent_ott_7670464` | Peronella mai | 馬氏餅海膽 | 馬氏餅海膽 | 仅繁简差异 | - |
| 356 | `ent_ott_924443` | Holothuria | 海參屬 | 海參屬 | 仅繁简差异 | - |
| 357 | `ent_ott_977086` | Forcipulatida | 鉗棘目 | 鉗棘目 | 仅繁简差异 | - |
| 358 | `ent_ott_58289` | Culcita | 墊囊蕨科 | 墊囊蕨科 | 仅繁简差异 | - |
| 359 | `ent_ott_464345` | Hanleya | 漢利石鱉屬 | 漢利石鱉屬 | 仅繁简差异 | - |
| 360 | `ent_ott_454544` | Hippeutis | 平扁蜷屬 | 平扁蜷屬 | 仅繁简差异 | - |
| 361 | `ent_ott_32015` | Hypselodoris | 高澤海麒麟屬 | 高澤海麒麟屬 | 仅繁简差异 | - |
| 362 | `ent_ott_676135` | Hemitoma | 邊凸螺屬 | 邊凸螺屬 | 仅繁简差异 | - |
| 363 | `ent_ott_407517` | Turbo cornutus | 角蠑螺 | 角蠑螺 | 仅繁简差异 | - |
| 364 | `ent_ott_136295` | Homalopoma | 平厴螺屬 | 平厴螺屬 | 仅繁简差异 | - |
| 365 | `ent_ott_1034955` | Turris | 捲管螺屬 | 捲管螺屬 | 仅繁简差异 | - |
| 366 | `ent_ott_2913768` | Guraleus kamakuranus | 菱形捲管螺 | 菱形捲管螺 | 仅繁简差异 | - |
| 367 | `ent_ott_2904886` | Macteola anomala | 異馬鮑螺 | 異馬鮑螺 | 仅繁简差异 | - |
| 368 | `ent_ott_4158072` | Venustoma lacunosa | 細網捲管螺 | 細網捲管螺 | 仅繁简差异 | - |
| 369 | `ent_ott_2904956` | Etrema streptonotus | 喙口捲管螺 | 喙口捲管螺 | 仅繁简差异 | - |
| 370 | `ent_ott_2904958` | Etrema texta | 網紋細腰塔螺 | 網紋細腰塔螺 | 仅繁简差异 | - |
| 371 | `ent_ott_635383` | Inquisitor | 玉米捲管螺屬 | 玉米捲管螺屬 | 仅繁简差异 | - |
| 372 | `ent_ott_2889604` | Lambis crocata | 金黃蜘蛛螺 | 金黃蜘蛛螺 | 仅繁简差异 | - |
| 373 | `ent_ott_1010299` | Atlanta | 海蝶螺屬 | 海蝶螺屬 | 仅繁简差异 | - |
| 374 | `ent_ott_571480` | Monia | 叮噹蛤屬 | 叮噹蛤屬 | 仅繁简差异 | - |
| 375 | `ent_ott_629518` | Hapalochlaena | 藍圈章魚 | 藍圈章魚 | 仅繁简差异 | - |
| 376 | `ent_ott_123064` | Enteroctopus dofleini | 北太平洋巨型章魚 | 北太平洋巨型章魚 | 仅繁简差异 | - |
| 377 | `ent_ott_564396` | Histioteuthidae | 帆魷科 | 帆魷科 | 仅繁简差异 | - |
| 378 | `ent_ott_372608` | Helicocranchia | 小豬魷屬 | 小豬魷屬 | 仅繁简差异 | - |
| 379 | `ent_ott_5424465` | Ammonoidea | 菊石亞綱 | 菊石亞綱 | 仅繁简差异 | - |
| 380 | `ent_ott_124382` | Hydroides dirampha | 雙鉤盤管蟲 | 雙鉤盤管蟲 | 仅繁简差异 | - |
| 381 | `ent_ott_7491085` | Websteroprion | 韋伯斯特鋸蟲屬 | 韋伯斯特鋸蟲屬 | 仅繁简差异 | - |
| 382 | `ent_ott_481610` | Heteronemertea | 異紐目 | 異紐目 | 仅繁简差异 | - |
| 383 | `ent_ott_662648` | Bdelloidea | 蛭形輪蟲 | 蛭形輪蟲 | 仅繁简差异 | - |
| 384 | `ent_ott_110832` | Rhabdocoela | 單腸目 | 單腸目 | 仅繁简差异 | - |
| 385 | `ent_ott_522283` | Hippa | 蟬蟹屬 | 蟬蟹屬 | 仅繁简差异 | - |
| 386 | `ent_ott_624054` | Calcinus laevimanus | 光掌硬殼寄居蟹 | 光掌硬殼寄居蟹 | 仅繁简差异 | - |
| 387 | `ent_ott_28241` | Nephropidae | 海螯蝦科 | 海螯蝦科 | 仅繁简差异 | - |
| 388 | `ent_ott_229904` | Metanephrops thomsoni | 紅斑後海螯蝦 | 紅斑後海螯蝦 | 仅繁简差异 | - |
| 389 | `ent_ott_585290` | Acanthacaris tenuimana | 細掌刺海螯蝦 | 細掌刺海螯蝦 | 仅繁简差异 | - |
| 390 | `ent_ott_7117043` | Hippa | 蟬蟹屬 | 蟬蟹屬 | 仅繁简差异 | - |
| 391 | `ent_ott_859114` | Myra | 長臂蟹屬 | 長臂蟹屬 | 仅繁简差异 | - |
| 392 | `ent_ott_4667153` | Pisa | 豆眼蟹屬 | 豆眼蟹屬 | 仅繁简差异 | - |
| 393 | `ent_ott_182918` | Scylla | 青蟹屬 | 青蟹屬 | 仅繁简差异 | - |
| 394 | `ent_ott_706427` | Carcinus | 濱蟹屬 | 濱蟹屬 | 仅繁简差异 | - |
| 395 | `ent_ott_6187447` | Demania chayiensis | 嘉義鱗斑蟹 | 嘉義鱗斑蟹 | 仅繁简差异 | - |
| 396 | `ent_ott_411473` | Hymenosomatidae | 膜殼蟹科 | 膜殼蟹科 | 仅繁简差异 | - |
| 397 | `ent_ott_41752` | Somanniathelphusa | 束腰蟹屬 | 束腰蟹屬 | 仅繁简差异 | - |
| 398 | `ent_ott_5787635` | Pseudozioidea | 擬團扇蟹總科 | 擬團扇蟹總科 | 仅繁简差异 | - |
| 399 | `ent_ott_7117791` | Haberma tingkok | 汀角攀樹蟹 | 汀角攀樹蟹 | 仅繁简差异 | - |
| 400 | `ent_ott_2981087` | Cymonomus andamanicus | 安達曼絲足蟹 | 安達曼絲足蟹 | 仅繁简差异 | - |
| 401 | `ent_ott_700841` | Hippolyte | 藻蝦屬 | 藻蝦屬 | 仅繁简差异 | - |
| 402 | `ent_ott_124252` | Neocaridina | 新米蝦屬 | 新米蝦屬 | 仅繁简差异 | - |
| 403 | `ent_ott_235752` | Scyllaridae | 蟬蝦科 | 蟬蝦科 | 仅繁简差异 | - |
| 404 | `ent_ott_653847` | Palinurus | 真龍蝦屬 | 真龍蝦屬 | 仅繁简差异 | - |
| 405 | `ent_ott_2955773` | Neutrodiaptomus formosus | 臺灣胖蕩鏢水蚤 | 臺灣胖蕩鏢水蚤 | 仅繁简差异 | - |
| 406 | `ent_ott_794053` | Aschiphasmatoidea | 爪齒竹節蟲總科 | 爪齒竹節蟲總科 | 仅繁简差异 | - |
| 407 | `ent_ott_3510676` | Labidura herculeana | 聖赫勒拿蠼螋 | 聖赫勒拿蠼螋 | 仅繁简差异 | - |
| 408 | `ent_ott_4178879` | Anaplectella ruficollis | 紅頸細蠊 | 紅頸細蠊 | 仅繁简差异 | - |
| 409 | `ent_ott_4178509` | Anaplecta simplex | 單色小蠊 | 單色小蠊 | 仅繁简差异 | - |
| 410 | `ent_ott_448493` | Coptotermes | 家白蟻屬 | 家白蟻屬 | 仅繁简差异 | - |
| 411 | `ent_ott_541057` | Termitidae | 白蟻科 | 白蟻科 | 仅繁简差异 | - |
| 412 | `ent_ott_826807` | Hymenopus | 花螳螂屬 | 花螳螂屬 | 仅繁简差异 | - |
| 413 | `ent_ott_813153` | Idolomorpha | 幻錐螳屬 | 幻錐螳屬 | 仅繁简差异 | - |
| 414 | `ent_ott_3484433` | Heteronutarsus | 異跗螳屬 | 異跗螳屬 | 仅繁简差异 | - |
| 415 | `ent_ott_906439` | Agnetina | 剑襀属 | 剑襀属 | 仅繁简差异 | - |
| 416 | `ent_ott_5016003` | Alloperla sapporensis | 扎幌异襀 | 扎幌异襀 | 仅繁简差异 | - |
| 417 | `ent_ott_5017845` | Amphinemura tibetensis | 西藏倍叉襀 | 西藏倍叉襀 | 仅繁简差异 | - |
| 418 | `ent_ott_5017782` | Amphinemura ovalis | 卵形倍叉襀 | 卵形倍叉襀 | 仅繁简差异 | - |
| 419 | `ent_ott_5017849` | Amphinemura ancistroidea | 钩突倍叉襀 | 钩突倍叉襀 | 仅繁简差异 | - |
| 420 | `ent_ott_5017871` | Amphinemura unihamata | 单钩倍叉襀 | 单钩倍叉襀 | 仅繁简差异 | - |
| 421 | `ent_ott_5017773` | Amphinemura flavinotus | 白胸頸鰓石蠅 | 白胸頸鰓石蠅 | 仅繁简差异 | - |
| 422 | `ent_ott_5017811` | Amphinemura flavicollis | 黃頸鰓石蠅 | 黃頸鰓石蠅 | 仅繁简差异 | - |
| 423 | `ent_ott_3500325` | Andrea | 安氏鳳梨屬 | 安氏鳳梨屬 | 仅繁简差异 | - |
| 424 | `ent_ott_7482999` | Stenopelmatoidea | 沙螽總科 | 沙螽總科 | 仅繁简差异 | - |
| 425 | `ent_ott_1017798` | Holochlora | 綠螽屬 | 綠螽屬 | 仅繁简差异 | - |
| 426 | `ent_ott_684934` | Ischnocera | 絲角亞目 | 絲角亞目 | 仅繁简差异 | - |
| 427 | `ent_ott_604925` | Aaroniella | 阿嚙蟲屬 | 阿嚙蟲屬 | 仅繁简差异 | - |
| 428 | `ent_ott_736994` | Homotomidae | 榕木蝨科 | 榕木蝨科 | 仅繁简差异 | - |
| 429 | `ent_ott_120561` | Aleurodaphis mikaniae | 蔓菊蝨蚜 | 蔓菊蝨蚜 | 仅繁简差异 | - |
| 430 | `ent_ott_684366` | Aleurodaphis blumeae | 紅蝨蚜 | 紅蝨蚜 | 仅繁简差异 | - |
| 431 | `ent_ott_4192259` | Anomalosiphum pithecolobii | 細口毛管蚜 | 細口毛管蚜 | 仅繁简差异 | - |
| 432 | `ent_ott_3449513` | Akkaia taiwana | 臺灣鏟尾蚜 | 臺灣鏟尾蚜 | 仅繁简差异 | - |
| 433 | `ent_ott_3440066` | Aonidia formosana | 奧圓盾介殼蟲 | 奧圓盾介殼蟲 | 仅繁简差异 | - |
| 434 | `ent_ott_4190200` | Andaspis mori | 桑安蠣盾介殼蟲 | 桑安蠣盾介殼蟲 | 仅繁简差异 | - |
| 435 | `ent_ott_4190198` | Andaspis hawaiiensis | 夏島安蠣盾介殼蟲 | 夏島安蠣盾介殼蟲 | 仅繁简差异 | - |
| 436 | `ent_ott_3440011` | Aonidiella tsugae | 鐵杉腎圓盾介殼蟲 | 鐵杉腎圓盾介殼蟲 | 仅繁简差异 | - |
| 437 | `ent_ott_39584` | Aonidiella taxus | 紫杉腎圓盾介殼蟲 | 紫杉腎圓盾介殼蟲 | 仅繁简差异 | - |
| 438 | `ent_ott_518376` | Aonidiella citrina | 橘黃腎圓盾介殼蟲 | 橘黃腎圓盾介殼蟲 | 仅繁简差异 | - |
| 439 | `ent_ott_3439999` | Aonidiella inornata | 木瓜腎圓盾介殼蟲 | 木瓜腎圓盾介殼蟲 | 仅繁简差异 | - |
| 440 | `ent_ott_3440016` | Aonidiella messengeri | 紫金牛腎圓盾介殼蟲 | 紫金牛腎圓盾介殼蟲 | 仅繁简差异 | - |
| 441 | `ent_ott_3440946` | Aonidomytilus albus | 白蠣盾介殼蟲 | 白蠣盾介殼蟲 | 仅繁简差异 | - |
| 442 | `ent_ott_4190382` | Achionaspis kanoi | 愛雪盾介殼蟲 | 愛雪盾介殼蟲 | 仅繁简差异 | - |
| 443 | `ent_ott_4189911` | Afiorinia hirashimai | 愛圍盾介殼蟲 | 愛圍盾介殼蟲 | 仅繁简差异 | - |
| 444 | `ent_ott_4190696` | Acanthomytilus chui | 芒棘蠣介殼蟲 | 芒棘蠣介殼蟲 | 仅繁简差异 | - |
| 445 | `ent_ott_4190697` | Acanthomytilus imperatae | 白茅棘盾介殼蟲 | 白茅棘盾介殼蟲 | 仅繁简差异 | - |
| 446 | `ent_ott_4190685` | Acanthomytilus sacchari | 甘蔗棘盾介殼蟲 | 甘蔗棘盾介殼蟲 | 仅繁简差异 | - |
| 447 | `ent_ott_635757` | Antonina pretiosa | 巨竹安粉介殼蟲 | 巨竹安粉介殼蟲 | 仅繁简差异 | - |
| 448 | `ent_ott_3441521` | Antonina crawi | 竹禾粉介殼蟲 | 竹禾粉介殼蟲 | 仅繁简差异 | - |
| 449 | `ent_ott_3443176` | Phyllococcus | 葉粉蚧屬 | 葉粉蚧屬 | 仅繁简差异 | - |
| 450 | `ent_ott_3444737` | Aclerda takahashii | 甘蔗仁介殼蟲 | 甘蔗仁介殼蟲 | 仅繁简差异 | - |
| 451 | `ent_ott_3444750` | Aclerda tokionis | 毛竹仁介殼蟲 | 毛竹仁介殼蟲 | 仅繁简差异 | - |
| 452 | `ent_ott_3453423` | Ariptyelus | 凸額脊沫蟬屬 | 凸額脊沫蟬屬 | 仅繁简差异 | - |
| 453 | `ent_ott_3453530` | Ariptyelus auropilosus | 金毛凸額脊沫蟬 | 金毛凸額脊沫蟬 | 仅繁简差异 | - |
| 454 | `ent_ott_418337` | Tanna japonensis | 日本暮蟬 | 日本暮蟬 | 仅繁简差异 | - |
| 455 | `ent_ott_4202336` | Anatkina hopponis | 黑脈斑大葉蟬 | 黑脈斑大葉蟬 | 仅繁简差异 | - |
| 456 | `ent_ott_102386` | Nepa | 蠍蝽屬 | 蠍蝽屬 | 仅繁简差异 | - |
| 457 | `ent_ott_45894` | Halobates | 海黽屬 | 海黽屬 | 仅繁简差异 | - |
| 458 | `ent_ott_5336619` | Polemon | 草地蛇屬 | 草地蛇屬 | 仅繁简差异 | - |
| 459 | `ent_ott_1040170` | Neolarra | 新斑蜂屬 | 新斑蜂屬 | 仅繁简差异 | - |
| 460 | `ent_ott_61344` | Eufriesea | 佛氏蜂屬 | 佛氏蜂屬 | 仅繁简差异 | - |
| 461 | `ent_ott_52851` | Apis | 蜜蜂屬 | 蜜蜂屬 | 仅繁简差异 | - |
| 462 | `ent_ott_915691` | Lasius niger | 黑褐毛山蟻 | 黑褐毛山蟻 | 仅繁简差异 | - |
| 463 | `ent_ott_817233` | Gesomyrmex | 短角蟻屬 | 短角蟻屬 | 仅繁简差异 | - |
| 464 | `ent_ott_4578356` | Haidomyrmex | 幽冥蟻屬 | 幽冥蟻屬 | 仅繁简差异 | - |
| 465 | `ent_ott_361761` | Microdontinae | 巢穴蚜蠅亞科 | 巢穴蚜蠅亞科 | 仅繁简差异 | - |
| 466 | `ent_ott_410362` | Hydrotaea | 齒股蠅屬 | 齒股蠅屬 | 仅繁简差异 | - |
| 467 | `ent_ott_260194` | Limnophila | 池大蚊屬 | 池大蚊屬 | 仅繁简差异 | - |
| 468 | `ent_ott_5049330` | Oxypterus | 蒙吉托怪魚 | 蒙吉托怪魚 | 仅繁简差异 | - |
| 469 | `ent_ott_5053618` | Dira | 絡眼蝶屬 | 絡眼蝶屬 | 仅繁简差异 | - |
| 470 | `ent_ott_3337771` | Xylotrupes philippinensis | 蘭嶼姬兜蟲 | 蘭嶼姬兜蟲 | 仅繁简差异 | col_chinese_name |
| 471 | `ent_ott_7175363` | Xylotrupes philippinensis peregrinus | 蘭嶼姬兜蟲 | 蘭嶼姬兜蟲 | 仅繁简差异 | - |
| 472 | `ent_ott_7769119` | Xylotrupes socrates | 翹角姬兜蟲 | 翹角姬兜蟲 | 仅繁简差异 | col_chinese_name |
| 473 | `ent_ott_4635749` | Odochilus | 隆背角胸蜉金龜 | 隆背角胸蜉金龜 | 仅繁简差异 | col_chinese_name |
| 474 | `ent_ott_6256640` | Cheirotonus otai | 太田氏長臂金龜 | 太田氏長臂金龜 | 仅繁简差异 | - |
| 475 | `ent_ott_4627441` | Miridiba | 達悟脊頭鰓金龜 | 達悟脊頭鰓金龜 | 仅繁简差异 | col_chinese_name |
| 476 | `ent_ott_6257829` | Heliocopris antiquus | 古陽蜣 | 古陽蜣 | 仅繁简差异 | - |
| 477 | `ent_ott_5068359` | Aurelia | 海月水母屬 | 海月水母屬 | 仅繁简差异 | - |
| 478 | `ent_ott_5068411` | Imelda | 銀旖蜆蝶屬 | 銀旖蜆蝶屬 | 仅繁简差异 | - |
| 479 | `ent_ott_39458` | Aesalus | 北臺斑紋鍬形蟲 | 北臺斑紋鍬形蟲 | 仅繁简差异 | col_chinese_name |
| 480 | `ent_ott_5069626` | Pseudorhaetus oberthuri | 紅背漆黑鹿角鍬形蟲/紅背擬鹿角鍬 | 紅背漆黑鹿角鍬形蟲 | 去括注/取首个译名 | - |
| 481 | `ent_ott_6255350` | Pseudorhaetus sinicus | 漆黑鹿角鍬形蟲/黑擬鹿角鍬 | 漆黑鹿角鍬形蟲 | 去括注/取首个译名 | - |
| 482 | `ent_ott_920022` | Prismognathus formosanus | 臺灣鬼鍬形蟲 | 臺灣鬼鍬形蟲 | 仅繁简差异 | - |
| 483 | `ent_ott_6255209` | Prismognathus davidis cheni | 金鬼鍬形蟲臺灣亞種 | 金鬼鍬形蟲臺灣亞種 | 仅繁简差异 | - |
| 484 | `ent_ott_36386` | Lucanus kanoi | 栗色深山鍬形蟲 | 栗色深山鍬形蟲 | 仅繁简差异 | - |
| 485 | `ent_ott_500365` | Lucanus datunensis | 大屯姬深山鍬形蟲 | 大屯姬深山鍬形蟲 | 仅繁简差异 | - |
| 486 | `ent_ott_88034` | Lucanus formosanus | 臺灣深山鍬形蟲 | 臺灣深山鍬形蟲 | 仅繁简差异 | - |
| 487 | `ent_ott_185693` | Lucanus ogakii | 黑腳深山鍬形蟲 | 黑腳深山鍬形蟲 | 仅繁简差异 | - |
| 488 | `ent_ott_1083641` | Lucanus miwai | 黃腳深山鍬形蟲 | 黃腳深山鍬形蟲 | 仅繁简差异 | - |
| 489 | `ent_ott_1033027` | Lucanus swinhoei | 姬深山鍬形蟲 | 姬深山鍬形蟲 | 仅繁简差异 | - |
| 490 | `ent_ott_7767708` | Lucanus chengyuani | 承遠深山鍬形蟲 | 承遠深山鍬形蟲 | 仅繁简差异 | - |
| 491 | `ent_ott_4658114` | Serrognathus | 深山扁鍬形蟲 | 深山扁鍬形蟲 | 仅繁简差异 | col_chinese_name |
| 492 | `ent_ott_1062065` | Velutinodorcus carinulatus | 直顎鏽鍬形蟲 | 直顎鏽鍬形蟲 | 仅繁简差异 | - |
| 493 | `ent_ott_6253286` | Protoluciola | 原熠螢屬 | 原熠螢屬 | 仅繁简差异 | - |
| 494 | `ent_ott_404001` | Schreckensteiniidae | 莖蛾科 | 莖蛾科 | 仅繁简差异 | - |
| 495 | `ent_ott_710461` | Plodia interpunctella | 印度穀蛾 | 印度穀蛾 | 仅繁简差异 | - |
| 496 | `ent_ott_921492` | Patia | 杯粉蝶屬 | 杯粉蝶屬 | 仅繁简差异 | - |
| 497 | `ent_ott_881842` | Aporia | 絹粉蝶屬 | 絹粉蝶屬 | 仅繁简差异 | - |
| 498 | `ent_ott_436040` | Taxila | 塔蜆蝶屬 | 塔蜆蝶屬 | 仅繁简差异 | - |
| 499 | `ent_ott_553818` | Hades | 雅蜆蝶屬 | 雅蜆蝶屬 | 仅繁简差异 | - |
| 500 | `ent_ott_3126877` | Imelda | 銀旖蜆蝶屬 | 銀旖蜆蝶屬 | 仅繁简差异 | - |
| 501 | `ent_ott_1012717` | Emesis | 螟蜆蝶屬 | 螟蜆蝶屬 | 仅繁简差异 | - |
| 502 | `ent_ott_81506` | Heliconiinae | 釉蛺蝶亞科 | 釉蛺蝶亞科 | 仅繁简差异 | - |
| 503 | `ent_ott_907868` | Calisto | 線眼蝶屬 | 線眼蝶屬 | 仅繁简差异 | - |
| 504 | `ent_ott_329178` | Dira | 絡眼蝶屬 | 絡眼蝶屬 | 仅繁简差异 | - |
| 505 | `ent_ott_451936` | Bia | 尖尾褐環蝶屬 | 尖尾褐環蝶屬 | 仅繁简差异 | - |
| 506 | `ent_ott_502462` | Panacea | 炬蛺蝶屬 | 炬蛺蝶屬 | 仅繁简差异 | - |
| 507 | `ent_ott_977966` | Hamadryas | 蛤蟆蛺蝶屬 | 蛤蟆蛺蝶屬 | 仅繁简差异 | - |
| 508 | `ent_ott_265149` | Ariadne | 波蛺蝶屬 | 波蛺蝶屬 | 仅繁简差异 | - |
| 509 | `ent_ott_184398` | Asterocampa | 星紋蛺蝶屬 | 星紋蛺蝶屬 | 仅繁简差异 | - |
| 510 | `ent_ott_790276` | Palla | 草蛺蝶屬 | 草蛺蝶屬 | 仅繁简差异 | - |
| 511 | `ent_ott_905799` | Memphis | 尖蛺蝶屬 | 尖蛺蝶屬 | 仅繁简差异 | - |
| 512 | `ent_ott_847031` | Patricia | 竹綃蝶屬 | 竹綃蝶屬 | 仅繁简差异 | - |
| 513 | `ent_ott_807504` | Greta | 黑脈綃蝶屬 | 黑脈綃蝶屬 | 仅繁简差异 | - |
| 514 | `ent_ott_437371` | Semanga | 賽灰蝶屬 | 賽灰蝶屬 | 仅繁简差异 | - |
| 515 | `ent_ott_860971` | Miletinae | 雲灰蝶亞科 | 雲灰蝶亞科 | 仅繁简差异 | - |
| 516 | `ent_ott_3142841` | Glaucopsyche xerces | 加利福尼亞甜灰蝶 | 加利福尼亞甜灰蝶 | 仅繁简差异 | - |
| 517 | `ent_ott_898681` | Acherontia | 鬼臉天蛾屬 | 鬼臉天蛾屬 | 仅繁简差异 | - |
| 518 | `ent_ott_965952` | Bombycidae | 蠶蛾科 | 蠶蛾科 | 仅繁简差异 | - |
| 519 | `ent_ott_317574` | Quinta | 琨弄蝶屬 | 琨弄蝶屬 | 仅繁简差异 | - |
| 520 | `ent_ott_4233862` | Aurina | 金奧弄蝶属 | 金奧弄蝶属 | 仅繁简差异 | - |
| 521 | `ent_ott_812941` | Halictophagidae | 櫛𧎥科 | 櫛𧎥科 | 仅繁简差异 | - |
| 522 | `ent_ott_3524046` | Paraphytoseius hyalinus | 透明擬植綏蟎 | 透明擬植綏蟎 | 仅繁简差异 | - |
| 523 | `ent_ott_306218` | Bdelloidea | 蛭形輪蟲 | 蛭形輪蟲 | 仅繁简差异 | - |
| 524 | `ent_ott_947006` | Amphitetranychus viennensis | 山楂葉蟎 | 山楂葉蟎 | 仅繁简差异 | - |
| 525 | `ent_ott_3528336` | Allonothrus sinicus | 中華異懶甲蟎 | 中華異懶甲蟎 | 仅繁简差异 | - |
| 526 | `ent_ott_913452` | Heptathela | 七紡器蛛屬 | 七紡器蛛屬 | 仅繁简差异 | - |
| 527 | `ent_ott_466757` | Harpactea | 竊蛛屬 | 竊蛛屬 | 仅繁简差异 | - |
| 528 | `ent_ott_294003` | Psalmopoeus cambridgei | 千里達老虎尾蜘蛛 | 千里達老虎尾蜘蛛 | 仅繁简差异 | - |
| 529 | `ent_ott_5665252` | Vibrio | 弧菌屬 | 弧菌屬 | 仅繁简差异 | - |
| 530 | `ent_ott_5246833` | Filasterea | 蜷絲球蟲綱 | 蜷絲球蟲綱 | 仅繁简差异 | - |
| 531 | `ent_ott_192249` | Leishmania | 利什曼原蟲屬 | 利什曼原蟲屬 | 仅繁简差异 | - |
| 532 | `ent_ott_4796809` | Protozoa | 原生動物 | 原生動物 | 仅繁简差异 | - |
| 533 | `ent_pbdb_355046` | Urobatis halleri | 哈氏大尾扁魟 | 哈氏大尾扁魟 | 仅繁简差异 | col_chinese_name |
| 534 | `ent_pbdb_399993` | Microcarbo pygmaeus | 侏鸕鶿 | 侏鸕鶿 | 仅繁简差异 | col_chinese_name |

## G 拆字残缺/私用区字符（67 条）

| # | uid | 学名 | 现中文名 | 建议 | 依据 | 来源 |
|---:|---|---|---|---|---|---|
| 1 | `ent_ott_82233` | Sitta whiteheadi | 白头 | 白头 | GBIF 名录 | gbif_vernacular |
| 2 | `ent_ott_82237` | Sitta krueperi | 克氏 | 克氏 | GBIF 名录 | gbif_vernacular |
| 3 | `ent_ott_3599044` | Sitta azurea | 蓝 | 蓝 | GBIF 名录 | gbif_vernacular |
| 4 | `ent_ott_377450` | Sitta pusilla | 褐头 | 褐头 | GBIF 名录 | gbif_vernacular |
| 5 | `ent_ott_3599051` | Sitta cashmirensis | 克什米尔 | 克什米尔 | GBIF 名录 | gbif_vernacular |
| 6 | `ent_ott_3599048` | Sitta leucopsis | 白脸 | 白脸 | GBIF 名录 | gbif_vernacular |
| 7 | `ent_ott_3599046` | Sitta victoriae | 白眉 | 白眉 | GBIF 名录 | gbif_vernacular |
| 8 | `ent_ott_641384` | Trichastoma celebense | 林雅鹛 | 林雅鹛 | GBIF 名录 | gbif_vernacular |
| 9 | `ent_ott_3598854` | Laticilla burnesii | 栗臀鹪鹛 | 栗臀鹪鹛 | GBIF 名录 | gbif_vernacular |
| 10 | `ent_ott_245036` | Pteruthius aenobarbus | 栗额鵙鹛 | 栗额鵙鹛 | GBIF 名录 | gbif_vernacular |
| 11 | `ent_ott_245037` | Pteruthius flaviscapis | 红翅鵙鹛 | 红翅鵙鹛 | GBIF 名录 | gbif_vernacular |
| 12 | `ent_ott_334360` | Illadopsis fulvescens | 褐雅鹛 | 褐雅鹛 | GBIF 名录 | gbif_vernacular |
| 13 | `ent_ott_949773` | Illadopsis rufipennis | 苍胸雅鹛 | 苍胸雅鹛 | GBIF 名录 | gbif_vernacular |
| 14 | `ent_ott_72518` | Illadopsis puveli | 浦氏雅鹛 | 浦氏雅鹛 | GBIF 名录 | gbif_vernacular |
| 15 | `ent_ott_126367` | Illadopsis albipectus | 鳞喉雅鹛 | 鳞喉雅鹛 | GBIF 名录 | gbif_vernacular |
| 16 | `ent_ott_909951` | Illadopsis rufescens | 棕翅雅鹛 | 棕翅雅鹛 | GBIF 名录 | gbif_vernacular |
| 17 | `ent_ott_1028018` | Illadopsis cleaveri | 黑头雅鹛 | 黑头雅鹛 | GBIF 名录 | gbif_vernacular |
| 18 | `ent_ott_4947674` | Napothera rufipectus | 锈胸鹪鹛 | 锈胸鹪鹛 | GBIF 名录 | gbif_vernacular |
| 19 | `ent_ott_3598452` | Pomatorhinus mcclellandi | 斑胸钩嘴鹛 | 斑胸钩嘴鹛 | GBIF 名录 | gbif_vernacular |
| 20 | `ent_ott_7068653` | Macronus ptilosus | 绒背雀鹛 | 绒背雀鹛 | GBIF 名录 | gbif_vernacular |
| 21 | `ent_ott_224379` | Rhynchotus rufescens | 红翅(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 22 | `ent_ott_3600787` | Rhynchotus maculicollis | 怀科红翅(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 23 | `ent_ott_402466` | Tinamus major | 大(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 24 | `ent_ott_3600785` | Tinamus solitarius | 孤(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 25 | `ent_ott_306216` | Tinamus guttatus | 白喉(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 26 | `ent_ott_466704` | Tinamus tao | 灰(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 27 | `ent_ott_3600786` | Tinamus osgoodi | 黑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 28 | `ent_ott_3600813` | Nothocercus nigrocapillus | 冠林(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 29 | `ent_ott_3600814` | Nothocercus julius | 茶胸林(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 30 | `ent_ott_3600815` | Nothocercus bonapartei | 高原林(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 31 | `ent_ott_784522` | Eudromia formosa | 丽凤头(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 32 | `ent_ott_292461` | Eudromia elegans | 凤头(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 33 | `ent_ott_402446` | Nothoprocta perdicaria | 智利斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 34 | `ent_ott_292464` | Nothoprocta cinerascens | 灰斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 35 | `ent_ott_332613` | Nothoprocta ornata | 丽色斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 36 | `ent_ott_3600806` | Nothoprocta curvirostris | 弯嘴斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 37 | `ent_ott_3600805` | Nothoprocta pentlandii | 安第斯斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 38 | `ent_ott_3600803` | Nothoprocta taczanowskii | 高山斑(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 39 | `ent_ott_167137` | Crypturellus strigulosus | 巴西穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 40 | `ent_ott_960236` | Crypturellus soui | 小穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 41 | `ent_ott_379420` | Crypturellus parvirostris | 小嘴穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 42 | `ent_ott_983483` | Crypturellus variegatus | 杂色穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 43 | `ent_ott_983480` | Crypturellus obsoletus | 褐穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 44 | `ent_ott_647584` | Crypturellus brevirostris | 锈色穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 45 | `ent_ott_647586` | Crypturellus cinereus | 灰穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 46 | `ent_ott_758347` | Crypturellus tataupa | 塔陶穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 47 | `ent_ott_870607` | Crypturellus undulatus | 波斑穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 48 | `ent_ott_3600789` | Crypturellus noctivagus | 黄腿穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 49 | `ent_ott_3600793` | Crypturellus ptaritepui | 灰喉穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 50 | `ent_ott_3600796` | Crypturellus berlepschi | 伯氏穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 51 | `ent_ott_3600795` | Crypturellus atrocapillus | 黑顶穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 52 | `ent_ott_3600790` | Crypturellus duidae | 灰腿穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 53 | `ent_ott_3600794` | Crypturellus transfasciatus | 淡眉穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 54 | `ent_ott_3600798` | Crypturellus bartletti | 巴氏穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 55 | `ent_ott_3600797` | Crypturellus kerriae | 乔科穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 56 | `ent_ott_3600799` | Crypturellus boucardi | 灰胸穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 57 | `ent_ott_3600788` | Crypturellus casiquiare | 斑穴(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 58 | `ent_ott_892275` | Nothura darwinii | 达尔文拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 59 | `ent_ott_892276` | Nothura maculosa | 斑拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 60 | `ent_ott_3600800` | Nothura minor | 小拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 61 | `ent_ott_3600801` | Nothura boraquira | 白腹拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 62 | `ent_ott_3600802` | Nothura chacoensis | 查科拟(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 63 | `ent_ott_599077` | Tinamotis ingoufi | 南山(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 64 | `ent_ott_599078` | Tinamotis pentlandii | 北山(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 65 | `ent_ott_3600811` | Taoniscus nanus | 侏(共鸟) | — | 需人工（补生僻字/核对） | gbif_vernacular |
| 66 | `ent_ott_145716` | Pseudohemiculter hainanensis | 海南拟 | 海南拟 | GBIF 名录 | gbif_vernacular |
| 67 | `ent_ott_3627541` | Hainania serrata | 海南 | 海南 | GBIF 名录 | gbif_vernacular |

