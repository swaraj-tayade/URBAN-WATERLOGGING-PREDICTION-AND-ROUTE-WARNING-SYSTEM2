"""
Structured monitored Pune location dataset.

IMPORTANT DATA QUALITY NOTICE:
Actual QGIS DEM exports and field drainage surveys have not yet been imported.
All hydraulic/catchment numbers below are clearly labelled as `demonstration`
software-testing parameters so the Rational Method + Manning's equation engine
can be demonstrated and tested without pretending these are verified Pune field surveys.
"""

from dataclasses import dataclass
from typing import Optional

from app.data.gis_loader import load_gis_terrain_records
from app.models.schemas import (
    Coordinates,
    DataQuality,
    DrainageParameters,
    MonitoredLocationSummary,
    TerrainSummary,
)


@dataclass(frozen=True)
class LocationHydrologyRecord:
    id: str
    name: str
    area: str
    road_segment: str
    latitude: float
    longitude: float
    catchment_area_ha: Optional[float]
    runoff_coefficient: Optional[float]
    low_point_area_m2: Optional[float]
    drain_cross_section_m2: Optional[float]
    drain_hydraulic_radius_m: Optional[float]
    drain_slope: Optional[float]
    manning_n: Optional[float]
    measured_drain_capacity_m3s: Optional[float]
    data_quality: DataQuality
    verification_status: str
    data_source: str
    measurement_date: str
    default_guidance: str


SEED_LOCATIONS: list[LocationHydrologyRecord] = [
    LocationHydrologyRecord(
        id="shivajinagar-underpass",
        name="Shivajinagar Underpass (Sancheti Chowk)",
        area="Shivajinagar",
        road_segment="Old Mumbai–Pune Hwy approach & underpass lane",
        latitude=18.5306,
        longitude=73.8482,
        catchment_area_ha=18.0,
        runoff_coefficient=0.85,
        low_point_area_m2=620.0,
        drain_cross_section_m2=0.45,
        drain_hydraulic_radius_m=0.18,
        drain_slope=0.004,
        manning_n=0.015,
        measured_drain_capacity_m3s=None,
        data_quality="demonstration",
        verification_status="unverified_example",
        data_source="Example testing parameters (pending QGIS DEM & PMC drain survey)",
        measurement_date="2026-12-01",
        default_guidance="Use FC Road or Sangamwadi detour if heavy rainfall is forecast.",
    ),
    LocationHydrologyRecord(
        id="dandekar-bridge",
        name="Dandekar Bridge (Sinhagad Road)",
        area="Dattawadi / Sinhagad Road",
        road_segment="Lal Bahadur Shastri Road – Dandekar Bridge junction",
        latitude=18.5042,
        longitude=73.8430,
        catchment_area_ha=15.5,
        runoff_coefficient=0.80,
        low_point_area_m2=700.0,
        drain_cross_section_m2=0.52,
        drain_hydraulic_radius_m=0.20,
        drain_slope=0.005,
        manning_n=0.015,
        measured_drain_capacity_m3s=None,
        data_quality="demonstration",
        verification_status="unverified_example",
        data_source="Example testing parameters (pending QGIS DEM & PMC drain survey)",
        measurement_date="2026-12-01",
        default_guidance="Use Tilak Road or Sarasbaug bypass during intense rainfall.",
    ),
    LocationHydrologyRecord(
        id="swargate-junction",
        name="Swargate Junction (Jedhe Chowk)",
        area="Swargate",
        road_segment="Jedhe Chowk slip roads & bus terminus frontage",
        latitude=18.5018,
        longitude=73.8636,
        catchment_area_ha=11.0,
        runoff_coefficient=0.78,
        low_point_area_m2=880.0,
        drain_cross_section_m2=0.65,
        drain_hydraulic_radius_m=0.22,
        drain_slope=0.006,
        manning_n=0.015,
        measured_drain_capacity_m3s=None,
        data_quality="demonstration",
        verification_status="unverified_example",
        data_source="Example testing parameters (pending QGIS DEM & PMC drain survey)",
        measurement_date="2026-12-01",
        default_guidance="Keep to middle lanes and allow extra braking distance.",
    ),
    LocationHydrologyRecord(
        id="kothrud-depot",
        name="Kothrud Depot (Paud Road)",
        area="Kothrud",
        road_segment="Paud Road near Kothrud Bus Depot junction",
        latitude=18.5074,
        longitude=73.8077,
        catchment_area_ha=9.5,
        runoff_coefficient=0.75,
        low_point_area_m2=820.0,
        drain_cross_section_m2=0.60,
        drain_hydraulic_radius_m=0.21,
        drain_slope=0.007,
        manning_n=0.015,
        measured_drain_capacity_m3s=None,
        data_quality="demonstration",
        verification_status="unverified_example",
        data_source="Example testing parameters (pending QGIS DEM & PMC drain survey)",
        measurement_date="2026-12-01",
        default_guidance="Reduce speed near depot bus bays during steady showers.",
    ),
    LocationHydrologyRecord(
        id="jm-road-deccan",
        name="JM Road – Deccan Gymkhana",
        area="Deccan Gymkhana",
        road_segment="Jangli Maharaj Road near Bal Gandharva Chowk",
        latitude=18.5196,
        longitude=73.8415,
        catchment_area_ha=6.5,
        runoff_coefficient=0.72,
        low_point_area_m2=950.0,
        drain_cross_section_m2=0.80,
        drain_hydraulic_radius_m=0.25,
        drain_slope=0.009,
        manning_n=0.014,
        measured_drain_capacity_m3s=None,
        data_quality="demonstration",
        verification_status="unverified_example",
        data_source="Example testing parameters (pending QGIS DEM & PMC drain survey)",
        measurement_date="2026-12-01",
        default_guidance="Normal wet-road caution advised.",
    ),
]


