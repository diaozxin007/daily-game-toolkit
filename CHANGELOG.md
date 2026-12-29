# Daily Game Toolkit changelog

## 2026-12-29 · Movie packs and daily rounds

- Split [movie title prompts](bank/movies.json) from [director recall](bank/movies-classic.json). Use `loadPack('movies-classic')` with `mode: 'classic'` for the latter. Exact release-year quizzes were retired. Dates still support decade prompts.
- Added 55 films and updated two profiles, including voice credits. The collection now has 3,873 multi-answer movie prompts (3,860 eligible for rarity scoring) and 1,577 director prompts.
- Added genre, decade, runtime and title-word combinations. The SDK now mixes at least four prompt types in a seven-question round from the full movie pack, including at most two cast questions and one studio question. Limited custom selections can fall back to the regular draw.
- Accepted additional regional titles, punctuation variants and reviewed short forms. Preserved sequel numbers and excluded a theme park attraction. See [film sources and limits](datasets/movies/credits.md).
- Updated both downloaders and the Skill's checksum file. Update the Skill and download to a clean directory if you still have the old combined movie pack.

## 2026-12-29 · Books and SDK downloads

- Separated [book title choices](bank/books.json) from [author recall](bank/books-classic.json). Added the [Bookillion example](examples/bookillion.mjs), Tolkien works and title aliases. Removed contributor-only credits from author prompts.
- Pinned downloads to a Git revision and bundled SHA-256 digests and question counts for offline verification.
