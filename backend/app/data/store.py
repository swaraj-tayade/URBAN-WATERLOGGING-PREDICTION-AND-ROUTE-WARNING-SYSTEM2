"""
Local SQLite persistence layer for development mode when Supabase credentials are unavailable.
Stores weather snapshots, prediction runs, generated alerts, and user-submitted reports.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from typing import Optional
import uuid

from app.models.schemas import (
    AlertItem,
    Coordinates,
    PredictionResult,
    WaterloggingReportCreate,
    WaterloggingReportRecord,
    WeatherForecastResponse,
)

DEFAULT_DB_PATH = Path(__file__).resolve().parents[2] / "data_local" / "jalpath.db"


class LocalDevelopmentStore:
    """Thread-safe lightweight SQLite store for local JalPath state."""

    def __init__(self, db_path: Optional[Path] = None):
        self.db_path = db_path or DEFAULT_DB_PATH
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path), timeout=5.0)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS weather_snapshots (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    latitude REAL NOT NULL,
                    longitude REAL NOT NULL,
                    payload_json TEXT NOT NULL,
                    fetched_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS prediction_snapshots (
                    location_id TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS waterlogging_reports (
                    id TEXT PRIMARY KEY,
                    location_id TEXT,
                    location_name TEXT NOT NULL,
                    latitude REAL,
                    longitude REAL,
                    observed_severity TEXT NOT NULL,
                    description TEXT NOT NULL,
                    verification_status TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS alert_history (
                    id TEXT PRIMARY KEY,
                    location_id TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    issued_at TEXT NOT NULL
                );
                """
            )

    def save_weather_snapshot(self, weather: WeatherForecastResponse) -> None:
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO weather_snapshots (latitude, longitude, payload_json, fetched_at) "
                "VALUES (?, ?, ?, ?)",
                (
                    weather.latitude,
                    weather.longitude,
                    weather.model_dump_json(),
                    weather.last_updated,
                ),
            )

    def save_predictions(self, predictions: list[PredictionResult]) -> None:
        with self._connect() as conn:
            for pred in predictions:
                conn.execute(
                    "INSERT INTO prediction_snapshots (location_id, payload_json, updated_at) "
                    "VALUES (?, ?, ?) "
                    "ON CONFLICT(location_id) DO UPDATE SET "
                    "payload_json = excluded.payload_json, updated_at = excluded.updated_at",
                    (pred.location_id, pred.model_dump_json(), pred.last_updated),
                )

    def get_cached_predictions(self) -> dict[str, PredictionResult]:
        with self._connect() as conn:
            rows = conn.execute("SELECT location_id, payload_json FROM prediction_snapshots").fetchall()
        result: dict[str, PredictionResult] = {}
        for row in rows:
            try:
                result[str(row["location_id"])] = PredictionResult.model_validate_json(
                    row["payload_json"]
                )
            except ValueError:
                continue
        return result

    def save_alerts(self, alerts: list[AlertItem]) -> None:
        with self._connect() as conn:
            for alert in alerts:
                conn.execute(
                    "INSERT INTO alert_history (id, location_id, payload_json, issued_at) "
                    "VALUES (?, ?, ?, ?) "
                    "ON CONFLICT(id) DO UPDATE SET "
                    "payload_json = excluded.payload_json, issued_at = excluded.issued_at",
                    (alert.id, alert.location_id, alert.model_dump_json(), alert.issued_at),
                )

    def create_report(self, payload: WaterloggingReportCreate) -> WaterloggingReportRecord:
        record = WaterloggingReportRecord(
            id=f"rep-{uuid.uuid4().hex[:10]}",
            location_id=payload.location_id,
            location_name=payload.location_name,
            coordinates=payload.coordinates,
            observed_severity=payload.observed_severity,
            description=payload.description,
            verification_status="unverified_user_report",
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO waterlogging_reports "
                "(id, location_id, location_name, latitude, longitude, observed_severity, "
                "description, verification_status, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    record.id,
                    record.location_id,
                    record.location_name,
                    record.coordinates.lat if record.coordinates else None,
                    record.coordinates.lng if record.coordinates else None,
                    record.observed_severity,
                    record.description,
                    record.verification_status,
                    record.created_at,
                ),
            )
        return record

    def list_reports(self, limit: int = 25) -> list[WaterloggingReportRecord]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM waterlogging_reports ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()

        reports: list[WaterloggingReportRecord] = []
        for row in rows:
            coords = (
                Coordinates(lat=float(row["latitude"]), lng=float(row["longitude"]))
                if row["latitude"] is not None and row["longitude"] is not None
                else None
            )
            reports.append(
                WaterloggingReportRecord(
                    id=str(row["id"]),
                    location_id=row["location_id"],
                    location_name=str(row["location_name"]),
                    coordinates=coords,
                    observed_severity=row["observed_severity"],
                    description=str(row["description"]),
                    verification_status=row["verification_status"],
                    created_at=str(row["created_at"]),
                )
            )
        return reports
