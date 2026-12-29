"""Resolve each saved prompt against every member in geography v0.3."""
import csv
import json
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parents[1] / "datasets" / "geography"
# These names were used to write the original letter and length questions.
GAME_NAMES = {"TUR": "Turkey", "CPV": "Cabo Verde", "COD": "Democratic Republic of the Congo"}


def qualifies(rule, country, name):
    letters = "".join(c for c in unicodedata.normalize("NFKD", name) if c.isalpha())
    facts = {
        "region": country["region"],
        "subregion": country["subregion"],
        "landlocked": country["landlocked"],
        "has_space": " " in name,
        "length": len(letters),
        "initial": letters[0].upper(),
        "ending": letters[-1].upper(),
    }
    for key, value in rule.items():
        if key == "neighbor_of":
            ok = value in country["neighbors"]
        elif key == "population_2025_below":
            population = country["population_2025"]
            ok = population is not None and population < value
        elif key in ("population_2025_above", "land_km2_2023_above"):
            metric = country[key.removesuffix("_above")]
            ok = metric is not None and metric > value
        elif key == "suffix":
            ok = letters.lower().endswith(value)
        else:
            ok = facts[key] == value
        if not ok:
            return None
    observed = {"game_name":name}
    for key, value in rule.items():
        if key == "neighbor_of":
            observed["neighbors"] = country["neighbors"]
        elif key == "population_2025_below":
            observed["population_2025"] = country["population_2025"]
        elif key in ("population_2025_above", "land_km2_2023_above"):
            field = key.removesuffix("_above")
            observed[field] = country[field]
        elif key == "suffix":
            observed["suffix"] = letters[-len(value):].lower()
        else:
            observed[key] = facts[key]
    return observed


def build():
    sources = json.loads((DATA / "sources.json").read_text())
    version = sources["version"]
    assert version == "0.3"
    countries = json.loads((DATA / "countries.json").read_text())
    prompts = json.loads((HERE / "prompts.json").read_text())
    prompts = [p for p in prompts if p["topic"] not in ("population-region","large-population","land-area")]
    assert len(countries) == 193 and len(prompts) == 233
    assert len({p["id"] for p in prompts}) == len({p["question"] for p in prompts}) == len(prompts)
    for region in sorted({c["region"] for c in countries.values()}):
        for limit in (1, 10, 50):
            for locked in (False, True):
                adjective = "landlocked" if locked else "non-landlocked"
                prompts.append(dict(id=f"geo-pop-{region.lower()}-{limit}-{int(locked)}",
                    topic="population-region",
                    question=f"Name a {adjective} country in {region if region!='Americas' else 'the Americas'} with fewer than {limit} million people in 2025.",
                    rule=dict(region=region,landlocked=locked,population_2025_below=limit*1000000)))
    for region in ["", "Africa", "Americas", "Asia", "Europe", "Oceania"]:
        where = " in the Americas" if region == "Americas" else (" in " + region if region else "")
        for topic, field, limits in [
            ("large-population", "population_2025", [50_000_000,100_000_000]),
            ("land-area", "land_km2_2023", [500_000,1_000_000]),
        ]:
            for limit in limits:
                rule = {field+"_above":limit}
                if region:
                    rule["region"] = region
                condition = (f"over {limit//1000000} million people in 2025" if field == "population_2025"
                             else f"over {limit:,} km² of land in 2023")
                prompts.append(dict(id=f"geo-{topic}-{region.lower() or 'world'}-{limit}",
                    topic=topic,question=f"Name a country{where} with {condition}.",rule=rule))
    answer_sets = set()
    output = []
    for prompt in prompts:
        answers = []
        assert prompt["rule"] and prompt["question"].strip()
        for iso3, country in sorted(countries.items()):
            name = GAME_NAMES.get(iso3, country["en"])
            facts = qualifies(prompt["rule"], country, name)
            if facts:
                links = [sources["unicode"]]
                if "neighbors" in facts:
                    links.append(sources["geonames_countries"])
                    if "CAN" in country["border_notes"] or "DNK" in country["border_notes"]:
                        links.append(sources["hans_island"])
                    if iso3 in {"GBR", "CYP"}:
                        links.append(sources["cyprus"])
                if "landlocked" in facts:
                    links.append("https://www.wikidata.org/wiki/" + country["qid"])
                    if country["iso2"] in sources["landlocked_additions"]:
                        facts["landlocked_basis"] = "Editorial classification, no direct P31 claim in this snapshot"
                if "land_km2_2023" in facts:
                    links.append(f"https://api.worldbank.org/v2/country/{iso3}/indicator/AG.LND.TOTL.K2?date=2023&format=json")
                if "population_2025" in facts:
                    links.append(f"https://api.worldbank.org/v2/country/{iso3}/indicator/SP.POP.TOTL?date=2025&format=json")
                if "neighbors" in facts:
                    facts["border_notes"] = country["border_notes"]
                if name != country["en"]:
                    facts["source_name"] = country["en"]
                proof = dict(record_id=iso3, facts=facts, sources=links,
                             basis="computed" if set(prompt["rule"])-{"region","subregion","neighbor_of","landlocked"} else "snapshot")
                answers.append({"iso3": iso3, "iso2": country["iso2"], "name": name, "evidence":proof})
        ids = tuple(a["iso3"] for a in answers)
        if prompt["topic"] in ("population-region","large-population","land-area") and (len(ids)<3 or ids in answer_sets):
            continue
        assert len(ids) >= 3 and ids not in answer_sets, prompt
        answer_sets.add(ids)
        prompt["scope"]="193 UN members. Geography snapshot "+sources["date"]+". Population figures use 2025."
        output.append({**prompt, "answer_count": len(ids), "answers": answers})
    return {"dataset": "geography", "version": version, "scope": "UN members",
            "language": "en", "exhaustive_within_snapshot": True, "questions": output}


if __name__ == "__main__":
    bank = build()
    prompts = [{k:q[k] for k in ("id","topic","question","rule","scope")} for q in bank["questions"]]
    (HERE / "prompts.json").write_text(json.dumps(prompts, ensure_ascii=False, indent=2) + "\n")
    (HERE / "answers.json").write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n")
    with (HERE / "answers.csv").open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(["id", "topic", "question", "answer_count", "answers", "iso3"])
        for q in bank["questions"]:
            w.writerow([q["id"], q["topic"], q["question"], q["answer_count"],
                        " | ".join(a["name"] for a in q["answers"]),
                        " | ".join(a["iso3"] for a in q["answers"])])
