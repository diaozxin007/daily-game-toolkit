# Film data v0.4 · 电影数据

[Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) · 2026-12-28 · [pinned snapshot](../movies/wikidata.json.gz) · [SHA-256](../movies/wikidata.sha256)

The 1,522-film selection comes from Wikidata. The import uses structured statements and labels. Keep the QID on every record. The question IDs and film sample changed from v0.3. Previous blind evaluations remain historical.

## Candidate selection

Run the following query at [Wikidata Query Service](https://query.wikidata.org/). Results change over time. Use the frozen snapshot for offline reproduction.

    SELECT ?m ?n WHERE {
      ?m wdt:P31 wd:Q11424 ; wdt:P364 wd:Q1860 ; wikibase:sitelinks ?n .
      FILTER(?n >= 25)
    } ORDER BY DESC(?n) ?m LIMIT 2600

For each item read English or multilingual labels, P57 (directors), P136 (genres), P161 (cast), P272 (production companies) and P577 (publication dates). Preserve linked IDs. For P2047 keep best-rank statements expressed in minutes (Q7727). Omit missing labels. Use a single deterministic display label per linked ID. English may be one of several original languages.

Require title, director, genre, earliest listed year in 1900–2026 and shortest listed whole-minute runtime in 60–360. The snapshot retains qualifying candidates. Collapse normalized title collisions in query order and take the first 1,522 distinct titles for the curated set. Keep the remaining distinct titles for expanded judging. A title collision can exclude a remake. Genre order and cast order carry no editorial significance. A shorter cut can exclude a film from a long-film question.

## Offline rebuild

Run `python3 -B datasets/imports/movies_import.py` then `python3 -B build.py movies`. Only the Wikimedia sitelink count is used for relative scoring.

## 中文口径

按 Wikidata 的站点链接数重新选片，未沿用旧库的投票排名。原始语言包含英语，允许多语种电影。导演、演员、制作公司、类型保留实体编号与标签。上映年取所列最早年份，片长取分钟单位下最短的整数记录。按去重后的片名选前 1,522 部，其他符合条件的片目只供扩展判题。站点链接数反映跨项目覆盖度，不能换算成投票数、票房或实际玩家作答概率。电影 v0.3 的盲测结果仅供历史对照。
