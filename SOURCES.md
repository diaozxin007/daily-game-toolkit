# Sources, scope and rebuilding

This directory is a standalone candidate. Use its own root for all commands. MIT covers code and software documentation. See [data licensing](LICENSE-DATA.md) for question content, including examples. Upstream data keeps its own terms. Keep the source notes, flags license, Unicode notice and geographical credit with copies. The raw research workspace and its Git history are outside this export.

| Pack | Evidence and limits |
| --- | --- |
| [Geography](datasets/geography/README.md) | [Country source ledger](datasets/geography/sources.json), [question rules](questions/geography/README.md). Geographic data combines Unicode CLDR, GeoNames, World Bank, Wikidata, flag-icons and IANA. Retain their separate notices and credits. Common names come from ICU/CLDR and official or native forms from Wikidata. Exclude flagged and ambiguous names before lookup. |
| [History](datasets/history/records.json) | 33 selected events, publications and documents from 1683 to 1896. Each start year links to a Wikidata revision. Selected people were checked on 2026-12-28 against direct author (P50), participant (P710), signatory (P1891) or person-to-conflict (P607) statements. Only ask for the documented relation. A participant may have had no command role. The selected list is partial. |
| [Books](datasets/imports/books_sources.md) | Literary works keyed by Wikidata ID. Use the earliest recorded publication year. A credited author, named setting or character can lead to a title. |
| [Movies](datasets/imports/movies_sources.md) | Wikidata films, directors, cast and production companies. For long-film prompts compare the shortest recorded whole-minute runtime to 120. |
| [Sports](datasets/imports/sports_sources.md) | Four sports. Separate tournament results from player profiles. Affiliation means a recorded association, not a current roster or a match appearance. Football means American football in the american-football pack. |

[Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) applies to its structured records. The geography pack also uses modified [GeoNames](https://www.geonames.org/) data and World Bank World Development Indicators, including [population](https://data.worldbank.org/indicator/SP.POP.TOTL), [surface](https://data.worldbank.org/indicator/AG.SRF.TOTL.K2) and [land area](https://data.worldbank.org/indicator/AG.LND.TOTL.K2). See [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and the pack notes for changes.

## Reviewed facts and names

[Reviewed records](datasets/reviewed.json) supplement the frozen imports at build time. Raw imports retain their original values. Four field corrections override those inputs before grouping. The year for *The Master and Margarita* uses the start of serialization, while *The Secret Garden* uses its first book edition. Joshua Kimmich’s nationality follows his club profile. Nemanja Vidić retains Serbia only. The raw citizenship record also listed a person (Q134481193) as a country. See the source and basis on each corrected answer.

Names are scoped by answer and question family or by one prompt for historical teams. The 86 supplemental answer links carry their own fact and citation. Local extra IDs identify reviewed entries within a pack. These additions do not expand the underlying profile counts or imply complete filmographies or rosters. Citations include secondary sources. Offline checks validate structure and reproducibility, not the linked pages. No visibility values are imputed. A question with missing observations remains unscored.

## Visibility snapshot

The [2026-12-28 UTC supplement](datasets/visibility.json) records 1,911 distinct Wikidata IDs and their `wikibase:sitelinks` counts from the [Wikidata Query Service](https://query.wikidata.org/), under CC0. Use `https://www.wikidata.org/wiki/<QID>` to inspect an entity. Counts are observations, not player popularity. Eleven measured zeros are retained. Unobserved counts are never replaced with zero.

* Geography uses the country QID corresponding to each ISO3 code. Sports citizenship labels map to the frozen P27 entity, retaining historical jurisdictions. Existing reviewed additions use Germany (Q183) and the United States (Q30).
* Team IDs come from the sports records and affiliation supplements. The 27 local ID mappings cover 14 team entries and 13 additional players. The baseball New York Giants use Q3024169, Buffalo Braves Q1100222 and Charlotte Bobcats the Charlotte Hornets franchise Q163480. Franchise counts may span multiple historical names.
* `visibility_qid` identifies the supplemental count used by each answer. Existing player counts remain in the sports import. New entity IDs require review. To refresh just the supplement, run `python3 datasets/imports/refresh_visibility.py`, then rebuild and verify. The stored snapshot suffices for offline builds.

## Relationship coverage

The primary profiles are a sample. Curated supplements are also inputs to the offline build. An answer added to a cast or author question does not automatically qualify for year, setting, director or duration questions. A matching name alone is insufficient to combine different works.

* [Book credits](datasets/books/credits.md) include 3,050 links to 3,014 titles. A title with paired double quotes also accepts the spelling without them where unambiguous. Only groups with at least three distinct answers are emitted.
* [Film credits](datasets/movies/credits.md) cover 3,116 actor labels, 86,976 actor–film links and 32,323 distinct additional film IDs. The same film may contribute to several questions. A cast list can omit uncredited roles.
* [Football history](datasets/soccer/affiliations.json) adds 1,074 spells for 125 players after checking all 428 soccer profiles. The [online refresh](datasets/soccer/fetch_affiliations.py) reads non-deprecated P54 statements, including normal rank, for teams classified under association football. Source: [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing), CC0. Returned periods use start and end years, with null for an absent bound. We count 1,020 unique player–team pairs. Two loan or transfer periods at one club lead to one answer. An association does not establish appearances.
* [Team names](datasets/team-aliases.json) use sport and team ID. Historical names additionally require the listed player. College sport suffixes and trailing F.C. can be omitted within a player's team question. Individual additions in baseball, basketball and American football use the source on each affiliation. Both directions use the same data. Seven previous soccer supplements overlap new facts and retain their original answer IDs.
* Sitelinks are snapshots, not sales or player counts. Refreshing data can change relative scores. Pin the bank for each round.

## Offline reproduction

Use Python 3.10+ with UTF-8. The checked-in history file is a curated input. Geography starts from the country snapshot. To rebuild that snapshot separately, see its README.

```sh
python3 -B datasets/imports/books_import.py
python3 -B datasets/imports/movies_import.py
python3 -B datasets/imports/sports_import.py
python3 -B questions/geography/build.py
python3 -B build.py
python3 -B verify.py
python3 -B -m unittest -v
```

Each JSON file in bank/ is a question array. A question has id, topic, question and answers. Each answer has a name, ID local to that question, aliases, source, sources and facts. Follow facts.record_id to the underlying record or use the ISO3 answer ID for countries. Keep all entries in sources when displaying evidence. Topic group questions require at least three records in the selected collection. Missing answers may reflect scope gaps. Verify an unfamiliar answer before rejecting it.

The starter computes relative rarity only when two or more answers all have Wikimedia sitelink counts. Lower counts rank as rarer, with ties averaged. This measures visibility across Wikimedia projects. We have no player frequency, sales or vote data in this build. Keep unscored questions unscored.

Verification rebuilds each question from its records, compares stored output and hashes, checks prompt uniqueness, checks every normalized alias for conflicts, and runs the matcher for each answer name, all book aliases and the first alias per country answer where available. These checks measure internal consistency. The historical AI benchmark in EVALUATION.md does not evaluate these packs. Use `python3 -B verify.py --record` only for a reviewed snapshot change.
