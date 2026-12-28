# Sports data sources

The four sports packs use [Wikidata structured data](https://www.wikidata.org/wiki/Wikidata:Licensing) (CC0 1.0), retrieved on 2026-12-28 via [WDQS](https://query.wikidata.org/). Only structured facts and labels are included. No external sports site data, articles, images, private player dumps or season statistics are needed.

## Rebuild

Run `python3 -B datasets/imports/sports_import.py` from the repository root. The Python standard library checks the compressed snapshot against `sports_wikidata.json.sha256` before regenerating the four player lists and four results files. This frozen extract retains candidate QIDs and counts, profile statements, qualifying affiliations, identifier property presence, and finals. Querying live Wikidata can change the sample.

## Sampling and evidence

For each occupation, run this query with its QID substituted for Q937857.

```sparql
SELECT ?m ?n WHERE {
  ?m wdt:P106 wd:Q937857 ; wikibase:sitelinks ?n .
  FILTER(?n >= 3)
} ORDER BY DESC(?n) ?m LIMIT 450
```

| Sport | P106 | Team P641 | At least one player identifier property | Rows |
|---|---|---|---|---:|
| Soccer | Q937857 | Q2736 | P2446 | 428 |
| Basketball | Q3665646 | Q5372 | P2685 | 371 |
| Baseball | Q10871364 | Q5369 | P3541 or P1825 | 348 |
| American football | Q19204627 | Q41323 | P3561, P3539 or P9338 | 295 |

We test only whether Wikidata has a corresponding player identifier. This reduces incidental college-only affiliations and favors well-documented professional players, particularly US leagues. The selection remains incomplete and includes multi-sport athletes and entertainers who played professionally. Sitelinks measure Wikimedia coverage. They cannot measure fan recognition directly.

- Resolve English labels or multilingual defaults. Keep one normalized name per sport, preferring higher sitelink counts. The 1,442 rows represent 1,434 distinct people. Deduplicate across sports using QID.
- Fetch P27 citizenship, P569 birth year (null if ambiguous), and P413 positions restricted to the per-sport QID lists in the importer. Missing values are unknown. Citizenship can include historical countries.
- Require at least one best-rank P54 membership whose team has the corresponding P641. Omit the English Schools' Football Association and inconsistent year ranges. Preserve P580/P582 years when known. The 7,251 affiliations can include colleges, junior and national teams, loans or repeated spells. Membership alone does not prove an appearance. The compatibility field `team` takes the earliest dated affiliation, with undated entries last. Use `extra.teams` for evidence. `season` stays null.
- Follow each player's `source` to the Wikidata entity. Each stored team ID also resolves at https://www.wikidata.org/wiki/ followed by the QID.

## Championship results

Resolve the English article sitelinks via schema:about for men's FIFA World Cup finals (1954–2022, every four years), NBA Finals, World Series and Super Bowls (2011–2025, by championship calendar year). Use P1923 for the two final teams, or P710 for World Series entries lacking P1923. Require a unique P1346 winner among those two. The other team is the runner-up. For NBA finals missing P1346, use the corresponding NBA season winner and record both entity URLs in `sources`. Soccer labels omit the national team suffix and can use today's country name for historical teams. The snapshot keeps event, team and season QIDs for auditing.
