# Daily Game Toolkit changelog

## 0.1.0 · npm SDK

- Build daily rounds with a zero-dependency ESM package and TypeScript declarations for Node.js 22.18 and later.
- Load a selected question pack with `daily-game-toolkit/packs`. Validate its SHA-256 and question count against the bundled manifest.

## Unreleased · Editorial calendars (repository examples only)

- Review the 154-prompt book calendar. Add missing characters and title variants, filter edition dates and truncated titles, and check adaptations by work and film ID. For Jane Eyre, A Christmas Carol and The Wonderful Wizard of Oz, the example uses within-book name counts for the entire cast. See [source hashes and counts](examples/book-mentions.json). This does not change the SDK or downloadable packs.

- Expand the experimental book calendar with English character variants, reviewed setting regions and additional literary titles. See [Gemini replay](docs/book-gemini-replay.md).
- Improve English character recall, guard shared names and add ten literary works in the [fourth book calendar review](docs/book-review-4.md).
- Try four offline sports rounds with [the preview generator](examples/sports-demo.mjs). Sports examples accept roster surnames and initials and group duplicate team names in initial-letter prompts.
- Accept scoped character name variants, add 17 title records and expand film connections. Apply the opening accessibility check to the final slot and separate genre prompts over a 90-day regression.
- Export four sports packs with scoped player nicknames and a separate 60-question movie cast pack via [person-packs](examples/person-packs.mjs). Shared surnames prompt a retry on the original timer.
- Accept reviewed character, actor and athlete shortcuts in the pilot calendars. Add Gale and Prim, retain shared-surname ambiguity and score identical book titles once on title clues.
- Avoid duplicate recall mechanics within a round, balance challenge patterns and reserve more accessible book clues for the opening slot.
- Explore 26 casts and links between 242 films and 221 literary works in the book calendar. Choose among 30 title clues and four challenge patterns.
- Preview [seven more topic calendars](docs/question-design.md) with cast, capital and team answers. Six span 30 days and history offers one round. Published packs remain unchanged.

- Plan and replay ordered seven-question rounds with a four-day cooldown in the [30-day book experiment](docs/question-design.md). Default packs and date-based selection stay unchanged.

## Unreleased · Book relationships

- Query books by character, location, series or object and retrieve linked entities by work or series volume. See the [runnable examples](examples/book-relations.mjs) and [coverage limits](datasets/books/credits.md#typed-relationships). The graph adds candidate answers without changing daily packs.

## Unreleased · Book entities and title clues

- Added 96 [content tags](datasets/books/credits.md#book-content-tags) across 671 works, with separate evidence for subject statements and genre mappings. Existing question packs are unchanged by this tagging step.

- Added a [work index](datasets/books/entities.json) with separate title, genre, subject, character and location tags. Four title prompts now include 425 answer links.
- Replayed [193 title gaps](datasets/books/title-audit.csv). Accepted 167, held 25 for evidence and excluded one compound word. These are curated inputs, not a sample of player submissions.
- Restored four scoped short titles and visibility for seven reviewed records. All 365 multi-answer book prompts now have distinct scores. Kept scope separate from display text.

## Unreleased · Sports, geography and history

- Removed 1,437 athlete birth-year quizzes and 33 history date quizzes. Raw dates remain in the source data. Existing player-by-year groups are available for custom games.
- Added player prompts combining two team affiliations, positions and birth decades, plus citizenship clues. The four sports packs now offer 3,086 rare-answer questions.
- Added 18 [country prompts](questions/geography/answers.csv) using 2025 population and 2023 land area. History now accepts book titles and short battle names in period prompts.
- Mixed seven-question SDK rounds across clue types. Full sports rounds skip exact birth-year groups and include at most one two-team clue. Geography rounds allow at most two spelling clues. Narrow custom pools retain the fallback draw.

## 2026-12-29 · Movie packs and daily rounds

- Split [movie title prompts](bank/movies.json) from [director recall](bank/movies-classic.json). Use `loadPack('movies-classic')` with `mode: 'classic'` for the latter. Exact release-year quizzes were retired. Dates still support decade prompts.
- Added 55 films and updated two profiles, including voice credits. The collection now has 3,873 multi-answer movie prompts (3,860 eligible for rarity scoring) and 1,577 director prompts.
- Added genre, decade, runtime and title-word combinations. The SDK now mixes at least four prompt types in a seven-question round from the full movie pack, including at most two cast questions and one studio question. Limited custom selections can fall back to the regular draw.
- Accepted additional regional titles, punctuation variants and reviewed short forms. Preserved sequel numbers and excluded a theme park attraction. See [film sources and limits](datasets/movies/credits.md).
- Updated both downloaders and the Skill's checksum file. Update the Skill and download to a clean directory if you still have the old combined movie pack.

## 2026-12-29 · Books and SDK downloads

- Separated [book title choices](bank/books.json) from [author recall](bank/books-classic.json). Added the [Bookillion example](examples/bookillion.mjs), Tolkien works and title aliases. Removed contributor-only credits from author prompts.
- Pinned downloads to a Git revision and bundled SHA-256 digests and question counts for offline verification.
