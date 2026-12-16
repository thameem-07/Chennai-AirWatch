# Chennai AirWatch

**Real Data. Cleaner Decisions.**

A software-only urban air quality monitoring platform that retrieves authentic, publicly available environmental measurements from existing government-operated monitoring stations in **Chennai, Tamil Nadu, India** through **OpenAQ API v3**.

> **Hardware & Ownership Transparency:** This application does not own, operate, or control any physical monitoring station. It retrieves publicly available measurements from existing government monitoring infrastructure (TNPCB / CPCB) through OpenAQ API v3.

---

## 1. Project Overview

Chennai AirWatch centralizes real public air quality data from Continuous Ambient Air Quality Monitoring Stations (CAAQMS) operated by the **Tamil Nadu Pollution Control Board (TNPCB)** and published through the **Central Pollution Control Board (CPCB)** and **OpenAQ**. Rather than simulating sensor values or hiding missing instruments, every displayed reading carries its native measurement unit, OpenAQ sensor ID, original UTC and `Asia/Kolkata` (IST) measurement timestamps, API fetch timestamp, and explicit freshness state (`RECENT`, `STALE`, or `UNAVAILABLE`).

---

## 2. Problem Statement

Urban air quality measurements across Chennai are published across government portals and open APIs, making it difficult for residents, students, and researchers to compare stations side by side, inspect hourly historical trends, or verify how recent a reading actually is. Many dashboards also obscure data quality by fabricating averages across stations, displaying missing sensors as `0`, or computing unofficial AQI numbers from incomplete pollutant sets. Chennai AirWatch addresses this by presenting authentic public government telemetry with full provenance and strict data-integrity rules.

---

## 3. Project Objectives

- Monitor publicly reported ambient air quality across Chennai using authentic government monitoring station data via OpenAQ API v3.
- Expose station-level concentrations for **PM2.5, PM10, NO₂, SO₂, CO, and O₃** (plus meteorological parameters strictly where reported by a station).
- Enable geospatial station exploration using Leaflet and OpenStreetMap driven exclusively by verified OpenAQ coordinates.
- Provide gap-honest hourly historical trend analysis (`24h`, `7d`, `30d`) with real minimum, maximum, and average statistics.
- Clearly distinguish `RECENT`, `STALE`, and `UNAVAILABLE` data states at both station and individual sensor levels.
- Keep all external API credentials strictly server-side with validation, caching, timeouts, and rate limiting.

---

## 4. Key Features

- **Chennai Environmental Overview (`/`):** Live IST clock, last API sync timestamp, API connection status, 6 station-attributed pollutant summary cards, station availability list, and cross-station comparison chart and table.
- **Interactive Station Explorer (`/stations`):** Dark-mode Leaflet + OpenStreetMap map plotting real OpenAQ coordinates, responsive side station list, and click-to-inspect Station Details panel with direct OpenAQ Explorer links.
- **Live Station Monitoring (`/live`):** Switch seamlessly between Perungudi, Arumbakkam, Kodungaiyur, and Royapuram; displays only sensors actually reported by each station, flags individual stale sensors, separates `measuredAt` from `lastFetchedAt`, and explicitly notes unreported core pollutants as `N/A` / `UNAVAILABLE`.
- **Historical Analytics (`/analytics`):** Hourly trends (`24h`, `7d`, `30d`) fetched from OpenAQ `/v3/sensors/{sensorId}/hours`, rendered in Recharts with `connectNulls={false}` so gaps are never interpolated, alongside multi-station period comparisons and tabular hourly records.
- **Configurable Alerts (`/alerts`):** User-configurable application warning thresholds (explicitly labeled as non-official warning thresholds, not official health advisories) plus automatic individual stale-sensor and station-unavailable alerts.
- **About Data & Architecture (`/about`):** Full provenance documentation, 9-layer software-only IoT data flow diagram, pollutant sensor guide, and official TNPCB/OpenAQ links.

---

## 5. Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS, Recharts, Lucide React, Leaflet + OpenStreetMap |
| **Backend** | Node.js, Express.js, TypeScript, Zod, Helmet, CORS, native `fetch` (`AbortController`) |
| **Data Provider** | OpenAQ API v3 (`https://api.openaq.org/v3`) |
| **Testing** | Vitest, Supertest |

---

## 6. System Architecture

Chennai AirWatch is a **software-only IoT consumer platform**—there is no privately owned ESP32, Arduino, or MQTT hardware. All physical sensing and data logging belong to existing government infrastructure:

```text
Government Air Quality Sensors (TNPCB CAAQMS Analyzers)
        |
        v
Existing Government Monitoring Station (Perungudi, Arumbakkam, Kodungaiyur, Royapuram)
        |
        v
Station Data Acquisition Controller (Government DAS)
        |
        v
Existing Communication Network (Public Telemetry Infrastructure)
        |
        v
CPCB Data Provider / OpenAQ Platform
        |
        v  HTTPS REST (GET) + JSON (X-API-Key, server-side only)
OpenAQ API v3 (https://api.openaq.org/v3)
        |
        v
Chennai AirWatch Node.js / Express Backend (Auth Proxy, 5-min TTL Cache, Rate Limiter, Timeouts)
        |
        v
Data Validation & Normalization Layer (Unit Preservation, UTC -> IST, Freshness Classification)
        |
        v  HTTP/HTTPS REST (GET) + JSON
Next.js Dark-Mode Environmental Dashboard
```

See [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md) for the complete layer-by-layer technical specification.

---

## 7. OpenAQ API v3 Integration

The backend (`backend/src/services/openaqClient.ts`) implements all five OpenAQ API v3 operations over HTTPS REST using the server-side `X-API-Key` header:

