"""
Optional Supabase REST repository client.
Activated when SUPABASE_URL and SUPABASE_KEY are configured in environment variables.
Handles connection failures explicitly without silently fabricating database writes.
"""

from typing import Any
import httpx

from app.config import Settings
from app.models.schemas import PredictionResult, WaterloggingReportRecord


class DatabaseConnectionError(Exception):
    """Raised when Supabase database operations fail."""

    def __init__(self, message: str):
        super().__init__(message)


class SupabaseRepository:
    """Lightweight async PostgREST client for Supabase tables."""

    def __init__(self, settings: Settings):
        self._settings = settings

    @property
    def is_enabled(self) -> bool:
        return self._settings.has_supabase_credentials

    def _headers(self) -> dict[str, str]:
        return {
            "apikey": self._settings.supabase_key,
            "Authorization": f"Bearer {self._settings.supabase_key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }

    async def insert_prediction(self, pred: PredictionResult) -> None:
        if not self.is_enabled:
            return
        url = f"{self._settings.supabase_url}/rest/v1/predictions"
        payload: dict[str, Any] = {
            "location_id": pred.location_id,
            "status": pred.status,
            "risk_level": pred.risk_level,
            "predicted_depth_cm": pred.predicted_depth_cm,
            "forecast_period": pred.forecast_period,
            "rainfall_input_mm_hr": pred.rainfall_input_mm_hr,
            "drainage_capacity_status": pred.drainage_capacity_status,
            "runoff_q_m3s": pred.runoff_q_m3s,
            "drain_capacity_qd_m3s": pred.drain_capacity_qd_m3s,
            "excess_flow_m3s": pred.excess_flow_m3s,
            "confidence": pred.confidence,
            "data_quality": pred.data_quality,
            "unavailable_reason": pred.unavailable_reason,
            "predicted_at": pred.last_updated,
        }
        await self._post(url, payload)

    async def insert_report(self, report: WaterloggingReportRecord) -> None:
        if not self.is_enabled:
            return
        url = f"{self._settings.supabase_url}/rest/v1/waterlogging_reports"
        payload: dict[str, Any] = {
            "id": report.id,
            "location_id": report.location_id,
            "location_name": report.location_name,
            "latitude": report.coordinates.lat if report.coordinates else None,
            "longitude": report.coordinates.lng if report.coordinates else None,
            "observed_severity": report.observed_severity,
            "description": report.description,
            "verification_status": report.verification_status,
            "created_at": report.created_at,
        }
        await self._post(url, payload)

    async def _post(self, url: str, payload: dict[str, Any]) -> None:
        try:
            async with httpx.AsyncClient(
                timeout=self._settings.external_api_timeout_seconds
            ) as client:
                resp = await client.post(url, json=payload, headers=self._headers())
            if resp.status_code >= 400:
                raise DatabaseConnectionError(
                    f"Supabase insert failed with HTTP {resp.status_code}"
                )
        except httpx.RequestError as exc:
            raise DatabaseConnectionError(f"Unable to reach Supabase: {exc}") from exc
