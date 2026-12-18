import pytest

from app.config import Settings
from app.data.locations_seed import LocationHydrologyRecord
from app.models.schemas import HourlyForecastPoint, WeatherForecastResponse
from app.services.prediction_engine import (
    classify_water_depth_risk,
    compute_excess_depth_cm,
    compute_manning_capacity_m3s,
    compute_rational_runoff_m3s,
    evaluate_location_prediction,
)


def _sample_weather(rain_mm_hr: float | None = 25.0) -> WeatherForecastResponse:
    return WeatherForecastResponse(
        city="Pune",
        area_label="Shivajinagar",
        latitude=18.5306,
        longitude=73.8482,
        current_temperature_c=24.0,
        current_condition="Moderate rain",
        current_rainfall_mm_hr=rain_mm_hr,
        current_intensity="Heavy" if (rain_mm_hr or 0) >= 10 else "Light",
        next_three_hours_total_mm=(rain_mm_hr or 0) * 2 if rain_mm_hr is not None else None,
        next_six_hours_total_mm=(rain_mm_hr or 0) * 3 if rain_mm_hr is not None else None,
        increases_waterlogging_risk=bool(rain_mm_hr and rain_mm_hr >= 5),
        commuter_advisory="Test advisory",
        hourly=[
            HourlyForecastPoint(
                timestamp="2026-12-18T23:00",
                time_label="23:00",
                temperature_c=24.0,
                precipitation_mm=rain_mm_hr,
                rain_mm=rain_mm_hr,
                precipitation_probability=85,
                weather_code=63,
                condition="Moderate rain",
                intensity_label="Heavy",
            )
        ],
        last_updated="2026-12-18T18:00:00+00:00",
    )


def _sample_location(**overrides) -> LocationHydrologyRecord:
    base = dict(
        id="test-spot",
        name="Test Underpass",
        area="Pune",
        road_segment="Test Road",
        latitude=18.53,
        longitude=73.85,
        catchment_area_ha=10.0,
        runoff_coefficient=0.8,
        low_point_area_m2=500.0,
        drain_cross_section_m2=0.5,
        drain_hydraulic_radius_m=0.2,
        drain_slope=0.005,
        manning_n=0.015,
        measured_drain_capacity_m3s=None,
        data_quality="demonstration",
        verification_status="unverified_example",
        data_source="Unit test fixture",
        measurement_date="2026-12-01",
        default_guidance="Test guidance",
    )
    base.update(overrides)
    return LocationHydrologyRecord(**base)


def test_rational_runoff_calculation():
    # Q = 0.00278 * 0.8 * 25 * 10 = 0.556 m3/s
    q = compute_rational_runoff_m3s(
        runoff_coefficient=0.8,
        rainfall_intensity_mm_hr=25.0,
        catchment_area_ha=10.0,
    )
    assert q == pytest.approx(0.556, rel=1e-4)


def test_manning_capacity_calculation():
    # V = (1/0.015) * (0.2^(2/3)) * (0.005^(1/2)) = 66.6667 * 0.341995 * 0.070711 = 1.61217 m/s
    # Qd = 1.61217 * 0.5 = 0.80608 m3/s
    qd = compute_manning_capacity_m3s(
        manning_n=0.015,
        hydraulic_radius_m=0.2,
        drain_slope=0.005,
        cross_section_area_m2=0.5,
    )
    assert qd == pytest.approx(0.80608, rel=1e-3)


def test_excess_depth_unit_conversion():
    # Excess flow = 0.1 m3/s over 60 min (3600 s) = 360 m3
    # Over 1000 m2 -> 0.36 m -> 36.0 cm
    excess_flow, depth_cm = compute_excess_depth_cm(
        runoff_q_m3s=0.6,
        drain_capacity_qd_m3s=0.5,
        low_point_area_m2=1000.0,
        duration_minutes=60,
    )
    assert excess_flow == pytest.approx(0.1, rel=1e-5)
    assert depth_cm == pytest.approx(36.0, rel=1e-4)


def test_configurable_risk_classification():
    settings = Settings(RISK_LOW_MAX_CM=10.0, RISK_MEDIUM_MAX_CM=30.0)
    assert classify_water_depth_risk(0.0, settings) == "low"
    assert classify_water_depth_risk(9.99, settings) == "low"
    assert classify_water_depth_risk(10.0, settings) == "medium"
    assert classify_water_depth_risk(29.9, settings) == "medium"
    assert classify_water_depth_risk(30.0, settings) == "high"


def test_prediction_uses_measured_capacity_when_available():
    settings = Settings()
    loc = _sample_location(measured_drain_capacity_m3s=0.456)
    pred = evaluate_location_prediction(loc, _sample_weather(25.0), settings, duration_minutes=60)
    assert pred.status == "available"
    assert pred.drain_capacity_qd_m3s == pytest.approx(0.456, rel=1e-4)
    # Q = 0.556, Qd = 0.456 -> excess = 0.1 -> 360 m3 / 500 m2 = 0.72 m = 72.0 cm -> HIGH
    assert pred.predicted_depth_cm == pytest.approx(72.0, rel=1e-3)
    assert pred.risk_level == "high"


def test_missing_weather_returns_unavailable_without_fake_zero():
    settings = Settings()
    loc = _sample_location()
    pred = evaluate_location_prediction(loc, None, settings)
    assert pred.status == "unavailable"
    assert pred.risk_level is None
    assert pred.predicted_depth_cm is None
    assert pred.unavailable_reason is not None


def test_missing_drainage_or_catchment_returns_unavailable():
    settings = Settings()
    loc = _sample_location(
        drain_cross_section_m2=None,
        drain_hydraulic_radius_m=None,
        measured_drain_capacity_m3s=None,
    )
    pred = evaluate_location_prediction(loc, _sample_weather(15.0), settings)
    assert pred.status == "unavailable"
    assert pred.risk_level is None
    assert "drainage_capacity_parameters" in (pred.unavailable_reason or "")
