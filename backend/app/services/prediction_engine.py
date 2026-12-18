"""
JalPath Waterlogging Prediction Engine.

Implements:
1. Rational Method peak runoff:
      Q = 0.00278 * C * i * A
2. Manning's open-channel drainage capacity:
      V = (1 / n) * R^(2/3) * S^(1/2)
      Qd = V * Ad
   (or uses field-measured drainage capacity when available)
3. Excess flow, volume over rainfall duration, and approximate water depth:
      Excess flow = max(0, Q - Qd)
      Excess volume = Excess flow * duration_seconds
      Depth (m) = Excess volume / low_point_area_m2
      Depth (cm) = Depth (m) * 100
4. Configurable LOW / MEDIUM / HIGH classification.
"""

from datetime import datetime, timezone
from typing import Optional

import numpy as np

from app.config import Settings
from app.data.locations_seed import LocationHydrologyRecord
from app.models.schemas import (
    Coordinates,
    DrainageCapacityStatus,
    PredictionResult,
    RiskLevel,
    WeatherForecastResponse,
)

# Rational Method metric conversion factor:
# 1 ha = 10,000 m^2; 1 mm/hr = 0.001 m / 3600 s -> 10,000 * 0.001 / 3600 = 0.002777... (~0.00278)
RATIONAL_METRIC_FACTOR = 0.00278


def compute_rational_runoff_m3s(
    runoff_coefficient: float,
    rainfall_intensity_mm_hr: float,
    catchment_area_ha: float,
) -> float:
    """Compute peak runoff Q (m^3/s) using the Rational Method: Q = 0.00278 * C * i * A."""
    if not (0 < runoff_coefficient <= 1.0):
        raise ValueError("Runoff coefficient C must be in (0, 1].")
    if rainfall_intensity_mm_hr < 0:
        raise ValueError("Rainfall intensity i cannot be negative.")
    if catchment_area_ha <= 0:
        raise ValueError("Catchment area A must be positive.")

    q = float(
        np.float64(RATIONAL_METRIC_FACTOR)
        * np.float64(runoff_coefficient)
        * np.float64(rainfall_intensity_mm_hr)
        * np.float64(catchment_area_ha)
    )
    return round(q, 5)


def compute_manning_capacity_m3s(
    manning_n: float,
    hydraulic_radius_m: float,
    drain_slope: float,
    cross_section_area_m2: float,
) -> float:
    """Compute drain capacity Qd (m^3/s) via Manning's equation: V = (1/n) * R^(2/3) * S^(1/2)."""
    if manning_n <= 0:
        raise ValueError("Manning roughness coefficient n must be positive.")
    if hydraulic_radius_m <= 0:
        raise ValueError("Hydraulic radius R must be positive.")
    if drain_slope <= 0:
        raise ValueError("Drain slope S must be positive.")
    if cross_section_area_m2 <= 0:
        raise ValueError("Drain cross-sectional area Ad must be positive.")

    velocity = (1.0 / float(manning_n)) * float(
        np.power(hydraulic_radius_m, 2.0 / 3.0) * np.sqrt(drain_slope)
    )
    qd = velocity * float(cross_section_area_m2)
    return round(qd, 5)


def compute_excess_depth_cm(
    runoff_q_m3s: float,
    drain_capacity_qd_m3s: float,
    low_point_area_m2: float,
    duration_minutes: int,
) -> tuple[float, float]:
    """
    Calculate excess flow (m^3/s) and approximate accumulated depth (cm) at the road low point.
    Assumes water collects over the low-point surface area without outflow after drain saturation.
    """
    if low_point_area_m2 <= 0:
        raise ValueError("Low-point area must be positive.")
    if duration_minutes <= 0:
        raise ValueError("Forecast duration must be positive.")

    excess_flow_m3s = max(0.0, runoff_q_m3s - drain_capacity_qd_m3s)
    duration_seconds = duration_minutes * 60
    excess_volume_m3 = excess_flow_m3s * duration_seconds
    depth_meters = excess_volume_m3 / low_point_area_m2
    depth_cm = depth_meters * 100.0
    return round(excess_flow_m3s, 5), round(depth_cm, 2)


def classify_water_depth_risk(depth_cm: float, settings: Settings) -> RiskLevel:
    """Classify depth (cm) into LOW / MEDIUM / HIGH using configurable thresholds."""
    if depth_cm < settings.risk_low_max_cm:
        return "low"
    if depth_cm < settings.risk_medium_max_cm:
        return "medium"
    return "high"


