# QGIS & DEM Terrain Import Format

JalPath does **not** run heavy DEM raster processing during live API requests.
Instead, terrain analysis (elevation, slope, flow direction, flow accumulation,
catchment delineation, and low-point polygon area) should be preprocessed in **QGIS**
using SRTM or Cartosat DEM data and exported to:

`backend/gis_data/pune_terrain_export.json`

## Required JSON Schema

```json
{
  "dem_source": "Cartosat-1 / SRTM 30m",
  "processed_date": "2026-12-18",
  "crs": "EPSG:4326",
  "locations": [
    {
      "location_id": "shivajinagar-underpass",
      "elevation_m": 554.2,
      "slope_deg": 1.8,
      "flow_direction": "SE",
      "flow_accumulation": 1420.0,
      "catchment_area_ha": 18.5,
      "low_point_area_m2": 650.0,
      "gis_source": "QGIS DEM analysis (Cartosat-1)"
    }
  ]
}
```

When `pune_terrain_export.json` is not present, the backend sets
`terrain_status: "missing_gis_import"` in location metadata and uses clearly labelled
software-testing parameters rather than pretending DEM analysis has been completed.
