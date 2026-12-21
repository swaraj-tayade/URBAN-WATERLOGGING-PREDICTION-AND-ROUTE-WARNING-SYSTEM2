import pytest

from app.config import Settings
from app.models.schemas import DemoPredictionRequest
from app.api.routes import _build_demo_predictions


def test_demo_scenarios_are_distinct_and_documented():
    settings = Settings()
    normal = _build_demo_predictions(
        DemoPredictionRequest(scenario_id="normal"),
        settings,
    )
    heavy = _build_demo_predictions(
        DemoPredictionRequest(scenario_id="heavy"),
        settings,
    )

    assert normal.banner == "DEMONSTRATION DATA - NOT LIVE CONDITIONS"
    assert normal.locations
    assert heavy.rainfall_intensity_mm_hr == 35.0
    assert heavy.duration_minutes == 60
    assert heavy.rainfall_intensity_mm_hr > normal.rainfall_intensity_mm_hr
    assert all(item.location.data_quality == "demonstration" for item in heavy.locations)


def test_demo_rainfall_and_reduced_drainage_affect_prediction():
    settings = Settings()
    heavy = _build_demo_predictions(
        DemoPredictionRequest(scenario_id="heavy"),
        settings,
    )
    reduced = _build_demo_predictions(
        DemoPredictionRequest(scenario_id="heavy-reduced-drainage"),
        settings,
    )

    heavy_by_id = {item.location.id: item.prediction for item in heavy.locations}
    reduced_by_id = {item.location.id: item.prediction for item in reduced.locations}

    for location_id in heavy_by_id:
        heavy_prediction = heavy_by_id[location_id]
        reduced_prediction = reduced_by_id[location_id]
        if heavy_prediction.predicted_depth_cm is not None:
            assert (
                reduced_prediction.predicted_depth_cm
                is not None
                and reduced_prediction.predicted_depth_cm
                >= heavy_prediction.predicted_depth_cm
            )


def test_demo_location_selection_changes_the_result_set():
    batch = _build_demo_predictions(
        DemoPredictionRequest(
            scenario_id="moderate",
            location_id="kothrud-depot",
        ),
        Settings(),
    )
    assert len(batch.locations) == 1
    assert batch.locations[0].location.id == "kothrud-depot"


def test_unknown_demo_scenario_is_rejected():
    from fastapi import HTTPException

    with pytest.raises(HTTPException) as exc:
        _build_demo_predictions(
            DemoPredictionRequest(scenario_id="does-not-exist"),
            Settings(),
        )
    assert exc.value.status_code == 422
