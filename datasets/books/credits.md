# Supplementary book credits

Run `python3 -B datasets/books/supplement.py` from the project root to reproduce
`credits.json` offline. The pinned `credits-source.json.gz` contains the Wikidata
Query Service results used here (2026-12-28, [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing)).
Use `--refresh` only to replace the snapshot with current data via curl.

Include the remaining 292 titles from the original 1,812-work pool. For each
of the 162 author IDs represented in at least three works in that pool, query
direct author (P50) statements, English labels and descriptions and earliest
P577 years. Reject P629 editions, screen book forms by description, and exclude
titles already represented for that author by normalized name or alias.
For duplicate new titles prefer the higher sitelink count. Visibility is the
work's Wikidata sitelink count, including zero. No guessed aliases or dates.
The resulting 3,051 credits cover 3,015 works across 311 author labels.

These are metadata matches, not independently reviewed complete bibliographies.
Descriptions may misclassify book forms. P50 can include collaborations and
P577 may describe serialization. No evidence of credit is inferred from a
blind answer, from a family relationship or from editing a manuscript.
