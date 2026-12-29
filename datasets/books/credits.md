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
The resulting 3,050 credits cover 3,014 works across 311 author labels.

These are metadata matches, not independently reviewed complete bibliographies.
Descriptions may misclassify book forms. P50 can include collaborations and
P577 may describe serialization. No evidence of credit is inferred from a
blind answer, from a family relationship or from editing a manuscript.

## Reviewed author prompts

Use the author of the whole work, including co-authors. A foreword or one
contribution to a multi-author anthology is insufficient. Apply these decisions
only to the listed author/work pairs when rebuilding the snapshot.

* Keep Tolkien’s [The Lord of the Rings](https://www.wikidata.org/wiki/Q15228)
  as a separate answer from its volumes, and [The Silmarillion](https://www.wikidata.org/wiki/Q79762)
  separately from Quenta Silmarillion. The generic description filter drops
  both works. Use their recorded sitelink counts. Accept LOTR for the whole
  work and Hobbit for [The Hobbit](https://www.wikidata.org/wiki/Q74287).
* Exclude Neil Gaiman’s [foreword for Cory Doctorow](https://craphound.com/news/2014/12/10/information-doesnt-want-to-be-free-the-audiobook-read-by-wil-wheaton-if-you-were-to-share-this-id-consider-it-a-personal-favor/)
  and his contribution to [Noisy Outlaws](https://store.mcsweeneys.net/products/noisy-outlaws-unfriendly-blobs-and-some-other-things-dot-dot-dot).
* Exclude [Road Rage](https://stephenking.com/works/audiobook/road-rage.html)
  for Stephen King. He co-wrote Throttle, one of the two stories.

## Work index and book prompts

Run `python3 -B build.py books` to rebuild [entities.json](entities.json) and the pack. A Wikidata ID identifies a work. The first entry supplies the display title and sitelink snapshot. Core profiles take precedence over extra credits. The index includes works with partial metadata. Missing attributes mean unknown. Award fields include list appearances.

[Book review](book-review.json) records a 2026-12-29 Wikidata lookup. Each title maps to a title and sitelink count by work ID. Follow https://www.wikidata.org/wiki/ plus the ID. Supplementary tags use P50 (author), P136 (genre), P921 (subject), P407 (language), P674 (character), P840 (setting) and P179 (series). These are candidate facts for review. New P50 claims alone do not expand an author's answer key. The seven reviewed answers keep their local IDs and cite their work IDs separately for scoring.

The four title prompts group by whole Unicode words in the display title or an approved regional title. Weekday plurals and possessives count. Fictional animals, plays, short stories and poems are in scope. A word in a title never implies a plot tag. Identical normalized titles within a prompt retain one answer. The [audit](title-audit.csv) covers 193 prior misses, not the entire catalog.

The US title [The Golden Compass](https://www.wikidata.org/wiki/Q169976) supplies its own color clue. Four short inputs are editorial aliases scoped to individual works. [A Duet with an Occasional Chorus](https://www.gutenberg.org/files/5260/5260-h/5260-h.htm) corrects the spelling on Q124080746. Q108848797 and Q125363185 remain in raw credits only until English equivalents can be established.

## Book content tags

[subjects.json](subjects.json) freezes English-labeled Wikidata P921 statements for the 4,648 work IDs checked on 2026-12-29 (CC0). To repeat the lookup, substitute batches of work IDs in this query.

```sparql
SELECT DISTINCT ?work ?subject ?label WHERE {
  VALUES ?work { wd:Q104881034 }
  ?work wdt:P921 ?subject .
  ?subject rdfs:label ?label .
  FILTER(LANG(?label)="en")
}
```

Keep raw subjects in `tags.subjects`. Use `tags.content` to group works by reader interests. Each label has one or more entries in `content_evidence`. P921 identifies a subject by ID. P136 identifies an editorial mapping from a specific genre. Neither is a verified plot summary. Missing tags mean unknown. Title tokens never assign content. Check evidence before making an answer key.

## Typed relationships

From a full checkout run `python3 -B book_relations.py` after rebuilding books, then `python3 -B verify.py`. Run `npm run build && node examples/book-relations.mjs` for [four free-text examples](../../examples/book-relations.mjs). Load [works](entities.json) and [relations](relations.json) together with `indexBooks(works, relations)`. The SDK builds the reverse index in memory. The two data files are repository assets outside the npm runtime and normal question pack downloads.

| Call | Candidates |
| --- | --- |
| `forWork(workId, kind)` | Characters, locations, series or objects for one work |
| `worksFor(kind, id)` | Works linked to a typed entity |
| `forSeries(seriesId, kind, volume?)` | Union across linked works, deduplicated by ID. A numbered query requires a recorded volume for that series. |

Use the returned answers with `matchAnswer` or a reviewed Classic question. Coverage is partial. Unknown answers require review. No new rarity scores are implied. A named object has a documented example work, not an exhaustive list of appearances. Identical labels can denote different entities. Preserve ambiguous matches.

The base Wikidata snapshot supplies P674 (character), P840 (narrative location), P179 (series) and series-specific P1545 (ordinal). [Supplemental IDs](relations-source.json) include additional Wikidata statements and selected English aliases. Short forms are editorial inputs scoped to the linked entity. Each object links to its Harry Potter encyclopedia entry. Character fixes replace the American academic Q16730114 with the series character Q10367000 for The Sea of Monsters and collapse the historical pirate Q1979876 into the fictional Q27926971 for Treasure Island. The Book Thief's Death has a local ID separate from Discworld. Existing answer packs remain unchanged.
