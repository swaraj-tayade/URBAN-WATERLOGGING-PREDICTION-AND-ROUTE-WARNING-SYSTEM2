-- =============================================================
-- JalPath Initial PostgreSQL / Supabase Migration
-- Covers all 7 core domain tables, relationships, and indexes.
-- Note: Never store API secrets or keys in the database.
-- =============================================================

CREATE TABLE IF NOT EXISTS monitored_locations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    area TEXT NOT NULL,
    road_segment TEXT NOT NULL,
    latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    data_quality TEXT NOT NULL CHECK (data_quality IN ('verified', 'estimated', 'demonstration')),
    verification_status TEXT NOT NULL,
    data_source TEXT NOT NULL,
    measurement_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS terrain_data (
    id BIGSERIAL PRIMARY KEY,
    location_id TEXT NOT NULL REFERENCES monitored_locations(id) ON DELETE CASCADE,
    elevation_m DOUBLE PRECISION,
    slope_deg DOUBLE PRECISION,
    flow_direction TEXT,
    flow_accumulation DOUBLE PRECISION,
    catchment_area_ha DOUBLE PRECISION CHECK (catchment_area_ha IS NULL OR catchment_area_ha > 0),
    runoff_coefficient DOUBLE PRECISION CHECK (runoff_coefficient IS NULL OR (runoff_coefficient > 0 AND runoff_coefficient <= 1)),
    low_point_area_m2 DOUBLE PRECISION CHECK (low_point_area_m2 IS NULL OR low_point_area_m2 > 0),
    terrain_status TEXT NOT NULL CHECK (terrain_status IN ('imported', 'missing_gis_import')),
    gis_source TEXT NOT NULL,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (location_id)
);

CREATE TABLE IF NOT EXISTS drainage_data (
    id BIGSERIAL PRIMARY KEY,
    location_id TEXT NOT NULL REFERENCES monitored_locations(id) ON DELETE CASCADE,
    cross_sectional_area_m2 DOUBLE PRECISION CHECK (cross_sectional_area_m2 IS NULL OR cross_sectional_area_m2 > 0),
    hydraulic_radius_m DOUBLE PRECISION CHECK (hydraulic_radius_m IS NULL OR hydraulic_radius_m > 0),
    drain_slope DOUBLE PRECISION CHECK (drain_slope IS NULL OR drain_slope > 0),
    manning_n DOUBLE PRECISION CHECK (manning_n IS NULL OR manning_n > 0),
    measured_capacity_m3s DOUBLE PRECISION CHECK (measured_capacity_m3s IS NULL OR measured_capacity_m3s > 0),
    drainage_status TEXT NOT NULL CHECK (drainage_status IN ('measured', 'estimated', 'missing')),
    measurement_date DATE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (location_id)
);

CREATE TABLE IF NOT EXISTS weather_records (
    id BIGSERIAL PRIMARY KEY,
    location_id TEXT REFERENCES monitored_locations(id) ON DELETE SET NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    temperature_c DOUBLE PRECISION,
    rainfall_mm_hr DOUBLE PRECISION,
    precipitation_probability INTEGER,
    weather_code INTEGER,
    condition_label TEXT NOT NULL,
    forecast_timestamp TIMESTAMPTZ NOT NULL,
    source TEXT NOT NULL DEFAULT 'open-meteo',
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weather_records_location_time
    ON weather_records (location_id, fetched_at DESC);

CREATE TABLE IF NOT EXISTS predictions (
    id BIGSERIAL PRIMARY KEY,
    location_id TEXT NOT NULL REFERENCES monitored_locations(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('available', 'unavailable')),
    risk_level TEXT CHECK (risk_level IN ('low', 'medium', 'high')),
    predicted_depth_cm DOUBLE PRECISION,
    forecast_period TEXT NOT NULL,
    rainfall_input_mm_hr DOUBLE PRECISION,
    drainage_capacity_status TEXT NOT NULL,
    runoff_q_m3s DOUBLE PRECISION,
    drain_capacity_qd_m3s DOUBLE PRECISION,
    excess_flow_m3s DOUBLE PRECISION,
    confidence TEXT NOT NULL,
    data_quality TEXT NOT NULL,
    unavailable_reason TEXT,
    predicted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_predictions_location_time
    ON predictions (location_id, predicted_at DESC);

CREATE TABLE IF NOT EXISTS waterlogging_reports (
    id TEXT PRIMARY KEY,
    location_id TEXT REFERENCES monitored_locations(id) ON DELETE SET NULL,
    location_name TEXT NOT NULL,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    observed_severity TEXT NOT NULL CHECK (observed_severity IN ('low', 'medium', 'high')),
    description TEXT NOT NULL,
    verification_status TEXT NOT NULL DEFAULT 'unverified_user_report'
        CHECK (verification_status IN ('unverified_user_report', 'verified_observation')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_created_at
    ON waterlogging_reports (created_at DESC);

CREATE TABLE IF NOT EXISTS alerts (
    id TEXT PRIMARY KEY,
    location_id TEXT NOT NULL REFERENCES monitored_locations(id) ON DELETE CASCADE,
    risk_level TEXT NOT NULL CHECK (risk_level IN ('low', 'medium', 'high')),
    category TEXT NOT NULL CHECK (category IN ('forecast_prediction', 'user_report', 'verified_observation')),
    description TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    data_quality TEXT NOT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_alerts_risk_issued
    ON alerts (risk_level, issued_at DESC);
