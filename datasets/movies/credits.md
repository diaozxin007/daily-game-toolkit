# Supplemental movie answers

The frozen input is credits.json, sourced on 2026-12-28 from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) under CC0. It adds answers only to existing actor prompts. The original movie sample remains fixed.

First use additional films from wikidata.json.gz. Resolve a cast label to exactly one original P161 actor ID and require at least three distinct original titles. For all 3,154 eligible actor IDs, also query the [Wikidata Query Service](https://query.wikidata.org/) for direct film instances with a cast statement, English label, sitelink count and publication date. These additional films can have any original language or duration. The import uses no evaluation prompts, responses or scores. Reusing a previous evaluation after improving coverage measures regression only.

Use the earliest listed year from 1900 through 2026, excluding base IDs and normalized title collisions within each prompt. Keep at most 100 additional titles per actor in descending Wikimedia sitelink count, then ascending year and QID. A P161 statement is not proof of a specific role or on-screen credit. Missing cast statements leave coverage incomplete.

Run `python3 -B fetch_credits.py --check` here to verify the frozen structure, actor eligibility, source links, ordering and title uniqueness. Statement verification requires network access. Running without arguments uses curl to refresh a separate credits.next.json from live Wikidata, which may change. Review the diff before replacing credits.json.

## Additional film profiles and voice credits

[expanded.json](expanded.json) is a curated CC0 Wikidata snapshot (2026-12-29).
It contains 57 records, 55 additions and two updates by QID. Rebuild offline
with `python3 -B build.py movies movies-classic`. The original 1,522-record
input and supplemental cast file stay unchanged. The builder drops Q16641324,
a [theme park attraction](https://www.universalorlando.com/web/en/us/things-to-do/rides-attractions/harry-potter-and-the-forbidden-journey),
from supplemental film credits.

For each entry use its QID and revision to inspect the recorded statements.
The sample covers selected live action films, animated films and anime
(P31 Q11424, Q202866 or Q20650540). Keep the earliest P577 year, shortest
whole-minute P2047 runtime, P136 genres, P272 studios, P57 directors and
sitelink count. P161 and P725 supply cast and voices, respectively. The
voice list may include dubs. No specific character or language is implied.
Titles include [Oppenheimer](https://www.oscars.org/oscars/ceremonies/2024)
and [Toy Story 2](https://movies.disney.com/toy-story-2). Reviewed directors
for [Toy Story 4](https://www.pixar.com/toy-story-4/) and
[The Super Mario Bros. Movie](https://www.illumination.com/movie/super-mario-movie/)
follow the studios. The profile supplement is selective. Other films and the
large P161-only expansion have not been systematically checked for voices.

When a group contains remakes with the same title, display the year to
distinguish them. Generate spelling variants within each question, skipping
collisions with canonical titles and competing aliases. Keep sequel numbers.
Use explicit QID-based exceptions for regional titles, e.g.
[Harry Potter](https://www.harrypotter.com/pt/discover/films/harry-potter-and-the-philosophers-stone).
