# Easy to answer, hard to ace

This is an editorial experiment for general readers, separate from the published packs. Start with a safe guess, allow a second route to a rarer answer, then let players discover an answer they overlooked. Keep subject expertise separate from enjoyment.

## Reproduce locally

From the repository root run `npm run build`, then `node examples/book-calendar.mjs > calendar.tsv`. Columns are day, position, pattern, answer type, answer count, prompt, question ID and optional rule. The example checks all 210 submissions against the SDK. For a fixed calendar use `createDailyGame({pack: rounds[dayIndex], ordered:true, timeLimit:25})`. The host chooses the UTC day index, pins the calendar and keeps candidates server-side. Never loop an exhausted calendar silently. Existing games retain their seeded shuffle.

| Slot | Editorial goal | Pilot rule |
|---|---|---|
| 1 | Warm up | Title clue |
| 2 | Another route in | Genre or film inspiration |
| 3–5 | Change recall direction | Alternate author and cast, then setting or genre |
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

The [extra adaptations](../examples/adaptations.json) store work ID, title, sitelinks, film ID, film title, release year and an optional source URL. Use the film's Wikidata P144 statement unless an explicit publisher source is given. Local work names and visibility take precedence. The combined pilot covers 242 films, 246 pairs and 221 works. Restrict the character challenge to one representative per selected series. The previous 30-day draft used 132 distinct prompts in 210 slots. This does not prevent indirect references to the same world.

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

## Pilot 4 · Short answers under time pressure

- Keep aliases inside the work or current roster. The [publisher excerpt](https://kids.scholastic.com/content/dam/scholastic/kids/pdf/Book%20Excerpts/HungerGames_excerpt.pdf) supports Gale, Prim and Effie. Wikidata Q627215 and Q3921928 had 11 and 2 sitelinks respectively at review. A shared surname such as Bingley needs a fuller name. The SDK keeps the same question and deadline for ambiguous answers.
- For book title clues only, group equal English display titles after NFKC, case and whitespace normalization at the edges. Preserve each work ID and source in facts.works. Use the most visible work as representative and recompute the percentile once per displayed title. This prevents a bonus for guessing an obscure namesake. Keep author and series questions entity-specific.
- Optional mechanic keys prevent repeating the same recall task, including two location prompts or two film adaptation prompts. Prioritize less-used challenge patterns. In pilot 4, a warmup flag excluded titles with fewer than three answers at 30+ sitelinks from the opener. This is an editorial proxy for familiarity.
- The fourth draft had 128 distinct questions in 210 slots. All 6,256 canonical answers matched their expected representative. Five shared titles collapse across six question groups. This check measures internal consistency only. It cannot detect an absent answer or measure real player difficulty.

## Optional player and actor aliases

From the repository root run `node examples/person-packs.mjs soccer > soccer-local.json`. Other arguments are `basketball`, `baseball`, `american-football` and `movies`. Use a new output path. The four sports exports retain the original questions and answer IDs. The movies export contains 60 film-to-cast questions only. It is independent of the movie title pack. Load these JSON arrays with the SDK's build function. These local exports do not change the pinned Skill downloads.

[Reviewed spellings](../examples/person-aliases.json) are keyed by topic and Wikidata ID. Nicknames are editorial input rules. Use the source on each answer for eligibility. The matcher folds accents, so Mbappe works for Mbappé. Manning alone can resolve to either brother when only one is eligible. When both qualify, ask for a first name or initial without restarting the clock. Ronaldo stays distinct from CR7. The examples share these rules with the calendar.

## Pilot 5 · Natural input and an accessible finish

Derive short names inside one cast. Reserve canonical names and reviewed aliases before adding unique suggestions. Strip selected honorifics, preserve compound surnames, punctuation variants and regnal numbers. Do not guess a role or a country suffix. [Oz](https://www.gutenberg.org/files/55/55-h/55-h.htm) and [Treasure Island](https://www.gutenberg.org/files/120/120-h/120-h.htm) support Tin Woodman and Captain Smollett. Reviewed shared forms like Bingley still require clarification. This heuristic needs ongoing checks for descriptive character names.

[Title additions](../examples/title-supplements.json) are Wikidata work IDs mapped to English display title, sitelinks and author credit. Use the entity link on each answer. Check English labels, P50 and descriptions, rejecting film and edition records. A representative work suffices for a title-only prompt. Include nonfiction and short fiction. Literal month names can double as personal names. Down counts specifically in Watership Down because [the place](https://www.wikidata.org/wiki/Q478538) is a hill. Do not treat every occurrence of down as a landform.

| Review group | Known cases | Decision |
|---|---:|---|
| Character misses | 11 | All now score, nine wrong-work controls rejected |
| Missing title records | 14 | Thirteen clear omissions plus The Tell-Tale Heart |
| Missing landform relationship | 1 | Watership Down accepted |
| Substrings | 2 | Reject Westing as west and Bonesetter as bone |
| Unverified | 1 | Hold A Song for June pending identification |

The review described 19 title misses but named 18. No new aggregate rate is claimed for its 96 responses. A [separate 24-input sample](../tests/title-holdout.json) was fixed before matching. It was composed locally without another model or players. Initial hits were 20/24. Three missing works were April Morning, The First Fifteen Lives of Harry August and A River Runs Through It. Little Women does not contain a family relationship word. Valid recall went from 20/23 to 23/23 on replay. Reuse for regression only.

Both ends now require three answers with at least 30 sitelinks. Weaker prompts remain in the pool for other uses. Genre and genre-era share a mechanic. Q5 prefers setting twice then genre once to avoid synchronizing with Q2. The film connections include multiple films and pre-1990 films. The earlier pilot used 126 distinct prompts over 30 days and 149 over 90 days. No repeated mechanic among the three marked families, no four-day cooldown violation and no failed opening or closing threshold. Neither sitelinks nor these tests measure real-player enjoyment.

## Current book calendar · Gemini replay

The [Gemini replay](book-gemini-replay.md) covers the full pool of 154 prompts and 7,233 answer links. The first 30 days contain 127 distinct prompts in 210 slots, with 6,475 answer links when each prompt counts once. Over 90 days, 150 distinct prompts fill 630 slots. A repeated prompt counts once for coverage and once per appearance for slots.

## Offline sports preview

Run `npm run build && node examples/sports-demo.mjs > sports.html` from the repository root. Open the file locally to try one fixed seven-question round per sport. Each question allows 25 seconds. The preview embeds the answers for offline play. Keep validation on the server for competitive games.

The sports examples combine reviewed nicknames with surname and initial forms from the roster. Compound surnames such as van der Sar stay together. A registered single name takes precedence over a generated shortcut. Shared forms within a question require clarification on the same timer. Team initials prompts count identical display names once.
