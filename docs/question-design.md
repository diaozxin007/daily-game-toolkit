# Easy to answer, hard to ace

This is an editorial experiment for general readers, separate from the published packs. Start with a safe guess, allow a second route to a rarer answer, then let players discover an answer they overlooked. Keep subject expertise separate from enjoyment.

## Reproduce locally

From the repository root run `npm run build`, then `node examples/book-calendar.mjs > calendar.tsv`. Columns are day, position, pattern, answer type, candidate count, prompt and question ID. The example checks all 210 submissions against the SDK. For a fixed calendar use `createDailyGame({pack: rounds[dayIndex], ordered:true, timeLimit:25})`. The host chooses the UTC day index, pins the calendar and keeps candidates server-side. Never loop an exhausted calendar silently. Existing games retain their seeded shuffle.

| Slot | Editorial goal | Pilot rule |
|---|---|---|
| 1 | Warm up | Title clue |
| 2 | Another route in | Genre or film inspiration |
| 3–5 | Change recall direction | Rotate author, story location and cast |
| 6 | Specialist challenge | Character, century and genre, film decade or narrower setting |
| 7 | Finish with choices | Different title clue |

The pilot connects literature and geography through settings. Film links also work in reverse from screen to page. No exact prompt in the previous four rounds. Skip repeated focus keys, overlapping top-three visibility IDs and any answer ID usable three times. Focus uses authors for cast questions and the first linked work for character clues, so shared fictional worlds can still escape detection. The planner backtracks inside a day and throws if that day cannot be filled. A blocked day may need an earlier editorial change.

## Review before publication

These are candidate sets. Title words come from literal English token lists, so a homonym can match and an unlisted term can be missed. Cast edges come from the local relation graph. Character counts in [characters.json](../examples/characters.json) are a 2026-12-29 Wikidata Query Service snapshot for the 16 selected casts, using `SELECT ?a ?n WHERE { VALUES ?a { ... } ?a wikibase:sitelinks ?n }`. The work ID and edge source are retained. Zero is measured. Missing or uniform visibility disqualifies a prompt. The author shortlist requires at least eight answers and two works with 25 or more sitelinks. These are editorial assumptions.

Reject unclear boundaries, missing evidence, common false rejections or impractical typing before assigning any score. Review initial access (25), choice (25), association (15), rarity opportunity (15), discovery (10), imagery (5) and shareability (5). Record audience and difficulty separately. Leave unmeasured player outcomes blank.

## Blind probes

Run separate fresh sessions with only the prompts in `probes`. Request one instinctive answer, one unusual answer, then six distinct answers per question. Save one pipe-delimited row per probe, eight entries in that order. Run `node examples/evaluate.mjs responses.txt --baseline` and omit the flag for alias replay. Dashes denote unrecognized inputs. Inspect every miss for invalid answers, ambiguity and missing evidence. Compare bonuses only for pairs with two matches and report the denominator alongside both hit rates.

On 2026-12-29 three Gemini chats received the same 18 short English cues, without answer keys. The two self-corrections were transcribed as the final choices. Direct hits were 13/18, 7/18 and 67/108. Character alias replay raised the third to 70/108. Mean paired bonus gain was 48.86 across just seven matched pairs, all character or author prompts. No paired title results. These figures measure matching on a development sample. They cannot establish factual accuracy, enjoyment or retention. Keep model transcripts private.

Compare attempts, timeouts, accepted-answer distribution, audited false rejections and continuation at the same slot. Measure completion and next-day return across complete rounds. Do not infer effort from elapsed time alone.

## Pilot 2 · Books, people and films

The second slot accepts broad genre and screen connections. Run the same calendar command. The final TSV column carries a title rule for the host UI. Treat all rows as review drafts. A word must appear in the English title. Case, possessives, hyphens and listed plural forms are allowed. The clue may be metaphorical. A character's species inferred from the plot does not qualify. See the thirty explicit boundaries in `titleRules`. A literal token can still be a homonym. Verify ambiguous titles before promotion.

[The pilot snapshot](../examples/book-links.json) was collected on 2026-12-29. Film IDs come from both local movie files. Query Wikidata with `VALUES ?film { ... } ?film wdt:P144 ?work` and intersect by exact local work ID. Keep the 229 unique pairs linking 225 films and 205 written works. Each film can have multiple sources. A connection includes inspiration and partial adaptations. The decade uses the local film year. The scoped sample cannot settle every valid film suggestion.

For each new work use `{ ?work wdt:P674 ?person } UNION { ?person wdt:P1441 ?work }` with English labels and wikibase:sitelinks. The latter property can also return objects, events and locations. The reviewed allowlist retains 116 character links across ten further works. Review for omissions before public use. Additional title records use English labels, author and description checks and measured sitelinks. Lookup each QID at https://www.wikidata.org/wiki/ followed by its ID. Wikidata data is CC0.

Of the initial 57 misses, replay repaired 3 aliases and 7 missing title matches. Editorial triage marked 22 off-topic, 8 ambiguous, 6 confirmed omissions missing comparable scoring data and 11 unresolved. Preserve evidence for unresolved answers and avoid assigning zero visibility. Replay now yields 13/18, 7/18 and 77/108. These results reuse the same answers and do not measure generalization.

## Pilot 3 · Challenge rotation and other topics

The [extra adaptations](../examples/adaptations.json) store work ID, title, sitelinks, film ID, film title, release year and an optional source URL. Use the film's Wikidata P144 statement unless an explicit publisher source is given. Local work names and visibility take precedence. The combined pilot covers 242 films, 246 pairs and 221 works. Restrict the character challenge to one representative per selected series. The first 30 days use 132 distinct prompts in 210 slots. This does not prevent indirect references to the same world.

Two independent chats (Gemini and DeepSeek) supplied ten work titles each per cue without seeing answer keys. Direct matches on the original snapshot and after reviewing the same sample were as follows.

| Film cue | Before | Replay |
|---|---:|---:|
| Any year | 16/20 | 20/20 |
| 1990s | 16/20 | 18/20 |
| 2000s | 9/20 | 19/20 |
| 2010s | 14/20 | 19/20 |

Count repeated submissions separately. The four outstanding strings are Goodfellas, The Godfather Part III, Slumdog Millionaire and The Social Network. Check editions and film-only titles individually. These are raw match counts, not a verdict on validity. The replay is in-sample and needs a new holdout before generalizing.

Run `node examples/topic-calendar.mjs > topics.tsv` after building. Optionally append one topic argument instead of redirecting. The first column is topic, followed by day, position, pattern, answer type, answer count, prompt and ID. Import `calendars.soccer()` for example to get ordered rounds. Use only with the corresponding collection visible. This is a limited selection and will reject some real answers outside it.

- Movies, geography and four sports each have 30 rounds with a two-day cooldown. Four middle patterns rotate through Q6. Lead with constrained positions in sports before choosing broader prompts. Initials use the normalized displayed name. Film casts use one installment from each of several recurring franchises.
- The history collection has only 33 records. Use one round of battles, events, people and publications. Do not recycle it as a month.
- [Wikidata snapshot](../examples/topic-links.json), 2026-12-29, CC0. For the 60 most linked local films collect P161 cast IDs, English labels and sitelinks. Match P36 capitals to the local country by QID and city by GeoNames ID or exact city label. The snapshot covers 192 countries and does not claim every seat of government. History uses local record revisions and sitelinks on event and relation IDs. These values approximate visibility and do not measure player choices.
