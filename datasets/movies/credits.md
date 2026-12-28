# Supplemental movie answers

The frozen input is credits.json, sourced on 2026-12-28 from [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) under CC0. It adds answers only to existing actor prompts. The original movie sample remains fixed.

First use additional films from wikidata.json.gz. Resolve a cast label to exactly one original P161 actor ID and require at least three distinct original titles. For all 3,154 eligible actor IDs, also query the [Wikidata Query Service](https://query.wikidata.org/) for direct film instances with a cast statement, English label, sitelink count and publication date. These additional films can have any original language or duration. The import uses no evaluation prompts, responses or scores. Reusing a previous evaluation after improving coverage measures regression only.

Use the earliest listed year from 1900 through 2026, excluding base IDs and normalized title collisions within each prompt. Keep at most 100 additional titles per actor in descending Wikimedia sitelink count, then ascending year and QID. A P161 statement is not proof of a specific role or on-screen credit. Missing cast statements leave coverage incomplete.

Run `python3 -B fetch_credits.py --check` here to verify the frozen structure, actor eligibility, source links, ordering and title uniqueness. Statement verification requires network access. Running without arguments uses curl to refresh a separate credits.next.json from live Wikidata, which may change. Review the diff before replacing credits.json.