- `GET /v3/locations/{locationId}` — station metadata, owner, provider, and verified coordinates
- `GET /v3/locations/{locationId}/sensors` — dynamic sensor inventory and native units
- `GET /v3/locations/{locationId}/latest` — latest sensor measurements matched by `sensorsId`
- `GET /v3/sensors/{sensorId}/hours` — precomputed hourly historical series (`datetime_from`, `datetime_to`)
- `GET /v3/sensors/{sensorId}` — individual sensor metadata lookup

Multiple sensors measuring the same pollutant are preserved separately without merging incompatible units.

---

## 8. Configured Chennai Monitoring Stations

Configured in `backend/src/config/stations.ts`:

| Station Name | OpenAQ Location ID | Station Owner | Data Provider | Instrument Type |
| --- | --- | --- | --- | --- |
| Perungudi, Chennai - TNPCB | `12046` | TNPCB | CPCB | Government Monitor |
| Arumbakkam, Chennai - TNPCB | `11581` | TNPCB | CPCB | Government Monitor |
| Kodungaiyur, Chennai - TNPCB | `11579` | TNPCB | CPCB | Government Monitor |
| Royapuram, Chennai - TNPCB | `11578` | TNPCB | CPCB | Government Monitor |

---

## 9. Installation Instructions

### Prerequisites

- Node.js 18+ and npm 9+
- A free OpenAQ API v3 key from https://explore.openaq.org/register

### Clone and Install Dependencies

```bash
git clone <your-repository-url>
cd "CHENNAI AIRWATCH"
npm run install:all
```

---

## 10. Environment Variable Setup

### Backend (`backend/.env`)

Copy the example file after cloning:

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` and replace the placeholder with your personal OpenAQ API v3 key:

```env
OPENAQ_API_KEY=your_openaq_api_key_here
OPENAQ_API_BASE_URL=https://api.openaq.org/v3

PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000

FRESHNESS_THRESHOLD_MINUTES=120
CACHE_TTL_SECONDS=300
OPENAQ_TIMEOUT_MS=10000
RATE_LIMIT_MAX_PER_MIN=120
```

### Frontend (`frontend/.env.local` — optional)

Only needed if your backend runs on a non-default URL:

```bash
cp frontend/.env.example frontend/.env.local
```

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
NEXT_PUBLIC_POLL_INTERVAL_SECONDS=300
```

---

## 11. Running the Application

### Start Backend Server (Port 4000)

```bash
npm run dev:backend
```

For production build & start:

```bash
npm run build:backend
npm --prefix backend run start
```

### Start Frontend Dashboard (Port 3000)

In a second terminal:

```bash
npm run dev:frontend
```

For production build & start:

```bash
npm run build:frontend
npm --prefix frontend run start
```

Open **http://localhost:3000** in your browser.

---

## 12. Backend REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Backend health, OpenAQ key configuration status, cache stats, and settings |
| `GET` | `/api/stations` | All configured Chennai stations, availability states, and verified coordinates |
| `GET` | `/api/stations/:stationId` | Station metadata and complete sensor inventory |
| `GET` | `/api/readings/:stationId` | Latest normalized measurements, individual sensor statuses, and dual timestamps |
| `GET` | `/api/readings/:stationId/history` | Hourly historical readings (`?parameter=pm25&range=24h\|7d\|30d`) with gap markers and min/max/avg |
| `GET` | `/api/overview` | City overview with station-attributed pollutant cards and per-station comparisons |
| `GET` | `/api/alerts` | Application-configured threshold alerts (`?pm25=60&pm10=100...`), stale-sensor alerts, and offline alerts |

---

## 13. Testing Instructions

```bash
# Run automated backend unit & integration tests (Vitest + Supertest)
npm run test:backend

# Typecheck & build backend
npm --prefix backend run typecheck && npm run build:backend

# Typecheck & build frontend
npm --prefix frontend run typecheck && npm run build:frontend
```

---

## 14. Limitations

- **Upstream Reporting Latency:** Government CAAQMS sites publish periodic (15-min / hourly) averages rather than second-by-second streams; TNPCB/CPCB/OpenAQ pipeline delays affect data freshness.
- **Uneven Sensor Coverage:** Individual analyzers vary by station (e.g., Arumbakkam does not report CO or O₃ sensors in OpenAQ metadata) and meteorological sensors may periodically become stale.
- **No Unofficial Composite AQI:** Official Indian CPCB National AQI requires validated multi-hour rolling averages across specific pollutant minimums; Chennai AirWatch displays raw individual pollutant concentrations instead of approximating an invalid AQI.
- **In-Memory Cache:** Server-side TTL caching resets when the backend process restarts.

---

## 15. Data Source Attribution

- **Station Owner:** Tamil Nadu Pollution Control Board (TNPCB) — https://tnpcb.gov.in/
- **Data Provider:** Central Pollution Control Board (CPCB)
- **Open Data Platform:** OpenAQ API v3 — https://explore.openaq.org/ · https://docs.openaq.org/
- **Map Data:** OpenStreetMap contributors via Leaflet & CARTO Dark Matter tiles

Additional documentation:
- [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md)
- [docs/ASSIGNMENT_SUBMISSION.md](docs/ASSIGNMENT_SUBMISSION.md)

---

## 16. Privacy & Security

- `OPENAQ_API_KEY` is read **exclusively** by the Express backend from `backend/.env` and is never exposed in frontend code, client environment variables, browser network requests, build bundles, error payloads, or logs (structured logs automatically redact secret values).
- `.env` and `.env.*` files (except `.env.example` templates) are excluded in `.gitignore`.
- Incoming API requests are validated with `zod`, protected with `helmet` and CORS restrictions, and guarded by per-IP rate limiting and upstream request timeouts.
- Chennai AirWatch collects no personal user accounts, tracking cookies, or location telemetry from visitors.
