# What does a missed answer mean?

## Blind 06 · independent sample and repair replay

Gemini and DeepSeek answered 400 English prompts with previously sampled IDs and exact prompt texts excluded. The set contains 200 single prompts and 200 paired prompts. The first 72 paired prompts were asked again as lists in separate chats. Related topics and entities can recur. The history pool had 23 single and one multi-answer prompt left, so 14 slots moved to other packs. Web model versions and tool use were not independently controlled.

| Task | Non-empty | Direct hits | Replay hits | Gain |
|---|---:|---:|---:|---:|
| single | 400 | 362 | 374 | 12 |
| common | 250 | 214 | 221 | 7 |
| rare | 245 | 188 | 209 | 21 |
| list | 356 | 238 | 263 | 25 |
| all | 1251 | 1002 | 1067 | 65 |

DeepSeek left 303 of 400 paired slots blank and returned no answers for 53 of 72 lists. Gemini left two paired slots blank. Each non-empty response counts once, including repeated answers across runs. We reviewed all 38 first-pass misses among the 400 single-answer responses, with 19 candidate coverage issues, five naming issues, nine granularity issues, two scope issues and three likely model errors. Those 19 cases were candidates for review within one task. The other 211 misses were outside this full triage. The review did not independently verify every hit or estimate a player false-rejection rate.

The revised bank uses evidence gathered after inspecting misses. Replay tests compatibility with the same inputs. It cannot estimate performance on unseen prompts. No typo correction was enabled. Further evaluation should freeze a new sample first.

### Estimated recall on the original single-answer task

| Model | First-pass matches assumed correct | Supported misses (coverage + naming) | Likely model errors | Unresolved | Replay matches / provisionally correct |
|---|---:|---:|---:|---:|---:|
| Gemini | 182 | 9 + 3 | 0 | 6 | 188 / 194 |
| DeepSeek | 180 | 10 + 2 | 3 | 5 | 186 / 192 |
| Both | 362 | 24 | 3 | 11 | 374 / 386 (96.9%) |

This estimate uses the same 400 single-answer responses before and after corrections, with typo suggestions off. We excluded the 3 likely errors and 11 unresolved responses from both denominators. The first pass recognized 362 / 386 (93.8%). The replay recovered 12 additional responses. The estimate depends on treating all initial matches as correct and does not extend to the paired or list tasks.

### Regression check against the ten packs at c994c2b

We replayed the original non-empty responses with daily-game-toolkit 0.1.0, using the question ID and comparing the exact English prompt. Typo suggestions stayed off.

| Prompt status | Responses | Earlier repair replay | SDK replay |
|---|---:|---:|---:|
| Same ID and text | 862 | 726 | 726 (84.2%) |
| Same ID, edited text | 169 | 145 | 145 |
| ID absent from current packs | 220 | 196 | Excluded |

All 862 comparable inputs retained their individual hit or miss status. Edited prompts are reported separately because the answer request may have changed. The original 85.3% includes retired questions, so comparing it directly with 84.2% would mix different samples. A new blind test would require fresh responses.

## Blind 05 · 28 December 2026

We froze 400 English questions across eight packs and sent only prompts to Gemini and DeepSeek in six new web chats. We asked for no search. DeepSeek reported searching 25 pages in the paired run. Neither model received our answer keys. We excluded prior sampled IDs and identical prompt text, but related questions can remain.

| Task | Direct matches / attempted | Empty slots or lists |
| --- | ---: | ---: |
| Single | 366/400 | 0 |
| Common | 256/348 | 52 |
| Uncommon | 201/263 | 137 |
| Lists | 327/446 | 15 empty lists |

The list task repeated 72 paired prompts, allowing up to five answers each. The matcher accepted 1,150 of 1,457 nonempty responses (78.9%) with typo suggestions off. Counting abstentions on fixed slots, common answers matched 256/400 and uncommon answers 201/400. DeepSeek left 130 of 200 uncommon slots blank. Prompt labels do not establish actual rarity.

Review of 307 misses found 124 candidate coverage gaps under an open interpretation, 67 candidate naming mismatches, 45 apparent model errors, five responses to three disputed keys, 22 scope or interpretation issues and 44 unresolved responses. Hits were checked against the source snapshots. They were not independently fact-checked in full. Scores count repeated answers across runs. This sample measures compatibility with our snapshot and does not estimate player behavior or factual accuracy. Sample composition, data sources and matching differ from the historical run below.

### Same-input regression after review

| Task | Original direct hits | Replay direct hits |
|---|---:|---:|
| Single | 366/400 | 384/400 |
| Common | 256/348 | 307/348 |
| Uncommon | 201/263 | 238/263 |
| Lists | 327/446 | 415/446 |
| All attempted | 1,150/1,457 (78.9%) | 1,344/1,457 (92.2%) |

The original responses informed the repairs. This is an in-sample check, not a fresh blind result. All original hits retained their canonical answers. Of 194 gained hits, 67 came from names, 123 from supplemental facts and four from corrected keys. No typo rescue was enabled.

Two decisions matter. Cleveland Cavaliers is a team and does not answer a citizenship question, so one original coverage candidate moves to model error. For *The Master and Margarita*, serialization began in 1966 and ended in 1967. Only the start year qualifies here. The 113 remaining misses comprise 46 apparent model errors, that one end-year answer, 22 scope or interpretation issues and 44 unresolved responses.

## Earlier research snapshot

These figures describe a separate Daily List research snapshot of 12,524 English questions. The starter contains eight examples. Running its tests does not reproduce this research.

We hid answer keys from Gemini and DeepSeek for 400 prompts. We asked for a common and a rare answer, then asked for lists on 72 of those prompts. Scores count each submitted string, including repeats across runs. Single responses include two abstentions. List mode excludes empty answers and question marks. We enabled expanded answers and disabled typo rescue.

| Mode | Raw hits | Contradicted | Failed sports scope | Bank gaps | Pending | Abstained | Same-input replay |
|---|---:|---:|---:|---:|---:|---:|---:|
| Common | 634/800 | 3 | 29 | 27 | 106 | 1 | 661/800 |
| Rare | 590/800 | 6 | 34 | 22 | 147 | 1 | 612/800 |
| List | 373/938 | 68 | 228 | 42 | 227 | 0 | 415/938 |

For example, *The Goonies* fits a Richard Donner question but its [114-minute runtime](https://en.wikipedia.org/wiki/The_Goonies) disqualifies it when the prompt also requires 120 minutes. A team-pair answer must meet both conditions inside the specified seasons. Sports scope failures apply only to those snapshots.

After deduplication, 771 unresolved question-answer pairs yielded 55 direct contradictions, 266 sports scope failures, 62 bank gaps and 388 pending cases. We preserved the original hits during replay. Only 482 of the 1,597 original hits had supporting positive controls. Factual accuracy across all responses remains unknown.

Use the repaired sample for regression. To estimate generalization, freeze a new set before changing the bank. Keep ambiguous, unknown and skipped answers separate. Do not infer player behavior from model responses.