def select_peak_forecast_intensity(
    weather: WeatherForecastResponse,
    horizon_hours: int = 3,
) -> tuple[Optional[float], Optional[int], str]:
    """
    Extract the peak hourly rainfall intensity (mm/hr) over the upcoming forecast window.
    Open-Meteo hourly `rain`/`precipitation` represents 1-hour accumulated mm,
    which corresponds to mean hourly rainfall intensity (mm/hr) over that 1-hour interval.
    """
    window = weather.hourly[:horizon_hours]
    if not window:
        return None, None, "Next 3 hours (unavailable)"

    best_rain: Optional[float] = None
    best_prob: Optional[int] = None
    best_time: str = window[0].time_label

    for slot in window:
        val = slot.rain_mm if slot.rain_mm is not None else slot.precipitation_mm
        if val is None:
            continue
        if best_rain is None or val > best_rain:
            best_rain = val
            best_prob = slot.precipitation_probability
            best_time = slot.time_label

    if best_rain is None and weather.current_rainfall_mm_hr is not None:
        best_rain = weather.current_rainfall_mm_hr
        best_time = "Current"

    if best_rain is None:
        return None, None, "Next 3 hours (missing rainfall values)"

    return float(best_rain), best_prob, f"Next 3 hours (peak hour {best_time})"


