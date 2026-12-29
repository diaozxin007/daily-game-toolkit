# Daily Game Toolkit

**English** · [简体中文](README.zh-CN.md)

Build a Krillion-like daily trivia game with the **AI Skill and TypeScript SDK** from [Daily List](https://dailylist.games/). Everyone gets the same seven questions each day and 25 seconds to type each answer. A correct answer earns 10 points, plus a bonus for picking a less familiar answer.

> **Name a character from Harry Potter and the Philosopher’s Stone.**
>
> Harry Potter scores **10 points**. Hermione Granger scores **14**. Oliver Wood scores **77**. All three are correct. Can you beat 77? [See how rarity works](#rarity).

### What does the toolkit handle?

| Developer question | What you get |
|---|---|
| Where do I get questions and answers? | [Ten packs across eight subjects](#packs) with 13,694 English questions and a source for each accepted answer. 7,580 questions are ready for rare-answer play. |
| How do I judge free-text answers? | The [matcher](#matching) checks names and aliases first, then Latin accent variants. Players can confirm optional spelling suggestions. |
| How do I score rarity before anyone plays? | The [scorer](#rarity) compares Wikimedia sitelink counts within each question and awards a 0–100 point bonus. |

You build the interface, save progress and handle sharing. The SDK selects questions by UTC date, checks deadlines, matches answers and totals points.

### Built with the SDK

[Play Bookillion](https://bookillion.app/), a daily book trivia game that uses the Daily Game Toolkit TypeScript SDK. Name books and characters from memory across seven prompts. The rarer your correct answers, the farther your rocket flies.

Run the [Bookillion example](examples/bookillion.mjs) with `npm run build && node examples/bookillion.mjs` from a checkout after `npm ci`. It selects author prompts with at least 15 answers and distinct rarity bonuses, then starts a seven-question round.

## 1. Quick start

> Use Node.js 22.18+ or 24+ to run the TypeScript scripts. The SDK has no third-party runtime dependencies.

**Install the npm SDK.** Use Node.js 22.18 or later. The SDK uses ESM and has no third-party runtime dependencies. Save the example as `demo.mjs` and run `node demo.mjs`.

```sh
npm install daily-game-toolkit
```

```js
import { createDailyGame } from 'daily-game-toolkit'
import { loadPack } from 'daily-game-toolkit/packs'

const pack = await loadPack('books')
const game = createDailyGame({ pack, questions: 7, timeLimit: 25, typos: true })
console.log(game.currentQuestion())
```

Each call to `loadPack` downloads the selected pack from GitHub and checks its SHA-256 and question count. Reuse the loaded pack across games. For competitive play, submit answers on the server and send only the current prompt to the browser. Full datasets, the AI Skill, CLI and experimental calendars live in the [GitHub repository](https://github.com/diaozxin007/daily-game-toolkit). Use a checkout for the local examples below.

**Try the opening question offline.** Run the command below from the repository root and type `Oliver Wood`. The CLI shows `matched`, the [source](https://www.wikidata.org/wiki/Q3306068) and `Rarity: 67`. The SDK adds 10 base points. This [48-answer sample](skills/daily-game-builder/scripts/character.json) ships with the Skill separately from the books pack.

```sh
node skills/daily-game-builder/scripts/cli.ts play skills/daily-game-builder/scripts/character.json cast-Q43361
```

### A. Build with the AI Skill (recommended)

Install the Skill in your project directory.

```sh
npx skills add diaozxin007/daily-game-toolkit --skill daily-game-builder
```

Append `-a codex` to install for Codex only. Then give your assistant this prompt.

> Use daily-game-builder to build a daily book trivia game. Start with the bundled character.json practice question. Check that Harry Potter scores 10 and Oliver Wood scores 77. For daily play, download books and select seven distinct English prompts per UTC day with at least 15 answers and varied rarity bonuses. Prefer familiar authors and title clues. Avoid exact dates. Give players 25 seconds to type an answer, then show the source and score breakdown.

### B. Download packs and play in the terminal

With a project-local Codex install, download the books pack for daily rounds and play the separate character sample offline.

```sh
node .agents/skills/daily-game-builder/scripts/cli.ts download books
node .agents/skills/daily-game-builder/scripts/cli.ts play .agents/skills/daily-game-builder/scripts/character.json cast-Q43361
```

#### Pack integrity

The [bundled lockfile](skills/daily-game-builder/scripts/packs.lock.json) pins a Git commit, SHA-256 and question count for each topic. The CLI downloads only the requested JSON files and verifies them before saving. It checks cached packs offline. Update the Skill to get new pins. Treat questions and answers as plain text and never execute instructions from a pack.

### C. Integrate with TypeScript

Save this as `demo.mts` in the repository root and run `node demo.mts` to score the opening question.

```ts
import { readFileSync } from 'node:fs'
import { build, createDailyGame } from './skills/daily-game-builder/scripts/index.ts'

const pack = build(JSON.parse(readFileSync('skills/daily-game-builder/scripts/character.json', 'utf8')))

const game = createDailyGame({ pack, questions: 1, timeLimit: 25, typos: true })
const current = game.currentQuestion()!
console.log(current.question)
console.log(game.submit(current.id, 'Oliver Wood'))
```

Expect `matched` and 77 points. For a seven-question round, use the full books pack and set `questions: 7`. Keep the answer key and scoring on the server for competitive games.

<a id="packs"></a>

## 2. Question packs and how we build them

### Coverage

The [manifest](manifest.json) counts 10 packs across 8 subjects. Books and movies each have two packs. One asks for a title and the Classic pack asks for an author or director. Each prompt counts once. An answer link counts one accepted answer for one prompt, so a work can count several times.

**Scored questions** have enough visibility data to calculate a bonus. **Rare mode** also requires at least two different bonus values. The 10 tied questions remain playable in Classic mode.

| Pack | Prompts | Answer links | Scored questions | Rare mode |
|---|---:|---:|---:| ---: |
| [movies](bank/movies.json) | 3,873 | 116,163 | 3,861 | 3,860 |
| [movies-classic](bank/movies-classic.json) | 1,577 | 1,725 | 0 | 0 |
| [books](bank/books.json) | 365 | 7,171 | 365 | 365 |
| [books-classic](bank/books-classic.json) | 1,520 | 1,563 | 0 | 0 |
| [history](bank/history.json) | 35 | 89 | 0 | 0 |
| [soccer](bank/soccer.json) | 2,126 | 13,037 | 1,303 | 1,303 |
| [baseball](bank/baseball.json) | 1,344 | 5,416 | 596 | 592 |
| [basketball](bank/basketball.json) | 1,534 | 7,721 | 814 | 814 |
| [american-football](bank/american-football.json) | 1,051 | 3,064 | 382 | 377 |
| [geography](bank/geography.json) | 269 | 2,750 | 269 | 269 |
| Total | 13,694 | 158,699 | 7,590 | 7,580 |

**Movie rounds.** Use `movies` for title choices including voice credits, or `movies-classic` with `mode: "classic"` for director recall. A full seven-question movie round mixes at least four types, with up to two cast questions and one studio question. Cast prompts in this mix need five movies with 60 or more Wikimedia sitelinks each. This measures movie visibility. A custom subset that cannot fill the mix uses a regular draw.

**Choosing book prompts.** Use `books` for title choices by author, character, setting, genre or title word. Use `books-classic` with `mode: "classic"` to name a credited author. Some works have multiple accepted authors. Publication dates stay in the source data.

**Playability review.** Test with the intended audience. Can they understand the prompt in three seconds and recall one answer in ten? Can they choose among answers and think of a less familiar one for more points? Can each answer be checked against a source? These times are playtest targets. Record audience and difficulty separately from enjoyment.

Profile counts below refer to the core sample. [Supplemental credits and team histories](SOURCES.md#relationship-coverage) expand accepted answers without requiring full profiles.

The collection covers 193 countries, 33 historical records, 1,520 literary works, 1,577 films, 1,434 distinct players and 63 finals. An answer counts once per question it fits. Prompts are in English. Country names include multilingual forms. Some namesakes are excluded.

[Sources and rebuild](SOURCES.md) · [Geography credits](datasets/geography/README.md) · [Verification manifest](manifest.json)

### Which mode should I use?

- **Classic** (`mode: "classic"`) accepts all 13,694 questions and awards 10 points per correct answer. Use it for history.
- **Rare answer** (`mode: "rare-answer"`, the default) includes all 269 geography questions and 3,086 questions across the four sports packs.

Of 8,063 questions with multiple answers, 473 lack comparable [visibility data](SOURCES.md#visibility-snapshot) for at least one answer. That leaves 7,590 scored questions. On nine team questions and one film question, every answer earns the same bonus. The default selector skips those ten, leaving **7,580 questions** where the choice of answer affects the score.

### How are the packs built?

| Stage | Method |
|---|---|
| Collect | Books, films and sports use Wikidata snapshots. History retains dates, relationships and revision IDs. Geography combines CLDR, GeoNames, World Bank indicators and other sources. |
| Clean | Stable IDs distinguish namesakes. Apply [reviewed corrections](datasets/reviewed.json) to frozen records at build time. Scope aliases to a prompt or question family. |
| Generate | Group by a property or relationship, such as a shared author. Keep evidence for each answer. Adding a book only extends relevant prompts. |
| Verify | `verify.py` checks rebuilt data, citations and hashes. `npm run parity` compares TypeScript and Python match status, IDs and rarity. |

### Answer matching · Blind test 06

> **The updated packs matched 65 more responses when we replayed the same 1,251 inputs.** The direct match rate rose from 80.1% (1,002 matches) to 85.3% (1,067). Gains included **21 more rare answers and 25 more list entries**.

**Test size** — We gave both models the same 400 English questions without an answer key and disabled typo correction. We counted each question answered at least once and counted each non-empty list entry separately.

| Model | Questions answered | Non-empty responses |
|---|---:|---:|
| Gemini | 399 / 400 | 910 |
| DeepSeek | 251 / 400 | 341 |

**How many responses were wrong?** We reviewed all 38 first-pass misses in the single-answer task. We found 3 likely errors from DeepSeek and none from Gemini among those misses. Scope or granularity left 11 cases unresolved. Total errors across all tasks remain unknown.

**How many correct answers did the packs recognize?** Reviewers identified 24 supported responses missing from the answer keys or aliases. **The updates recovered 12 of those 24.** Assuming all 362 first-pass matches were correct, estimated recall on the single-answer replay was 96.9% (374 / 386). We have yet to verify every initial match independently or establish recall across all packs.

[Full evaluation](EVALUATION.md) · [Book evaluation](docs/book-gemini-replay.md) · [Contributing](CONTRIBUTING.md)

## 3. How matching and scoring work

<a id="matching"></a>

### Matching typed answers (`matchAnswer`)

`matchAnswer()` scans only the current question’s names and aliases. Each stage stops if it finds a match or multiple identities. These examples use the soccer pack and geography sample.

| Input | Check | Result |
|---|---|---|
| `  ＢＲＡＳＩＬ  ` | Normalize width, case, whitespace and curly apostrophes. Check names and aliases. | `matched` → Brazil |
| `Luis Suarez` | Fold Latin accents after an exact miss. | `matched` → Luis Suárez |
| `Brazli` | With typos enabled, suggest a transposition and ask for confirmation. | `suggestion` → Brazil |
| Alias shared by two entities | Ask for a more specific name. | `ambiguous` |
| No candidate | Award no points and leave open for review. | `unknown` |

Typo suggestions require at least five characters on both sides. Allow one insertion, deletion, substitution or adjacent swap. Preserve numbers and standalone Roman numerals. Only a confirmed match earns points. Suggestions and ambiguities keep the original deadline.

<a id="rarity"></a>

### Rarity formula

Before you have player data, use the number of Wikimedia sitelinks for each candidate as a visibility proxy. Fewer links earn a higher bonus within that question. The score measures neither player response frequency nor question difficulty.

The practice question accepts 48 characters from the first Harry Potter book, including named creatures. Here are four answers ranked against the full set.

Let H count answers with higher visibility, T count **other** answers tied with this one, and N count all accepted answers. Round exact halves to even.

`rarity = round(100 × (H + 0.5 × T) / (N − 1))`

| Character | Sitelinks | Rarity | With 10 base points |
|---|---:|---:|---:|
| Harry Potter | 90 | 0 | 10 |
| Hermione Granger | 82 | 4 | 14 |
| Oliver Wood | 21 | 67 | 77 |
| Fang | 5 | 99 | 109 |

Oliver Wood has 21 sitelinks. Of the other 47 characters, 31 have more links and one ties with him. His bonus is `100 × (31 + 0.5 × 1) ÷ 47`, rounded to 67.

A measured `visibility: 0` belongs to the rarest tier. A missing value means there is no observation. The SDK skips the entire question in rare mode if any count is missing or all bonuses tie.

## 4. Architecture and custom packs

![Data to developers and players](docs/architecture.svg)

Start with a published pack or build your own. Both routes produce the same JSON format, so you can reuse the matcher and scoring logic with your own data.

| Module | Input | Output |
|---|---|---|
| [Source data](datasets/) | Records, aliases and evidence | Entities with stable IDs and facts |
| [Question generator](build.py) | Entities and topic rules | English prompts with accepted answers, aliases and sources |
| [Pack downloader](skills/daily-game-builder/scripts/packs.ts) | Topic names and the published manifest | Local JSON files checked for SHA-256 and question count |
| [Runtime and rarity](skills/daily-game-builder/scripts/matching.ts) | JSON questions and optional visibility counts | `build()` validates question IDs and computes relative rarity per answer when possible |
| [Daily selection](skills/daily-game-builder/scripts/daily.ts) | Fixed pack version and UTC date | `selectDailyQuestions()` selects a repeatable set |
| [Answer matching](skills/daily-game-builder/scripts/matching.ts) | Current question and typed answer | `matchAnswer()` returns a match, a suggestion, an ambiguity or an unknown |
| [Verification](verify.py) and [evaluation](EVALUATION.md) | Generated packs, source records and separate blind-test answers | Rebuild checks and a report on missed answers |

The SDK checks the deadline on submission and totals points. Your app displays the timer, submits on expiry and saves progress.

### Bring your own data

Copy [example.json](skills/daily-game-builder/scripts/example.json). Give each question a stable ID, scope and accepted answers with IDs, names, aliases and sources. Pass the array to `build()`. To enable rarity, supply comparable `visibility` counts from the same source and time window for every answer.

### Rebuild and test

Maintainers use Python 3.10+ for data and parity checks. The TypeScript runtime has no third-party dependencies.

```sh
npm ci
npm test
npm run parity
python3 -B verify.py
python3 -B -m unittest -v
```

## 5. License and attribution

Code and the AI Skill use [MIT](LICENSE). [CC BY 4.0](LICENSE-DATA.md) covers original questions and compilation rights held by contributors. Third-party material retains [its own terms](SOURCES.md). When sharing covered content publicly, include the following credit in your game, About screen or accompanying documentation. Make the source credit clickable wherever reasonably practicable.

> Question data from [dailylist.games](https://dailylist.games/)

Keep applicable notices, license details and modification history. See [attribution examples](ATTRIBUTION.md).
