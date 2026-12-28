# Books · Wikidata literary works

**Source.** Structured statements, labels, aliases and sitelink counts from the
[Wikidata Query Service](https://query.wikidata.org/), captured 2026-12-28.
[Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) ·
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Each work links to its own QID. This dataset contains no book text or cover images.

## Rebuild offline

From the repository root, run `python3 -B datasets/imports/books_import.py`.
The importer verifies the compressed snapshot against
`datasets/books/wikidata.sha256` before writing `datasets/books/records.json`.
No credentials, network or third-party packages are required.
`source_records()` reads all 1,822 eligible works, retaining related entity IDs.
`records()` yields 1,812 normalized-title winners in source order, including
the first 1,520 works exported by `build()`. The extended pool adds 292 titles.

## How the snapshot was assembled

Start with this SPARQL query. A live refresh can change the ranking and facts.
Use the pinned snapshot to reproduce the published selection.

```sparql
SELECT ?m ?n WHERE {
  ?m wdt:P31 wd:Q7725634 ; wikibase:sitelinks ?n .
  FILTER(?n >= 12)
} ORDER BY DESC(?n) ?m LIMIT 3600
```

1. Fetch direct statements in batches of up to 200 work IDs using `VALUES ?m`.
   Read English work labels and English related labels with multilingual
   (`mul`) fallback. Keep QID-to-label maps for P31 (type), P50 (author),
   P407 (language), P136 (genre), P179 (series), P674 (characters),
   P840 (narrative location) and P166 (awards). Store distinct P577 years.
2. Exclude editions linked through P629. Require an English title containing
   a Latin letter, an earliest listed publication year between 1600 and 2026,
   and one to five fully labeled authors. Exclude anonymous, unknown or
   generic “various authors” credits.
3. Use the English description to identify novels, novellas, books, memoirs,
   biographies, autobiographies, treatises, diaries, textbooks and story or
   essay collections. Screen out non-book and aggregate types such as
   plays, films, songs, individual short stories, poems and series. Retain
   the matched form only. These heuristics can miss eligible books.
4. In batches of up to 400, collect English `skos:altLabel` strings under
   100 characters and P1545 ordinals qualified on best-rank P179 statements.
   Drop very short or nonprintable aliases, URLs, ISBN and disambiguation
   text, ordinal descriptions and a historical alias containing a slur.
5. Order by sitelinks and QID as above. After case folding, NFKD and removal
   of non-alphanumeric characters, retain the first work per title. Exclude
   aliases shared across works or equivalent to their own title. Populate
   `volume` only for a single labeled series with a single positive integer
   ordinal up to four digits. See `extra.series_names` for all labeled series.

## Interpretation

Of the 1,520 selected works, 1,321 have a labeled genre, 768 have settings,
527 have characters, 491 have series and 319 have awards. Empty fields indicate missing evidence.
The year is the earliest P577 year in the extract and may refer to a
serialization. The first alphabetically sorted genre is a display category.
Sitelinks measure Wikimedia coverage and favor well-documented titles.
They do not count sales, readers or player guesses. Use the linked item to
review ambiguous questions, especially those involving first editions.

中文摘要：本模块从 Wikidata 的文学作品独立筛选，保留作品和关联实体的
QID。精选 1,520 本，扩展判题池共 1,812 本。年份取快照中最早的出版记录，
可能对应连载。站点链接数仅表示维基项目覆盖程度，不能视为销量。
