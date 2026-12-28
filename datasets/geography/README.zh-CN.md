# 世界地理基础库 v0.3 · 2026-12-28

[English](README.md) · **简体中文**

打开 index.html 即可离线查询。保留 flags 目录与网页的相对位置。每条记录以三字码连接。覆盖 193 个联合国会员国，保留原数据字段。

## 新增关系和限制

- geography / reference_point：Wikidata 国家代表点，十进制度，北纬东经为正。不是国土质心、边界多边形或首都坐标。距离玩法应先选代表点或城市，不能混用。island_country 为人工名单，共 46 个；按主体领土完全位于岛屿上判断，含共用岛屿的国家，澳大利亚视作大陆。不以有无陆地邻国做判断。
- city_points / capital_records：GeoNames cities15000 快照，按国家、规范化名称和别名关联，重名时优先 PPLC 再按人口降序。202 个点均关联到原始 GeoNames ID，可在 https://www.geonames.org/ 后加 ID 核对。城市名称匹配不意味着首都法律地位已核实。沿用首都复核标志。
- languages：Unicode CLDR 的 official、official_regional、de_facto_official 分别表示全国官方、地区官方与事实通用；区分书写系统。保留原值 cldr_status；两项编辑修订由 sources.json 中 USA、ZAF 链接支撑。美国英语改为官方；南非十一种口语改为全国官方并补南非手语 sfs。全国官方筛选不含地区或事实通用，澳大利亚和墨西哥仅列事实通用。其他国家主要为源库分类，未逐国做法律核证。标签取 Intl.DisplayNames，缺中文时保留英文。
- currencies：按 2026-12-28 落在 CLDR 使用期且未标 tender=false 选取，覆盖 142 个代码；允许多币。非全部民间流通币、纪念币或固定汇率币的名单。
- zones / timezones：IANA zone.tab 按 ISO2 直接关联；348 条是时区标识记录数，包含因历史规则而分出的区域，不代表当前 UTC 偏移数。海外代码不并入宗主国。不要用标识条数直接生成时差题。
- flag_colors / flag：flag-icons 7.5.0 的 4:3 SVG 图标，非标准比例国旗原稿。按 Chrome 320×240 采样，忽略半透明边缘，按色相与亮度合并为色系。hues 与 swatches 分别记录色系、原色值中占有效像素至少 1% 的项，比例单位为百分数，故总和可能小于 100。AFG、SYR 标记为版本需复核。徽章、描边和色系阈值均有影响，不能当作官方色谱或证明一种颜色绝不存在。
- country_facts 视图提供区域、人口、面积、国家坐标及岛国标记。official_languages 仅含 status='official'。

## 来源和复现

GeoNames https://www.geonames.org/ ，CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ ，筛选、规范化并关联首都、邻国和城市坐标，保留源名和编号。Unicode CLDR 见 rebuild/source/LICENSE。flag-icons MIT 见 flags/LICENSE。时区表见 rebuild/source/zone.tab。上游版本、链接及文件哈希见 sources.json。再分发时保留各数据源的署名和许可声明。代码许可不覆盖上游数据。

在 rebuild 目录运行 python3 enrich.py 即可离线重建 JSON、SQLite、HTML 和旗帜；程序读取已存储的城市匹配、色板和标签快照。若重算这些快照，先运行 python3 extend.py，再运行 python3 city.py、node labels.cjs 和 python3 flags.py，最后运行 python3 enrich.py。flags.py 和 verify.py 需要 Playwright 与本机 Chrome。verify.py 在 rebuild 目录测试新构建的 geo/index.html。不同浏览器与 ICU 版本可能生成不同的色板及本地化标签。 node names.cjs 可重新生成常用名，python3 fetch.py 只下载本地缺失的 GeoNames countryInfo 和 Wikidata 文件。替换快照前须复核变化。

## SQL 示例

    SELECT iso3,lat,lon FROM country_facts WHERE island=1 AND neighbors_count>0;
    SELECT iso3 FROM languages WHERE code='fr' AND status='official';
    SELECT iso3 FROM currencies WHERE code='EUR';
    SELECT iso3 FROM flag_colors WHERE hue='red' AND pct>=50;
    SELECT iso3,city,lat,lon FROM city_points JOIN single_capitals USING(iso3,city);

