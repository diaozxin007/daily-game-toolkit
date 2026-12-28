# Geography dataset v0.3

**English** · [简体中文](README.zh-CN.md) · 28 December 2026

Open `index.html` locally with the `flags/` directory alongside it. The explorer starts in English and supports Simplified Chinese. For code, use [countries.json](countries.json) or [world.sqlite](world.sqlite). Use ISO alpha-3 codes to join records. Coverage is limited to the 193 UN member states. Territories and observers do not get separate entries.

## Data and question design

| Table or view | Coverage and interpretation |
| --- | --- |
| countries | ISO alpha-2 and alpha-3 codes, three-digit M49 text, English common names, CLDR Chinese names, landlocked status and one CLDR geographic region per country. Statistical regions can differ from physical geography. |
| names | Common names in 25 languages plus Wikidata official and native names and selected aliases. Keep the original string. The search key uses case folding, NFKD and alphanumeric characters. Use name_candidates for retrieval and review ambiguous matches before scoring. Six records are flagged for review. Country labels retain their ISO 639-3 codes. Other Wikidata languages can have BCP 47 tags. |
| capitals | 202 cities with roles, including government seats. The single_capitals view covers 174 countries. Review the other 19 individually for constitutional roles, relocation and disputed status. No comprehensive legal review has been conducted. |
| observations | World Bank population in people and surface and land area in km². Surface area includes inland water. Missing values stay missing. The comparisons view uses 2025 population and 2023 area. Use a common year for density. |
| borders | 313 undirected pairs, expanded in both directions by neighbors. Six special cases use the via field, covering French Guiana, Saint Martin, Hans Island, Gibraltar and British bases on Cyprus. Define the territorial scope before scoring. No maritime borders, lengths or polygons. |
| geography | Approximate country reference points in decimal degrees, positive north and east. Choose reference points or city points consistently for distances. The 46 island countries include shared islands and exclude Australia as a continent. |
| city_points | 202 cities matched to GeoNames by country and normalized names or aliases, preferring PPLC and then larger populations. Check IDs at [GeoNames](https://www.geonames.org/). A match confirms identity only. |
| languages | CLDR language codes, including script variants. Status distinguishes national, regional and de facto use. The national filter excludes the last two, so Australia and Mexico are absent. Original CLDR values are retained alongside edits for US English and South Africa’s 12 languages. |
| currencies | 142 codes valid on 28 December 2026 according to CLDR date ranges, excluding tender=false. Multiple currencies may apply. Informal usage may differ. |
| zones | 348 IANA zone.tab associations by country code. Historical rules can produce several identifiers with the same UTC offset. Overseas codes stay separate. |
| flag_colors | Approximate hue shares from 4∶3 flag icons sampled at 320×240 in Chrome. Pixels below half opacity are excluded. Hue groups and individual swatches each have a 1% cutoff. Shares may total less than 100%. Check Afghanistan and Syria before use. |

In JSON, check `review_capital`, `review_metrics`, `names[].review` and `flag.review`. Raw observations remain in `series`. Yemen’s 2023 land area exceeds its surface area by 2 km², so its comparison value is null. The 2024 surface area is missing for Bosnia and Herzegovina and Nicaragua, and land area for Nicaragua. Do not count out-of-scope border codes as member states.

## Example queries

```sql
SELECT iso3, lat, lon FROM country_facts WHERE island=1 AND neighbors_count>0;
SELECT iso3 FROM official_languages WHERE code='fr';
SELECT iso3 FROM currencies WHERE code='EUR';
SELECT iso3 FROM flag_colors WHERE hue='red' AND pct>=50;
SELECT iso3, city, lat, lon FROM city_points JOIN single_capitals USING(iso3,city);
```

## Rebuild and test

From `rebuild/`, run `python3 enrich.py` with Python 3.9 or later. This offline build writes to `geo/` using saved city matches, color samples and translated labels. Run `python3 verify.py` with Playwright and Chrome installed to check the new explorer.

Use node names.cjs to regenerate common names. Running python3 fetch.py fills missing GeoNames countryInfo and Wikidata files only. Review edits before replacing the pinned snapshots. To refresh intermediate snapshots, run `python3 extend.py`, `python3 city.py`, `node labels.cjs`, `python3 flags.py` and then `python3 enrich.py`. Flag sampling also requires Playwright and Chrome. Browser and ICU versions can affect colors and labels.

## Sources and reuse

See [sources.json](sources.json) for upstream revisions, corrections and SHA-256 hashes. Keep the attribution and license notices with any redistribution. The code license does not override these data terms.

- [Unicode CLDR](https://github.com/unicode-org/cldr/blob/main/common/supplemental/supplementalData.xml) supplies member codes (group UN), geographic containment, languages and currencies. ICU supplies the 25 common names via Node Intl.DisplayNames. We expand English abbreviations and select conventional game names. We group 011/014/017/018 as Sub-Saharan Africa and 013/029/005 as Latin America and the Caribbean.
- [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing) structured data (CC0). Each JSON qid links to claims for the reference point (P625), official name (P1448) and native name (P1705). Direct P31 claims for Q123480 cover 36 members. We also count AD, AM, AZ, LI, PY, RW and UZ as landlocked by editorial review. A Caspian shore does not provide open ocean access.
- GeoNames adjustments include South Tarawa, Astana, Ngerulmud and Naypyidaw plus the city roles in geo.py. We count the Botswana–Zambia crossing, exclude Albania–Serbia via Kosovo and exclude the Guantanamo base.
- The special border rules draw on the [Canadian agreement](https://www.canada.ca/en/global-affairs/news/2022/06/boundary-dispute.html) and [UK treaty](https://treaties.fcdo.gov.uk/data/Library2/pdf/1961-TS0004.pdf).
- World Bank, World Development Indicators for [population](https://data.worldbank.org/indicator/SP.POP.TOTL), [surface area](https://data.worldbank.org/indicator/AG.SRF.TOTL.K2) and [land area](https://data.worldbank.org/indicator/AG.LND.TOTL.K2). All three indicators use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Series were filtered by country and year, joined and checked for missing or inconsistent observations.
- [GeoNames](https://www.geonames.org/) countryInfo capital names, neighbor lists and cities15000 coordinates were selected, normalized and linked under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Original names and IDs are included.
- [Unicode CLDR license](rebuild/source/LICENSE), [flag-icons 7.5.0 MIT license](flags/LICENSE) and [IANA time zone table](rebuild/source/zone.tab).
