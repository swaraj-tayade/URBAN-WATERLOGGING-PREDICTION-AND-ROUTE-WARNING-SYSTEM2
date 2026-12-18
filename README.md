# JalPath — Urban Waterlogging Prediction & Route Warning System

**Tagline:** *Know the road before you go.*

JalPath is a full-stack commuter warning and route-risk analysis application built for selected waterlogging-prone junctions in **Pune, Maharashtra, India**. It combines live rainfall forecasts (Open-Meteo), hydrological runoff-vs-drainage modelling (Rational Method + Manning's Equation), real road routing (OpenRouteService), and an interactive Leaflet + OpenStreetMap interface.

> **Coverage & Data Honesty Notice:**  
> JalPath currently monitors **5 selected Pune locations** (`shivajinagar-underpass`, `dandekar-bridge`, `swargate-junction`, `kothrud-depot`, `jm-road-deccan`). It does **not** monitor every street in Pune. Until actual QGIS DEM exports and field drain surveys are imported, location hydraulic parameters are explicitly labelled as `demonstration` / `unverified_example` parameters for software testing.

---

## 1. Project Overview

Commuters in Pune frequently encounter sudden waterlogging at low-lying underpasses, riverfront bridges, and junction slip roads during monsoon spells. JalPath helps travellers:

1. Check current and upcoming hourly rainfall in Pune.
2. Inspect predicted waterlogging risk (`LOW`, `MEDIUM`, `HIGH`) at monitored junctions.
3. Compare multiple route alternatives ranked by both travel time and predicted waterlogging exposure.
4. View forecast-based alerts and submit commuter waterlogging observations (kept clearly separate from verified observations).

---

## 2. Architecture

```text
React + TypeScript + Vite + Leaflet (Frontend)
        │  REST / JSON (CORS-restricted, VITE_API_BASE_URL)
        ▼
FastAPI + Pydantic + NumPy (Backend API)
  ├── Open-Meteo Service        ──► Live hourly & current rainfall forecasts (TTL cached)
  ├── Waterlogging Engine       ──► Rational Method + Manning's Eq + Depth Classification
  ├── OpenRouteService Client   ──► Geocoding search + Multi-route Directions GeoJSON
  ├── Route-Risk Engine         ──► Segment-to-point proximity check + Route ranking
  └── Persistence Layer         ──► Local SQLite (dev) / Supabase PostgREST (optional)
```

---

## 3. Technology Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Lucide Icons, Leaflet + OpenStreetMap
- **Backend:** Python 3.13/3.14, FastAPI, Pydantic v2, Pydantic Settings, HTTPX, NumPy, Pandas, Uvicorn
- **Database:** PostgreSQL / Supabase (SQL schema in `backend/database/migrations/001_initial_schema.sql`), with local SQLite (`backend/data_local/jalpath.db`) automatically active when Supabase credentials are not set
- **External APIs:** Open-Meteo (Weather), OpenRouteService (Directions & Geocoding)
- **Testing:** `pytest` (backend) and `vitest` + React Testing Library (frontend)

---

## 4. Prediction Methodology & Assumptions

Implemented in `backend/app/services/prediction_engine.py`:

1. **Peak Runoff (Rational Method):**
   $$Q = 0.00278 \times C \times i \times A$$
   - $Q$: peak runoff ($\text{m}^3/\text{s}$)
   - $C$: dimensionless runoff coefficient
   - $i$: peak 1-hour rainfall intensity ($\text{mm/hr}$) from the upcoming 3-hour Open-Meteo forecast window
   - $A$: catchment area ($\text{hectares}$)

2. **Drainage Capacity (Manning's Equation):**
   $$V = \frac{1}{n} \times R^{2/3} \times S^{1/2}, \qquad Q_d = V \times A_d$$
   - $V$: flow velocity ($\text{m/s}$), $n$: Manning roughness coefficient, $R$: hydraulic radius ($\text{m}$), $S$: drain slope ($\text{m/m}$), $A_d$: drain cross-sectional area ($\text{m}^2$).
   - If field-measured `measured_drain_capacity_m3s` is provided, it is used directly instead of Manning's estimate.

3. **Excess Flow & Approximate Water Depth:**
   $$Q_{\text{excess}} = \max(0, Q - Q_d)$$
   $$\text{Volume}_{\text{excess}} = Q_{\text{excess}} \times (\text{duration\_minutes} \times 60)$$
   $$\text{Depth (cm)} = \frac{\text{Volume}_{\text{excess}}}{\text{low\_point\_area\_m}^2} \times 100$$

4. **Risk Classification:** Configurable via `RISK_LOW_MAX_CM` (default `10.0` cm) and `RISK_MEDIUM_MAX_CM` (default `30.0` cm).

5. **Key Assumptions & Limitations:**
   - Open-Meteo hourly `rain`/`precipitation` (mm over 1 hour) is treated as mean hourly intensity ($\text{mm/hr}$) for the 1-hour step.
   - Assumes excess runoff accumulates within the defined low-point ponding area without lateral outflow or infiltration once the drain reaches capacity.
   - If weather inputs or required location catchment/drainage parameters are missing, the engine returns `status: "unavailable"` instead of substituting zero.

---

## 5. Required API Accounts & Obtaining OpenRouteService Key

1. **Open-Meteo:** Free non-commercial API — **no API key required**.
2. **OpenRouteService (required for live Geocoding & Directions):**
   - Create a free account at [https://openrouteservice.org/dev/#/signup](https://openrouteservice.org/dev/#/signup).
   - Generate a Standard API Token from your OpenRouteService dashboard.
   - Add it to `.env` as `OPENROUTESERVICE_API_KEY=your_token_here`.
   - Never commit `.env` or paste keys into frontend code.

---

## 6. Environment Variables

Copy `.env.example` to `.env` at the project root:

```env
OPENROUTESERVICE_API_KEY=
WEATHER_API_BASE_URL=https://api.open-meteo.com/v1
SUPABASE_URL=
SUPABASE_KEY=

ENVIRONMENT=development
FRONTEND_URL=http://localhost:5173
BACKEND_HOST=0.0.0.0
BACKEND_PORT=8000

RISK_LOW_MAX_CM=10.0
RISK_MEDIUM_MAX_CM=30.0
DEFAULT_RAINFALL_DURATION_MINUTES=60
ROUTE_PROXIMITY_METERS=250

VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_DATA=false
```

---

## 7. Installation & Running Locally

### Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Interactive API docs will be available at `http://localhost:8000/docs`.

### Frontend Setup

From the repository root:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173/`.

---

## 8. Testing Endpoints & Automated Suites

### Automated Backend Tests (mocked external APIs)

```powershell
$env:PYTHONPATH="backend"
backend\.venv\Scripts\pytest.exe backend\tests -v
```

### Automated Frontend Tests

```powershell
npm test
```

### Manual Live External API Verification

```powershell
$env:PYTHONPATH="backend"
backend\.venv\Scripts\python.exe backend\tests\manual_live_api_check.py
```

### Key API Endpoints

- `GET /api/health`
- `GET /api/weather/forecast`
- `GET /api/locations` and `GET /api/locations/{location_id}`
- `GET /api/predictions`, `GET /api/predictions/{location_id}`, `POST /api/predictions/run`
- `GET /api/geocoding/search?q=Kothrud`
- `POST /api/routes/alternatives`
- `POST /api/routes/analyze`
- `GET /api/alerts`
- `POST /api/reports`

---

## 9. Importing Preprocessed GIS Data

Heavy DEM processing is **never** run during live API requests. Preprocess SRTM or Cartosat DEMs in **QGIS**, export terrain attributes following `backend/gis_data/README_GIS_IMPORT.md`, and save the result to:

`backend/gis_data/pune_terrain_export.json`

When present, `backend/app/data/gis_loader.py` merges imported catchment/terrain values automatically and marks `terrain_status: "imported"`.

---

## 10. Adding New Monitored Locations

1. Add a `LocationHydrologyRecord` entry in `backend/app/data/locations_seed.py` (or insert into `monitored_locations`, `terrain_data`, and `drainage_data` in Supabase).
2. Add its GIS-derived terrain entry in `backend/gis_data/pune_terrain_export.json`.
3. Run `POST /api/predictions/run` or `pytest` to verify calculations.

---

## 11. Connecting Supabase

1. Create a Supabase project and run `backend/database/migrations/001_initial_schema.sql` in the Supabase SQL Editor.
2. Set `SUPABASE_URL` and `SUPABASE_KEY` in `.env`.
3. Restart the FastAPI server — `/api/health` will report `"database_mode": "supabase"`.

---

## 12. Deployment

- **Frontend (Vercel):** Set `VITE_API_BASE_URL` to your deployed backend HTTPS URL and `VITE_USE_MOCK_DATA=false`. Build command: `npm run build`, output directory: `dist`.
- **Backend (Render / Railway / Fly.io):** Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Set `ENVIRONMENT=production`, `FRONTEND_URL=https://your-vercel-app.vercel.app`, and `OPENROUTESERVICE_API_KEY`.

---

## 13. Known Limitations & Future Improvements

- Only 5 Pune locations are currently configured; unmonitored streets are not evaluated.
- Static ponding depth model assumes zero lateral drainage once capacity is exceeded.
- User-submitted reports default to `unverified_user_report` until moderated or confirmed by field staff.
- Future enhancements: real-time rain-gauge/IoT water-level sensors, historical monsoon validation, and verified QGIS Cartosat DEM + PMC stormwater survey integration.
