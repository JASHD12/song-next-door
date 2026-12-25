"""What lies in the repo: results, looks, models and the numbers of the documents."""

from lab import data, experiments, gates, limits, looks, models


def test_every_stored_result_has_its_experiment_its_look_and_known_data():
    results, every = gates.every(), experiments.every()
    assert results and gates.faults(results, looks.read(), {x["version"] for x in data.known().values()}) == []
    for r in results:
        assert every[r["experiment"]].settings == r["settings"] and all(k["fits"] for k in r["known"])


def test_the_quotes_stand_in_the_document():
    text = (data.HOME / "docs/RESULTS.md").read_text(encoding="utf8")
    for e in experiments.every().values():
        for k in e.known:
            assert k.quote in text and f"{abs(k.value):.2f}" in k.quote


def test_the_registry_and_its_page():
    kept = models.read()
    assert models.faults(kept, looks.read()) == []
    assert models.PAGE.read_text(encoding="utf8") == models.page(kept, looks.read())


def test_nothing_reports_home():
    assert limits.ENVIRONMENT["MLFLOW_DISABLE_TELEMETRY"] == limits.ENVIRONMENT["DO_NOT_TRACK"] == "true"
