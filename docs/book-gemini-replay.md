# Gemini web replay · 154 book prompts

One Gemini web conversation answered four batches (39, 39, 39, 37) without the answer key. The prompt asked for up to five typical and five less obvious answers in English. A duplicate first batch in another tab was excluded. The web UI used automatic model selection.

The SDK evaluated 1,505 distinct question/input pairs from 1,506 responses after within-question normalization. Typo suggestions were off. The initial run matched 981 (65.18%). After reviewing the inputs, replay matched 1,077 (71.56%), with 426 unknown and two ambiguous. All 981 earlier hits stayed matched. The 96 additional hits across 43 prompts measure known-case repair. This is not independent post-change validation or a measure of human accuracy.

| Prompt group | Answers | Initial hits | Replay hits |
|---|---:|---:|---:|
| Characters in a work | 260 | 198 | 234 |
| Title words | 300 | 130 | 154 |
| Setting and place challenge | 247 | 85 | 114 |
| Author | 358 | 328 | 333 |
| Works featuring a character | 120 | 89 | 91 |
| Genre and genre by era | 160 | 105 | 105 |
| Adaptations and film decades | 60 | 46 | 46 |

The frozen pool had 6,886 answer links across 154 prompts. The revised pool has 7,233. The increase of 347 counts links between prompts and answers, including works already present under other prompts. Of the 522 initially unknown responses, 96 became matches. Both ambiguous responses remained ambiguous.

The 49 records in [title supplements](../examples/title-supplements.json) use Wikidata work IDs and sitelink counts. Display forms follow published editions where appropriate, including [E. Nesbit](https://www.penguin.co.uk/books/59569/the-railway-children-by-nesbit-e/9780241374900), [Claire North](https://www.hachettebookgroup.com/titles/claire-north/the-first-fifteen-lives-of-harry-august/9780316399630/) and [The Diary of a Young Girl](https://www.penguinrandomhouse.com/books/832421/the-diary-of-a-young-girl-by-anne-frank/).

Setting additions retain the recorded location and its broader region. Added titles use Wikidata work IDs and sitelinks. The calendar recomputes relative rarity. Keep published rounds pinned. The remaining inputs need review for missing entities, ambiguous names, scope and model errors. For instance, A Tale of Two Cities lacks a city name in its title.