def get_monitored_locations_with_gis() -> list[LocationHydrologyRecord]:
    """Merge imported QGIS terrain overrides into the base location records when present."""
    gis_overrides = load_gis_terrain_records()
    if not gis_overrides:
        return list(SEED_LOCATIONS)

    merged: list[LocationHydrologyRecord] = []
    for rec in SEED_LOCATIONS:
        gis = gis_overrides.get(rec.id)
        if gis is None:
            merged.append(rec)
            continue
        merged.append(
            LocationHydrologyRecord(
                **{
                    **rec.__dict__,
                    "catchment_area_ha": gis.catchment_area_ha or rec.catchment_area_ha,
                    "low_point_area_m2": gis.low_point_area_m2 or rec.low_point_area_m2,
                }
            )
        )
    return merged


def to_location_summary(rec: LocationHydrologyRecord) -> MonitoredLocationSummary:
    gis_overrides = load_gis_terrain_records()
    gis_entry = gis_overrides.get(rec.id)

    terrain = gis_entry or TerrainSummary(
        elevation_m=None,
        slope_deg=None,
        flow_direction=None,
        flow_accumulation=None,
        catchment_area_ha=rec.catchment_area_ha,
        low_point_area_m2=rec.low_point_area_m2,
        terrain_status="missing_gis_import",
        gis_source="QGIS DEM data not yet imported (testing catchment/low-point values used)",
    )

    if rec.measured_drain_capacity_m3s is not None:
        drain_status = "measured"
    elif (
        rec.drain_cross_section_m2
        and rec.drain_hydraulic_radius_m
        and rec.drain_slope
        and rec.manning_n
    ):
        drain_status = "estimated"
    else:
        drain_status = "missing"

    drainage = DrainageParameters(
        cross_sectional_area_m2=rec.drain_cross_section_m2,
        hydraulic_radius_m=rec.drain_hydraulic_radius_m,
        drain_slope=rec.drain_slope,
        manning_n=rec.manning_n,
        measured_capacity_m3s=rec.measured_drain_capacity_m3s,
        drainage_status=drain_status,
    )

    return MonitoredLocationSummary(
        id=rec.id,
        name=rec.name,
        area=rec.area,
        road_segment=rec.road_segment,
        coordinates=Coordinates(lat=rec.latitude, lng=rec.longitude),
        data_quality=rec.data_quality,
        verification_status=rec.verification_status,
        data_source=rec.data_source,
        measurement_date=rec.measurement_date,
        terrain=terrain,
        drainage=drainage,
    )
