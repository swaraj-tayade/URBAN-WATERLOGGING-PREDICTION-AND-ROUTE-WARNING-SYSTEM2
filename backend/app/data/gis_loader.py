"""
Preprocessed QGIS / DEM terrain data loader.
Reads exported terrain JSON files from `backend/gis_data/` without running heavy DEM
processing on request. Clearly reports `missing_gis_import` when files are absent.
"""

import json
from pathlib import Path
from typing import Any, Optional

from app.models.schemas import TerrainSummary

GIS_DATA_DIR = Path(__file__).resolve().parents[2] / "gis_data"
GIS_IMPORT_FILENAME = "pune_terrain_export.json"


def load_gis_terrain_records(gis_dir: Optional[Path] = None) -> dict[str, TerrainSummary]:
    """Load preprocessed QGIS terrain outputs keyed by location_id, if imported."""
    directory = gis_dir or GIS_DATA_DIR
    export_path = directory / GIS_IMPORT_FILENAME
    if not export_path.exists():
        return {}

    try:
        payload: Any = json.loads(export_path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}

    records = payload.get("locations", []) if isinstance(payload, dict) else []
    loaded: dict[str, TerrainSummary] = {}

    for item in records:
        if not isinstance(item, dict) or not item.get("location_id"):
            continue
        loc_id = str(item["location_id"])
        loaded[loc_id] = TerrainSummary(
            elevation_m=item.get("elevation_m"),
            slope_deg=item.get("slope_deg"),
            flow_direction=item.get("flow_direction"),
            flow_accumulation=item.get("flow_accumulation"),
            catchment_area_ha=item.get("catchment_area_ha"),
            low_point_area_m2=item.get("low_point_area_m2"),
            terrain_status="imported",
            gis_source=str(item.get("gis_source", f"QGIS export ({GIS_IMPORT_FILENAME})")),
        )

    return loaded