## v0.1 继承字段（本版用 enrich.py 构建）
## 表和口径
- countries：ISO2/ISO3、三位 M49 文本、英文常用名、CLDR 中文名和区域/次区域/中间区域、内陆国标记。按 CLDR 分区，每国仅一组，不代表自然地理的全部归类。
- names：25 种语言常用名，另有正式名、本地名和少量手工别名。lang 为语言代码，kind 表示来源类型。original 保留原文，search_key 经 casefold、NFKD、只留字母数字处理，仅用于召回。name_candidates 排除已知歧义和碰撞，不能直接当最终判题器。6 条待核。常用名使用三字母语言代码，额外的 Wikidata 语言可使用 BCP 47 标签。
- capitals：城市和职能。主来源 GeoNames，编辑拆分多角色、政府所在地和特殊案例。single_capitals 仅纳入未标为复核的普通记录。19 国应另查官方口径，尤其迁都、争议和法定/行政首都；其余也未经逐国官方复核。
- observations：世界银行 WDI 年度值。人口为人，面积为平方公里，surface 含内陆水面，land 为陆地。保留原值，缺失不补零。comparisons 统一人口 2025、两项面积 2023。YEM 2023 陆地值比总面积高 2，原始值保留、比较视图置空。不可直接跨年计算密度，应取同年人口和陆地值。2024 总面积缺 BIH/NIC，陆地缺 NIC。
- borders：两国只存一条，neighbors 双向展开。成员间陆地边界按来源并人工补 6 组海外关联，via 非空表示补录。含法属圭亚那、圣马丁岛、汉斯岛、直布罗陀和英属塞浦路斯基地，归属特殊，常规本土题需另定口径。source_out_of_scope 是源库中的非成员代码，不能直接用于计数。不涵盖所有争议主张。Flag 表示需复核，不代表其余记录已完成人工核验。
- countries.json 对应同一快照。series 包含原始指标，review_metrics 列出隔离项。names[].review 和 review_capital 分别控制名称及城市审查。

## 数据源与再使用
- Unicode CLDR 提供 UN 组成员、数值代码、地理区域、语言和货币。25 种常用名由 Node 的 Intl.DisplayNames 生成。英文展示名展开缩写并选用常见游戏用名。011/014/017/018 合为撒哈拉以南非洲，013/029/005 合为拉丁美洲和加勒比。
- [Wikidata 结构化数据](https://www.wikidata.org/wiki/Wikidata:Licensing) 采用 CC0。按 qid 关联坐标 P625、正式名 P1448 和本地名 P1705。P31 直接标记为 Q123480 的会员国有 36 个。另由编辑补入 AD、AM、AZ、LI、PY、RW、UZ，里海岸线不视作出海口。
- GeoNames 首都名称修订涉及基里巴斯、哈萨克斯坦、帕劳和缅甸，另有多角色城市。陆地邻接计入博茨瓦纳与赞比亚，不计经科索沃的阿尔巴尼亚与塞尔维亚、关塔那摩基地。
- World Bank, World Development Indicators https://data.worldbank.org/indicator/SP.POP.TOTL 、https://data.worldbank.org/indicator/AG.SRF.TOTL.K2 、https://data.worldbank.org/indicator/AG.LND.TOTL.K2 。三项指标均为 CC BY 4.0，按国家和年份筛选并核验缺失与异常值。
- 特殊边界参考 https://www.canada.ca/en/global-affairs/news/2022/06/boundary-dispute.html 和 https://treaties.fcdo.gov.uk/data/Library2/pdf/1961-TS0004.pdf 。
- sources.json 存有原文件 SHA-256、版本及统计更新日期。rebuild/ 有本地快照和 Python 3 标准库清洗脚本，进入该目录运行 python3 enrich.py，新结果写到其子目录 geo 中。

## 只读示例
SELECT * FROM comparisons WHERE region='Asia' ORDER BY population_2025 DESC;
SELECT * FROM neighbors WHERE iso3='FRA';
SELECT * FROM names WHERE iso3='GBR' AND lang='zho';
SELECT * FROM observations WHERE review=1;
