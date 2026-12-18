"""
Alert generation and user report mapping service.
Clearly separates forecast-based predictions, unverified user reports, and verified observations.
"""

from app.models.schemas import (
    AlertCategory,
    AlertItem,
    PredictionResult,
    WaterloggingReportRecord,
)


def build_alerts_from_predictions_and_reports(
    predictions: list[PredictionResult],
    reports: list[WaterloggingReportRecord],
) -> list[AlertItem]:
    alerts: list[AlertItem] = []

    for pred in predictions:
        if pred.status != "available" or pred.risk_level is None:
            continue

        depth_text = (
            f" (approx. {pred.predicted_depth_cm:.1f} cm potential depth)"
            if pred.predicted_depth_cm is not None and pred.predicted_depth_cm > 0
            else ""
        )

        if pred.risk_level == "high":
            desc = (
                f"High waterlogging risk predicted near {pred.location_name}{depth_text} "
                f"during {pred.forecast_period.lower()}. Avoid this road if possible."
            )
        elif pred.risk_level == "medium":
            desc = (
                f"Moderate waterlogging risk predicted near {pred.location_name}{depth_text}. "
                "Drive with caution near low-lying lanes."
            )
        else:
            desc = (
                f"Low predicted waterlogging risk near {pred.location_name} under upcoming "
                f"forecast ({pred.rainfall_input_mm_hr or 0:.1f} mm/hr)."
            )

        alerts.append(
            AlertItem(
                id=f"alert-pred-{pred.location_id}",
                location_id=pred.location_id,
                location_name=pred.location_name,
                risk_level=pred.risk_level,
                category="forecast_prediction",
                description=desc,
                recommended_action=pred.recommended_action,
                issued_at=pred.last_updated,
                data_quality=pred.data_quality,
            )
        )

    for rep in reports:
        category: AlertCategory = (
            "verified_observation"
            if rep.verification_status == "verified_observation"
            else "user_report"
        )
        prefix = (
            "Verified field observation"
            if category == "verified_observation"
            else "Unverified commuter report"
        )
        alerts.append(
            AlertItem(
                id=f"alert-{rep.id}",
                location_id=rep.location_id or "custom-report",
                location_name=rep.location_name,
                risk_level=rep.observed_severity,
                category=category,
                description=f"{prefix}: {rep.description}",
                recommended_action=(
                    "Treat with caution — user-submitted reports are unverified until confirmed."
                    if category == "user_report"
                    else "Confirmed observation; avoid affected lanes."
                ),
                issued_at=rep.created_at,
                data_quality="verified" if category == "verified_observation" else "estimated",
            )
        )

    risk_order = {"high": 0, "medium": 1, "low": 2}
    alerts.sort(key=lambda item: (risk_order[item.risk_level], item.issued_at))
    return alerts
