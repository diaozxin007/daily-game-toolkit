# Geography answer key

**English** · [简体中文](README.zh-CN.md)

[Questions](prompts.json) · [Answer key](answers.json) · [Review table](answers.csv) · [Data notes](../../datasets/geography/README.md)

269 English prompts link to 2,750 correct country entries across twelve categories. Each prompt asks for one example. Its key lists every qualifying country within the 193 UN members in geography v0.3.

Use the prompt ID to join files. Each answer has a stable ISO alpha-3 key, the original alpha-2 code and a display name. For example, the Central Asia prompt accepts Kazakhstan, Kyrgyzstan, Tajikistan, Turkmenistan and Uzbekistan. Keep the answer key server-side for competitive games.

Run `python3 questions/geography/build.py` at the repository root to regenerate both answer files offline. The script tests every country against each stored rule. Identical answer sets and duplicate prompt IDs fail the build.

- Geographic regions use the CLDR hierarchy with the editorial groupings in the data notes. Borders include the overseas cases documented in the dataset.
- Spelling questions use the English game list. Turkey, Cabo Verde and Democratic Republic of the Congo retain their earlier spellings. Letter counts ignore punctuation, spaces and combining marks.
- The set is exhaustive within the stated snapshot. Independent editorial review, player input matching, typo tolerance and rarity scoring are separate steps.

## Build your own answer matcher

Show the scope once in the game rules. The English question text omits it.

| File and field | Shape and purpose |
| --- | --- |
| `prompts.json[]` | `id` (string) joins to the key. `topic` labels the category. `question` is the English text. All conditions in `rule` must hold. |
| `answers.json` | `dataset`, `version`, `scope`, `language`, `exhaustive_within_snapshot` describe the snapshot. |
| `questions[]` in the key | Each prompt plus `answer_count` (integer) and `answers[]`. Any one listed country is correct. |
| `answers[]` | `iso3` joins to the country, `iso2` is its two-letter code, `name` is the game display name. |
| `countries.json[iso3].names[]` | `lang` identifies the language, `kind` the name type, `value` the text. Skip records flagged `review: true` until checked. |

For question `geo-de68884d9f`, the key includes `{"iso3":"KAZ","iso2":"KZ","name":"Kazakhstan"}`. Look up `countries["KAZ"].names` for additional spellings. Several names can identify one country, and a name can identify multiple countries.

### Copy this prompt into your coding assistant

```text
Build a local answer matcher in [language] for this repository.
Read questions/geography/answers.json and datasets/geography/countries.json.
Implement match(questionId, input). Find the question by questions[].id.
Resolve input to a country using game display names and unflagged names[].value
in [accepted languages]. Use iso3 as the identity. Check membership in
the question's answers[].iso3. Never change eligibility based on a translation.
Make case handling, acceptance of country codes and typo tolerance configurable.
Do not autocorrect an exact country name into a different country.
Return the status (correct, incorrect, ambiguous or unknown) and the resolved
iso3 if unique. Include tests for case, missing letters, ambiguous names and
a valid country outside the answer set. Leave the source files unchanged.
```