def evaluate_location_prediction(
    record: LocationHydrologyRecord,
    weather: Optional[WeatherForecastResponse],
    settings: Settings,
    duration_minutes: Optional[int] = None,
) -> PredictionResult:
    """Evaluate waterlogging prediction for one monitored location."""
    now_iso = datetime.now(timezone.utc).isoformat()
    effective_duration = duration_minutes or settings.default_rainfall_duration_minutes

    base_assumptions = [
        "Open-Meteo 1-hour rainfall forecast is treated as mean rainfall intensity (mm/hr) over the selected interval.",
        "Assumes excess runoff accumulates in the defined road low-point area without lateral outflow during the interval.",
        f"Risk thresholds configured at < {settings.risk_low_max_cm:.1f} cm (Low), "
        f"{settings.risk_low_max_cm:.1f}–{settings.risk_medium_max_cm:.1f} cm (Medium), "
        f">= {settings.risk_medium_max_cm:.1f} cm (High).",
    ]

    # Validate required weather input
    if weather is None:
        return PredictionResult(
            location_id=record.id,
            location_name=record.name,
            area=record.area,
            road_segment=record.road_segment,
            coordinates=Coordinates(lat=record.latitude, lng=record.longitude),
            status="unavailable",
            risk_level=None,
            predicted_depth_cm=None,
            forecast_period="Unavailable",
            rainfall_input_mm_hr=None,
            precipitation_probability=None,
            drainage_capacity_status="unavailable",
            confidence="unavailable",
            data_quality=record.data_quality,
            verification_status=record.verification_status,
            road_condition="Prediction unavailable — live weather forecast could not be retrieved.",
            recommended_action="Check local conditions before travelling.",
            assumptions=base_assumptions,
            unavailable_reason="Weather forecast data is missing.",
            last_updated=now_iso,
        )

    rainfall_i, precip_prob, forecast_period = select_peak_forecast_intensity(weather)
    if rainfall_i is None:
        return PredictionResult(
            location_id=record.id,
            location_name=record.name,
            area=record.area,
            road_segment=record.road_segment,
            coordinates=Coordinates(lat=record.latitude, lng=record.longitude),
            status="unavailable",
            risk_level=None,
            predicted_depth_cm=None,
            forecast_period=forecast_period,
            rainfall_input_mm_hr=None,
            precipitation_probability=precip_prob,
            drainage_capacity_status="unavailable",
            confidence="unavailable",
            data_quality=record.data_quality,
            verification_status=record.verification_status,
            road_condition="Prediction unavailable — rainfall forecast values are missing.",
            recommended_action="Check local conditions before travelling.",
            assumptions=base_assumptions,
            unavailable_reason="Rainfall intensity input is missing from weather response.",
            last_updated=now_iso,
        )

    # Validate location hydrological parameters
    missing_fields: list[str] = []
    if record.catchment_area_ha is None or record.catchment_area_ha <= 0:
        missing_fields.append("catchment_area_ha")
    if record.runoff_coefficient is None or not (0 < record.runoff_coefficient <= 1):
        missing_fields.append("runoff_coefficient")
    if record.low_point_area_m2 is None or record.low_point_area_m2 <= 0:
        missing_fields.append("low_point_area_m2")

    has_measured_qd = (
        record.measured_drain_capacity_m3s is not None and record.measured_drain_capacity_m3s > 0
    )
    has_manning_params = (
        record.manning_n is not None
        and record.manning_n > 0
        and record.drain_hydraulic_radius_m is not None
        and record.drain_hydraulic_radius_m > 0
        and record.drain_slope is not None
        and record.drain_slope > 0
        and record.drain_cross_section_m2 is not None
        and record.drain_cross_section_m2 > 0
    )

    if not has_measured_qd and not has_manning_params:
        missing_fields.append("drainage_capacity_parameters")

    if missing_fields:
        return PredictionResult(
            location_id=record.id,
            location_name=record.name,
            area=record.area,
            road_segment=record.road_segment,
            coordinates=Coordinates(lat=record.latitude, lng=record.longitude),
            status="unavailable",
            risk_level=None,
            predicted_depth_cm=None,
            forecast_period=forecast_period,
            rainfall_input_mm_hr=rainfall_i,
            precipitation_probability=precip_prob,
            drainage_capacity_status="unavailable",
            confidence="unavailable",
            data_quality=record.data_quality,
            verification_status=record.verification_status,
            road_condition="Prediction unavailable — essential catchment or drainage measurements are missing.",
            recommended_action="Exercise caution near this location during rain.",
            assumptions=base_assumptions,
            unavailable_reason=f"Missing or invalid parameters: {', '.join(missing_fields)}",
            last_updated=now_iso,
        )

    # Calculate Rational runoff & Manning/measured capacity
    q_runoff = compute_rational_runoff_m3s(
        runoff_coefficient=record.runoff_coefficient,  # type: ignore[arg-type]
        rainfall_intensity_mm_hr=rainfall_i,
        catchment_area_ha=record.catchment_area_ha,  # type: ignore[arg-type]
    )

    if has_measured_qd:
        qd_capacity = round(float(record.measured_drain_capacity_m3s), 5)  # type: ignore[arg-type]
        drain_note = "Drain capacity uses field-measured discharge."
    else:
        qd_capacity = compute_manning_capacity_m3s(
            manning_n=record.manning_n,  # type: ignore[arg-type]
            hydraulic_radius_m=record.drain_hydraulic_radius_m,  # type: ignore[arg-type]
            drain_slope=record.drain_slope,  # type: ignore[arg-type]
            cross_section_area_m2=record.drain_cross_section_m2,  # type: ignore[arg-type]
        )
        drain_note = "Drain capacity estimated via Manning's equation."

    excess_flow, depth_cm = compute_excess_depth_cm(
        runoff_q_m3s=q_runoff,
        drain_capacity_qd_m3s=qd_capacity,
        low_point_area_m2=record.low_point_area_m2,  # type: ignore[arg-type]
        duration_minutes=effective_duration,
    )

    risk_level = classify_water_depth_risk(depth_cm, settings)

    if excess_flow > 0:
        capacity_status: DrainageCapacityStatus = "exceeded"
    elif q_runoff >= 0.8 * qd_capacity:
        capacity_status = "near_capacity"
    else:
        capacity_status = "within_capacity"

    if risk_level == "high":
        road_condition = (
            f"High waterlogging risk predicted (approx. {depth_cm:.1f} cm potential accumulation) "
            "if forecast rain persists."
        )
        action = f"Avoid this road if possible. {record.default_guidance}"
    elif risk_level == "medium":
        road_condition = (
            f"Moderate waterlogging risk predicted (approx. {depth_cm:.1f} cm surface accumulation possible)."
        )
        action = f"Drive with caution and watch for shallow lane pooling. {record.default_guidance}"
    else:
        road_condition = (
            "Drainage capacity expected to handle forecast rainfall; minor wet-road puddles possible."
            if depth_cm == 0
            else f"Low predicted accumulation (approx. {depth_cm:.1f} cm) under current forecast."
        )
        action = "Passable under current forecast; maintain safe wet-road braking distance."

    confidence = "high" if record.data_quality == "verified" else (
        "medium" if record.data_quality == "estimated" else "low"
    )

    assumptions = [
        *base_assumptions,
        drain_note,
        f"Data quality: {record.data_quality} ({record.verification_status}).",
    ]

    return PredictionResult(
        location_id=record.id,
        location_name=record.name,
        area=record.area,
        road_segment=record.road_segment,
        coordinates=Coordinates(lat=record.latitude, lng=record.longitude),
        status="available",
        risk_level=risk_level,
        predicted_depth_cm=depth_cm,
        forecast_period=forecast_period,
        rainfall_input_mm_hr=rainfall_i,
        precipitation_probability=precip_prob,
        drainage_capacity_status=capacity_status,
        runoff_q_m3s=q_runoff,
        drain_capacity_qd_m3s=qd_capacity,
        excess_flow_m3s=excess_flow,
        confidence=confidence,
        data_quality=record.data_quality,
        verification_status=record.verification_status,
        road_condition=road_condition,
        recommended_action=action,
        assumptions=assumptions,
        unavailable_reason=None,
        last_updated=weather.last_updated,
    )
